// The trial reminder (lib/trial-notice.ts), offline: the database and Resend are stand-ins, so nothing real is sent.
// Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/billing-trial-notice-test.mts
// Checks:
// - the reminder reads true even when the trial was cancelled after it was scheduled (it can't always be called off:
//   an API key with sending access only can't cancel a scheduled email): it never says the card will be charged
//   without "if you haven't cancelled", and tells someone who cancelled they won't be charged;
// - when Resend refuses the cancel, the row keeps the reminder's id (it used to say "cancelled"), and a trial that's
//   resumed doesn't get a second reminder scheduled next to the first;
// - when the cancel works, the row says "cancelled" and a resumed trial gets a new reminder.
import type Stripe from "stripe";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.RESEND_API_KEY = "re_test_offline";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

type Row = Record<string, unknown>;
const trialUsers: Row[] = [];
const scheduled: { id: string; subject: string; text: string; at: string | null; cancelled: boolean }[] = [];
let resendCanCancel = false;

/** The PostgREST filters lib/trial-notice.ts uses: eq., is.null, or=(a.is.null,a.eq.x). */
function matches(row: Row, params: URLSearchParams) {
  const one = (col: string, f: string) => (f === "is.null" ? row[col] == null : f.startsWith("eq.") ? String(row[col]) === f.slice(3) : true);
  for (const [col, f] of params) {
    if (["select", "limit"].includes(col)) continue;
    if (col === "or") {
      const parts = f.replace(/^\(|\)$/g, "").split(",");
      if (!parts.some((p) => { const [c, ...rest] = p.split("."); return one(c, rest.join(".")); })) return false;
    } else if (!one(col, f)) return false;
  }
  return true;
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (url.host === "supabase.test") {
    if (url.pathname.startsWith("/auth/v1/admin/users/")) return json({ id: url.pathname.split("/").pop(), email: "trial@example.test" });
    if (url.pathname !== "/rest/v1/trial_users") return json([]);
    const hit = trialUsers.filter((r) => matches(r, url.searchParams));
    if (method === "PATCH") for (const r of hit) Object.assign(r, body);
    return json(hit.map((r) => ({ ...r })));
  }
  if (url.host === "api.resend.com") {
    if (method === "POST" && url.pathname === "/emails") {
      const id = `em_${scheduled.length + 1}`;
      scheduled.push({ id, subject: body.subject, text: body.text, at: body.scheduled_at ?? null, cancelled: false });
      return json({ id });
    }
    const cancel = /^\/emails\/([\w-]+)\/cancel$/.exec(url.pathname);
    if (method === "POST" && cancel) {
      if (!resendCanCancel) return json({ statusCode: 401, name: "restricted_api_key", message: "This API key is restricted to only send emails" }, 401);
      const e = scheduled.find((x) => x.id === cancel[1]);
      if (e) e.cancelled = true;
      return json({ object: "email", id: cancel[1] });
    }
  }
  return json({ error: "offline" }, 404);
}) as typeof fetch;

const quiet = console.error;
console.error = () => {}; // the module logs the refused cancel; that's expected here

const { trialNotices, reminder } = await import("../src/lib/trial-notice.ts");

const now = Math.floor(Date.now() / 1000);
const sub = (id: string, over: Partial<Record<string, unknown>> = {}, days = 1) =>
  ({
    id,
    status: "trialing",
    cancel_at_period_end: false,
    cancel_at: null,
    trial_start: now,
    trial_end: now + days * 86_400,
    default_payment_method: "pm_test",
    metadata: { tier: "plus" },
    discounts: [],
    items: { data: [{ price: { unit_amount: 399, currency: "usd", recurring: { interval: "week", interval_count: 1 } } }] },
    ...over,
  }) as unknown as Stripe.Subscription;
const U1 = crypto.randomUUID();
const U2 = crypto.randomUUID();
const rowOf = (id: string) => trialUsers.find((r) => r.subscription_id === id)!;
const remindersFor = () => scheduled.filter((e) => e.at);

// 1. The reminder's words, for a one-day trial (reminded 3 hours before) and a longer one (a day before).
for (const days of [1, 3]) {
  const mail = reminder(sub("sub_copy"), (now + days * 86_400) * 1000);
  for (const [what, text] of [["text", mail.text], ["html", mail.html.replace(/<[^>]+>/g, " ").replace(/&#39;|&rsquo;/g, "'")]] as const) {
    const sentences = text.split(/(?<=[.!?])\s+/);
    const charging = sentences.filter((s) => /we'll charge|will be charged|we will charge/i.test(s));
    check(charging.length > 0 && charging.every((s) => /if you haven't cancelled|unless you('ve)? cancel/i.test(s)), `${days}-day trial (${what}): every "we'll charge" is conditional on not having cancelled`);
    check(/already cancelled\?[^.]*you won't be charged/i.test(text), `${days}-day trial (${what}): someone who cancelled is told they won't be charged`);
  }
}

// 2. Resend refuses the cancel (sending-only key): the row keeps the id, and resuming doesn't schedule a second one.
{
  resendCanCancel = false;
  trialUsers.push({ user_id: U1, subscription_id: "sub_restricted", confirmation_sent_at: null, reminder_email_id: null });
  await trialNotices(sub("sub_restricted"), U1);
  const first = rowOf("sub_restricted").reminder_email_id as string;
  check(remindersFor().length === 1 && first === remindersFor()[0].id, "a new trial schedules one reminder and stores its id");
  await trialNotices(sub("sub_restricted", { cancel_at_period_end: true }), U1);
  check(rowOf("sub_restricted").reminder_email_id === first, "a refused cancel leaves the reminder's id on the row (not \"cancelled\")");
  check(!remindersFor()[0].cancelled, "(the stand-in Resend kept it scheduled, as the real one does)");
  await trialNotices(sub("sub_restricted", { cancel_at_period_end: false }), U1);
  check(remindersFor().length === 1, "resuming the trial doesn't schedule a second reminder next to the uncancelled one");
}

// 3. The cancel works (a full-access key): the row says "cancelled", and a resumed trial gets a new reminder.
{
  resendCanCancel = true;
  scheduled.length = 0;
  trialUsers.push({ user_id: U2, subscription_id: "sub_full", confirmation_sent_at: null, reminder_email_id: null });
  await trialNotices(sub("sub_full"), U2);
  await trialNotices(sub("sub_full", { cancel_at_period_end: true }), U2);
  check(rowOf("sub_full").reminder_email_id === "cancelled" && remindersFor()[0]?.cancelled === true, "a cancel that works calls the reminder off and marks the row");
  await trialNotices(sub("sub_full", { cancel_at_period_end: false }), U2);
  check(remindersFor().length === 2 && rowOf("sub_full").reminder_email_id === remindersFor()[1].id, "resuming after a real cancel schedules a fresh reminder");
}

console.error = quiet;
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
