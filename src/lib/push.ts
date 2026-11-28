import "server-only";
import webpush from "web-push";
import { siteUrl } from "./config";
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

export function isPushSub(v: unknown): v is PushSub {
  const s = v as PushSub;
  return Boolean(s && typeof s.endpoint === "string" && s.endpoint.startsWith("https://") && s.endpoint.length < 1000 && typeof s.keys?.p256dh === "string" && typeof s.keys?.auth === "string");
}

export async function saveSubscription(userId: string, sub: PushSub) {
  const { error } = await adminClient()
    .from("push_subscriptions")
    .upsert({ user_id: userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, { onConflict: "endpoint" });
  return error;
}

export async function removeSubscription(userId: string, endpoint: string) {
  await adminClient().from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", endpoint);
}

export type PushMessage = { title: string; body: string; /** Path on the site to open, e.g. /s/<id> */ url: string; tag?: string };

/** Send to every device the account turned notifications on for. Returns how many got it. */
export async function sendPush(userId: string, msg: PushMessage): Promise<number> {
  try {
    const db = adminClient();
    const { data: subs } = await db.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", userId);
    if (!subs?.length) return 0;
    const k = await keys();
    const payload = JSON.stringify({ ...msg, url: new URL(msg.url, siteUrl()).toString() });
    let sent = 0;
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          vapidDetails: { subject: "mailto:hello@unspool.cc", publicKey: k.public_key, privateKey: k.private_key },
          TTL: 60 * 60 * 12,
          urgency: "normal",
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
