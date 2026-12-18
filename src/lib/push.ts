import "server-only";
import webpush from "web-push";
import { safeNextPath } from "./config";
import { adminClient } from "./supabase/admin";

// Web push notifications. The VAPID key pair is made here on first use and kept in public.push_keys (server only),
// so no secret has to be set up by hand; the public half is handed to browsers by /api/push/key.
// Sending never throws: a failed notification must not break the reel pipeline or a cron run.

type Keys = { public_key: string; private_key: string };
let cached: Keys | null = null;

async function keys(): Promise<Keys> {
  if (cached) return cached;
  const db = adminClient();
  const { data } = await db.from("push_keys").select("public_key,private_key").eq("id", true).maybeSingle<Keys>();
  if (data) return (cached = data);
  const made = webpush.generateVAPIDKeys();
  // Two first requests at once: the insert that loses reads back the winner's pair.
  await db.from("push_keys").insert({ id: true, public_key: made.publicKey, private_key: made.privateKey });
  const { data: stored } = await db.from("push_keys").select("public_key,private_key").eq("id", true).single<Keys>();
  if (!stored) throw new Error("push keys could not be stored");
  return (cached = stored);
}

export async function pushPublicKey() {
  return (await keys()).public_key;
}

export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };

/** The browsers' own push services. Anything else isn't a real subscription. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];
const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/**
 * A browser push subscription: an https URL on a real push service (with no port or login in it) and keys of the
 * right shape. It used to take any https URL, so the server could be pointed at any host on the internet (one
 * request per subscription, every time a notification went out) and made to wait on a slow one.
 */
export function isPushSub(v: unknown): v is PushSub {
  const s = v as PushSub;
  if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 1000) return false;
  if (typeof s.keys?.p256dh !== "string" || typeof s.keys?.auth !== "string") return false;
  if (s.keys.p256dh.length < 80 || s.keys.p256dh.length > 100 || !B64URL.test(s.keys.p256dh)) return false;
  if (s.keys.auth.length < 16 || s.keys.auth.length > 32 || !B64URL.test(s.keys.auth)) return false;
  let url: URL;
  try {
    url = new URL(s.endpoint);
  } catch {
    return false;
  }
  return url.protocol === "https:" && !url.port && !url.username && !url.password && PUSH_HOSTS.some((h) => h.test(url.hostname));
}

/** Devices one account can have notifications on. More than this: the oldest is dropped. */
const MAX_DEVICES = 10;

export async function saveSubscription(userId: string, sub: PushSub) {
  const db = adminClient();
  const { error } = await db
    .from("push_subscriptions")
    .upsert({ user_id: userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, { onConflict: "endpoint" });
  if (error) return error;
  const { data: all } = await db.from("push_subscriptions").select("id").eq("user_id", userId).order("created_at", { ascending: false });
  const extra = (all ?? []).slice(MAX_DEVICES).map((r) => r.id as string);
  if (extra.length) await db.from("push_subscriptions").delete().in("id", extra);
  return null;
}

export async function removeSubscription(userId: string, endpoint: string) {
  await adminClient().from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", endpoint);
}

export type PushMessage = { title: string; body: string; /** Path on the site to open, e.g. /s/<id> */ url: string; tag?: string };

/**
 * The page a tap opens, as a path on this site. The service worker opens it on its own origin, the one the Home Screen
 * app was installed from (www). It used to be an absolute link on NEXT_PUBLIC_SITE_URL, the bare domain: that is
 * outside the installed app, so on iPhone a tap left the app for a browser where the person isn't signed in.
 */
export const pushPath = (url: string) => safeNextPath(url, "/studio");

/** Send to every device the account turned notifications on for (or only `endpoint`). Returns how many got it. */
export async function sendPush(userId: string, msg: PushMessage, only?: { endpoint: string }): Promise<number> {
  try {
    const db = adminClient();
    let q = db.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", userId);
    if (only) q = q.eq("endpoint", only.endpoint);
    const { data: subs } = await q.limit(MAX_DEVICES);
    if (!subs?.length) return 0;
    const k = await keys();
    const payload = JSON.stringify({ ...msg, url: pushPath(msg.url) });
    let sent = 0;
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          vapidDetails: { subject: "mailto:hello@unspool.cc", publicKey: k.public_key, privateKey: k.private_key },
          TTL: 60 * 60 * 12,
          urgency: "normal",
          // A push service that hangs can't hold the cron job or the reel pipeline.
          timeout: 8000,
        });
        sent++;
        await db.from("push_subscriptions").update({ last_sent_at: new Date().toISOString() }).eq("id", s.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // Gone or unsubscribed in the browser: forget it.
        if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
        else console.error("[push] send failed", code ?? e);
      }
    }
    return sent;
  } catch (e) {
    console.error("[push] failed", e);
    return 0;
  }
}
