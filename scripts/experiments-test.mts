// A/B tests (lib/experiments.ts), offline: the database answers from this file, Stripe is a stand-in and the signed-in
// viewer is made up, so nothing real is called or charged. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/experiments-test.mts
// Checks:
// - stickiness: a visitor keeps its arm across requests; a signed-in account gets its arm copied onto the profile and
//   keeps it on another device (another visitor cookie);
// - an even split: 20,000 visitors land about 50/50 in each test, and the tests are independent of each other;
// - owner exclusion: the owner and owner-test accounts are never logged as exposed, and the results leave them out;
// - the checkout charges the price_week arm read on the server: $5.99 for "test", $3.99 for "control", whatever the
//   request body says.
import { register } from "node:module";
import { mock } from "node:test";

// The request's cookies, per test (next/headers is request-only): a jar the stub reads and writes.
(globalThis as Record<string, unknown>).__jar = new Map<string, string>();
const NEXT_HEADERS = `
const jar = () => globalThis.__jar;
export const cookies = async () => ({ get: (n) => (jar().has(n) ? { name: n, value: jar().get(n) } : undefined), getAll: () => [...jar()].map(([name, value]) => ({ name, value })), set: (n, v) => { jar().set(n, typeof v === "string" ? v : v?.value); }, delete: (n) => { jar().delete(n); } });
export const headers = async () => new Headers();`;
// next/server: after() runs nothing here; NextResponse.json is a plain JSON Response (what lib/http.ts uses).
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_ACCOUNT_ID = "acct_unspool_test";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";
delete process.env.STRIPE_PRICE_PLUS;
delete process.env.PRICE_PLUS_CENTS;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const jar = () => (globalThis as unknown as { __jar: Map<string, string> }).__jar;

// ---- The database: just the tables these modules touch ----
type Row = Record<string, unknown>;
const db = {
  experiments: [] as Row[],
  experiment_assignments: [] as Row[],
  profiles: [] as Row[],
  visits: [] as Row[],
  billing_events: [] as Row[],
  trial_users: [] as Row[],
  checkout_events: [] as Row[],
  purchases: [] as Row[],
  referrals: [] as Row[],
};
const resetDb = () => {
  for (const k of Object.keys(db) as (keyof typeof db)[]) db[k] = [];
  for (const key of ["price_week", "card_note", "paywall_once", "loading_5s", "paywall_headline", "referrals", "paywall_terms"]) db.experiments.push({ key, name: key, variants: ["control", "test"], enabled: true, forced_variant: null, started_at: "2026-12-14T00:00:00Z", note: null, updated_at: "2026-12-14T00:00:00Z" });
};
/** PostgREST filters this test needs: eq., in.(...), is.null, gt. */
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
    } else if (f.startsWith("gt.")) {
      if (!(Number(v) > Number(f.slice(3)))) return false;
    }
  }
  return true;
}
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  if (url.pathname === "/rest/v1/rpc/claim_rate") return reply(true);
  const table = url.pathname.replace("/rest/v1/", "") as keyof typeof db;
  const rows = db[table];
  if (!rows) return reply([]);
  const prefer = new Headers(init?.headers).get("Prefer") ?? "";
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (method === "GET") return reply(rows.filter((r) => matches(r, url.searchParams)));
  if (method === "PATCH") {
    for (const r of rows.filter((r) => matches(r, url.searchParams))) Object.assign(r, body);
    return reply(null, 204);
  }
  if (method === "POST") {
    const list = (Array.isArray(body) ? body : [body]) as Row[];
    const inserted: Row[] = [];
    for (const r of list) {
      if (table === "experiment_assignments" && rows.some((x) => x.experiment === r.experiment && x.visitor_id === r.visitor_id)) continue; // ignoreDuplicates
      const row = { assigned_at: new Date().toISOString(), at: new Date().toISOString(), ...r };
      rows.push(row);
      inserted.push(row);
    }
    return prefer.includes("return=representation") ? reply(inserted, 201) : reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- Stripe: prices by lookup key, and the checkout sessions made ----
const prices: { id: string; unit_amount: number; lookup_key: string; recurring: { interval: string }; product: string; active: boolean; metadata: Record<string, string> }[] = [];
const sessions: Row[] = [];
class FakeStripe {
  accounts = { retrieveCurrent: async () => ({ id: "acct_unspool_test", settings: { dashboard: { display_name: "Unspool" } } }) };
  customers = { create: async () => ({ id: "cus_test" }), retrieve: async (id: string) => ({ id }) };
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
  subscriptions = { list: async () => ({ data: [] }) };
  checkout = {
    sessions: {
      list: async () => ({ data: [] }),
      expire: async () => ({}),
      create: async (s: Row) => {
        sessions.push(s);
        return { id: `cs_${sessions.length}`, url: `https://checkout.stripe.test/${sessions.length}` };
      },
    },
  };
}
mock.module("stripe", { defaultExport: FakeStripe });

// ---- The signed-in viewer, made up per test ----
type FakeViewer = { userId: string | null; email: string | null; profile: Row | null; isOwner: boolean; realUserId: string | null; realEmail: string | null };
let viewer: FakeViewer = { userId: null, email: null, profile: null, isOwner: false, realUserId: null, realEmail: null };
const realViewer = await import("../src/lib/viewer.ts");
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, {
  namedExports: { ...realViewer, getViewer: async () => ({ anonToken: null, subscribed: false, ownerUnlimited: false, ownerView: null, ...viewer }) },
});

const { bucket, resolveExperiments, excludedFromResults, clearExperimentCache, VISITOR_COOKIE, EXP_PREVIEW_COOKIE } = await import("../src/lib/experiments.ts");
const { experimentResults } = await import("../src/lib/experiment-results.ts");
const { ownerEmails } = await import("../src/lib/owner.ts");
const { POST: checkoutPOST } = await import("../src/app/api/checkout/route.ts");

const uuid = () => crypto.randomUUID();
/** A visitor id that lands in `variant` of `key`. */
const visitorIn = (key: string, variant: "control" | "test") => {
  for (;;) {
    const id = uuid();
    if (bucket(key, id) === variant) return id;
  }
};
const fresh = () => {
  resetDb();
  clearExperimentCache();
  jar().clear();
};

// 1. Stickiness
{
  fresh();
  const vid = uuid();
  jar().set(VISITOR_COOKIE, vid);
  const anon = { userId: null, profile: null };
  const a = await resolveExperiments(anon, { record: ["price_week"] });
  const b = await resolveExperiments(anon, { record: ["price_week"] });
  check(JSON.stringify(a.variants) === JSON.stringify(b.variants), "the same visitor gets the same arms on every request");
  check(a.fresh.length === 1 && b.fresh.length === 0, "exposure is logged once per visitor (fresh the first time only)");
  check(db.experiment_assignments.length === 1 && db.experiment_assignments[0].variant === a.variants.price_week, "the exposure row records the arm shown");

  // Signing in on this browser copies the arm onto the profile...
  const profile: Row = { id: uuid(), email: "student@example.test", experiments: {} };
  db.profiles.push(profile);
  const signedIn = await resolveExperiments({ userId: profile.id as string, profile: { ...profile } as never });
  const stored = (db.profiles[0].experiments ?? {}) as Record<string, string>;
  check(stored.price_week === a.variants.price_week && stored.card_note === a.variants.card_note, "signing in copies the visitor's arms onto the profile");
  check(signedIn.variants.price_week === a.variants.price_week, "the arm doesn't change at sign-in");
  // ...and another device (another visitor cookie, which would hash to the other arm) keeps it.
  const other = visitorIn("price_week", a.variants.price_week === "test" ? "control" : "test");
  jar().set(VISITOR_COOKIE, other);
  const phone = await resolveExperiments({ userId: profile.id as string, profile: { ...db.profiles[0] } as never });
  check(phone.variants.price_week === a.variants.price_week, "a signed-in account keeps its arm on another device");
  check(bucket("price_week", vid) === bucket("price_week", vid), "bucket() is deterministic");
}

// 2. An even split, independent tests
{
  const n = 20_000;
  const counts: Record<string, number> = { price_week: 0, card_note: 0, paywall_once: 0, loading_5s: 0, paywall_headline: 0, referrals: 0, paywall_terms: 0 };
  let both = 0;
  // paywall_terms x price_week: the 2x2 the owner reads, each cell about a quarter of visitors.
  const cells: Record<string, number> = { "control/control": 0, "control/test": 0, "test/control": 0, "test/test": 0 };
  for (let i = 0; i < n; i++) {
    const id = uuid();
    const p = bucket("price_week", id) === "test";
    const c = bucket("card_note", id) === "test";
    if (p) counts.price_week++;
    if (c) counts.card_note++;
    if (bucket("paywall_once", id) === "test") counts.paywall_once++;
    if (bucket("loading_5s", id) === "test") counts.loading_5s++;
    if (bucket("paywall_headline", id) === "test") counts.paywall_headline++;
    if (bucket("referrals", id) === "test") counts.referrals++;
    const terms = bucket("paywall_terms", id);
    if (terms === "test") counts.paywall_terms++;
    cells[`${p ? "test" : "control"}/${terms}`]++;
    if (p && c) both++;
  }
  for (const [k, x] of Object.entries(cells)) check(Math.abs(x / n - 0.25) < 0.015, `price_week/paywall_terms ${k}: ${((x / n) * 100).toFixed(1)}% (~25%: the two tests cross independently)`);
  for (const [k, x] of Object.entries(counts)) check(Math.abs(x / n - 0.5) < 0.015, `${k}: ${((x / n) * 100).toFixed(1)}% in test (50/50 within 1.5 points)`);
  check(Math.abs(both / n - 0.25) < 0.015, `price_week and card_note are independent (${((both / n) * 100).toFixed(1)}% in both tests, ~25%)`);
}

// 3. Owner exclusion
{
  fresh();
  const owner = ownerEmails()[0];
  check(excludedFromResults(owner) && excludedFromResults(` ${owner.toUpperCase()} `), "the owner's address is excluded (any case or spacing)");
  check(excludedFromResults("owner-test-ab12@unspool.cc"), "owner-test-%@unspool.cc accounts are excluded");
  check(!excludedFromResults("student@example.test"), "an ordinary account is counted");

  // The owner, and an owner test account, are never logged as exposed (but can preview an arm).
  jar().set(VISITOR_COOKIE, uuid());
  jar().set(EXP_PREVIEW_COOKIE, "price_week=test");
  const o = await resolveExperiments({ userId: uuid(), profile: { id: "o", email: owner } as never, isOwner: true, realEmail: owner }, { record: ["price_week", "card_note"] });
  check(o.variants.price_week === "test" && o.preview, "the owner's preview shows the chosen arm");
  const t = await resolveExperiments({ userId: uuid(), profile: { id: "t", email: "owner-test-1@unspool.cc" } as never, realEmail: "owner-test-1@unspool.cc" }, { record: ["price_week"] });
  check(t.variants.price_week === "test", "an owner test account can preview too");
  check(db.experiment_assignments.length === 0, "neither is logged as exposed");
  const stranger = await resolveExperiments({ userId: null, profile: null }, { record: ["price_week"] });
  check(stranger.variants.price_week === bucket("price_week", jar().get(VISITOR_COOKIE)!), "the preview cookie means nothing to anyone else");

  // Results: rows that slipped in for the owner (an older browser) are still left out.
  fresh();
  const ownerUser = uuid();
  db.profiles.push({ id: ownerUser, email: owner, experiments: { price_week: "test" } });
  const real = uuid();
  const now = new Date().toISOString();
  db.experiment_assignments.push(
    { experiment: "price_week", visitor_id: "v-owner", user_id: ownerUser, variant: "test", assigned_at: now },
    { experiment: "price_week", visitor_id: "v-ownertest", user_id: null, variant: "test", assigned_at: now },
    { experiment: "price_week", visitor_id: "v-real", user_id: real, variant: "test", assigned_at: now },
  );
  db.profiles.push({ id: real, email: "student@example.test", experiments: { price_week: "test" } });
  db.visits.push(
    { visitor_id: "v-ownertest", user_id: null, email: "owner-test-9@unspool.cc", user_agent: "Mozilla/5.0 (iPhone)", started_at: now, events: [{ t: 0, name: "paywall_shown", detail: "wait:2" }] },
    { visitor_id: "v-real", user_id: real, email: "student@example.test", user_agent: "Mozilla/5.0 (iPhone)", started_at: now, events: [{ t: 5, name: "paywall_shown", detail: "wait:2" }, { t: 9, name: "checkout_clicked", detail: "trial" }] },
  );
  db.trial_users.push({ user_id: real, created_at: now });
  db.trial_users.push({ user_id: ownerUser, created_at: now });
  db.billing_events.push({ user_id: real, event: "paid", amount: 599, at: now }, { user_id: ownerUser, event: "paid", amount: 599, at: now });
  const [res] = await experimentResults([db.experiments[0] as never]);
  const test = res.arms.find((a) => a.variant === "test")!;
  check(test.exposed === 1, `only the real person is counted as exposed (got ${test.exposed})`);
  check(test.paywallSeen === 1 && test.tappedTrial === 1 && test.trialStarted === 1 && test.paid === 1, "their funnel steps are counted");
  check(test.revenueCents === 599 && test.revenuePerExposedCents === 599, "revenue leaves out the owner's payment");
  check(!res.call.ready && /too early/i.test(res.call.note), "too early to call with 1 person");
}

// 3b. The loading funnel (loading_5s): a loading screen that turns into a watched reel vs one left with none
{
  fresh();
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const loadingRow = db.experiments.find((e) => e.key === "loading_5s")!;
  db.experiment_assignments.push(
    { experiment: "loading_5s", visitor_id: "v-stay", user_id: null, variant: "test", assigned_at: iso(now) },
    { experiment: "loading_5s", visitor_id: "v-gone", user_id: null, variant: "test", assigned_at: iso(now) },
    { experiment: "loading_5s", visitor_id: "v-ctl", user_id: null, variant: "control", assigned_at: iso(now - 9 * 864e5) },
  );
  db.visits.push(
    { visitor_id: "v-stay", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(now), events: [{ t: 10, name: "loading_shown" }, { t: 9000, name: "loading_done", detail: "1" }, { t: 9100, name: "reel_viewed", detail: "1" }] },
    { visitor_id: "v-gone", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(now), events: [{ t: 10, name: "loading_shown" }, { t: 3000, name: "loading_left", detail: "3s, Plan" }] },
    { visitor_id: "v-ctl", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(now - 9 * 864e5), events: [{ t: 10, name: "loading_shown" }, { t: 9000, name: "reel_viewed", detail: "1" }] },
  );
  const [all] = await experimentResults([loadingRow as never], "start");
  const t = all.arms.find((a) => a.variant === "test")!;
  const c = all.arms.find((a) => a.variant === "control")!;
  check(all.kind === "loading" && t.loadingSeen === 2 && t.reelAfterLoading === 1 && t.leftNoReel === 1, `loading_5s counts loading screens, watched reels and leavers (${t.loadingSeen}/${t.reelAfterLoading}/${t.leftNoReel})`);
  check(c.loadingSeen === 1 && c.reelAfterLoading === 1, "control's watched reel is counted too");
  check(all.daily.reduce((n, d) => n + d.test.exposed, 0) === 2 && all.daily.reduce((n, d) => n + d.test.converted, 0) === 1, "the daily series adds up to the arm's totals");
  const [week] = await experimentResults([loadingRow as never], "7d");
  check(week.arms.find((a) => a.variant === "control")!.exposed === 0 && week.arms.find((a) => a.variant === "test")!.exposed === 2, "the 7D range leaves out people first exposed 9 days ago");
  check(/too early/i.test(all.call.note) && /loading screens/.test(all.call.note), "too early to call until ~100 loading screens per arm");
  check(all.verdict.tone === "leading" && /too early to call: control is ahead/i.test(all.verdict.label) && /loading screens/.test(all.verdict.reason), `verdict: "${all.verdict.label}" (${all.verdict.reason})`);
  loadingRow.forced_variant = "test";
  const [forced] = await experimentResults([loadingRow as never], "start");
  check(forced.verdict.tone === "winner" && /Winner: test/.test(forced.verdict.label), `forced winner reads "${forced.verdict.label}"`);
  loadingRow.forced_variant = null;
  loadingRow.enabled = false;
  const [paused] = await experimentResults([loadingRow as never], "start");
  check(paused.verdict.label === "Paused", "a paused test reads Paused");
  loadingRow.enabled = true;
}

// 3e. paywall_terms, read by price arm: a 2x2 ($3.99 / $5.99 x control / test), "too small" until each cell has enough
{
  fresh();
  const now = new Date().toISOString();
  const row = db.experiments.find((e) => e.key === "paywall_terms")!;
  // Four people, one per cell; one more with no price arm on record. The price arm comes from the profile (signed in)
  // or the browser's own price_week exposure.
  const people: { vid: string; terms: "control" | "test"; price: "control" | "test" | null; user?: string; trial?: boolean }[] = [
    { vid: "v-c399", terms: "control", price: "control", trial: true },
    { vid: "v-t399", terms: "test", price: "control", user: uuid(), trial: true },
    { vid: "v-c599", terms: "control", price: "test" },
    { vid: "v-t599", terms: "test", price: "test", user: uuid(), trial: true },
    { vid: "v-none", terms: "test", price: null },
  ];
  for (const p of people) {
    db.experiment_assignments.push({ experiment: "paywall_terms", visitor_id: p.vid, user_id: p.user ?? null, variant: p.terms, assigned_at: now });
    if (p.price && !p.user) db.experiment_assignments.push({ experiment: "price_week", visitor_id: p.vid, user_id: null, variant: p.price, assigned_at: now });
    if (p.user) db.profiles.push({ id: p.user, email: `${p.vid}@example.test`, experiments: { paywall_terms: p.terms, price_week: p.price } });
    if (p.user && p.trial) db.trial_users.push({ user_id: p.user, created_at: now });
    db.visits.push({ visitor_id: p.vid, user_id: p.user ?? null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: now, events: [{ t: 5, name: "paywall_shown", detail: "wait:2" }] });
  }
  const [res] = await experimentResults([row as never], "start");
  const split = res.byPrice;
  check(Boolean(split) && split!.cells.length === 2 && split!.cells.every((c) => c.arms.length === 2), "paywall_terms results carry a 2x2 by price arm");
  const cell = (price: string, v: string) => split!.cells.find((c) => c.price === price)!.arms.find((a) => a.variant === v)!;
  check(cell("control", "control").exposed === 1 && cell("control", "test").exposed === 1 && cell("test", "control").exposed === 1 && cell("test", "test").exposed === 1, "each person lands in their own price x terms cell");
  check(cell("control", "test").trialStarted === 1 && cell("test", "test").trialStarted === 1 && cell("test", "control").trialStarted === 0, "trials are counted per cell");
  check(split!.cells.find((c) => c.price === "control")!.priceLabel === "$3.99/week" && split!.cells.find((c) => c.price === "test")!.priceLabel === "$5.99/week", "the cells are labelled with the two prices");
  check(split!.unknownPrice === 1, `a person with no price arm is left out of the 2x2 and counted as such (got ${split!.unknownPrice})`);
  check(split!.cells.every((c) => !c.ready && /too small/i.test(c.note)) && /too small/i.test(split!.note), `too small to read says so plainly ("${split!.cells[0].note}")`);
  check(res.arms.find((a) => a.variant === "test")!.exposed === 3, "the combined arms still count everyone in the test");
  check(res.significance.some((s) => s.metric === "trial started / paywall seen"), "paywall_terms is decided on trials per paywall visitor");
  const [other] = await experimentResults([db.experiments.find((e) => e.key === "card_note") as never], "start");
  check(other.byPrice === undefined, "other tests have no price split");
}

// 3c. The public widget feed: names, on/off, days, verdict and reason only, with no numbers at all
{
  const { GET: widgetGET } = await import("../src/app/api/experiments/widget/route.ts");
  const body = (await (await widgetGET()).json()) as { tests: Record<string, unknown>[] };
  const keys = new Set(body.tests.flatMap((t) => Object.keys(t)));
  check(body.tests.length === 7 && [...keys].every((k) => ["name", "on", "daysRunning", "verdict", "reason"].includes(k)), `widget fields are only name/on/daysRunning/verdict/reason (${[...keys].join(",")})`);
  check(body.tests.every((t) => !/\$|%|\d+\s*\/\s*\d+/.test(`${t.verdict} ${t.reason}`)), "widget verdicts and reasons carry no money, rates or counts");
}

// 3f. The referrals test (card 14): called at 50 accounts per arm on accounts that brought a friend who signed up;
// trials and payments per account are guardrails (significantly lower in test: control wins)
{
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const row = db.experiments.find((e) => e.key === "referrals")!;
  /** perArm accounts in each arm; `friends` test accounts brought a friend (one rewarded); trials per arm. */
  const setup = (perArm: number, friends: number, trials: { control: number; test: number }) => {
    fresh();
    for (const variant of ["control", "test"] as const) {
      for (let i = 0; i < perArm; i++) {
        const user = uuid();
        const vid = `v-${variant}-${i}`;
        db.experiment_assignments.push({ experiment: "referrals", visitor_id: vid, user_id: user, variant, assigned_at: iso(now - 3600e3) });
        db.profiles.push({ id: user, email: `${vid}@example.test`, experiments: { referrals: variant } });
        db.visits.push({ visitor_id: vid, user_id: user, email: `${vid}@example.test`, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(now - 3600e3), events: [{ t: 0, name: "page" }] });
        if (i < trials[variant]) db.trial_users.push({ user_id: user, created_at: iso(now) });
        if (variant === "test" && i < friends) db.referrals.push({ referrer_id: user, created_at: iso(now), status: i === 0 ? "rewarded" : "pending" });
        // A friend recorded before the exposure doesn't count.
        if (variant === "control" && i === 0) db.referrals.push({ referrer_id: user, created_at: iso(now - 30 * 864e5), status: "rewarded" });
      }
    }
    return row;
  };
  const arm = (r: Awaited<ReturnType<typeof experimentResults>>[number], v: string) => r.arms.find((a) => a.variant === v)!;

  setup(49, 6, { control: 5, test: 5 });
  const [early] = await experimentResults([row as never], "start");
  check(early.kind === "referral" && arm(early, "test").broughtFriend === 6 && arm(early, "test").friendsSignedUp === 6 && arm(early, "test").friendRewarded === 1, "referrals counts accounts that brought a friend, friends and rewards");
  check(arm(early, "control").broughtFriend === 0, "a friend recorded before the exposure isn't counted");
  check(!early.call.ready && /49\/50 exposed/.test(early.call.note) && !/trials/.test(early.call.note), `too early at 49 per arm, and no trial threshold ("${early.call.note}")`);
  check(early.verdict.tone === "leading" && /test is ahead/.test(early.verdict.label), `49 per arm: "${early.verdict.label}"`);
  check(early.pace.arms.every((a) => a.bars.length === 1 && a.bars[0].what === "people" && a.bars[0].need === 50), "the call bar is 50 people per arm");
  check(early.daily.reduce((n, d) => n + d.test.converted, 0) === 6, "the daily chart counts brought-a-friend");

  setup(50, 6, { control: 5, test: 5 });
  const [win] = await experimentResults([row as never], "start");
  check(win.call.ready && win.verdict.tone === "winner" && win.verdict.label === "Winner: test", `50 per arm, 6 vs 0 friends, trials even: "${win.verdict.label}" (${win.verdict.reason})`);
  check(win.significance[0].metric === "brought a friend who signed up / exposed" && (win.significance[0].p ?? 1) < 0.05, "decided on accounts that brought a friend");
  check(win.guardrails.map((g) => g.metric).join("|") === "trial started / exposed|paid / exposed", "guardrails: trials and payments per account");

  setup(50, 6, { control: 14, test: 2 });
  const [cost] = await experimentResults([row as never], "start");
  check(cost.verdict.label === "Winner: control" && /fewer trials per account/.test(cost.verdict.reason), `trials significantly lower in test: "${cost.verdict.label}" (${cost.verdict.reason})`);

  setup(50, 1, { control: 5, test: 5 });
  const [even] = await experimentResults([row as never], "start");
  check(even.verdict.tone === "even", `1 friend in 50: no clear winner ("${even.verdict.label}")`);

  row.forced_variant = "test";
  const [forced] = await experimentResults([row as never], "start");
  check(forced.forcedCompare === null && forced.verdict.label === "Winner: test (set by you)", "forced: no paywall before/after for the invite test");
  row.forced_variant = null;
}

// 3d. A forced arm with an end date (the one-week $5.99): everyone gets it until then, then the site as before
{
  fresh();
  const row = db.experiments.find((e) => e.key === "price_week")!;
  row.forced_variant = "test";
  row.forced_until = new Date(Date.now() + 864e5).toISOString();
  clearExperimentCache();
  jar().set(VISITOR_COOKIE, visitorIn("price_week", "control"));
  const during = await resolveExperiments({ userId: null, profile: null }, { record: ["price_week"] });
  check(during.variants.price_week === "test" && db.experiment_assignments.length === 0, "until the end date everyone gets the forced arm ($5.99), and nobody is logged as a test exposure");
  const [res] = await experimentResults([row as never], "start");
  check(/Everyone sees test until/.test(res.verdict.label), `verdict while forced: "${res.verdict.label}"`);
  row.forced_until = new Date(Date.now() - 1000).toISOString();
  clearExperimentCache();
  const after = await resolveExperiments({ userId: null, profile: null });
  check(after.variants.price_week === "control", "after the end date everyone is back on the control ($3.99) without anyone touching it");
  const [done] = await experimentResults([row as never], "start");
  check(done.verdict.label === "Ended" && !done.enabled && done.forced === null, "and the results page says Ended");
}

// 4. The checkout charges the arm read on the server
async function checkoutAs(variant: "control" | "test", body: Record<string, unknown>) {
  fresh();
  sessions.length = 0;
  const vid = visitorIn("price_week", variant);
  jar().set(VISITOR_COOKIE, vid);
  const id = uuid();
  const profile = { id, email: "student@example.test", plan: "free", stripe_customer_id: null, stripe_subscription_id: null, trial_used: false, experiments: {} };
  db.profiles.push({ ...profile });
  viewer = { userId: id, email: profile.email, profile, isOwner: false, realUserId: id, realEmail: profile.email };
  const res = await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  const s = sessions.at(-1) as { line_items?: { price: string }[]; subscription_data?: { trial_period_days?: number } } | undefined;
  const price = prices.find((p) => p.id === s?.line_items?.[0]?.price);
  return { status: res.status, price, session: s };
}
{
  const t = await checkoutAs("test", { kind: "trial", variant: "control", price: 399, cents: 399 });
  check(t.status === 200 && t.price?.unit_amount === 599 && t.price.recurring.interval === "week", `test arm: the trial turns into Plus at $5.99/week (got ${t.price?.unit_amount}), whatever the request says`);
  check(t.session?.subscription_data?.trial_period_days === 1, "the trial is still 1 day");
  const c = await checkoutAs("control", { kind: "trial", variant: "test", price: 599 });
  check(c.status === 200 && c.price?.unit_amount === 399, `control arm: Plus at $3.99/week (got ${c.price?.unit_amount})`);
  const testPrice = prices.find((p) => p.unit_amount === 599)!;
  const ctlPrice = prices.find((p) => p.unit_amount === 399)!;
  check(testPrice.lookup_key === "unspool_plus_599_week" && testPrice.product === ctlPrice.product, "the $5.99 price is its own lookup key on the same Plus product");
  const sub = await checkoutAs("test", { kind: "subscription", tier: "plus", billing: "week" });
  check(sub.price?.unit_amount === 599, "buying weekly Plus outright in the test arm is $5.99 too");
  const pro = await checkoutAs("test", { kind: "subscription", tier: "pro", billing: "week" });
  check(pro.price?.unit_amount === 599 && pro.price.metadata.tier === "pro", "other tiers keep their own price");
  const yearly = await checkoutAs("test", { kind: "subscription", tier: "plus", billing: "year" });
  check(yearly.price?.unit_amount === 15999, "yearly Plus never changes");
  // Turned off by the owner: everyone pays the usual price again.
  const off = await (async () => {
    const r = await checkoutAs("test", { kind: "trial" });
    db.experiments.find((e) => e.key === "price_week")!.enabled = false;
    clearExperimentCache();
    sessions.length = 0;
    await checkoutPOST(new Request("https://www.unspool.test/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "trial" }) }));
    return { before: r.price?.unit_amount, after: prices.find((p) => p.id === (sessions.at(-1) as { line_items: { price: string }[] }).line_items[0].price)?.unit_amount };
  })();
  check(off.before === 599 && off.after === 399, "turning the test off puts everyone back on $3.99");
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
