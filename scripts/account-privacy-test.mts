// Account deletion, /reset and the Stripe email, offline: the database and Supabase Auth answer from this file and
// Stripe is a stand-in, so nothing real is called, charged or emailed. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/account-privacy-test.mts
// Checks:
// - deleting an account closes every Checkout page still open for it (trial, plan or top-up) before the login goes,
//   and fails closed (nothing deleted) when Stripe can't be asked or a page can't be closed; the "No charge was made"
//   email that a closed trial page would trigger is marked sent first;
// - the account's own delete still refuses while a trial or plan would charge, and ends what's left (a plan already
//   set to end at the period's close) straight away;
// - the owner panel's delete cancels every live subscription of the account, not only the one on the profile, and
//   deletes nothing if a cancel fails;
// - deletion drops the account id from the checkout-step log and the subscription from the trial card fingerprint;
// - /reset's rule (lib/recovery-session.ts): only a session that signed in from a reset link, recently;
// - the Stripe customer follows an email change, but not over an address changed in the billing portal, and only a
//   customer the app made for this account;
// - signing out ends this browser's session only (scope "local").
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { mock } from "node:test";

const NEXT_HEADERS = `export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => {}, delete: () => {} });
export const headers = async () => new Headers();`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { return new Response(JSON.stringify(body), init); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
delete process.env.RESEND_API_KEY;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---- The database and Supabase Auth: just what these modules touch ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
let authUsers: Row[] = [];
const deletedUsers: string[] = [];
const reset = () => {
  for (const k of ["profiles", "documents", "usage_events", "visits", "checkout_events", "trial_cards", "trial_users"]) db[k] = [];
  authUsers = [];
  deletedUsers.length = 0;
};
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "limit", "order", "columns"].includes(col)) continue;
    if (f.startsWith("eq.") && String(row[col]) !== decodeURIComponent(f.slice(3))) return false;
    if (f === "is.null" && row[col] !== null && row[col] !== undefined) return false;
  }
  return true;
}
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  const user = url.pathname.match(/^\/auth\/v1\/admin\/users\/([^/]+)$/);
  if (user) {
    const found = authUsers.find((u) => u.id === user[1]);
    if (method === "DELETE") {
      deletedUsers.push(user[1]);
      authUsers = authUsers.filter((u) => u.id !== user[1]);
      return reply({});
    }
    return found ? reply(found) : reply({ code: 404, error_code: "user_not_found", msg: "User not found" }, 404);
  }
  const rows = db[url.pathname.replace("/rest/v1/", "")];
  if (!rows) return reply([]);
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (method === "GET") {
    const hit = rows.filter((r) => matches(r, url.searchParams));
    return new Headers(init?.headers).get("Accept")?.includes("vnd.pgrst.object") ? (hit[0] ? reply(hit[0]) : reply({ code: "PGRST116" }, 406)) : reply(hit);
  }
  if (method === "PATCH") {
    for (const r of rows.filter((r) => matches(r, url.searchParams))) Object.assign(r, body);
    return reply(null, 204);
  }
  return reply([]);
}) as typeof fetch;

// ---- Stripe ----
type Sub = { id: string; customer: string; status: string; cancel_at_period_end: boolean; cancel_at: number | null };
type Session = { id: string; customer: string; status: "open" | "complete" | "expired"; mode: string };
let subs: Sub[] = [];
let sessions: Session[] = [];
let customers: { id: string; email: string | null; metadata: Record<string, string> }[] = [];
const calls: string[] = [];
// Whether the profile's "No charge was made" email was already marked sent each time a checkout page was closed.
const nudgeMarkedAtExpire: boolean[] = [];
const fail = new Set<string>(); // "list-sessions", "expire:<id>", "cancel:<id>", "list-subs"
const stripeError = (code = "api_error") => Object.assign(new Error("stripe test error"), { code });
class FakeStripe {
  customers = {
    retrieve: async (id: string) => {
      const c = customers.find((x) => x.id === id);
      if (!c) throw stripeError("resource_missing");
      return { object: "customer", ...c };
    },
    update: async (id: string, p: { email?: string; metadata?: Record<string, string> }) => {
      calls.push(`customer.update:${id}:${p.email ?? "-"}`);
      const c = customers.find((x) => x.id === id)!;
      if (p.email) c.email = p.email;
      Object.assign(c.metadata, p.metadata ?? {});
      return c;
    },
  };
  subscriptions = {
    list: async ({ customer }: { customer: string }) => {
      if (fail.has("list-subs")) throw stripeError();
      if (fail.has("no-such-customer")) throw stripeError("resource_missing");
      return { data: subs.filter((s) => s.customer === customer) };
    },
    retrieve: async (id: string) => {
      const s = subs.find((x) => x.id === id);
      if (!s) throw stripeError("resource_missing");
      return s;
    },
    cancel: async (id: string) => {
      calls.push(`cancel:${id}`);
      if (fail.has(`cancel:${id}`)) throw stripeError();
      const s = subs.find((x) => x.id === id)!;
      s.status = "canceled";
      return s;
    },
  };
  checkout = {
    sessions: {
      list: async ({ customer, status }: { customer: string; status: string }) => {
        if (fail.has("list-sessions")) throw stripeError();
        if (fail.has("no-such-customer")) throw stripeError("resource_missing");
        return { data: sessions.filter((s) => s.customer === customer && s.status === status) };
      },
      expire: async (id: string) => {
        calls.push(`expire:${id}`);
        nudgeMarkedAtExpire.push(Boolean(db.profiles[0]?.checkout_nudge_sent_at));
        const s = sessions.find((x) => x.id === id)!;
        if (fail.has(`expire:${id}`)) throw stripeError();
        if (fail.has(`paid-before-expire:${id}`)) {
          s.status = "complete";
          throw stripeError();
        }
        s.status = "expired";
        return s;
      },
      retrieve: async (id: string) => sessions.find((x) => x.id === id)!,
    },
  };
}
mock.module("stripe", { defaultExport: FakeStripe });
const deletedDocs: string[] = [];
mock.module(new URL("../src/lib/spool.ts", import.meta.url).href, { namedExports: { deleteDocument: async (d: { id: string }) => void deletedDocs.push(d.id) } });

const { deleteAccount } = await import("../src/lib/account-delete.ts");
const { customerEmailUpdate, syncCustomerEmail } = await import("../src/lib/stripe.ts");
const { fromResetLink, RESET_WINDOW_S } = await import("../src/lib/recovery-session.ts");

const USER = "11111111-2222-4333-8444-555555555555";
const CUS = "cus_test_1";
const account = (over: Row = {}) => {
  reset();
  subs = [];
  sessions = [];
  customers = [];
  calls.length = 0;
  nudgeMarkedAtExpire.length = 0;
  fail.clear();
  authUsers.push({ id: USER, email: "student@example.test", aud: "authenticated" });
  db.profiles.push({ id: USER, stripe_customer_id: CUS, stripe_subscription_id: null, subscription_status: null, ...over });
  db.checkout_events.push({ id: 1, event: "declined", user_id: USER, session_id: "cs_old" });
  db.trial_cards.push({ fingerprint: "fp_1", user_id: USER, subscription_id: "sub_trial" });
};
const sub = (id: string, status: string, extra: Partial<Sub> = {}): Sub => ({ id, customer: CUS, status, cancel_at_period_end: false, cancel_at: null, ...extra });

// ---- Deletion: open Checkout pages ----
account();
sessions = [
  { id: "cs_trial", customer: CUS, status: "open", mode: "subscription" },
  { id: "cs_topup", customer: CUS, status: "open", mode: "payment" },
  { id: "cs_other", customer: "cus_someone_else", status: "open", mode: "subscription" },
];
let r = await deleteAccount(USER, "student@example.test");
check(r.ok, "own delete with no subscription goes ahead");
check(calls.includes("expire:cs_trial") && calls.includes("expire:cs_topup"), "both open checkout pages (trial and top-up) are closed");
check(!calls.includes("expire:cs_other"), "another customer's checkout page is left alone");
check(calls.indexOf("expire:cs_trial") >= 0 && deletedUsers.includes(USER), "the login is deleted after the pages are closed");
check(db.checkout_events[0].user_id === null, "the checkout-step log loses the account id");
check(db.trial_cards[0].subscription_id === null, "the trial card fingerprint loses its subscription");
check(nudgeMarkedAtExpire.length === 2 && nudgeMarkedAtExpire.every(Boolean), "the \"No charge was made\" email is marked sent before any page is closed (its webhook can't email someone deleting their account)");

account();
sessions = [{ id: "cs_trial", customer: CUS, status: "open", mode: "subscription" }];
fail.add("list-sessions");
r = await deleteAccount(USER, "student@example.test");
check(!r.ok && r.status === 502 && !deletedUsers.length, "Stripe unreachable: nothing is deleted (fails closed)");

account();
fail.add("no-such-customer");
r = await deleteAccount(USER, "student@example.test");
check(r.ok && deletedUsers.includes(USER), "a customer Stripe doesn't know (other mode's keys, or deleted) doesn't block the delete");

account();
sessions = [{ id: "cs_trial", customer: CUS, status: "open", mode: "subscription" }];
fail.add("expire:cs_trial");
r = await deleteAccount(USER, "student@example.test");
check(!r.ok && r.status === 502 && !deletedUsers.length, "a page that can't be closed (still open): nothing is deleted");

account();
sessions = [{ id: "cs_trial", customer: CUS, status: "open", mode: "subscription" }];
fail.add("paid-before-expire:cs_trial");
subs = [sub("sub_new", "trialing")]; // what paying it at that moment made
r = await deleteAccount(USER, "student@example.test");
check(!r.ok && r.status === 409 && !deletedUsers.length, "a page paid just before it could be closed: its new trial blocks the delete");

// ---- Deletion: the account's own delete and subscriptions ----
account({ stripe_subscription_id: "sub_live", subscription_status: "trialing" });
subs = [sub("sub_live", "trialing")];
r = await deleteAccount(USER, "student@example.test");
check(!r.ok && r.status === 409 && r.code === "subscription_active", "own delete is refused while a trial would charge");
check(!calls.some((c) => c.startsWith("cancel:")) && !deletedUsers.length, "and nothing is cancelled or deleted");

account({ stripe_subscription_id: "sub_ending", subscription_status: "active" });
subs = [sub("sub_ending", "active", { cancel_at_period_end: true }), sub("sub_old", "canceled")];
r = await deleteAccount(USER, "student@example.test");
check(r.ok && deletedUsers.includes(USER), "own delete goes ahead when the plan is already set to end");
check(calls.includes("cancel:sub_ending") && !calls.includes("cancel:sub_old"), "the plan set to end is ended now; an ended one is left");

// ---- Deletion: the owner panel ----
account({ stripe_subscription_id: "sub_a", subscription_status: "trialing" });
subs = [sub("sub_a", "trialing"), sub("sub_b", "active"), sub("sub_c", "canceled")];
r = await deleteAccount(USER, null, { cancelSubscription: true });
check(r.ok && calls.includes("cancel:sub_a") && calls.includes("cancel:sub_b"), "owner delete cancels every live subscription, not only the profile's");
check(!calls.includes("cancel:sub_c"), "owner delete leaves an ended subscription alone");

account({ stripe_subscription_id: "sub_a", subscription_status: "canceled" });
subs = [sub("sub_a", "canceled"), sub("sub_b", "active")];
r = await deleteAccount(USER, null, { cancelSubscription: true });
check(r.ok && calls.includes("cancel:sub_b"), "owner delete cancels a live subscription even when the profile says canceled");

account({ stripe_subscription_id: "sub_a", subscription_status: "active" });
subs = [sub("sub_a", "active"), sub("sub_b", "active")];
fail.add("cancel:sub_b");
r = await deleteAccount(USER, null, { cancelSubscription: true });
check(!r.ok && r.status === 502 && !deletedUsers.length, "owner delete: a failed cancel deletes nothing");

account({ stripe_customer_id: null, stripe_subscription_id: "sub_solo", subscription_status: "active" });
subs = [sub("sub_solo", "active")];
r = await deleteAccount(USER, null, { cancelSubscription: true });
check(r.ok && calls.includes("cancel:sub_solo"), "owner delete: a subscription on the profile without a customer is cancelled");

// ---- /reset: only a session from a reset link ----
const now = 1_800_000_000;
const iso = (s: number) => new Date(s * 1000).toISOString();
check(fromResetLink([{ method: "recovery", timestamp: now - 60 }], null, now), "/reset: a recovery sign-in a minute ago");
check(!fromResetLink([{ method: "recovery", timestamp: now - RESET_WINDOW_S - 60 }], null, now), "/reset: not a recovery sign-in from hours ago");
check(fromResetLink([{ method: "otp", timestamp: now - 30 }], iso(now - 600), now), "/reset: a link sign-in after the reset email went out");
check(!fromResetLink([{ method: "password", timestamp: now - 3 * 86400 }], iso(now - 600), now), "/reset: not a session from before the reset email (computer left signed in)");
check(!fromResetLink([{ method: "password", timestamp: now - 3600 }], null, now), "/reset: not a password session with no reset email");
check(!fromResetLink([{ method: "oauth", timestamp: now - 60 }], iso(now - 5 * 3600), now), "/reset: not when the reset email is hours old");
check(!fromResetLink(["recovery"], iso(now - 60), now) && !fromResetLink(undefined, iso(now - 60), now), "/reset: no sign-in times, no form");

// ---- The Stripe customer's email ----
check(customerEmailUpdate({ email: "old@example.test", metadata: {} }, "new@example.test")?.email === "new@example.test", "email: a customer from before follows the account's new email");
check(customerEmailUpdate({ email: "old@example.test", metadata: { account_email: "old@example.test" } }, "new@example.test")?.email === "new@example.test", "email: follows an email change");
const kept = customerEmailUpdate({ email: "parent@example.test", metadata: { account_email: "old@example.test" } }, "new@example.test");
check(Boolean(kept) && kept!.email === undefined && kept!.metadata.account_email === "new@example.test", "email: one changed in the billing portal is kept");
check(customerEmailUpdate({ email: "new@example.test", metadata: { account_email: "New@Example.test" } }, "new@example.test") === null, "email: nothing to do when nothing changed");
check(customerEmailUpdate({ email: "a@example.test", metadata: {} }, null) === null, "email: no account email, no change");

account();
customers = [{ id: CUS, email: "old@example.test", metadata: { user_id: USER, account_email: "old@example.test" } }];
authUsers[0].email = "new@example.test";
await syncCustomerEmail(USER);
check(customers[0].email === "new@example.test" && customers[0].metadata.account_email === "new@example.test", "email: syncing after an email change updates the Stripe customer");
calls.length = 0;
await syncCustomerEmail(USER);
check(!calls.length, "email: a second sync changes nothing");

account();
customers = [{ id: CUS, email: "payer@example.test", metadata: {} }]; // made by Stripe for someone else who paid the plan
authUsers[0].email = "new@example.test";
await syncCustomerEmail(USER);
check(customers[0].email === "payer@example.test" && !calls.some((c) => c.startsWith("customer.update")), "email: a customer the app didn't make for this account (another payer's) keeps its email");

// ---- Signing out: this browser only ----
for (const f of ["src/components/auth/leave-device.ts", "src/app/auth/signout/route.ts"]) {
  const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  const outs = src.match(/auth\.signOut\([^)]*\)/g) ?? [];
  check(outs.length > 0 && outs.every((c) => /scope:\s*"local"/.test(c)), `sign-out in ${f} ends this browser's session only`);
}

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
