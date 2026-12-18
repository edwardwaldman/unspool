// The Stripe webhook (src/app/api/stripe/webhook/route.ts), offline: events are built here and signed with a test secret
// (the real Stripe library checks the signature), Stripe's API is a stand-in, the database answers from memory and email
// is a counter. Nothing real is called, charged or sent. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/stripe-webhook-test.mts
// Checks:
// - a missing, wrong or tampered signature is refused (400) and nothing is written;
// - the same event delivered twice changes nothing the second time (credits, purchases, emails);
// - subscription events read Stripe's current state, so a late or out-of-order event can't undo a newer one;
// - invoice.payment_failed drops paid access at once; customer.subscription.updated / deleted follow the plan;
// - charge.refunded: two partial refunds of a top-up take back their own shares (in either order, retried or not);
// - charge.dispute.created after a partial refund takes back only what's left of the pack, and a refund whose event is
//   handled after the dispute's (a late retry) takes nothing more;
// - a refunded or disputed first plan payment takes back the first-payment bonus; a refunded renewal doesn't;
// - checkout.session.expired sends at most one nudge, however often it's delivered.
import { register } from "node:module";
import { mock } from "node:test";

const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
const NEXT_SERVER = `export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

const SECRET = "whsec_offline_test_secret";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_WEBHOOK_SECRET = SECRET;
process.env.RESEND_API_KEY = "re_test_offline";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---- The database: the tables the webhook touches, in memory, behind a PostgREST stand-in ----
type Row = Record<string, unknown>;
const TABLES = ["profiles", "credit_events", "purchases", "checkout_events", "billing_events", "trial_users", "trial_cards", "thank_you_emails", "documents", "trial_notices"] as const;
const db: Record<string, Row[]> = {};
const resetDb = () => {
  for (const t of TABLES) db[t] = [];
};
resetDb();
/** One row per key, as the migrations' unique indexes say (the code relies on 23505 for idempotency). */
const UNIQUE: Record<string, (r: Row) => string | null> = {
  credit_events: (r) => (r.kind === "topup" && r.stripe_session_id ? String(r.stripe_session_id) : null),
  purchases: (r) => (r.stripe_session_id ? String(r.stripe_session_id) : null),
  billing_events: (r) => (r.ref ? String(r.ref) : null),
  thank_you_emails: (r) => String(r.key),
  trial_users: (r) => String(r.user_id),
  trial_cards: (r) => String(r.fingerprint),
};
const likeToRegex = (p: string) => new RegExp(`^${p.replace(/\\([\\%_])|([.*+?^${}()|[\]])|%|_/g, (m, esc, special) => (esc ? `\\${esc}` : special ? `\\${special}` : m === "%" ? ".*" : "."))}$`, "s");
function matches(row: Row, params: URLSearchParams) {
  for (const [col, raw] of params) {
    if (["select", "on_conflict", "limit", "order", "columns", "offset"].includes(col)) continue;
    const f = raw;
    const v = row[col];
    if (f.startsWith("eq.")) {
      if (String(v) !== f.slice(3)) return false;
    } else if (f.startsWith("neq.")) {
      if (String(v) === f.slice(4)) return false;
    } else if (f.startsWith("in.(")) {
      const list = f.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, ""));
      if (!list.includes(String(v))) return false;
    } else if (f === "is.null") {
      if (v !== null && v !== undefined) return false;
    } else if (f === "not.is.null") {
      if (v === null || v === undefined) return false;
    } else if (f.startsWith("like.")) {
      if (typeof v !== "string" || !likeToRegex(f.slice(5).replace(/\*/g, "%")).test(v)) return false;
    } else if (/^(gt|gte|lt|lte)\./.test(f)) {
      const [op, val] = [f.slice(0, f.indexOf(".")), f.slice(f.indexOf(".") + 1)];
      const a = typeof v === "number" ? v : Date.parse(String(v));
      const b = /^-?\d+(\.\d+)?$/.test(val) ? Number(val) : Date.parse(val);
      if (!(op === "gt" ? a > b : op === "gte" ? a >= b : op === "lt" ? a < b : a <= b)) return false;
    }
  }
  return true;
}
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const emails: { to: string; subject: string }[] = [];

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host === "api.resend.com") {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.pathname === "/emails" && method === "POST") emails.push({ to: String(body.to), subject: String(body.subject) });
    return reply({ id: `email_${emails.length}` });
  }
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  if (url.pathname.startsWith("/rest/v1/rpc/")) return reply(true);
  // auth.admin.getUserById: the account's address, for the receipts.
  const authUser = /^\/auth\/v1\/admin\/users\/([^/]+)$/.exec(url.pathname);
  if (authUser) {
    const p = db.profiles.find((r) => r.id === authUser[1]);
    return p ? reply({ id: p.id, email: p.email, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }) : reply({ msg: "User not found" }, 404);
  }
  const table = url.pathname.replace("/rest/v1/", "");
  const rows = db[table];
  if (!rows) return reply({ message: `no table ${table}` }, 404);
  const headers = new Headers(init?.headers);
  const prefer = headers.get("Prefer") ?? "";
  const single = (headers.get("Accept") ?? "").includes("vnd.pgrst.object");
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  const found = rows.filter((r) => matches(r, url.searchParams));
  const answer = (list: Row[], status = 200) => {
    if (single) return list.length === 1 ? reply(list[0], status) : reply({ code: "PGRST116", message: "not one row" }, 406);
    const range = { "Content-Range": `${list.length ? `0-${list.length - 1}` : "*"}/${list.length}` };
    return method === "HEAD" ? new Response(null, { status, headers: range }) : reply(list, status, range);
  };
  if (method === "GET" || method === "HEAD") return answer(found);
  if (method === "PATCH") {
    for (const r of found) Object.assign(r, body);
    return prefer.includes("return=representation") ? answer(found) : reply(null, 204);
  }
  if (method === "DELETE") {
    db[table] = rows.filter((r) => !found.includes(r));
    return reply(null, 204);
  }
  if (method === "POST") {
    const list = (Array.isArray(body) ? body : [body]) as Row[];
    const inserted: Row[] = [];
    for (const r of list) {
      const key = UNIQUE[table]?.(r) ?? null;
      if (key !== null && rows.some((x) => UNIQUE[table]!(x) === key)) {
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
type Sub = { id: string; customer: string; status: string; metadata: Record<string, string>; items: { data: { price: Row; current_period_start: number; current_period_end: number }[] }; trial_start: number | null; trial_end: number | null; cancel_at_period_end: boolean; cancel_at: number | null; default_payment_method: null };
const stripeState = {
  subs: new Map<string, Sub>(),
  sessions: [] as Row[],
  invoices: new Map<string, Row>(),
  cancelled: [] as string[],
  retrieves: 0,
};
const now = () => Math.floor(Date.now() / 1000);
const subOf = (id: string, customer: string, status: string, userId: string, tier = "plus"): Sub => ({
  id,
  customer,
  status,
  metadata: { user_id: userId },
  items: { data: [{ price: { id: `price_${tier}`, unit_amount: 399, recurring: { interval: "week" }, metadata: { tier }, lookup_key: `unspool_${tier}_399_week` }, current_period_start: now() - 3600, current_period_end: now() + 6 * 86400 }] },
  trial_start: null,
  trial_end: null,
  cancel_at_period_end: false,
  cancel_at: null,
  default_payment_method: null,
});
class FakeStripe {
  webhooks = real.webhooks;
  subscriptions = {
    retrieve: async (id: string) => {
      stripeState.retrieves++;
      const s = stripeState.subs.get(id);
      if (!s) throw Object.assign(new Error(`No such subscription: ${id}`), { code: "resource_missing" });
      return structuredClone(s);
    },
    cancel: async (id: string) => {
      const s = stripeState.subs.get(id)!;
      s.status = "canceled";
      stripeState.cancelled.push(id);
      return structuredClone(s);
    },
    update: async (id: string) => structuredClone(stripeState.subs.get(id)!),
  };
  checkout = { sessions: { list: async ({ payment_intent }: { payment_intent: string }) => ({ data: stripeState.sessions.filter((s) => s.payment_intent === payment_intent) }) } };
  invoices = {
    retrieve: async (id: string) => stripeState.invoices.get(id),
    list: async ({ subscription }: { subscription: string }) => ({ data: [...stripeState.invoices.values()].filter((i) => (i.parent as { subscription_details: { subscription: string } }).subscription_details.subscription === subscription), has_more: false }),
  };
  charges = { retrieve: async (id: string) => ({ id }) };
  customers = { retrieve: async (id: string) => ({ id, invoice_settings: { default_payment_method: null } }) };
  paymentMethods = { retrieve: async () => null };
}
mock.module("stripe", { defaultExport: FakeStripe });

const { POST } = await import("../src/app/api/stripe/webhook/route.ts");
const { FIRST_PAYMENT_BONUS } = await import("../src/lib/plans.ts");

let seq = 0;
function eventOf(type: string, object: Row, previous?: Row) {
  return { id: `evt_${++seq}`, object: "event", api_version: "2025-11-17.clover", created: now(), livemode: false, pending_webhooks: 1, request: null, type, data: { object, ...(previous ? { previous_attributes: previous } : {}) } };
}
async function deliver(event: unknown, opts: { secret?: string | null; tamper?: boolean } = {}) {
  const payload = JSON.stringify(event);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.secret !== null) headers["stripe-signature"] = real.webhooks.generateTestHeaderString({ payload, secret: opts.secret ?? SECRET });
  const res = await POST(new Request("https://www.unspool.test/api/stripe/webhook", { method: "POST", headers, body: opts.tamper ? payload.replace("evt_", "evt_x") : payload }));
  return res.status;
}
const topupRows = (sessionId: string) => db.credit_events.filter((r) => String(r.stripe_session_id).startsWith(sessionId));
const sumOf = (rows: Row[]) => rows.reduce((n, r) => n + Number(r.topup_delta), 0);

const USER = "11111111-1111-4111-8111-111111111111";
const CUSTOMER = "cus_A";
const freshProfile = (extra: Row = {}) => {
  resetDb();
  emails.length = 0;
  stripeState.subs.clear();
  stripeState.sessions = [];
  stripeState.invoices.clear();
  stripeState.cancelled = [];
  db.profiles.push({ id: USER, email: "student@example.test", stripe_customer_id: CUSTOMER, plan: "free", tier: "free", stripe_subscription_id: null, subscription_status: null, current_period_start: null, billing_interval: null, allowance_override: null, allowance_period: null, trial_used: false, checkout_nudge_sent_at: null, ...extra });
};
const profile = () => db.profiles[0];

// 1. Signatures
{
  freshProfile();
  const sess = { id: "cs_sig", object: "checkout.session", status: "complete", payment_status: "paid", metadata: { kind: "topup", user_id: USER, credits: "40" }, client_reference_id: USER, amount_total: 499, currency: "usd", customer: CUSTOMER };
  const e = eventOf("checkout.session.completed", sess);
  check((await deliver(e, { secret: null })) === 400, "no signature: 400");
  check((await deliver(e, { secret: "whsec_someone_else" })) === 400, "signed with another secret: 400");
  check((await deliver(e, { tamper: true })) === 400, "body changed after signing: 400");
  check(db.credit_events.length === 0 && db.purchases.length === 0 && db.checkout_events.length === 0, "a refused event writes nothing");
}

// 2. The same event twice
{
  freshProfile();
  const sess = { id: "cs_twice", object: "checkout.session", status: "complete", payment_status: "paid", metadata: { kind: "topup", user_id: USER, credits: "40" }, client_reference_id: USER, amount_total: 499, currency: "usd", customer: CUSTOMER, payment_intent: "pi_twice" };
  const e = eventOf("checkout.session.completed", sess);
  check((await deliver(e)) === 200, "a signed top-up checkout: 200");
  check((await deliver(e)) === 200, "the same event again: 200");
  check(sumOf(topupRows("cs_twice")) === 40 && topupRows("cs_twice").length === 1, "credits added once");
  check(db.purchases.length === 1, "one purchase row");
  check(emails.length === 1, `one thank-you email (${emails.length})`);
}

// 3. Subscriptions: current state from Stripe, late events can't undo newer ones
{
  freshProfile();
  stripeState.subs.set("sub_new", subOf("sub_new", CUSTOMER, "active", USER, "pro"));
  check((await deliver(eventOf("customer.subscription.updated", { id: "sub_new", object: "subscription", status: "active" }))) === 200, "subscription.updated: 200");
  check(profile().tier === "pro" && profile().plan === "sub" && profile().stripe_subscription_id === "sub_new", "subscription.updated: the account is on Pro");
  // A late event for an older subscription that has since ended.
  stripeState.subs.set("sub_old", subOf("sub_old", CUSTOMER, "canceled", USER, "plus"));
  await deliver(eventOf("customer.subscription.deleted", { id: "sub_old", object: "subscription", status: "canceled" }));
  check(profile().tier === "pro" && profile().stripe_subscription_id === "sub_new", "a late deleted event for an old subscription leaves the newer one");
  // Out of order: an "active" payload delivered after the subscription was cancelled reads the cancelled state.
  stripeState.subs.get("sub_new")!.status = "canceled";
  await deliver(eventOf("customer.subscription.created", { id: "sub_new", object: "subscription", status: "active" }));
  check(profile().tier === "free" && profile().plan === "free", "a stale 'active' payload after cancelling: the account follows Stripe (free)");
}

// 4. invoice.payment_failed
{
  freshProfile();
  stripeState.subs.set("sub_pf", subOf("sub_pf", CUSTOMER, "active", USER, "plus"));
  await deliver(eventOf("customer.subscription.updated", { id: "sub_pf", object: "subscription" }));
  check(profile().tier === "plus", "paying: Plus");
  stripeState.subs.get("sub_pf")!.status = "past_due";
  const before = stripeState.retrieves;
  check((await deliver(eventOf("invoice.payment_failed", { id: "in_pf", object: "invoice", parent: { subscription_details: { subscription: "sub_pf" } }, amount_paid: 0 }))) === 200, "invoice.payment_failed: 200");
  check(stripeState.retrieves === before + 1, "invoice.payment_failed reads the subscription from Stripe");
  check(profile().tier === "free" && profile().subscription_status === "past_due", "a failed renewal drops paid access at once");
  check((await deliver(eventOf("invoice.payment_failed", { id: "in_none", object: "invoice", parent: null, amount_paid: 0 }))) === 200, "a failed invoice with no subscription: ignored (200)");
}

// 5. Partial refunds of a top-up, retried and out of order
for (const order of ["in order", "out of order"] as const) {
  freshProfile();
  stripeState.sessions.push({ id: "cs_pack", payment_intent: "pi_pack", metadata: { kind: "topup", user_id: USER, credits: "100" }, client_reference_id: USER });
  const charge = (refunded: number) => ({ id: "ch_pack", object: "charge", amount: 1000, amount_refunded: refunded, payment_intent: "pi_pack", customer: CUSTOMER, created: now() });
  const first = eventOf("charge.refunded", charge(300), { amount_refunded: 0, refunded: false });
  const second = eventOf("charge.refunded", charge(600), { amount_refunded: 300 });
  const list = order === "in order" ? [first, second, second, first] : [second, first, first, second];
  for (const e of list) await deliver(e);
  check(sumOf(topupRows("cs_pack")) === -60, `two partial refunds (30% then 60% in all), ${order} and retried: 60 of 100 credits taken back (${sumOf(topupRows("cs_pack"))})`);
  // A dispute after them: only what's left.
  await deliver(eventOf("charge.dispute.created", { id: "dp_1", object: "dispute", charge: charge(600) }));
  await deliver(eventOf("charge.dispute.created", { id: "dp_1", object: "dispute", charge: charge(600) }));
  check(sumOf(topupRows("cs_pack")) === -100, `a dispute after the refunds takes back the rest, once (${sumOf(topupRows("cs_pack"))})`);
}

// 5b. A refund's event handled after the dispute's (its delivery retried late): the dispute already took the pack back
{
  freshProfile();
  stripeState.sessions.push({ id: "cs_late", payment_intent: "pi_late", metadata: { kind: "topup", user_id: USER, credits: "100" }, client_reference_id: USER });
  const charge = (refunded: number) => ({ id: "ch_late", object: "charge", amount: 1000, amount_refunded: refunded, payment_intent: "pi_late", customer: CUSTOMER, created: now() });
  await deliver(eventOf("charge.dispute.created", { id: "dp_late", object: "dispute", charge: charge(300) }));
  await deliver(eventOf("charge.refunded", charge(300), { amount_refunded: 0 }));
  await deliver(eventOf("charge.refunded", charge(300), { amount_refunded: 0 }));
  check(sumOf(topupRows("cs_late")) === -100, `a partial refund handled after the dispute takes nothing more (${sumOf(topupRows("cs_late"))} of 100)`);
}

// 6. The first-payment bonus goes with the payment that earned it
{
  freshProfile({ plan: "sub", tier: "plus", stripe_subscription_id: "sub_b", subscription_status: "active" });
  const bonus = FIRST_PAYMENT_BONUS.credits;
  stripeState.subs.set("sub_b", subOf("sub_b", CUSTOMER, "active", USER, "plus"));
  // The bonus as invoicePaid writes it, a minute after the first charge.
  const firstCharge = now() - 60;
  db.credit_events.push({ id: crypto.randomUUID(), subject: `u:${USER}`, kind: "topup", topup_delta: bonus, stripe_session_id: `bonus:${USER}`, created_at: new Date().toISOString() });
  // A renewal a week later is refunded: the subscription ends, the bonus stays.
  const renewal = { id: "ch_renew", object: "charge", amount: 399, amount_refunded: 399, payment_intent: "pi_renew", customer: CUSTOMER, created: now() + 7 * 86400 };
  await deliver(eventOf("charge.refunded", renewal, { amount_refunded: 0 }));
  check(sumOf(db.credit_events) === bonus, "a refunded renewal leaves the first-payment bonus");
  check(stripeState.cancelled.includes("sub_b"), "a refunded subscription payment ends the subscription");
  // The first payment is disputed (and the event retried): the bonus is taken back once.
  const first = { id: "ch_first", object: "charge", amount: 399, amount_refunded: 0, payment_intent: "pi_first", customer: CUSTOMER, created: firstCharge };
  await deliver(eventOf("charge.dispute.created", { id: "dp_b", object: "dispute", charge: first }));
  await deliver(eventOf("charge.dispute.created", { id: "dp_b", object: "dispute", charge: first }));
  check(sumOf(db.credit_events) === 0, `a disputed first payment takes the bonus back, once (balance ${sumOf(db.credit_events)})`);
}

// 7. checkout.session.expired: one nudge at most
{
  freshProfile();
  const sess = { id: "cs_exp", object: "checkout.session", status: "expired", payment_status: "unpaid", metadata: { kind: "subscription", user_id: USER, tier: "plus" }, client_reference_id: USER, customer: CUSTOMER, created: now() - 3600, expires_at: now() };
  const e = eventOf("checkout.session.expired", sess);
  check((await deliver(e)) === 200 && (await deliver(e)) === 200, "checkout.session.expired twice: 200");
  check(emails.length <= 1, `at most one nudge email (${emails.length})`);
  check(db.checkout_events.filter((r) => r.event === "expired").length >= 1, "the expiry is logged for the funnel");
}

// Work left for after the response (none of these handlers should leave any).
for (const cb of ((globalThis as { __afterCallbacks?: (() => unknown)[] }).__afterCallbacks ?? [])) await cb();

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
