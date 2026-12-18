import type { User } from "@supabase/supabase-js";
import { supabaseConfigured } from "@/lib/config";
import { compose, emailConfigured, sendBatch, sendEmail, validEmail } from "@/lib/email";
import { sendAlertText, textAlertsConfigured } from "@/lib/alert-text";
import { excludedFromResults, isOwnerTestEmail } from "@/lib/experiments";
import { error, json, notConfigured } from "@/lib/http";
import { isOwnerEmail } from "@/lib/owner";
import { appSettings, rememberOwnerNetwork, setOpenAccess } from "@/lib/settings";
import { nextCharge, stripeAccount, wrongStripeAccount } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/admin";
import { STEP_UP_MESSAGE, markOwnerDevice, ownerAudit, ownerNeedsUnlock, ownerStepUp } from "@/lib/owner-passkey";
import { deleteAccount } from "@/lib/account-delete";
import { unsubscribedSet, unsubscribeUrl } from "@/lib/unsubscribe";
import { clientIpHash, getViewer } from "@/lib/viewer";
import { lookupVisits, visitAnalytics } from "@/lib/visits";
import { cameFrom } from "@/lib/signup-source";

export const dynamic = "force-dynamic";

// Owner panel data and actions. Every call re-checks that the signed-in user is the owner
// (the real identity: the owner may be viewing the site as another tier).

async function owner() {
  const viewer = await getViewer();
  return viewer.isOwner && viewer.realUserId ? viewer : null;
}

/** Once Face ID is set up, the panel's data and actions need a recent Face ID unlock too. */
async function locked(userId: string) {
  return (await ownerNeedsUnlock(userId)) ? error(403, "Unlock the owner panel with Face ID.", { code: "locked" }) : null;
}

const has = (name: string) => Boolean(process.env[name]?.trim());

/** Which pieces of the deployment are switched on (env vars present, never their values). */
async function deployment() {
  // Which Stripe account the key belongs to, so a key from another business shows up here straight away.
  let stripeLine = { name: "Stripe account", on: false, hint: "Set STRIPE_SECRET_KEY" };
  if (has("STRIPE_SECRET_KEY")) {
    try {
      const a = await stripeAccount();
      const wrong = await wrongStripeAccount();
      stripeLine = { name: `Stripe account: ${a.name || "(no name)"}, ${a.id}`, on: !wrong, hint: wrong ? "WRONG ACCOUNT: replace STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET with the Unspool account's, and set STRIPE_ACCOUNT_ID" : "" };
    } catch {
      stripeLine = { name: "Stripe account (couldn't reach Stripe)", on: false, hint: "Check STRIPE_SECRET_KEY" };
    }
  }
  return [
    stripeLine,
    { name: "Database (Supabase server key)", on: has("SUPABASE_SERVICE_ROLE_KEY"), hint: "Set SUPABASE_SERVICE_ROLE_KEY" },
    { name: "Reel scripts (Claude)", on: has("ANTHROPIC_API_KEY"), hint: "Set ANTHROPIC_API_KEY (made inside a workspace, or add ANTHROPIC_WORKSPACE_ID)" },
    { name: "Voiceover", on: has("OPENAI_API_KEY") || has("ELEVENLABS_API_KEY"), hint: "Set OPENAI_API_KEY" },
    { name: "Real MP4 videos (images)", on: has("FAL_KEY") || has("REPLICATE_API_TOKEN"), hint: "Optional: set FAL_KEY. Without it reels use the animated player" },
    { name: "Payments (Stripe)", on: has("STRIPE_SECRET_KEY"), hint: "Set STRIPE_SECRET_KEY" },
    { name: "Stripe webhook", on: has("STRIPE_WEBHOOK_SECRET"), hint: "Set STRIPE_WEBHOOK_SECRET" },
    { name: "Background jobs", on: has("JOB_SECRET"), hint: "Set JOB_SECRET" },
    { name: "Nightly cleanup", on: has("CRON_SECRET"), hint: "Set CRON_SECRET" },
    { name: "Abuse limits salt", on: has("IP_HASH_SALT"), hint: "Set IP_HASH_SALT" },
    { name: "Failure alerts by text (Twilio SMS or ntfy)", on: textAlertsConfigured(), hint: "Optional: set ALERT_SMS_TO plus TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, or NTFY_TOPIC for the free ntfy app" },
    { name: "Email (Resend)", on: emailConfigured(), hint: "Set RESEND_API_KEY (and EMAIL_FROM on a verified domain) for test emails and broadcasts" },
  ];
}

/** Every account (auth.users, all pages, newest first as GoTrue lists them). */
async function allUsers() {
  const db = adminClient();
  const out: User[] = [];
  for (let page = 1; page <= 50; page++) {
    const { data } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    const users = data?.users ?? [];
    out.push(...users);
    if (users.length < 1000) break;
  }
  return out;
}

/** Every account with an email (auth.users, all pages). */
async function accountEmails() {
  const out: { email: string; updates: boolean }[] = [];
  // Confirmed addresses only, and not banned accounts: anyone can sign up with someone else's address (and tick
  // "updates" for it), and unconfirmed sign-ups used to get every broadcast.
  for (const u of await allUsers()) {
    if (!u.email || !validEmail(u.email) || !u.email_confirmed_at) continue;
    if (u.banned_until && Date.parse(u.banned_until) > Date.now()) continue;
    out.push({ email: u.email, updates: u.user_metadata?.marketing_opt_in === true });
  }
  return out;
}

/**
 * Every row a table read returns, 1,000 a request (the server's usual row cap) until a short page; `read` gives the
 * order. A single read of profiles stopped at that cap in no fixed order: past 1,000 accounts whoever came back last
 * (often the newest change, a new subscriber) lost their plan in the Accounts list and dropped off the Premium card.
 */
async function paged<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await read(page * 1000, page * 1000 + 999);
    if (error) console.error("[owner] paged read failed", error);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

type SubFields = { plan?: string | null; subscription_status?: string | null };
/**
 * On a subscription right now: paid (active), on the free trial (trialing), or a renewal that failed and Stripe is still
 * retrying (past_due). The sync sets plan "free" on a past-due one (no paid features until the payment goes through), so
 * that one is picked by its status: picked by plan, the Premium card's "payment failed" rows could never show.
 */
const onSubscription = (p: SubFields | undefined) => (p?.subscription_status === "past_due" ? true : p?.plan === "sub" && ["active", "trialing"].includes(p?.subscription_status ?? ""));

const ACCOUNT_FOOTER = "You're getting this because you have an Unspool account.";

/** The panel's data, or with ?lookup=<ip or email, or part of one> the IP ↔ email lookup. */
export async function GET(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await owner();
  if (!viewer) return error(404, "Not found");
  const lock = await locked(viewer.realUserId!);
  if (lock) return lock;
  // This browser is the owner's: test accounts and signed-out tests made in it skip the per-network free limits.
  await markOwnerDevice(viewer.realUserId!);
  // And this network: signed-out tests from it (a private window, another browser) skip the free limits too.
  await rememberOwnerNetwork(await clientIpHash());
  const db = adminClient();
  const lookup = new URL(req.url).searchParams.get("lookup");
  if (lookup !== null) {
    if (lookup.trim().length < 2) return error(400, "Type at least 2 characters of an IP or email");
    return json(await lookupVisits(lookup));
  }

  // Every account: one page of 500 left the oldest out (no email on their payments and uploads, not findable to comp).
  const users = await allUsers();
  const profiles = await paged((from, to) =>
    db.from("profiles").select("id,email,plan,tier,comp_tier,subscription_status,billing_interval,current_period_end,stripe_subscription_id,updated_at,referred_by_share,signup_referrer,signup_landing,signup_app,signup_first_seen").order("id").range(from, to),
  );
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const { data: docs } = await db
    .from("documents")
    .select("id,user_id,file_name,status,error_detail,reel_count,created_at")
    .order("created_at", { ascending: false })
    .limit(40);
  const { data: docOwners } = await db.from("documents").select("user_id");
  const perUser = new Map<string, number>();
  for (const d of docOwners ?? []) if (d.user_id) perUser.set(d.user_id, (perUser.get(d.user_id) ?? 0) + 1);
  const { data: reelRows } = await db
    .from("reels")
    .select("id,document_id,index,title,status,error_detail,attempts,updated_at")
    .in("document_id", (docs ?? []).map((d) => d.id))
    .order("index");
  const { count: readyReels } = await db.from("reels").select("id", { count: "exact", head: true }).eq("status", "ready");

  const analytics = await visitAnalytics();
  const emailOf = new Map(users.map((u) => [u.id, u.email ?? null]));
  const accounts = users
    .map((u) => {
      const p = byId.get(u.id);
      const paying = onSubscription(p);
      return {
        id: u.id,
        email: u.email ?? "(no email)",
        provider: (u.app_metadata?.provider as string | undefined) ?? "email",
        joined: u.created_at,
        lastIn: u.last_sign_in_at ?? null,
        owner: isOwnerEmail(u.email),
        // Your throwaway accounts ("1a" on Create account): listed, so you can delete them, but never counted as sign-ups.
        test: isOwnerTestEmail(u.email),
        comp: (p?.comp_tier as string | null) ?? null,
        subscription: paying ? `${p?.tier ?? "plus"}, ${p?.billing_interval === "year" ? "yearly" : "weekly"}, ${p?.subscription_status}` : null,
        documents: perUser.get(u.id) ?? 0,
        ips: analytics.ipsByUser[u.id] ?? [],
        cameFrom: cameFrom({
          referrer: (p?.signup_referrer as string | null) ?? null,
          landing: (p?.signup_landing as string | null) ?? null,
          app: (p?.signup_app as string | null) ?? null,
          firstSeen: (p?.signup_first_seen as string | null) ?? null,
          sharedRef: (p?.referred_by_share as string | null) ?? null,
        }),
      };
    })
    .sort((a, b) => Number(b.owner) - Number(a.owner) || b.joined.localeCompare(a.joined));

  // Premium users: everyone on a subscription right now (comped accounts are listed separately; yours and your test
  // accounts left out), newest change first, so a new payment shows up at the top. Counted over all of them, listed 25:
  // the list used to keep 25 rows in no order before sorting and count only those, so a new payment could be dropped.
  // With each listed one's next payment, read live from Stripe (owner's call, Dec 9 2026: when the next charge is due,
  // trials included), one request each; the stored period end if Stripe can't be read.
  const subscribers = profiles
    .filter((p) => onSubscription(p))
    .filter((p) => !excludedFromResults(emailOf.get(p.id) ?? (p.email as string | null) ?? null))
    .sort((a, b) => ((b.updated_at as string | null) ?? "").localeCompare((a.updated_at as string | null) ?? ""));
  const premium = await Promise.all(
    subscribers.slice(0, 25).map(async (p) => {
      const next = p.stripe_subscription_id ? await nextCharge(p.stripe_subscription_id as string) : null;
      return {
        email: emailOf.get(p.id) ?? (p.email as string | null) ?? "(no email)",
        tier: p.tier ?? "plus",
        interval: p.billing_interval ?? "week",
        status: p.subscription_status as string,
        since: (p.updated_at as string | null) ?? null,
        renews: (p.current_period_end as string | null) ?? null,
        next: next ?? { at: (p.current_period_end as string | null) ?? null, cents: null, currency: "usd", cancels: false, trial: p.subscription_status === "trialing", started: null, canceledAt: null, why: null },
      };
    }),
  );
  const withStatus = (status: string) => subscribers.filter((p) => p.subscription_status === status).length;

  return json({
    premium,
    build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    openAccess: (await appSettings()).openAccess,
    stats: {
      accounts: accounts.length,
      // Paying: an active subscription. Free trials (most end within the day) and failed renewals are counted apart.
      paying: withStatus("active"),
      // The Premium card's split: paid (active), on the free trial (Stripe "trialing"), payment failing (past_due).
      paid: withStatus("active"),
      trialing: withStatus("trialing"),
      pastDue: withStatus("past_due"),
      comped: accounts.filter((a) => a.comp).length,
      documents: docOwners?.length ?? 0,
      readyReels: readyReels ?? 0,
    },
    deployment: await deployment(),
    accounts,
    visits: analytics.visits,
    coverage: analytics.coverage,
    uniques: analytics.uniques,
    addresses: analytics.addresses,
    beforeSignup: analytics.beforeSignup,
    starts: analytics.starts,
    devices: analytics.devices,
    social: analytics.social,
    daily: analytics.daily,
    hourly: analytics.hourly,
    arrivals: analytics.arrivals,
    paywall: analytics.paywall,
    funnel: analytics.funnel,
    documents: (docs ?? []).map((d) => {
      const mine = (reelRows ?? []).filter((r) => r.document_id === d.id);
      return {
        id: d.id,
        file: d.file_name,
        email: d.user_id ? emailOf.get(d.user_id) ?? "(deleted)" : "(signed out)",
        status: d.status,
        error: d.error_detail,
        ready: mine.filter((r) => r.status === "ready").length,
        total: d.reel_count ?? mine.length,
        at: d.created_at,
        reels: mine.map((r) => ({ id: r.id, index: r.index, title: r.title, status: r.status, error: r.error_detail, attempts: r.attempts, at: r.updated_at })),
      };
    }),
  });
}

type Body = { action?: string; userId?: string; tier?: string; on?: boolean; to?: string; subject?: string; message?: string; audience?: string; confirm?: string; slug?: string };

/**
 * { action: "plan", userId, tier } · { action: "delete", userId } · { action: "open_access", on } ·
 * { action: "test_email", to } · { action: "outcomes" } · { action: "audience" } ·
 * { action: "broadcast", subject, message, audience: "updates"|"everyone", confirm: "SEND" }.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const me = await owner();
  if (!me) return error(404, "Not found");
  const lock = await locked(me.realUserId!);
  if (lock) return lock;
  const body = (await req.json().catch(() => ({}))) as Body;
  const db = adminClient();
  // Anything that changes the site or someone's account needs a fresh confirmation, and is logged.
  const CHANGES = ["open_access", "broadcast", "plan", "delete", "revoke_share"];
  if (CHANGES.includes(body.action ?? "")) {
    if (!(await ownerStepUp(me.realUserId!))) return error(403, STEP_UP_MESSAGE, { code: "step_up" });
    await ownerAudit(me.realUserId, body.action!, body.userId ?? null, {
      ...(body.action === "open_access" ? { on: body.on } : {}),
      ...(body.action === "plan" ? { tier: body.tier } : {}),
      ...(body.action === "broadcast" ? { audience: body.audience, subject: body.subject?.slice(0, 200) } : {}),
      ...(body.action === "revoke_share" ? { slug: body.slug?.slice(0, 200) } : {}),
    });
  }

  if (body.action === "open_access") {
    if (typeof body.on !== "boolean") return error(400, "Say on or off");
    if (!(await setOpenAccess(body.on))) return error(500, "Couldn't save the setting");
    return json({ ok: true, openAccess: body.on });
  }

  if (body.action === "test_email") {
    const to = body.to?.trim() ?? "";
    if (!validEmail(to)) return error(400, "That doesn't look like an email address");
    if (!emailConfigured()) return error(503, "RESEND_API_KEY isn't set, so no email can be sent");
    const err = await sendEmail({ to, ...compose("Unspool test email", "This is a test email from the Unspool owner panel. If you can read it, sending works.", "Sent from the Unspool owner panel.", { headline: "Sending works" }) });
    if (err) return error(502, `Resend refused it: ${err}`);
    return json({ ok: true });
  }

  if (body.action === "test_text") {
    if (!textAlertsConfigured()) return error(400, "Text alerts aren't set up: add the Twilio variables (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, ALERT_SMS_TO) or NTFY_TOPIC in Vercel.");
    const errs = await sendAlertText("Unspool test alert", "Text alerts work. You'll get one like this if uploads start failing.");
    if (errs.length) return error(502, errs.join(", "));
    return json({ ok: true });
  }
  if (body.action === "outcomes") {
    const profiles = await paged((from, to) => db.from("profiles").select("id,email,plan,tier,billing_interval,subscription_status,trial_used,comp_tier,updated_at").order("id").range(from, to));
    const rows = profiles.filter((p) => !excludedFromResults(p.email));
    const KEYS = ["trialing", "active", "past_due", "canceled", "none"] as const;
    const bucket = (s: string | null) => ((KEYS as readonly string[]).includes(s ?? "") ? (s as (typeof KEYS)[number]) : "none");
    const since = new Date(Date.now() - 90 * 864e5).toISOString();
    const { data: pressedRows } = await db.from("visits").select("user_id").eq("checkout", true).not("user_id", "is", null).gte("started_at", since).limit(5000);
    const pressed = new Set((pressedRows ?? []).map((r) => r.user_id as string));
    const statusOf = new Map(rows.map((p) => [p.id, bucket(p.subscription_status)]));
    const pressedList = [...pressed].filter((id) => statusOf.has(id));
    return json({
      groups: KEYS.map((k) => {
        const list = rows.filter((p) => bucket(p.subscription_status) === k);
        return {
          key: k,
          count: list.length,
          accounts: (k === "none" ? list.filter((p) => p.trial_used) : list)
            .sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""))
            .slice(0, 12)
            .map((p) => ({ email: p.email ?? "(no email)", tier: p.tier, interval: p.billing_interval, trialUsed: Boolean(p.trial_used), comp: p.comp_tier })),
        };
      }),
      checkout: {
        pressed: pressedList.length,
        trialing: pressedList.filter((id) => statusOf.get(id) === "trialing").length,
        paying: pressedList.filter((id) => ["active", "past_due"].includes(statusOf.get(id) ?? "")).length,
      },
    });
  }

  if (body.action === "audience") {
    const list = await accountEmails();
    return json({ everyone: list.length, updates: list.filter((a) => a.updates).length, configured: emailConfigured() });
  }

  if (body.action === "broadcast") {
    if (body.confirm !== "SEND") return error(400, "Type SEND to confirm");
    if (!emailConfigured()) return error(503, "RESEND_API_KEY isn't set, so no email can be sent");
    const subject = body.subject?.trim().slice(0, 200) ?? "";
    const message = body.message?.trim().slice(0, 20_000) ?? "";
    if (!subject || !message) return error(400, "Write a subject and a message");
    if (body.audience !== "updates" && body.audience !== "everyone") return error(400, "Pick an audience");
    const list = (await accountEmails()).filter((a) => body.audience === "everyone" || a.updates);
    const off = await unsubscribedSet();
    const to = [...new Set(list.map((a) => a.email.toLowerCase()))].filter((t) => !off.has(t));
    if (!to.length) return error(400, "Nobody to send to");
    // Each message carries its own working unsubscribe link (footer and one-click header).
    const { sent, errors } = await sendBatch(
      to.map((t) => {
        const link = unsubscribeUrl(t);
        return { to: t, ...compose(subject, message, ACCOUNT_FOOTER, { unsubscribe: link }) };
      }),
    );
    if (!sent) return error(502, `Nothing was sent: ${errors[0] ?? "unknown error"}`);
    return json({ ok: true, sent, failed: to.length - sent, errors: errors.slice(0, 3) });
  }

  // Take a public share link down (a reported scam or abuse page): it 404s at once, its media within minutes.
  if (body.action === "revoke_share") {
    const slug = (body.slug ?? "").trim().replace(/^.*\/r\//, "").replace(/[/?#].*$/, "");
    if (!/^[A-Za-z0-9_-]{8,16}$/.test(slug)) return error(400, "Paste the link or its code");
    const { data, error: e } = await db.from("reel_shares").update({ revoked_at: new Date().toISOString() }).eq("id", slug).is("revoked_at", null).select("id");
    if (e) return error(500, "Couldn't take it down");
    return json({ ok: true, revoked: data?.length ?? 0 });
  }

  if (!body.userId || !/^[0-9a-f-]{36}$/i.test(body.userId)) return error(400, "Pick an account");

  if (body.action === "plan") {
    const tier = body.tier ?? "";
    if (!["free", "plus", "pro", "ultra"].includes(tier)) return error(400, "Unknown plan");
    const { error: upErr } = await db.from("profiles").update({ comp_tier: tier === "free" ? null : tier }).eq("id", body.userId);
    if (upErr) return error(500, "Couldn't change the plan");
    return json({ ok: true });
  }

  if (body.action === "delete") {
    if (body.userId === me.realUserId) return error(400, "The owner account can't be deleted from here");
    // The same full deletion as the account's own "Delete account" (visit log scrub, account_deleted flag included).
    const { data: target } = await db.auth.admin.getUserById(body.userId);
    const done = await deleteAccount(body.userId, target?.user?.email ?? null, { cancelSubscription: true });
    if (!done.ok) return error(done.status, done.message);
    return json({ ok: true });
  }

  return error(400, "Unknown action");
}
