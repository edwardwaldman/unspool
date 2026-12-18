// The checkout and plan flow, offline: the database, Stripe and Resend are stand-ins and the signed-in viewer is made
// up, so nothing real is called, charged or emailed. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/billing-flow-test.mts
// Checks:
// - the free trial (Ultra's features, on the Plus price) can edit reels, as the reel menu offers; Plus still can't;
// - /profile shows a trial as "Ultra trial" with no "Upgrade to Pro" (which ended the trial and charged Pro);
// - a booked plan change is released only after the switch page's setup is ready, so a setup failure keeps it;
// - the cancel link carries the plan or pack that was picked, and "Try again" rebuilds exactly that checkout;
// - the trial checkout is marked, and the "No charge was made" email goes to trial checkouts only;
// - a trial ended early by a plan switch calls off its scheduled reminder (a trial that ran its course doesn't try);
// - the buy buttons' request (requestCheckout): a dropped connection, a booked change asked about, a "no", sign-in;
// - the credits store: one request and one poll for every component that shows the credits, ready for one opened later.
import { register } from "node:module";
import { mock } from "node:test";

const ROOT = new URL("../", import.meta.url);
const src = (p: string) => new URL(`src/${p}`, ROOT).href;

// next/headers (request-only) and next/server stubs; .tsx files (the profile page) transpiled with TypeScript.
const NEXT_HEADERS = `export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => {}, delete: () => {} }); export const headers = async () => new Headers();`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
// next/link and next/navigation as plain stubs: the profile page is walked as an element tree, never rendered.
const NEXT_LINK = `export default function Link() { return null; }`;
const NEXT_NAVIGATION = `export const redirect = () => undefined; export const useRouter = () => ({}); export const useSearchParams = () => new URLSearchParams();`;
const TS = new URL("node_modules/typescript/lib/typescript.js", ROOT).href;
register(
  `data:text/javascript,${encodeURIComponent(`
import ts from ${JSON.stringify(TS)};
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
export async function resolve(s, c, next) {
  if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true };
  if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true };
  if (s === "next/link") return { url: "data:text/javascript,${encodeURIComponent(NEXT_LINK)}", shortCircuit: true };
  if (s === "next/navigation") return { url: "data:text/javascript,${encodeURIComponent(NEXT_NAVIGATION)}", shortCircuit: true };
  return next(s, c);
}
export async function load(url, c, next) {
  if (!url.startsWith("file:") || !new URL(url).pathname.endsWith(".tsx")) return next(url, c);
  const file = fileURLToPath(url);
  const out = ts.transpileModule(readFileSync(file, "utf8"), { fileName: file, compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return { format: "module", source: out.outputText, shortCircuit: true };
}`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_ACCOUNT_ID = "acct_unspool_test";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";
process.env.RESEND_API_KEY = "re_test_offline";
for (const k of ["STRIPE_PRICE_PLUS", "STRIPE_PRICE_PRO", "STRIPE_PRICE_ULTRA", "PRICE_PLUS_CENTS", "EMAIL_FROM"]) delete process.env[k];

let failures = 0;
const check = (ok: boolean, what: string, detail?: unknown) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${!ok && detail !== undefined ? `\n     got: ${JSON.stringify(detail)}` : ""}`);
};
const section = (name: string) => console.log(`\n# ${name}`);

// ---- The database: the tables these modules touch ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = { profiles: [], trial_users: [], email_unsubscribes: [], billing_events: [], experiments: [], experiment_assignments: [], visits: [] };
const one = (row: Row, col: string, f: string) => {
  const v = row[col];
  if (f === "is.null") return v === null || v === undefined;
  if (f.startsWith("eq.")) return String(v) === decodeURIComponent(f.slice(3));
  if (f.startsWith("in.(")) return f.slice(4, -1).split(",").map((s) => decodeURIComponent(s).replace(/^"|"$/g, "")).includes(String(v));
  return true;
};
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "limit", "order", "on_conflict", "columns"].includes(col)) continue;
    if (col === "or") {
      const parts = f.replace(/^\(|\)$/g, "").split(",");
      if (!parts.some((p) => one(row, p.split(".")[0], p.split(".").slice(1).join(".")))) return false;
    } else if (!one(row, col, f)) return false;
  }
  return true;
}
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// ---- Resend: emails sent or scheduled, and cancel calls ----
const emails: { id: string; to: string; subject: string; text: string; at: string | null; cancelled: boolean }[] = [];
const cancels: string[] = [];

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (url.host === "api.resend.com") {
    if (url.pathname === "/emails") {
      const id = `em_${emails.length + 1}`;
      emails.push({ id, to: body.to?.[0], subject: body.subject, text: body.text, at: body.scheduled_at ?? null, cancelled: false });
      return reply({ id });
    }
    const c = /^\/emails\/([\w-]+)\/cancel$/.exec(url.pathname);
    if (c) {
      cancels.push(c[1]);
      const e = emails.find((x) => x.id === c[1]);
      if (e) e.cancelled = true;
      return reply({ object: "email", id: c[1] });
    }
    return reply({ message: "offline" }, 404);
  }
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  if (url.pathname.startsWith("/auth/v1/admin/users/")) {
    const id = url.pathname.split("/").pop();
    const p = db.profiles.find((r) => r.id === id);
    return reply({ id, email: p?.email ?? "student@example.test" });
  }
  if (url.pathname.startsWith("/rest/v1/rpc/")) return reply(url.pathname.endsWith("claim_rate") ? true : null);
  const rows = db[url.pathname.replace("/rest/v1/", "")];
  if (!rows) return reply([]);
  const hit = rows.filter((r) => matches(r, url.searchParams));
  if (method === "GET") return reply(hit);
  if (method === "PATCH") {
    for (const r of hit) Object.assign(r, body);
    return reply(hit.map((r) => ({ ...r })));
  }
  if (method === "POST") {
    for (const r of Array.isArray(body) ? body : [body]) rows.push({ ...r });
    return reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- Stripe ----
type Call = { name: string; args: unknown };
const calls: Call[] = [];
const prices: Row[] = [];
let failSwitchSetup = false;
let subscription: Row | null = null;
let openSessions: Row[] = [];
class FakeStripe {
  accounts = { retrieveCurrent: async () => ({ id: "acct_unspool_test", settings: { dashboard: { display_name: "Unspool" } } }) };
  customers = { create: async () => ({ id: "cus_test" }), retrieve: async (id: string) => ({ id }) };
  products = { retrieve: async (id: string) => ({ id, tax_code: "txcd_10103000" }), update: async () => ({}) };
  prices = {
    list: async ({ lookup_keys }: { lookup_keys: string[] }) => ({ data: prices.filter((p) => lookup_keys.includes(p.lookup_key as string)) }),
    retrieve: async (id: string) => {
      if (failSwitchSetup) throw Object.assign(new Error("price must have unique billing intervals"), { type: "StripeInvalidRequestError" });
      return prices.find((p) => p.id === id)!;
    },
    create: async (p: Row) => {
      const price = { id: `price_${prices.length + 1}`, product: `prod_${p.lookup_key}`, active: true, ...p };
      prices.push(price);
      return price;
    },
  };
  subscriptions = {
    list: async () => ({ data: [] }),
    retrieve: async (id: string) => {
      calls.push({ name: "subscriptions.retrieve", args: id });
      return subscription;
    },
  };
  subscriptionSchedules = {
    release: async (id: string) => {
      calls.push({ name: "subscriptionSchedules.release", args: id });
      return { id, status: "released" };
    },
  };
  billingPortal = {
    configurations: {
      list: async () => ({ data: [] }),
      create: async (p: Row) => {
        calls.push({ name: "configurations.create", args: null });
        return { id: "bpc_switch", ...p };
      },
      update: async (id: string) => ({ id }),
    },
    sessions: {
      create: async (p: Row) => {
        calls.push({ name: "billingPortal.sessions.create", args: p });
        return { url: "https://billing.stripe.test/session" };
      },
    },
  };
  checkout = {
    sessions: {
      list: async () => ({ data: openSessions }),
      expire: async () => ({}),
      create: async (s: Row) => {
        calls.push({ name: "checkout.sessions.create", args: s });
        return { id: `cs_${calls.length}`, url: `https://checkout.stripe.test/${calls.length}` };
      },
    },
  };
}
mock.module("stripe", { defaultExport: FakeStripe });

// ---- The signed-in viewer, made up per check ----
type Profile = Row & { id: string };
let viewer: { userId: string | null; email: string | null; profile: Profile | null } = { userId: null, email: null, profile: null };
const realViewer = await import(src("lib/viewer.ts"));
mock.module(src("lib/viewer.ts"), {
  namedExports: { ...realViewer, getViewer: async () => ({ anonToken: null, isOwner: false, realUserId: null, realEmail: null, ownerUnlimited: false, ownerView: null, ...viewer, subscribed: realViewer.isSubscribed(viewer.profile) }) },
});
// usageFor reads the credit ledger: here it's the entitlement as is (what /profile's meter would show), or a failed
// read when `ledgerDown` is set (the page then has no usage to go on).
let ledgerDown = false;
const realCredits = await import(src("lib/credits.ts"));
mock.module(src("lib/credits.ts"), {
  namedExports: {
    ...realCredits,
    usageFor: async (ent: { tier: string; trialing: boolean; trialEndsAt: string | null; allowance: number; resetsAt: string }) => {
      if (ledgerDown) throw new Error("credit ledger unavailable");
      return usageOf(ent);
    },
  },
});
function usageOf(ent: { tier: string; trialing: boolean; trialEndsAt: string | null; allowance: number; resetsAt: string }) {
  return {
    tier: ent.tier,
    trialing: ent.trialing,
    trialEndsAt: ent.trialEndsAt,
    trialEligible: false,
    allowance: ent.allowance,
    used: 0,
    left: ent.allowance,
    topup: 0,
    resetsAt: ent.resetsAt,
    freeUsedToday: 0,
    freePerDay: 3,
    freeIntervalMin: 5,
    prices: { plus: { cents: 399 } },
  };
}

const day = 864e5;
const uuid = () => crypto.randomUUID();
const profileOf = (over: Partial<Profile>): Profile => ({
  id: uuid(),
  email: "student@example.test",
  plan: "free",
  tier: "free",
  stripe_customer_id: null,
  stripe_subscription_id: null,
  subscription_status: null,
  current_period_start: null,
  current_period_end: null,
  billing_interval: null,
  comp_tier: null,
  trial_used: false,
  view_as: null,
  ...over,
});
const subscriber = (tier: string, status: string, over: Partial<Profile> = {}) =>
  profileOf({ plan: "sub", tier, subscription_status: status, stripe_customer_id: "cus_test", stripe_subscription_id: "sub_1", current_period_start: new Date(Date.now() - 2 * 3600e3).toISOString(), current_period_end: new Date(Date.now() + 22 * 3600e3).toISOString(), billing_interval: "week", trial_used: true, ...over });
const signIn = (p: Profile) => {
  viewer = { userId: p.id, email: p.email as string, profile: p };
  db.profiles = [p];
};

// ======================================================================================================
section("Editing reels follows the tier the app shows (the trial has Ultra's features)");
{
  const { canEditReels, canEditStyle } = await import(src("lib/studio.ts"));
  const as = (p: Profile) => ({ ...viewer, userId: p.id, profile: p }) as never;
  const trial = subscriber("plus", "trialing");
  check(realCredits.entitlementFor(trial).tier === "ultra", "a trialing Plus-price account has Ultra's features (entitlementFor)");
  check(canEditReels(as(trial)) === true, "the free trial can edit reels (the reel menu offers it; the edit route used to answer 403 'a Pro feature')");
  check(canEditStyle(as(trial)) === true, "the free trial can set a reel style");
  check(canEditReels(as(subscriber("plus", "active"))) === false, "Plus (paid, not a trial) still can't edit reels");
  check(canEditStyle(as(subscriber("plus", "active"))) === true, "Plus can set a reel style");
  check(canEditReels(as(subscriber("pro", "active"))) === true && canEditReels(as(subscriber("ultra", "active"))) === true, "Pro and Ultra can edit reels");
  check(canEditReels(as(profileOf({}))) === false && canEditStyle(as(profileOf({}))) === false, "free accounts can do neither");
  check(canEditReels(as(subscriber("plus", "past_due", { current_period_end: new Date(Date.now() - 4 * day).toISOString() }))) === false, "a plan that lapsed long ago can't edit");
  check(canEditReels({ ...viewer, userId: null, profile: null } as never) === false, "signed out can't edit");
}

// ======================================================================================================
section("/profile during the free trial");
{
  const stub = (name: string) => Object.defineProperty(function Stub() { return null; }, "name", { value: name });
  const BillingButton = stub("BillingButton");
  const mocks: [string, Record<string, unknown>][] = [
    ["components/shell/billing-button.tsx", { BillingButton }],
    ["components/shell/app-shell.tsx", { AppShell: stub("AppShell") }],
    ["components/shell/account-actions.tsx", { CheckoutReturn: stub("CheckoutReturn"), SignInButtons: stub("SignInButtons") }],
    ["components/billing/usage-meter.tsx", { UsageMeter: stub("UsageMeter"), shortDate: (iso: string) => iso }],
    ["components/account/manage-account-button.tsx", { ManageAccountButton: stub("ManageAccountButton") }],
    ["components/auth/sign-out-button.tsx", { SignOutButton: stub("SignOutButton") }],
  ];
  for (const [p, namedExports] of mocks) mock.module(src(p), { namedExports });
  const { default: ProfilePage } = await import(src("app/profile/page.tsx"));
  type El = { type: unknown; props: Record<string, unknown> & { children?: unknown } };
  const walk = (n: unknown, out: El[] = []): El[] => {
    if (Array.isArray(n)) n.forEach((c) => walk(c, out));
    else if (n && typeof n === "object" && "props" in n) {
      out.push(n as El);
      walk((n as El).props.children, out);
    }
    return out;
  };
  const text = (n: unknown): string => (typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(text).join("") : n && typeof n === "object" && "props" in n ? text((n as El).props.children) : "");
  const render = async (p: Profile) => {
    signIn(p);
    const tree = walk(await ProfilePage({ searchParams: Promise.resolve({}) } as never));
    const plan = tree.find((e) => e.props.label === "Plan");
    // The row's own words (the plan's name, " trial"), not the renewal date beside them.
    const words = plan ? ([] as unknown[]).concat(plan.props.children).filter((c) => typeof c === "string").join("") : null;
    return { plan: words, row: plan ? text(plan.props.children) : null, buttons: tree.filter((e) => e.type === BillingButton).map((e) => ({ mode: e.props.mode, tier: e.props.tier ?? null, label: e.props.label })) };
  };
  const t = await render(subscriber("plus", "trialing"));
  check(t.plan === "Ultra trial" && /trial ends/.test(t.row ?? ""), `a trial's Plan row says "Ultra trial" (as the meter under it does), not "Plus trial"`, t.row);
  check(!t.buttons.some((b) => b.mode === "subscribe"), `a trial gets no "Upgrade to Pro" (it ended the free day at once and charged Pro, with fewer features)`, t.buttons);
  check(t.buttons.some((b) => b.mode === "portal" && b.label === "Manage subscription"), "a trial can still manage (or cancel) the subscription", t.buttons);
  ledgerDown = true;
  const down = await render(subscriber("plus", "trialing"));
  ledgerDown = false;
  check(down.plan === "Ultra trial" && /trial ends/.test(down.row ?? "") && !down.buttons.some((b) => b.mode === "subscribe"), `with the credits unreadable, a trial still reads "Ultra trial ... trial ends" (not "Ultra renews")`, down.row);
  const plus = await render(subscriber("plus", "active"));
  check(plus.plan === "Plus" && plus.buttons.some((b) => b.mode === "subscribe" && b.tier === "pro" && /^Upgrade to Pro, \$5\.99\/week$/.test(String(b.label))), "a paying Plus account still sees Plus and 'Upgrade to Pro, $5.99/week'", plus);
  const free = await render(profileOf({}));
  check(free.plan === "Free" && free.buttons.some((b) => b.mode === "subscribe" && b.tier === "plus" && /^Get Plus, /.test(String(b.label))), "a free account still sees 'Get Plus'", free);
}

// ======================================================================================================
section("Checkout: switching plans with a change already booked");
const { POST: checkoutPOST } = await import(src("app/api/checkout/route.ts"));
const post = async (body: Row) => {
  const res = await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return { status: res.status, body: (await res.json()) as Row };
};
{
  signIn(subscriber("ultra", "active"));
  subscription = { id: "sub_1", status: "active", schedule: "sub_sched_1", items: { data: [{ id: "si_1", price: { id: "price_ultra" } }] } };
  calls.length = 0;
  const asked = await post({ kind: "subscription", tier: "pro" });
  check(asked.status === 409 && asked.body.code === "scheduled_change" && !calls.some((c) => c.name === "subscriptionSchedules.release"), "without a yes, nothing is released (409 scheduled_change)", asked);

  failSwitchSetup = true;
  calls.length = 0;
  const failed = await post({ kind: "subscription", tier: "pro", releaseSchedule: true });
  check(failed.status === 502, "the switch page's setup failing answers 502 (Couldn't open checkout)", failed);
  check(!calls.some((c) => c.name === "subscriptionSchedules.release"), "...and the booked change is still booked (it used to be released before the setup ran)", calls.map((c) => c.name));

  failSwitchSetup = false;
  calls.length = 0;
  const ok = await post({ kind: "subscription", tier: "pro", releaseSchedule: true });
  const order = calls.map((c) => c.name);
  check(ok.status === 200 && ok.body.url === "https://billing.stripe.test/session", "with a yes and a working setup, the switch page opens", ok);
  check(order.includes("subscriptionSchedules.release") && order.indexOf("subscriptionSchedules.release") > order.indexOf("configurations.create") && order.indexOf("subscriptionSchedules.release") < order.indexOf("billingPortal.sessions.create"), "the booked change is released after the setup is ready, just before the switch page is made", order);
  const portal = calls.find((c) => c.name === "billingPortal.sessions.create")?.args as { configuration?: string; flow_data?: { subscription_update_confirm?: { items?: { price?: string }[] } } } | undefined;
  const pro = prices.find((p) => p.lookup_key === "unspool_pro_week_599" || (p.metadata as Row | undefined)?.tier === "pro");
  check(portal?.configuration === "bpc_switch" && portal?.flow_data?.subscription_update_confirm?.items?.[0]?.price === pro?.id, "the switch page gets the switch configuration and Pro's price", portal);
  subscription = null;
}

// ======================================================================================================
section("Checkout: the cancel link carries what was picked; the trial is marked");
const { checkoutAgain, requestCheckout, NO_CONNECTION } = await import(src("components/billing/checkout.ts"));
{
  const created = () => calls.filter((c) => c.name === "checkout.sessions.create").map((c) => c.args as { cancel_url: string; metadata: Row; mode: string });
  const cases: { req: Row; want: Row }[] = [
    { req: { kind: "subscription", tier: "ultra", billing: "year" }, want: { kind: "subscription", tier: "ultra", billing: "year" } },
    { req: { kind: "subscription", tier: "pro" }, want: { kind: "subscription", tier: "pro", billing: "week" } },
    { req: { kind: "topup", pack: "xl" }, want: { kind: "topup", pack: "xl" } },
    { req: { kind: "topup" }, want: { kind: "topup", pack: "s" } },
    { req: { kind: "trial" }, want: { kind: "trial" } },
  ];
  for (const { req, want } of cases) {
    signIn(profileOf({}));
    calls.length = 0;
    const r = await post(req);
    const s = created()[0];
    const q = new URL(s?.cancel_url ?? "https://x.test/").searchParams;
    const again = checkoutAgain(q.get("kind") ?? "", q);
    check(r.status === 200 && q.get("checkout") === "cancelled", `${JSON.stringify(req)}: a checkout opens, with a cancel link`, { status: r.status, cancel: s?.cancel_url });
    check(JSON.stringify(again) === JSON.stringify(want), `${JSON.stringify(req)}: Try again after backing out opens ${JSON.stringify(want)} (it used to be weekly Plus or the smallest pack)`, { cancel: s?.cancel_url, again });
  }
  signIn(profileOf({}));
  calls.length = 0;
  await post({ kind: "trial" });
  await post({ kind: "subscription", tier: "pro" });
  const [trialSession, paySession] = created();
  check(trialSession?.metadata?.trial === "1" && (trialSession as unknown as { subscription_data?: { trial_period_days?: number } }).subscription_data?.trial_period_days === 1, "the trial checkout is marked trial=1 (and still has its trial days)", trialSession?.metadata);
  check(paySession?.metadata?.trial === undefined, "a pay-now checkout isn't marked", paySession?.metadata);
  check(JSON.stringify(checkoutAgain("subscription", new URLSearchParams("tier=gold&billing=month"))) === JSON.stringify({ kind: "subscription", tier: "plus" }), "a cancel link with unknown values falls back to weekly Plus, as before");
  check(JSON.stringify(checkoutAgain("subscription", new URLSearchParams(""), "/studio")) === JSON.stringify({ kind: "subscription", tier: "plus", returnTo: "/studio" }), "an old cancel link (no plan in it) still opens Plus, as before");
}

// ======================================================================================================
section('The "No charge was made" email: free-trial checkouts only');
{
  const { sendCheckoutNudge, isTrialCheckout } = await import(src("lib/checkout-nudge.ts"));
  const expired = (over: Row) => ({ id: "cs_x", object: "checkout.session", mode: "subscription", customer: "cus_test", amount_total: 0, metadata: { kind: "subscription", tier: "plus", user_id: "", document_id: "" }, ...over }) as never;
  const run = async (session: (u: string) => unknown) => {
    const p = profileOf({ checkout_nudge_sent_at: null });
    db.profiles = [p];
    db.email_unsubscribes = [];
    emails.length = 0;
    openSessions = [];
    await sendCheckoutNudge(session(p.id) as never);
    return emails.filter((e) => e.subject === "No charge was made").length;
  };
  const pay = await run((u) => expired({ amount_total: 599, metadata: { kind: "subscription", tier: "pro", user_id: u, document_id: "" } }));
  check(pay === 0, "a pay-now Pro checkout left unfinished gets no email (it said 'You opened the free trial checkout')", pay);
  const marked = await run((u) => expired({ metadata: { kind: "subscription", tier: "plus", user_id: u, document_id: "", trial: "1" } }));
  check(marked === 1, "a free-trial checkout left unfinished gets the one email", marked);
  const legacy = await run((u) => expired({ amount_total: 0, metadata: { kind: "subscription", tier: "plus", user_id: u, document_id: "" } }));
  check(legacy === 1, "a trial checkout opened before the mark existed (nothing to pay today) still gets it", legacy);
  check(!isTrialCheckout({ mode: "payment", metadata: { trial: "1" }, amount_total: 0 } as never), "a top-up (payment) checkout is never a trial checkout");
  check(!isTrialCheckout({ mode: "subscription", metadata: {}, amount_total: 1999 } as never), "an unmarked subscription checkout with money due is a pay-now one");
  check(isTrialCheckout({ mode: "subscription", metadata: {} } as never), "an unmarked one with no amount known counts as the trial's, as before (only money due rules it out)");
  check(!isTrialCheckout({ mode: "subscription", metadata: { trial: "0" }, amount_total: 0 } as never), "a mark other than 1 is not the trial's");
}

// ======================================================================================================
section("The trial reminder when the trial ends early");
{
  const { trialNotices } = await import(src("lib/trial-notice.ts"));
  const now = Math.floor(Date.now() / 1000);
  const H = 3600;
  const week = (cents: number) => ({ unit_amount: cents, currency: "usd", recurring: { interval: "week", interval_count: 1 } });
  const sub = (over: Row) => ({ id: "sub_t", status: "trialing", cancel_at_period_end: false, cancel_at: null, trial_start: now - 2 * H, trial_end: now - 2 * H + 86_400, default_payment_method: "pm_test", metadata: { tier: "plus" }, discounts: [], items: { data: [{ price: week(399) }] }, ...over }) as never;
  const start = async () => {
    const u = uuid();
    db.trial_users = [{ user_id: u, subscription_id: "sub_t", confirmation_sent_at: null, reminder_email_id: null }];
    emails.length = 0;
    cancels.length = 0;
    await trialNotices(sub({}), u); // the trial starts: the confirmation, and the reminder scheduled for 3 hours before the end
    return { u, reminder: emails.find((e) => e.at) };
  };
  {
    const { u, reminder } = await start();
    check(Boolean(reminder) && db.trial_users[0].reminder_email_id === reminder?.id, "a new one-day trial schedules its reminder", { reminder, row: db.trial_users[0] });
    // Switched to Ultra in the plan-switch portal 2 hours in: Stripe ends the trial now ("end_trial") and charges Ultra.
    await trialNotices(sub({ status: "active", trial_end: now - 5, items: { data: [{ price: week(2999) }] } }), u);
    check(cancels.includes(reminder?.id ?? "?") && db.trial_users[0].reminder_email_id === "cancelled", "a plan switch that ends the trial early calls the reminder off (it used to stay scheduled)", { cancels, row: db.trial_users[0] });
  }
  {
    const { u, reminder } = await start();
    await trialNotices(sub({ cancel_at_period_end: true }), u);
    check(cancels.includes(reminder?.id ?? "?"), "cancelling the trial still calls the reminder off");
  }
  {
    // A trial that ran its course: the reminder went out 3 hours before the end, so there's nothing to call off.
    const u = uuid();
    db.trial_users = [{ user_id: u, subscription_id: "sub_t", confirmation_sent_at: new Date().toISOString(), reminder_email_id: "em_sent" }];
    cancels.length = 0;
    await trialNotices(sub({ status: "active", trial_start: now - 86_400 - 300, trial_end: now - 300 }), u);
    check(cancels.length === 0 && db.trial_users[0].reminder_email_id === "em_sent", "a trial that ended on time doesn't try to cancel the reminder it already sent", { cancels, row: db.trial_users[0] });
  }
  {
    // Switched in the trial's last 3 hours: the reminder has gone out already.
    const u = uuid();
    db.trial_users = [{ user_id: u, subscription_id: "sub_t", confirmation_sent_at: new Date().toISOString(), reminder_email_id: "em_sent" }];
    cancels.length = 0;
    await trialNotices(sub({ status: "active", trial_start: now - 86_400 + 2 * H, trial_end: now - 5 }), u);
    check(cancels.length === 0, "a switch in the trial's last 3 hours doesn't try to cancel the reminder that already went out", cancels);
  }
}

// ======================================================================================================
section("The buy buttons' request (requestCheckout, which BillingButton now uses)");
{
  type Fake = { confirms: string[]; answer: boolean; href: string; listeners: string[]; stored: Record<string, string> };
  const w: Fake = { confirms: [], answer: true, href: "https://www.unspool.test/pricing", listeners: [], stored: {} };
  (globalThis as Record<string, unknown>).window = {
    confirm: (m: string) => (w.confirms.push(m), w.answer),
    addEventListener: (name: string) => w.listeners.push(name),
    location: {
      get href() {
        return w.href;
      },
      set href(v: string) {
        w.href = v;
      },
      reload: () => undefined,
    },
    sessionStorage: { setItem: (k: string, v: string) => (w.stored[k] = v), getItem: (k: string) => w.stored[k] ?? null, removeItem: (k: string) => delete w.stored[k] },
  };
  // What track() reads (it queues the click; nothing is sent below 40 events).
  Object.assign(globalThis, { location: { pathname: "/pricing", search: "" }, sessionStorage: (globalThis as unknown as { window: { sessionStorage: unknown } }).window.sessionStorage, document: { referrer: "" } });
  const realFetch = globalThis.fetch;
  const sent: Row[] = [];
  const answer = (fn: (body: Row) => Response | Promise<Response>) => {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (!u.endsWith("/api/checkout")) return new Response(null, { status: 204 });
      const body = JSON.parse(String(init?.body ?? "{}")) as Row;
      sent.push(body);
      return fn(body);
    }) as typeof fetch;
  };
  const reset = () => {
    sent.length = 0;
    w.confirms.length = 0;
    w.listeners.length = 0;
    w.href = "https://www.unspool.test/pricing";
  };

  reset();
  answer(() => Promise.reject(new TypeError("Failed to fetch")));
  const offline = await requestCheckout({ kind: "topup" });
  check(offline?.error === NO_CONNECTION, "a dropped connection comes back as 'No connection...' (BillingButton used to throw and stay on 'Opening')", offline);

  reset();
  w.answer = true;
  answer((b) => (b.releaseSchedule ? reply({ url: "https://billing.stripe.test/session" }) : reply({ error: "You have a plan change booked for the end of this period. Switching now cancels it. Continue?", code: "scheduled_change" }, 409)));
  const yes = await requestCheckout({ kind: "subscription", tier: "ultra", billing: "week" });
  check(yes === null && w.confirms.length === 1 && sent.length === 2 && sent[1].releaseSchedule === true && w.href === "https://billing.stripe.test/session", "a booked change is asked about; a yes sends releaseSchedule and opens the switch page", { yes, confirms: w.confirms, sent });
  check(w.listeners.includes("pageshow"), "leaving for Stripe reloads the page if it comes back from the back-button cache (no stuck 'Opening')", w.listeners);

  reset();
  w.answer = false;
  const no = await requestCheckout({ kind: "subscription", tier: "ultra", billing: "week" });
  check(no !== null && no.code === "declined" && sent.length === 1 && w.href.endsWith("/pricing"), "a 'no' sends nothing more and comes back as a failure, so the button stops spinning", { no, sent });

  reset();
  answer(() => reply({ error: "Sign in to continue.", code: "auth" }, 401));
  const auth = await requestCheckout({ kind: "trial" });
  check(auth?.code === "auth", "signed out comes back as code 'auth' (BillingButton opens sign-up, then tries again)", auth);

  reset();
  answer(() => reply({ url: "https://checkout.stripe.test/1" }));
  const go = await requestCheckout({ kind: "trial" });
  check(go === null && w.href === "https://checkout.stripe.test/1" && JSON.parse(w.stored.unspool_checkout_out ?? "{}").kind === "trial", "a trial checkout opens and leaves the note that tells a back-button return apart", { go, href: w.href, stored: w.stored });
  globalThis.fetch = realFetch;
}

// ======================================================================================================
section("The credits store: one ask and one poll for every component that shows the credits");
{
  type Usage = { tier: string; trialEligible: boolean; left: number };
  const timers: { id: number; ms: number; fn: () => void; every: boolean }[] = [];
  const handlers: { target: string; name: string; fn: () => void }[] = [];
  let next = 1;
  const target = (name: string) => ({
    addEventListener: (ev: string, fn: () => void) => handlers.push({ target: name, name: ev, fn }),
    removeEventListener: (ev: string, fn: () => void) => {
      const i = handlers.findIndex((h) => h.target === name && h.name === ev && h.fn === fn);
      if (i >= 0) handlers.splice(i, 1);
    },
  });
  Object.assign(globalThis, {
    window: {
      ...target("window"),
      setInterval: (fn: () => void, ms: number) => (timers.push({ id: next, ms, fn, every: true }), next++),
      clearInterval: (id: number) => timers.splice(timers.findIndex((t) => t.id === id) >>> 0, 1),
      setTimeout: (fn: () => void, ms: number) => (timers.push({ id: next, ms, fn, every: false }), next++),
      clearTimeout: (id: number) => timers.splice(timers.findIndex((t) => t.id === id) >>> 0, 1),
    },
    document: { ...target("document"), visibilityState: "visible", referrer: "" },
  });
  let asks = 0;
  let answer: Usage | null = { tier: "free", trialEligible: true, left: 3 };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!u.endsWith("/api/credits")) return new Response(null, { status: 204 });
    asks++;
    await new Promise((r) => setTimeout(r, 5));
    return answer ? reply({ usage: answer }) : reply({ error: "down" }, 503);
  }) as typeof fetch;
  const settle = () => new Promise((r) => setTimeout(r, 30));
  const fire = (t: string, name: string) => handlers.filter((h) => h.target === t && h.name === name).forEach((h) => h.fn());

  const { creditsStore } = await import(src("components/studio/credit-bar.tsx"));
  let seen = 0;
  const offs = [0, 1, 2, 3].map(() => creditsStore.subscribe(() => seen++)); // the bar, the queue timer, the style pop-up, the plan list
  await settle();
  check(asks === 1, "four components showing the credits make one request between them (each used to make its own)", asks);
  check(seen === 4 && (creditsStore.get() as Usage | null)?.trialEligible === true, "and each of them gets the answer", { seen, got: creditsStore.get() });
  check(timers.filter((t) => t.every).length === 1 && handlers.filter((h) => h.name === "visibilitychange").length === 1, "one poll runs for all of them (each ran its own)", { timers: timers.length, handlers: handlers.length });

  asks = 0;
  const offLate = creditsStore.subscribe(() => undefined); // the skip-the-wait pop-up opens
  check((creditsStore.get() as Usage | null)?.trialEligible === true, "a component that opens later has the answer at once (it used to start empty and take the pay-now path)");
  await settle();
  check(asks === 1, "and it still asks once for fresh numbers", asks);

  asks = 0;
  fire("window", "focus");
  fire("document", "visibilitychange");
  await settle();
  check(asks === 1, "coming back to the tab (focus and visibilitychange together) asks once", asks);
  asks = 0;
  fire("window", "unspool:reload");
  await settle();
  check(asks === 1, "after an unlock or a purchase (unspool:reload) it asks once", asks);
  asks = 0;
  timers.find((t) => t.every)?.fn();
  await settle();
  check(asks === 1 && timers.find((t) => t.every)?.ms === 20_000, "the poll asks once every 20 seconds, as before", { asks, ms: timers.find((t) => t.every)?.ms });

  answer = null;
  fire("window", "unspool:reload");
  await settle();
  check((creditsStore.get() as Usage | null)?.left === 3, "a failed ask keeps the last answer");

  [...offs, offLate].forEach((off) => off());
  check(timers.filter((t) => t.every).length === 0 && handlers.length === 0, "with nothing showing the credits, the poll and its listeners stop", { timers, handlers: handlers.map((h) => h.name) });
  check(creditsStore.get() === null, "and the answer is dropped, so the next screen (maybe another account) asks afresh");
  globalThis.fetch = realFetch;
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
