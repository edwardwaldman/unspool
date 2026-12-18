// A renewal's (or a trial's first) new period opens only once its invoice is paid (src/lib/stripe.ts unpaidNewPeriod),
// driven through the real Stripe webhook route (src/app/api/stripe/webhook/route.ts), offline: events are signed here
// with a test secret (the real Stripe library checks the signature), Stripe's API is a stand-in and the database answers
// from memory. Nothing real is called, charged or sent (no email key, so no email goes anywhere). Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/renewal-hold-test.mts
// Checks:
// - a renewal synced while its invoice is still a draft keeps the paid week's period (and its allowance); invoice.paid
//   then opens the new week;
// - a trial that turned active with its first invoice still a draft keeps the trial's limits until that invoice is paid;
// - a yearly plan switched to weekly at its renewal keeps its last yearly week until the first weekly invoice is paid;
// - a renewal whose charge fails (past_due) drops paid access as before;
// - nothing is held back when the invoice is already paid, when it's for nothing ($0), when it can't be read (opens as
//   before), for an upgrade inside the same period, or for a different (new) subscription.
import { register } from "node:module";
import { mock } from "node:test";

const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
const NEXT_SERVER = `export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

const SECRET = "whsec_offline_renewal_test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_WEBHOOK_SECRET = SECRET;
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";
delete process.env.RESEND_API_KEY;
for (const k of Object.keys(process.env)) if (k.startsWith("STRIPE_PRICE_")) delete process.env[k];

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---- The database: any table, in memory, behind a PostgREST stand-in ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const table = (name: string) => (db[name] ??= []);
const UNIQUE: Record<string, (r: Row) => string | null> = {
  credit_events: (r) => (r.kind === "topup" && r.stripe_session_id ? String(r.stripe_session_id) : null),
  billing_events: (r) => (r.ref ? String(r.ref) : null),
  trial_users: (r) => String(r.user_id),
};
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "on_conflict", "limit", "order", "columns", "offset"].includes(col)) continue;
    const v = row[col];
    if (f.startsWith("eq.")) {
      if (String(v) !== f.slice(3)) return false;
    } else if (f.startsWith("neq.")) {
      if (String(v) === f.slice(4)) return false;
    } else if (f === "is.null") {
      if (v !== null && v !== undefined) return false;
    } else if (f === "not.is.null") {
      if (v === null || v === undefined) return false;
    } else if (f.startsWith("in.(")) {
      if (!f.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(v))) return false;
    }
  }
  return true;
}
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  if (url.pathname.startsWith("/rest/v1/rpc/")) return reply(true);
  if (url.pathname.startsWith("/auth/v1/")) return reply({ msg: "User not found" }, 404);
  const rows = table(url.pathname.replace("/rest/v1/", ""));
  const headers = new Headers(init?.headers);
  const prefer = headers.get("Prefer") ?? "";
  const single = (headers.get("Accept") ?? "").includes("vnd.pgrst.object");
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  const found = rows.filter((r) => matches(r, url.searchParams));
  const answer = (list: Row[], status = 200) => {
    if (single) return list.length === 1 ? reply(list[0], status) : list.length === 0 && !prefer ? reply({ code: "PGRST116", message: "no rows" }, 406) : reply(list[0] ?? null, status);
    return reply(list, status, { "Content-Range": `${list.length ? `0-${list.length - 1}` : "*"}/${list.length}` });
  };
  if (method === "GET" || method === "HEAD") return answer(found);
  if (method === "PATCH") {
    for (const r of found) Object.assign(r, body);
    return prefer.includes("return=representation") ? answer(found) : reply(null, 204);
  }
  if (method === "DELETE") {
    db[url.pathname.replace("/rest/v1/", "")] = rows.filter((r) => !found.includes(r));
    return reply(null, 204);
  }
  if (method === "POST") {
    const inserted: Row[] = [];
    for (const r of (Array.isArray(body) ? body : [body]) as Row[]) {
      const key = UNIQUE[url.pathname.replace("/rest/v1/", "")]?.(r) ?? null;
      if (key !== null && rows.some((x) => UNIQUE[url.pathname.replace("/rest/v1/", "")]!(x) === key)) {
        if (prefer.includes("resolution=ignore-duplicates")) continue;
        return reply({ code: "23505", message: "duplicate key value violates unique constraint" }, 409);
      }
      const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r };
      rows.push(row);
      inserted.push(row);
    }
    return prefer.includes("return=representation") ? answer(inserted, 201) : reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- Stripe: the real library for signatures, a stand-in for its API ----
const RealStripe = (await import("stripe")).default;
const real = new RealStripe("sk_test_offline");
type Invoice = { id: string; object: "invoice"; status: string; amount_due: number; amount_paid: number; billing_reason: string; created: number; currency: string; parent: { subscription_details: { subscription: string } } };
type Sub = { id: string; object: "subscription"; customer: string; status: string; metadata: Record<string, string>; latest_invoice: string | null; items: { data: { price: Row; current_period_start: number; current_period_end: number }[] }; trial_start: number | null; trial_end: number | null; cancel_at_period_end: boolean; cancel_at: number | null; default_payment_method: null };
const stripeState = { subs: new Map<string, Sub>(), invoices: new Map<string, Invoice>(), invoiceReads: 0, invoiceFails: false };
const now = () => Math.floor(Date.now() / 1000);
const DAY = 86400;
const price = (tier: string) => ({ id: `price_${tier}`, unit_amount: tier === "pro" ? 999 : 399, recurring: { interval: "week" }, metadata: { tier }, lookup_key: `unspool_${tier}_${tier === "pro" ? 999 : 399}_week` });
class FakeStripe {
  webhooks = real.webhooks;
  subscriptions = {
    retrieve: async (id: string) => {
      const s = stripeState.subs.get(id);
      if (!s) throw Object.assign(new Error(`No such subscription: ${id}`), { code: "resource_missing" });
      return structuredClone(s);
    },
    update: async (id: string) => structuredClone(stripeState.subs.get(id)!),
  };
  invoices = {
    retrieve: async (id: string) => {
      stripeState.invoiceReads++;
      if (stripeState.invoiceFails) throw Object.assign(new Error("Stripe is unreachable"), { type: "StripeConnectionError" });
      const inv = stripeState.invoices.get(id);
      if (!inv) throw Object.assign(new Error(`No such invoice: ${id}`), { code: "resource_missing" });
      return structuredClone(inv);
    },
    list: async ({ subscription }: { subscription: string }) => ({
      data: [...stripeState.invoices.values()].filter((i) => i.parent.subscription_details.subscription === subscription && i.status === "paid"),
      has_more: false,
    }),
  };
  customers = { retrieve: async (id: string) => ({ id, invoice_settings: { default_payment_method: null } }) };
  paymentMethods = { retrieve: async () => null };
  checkout = { sessions: { list: async () => ({ data: [] }) } };
}
mock.module("stripe", { defaultExport: FakeStripe });

const { POST } = await import("../src/app/api/stripe/webhook/route.ts");
const { entitlementFor } = await import("../src/lib/credits.ts");
const { PLANS, TRIAL } = await import("../src/lib/plans.ts");

let seq = 0;
async function deliver(type: string, object: unknown) {
  const payload = JSON.stringify({ id: `evt_${++seq}`, object: "event", api_version: "2026-09-30.endive", created: now(), livemode: false, pending_webhooks: 1, request: null, type, data: { object } });
  const signature = real.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  const res = await POST(new Request("https://www.unspool.test/api/stripe/webhook", { method: "POST", headers: { "content-type": "application/json", "stripe-signature": signature }, body: payload }));
  return res.status;
}

const USER = "22222222-2222-4222-8222-222222222222";
const CUSTOMER = "cus_renew";
const iso = (s: number) => new Date(s * 1000).toISOString();
const profile = () => table("profiles")[0];
const ent = () => entitlementFor(profile() as never);
/** An account on `status` for the period [start, end), as syncSubscription last wrote it. */
function reset(status: "active" | "trialing", start: number, end: number, tier = "plus", subId = "sub_r") {
  for (const k of Object.keys(db)) delete db[k];
  stripeState.subs.clear();
  stripeState.invoices.clear();
  stripeState.invoiceReads = 0;
  stripeState.invoiceFails = false;
  table("profiles").push({ id: USER, email: null, stripe_customer_id: CUSTOMER, plan: "sub", tier, stripe_subscription_id: subId, subscription_status: status, current_period_start: iso(start), current_period_end: iso(end), billing_interval: "week", allowance_override: null, allowance_period: null, trial_used: status === "trialing", comp_tier: null, owner_view: null, checkout_nudge_sent_at: null });
}
/** Stripe's side: the subscription now in [start, end) with `latest` as its latest invoice. */
function stripeSub(status: string, start: number, end: number, latest: Invoice | null, tier = "plus", id = "sub_r", trial: [number, number] | null = null) {
  if (latest) stripeState.invoices.set(latest.id, latest);
  stripeState.subs.set(id, { id, object: "subscription", customer: CUSTOMER, status, metadata: { user_id: USER }, latest_invoice: latest?.id ?? null, items: { data: [{ price: price(tier), current_period_start: start, current_period_end: end }] }, trial_start: trial?.[0] ?? null, trial_end: trial?.[1] ?? null, cancel_at_period_end: false, cancel_at: null, default_payment_method: null });
}
const invoice = (id: string, status: string, due: number, reason = "subscription_cycle", sub = "sub_r"): Invoice => ({ id, object: "invoice", status, amount_due: due, amount_paid: status === "paid" ? due : 0, billing_reason: reason, created: now(), currency: "usd", parent: { subscription_details: { subscription: sub } } });
const subUpdated = (id = "sub_r") => deliver("customer.subscription.updated", { id, object: "subscription" });

const week1 = now() - 7 * DAY + 600; // the paid week, just ended
const week2 = week1 + 7 * DAY;

// 1. A renewal synced while its invoice is still a draft, then paid.
{
  reset("active", week1, week2);
  // The week that just ended was paid for (its invoice, earlier).
  stripeState.invoices.set("in_week1", { ...invoice("in_week1", "paid", 399, "subscription_create"), created: week1 });
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_week2", "draft", 399));
  check((await subUpdated()) === 200, "renewal: subscription.updated 200");
  check(profile().current_period_start === iso(week1) && profile().current_period_end === iso(week2), "renewal with a draft invoice: the account stays on the week it paid for");
  check(profile().plan === "sub" && profile().tier === "plus" && profile().subscription_status === "active", "renewal with a draft invoice: still Plus and active");
  check(ent().periodStart === iso(week1) && ent().allowance === PLANS.plus.credits, `entitlement: last week's period, not a fresh one (${ent().periodStart})`);
  check(stripeState.invoiceReads === 1, `the latest invoice was read once (${stripeState.invoiceReads})`);
  // Synced again before the charge (a retried event, or the stale-subscription healer): still held.
  await subUpdated();
  check(profile().current_period_start === iso(week1), "synced again before the charge: still held");
  // The charge goes through.
  const paid = { ...stripeState.invoices.get("in_week2")!, status: "paid", amount_paid: 399 };
  stripeState.invoices.set("in_week2", paid);
  check((await deliver("invoice.paid", paid)) === 200, "invoice.paid: 200");
  check(profile().current_period_start === iso(week2) && profile().current_period_end === iso(week2 + 7 * DAY), "invoice.paid opens the new week");
  check(ent().periodStart === iso(week2) && ent().allowance === PLANS.plus.credits, "entitlement: the new week's allowance");
  check(!table("credit_events").some((r) => String(r.stripe_session_id).startsWith("bonus:")), "a renewal earns no first-payment bonus");
}

// 2. A renewal whose charge then fails: paid access stops (past_due is free), as before.
{
  reset("active", week1, week2);
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_fail", "draft", 399));
  await subUpdated();
  check(profile().current_period_start === iso(week1), "before the charge: held");
  stripeState.invoices.set("in_fail", { ...stripeState.invoices.get("in_fail")!, status: "open" });
  stripeState.subs.get("sub_r")!.status = "past_due";
  await subUpdated();
  check(profile().plan === "free" && profile().tier === "free" && profile().subscription_status === "past_due", "the charge failed: free, past_due");
  check(ent().tier === "free" && ent().allowance === 0, "entitlement: free, no weekly allowance");
}

// 3. A trial that turned active, its first invoice still a draft: the trial's limits until it's paid.
{
  const trialStart = now() - DAY - 1800;
  const trialEnd = now() - 1800;
  reset("trialing", trialStart, trialEnd);
  table("trial_users").push({ user_id: USER, subscription_id: "sub_r", confirmation_sent_at: iso(trialStart), reminder_email_id: "sent" });
  stripeState.invoices.set("in_trial", { ...invoice("in_trial", "paid", 0, "subscription_create"), amount_paid: 0, created: trialStart });
  stripeSub("active", trialEnd, trialEnd + 7 * DAY, invoice("in_first", "draft", 399), "plus", "sub_r", [trialStart, trialEnd]);
  await subUpdated();
  check(profile().subscription_status === "trialing" && profile().current_period_start === iso(trialStart), "trial ended, first invoice a draft: still on the trial");
  check(ent().trialing && ent().allowance === TRIAL.maxReels && ent().periodStart === iso(trialStart), `entitlement: the trial's ${TRIAL.maxReels} reels, not a paid week (${ent().allowance})`);
  const paid = { ...stripeState.invoices.get("in_first")!, status: "paid", amount_paid: 399 };
  stripeState.invoices.set("in_first", paid);
  await deliver("invoice.paid", paid);
  check(profile().subscription_status === "active" && profile().current_period_start === iso(trialEnd), "the first charge paid: active, the first paid week");
  check(!ent().trialing && ent().allowance === PLANS.plus.credits && ent().periodStart === iso(trialEnd), "entitlement: Plus's weekly allowance");
  check(table("credit_events").some((r) => r.stripe_session_id === `bonus:${USER}`), "the first paid charge still earns the first-payment bonus");
}

// 4. Nothing held back when there is nothing to wait for.
{
  reset("active", week1, week2);
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_paid", "paid", 399));
  await subUpdated();
  check(profile().current_period_start === iso(week2), "renewal already paid when synced: the new week at once");

  reset("active", week1, week2);
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_zero", "draft", 0));
  await subUpdated();
  check(profile().current_period_start === iso(week2), "a $0 renewal (nothing due): the new week at once");

  reset("active", week1, week2);
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_unread", "draft", 399));
  stripeState.invoiceFails = true;
  await subUpdated();
  check(profile().current_period_start === iso(week2), "the invoice can't be read: the new week opens, as before");

  // An upgrade inside the paid week, its proration invoice still open: same period, nothing to hold.
  reset("active", week2, week2 + 7 * DAY);
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_upgrade", "open", 600, "subscription_update"), "pro");
  await subUpdated();
  check(profile().tier === "pro" && profile().current_period_start === iso(week2), "an upgrade in the same week: Pro at once, same period");
  check(stripeState.invoiceReads === 0, `no invoice read for a change inside the same period (${stripeState.invoiceReads})`);

  // A new subscription (the account's earlier one ended): its own first period, never held against the old one.
  reset("active", week1, week2, "plus", "sub_old");
  stripeSub("active", week2, week2 + 7 * DAY, invoice("in_new", "open", 399, "subscription_create", "sub_new"), "plus", "sub_new");
  await subUpdated("sub_new");
  check(profile().stripe_subscription_id === "sub_new" && profile().current_period_start === iso(week2), "a different subscription: written as Stripe has it");
}

// 5. A yearly plan switched to weekly at its renewal (the switch waits for the end of the paid year), the first week's
// invoice still a draft: the account stays on its last yearly week, not on a "week" that began a year ago.
{
  const yearStart = now() - 365 * DAY - 600;
  const yearEnd = yearStart + 365 * DAY;
  reset("active", yearStart, yearEnd);
  Object.assign(profile(), { billing_interval: "year" });
  const lastSlice = yearStart + Math.floor((now() - yearStart) / (7 * DAY)) * 7 * DAY;
  stripeSub("active", yearEnd, yearEnd + 7 * DAY, invoice("in_weekly", "draft", 399));
  await subUpdated();
  check(profile().billing_interval === "year" && profile().current_period_start === iso(yearStart), `yearly to weekly, first week unpaid: still on the yearly period (${profile().billing_interval})`);
  check(ent().periodStart === iso(lastSlice), `entitlement: the last yearly week, not a week from a year ago (${ent().periodStart})`);
  const paid = { ...stripeState.invoices.get("in_weekly")!, status: "paid", amount_paid: 399 };
  stripeState.invoices.set("in_weekly", paid);
  await deliver("invoice.paid", paid);
  check(profile().billing_interval === "week" && ent().periodStart === iso(yearEnd), "the first weekly charge paid: the weekly period opens");
}

for (const cb of ((globalThis as { __afterCallbacks?: (() => unknown)[] }).__afterCallbacks ?? [])) await cb();

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
