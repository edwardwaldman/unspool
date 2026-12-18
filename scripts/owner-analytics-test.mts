// The owner panel's counts, offline: the database (PostgREST and GoTrue) answers from memory with made-up fixture rows,
// capped at 1,000 rows a request like Supabase's default max-rows; no Stripe key, so nothing real is called. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/owner-analytics-test.mts
// Checks:
// - visit cards: every visit of the 90 days is read (not the newest 2,000), newest first, so a cap drops the oldest days
//   and never today; the owner's test accounts count as the owner's; "Before they signed up" and the segment stats leave
//   out the owner and bots; paywall hits are one per person per Eastern day; visitor totals count each browser once;
//   the social baseline only counts the hours the visits cover;
// - GET /api/owner: every account (past 500), test accounts flagged, Paying = active only, Premium counted over every
//   subscriber and listed newest first, past-due subscribers kept as "payment failed";
// - the speed card: turned-down uploads are not failures; top-ups: "today" is the Eastern day, "all" counts past 100,
//   refunds come off; A/B results: a direct purchase counts once, unmeasurable exposures are left out; /api/exp logs
//   exposures only within its per-network rate.
import { register } from "node:module";
import { mock } from "node:test";

(globalThis as Record<string, unknown>).__jar = new Map<string, string>();
const NEXT_HEADERS = `
const jar = () => globalThis.__jar;
export const cookies = async () => ({ get: (n) => (jar().has(n) ? { name: n, value: jar().get(n) } : undefined), getAll: () => [...jar()].map(([name, value]) => ({ name, value })), set: (n, v) => { jar().set(n, typeof v === "string" ? v : v?.value); }, delete: (n) => { jar().delete(n); } });
export const headers = async () => new Headers({ "x-forwarded-for": "198.51.100.20" });`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.OWNER_EMAILS = "owner@example.test";
process.env.UNSPOOL_BUILT_AT = "2026-12-01T00:00:00Z";
delete process.env.STRIPE_SECRET_KEY;

let failures = 0;
const check = (ok: boolean, what: string, got?: unknown) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok || got === undefined ? "" : `  (got ${JSON.stringify(got)})`}`);
};

// ---- A fake PostgREST + GoTrue ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const users: Row[] = [];
const MAX_ROWS = 1000;
let requests = 0;
let claimAnswer = true;
const reset = () => {
  for (const k of Object.keys(db)) delete db[k];
  users.length = 0;
  requests = 0;
  claimAnswer = true;
  (globalThis as unknown as { __jar: Map<string, string> }).__jar.clear();
};
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const cmp = (v: unknown, arg: string) => (typeof v === "number" && Number.isFinite(Number(arg)) ? v - Number(arg) : String(v ?? "") < arg ? -1 : String(v ?? "") > arg ? 1 : 0);
function test(v: unknown, f: string): boolean {
  const dot = f.indexOf(".");
  const op = f.slice(0, dot);
  const arg = f.slice(dot + 1);
  if (op === "not") return !test(v, arg);
  if (op === "eq") return String(v) === arg;
  if (op === "neq") return String(v) !== arg;
  if (op === "gt") return v !== null && v !== undefined && cmp(v, arg) > 0;
  if (op === "gte") return v !== null && v !== undefined && cmp(v, arg) >= 0;
  if (op === "lt") return v !== null && v !== undefined && cmp(v, arg) < 0;
  if (op === "lte") return v !== null && v !== undefined && cmp(v, arg) <= 0;
  if (op === "in") return arg.slice(1, -1).split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(v));
  if (op === "is") return arg === "null" ? v === null || v === undefined : String(v) === arg;
  if (op === "like") return new RegExp(`^${arg.split("%").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`).test(String(v ?? ""));
  throw new Error(`fake PostgREST: no ${op}`);
}
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
function query(table: string, p: URLSearchParams) {
  let rows = [...(db[table] ?? [])];
  for (const [col, f] of p) if (!RESERVED.has(col)) rows = rows.filter((r) => test(r[col], f));
  const order = p.get("order");
  if (order) {
    const keys = order.split(",").map((o) => o.split("."));
    rows.sort((a, b) => {
      for (const [col, dir] of keys) {
        const x = String(a[col] ?? "");
        const y = String(b[col] ?? "");
        if (x !== y) return (x < y ? -1 : 1) * (dir === "desc" ? -1 : 1);
      }
      return 0;
    });
  }
  return rows;
}
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host === "raw.githubusercontent.com") return reply(socialLog);
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  requests++;
  if (url.pathname === "/auth/v1/admin/users") {
    const page = Number(url.searchParams.get("page") ?? 1);
    const per = Number(url.searchParams.get("per_page") ?? 50);
    return reply({ users: users.slice((page - 1) * per, page * per), aud: "authenticated" }, 200, { "x-total-count": String(users.length) });
  }
  if (url.pathname === "/rest/v1/rpc/claim_rate") return reply(claimAnswer);
  if (url.pathname.startsWith("/rest/v1/rpc/")) return reply(null);
  const table = url.pathname.replace("/rest/v1/", "");
  const p = url.searchParams;
  const prefer = new Headers(init?.headers).get("Prefer") ?? "";
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (method === "HEAD") {
    const n = query(table, p).length;
    return new Response(null, { status: 200, headers: { "Content-Range": `0-${Math.max(0, n - 1)}/${n}` } });
  }
  if (method === "PATCH") {
    for (const r of query(table, p)) Object.assign(r, body);
    return reply(null, 204);
  }
  if (method === "POST") {
    const list = (Array.isArray(body) ? body : [body]) as Row[];
    const keys = (p.get("on_conflict") ?? "").split(",").filter(Boolean);
    const inserted: Row[] = [];
    db[table] ??= [];
    for (const r of list) {
      if (keys.length && db[table].some((x) => keys.every((k) => x[k] === r[k]))) continue;
      const row = { assigned_at: new Date().toISOString(), ...r };
      db[table].push(row);
      inserted.push(row);
    }
    return prefer.includes("return=representation") ? reply(inserted, 201) : reply(null, 201);
  }
  const rows = query(table, p);
  const offset = Number(p.get("offset") ?? 0);
  const limit = Math.min(p.get("limit") ? Number(p.get("limit")) : Infinity, MAX_ROWS);
  const cols = (p.get("select") ?? "*").split(",");
  const out = rows.slice(offset, offset + limit);
  return reply(cols.includes("*") ? out : out.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? null]))));
}) as typeof fetch;
let socialLog: unknown = { posts: [], history_posts: [], runs: [] };

// ---- The signed-in viewer: the owner, or (for /api/exp) a signed-out visitor ----
const OWNER = "00000000-0000-4000-8000-0000000000aa";
const AS_OWNER = { userId: OWNER, email: "owner@example.test", profile: null, anonToken: null, subscribed: true, isOwner: true, realUserId: OWNER, realEmail: "owner@example.test", ownerUnlimited: true, ownerView: null };
const AS_VISITOR = { userId: null, email: null, profile: null, anonToken: null, subscribed: false, isOwner: false, realUserId: null, realEmail: null, ownerUnlimited: false, ownerView: null };
let viewer: Row = AS_OWNER;
const realViewer = await import("../src/lib/viewer.ts");
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, {
  namedExports: { ...realViewer, getViewer: async () => ({ ...viewer }) },
});
const { visitAnalytics } = await import("../src/lib/visits.ts");
const { socialAttribution } = await import("../src/lib/social-attribution.ts");
const { GET: ownerGET, POST: ownerPOST } = await import("../src/app/api/owner/route.ts");
const { GET: speedGET } = await import("../src/app/api/owner/speed/route.ts");
const { GET: purchasesGET } = await import("../src/app/api/owner/purchases/route.ts");
const { experimentResults } = await import("../src/lib/experiment-results.ts");
const { POST: expPOST } = await import("../src/app/api/exp/route.ts");
const { bucket, clearExperimentCache, VISITOR_COOKIE } = await import("../src/lib/experiments.ts");

const realNow = Date.now;
/** Runs one scenario with the clock at `iso`; a scenario that throws counts as one failed check. */
const at = (iso: string, fn: () => Promise<void>) => async () => {
  Date.now = () => Date.parse(iso);
  try {
    await fn();
  } catch (err) {
    check(false, `scenario threw: ${String(err).slice(0, 160)}`);
  } finally {
    Date.now = realNow;
  }
};
const iPhone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const headless = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36";
let n = 0;
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const visit = (o: Partial<Row> & { started_at: string }): Row => {
  const id = uid();
  return { id, visitor_id: `vis-${id.slice(-6)}`, user_id: null, email: null, ip: `10.${Math.floor(n / 65536) % 256}.${Math.floor(n / 256) % 256}.${n % 256}`, country: "US", user_agent: iPhone, referrer: null, landing: "/", last_seen_at: o.started_at, duration_ms: 30_000, events: [{ t: 0, name: "open" }, { t: 5, name: "page", detail: "/" }], signed_up: false, checkout: false, ...o };
};
const eastern = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// =====================================================================================================================
// 1. The 90-day window is read whole (3,000 visits under a 1,000-row server cap), not the newest 2,000.
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  db.visits = [];
  const now = Date.now();
  for (let i = 0; i < 3000; i++) db.visits.push(visit({ started_at: new Date(now - ((i + 0.5) / 3000) * 30 * 864e5).toISOString(), events: [{ t: 0, name: "open" }, { t: 5, name: "upload_started", detail: "pdf" }] }));
  const a = await visitAnalytics();
  check(a.visits.all.stats.visits === 3000, "What people did counts all 3,000 visits of the window", a.visits.all.stats.visits);
  check(a.starts.last90.file === 3000, "How people start counts all 3,000", a.starts.last90.file);
  check(a.devices.last90.people === 3000, "What people use counts all 3,000 browsers", a.devices.last90.people);
  check(a.beforeSignup.visits === 3000, "Before they signed up counts all 3,000", a.beforeSignup.visits);
  check(a.daily.reduce((t, d) => t + d.visitors, 0) === 3000, "the chart counts all 3,000 too");
  check(!a.coverage.capped && a.coverage.from === a.coverage.since && a.coverage.visits === 3000, "coverage: the whole 90 days", a.coverage);
  check(requests <= 6, "one count and three pages (plus the chart from the same rows)", requests);
})();

// 2. Past the read cap: newest first, so today is always there; the cards say from when they count.
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  db.visits = [];
  const now = Date.now();
  for (let i = 0; i < 30_000; i++) db.visits.push(visit({ started_at: new Date(now - 89 * 864e5 + (i / 30_000) * 88 * 864e5).toISOString(), events: [] }));
  for (let i = 0; i < 600; i++) db.visits.push(visit({ started_at: new Date(now - (i + 1) * 60_000).toISOString(), events: [] }));
  const a = await visitAnalytics();
  const today = eastern(new Date(now).toISOString());
  check(a.coverage.capped && a.coverage.visits === 30_000, "past 30,000 visits the cards are capped, and say so", { capped: a.coverage.capped, visits: a.coverage.visits });
  check(a.coverage.from > a.coverage.since, "coverage.from is the oldest visit read, later than the 90 days", a.coverage.from);
  check(a.visits.all.recent.length > 0 && (a.visits.all.recent[0] as { at: string }).at > new Date(now - 60_001).toISOString(), "the newest visit is in the cards");
  check(a.daily.find((d) => d.day === today)?.visitors === 600, "the chart still shows today's 600 visitors (it read oldest first and dropped them)", a.daily.find((d) => d.day === today));
  check(a.daily.reduce((t, d) => t + d.visitors, 0) === 30_600, "the chart counts all 30,600 visits from its own light read", a.daily.reduce((t, d) => t + d.visitors, 0));
})();

// 3. Owner test accounts are yours; bots and your signed-out tests stay out of every card but "all".
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  const now = Date.now();
  const h = (x: number) => new Date(now - x * 3600e3).toISOString();
  db.visits = [
    // You, signed in on your phone at home; then signed-out tests on the same network, uploading each time.
    visit({ visitor_id: "owner-phone", ip: "203.0.113.7", email: "owner@example.test", user_id: OWNER, started_at: h(6) }),
    ...[0, 1, 2, 3].map((i) => visit({ visitor_id: i < 2 ? "owner-phone" : `owner-private-${i}`, ip: "203.0.113.7", started_at: h(5 - i), duration_ms: 120_000, events: [{ t: 0, name: "open" }, { t: 5, name: "page", detail: "/" }, { t: 9000, name: "upload_started", detail: "pdf" }, { t: 120000, name: "close" }] })),
    // A test account made with "1a", on another network (a phone on cellular), and its browser's signed-out visit.
    visit({ visitor_id: "test-browser", ip: "192.0.2.50", email: "owner-test-abc123@unspool.cc", user_id: uid(), started_at: h(3), signed_up: true }),
    visit({ visitor_id: "test-browser", ip: "192.0.2.50", started_at: h(2.5), events: [{ t: 0, name: "open" }, { t: 5, name: "upload_started", detail: "pdf" }] }),
    // The owner's real account and a test account on one home address: not "free-plan farming".
    visit({ visitor_id: "owner-laptop", ip: "203.0.113.8", email: "owner@example.test", user_id: OWNER, started_at: h(2) }),
    visit({ visitor_id: "owner-laptop-2", ip: "203.0.113.8", email: "owner-test-def456@unspool.cc", user_id: uid(), started_at: h(1.9) }),
    // Two strangers sharing one address with two accounts: that is flagged.
    visit({ visitor_id: "s1", ip: "198.51.100.1", email: "a@example.test", user_id: uid(), started_at: h(1.5) }),
    visit({ visitor_id: "s2", ip: "198.51.100.1", email: "b@example.test", user_id: uid(), started_at: h(1.4) }),
    // Ten people: 2 open /pricing, 1 presses checkout. Five headless renders open /pricing too.
    ...Array.from({ length: 10 }, (_, i) =>
      visit({ started_at: h(1 - i * 0.05), duration_ms: 90_000, checkout: i === 0, events: [{ t: 0, name: "open" }, { t: 5, name: "page", detail: "/" }, ...(i < 2 ? [{ t: 20_000, name: "page", detail: "/pricing" }] : [{ t: 20_000, name: "upload_started", detail: "pdf" }]), ...(i === 0 ? [{ t: 30_000, name: "checkout_clicked", detail: "trial" }] : [])] }),
    ),
    ...Array.from({ length: 5 }, (_, i) => visit({ started_at: h(0.3 - i * 0.02), user_agent: headless, duration_ms: 4_000, events: [{ t: 0, name: "open" }, { t: 5, name: "page", detail: "/" }, { t: 1500, name: "page", detail: "/pricing" }] })),
  ];
  const a = await visitAnalytics();
  const ext = a.visits.external.stats;
  check(ext.visits === 12 && ext.sawPricing === 2 && ext.pressedCheckout === 1 && ext.pressedPct === 50, "Not me: the 10 people and the 2 strangers, no bots, no test account (50% pressed, not 14%)", ext);
  check(a.visits.all.stats.visits === db.visits.length, "All still shows every visit, bots and yours included", a.visits.all.stats.visits);
  check(a.beforeSignup.visits === 10, "Before they signed up: the 10 people only (not your 5 signed-out tests, not the bots)", a.beforeSignup.visits);
  check(a.beforeSignup.stops.find((s) => s.key === "uploaded_left")?.count === 8, "Uploaded, then left: the 8 people who uploaded, not your tests", a.beforeSignup.stops.find((s) => s.key === "uploaded_left"));
  check(a.starts.last90.file === 8, "How people start: your test account's browser left out", a.starts.last90);
  const addr = (ip: string) => a.addresses.find((x) => x.ip === ip);
  check(addr("203.0.113.8")?.shared === false, "your account and a test account on one address are not flagged as farming", addr("203.0.113.8"));
  check(addr("198.51.100.1")?.shared === true, "two strangers' accounts on one address still are");
})();

// 4. Paywall hits: one per person per Eastern day; the tile counts people.
await at("2026-12-17T03:00:00Z", async () => {
  reset();
  // One person swiping locked reels at 6:58 pm and 7:02 pm Eastern on Dec 16 (23:58 and 00:02 UTC).
  db.visits = [visit({ visitor_id: "one-person", started_at: "2026-12-16T23:50:00.000Z", events: [{ t: 0, name: "open" }, { t: 8 * 60_000, name: "paywall_shown", detail: "cap:2" }, { t: 8 * 60_000 + 5_000, name: "paywall_closed" }, { t: 12 * 60_000, name: "paywall_shown", detail: "cap:3" }, { t: 12 * 60_000 + 5_000, name: "paywall_closed" }] })];
  const a = await visitAnalytics();
  check(a.paywall.last24h.asks === 1 && a.paywall.last24h.people === 1, "one evening across 7 pm Eastern is one ask by one person", a.paywall.last24h);
  check(a.paywall.recent.length === 1 && !("person" in a.paywall.recent[0]), "listed once, and the visitor id isn't sent", a.paywall.recent);
})();
await at("2026-12-17T15:00:00Z", async () => {
  reset();
  // 11 pm Eastern on Dec 16 and 9 am Eastern on Dec 17: the same UTC date, two Eastern days.
  db.visits = [
    visit({ visitor_id: "night-owl", started_at: "2026-12-17T04:00:00.000Z", events: [{ t: 0, name: "open" }, { t: 1000, name: "paywall_shown", detail: "cap:1" }] }),
    visit({ visitor_id: "night-owl", started_at: "2026-12-17T14:00:00.000Z", events: [{ t: 0, name: "open" }, { t: 1000, name: "paywall_shown", detail: "cap:1" }, { t: 5000, name: "checkout_clicked", detail: "trial" }] }),
  ];
  const a = await visitAnalytics();
  check(a.paywall.last24h.asks === 2 && a.paywall.last24h.people === 1 && a.paywall.last24h.tapped === 1, "two Eastern days are two asks, still one person, one of them tapped", a.paywall.last24h);
})();

// 5. Visitor totals: each browser once over the window, not once per hour or day.
await at("2026-12-17T23:30:00Z", async () => {
  reset();
  db.visits = [];
  for (const hr of [14, 18, 23]) db.visits.push(visit({ visitor_id: "same-person", started_at: new Date(Date.UTC(2026, 11, 17, hr, 0)).toISOString() }));
  for (let d = 1; d <= 6; d++) db.visits.push(visit({ visitor_id: "same-person", started_at: new Date(Date.UTC(2026, 11, 17 - d, 18, 0)).toISOString() }));
  db.visits.push(visit({ visitor_id: "someone-else", started_at: new Date(Date.UTC(2026, 10, 25, 18, 0)).toISOString() }));
  const a = await visitAnalytics();
  check(a.hourly.reduce((t, x) => t + x.visitors, 0) === 3, "the hourly bars still count the person once per hour (3)");
  check(a.uniques.h24 === 1 && a.uniques.d7 === 1, "24h and 7d totals: one person", a.uniques);
  check(a.uniques.d30 === 2 && a.uniques.d90 === 2, "30d and 90d: the two of them", a.uniques);
})();

// 6. The social baseline counts only the hours the visits cover.
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  socialLog = { posts: [], history_posts: [], runs: [] };
  const now = Date.now();
  // 240 TikTok visits over the last 10 days, no posts: 24 a day.
  const vs = Array.from({ length: 240 }, (_, i) => ({ started_at: new Date(now - (i + 0.5) * 3600e3).toISOString(), referrer: "https://www.tiktok.com/", landing: "/", user_agent: iPhone, signed_up: false, checkout: false }));
  const whole = await socialAttribution(vs);
  const covered = await socialAttribution(vs, { from: now - 10 * 864e5 });
  const rate = (s: typeof whole) => s.platforms.find((p) => p.platform === "tiktok")?.perQuietDay;
  check(rate(whole) === 8, "spread over 30 days the usual rate reads 8 a day (what a 10-day sample used to give)", rate(whole));
  check(rate(covered) === 24, "over the 10 days the visits cover it is 24 a day", rate(covered));
})();

// =====================================================================================================================
// GET /api/owner
const addUser = (email: string, created: string, profile: Partial<Row> = {}) => {
  const id = uid();
  users.push({ id, email, created_at: created, last_sign_in_at: created, app_metadata: { provider: "email" }, user_metadata: {}, email_confirmed_at: created });
  db.profiles.push({ id, email, plan: "free", tier: null, comp_tier: null, subscription_status: null, billing_interval: null, current_period_end: null, stripe_subscription_id: null, updated_at: created, ...profile });
  return id;
};
const ownerSetup = () => {
  reset();
  Object.assign(db, { profiles: [], documents: [], reels: [], visits: [], app_settings: [{ id: true, open_access: false, owner_ip_hashes: [] }] });
  users.push({ id: OWNER, email: "owner@example.test", created_at: "2026-10-15T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, email_confirmed_at: "2026-10-15T00:00:00Z" });
  db.profiles.push({ id: OWNER, email: "owner@example.test", plan: "free", updated_at: "2026-10-15T00:00:00Z" });
};
const panel = async () => json(await ownerGET(new Request("https://www.unspool.test/api/owner")));

// 7. Test accounts, Paying, and the Premium split.
await at("2026-12-17T20:00:00Z", async () => {
  ownerSetup();
  const today = new Date(Date.now() - 2 * 3600e3).toISOString();
  addUser("student1@example.test", today);
  addUser("student2@example.test", today);
  for (let i = 0; i < 3; i++) addUser(`owner-test-${String(i).repeat(10)}@unspool.cc`, today);
  addUser("payer@example.test", "2026-12-01T00:00:00Z", { plan: "sub", tier: "plus", subscription_status: "active", billing_interval: "week", updated_at: "2026-12-01T00:00:00Z" });
  addUser("trial1@example.test", today, { plan: "sub", tier: "plus", subscription_status: "trialing", billing_interval: "week", updated_at: today });
  addUser("trial2@example.test", today, { plan: "sub", tier: "plus", subscription_status: "trialing", billing_interval: "week", updated_at: today });
  // A renewal that failed: the sync wrote plan "free" for it.
  addUser("late@example.test", "2026-11-20T00:00:00Z", { plan: "free", tier: "free", subscription_status: "past_due", billing_interval: "week", updated_at: "2026-12-16T00:00:00Z" });
  // A test account on a trial: left out of the Premium card.
  addUser("owner-test-trial@unspool.cc", today, { plan: "sub", tier: "plus", subscription_status: "trialing", billing_interval: "week", updated_at: today });
  const d = await panel();
  type A = { email: string; owner: boolean; test?: boolean; subscription: string | null };
  const accounts = d.accounts as A[];
  const signups = accounts.filter((a) => !a.owner && !a.test);
  check(accounts.filter((a) => a.test).length === 4 && accounts.every((a) => Boolean(a.test) === a.email.startsWith("owner-test-")), "owner-test accounts are flagged test (listed, so they can be deleted)");
  check(signups.length === 6, "sign-ups the panel counts: the 6 real accounts, not the 4 test ones", signups.length);
  check(d.stats.paying === 1 && d.stats.paid === 1 && d.stats.trialing === 2 && d.stats.pastDue === 1, "Paying 1 (active only), trial 2, payment failing 1", d.stats);
  const late = (d.premium as { email: string; status: string }[]).find((p) => p.email === "late@example.test");
  check(late?.status === "past_due", "the failed renewal is on the Premium card (as payment failed)", d.premium);
  check(!(d.premium as { email: string }[]).some((p) => p.email.startsWith("owner-test-")), "a test account's trial is not on the Premium card");
  check(accounts.find((a) => a.email === "late@example.test")?.subscription?.endsWith("past_due") === true, "the accounts list shows the failing subscription");
})();

// 8. Premium: counted over everyone, the 25 listed newest first.
await at("2026-12-17T20:00:00Z", async () => {
  ownerSetup();
  for (let i = 0; i < 29; i++) addUser(`sub${i}@example.test`, "2026-11-20T00:00:00Z", { plan: "sub", tier: "plus", subscription_status: i < 10 ? "active" : "trialing", billing_interval: "week", updated_at: `2026-12-${String(1 + (i % 9)).padStart(2, "0")}T00:00:00Z` });
  addUser("newest-payer@example.test", new Date().toISOString(), { plan: "sub", tier: "plus", subscription_status: "active", billing_interval: "week", updated_at: new Date().toISOString() });
  const d = await panel();
  check(d.stats.paid === 11 && d.stats.trialing === 19, "Paid 11 · On the free trial 19 (not 10 · 15 from 25 rows)", { paid: d.stats.paid, trialing: d.stats.trialing });
  check(d.premium.length === 25 && d.premium[0].email === "newest-payer@example.test", "25 listed, the newest payment at the top", d.premium[0]?.email);
})();

// 9. Every account, past 500.
await at("2026-12-17T20:00:00Z", async () => {
  ownerSetup();
  const old = addUser("early-payer@example.test", "2026-10-16T00:00:00Z", { plan: "sub", tier: "pro", subscription_status: "active", billing_interval: "week", updated_at: "2026-12-16T00:00:00Z" });
  for (let i = 0; i < 599; i++) addUser(`user${i}@example.test`, new Date(Date.parse("2026-10-17T00:00:00Z") + i * 3600e3).toISOString());
  users.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  db.documents.push({ id: uid(), user_id: old, file_name: "notes.pdf", status: "ready", error_detail: null, reel_count: 5, created_at: new Date().toISOString() });
  const d = await panel();
  check(d.stats.accounts === 601, "Accounts: all 601 (it stopped at 500)", d.stats.accounts);
  check(d.premium[0]?.email === "early-payer@example.test", "the oldest account's payment shows its email, not (no email)", d.premium[0]?.email);
  check(d.documents[0]?.email === "early-payer@example.test", "its upload shows its email, not (deleted)", d.documents[0]?.email);
  check((d.accounts as { email: string }[]).some((a) => a.email === "early-payer@example.test"), "it can be found in the Accounts list");
})();

// 9b. Every profile, past the 1,000-row cap: one unordered read of profiles kept whichever 1,000 rows came back first,
// so the newest subscriber (the last row here) lost their plan in the Accounts list and dropped off the Premium card.
await at("2026-12-17T20:00:00Z", async () => {
  ownerSetup();
  for (let i = 0; i < 1099; i++) addUser(`member${i}@example.test`, new Date(Date.parse("2026-10-20T00:00:00Z") + i * 3600e3).toISOString());
  addUser("new-sub@example.test", "2026-12-17T19:00:00Z", { plan: "sub", tier: "plus", subscription_status: "active", billing_interval: "week", updated_at: "2026-12-17T19:30:00Z" });
  users.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const d = await panel();
  check(d.stats.accounts === 1101 && d.stats.paying === 1 && d.stats.paid === 1, "1,101 accounts, and the subscriber past the first 1,000 profiles is counted as paying", { accounts: d.stats.accounts, paying: d.stats.paying, paid: d.stats.paid });
  check(d.premium[0]?.email === "new-sub@example.test", "and listed on the Premium card", d.premium[0]?.email);
  check((d.accounts as { email: string; subscription: string | null }[]).find((a) => a.email === "new-sub@example.test")?.subscription === "plus, weekly, active", "and the Accounts list shows their plan");
  const o = await json(await ownerPOST(new Request("https://www.unspool.test/api/owner", { method: "POST", body: JSON.stringify({ action: "outcomes" }) })));
  check((o.groups as { key: string; count: number }[] | undefined)?.find((g) => g.key === "active")?.count === 1, "Trial outcomes counts them too", o.groups?.find((g: { key: string }) => g.key === "active"));
})();

// =====================================================================================================================
// 10. The speed card: turned-down uploads are not failures.
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  const vague = "That topic is too vague to make reels from. Try naming something more specific.";
  const mk = (o: Row) => ({ id: crypto.randomUUID(), user_id: null, file_type: "prompt", page_count: null, test_mode: false, error: null, error_detail: null, created_at: new Date(Date.now() - 3600e3).toISOString(), ...o });
  const ok = mk({ status: "ready", file_type: "pdf" });
  db.documents = [mk({ status: "failed", error: vague, error_detail: `Error: ${vague}` }), mk({ status: "failed", error: vague, error_detail: `Error: ${vague}` }), mk({ status: "failed", error: "Something went wrong", error_detail: "TypeError: x is undefined\n at plan" }), ok];
  db.profiles = [];
  db.pipeline_timings = [{ document_id: ok.id, stage: "playable", ms: 6200, note: "reel=1 lines=4/8", created_at: new Date().toISOString() }];
  const s = await json(await speedGET(new Request("https://www.unspool.test/api/owner/speed?range=1")));
  check(s.failed === 1 && s.turnedDown === 2, "1 real failure, 2 turned down (it read 3 failed)", { failed: s.failed, turnedDown: s.turnedDown });
  const topic = (s.kinds as { kind: string; failed: number; turnedDown: number }[]).find((k) => k.kind === "typed topic");
  check(topic?.failed === 1 && topic?.turnedDown === 2, "typed topic: 1 failed, 2 turned down", topic);
  check((s.recent as { state: string }[]).filter((u) => u.state === "turned down").length === 2, "the uploads list says turned down");
})();

// 11. Top-ups: today is the Eastern day, all counts past 100, refunds come off.
await at("2026-12-17T14:00:00Z", async () => {
  reset();
  db.profiles = [{ id: "u-buyer", email: "buyer@example.test", tier: "free" }, { id: "u-test", email: "owner-test-zz@unspool.cc", tier: "free" }];
  db.purchases = [];
  db.credit_events = [];
  const buy = (session: string, at: string, cents: number, user = "u-buyer") => {
    db.purchases.push({ user_id: user, amount: cents, currency: "usd", created_at: at, stripe_session_id: session, kind: "topup" });
    db.credit_events.push({ stripe_session_id: session, topup_delta: cents === 2999 ? 400 : 100, kind: "topup" });
  };
  // 9:30 pm Eastern last night (02:30 UTC today): yesterday, though within 24 hours.
  buy("cs_last_night", "2026-12-17T02:30:00.000Z", 499);
  // 8 am Eastern today.
  buy("cs_this_morning", "2026-12-17T13:00:00.000Z", 499);
  // 150 older ones, and a test account's (left out of the totals).
  for (let i = 0; i < 150; i++) buy(`cs_old_${String(i).padStart(3, "0")}`, new Date(Date.parse("2026-12-01T00:00:00Z") - i * 3600e3).toISOString(), 499);
  buy("cs_test", "2026-12-17T13:30:00.000Z", 499, "u-test");
  // An XL pack, refunded in full (its 400 credits taken back), and one disputed.
  buy("cs_refunded", "2026-12-16T15:00:00.000Z", 2999);
  db.credit_events.push({ stripe_session_id: "cs_refunded:refund", topup_delta: -400, kind: "topup" });
  buy("cs_disputed", "2026-12-15T15:00:00.000Z", 499);
  db.credit_events.push({ stripe_session_id: "cs_disputed:dispute", topup_delta: -100, kind: "topup" });
  const d = await json(await purchasesGET());
  check(d.totals.today.count === 1 && d.totals.today.cents === 499, "today (Eastern): this morning's only, not last night's", d.totals.today);
  check(d.totals.all.count === 154 && d.purchases.length === 100, "all counts all 154 real top-ups; 100 listed", { all: d.totals.all.count, listed: d.purchases.length });
  check(d.totals.all.cents === 152 * 499 && d.totals.all.refundedCents === 2999 + 499, "all: refunded and disputed money comes off", d.totals.all);
  check((d.purchases as { refundedCents: number; cents: number }[]).some((p) => p.cents === 2999 && p.refundedCents === 2999), "the refunded pack is marked refunded");
})();

// =====================================================================================================================
// 12. A/B results: a direct purchase counts once; exposures nobody could measure are left out; every row is read.
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  clearExperimentCache();
  const row = { key: "price_week", name: "price_week", variants: ["control", "test"], enabled: true, forced_variant: null, forced_until: null, started_at: "2026-12-14T00:00:00Z", note: null, updated_at: "2026-12-14T00:00:00Z" };
  Object.assign(db, { experiment_assignments: [], visits: [], profiles: [], trial_users: [], checkout_events: [], billing_events: [], purchases: [] });
  const buyer = uid();
  const vid = "buyer-browser";
  const arm = bucket("price_week", vid);
  db.experiment_assignments.push({ experiment: "price_week", visitor_id: vid, user_id: buyer, variant: arm, assigned_at: "2026-12-15T10:00:00.000Z" });
  db.visits.push(visit({ visitor_id: vid, user_id: buyer, email: "buyer@example.test", started_at: "2026-12-15T10:00:00.000Z", events: [{ t: 0, name: "open" }, { t: 1000, name: "paywall_shown", detail: "cap:1" }] }));
  db.profiles.push({ id: buyer, email: "buyer@example.test", experiments: { price_week: arm } });
  // Plus bought directly (no trial): the checkout's purchases row and the first invoice's paid event, same 399.
  db.purchases.push({ user_id: buyer, amount: 399, created_at: "2026-12-15T10:05:00.000Z", kind: "subscription" });
  db.billing_events.push({ user_id: buyer, event: "paid", amount: 399, at: "2026-12-15T10:05:01.000Z" });
  // And a top-up later: that one counts.
  db.purchases.push({ user_id: buyer, amount: 499, created_at: "2026-12-16T10:00:00.000Z", kind: "topup" });
  // 1,500 people with visits, about half in each arm: more rows than one 1,000-row page.
  for (let i = 0; i < 1500; i++) {
    const v = `person-${i}`;
    db.experiment_assignments.push({ experiment: "price_week", visitor_id: v, user_id: null, variant: bucket("price_week", v), assigned_at: new Date(Date.parse("2026-12-15T00:00:00Z") + i * 60_000).toISOString() });
    db.visits.push(visit({ visitor_id: v, started_at: new Date(Date.parse("2026-12-15T00:00:00Z") + i * 60_000).toISOString() }));
  }
  // 300 exposures from a script: no visit, no account.
  for (let i = 0; i < 300; i++) db.experiment_assignments.push({ experiment: "price_week", visitor_id: `ghost-${i}`, user_id: null, variant: bucket("price_week", `ghost-${i}`), assigned_at: "2026-12-16T00:00:00.000Z" });
  const [r] = await experimentResults([row]);
  const mine = r.arms.find((x) => x.variant === arm)!;
  check(mine.revenueCents === 399 + 499, "revenue: the direct purchase once plus the top-up (it read 399 twice)", mine.revenueCents);
  check(r.arms[0].exposed + r.arms[1].exposed === 1501, "exposed: the 1,501 measurable people (all read past 1,000 rows), not the 300 with no visit", r.arms.map((x) => x.exposed));
})();

// 13. /api/exp logs exposures only within its per-network rate; the arms are answered either way.
await at("2026-12-17T20:00:00Z", async () => {
  reset();
  clearExperimentCache();
  db.experiments = [{ key: "loading_5s", name: "loading_5s", variants: ["control", "test"], enabled: true, forced_variant: null, forced_until: null, started_at: "2026-12-14T00:00:00Z", note: null, updated_at: "2026-12-14T00:00:00Z" }];
  db.experiment_assignments = [];
  db.profiles = [];
  const post = () => expPOST(new Request("https://www.unspool.test/api/exp", { method: "POST", body: JSON.stringify({ keys: ["loading_5s"] }) }));
  // Not the owner here (the owner is never logged): a signed-out visitor.
  viewer = AS_VISITOR;
  (globalThis as unknown as { __jar: Map<string, string> }).__jar.set(VISITOR_COOKIE, "11111111-1111-4111-8111-111111111111");
  claimAnswer = false;
  const blocked = await json(await post());
  check(db.experiment_assignments.length === 0 && Array.isArray(blocked.fresh) && blocked.fresh.length === 0 && blocked.variants?.loading_5s, "over the rate: nothing logged, the arm still answered", { rows: db.experiment_assignments.length, blocked });
  claimAnswer = true;
  (globalThis as unknown as { __jar: Map<string, string> }).__jar.set(VISITOR_COOKIE, "22222222-2222-4222-8222-222222222222");
  const ok = await json(await post());
  check(ok.fresh.length === 1 && db.experiment_assignments.length === 1, "within the rate: the exposure is logged", { rows: db.experiment_assignments.length });
  viewer = AS_OWNER;
})();

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
