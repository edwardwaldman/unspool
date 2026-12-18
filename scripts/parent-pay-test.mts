// "Ask a parent to pay" (lib/parent-pay.ts), offline: the database answers from this file, Stripe is a stand-in, the
// signed-in student is made up and emails are caught before they leave, so nothing real is called or charged. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/parent-pay-test.mts
// Checks:
// - the switch: off (the default, a missing column, a failed read) means no link, no parent page, no parent checkout,
//   and the student's own checkout is the same session either way;
// - links: 144 random bits, only a hash stored, 7 days, spent once paid, rate limited, and the payer sees a first name
//   or a masked email, never the address;
// - the price: the student's price_week arm read the way checkout reads it, whatever the payer's own browser would get;
//   the trial terms only while the student's trial is still open;
// - the parent's Stripe Checkout subscribes the STUDENT (their id in client_reference_id and both metadata), without the
//   student's Stripe customer (the payer types their own email), and a second press closes the first;
// - the webhook attaches the subscription to the student through the usual path, spends the link, and never emails
//   the payer (an expired parent checkout sends the student no "No charge was made" email either).
import { register } from "node:module";
import { mock } from "node:test";

(globalThis as Record<string, unknown>).__jar = new Map<string, string>();
const NEXT_HEADERS = `
const jar = () => globalThis.__jar;
export const cookies = async () => ({ get: (n) => (jar().has(n) ? { name: n, value: jar().get(n) } : undefined), getAll: () => [...jar()].map(([name, value]) => ({ name, value })), set: (n, v) => { jar().set(n, typeof v === "string" ? v : v?.value); }, delete: (n) => { jar().delete(n); } });
export const headers = async () => new Headers({ "x-forwarded-for": globalThis.__ip ?? "203.0.113.9" });`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response {
  static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); }
  static redirect(url, status = 307) { return new Response(null, { status, headers: { Location: String(url) } }); }
  static next() { return new Response(null); }
}`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_ACCOUNT_ID = "acct_unspool_test";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_offline";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";
process.env.RESEND_API_KEY = "re_offline";
delete process.env.STRIPE_PRICE_PLUS;
delete process.env.PRICE_PLUS_CENTS;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const jar = () => (globalThis as unknown as { __jar: Map<string, string> }).__jar;
const uuid = () => crypto.randomUUID();

// ---- The database: the tables these modules touch, with the PostgREST filters they use ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const TABLES = ["app_settings", "parent_pay_links", "profiles", "experiments", "experiment_assignments", "trial_users", "trial_cards", "billing_events", "checkout_events", "purchases", "thank_you_emails", "email_unsubscribes", "documents", "credit_events"];
const authUsers = new Map<string, { id: string; email: string; user_metadata: Record<string, unknown> }>();
const rate = new Map<string, number>();
let rateDown = false;
const emails: { to: string; subject: string }[] = [];
let failAppSettings = false;
const resetDb = () => {
  for (const t of TABLES) db[t] = [];
  authUsers.clear();
  rate.clear();
  rateDown = false;
  emails.length = 0;
  failAppSettings = false;
  for (const key of ["price_week", "card_note", "paywall_once", "loading_5s", "paywall_headline"]) db.experiments.push({ key, name: key, variants: ["control", "test"], enabled: false, forced_variant: null, forced_until: null, started_at: null, note: null, updated_at: "2026-12-14T00:00:00Z" });
};
const cmp = (a: unknown, b: string) => {
  const da = Date.parse(String(a));
  const db2 = Date.parse(b);
  return Number.isFinite(da) && Number.isFinite(db2) && !/^\d+$/.test(b) ? da - db2 : Number(a) - Number(b);
};
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "on_conflict", "limit", "order", "columns"].includes(col)) continue;
    const v = row[col];
    if (f.startsWith("eq.")) {
      if (String(v) !== decodeURIComponent(f.slice(3))) return false;
    } else if (f.startsWith("in.(")) {
      const list = f.slice(4, -1).split(",").map((s) => decodeURIComponent(s).replace(/^"|"$/g, ""));
      if (!list.includes(String(v))) return false;
    } else if (f === "is.null") {
      if (v !== null && v !== undefined) return false;
    } else if (f === "not.is.null") {
      if (v === null || v === undefined) return false;
    } else if (f.startsWith("gt.")) {
      if (!(cmp(v, decodeURIComponent(f.slice(3))) > 0)) return false;
    } else if (f.startsWith("lt.")) {
      if (!(cmp(v, decodeURIComponent(f.slice(3))) < 0)) return false;
    }
  }
  return true;
}
const pick = (row: Row, select: string | null) => {
  if (!select || select === "*") return row;
  return Object.fromEntries(select.split(",").map((c) => [c.trim(), row[c.trim()] ?? null]));
};
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const UNIQUE: Record<string, string[]> = { parent_pay_links: ["code_hash"], trial_users: ["user_id"], trial_cards: ["fingerprint"], purchases: ["stripe_session_id"], thank_you_emails: ["key"] };

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (url.host === "api.resend.com") {
    const list = Array.isArray(body) ? body : [body];
    for (const m of list) emails.push({ to: String(Array.isArray(m?.to) ? m.to.join(",") : m?.to), subject: String(m?.subject ?? "") });
    return reply({ id: `email_${emails.length}` });
  }
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  if (url.pathname.startsWith("/auth/v1/admin/users/")) {
    const u = authUsers.get(url.pathname.split("/").pop()!);
    return u ? reply(u) : reply({ msg: "User not found" }, 404);
  }
  if (url.pathname === "/rest/v1/rpc/claim_rate") {
    if (rateDown) return reply({ message: "down" }, 500);
    const n = (rate.get(body.p_key) ?? 0) + 1;
    rate.set(body.p_key, n);
    return reply(n <= body.p_limit);
  }
  const table = url.pathname.replace("/rest/v1/", "");
  const rows = db[table];
  if (!rows) return reply([]);
  if (table === "app_settings" && failAppSettings) return reply({ code: "42703", message: 'column app_settings.parent_pay_enabled does not exist' }, 400);
  const prefer = new Headers(init?.headers).get("Prefer") ?? "";
  const select = url.searchParams.get("select");
  if (method === "GET") {
    const found = rows.filter((r) => matches(r, url.searchParams)).map((r) => pick(r, select));
    const limit = Number(url.searchParams.get("limit")) || found.length;
    return reply(found.slice(0, limit));
  }
  if (method === "PATCH") {
    const hit = rows.filter((r) => matches(r, url.searchParams));
    for (const r of hit) Object.assign(r, body);
    return prefer.includes("return=representation") ? reply(hit.map((r) => pick(r, select))) : reply(null, 204);
  }
  if (method === "POST") {
    const list = (Array.isArray(body) ? body : [body]) as Row[];
    const inserted: Row[] = [];
    for (const r of list) {
      const keys = UNIQUE[table] ?? [];
      if (keys.some((k) => rows.some((x) => x[k] === r[k]))) {
        if (prefer.includes("ignore-duplicates") || prefer.includes("resolution=ignore")) continue;
        return reply({ code: "23505", message: "duplicate key value violates unique constraint" }, 409);
      }
      const row = { id: r.id ?? uuid(), created_at: new Date().toISOString(), ...r };
      rows.push(row);
      inserted.push(row);
    }
    return prefer.includes("return=representation") ? reply(inserted.map((r) => pick(r, select)), 201) : reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- Stripe: prices by lookup key, checkout sessions, subscriptions, the webhook's signature check ----
type Session = Row & { id: string; url: string; status: string; customer?: string | null; metadata?: Record<string, string>; subscription?: string | null; payment_status?: string; mode?: string };
const prices: { id: string; unit_amount: number; lookup_key: string; recurring: { interval: string }; product: string; active: boolean; metadata: Record<string, string> }[] = [];
const sessions: Session[] = [];
const subs = new Map<string, Row>();
const custSubs = new Map<string, string[]>();
class FakeStripe {
  accounts = { retrieveCurrent: async () => ({ id: "acct_unspool_test", settings: { dashboard: { display_name: "Unspool" } } }) };
  customers = {
    create: async () => ({ id: `cus_${uuid().slice(0, 8)}` }),
    retrieve: async (id: string) => ({ id, invoice_settings: { default_payment_method: null } }),
  };
  products = { retrieve: async (id: string) => ({ id, tax_code: "txcd_10103000" }), update: async () => ({}) };
  prices = {
    list: async ({ lookup_keys }: { lookup_keys: string[] }) => ({ data: prices.filter((p) => lookup_keys.includes(p.lookup_key)) }),
    retrieve: async (id: string) => prices.find((p) => p.id === id)!,
    create: async (p: { unit_amount: number; lookup_key: string; recurring: { interval: string }; product?: string; metadata: Record<string, string> }) => {
      const price = { id: `price_${prices.length + 1}`, unit_amount: p.unit_amount, lookup_key: p.lookup_key, recurring: p.recurring, product: p.product ?? `prod_${prices.length + 1}`, active: true, metadata: p.metadata };
      prices.push(price);
      return price;
    },
  };
  paymentMethods = { retrieve: async (id: string) => ({ id, card: { fingerprint: `fp_${id}` } }) };
  subscriptions = {
    list: async ({ customer }: { customer: string }) => ({ data: (custSubs.get(customer) ?? []).map((id) => subs.get(id)) }),
    retrieve: async (id: string) => subs.get(id)!,
    update: async (id: string, p: Row) => Object.assign(subs.get(id)!, p),
  };
  invoices = { retrieve: async () => ({ amount_paid: 0 }) };
  checkout = {
    sessions: {
      list: async ({ customer, status }: { customer?: string; status?: string }) => ({ data: sessions.filter((s) => (!customer || s.customer === customer) && (!status || s.status === status)) }),
      retrieve: async (id: string) => {
        const s = sessions.find((x) => x.id === id);
        if (!s) throw Object.assign(new Error("No such checkout session"), { code: "resource_missing" });
        return s;
      },
      expire: async (id: string) => {
        const s = sessions.find((x) => x.id === id)!;
        if (s.status !== "open") throw new Error("Only open sessions can be expired");
        s.status = "expired";
        return s;
      },
      create: async (s: Row) => {
        const id = `cs_test_${String(sessions.length + 1).padStart(12, "0")}`;
        const made = { ...s, id, url: `https://checkout.stripe.test/${id}`, status: "open", customer: (s.customer as string | undefined) ?? null } as Session;
        sessions.push(made);
        return made;
      },
    },
  };
  webhooks = { constructEventAsync: async (raw: string) => JSON.parse(raw) };
}
mock.module("stripe", { defaultExport: FakeStripe });

// ---- The signed-in viewer (the student), made up per test ----
type FakeViewer = { userId: string | null; email: string | null; profile: Row | null; isOwner: boolean; realUserId: string | null; realEmail: string | null };
let viewer: FakeViewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
const realViewer = await import("../src/lib/viewer.ts");
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, {
  namedExports: { ...realViewer, getViewer: async () => ({ anonToken: null, subscribed: false, ownerUnlimited: false, ownerView: null, ...viewer }) },
});

const shared = await import("../src/lib/parent-pay-shared.ts");
const pp = await import("../src/lib/parent-pay.ts");
const { bucket, clearExperimentCache, VISITOR_COOKIE } = await import("../src/lib/experiments.ts");
const linkRoute = await import("../src/app/api/parent-pay/route.ts");
const { POST: payPOST } = await import("../src/app/api/parent-pay/checkout/route.ts");
const { POST: checkoutPOST } = await import("../src/app/api/checkout/route.ts");
const { POST: webhookPOST } = await import("../src/app/api/stripe/webhook/route.ts");
const { POST: trackPOST } = await import("../src/app/api/track/route.ts");

const STUDENT_EMAIL = "maya.student@example.test";
const PAYER_EMAIL = "payer@example.test";
const fresh = () => {
  resetDb();
  clearExperimentCache();
  jar().clear();
  sessions.length = 0;
  subs.clear();
  custSubs.clear();
  viewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
};
const switchOn = (on: boolean) => {
  db.app_settings = [{ id: true, open_access: false, parent_pay_enabled: on }];
};
/** A free student, signed in on their own browser (their own visitor cookie). */
function student(opts: { name?: Record<string, unknown>; trialUsed?: boolean; experiments?: Record<string, string> } = {}) {
  const id = uuid();
  const profile: Row = { id, email: STUDENT_EMAIL, plan: "free", tier: "free", stripe_customer_id: null, stripe_subscription_id: null, subscription_status: null, current_period_end: null, trial_used: opts.trialUsed ?? false, comp_tier: null, experiments: opts.experiments ?? {} };
  db.profiles.push(profile);
  authUsers.set(id, { id, email: STUDENT_EMAIL, user_metadata: opts.name ?? {} });
  viewer = { userId: id, email: STUDENT_EMAIL, profile: { ...profile }, isOwner: false, realUserId: id, realEmail: STUDENT_EMAIL };
  return id;
}
const forcePrice = (variant: "test" | "control" | null, enabled = true) => {
  const row = db.experiments.find((e) => e.key === "price_week")!;
  row.enabled = enabled;
  row.forced_variant = variant;
  row.forced_until = variant ? new Date(Date.now() + 864e5).toISOString() : null;
  clearExperimentCache();
};
async function makeLink(kind: "trial" | "subscription" = "trial") {
  const res = await linkRoute.POST(new Request("https://www.unspool.test/api/parent-pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) }));
  return { status: res.status, body: (await res.json()) as { url?: string; name?: string; expiresAt?: string; code?: string; error?: string } };
}
const codeOf = (url: string) => url.split("/pay/")[1];
/** The payer's button: JSON in, the Stripe address (or why not) out. */
async function press(code: string) {
  const res = await payPOST(new Request("https://www.unspool.test/api/parent-pay/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }));
  const body = (await res.json()) as { url?: string; code?: string };
  return { status: res.status, url: body.url ?? "", code: body.code ?? "" };
}
async function webhook(type: string, object: Row) {
  const res = await webhookPOST(new Request("https://www.unspool.test/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": "t=1,v1=offline" }, body: JSON.stringify({ id: `evt_${uuid()}`, type, data: { object } }) }));
  return res.status;
}

// 1. Codes, names and the share message
{
  const codes = new Set(Array.from({ length: 2000 }, () => pp.newParentCode()));
  check(codes.size === 2000 && [...codes].every((c) => shared.isParentCode(c) && c.length === 24), "codes: 2,000 made, all different, 24 base64url characters (18 random bytes = 144 bits)");
  const c = [...codes][0];
  check(pp.hashParentCode(c) === pp.hashParentCode(c) && pp.hashParentCode(c) !== c && /^[0-9a-f]{64}$/.test(pp.hashParentCode(c)), "only a SHA-256 of the code is kept");
  check(!shared.isParentCode("../../etc") && !shared.isParentCode("abc") && !shared.isParentCode(`${c}x`), "anything that isn't a code is refused before any lookup");
  const masked = shared.maskEmail("Maya.Student@Example.com");
  check(masked === "m•••@e•••.com" && !masked.includes("maya") && !masked.includes("example"), `a masked email keeps two letters and the ending (${masked})`);
  check(shared.maskEmail(null) === "your student" && shared.maskEmail("nobody") === "your student", "no address: 'your student'");
  check(shared.firstNameFrom({ full_name: "Maya Lopez Garcia" }) === "Maya" && shared.firstNameFrom({ given_name: "zoë", name: "Zoë Q" }) === "Zoë", "first name only (given_name, else the first word of the full name)");
  check(shared.firstNameFrom({ name: "<script>" }) === "Script" && shared.firstNameFrom({ name: "a@b.c" }) === null && shared.firstNameFrom({ name: "http://x.y" }) === null, "names are cleaned to letters: no markup, addresses or links");
  check(!/unspool\.cc|@/.test(shared.shareMessage("https://www.unspool.test/pay/x").replace("https://www.unspool.test/pay/x", "")), "the share message carries no address but the link");
}

// 2. The switch is off by default: no link, no page, no checkout, and the student's own checkout is unchanged
{
  fresh();
  student({ name: { full_name: "Maya Lopez" } });
  const status = await (await linkRoute.GET()).json();
  check(status.enabled === false, "no app_settings value: off");
  const made = await makeLink();
  check(made.status === 404 && made.body.code === "off" && db.parent_pay_links.length === 0, "off: no link is made (404)");
  failAppSettings = true;
  check((await (await linkRoute.GET()).json()).enabled === false && (await makeLink()).status === 404, "the column not there yet (migration not applied): off");
  failAppSettings = false;
  switchOn(false);
  check((await pp.parentView(pp.newParentCode(), "ip")).state === "off", "off: the parent page says the link isn't active");
  check((await press(pp.newParentCode())).code === "off" && sessions.length === 0, "off: the button opens no checkout");

  // The student's own checkout, off and on: the same session.
  const own = async () => {
    sessions.length = 0;
    await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "trial" }) }));
    const s = sessions.at(-1)!;
    // The Stripe customer is made fresh each time here (a stand-in); everything else must match.
    return JSON.stringify({ ...s, id: null, url: null, customer: null });
  };
  const off = await own();
  switchOn(true);
  const on = await own();
  check(off === on && !off.includes("parent_link"), "the student's own checkout is the same session with the switch off or on");
}

// 3. A link: what's stored, what the student and the payer see
{
  fresh();
  switchOn(true);
  forcePrice("test");
  const id = student({ name: { full_name: "Maya Lopez" } });
  check((await (await linkRoute.GET()).json()).enabled === true, "on, signed in and free: offered");
  const made = await makeLink("trial");
  const code = codeOf(made.body.url ?? "");
  check(made.status === 200 && shared.isParentCode(code) && made.body.url === `https://www.unspool.test/pay/${code}`, "a link is made: /pay/<code>");
  const row = db.parent_pay_links[0];
  check(row && row.code_hash === pp.hashParentCode(code) && !JSON.stringify(db.parent_pay_links).includes(code), "the database keeps the code's hash, never the code");
  check(row.user_id === id && row.shown_name === "Maya" && made.body.name === "Maya", "the payer will see the first name only");
  const days = (Date.parse(String(row.expires_at)) - Date.now()) / 864e5;
  check(Math.abs(days - shared.PARENT_LINK_DAYS) < 0.01, `it expires in ${shared.PARENT_LINK_DAYS} days`);
  check(!made.body.url!.includes(id) && !made.body.url!.toLowerCase().includes("maya"), "the link says nothing about the student");

  // The payer's page, from another browser whose own cookie would be in the other arm.
  viewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
  jar().clear();
  const view = await pp.parentView(code, "payer-ip");
  check(view.state === "ok" && view.name === "Maya" && view.trial && view.cents === 599, `the payer sees Maya, the trial and $5.99/week (the forced test arm) (${JSON.stringify(view)})`);
  check(!JSON.stringify(view).includes(STUDENT_EMAIL) && !JSON.stringify(view).includes(id), "the page gets nothing else about the student");
  check(db.parent_pay_links[0].opened_at != null, "the first look is noted (opened_at)");

  // No name from the sign-in provider: a masked email.
  fresh();
  switchOn(true);
  student();
  const m = await makeLink();
  check(m.body.name === "m•••@e•••.test" && db.parent_pay_links[0].shown_name === "m•••@e•••.test", `no first name: a masked email (${m.body.name})`);
}

// 4. The price is the student's arm, read the way checkout reads it
{
  fresh();
  switchOn(true);
  forcePrice(null, true); // running 50/50, nothing forced
  // The student's own browser puts them in "test" (saved onto their account, as checkout does)...
  const vidTest = (() => {
    for (;;) {
      const v = uuid();
      if (bucket("price_week", v) === "test") return v;
    }
  })();
  jar().set(VISITOR_COOKIE, vidTest);
  const id = student({ name: { given_name: "Ana" } });
  const { body } = await makeLink("subscription");
  check((db.profiles.find((p) => p.id === id)!.experiments as Record<string, string>).price_week === "test", "making the link keeps the student's arm on their account, as checkout does");
  // ...the payer's browser would be "control".
  jar().clear();
  for (;;) {
    const v = uuid();
    if (bucket("price_week", v) === "control") {
      jar().set(VISITOR_COOKIE, v);
      break;
    }
  }
  viewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
  const view = await pp.parentView(codeOf(body.url!), "payer-ip");
  check(view.state === "ok" && view.cents === 599 && !view.trial, `the payer's own cookie doesn't change the price: $5.99, the student's arm, no trial for a Plus checkout (${view.state === "ok" ? view.cents : view.state})`);
  const before = JSON.stringify(db.profiles.find((p) => p.id === id)!.experiments);
  await pp.parentView(codeOf(body.url!), "payer-ip");
  check(JSON.stringify(db.profiles.find((p) => p.id === id)!.experiments) === before, "nothing from the payer's browser is saved onto the student's account");
  // The test switched off (or ended): the usual $3.99, as at checkout.
  forcePrice(null, false);
  const off = await pp.parentView(codeOf(body.url!), "payer-ip");
  check(off.state === "ok" && off.cents === 399, "test off: $3.99, as at checkout");
}

// 5. The payer's checkout subscribes the student
{
  fresh();
  switchOn(true);
  forcePrice("test");
  const id = student({ name: { full_name: "Maya Lopez" } });
  const code = codeOf((await makeLink("trial")).body.url!);
  viewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
  const r = await press(code);
  const s = sessions.at(-1)! as Session & { client_reference_id?: string; subscription_data?: { metadata?: Record<string, string>; trial_period_days?: number }; line_items?: { price: string }[]; success_url?: string; cancel_url?: string; payment_method_collection?: string };
  check(r.status === 200 && r.url === s.url, "the button gets the Stripe Checkout address, and the page goes there");
  check(s.client_reference_id === id && s.metadata?.user_id === id && s.subscription_data?.metadata?.user_id === id, "the student's id is in client_reference_id and both metadata");
  check(s.metadata?.kind === "subscription" && s.metadata?.parent_link === db.parent_pay_links[0].id && s.subscription_data?.metadata?.parent_link === db.parent_pay_links[0].id, "it's the usual subscription checkout, tagged with the link");
  check(!("customer" in s && s.customer) && !("customer_email" in s), "no Stripe customer and no email filled in: the payer types their own");
  const price = prices.find((p) => p.id === s.line_items?.[0]?.price);
  check(price?.unit_amount === 599 && price.recurring.interval === "week" && price.lookup_key === "unspool_plus_599_week", "Plus at the student's $5.99/week, from priceIdFor");
  check(s.subscription_data?.trial_period_days === 1 && s.payment_method_collection === "always", "the 1-day trial, card collected, as the student's own trial checkout");
  check(s.success_url === "https://www.unspool.test/pay/done?cs={CHECKOUT_SESSION_ID}" && s.cancel_url === `https://www.unspool.test/pay/${code}` && !String(s.cancel_url).includes("checkout=cancelled"), "back to the payer's pages, never the student's exit question");
  check(db.parent_pay_links[0].checkout_session_id === s.id, "the link remembers its checkout");
  // A second press (or a second parent) closes the first.
  await press(code);
  check(sessions.length === 2 && sessions[0].status === "expired" && sessions[1].status === "open", "a second press closes the first checkout: only one can be paid");

  // The webhook: the parent pays (trial started), the plan lands on the student.
  const paid = sessions[1];
  const subId = "sub_parent_1";
  const parentCustomer = "cus_parent";
  subs.set(subId, { id: subId, customer: parentCustomer, status: "trialing", trial_start: 1, trial_end: Math.floor(Date.now() / 1000) + 86400, metadata: paid.subscription_data && (paid.subscription_data as Row).metadata, default_payment_method: "pm_parent", items: { data: [{ price: prices.find((p) => p.unit_amount === 599), current_period_start: Math.floor(Date.now() / 1000), current_period_end: Math.floor(Date.now() / 1000) + 86400 }] }, cancel_at_period_end: false });
  Object.assign(paid, { status: "complete", payment_status: "no_payment_required", subscription: subId, customer: parentCustomer, customer_details: { email: PAYER_EMAIL }, amount_total: 0, currency: "usd", invoice: null });
  const code200 = await webhook("checkout.session.completed", paid);
  const p = db.profiles.find((x) => x.id === id)!;
  check(code200 === 200 && p.plan === "sub" && p.tier === "plus" && p.stripe_subscription_id === subId && p.subscription_status === "trialing", "checkout.session.completed: the subscription is on the student's account (usual path)");
  check(db.trial_users.some((t) => t.user_id === id), "the student's one trial is counted");
  check(db.parent_pay_links[0].paid_at != null && db.parent_pay_links[0].subscription_id === subId, "the link is spent (paid_at)");
  check(emails.every((e) => !e.to.includes(PAYER_EMAIL)), `no email to the payer (${emails.length} email(s) went to the student's account)`);
  check((await pp.parentView(code, "payer-ip")).state === "paid", "the page now says it's already paid");
  check((await press(code)).code === "paid" && sessions.length === 2, "and the button opens nothing");
  // Retried webhook: nothing changes.
  const at = db.parent_pay_links[0].paid_at;
  await webhook("checkout.session.completed", paid);
  check(db.parent_pay_links[0].paid_at === at && db.purchases.length === 1, "a retried webhook changes nothing");
  // Another link for the same student, now on a plan: nothing to pay.
  const second = db.parent_pay_links.length;
  check(second === 1 && (await pp.parentView(code, "payer-ip")).state === "paid", "single use");
}

// 6. Trial terms only while the trial is open; a student with a plan; expiry; rate limits
{
  fresh();
  switchOn(true);
  forcePrice("test");
  student({ name: { full_name: "Ana Ruiz" }, trialUsed: true });
  const code = codeOf((await makeLink("trial")).body.url!);
  viewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
  const v = await pp.parentView(code, "ip-a");
  check(v.state === "ok" && !v.trial, "trial already used: no trial terms, Plus charged today");
  await press(code);
  const s = sessions.at(-1)! as Session & { subscription_data?: { trial_period_days?: number }; allow_promotion_codes?: boolean };
  check(s.subscription_data?.trial_period_days === undefined && s.allow_promotion_codes === true, "and the checkout has no trial (promotion codes allowed, as the student's own Plus checkout)");

  // The student got a plan some other way: nothing to pay.
  Object.assign(db.profiles[0], { plan: "sub", tier: "plus", stripe_subscription_id: "sub_other", subscription_status: "active", current_period_end: new Date(Date.now() + 864e5).toISOString() });
  check((await pp.parentView(code, "ip-a")).state === "has_plan" && (await press(code)).code === "has_plan", "the student already has a plan: nothing to pay");

  // Expired.
  Object.assign(db.profiles[0], { plan: "free", tier: "free", stripe_subscription_id: null, subscription_status: null });
  db.parent_pay_links[0].expires_at = new Date(Date.now() - 1000).toISOString();
  check((await pp.parentView(code, "ip-a")).state === "expired" && (await press(code)).code === "expired", "past 7 days: expired, and no checkout");
  check((await pp.parentView(pp.newParentCode(), "ip-a")).state === "invalid" && (await press(pp.newParentCode())).code === "invalid", "an unknown code: invalid");
  check((await press("../not-a-code")).code === "invalid", "anything that isn't a code is refused by the button's endpoint too");

  // Rate limits: links per student, looks and presses per network.
  fresh();
  switchOn(true);
  student({ name: { given_name: "Ana" } });
  const results = [];
  for (let i = 0; i < 7; i++) results.push((await makeLink()).status);
  check(results.slice(0, 6).every((x) => x === 200) && results[6] === 429, `6 links a day per student, then 429 (${results.join(",")})`);
  let state = "";
  for (let i = 0; i < 61; i++) state = (await pp.parentView(pp.newParentCode(), "one-ip")).state;
  check(state === "busy", "60 looks an hour per network, then 'too many tries'");
  rateDown = true;
  check((await makeLink()).status === 429, "a failed rate check refuses a new link");
  rateDown = false;
}

// 7. The payer leaving Stripe unfinished: no email to the student ("No charge was made" is for their own checkout)
{
  fresh();
  switchOn(true);
  const id = student({ name: { given_name: "Ana" } });
  const parentSession = { id: "cs_test_parentexpired1", mode: "subscription", status: "expired", customer: null, metadata: { kind: "subscription", tier: "plus", user_id: id, document_id: "", parent_link: uuid() } };
  await webhook("checkout.session.expired", parentSession);
  check(emails.length === 0, "an expired parent checkout sends nobody anything");
  const ownSession = { ...parentSession, id: "cs_test_ownexpired0001", metadata: { kind: "subscription", tier: "plus", user_id: id, document_id: "" } };
  await webhook("checkout.session.expired", ownSession);
  check(emails.length === 1 && emails[0].to === STUDENT_EMAIL, "(the student's own expired trial checkout still gets its one nudge, so the check above can see emails)");
}

// 8. The visit log never keeps a link's code
{
  fresh();
  const code = pp.newParentCode();
  let sent: Row | null = null;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.endsWith("/rest/v1/rpc/track_visit")) sent = JSON.parse(String(init?.body));
    return realFetch(input, init);
  }) as typeof fetch;
  await trackPOST(new Request("https://www.unspool.test/api/track", { method: "POST", body: JSON.stringify({ visit: uuid(), landing: `/pay/${code}`, events: [{ t: 0, name: "page", detail: `/pay/${code}` }, { t: 1, name: "page", detail: "/pay/done" }, { t: 2, name: "parent_pay_shared", detail: "sms" }] }) }));
  globalThis.fetch = realFetch;
  const s = JSON.stringify(sent);
  check(Boolean(sent) && !s.includes(code) && s.includes("/pay/[link]") && s.includes("/pay/done"), "the visit log keeps /pay/[link], never the code");
  check(s.includes("parent_pay_shared"), "the new events are accepted by /api/track");
}

// 9. One plan, not two: a plan whose renewal failed, and payers' checkouts still open when another checkout goes through
{
  const nobody = (): FakeViewer => ({ userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null });
  const subFor = (session: Session, subId: string, customer: string, trial: boolean) => {
    const now = Math.floor(Date.now() / 1000);
    subs.set(subId, { id: subId, customer, status: trial ? "trialing" : "active", ...(trial ? { trial_start: now, trial_end: now + 86400 } : {}), metadata: (session.subscription_data as Row | undefined)?.metadata, default_payment_method: `pm_${subId}`, items: { data: [{ price: prices.find((p) => p.unit_amount === 599), current_period_start: now, current_period_end: now + 86400 * (trial ? 1 : 7) }] }, cancel_at_period_end: false });
    Object.assign(session, { status: "complete", payment_status: trial ? "no_payment_required" : "paid", subscription: subId, customer, amount_total: trial ? 0 : 599, currency: "usd", invoice: null });
  };

  // Past due: the account counts as free again, but its subscription is still there and Stripe keeps retrying it.
  fresh();
  switchOn(true);
  forcePrice("test");
  const id = student({ name: { given_name: "Ana" } });
  const code = codeOf((await makeLink("subscription")).body.url!);
  const p = db.profiles.find((x) => x.id === id)!;
  Object.assign(p, { stripe_customer_id: "cus_student", stripe_subscription_id: "sub_failing", subscription_status: "past_due" });
  subs.set("sub_failing", { id: "sub_failing", customer: "cus_student", status: "past_due", metadata: { user_id: id }, items: { data: [] } });
  const studentViewer = { ...viewer, profile: { ...p } };
  viewer = nobody();
  check((await pp.parentView(code, "ip-c")).state === "has_plan" && (await press(code)).code === "has_plan" && sessions.length === 0, "a plan that's past due: the payer gets no second subscription beside it (page and button)");
  p.subscription_status = null;
  check((await pp.parentView(code, "ip-c")).state === "has_plan" && (await press(code)).code === "has_plan" && sessions.length === 0, "past due at Stripe while the account hasn't caught up: the same");
  viewer = studentViewer;
  const refused = await makeLink();
  check(refused.status === 409 && refused.body.code === "has_plan" && db.parent_pay_links.length === 1, `and the student can't make a new link for it (${refused.status} ${refused.body.error})`);

  // A payer's checkout is open, then the student pays for their own trial after all.
  fresh();
  switchOn(true);
  forcePrice("test");
  const id2 = student({ name: { given_name: "Ana" } });
  const own2 = viewer;
  const code2 = codeOf((await makeLink("trial")).body.url!);
  viewer = nobody();
  await press(code2);
  const payer = sessions.at(-1)!;
  viewer = own2;
  await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "trial" }) }));
  const ownSession = sessions.at(-1)!;
  check(ownSession !== payer && payer.status === "open", "(the student's own checkout leaves the payer's open: a payer's checkout has no Stripe customer to find it by)");
  subFor(ownSession, "sub_own_2", String(ownSession.customer), true);
  await webhook("checkout.session.completed", ownSession);
  check(db.profiles.find((x) => x.id === id2)!.stripe_subscription_id === "sub_own_2" && payer.status === "expired", "once the student's own checkout goes through, the payer's still-open checkout is closed");
  viewer = nobody();
  check((await press(code2)).code === "has_plan", "and the link has nothing left to pay");

  // Two payers pressed in the same instant, so neither press saw the other's checkout: the first to pay closes the other.
  fresh();
  switchOn(true);
  forcePrice("test");
  student({ name: { given_name: "Ana" } });
  const codeA = codeOf((await makeLink("subscription")).body.url!);
  const codeB = codeOf((await makeLink("subscription")).body.url!);
  viewer = nobody();
  await press(codeA);
  const sA = sessions.at(-1)!;
  await press(codeB);
  const sB = sessions.at(-1)!;
  sA.status = "open";
  subFor(sB, "sub_payer_b", "cus_payer_b", false);
  await webhook("checkout.session.completed", sB);
  check(sB.status === "complete" && sA.status === "expired", "two payers' checkouts open at once: the first to pay closes the other");
  check(db.parent_pay_links.filter((l) => l.paid_at).length === 1, "and only the paid link is spent");

  // A payer presses, the student then opens their own checkout anyway, and the payer pays first. Fulfilment makes the
  // payer's Stripe customer the account's, so the student's own customer is read before it (webhook, or /pay/done).
  for (const via of ["webhook", "/pay/done"] as const) {
    fresh();
    switchOn(true);
    forcePrice("test");
    const id5 = student({ name: { given_name: "Ana" } });
    const own5 = viewer;
    const code5 = codeOf((await makeLink("trial")).body.url!);
    viewer = nobody();
    await press(code5);
    const payer5 = sessions.at(-1)!;
    viewer = own5;
    await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "trial" }) }));
    const ownS = sessions.at(-1)!;
    const ownCustomer = db.profiles.find((x) => x.id === id5)!.stripe_customer_id;
    subFor(payer5, "sub_payer_5", "cus_payer_5", true);
    const first = via === "webhook" ? String(await webhook("checkout.session.completed", payer5)) : await pp.finishParentCheckout(payer5.id, "ip-d");
    const after = db.profiles.find((x) => x.id === id5)!;
    check(ownS !== payer5 && ownS.customer === ownCustomer && after.stripe_customer_id === "cus_payer_5" && after.stripe_subscription_id === "sub_payer_5" && ownS.status === "expired", `a payer pays first (${via}, ${first}): the checkout the student opened after the press is closed`);
    // Then the other path runs too (Stripe's event after /pay/done, or the payer's return after the event): nothing more.
    const second = via === "webhook" ? await pp.finishParentCheckout(payer5.id, "ip-d") : String(await webhook("checkout.session.completed", payer5));
    check(["done", "200"].includes(second) && db.purchases.length === 1 && ownS.status === "expired", `and the second path changes nothing (${second})`);
  }

  // The migration not applied yet (no table, as in production today): a student's own checkout goes through as before.
  fresh();
  const id4 = student({ name: { given_name: "Ana" } });
  await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "trial" }) }));
  const s4 = sessions.at(-1)!;
  subFor(s4, "sub_own_4", String(s4.customer), true);
  const realFetch = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (!url.includes("/rest/v1/parent_pay_links")) return realFetch(input, init);
    asked++;
    return new Response(JSON.stringify({ code: "PGRST205", message: "Could not find the table 'public.parent_pay_links' in the schema cache" }), { status: 404, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  const status4 = await webhook("checkout.session.completed", s4);
  globalThis.fetch = realFetch;
  check(status4 === 200 && asked === 1 && db.profiles.find((x) => x.id === id4)!.stripe_subscription_id === "sub_own_4", "no table yet (migration not applied): the webhook still answers 200 and the student's own plan is attached");

  // "Works until": the date for a US reader, not the server's UTC one (a link made on a US evening).
  check(shared.shortDate("2026-12-25T02:30:00.000Z", "America/Los_Angeles") === "Dec 24" && shared.shortDate("2026-12-25T02:30:00.000Z", "UTC") === "Dec 25", "the link's last day is named in Pacific time (Dec 24, where UTC said Dec 25)");
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
