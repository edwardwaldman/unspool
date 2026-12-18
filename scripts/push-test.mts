// Web push, offline: the database is a PostgREST stand-in in this file and web-push is mocked, so nothing real is
// called or sent. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/push-test.mts
// Checks:
// - a push carries a path on the site, never an absolute link on NEXT_PUBLIC_SITE_URL (the bare domain in
//   production, outside the Home Screen app), and anything that isn't a same-site path becomes /studio;
// - the service worker (public/sw.js) opens a tapped notification on its own origin, also for notifications sent
//   before this change with a bare-domain link, and never on another site;
// - the daily push cron (api/cron/push) says "ready" only when the Studio would show the Ready button (queue.ts): not
//   when the free-reel count fails, not while another upload is being made; paid plans get paid wording;
// - the Daily refresh reminder is skipped when today's question (Eastern day) was already answered.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { mock } from "node:test";
import vm from "node:vm";

const NEXT_HEADERS = `export const cookies = async () => ({ get: () => undefined, getAll: () => [], set() {}, delete() {} }); export const headers = async () => new Headers();`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
// What production has: the bare domain, which Vercel redirects to www.
process.env.NEXT_PUBLIC_SITE_URL = "https://unspool.cc";
process.env.CRON_SECRET = "cron-test";
delete process.env.FREE_REELS_PER_DAY;

let failures = 0;
const check = (ok: boolean, what: string, got?: unknown) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
};

// ---- The database: the tables the push code touches ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = { push_subscriptions: [], profiles: [], documents: [], push_keys: [], visits: [] };
let rpc: { ok: true; used: number } | { ok: false } = { ok: true, used: 0 };

/** jsonb @> for the shape used here: every needle object is matched by some element with the same values. */
const containsJson = (hay: unknown, needle: unknown) =>
  Array.isArray(hay) && Array.isArray(needle) && needle.every((n: Row) => hay.some((h: Row) => h && Object.entries(n).every(([k, v]) => h[k] === v)));

function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "limit", "order", "columns", "on_conflict"].includes(col)) continue;
    const v = row[col];
    if (f.startsWith("eq.")) {
      if (String(v) !== f.slice(3)) return false;
    } else if (f.startsWith("in.(")) {
      const list = f.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, ""));
      if (!list.includes(String(v))) return false;
    } else if (f.startsWith("gt.")) {
      if (!(Date.parse(String(v)) > Date.parse(f.slice(3)))) return false;
    } else if (f.startsWith("gte.")) {
      if (!(Date.parse(String(v)) >= Date.parse(f.slice(4)))) return false;
    } else if (f.startsWith("cs.")) {
      if (!containsJson(v, JSON.parse(f.slice(3)))) return false;
    } else throw new Error(`unhandled filter ${col}=${f}`);
  }
  return true;
}
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host !== "supabase.test") throw new Error(`unexpected host ${url.host}`);
  if (url.pathname === "/rest/v1/rpc/free_reels_used") {
    return rpc.ok ? reply(rpc.used) : reply({ code: "57014", message: "canceling statement due to statement timeout", details: null, hint: null }, 500);
  }
  const table = url.pathname.replace("/rest/v1/", "");
  const rows = db[table];
  if (!rows) throw new Error(`unexpected table ${table}`);
  let hit = rows.filter((r) => matches(r, url.searchParams));
  const order = url.searchParams.get("order");
  if (order) {
    const [c, dir] = order.split(".");
    hit = [...hit].sort((a, b) => String(a[c]).localeCompare(String(b[c])) * (dir === "desc" ? -1 : 1));
  }
  const limit = url.searchParams.get("limit");
  if (limit) hit = hit.slice(0, Number(limit));
  if (method === "HEAD") return new Response(null, { status: 200, headers: { "Content-Range": `*/${hit.length}` } });
  if (method === "GET") return reply(hit);
  if (method === "PATCH") {
    const body = JSON.parse(String(init?.body));
    for (const r of hit) Object.assign(r, body);
    return reply(hit);
  }
  if (method === "DELETE") {
    db[table] = rows.filter((r) => !hit.includes(r));
    return reply(null, 204);
  }
  throw new Error(`unexpected ${method} ${url.pathname}`);
}) as typeof fetch;

// ---- web-push: record what would be sent ----
const pushes: { endpoint: string; title: string; body: string; url: string; tag?: string }[] = [];
mock.module(import.meta.resolve("web-push"), {
  defaultExport: {
    generateVAPIDKeys: () => ({ publicKey: "pub", privateKey: "priv" }),
    sendNotification: async (sub: { endpoint: string }, payload: string) => {
      const p = JSON.parse(payload);
      pushes.push({ endpoint: sub.endpoint, title: p.title, body: p.body, url: p.url, tag: p.tag });
      return { statusCode: 201 };
    },
  },
});

const { pushPath, sendPush } = await import("../src/lib/push.ts");
const { GET } = await import("../src/app/api/cron/push/route.ts");
const { queueState } = await import("../src/lib/queue.ts");

const USER = "00000000-0000-4000-8000-0000000000a1";
const sub = () => ({ id: "sub-1", user_id: USER, endpoint: "https://fcm.googleapis.com/fcm/send/test", p256dh: "x".repeat(87), auth: "y".repeat(22), created_at: "2026-12-01T00:00:00Z", last_sent_at: null });
function reset(profile: Row, docs: Row[], rpcState: typeof rpc, visits: Row[] = []) {
  db.push_subscriptions = [sub()];
  db.profiles = [profile];
  db.documents = docs.map((d) => ({ ...d }));
  db.push_keys = [{ id: true, public_key: "pub", private_key: "priv" }];
  db.visits = visits;
  rpc = rpcState;
  pushes.length = 0;
}

// ---- 1. The link in the push ----
console.log("\n== The link a push opens");
check(pushPath("/studio") === "/studio", "a path stays the same path");
check(pushPath("/s/3f0c0f0e-1111-4222-8333-444455556666") === "/s/3f0c0f0e-1111-4222-8333-444455556666", "a spool path stays the same path");
check(pushPath("https://unspool.cc/studio") === "/studio", "an absolute link is not passed on", pushPath("https://unspool.cc/studio"));
check(pushPath("//evil.example/x") === "/studio", "a protocol-relative link is refused", pushPath("//evil.example/x"));
const freeProfile = { id: USER, email: "user@example.test", plan: "free", stripe_customer_id: null, stripe_subscription_id: null, subscription_status: null, current_period_end: null, tier: null, comp_tier: null, view_as: null, owner_view: null };
reset(freeProfile, [], { ok: true, used: 0 });
await sendPush(USER, { title: "Your reels are ready 🎬", body: "Your first reel is ready to watch.", url: "/s/3f0c0f0e-1111-4222-8333-444455556666", tag: "ready" });
check(pushes[0]?.url === "/s/3f0c0f0e-1111-4222-8333-444455556666", "the sent payload carries the path, not https://unspool.cc/...", pushes[0]?.url);

// ---- 2. The service worker opening it ----
console.log("\n== The service worker (public/sw.js) on https://www.unspool.cc");
type Win = { url: string; focus: () => Promise<void>; navigate: (u: string) => Promise<void> };
async function tap(dataUrl: unknown, open: Win[] = []) {
  const listeners: Record<string, (e: unknown) => void> = {};
  const opened: string[] = [];
  const navigated: string[] = [];
  // As a browser does: openWindow() and navigate() resolve a relative URL against the worker's own URL.
  const resolved = (u: string) => new URL(u, "https://www.unspool.cc/sw.js").href;
  const self = {
    location: new URL("https://www.unspool.cc/sw.js"),
    addEventListener: (name: string, fn: (e: unknown) => void) => (listeners[name] = fn),
    skipWaiting: () => undefined,
    registration: { showNotification: async () => undefined },
    clients: {
      claim: async () => undefined,
      matchAll: async () => open.map((w) => ({ ...w, navigate: async (u: string) => void navigated.push(resolved(u)) })),
      openWindow: async (u: string) => void opened.push(resolved(u)),
    },
  };
  vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), { self, URL, console });
  let done: Promise<unknown> = Promise.resolve();
  listeners.notificationclick({ notification: { data: { url: dataUrl }, close: () => undefined }, waitUntil: (p: Promise<unknown>) => (done = p) });
  await done;
  return { opened, navigated };
}
let r = await tap("/studio");
check(r.opened[0] === "https://www.unspool.cc/studio", "a path opens on the worker's own origin", r.opened);
r = await tap("https://unspool.cc/s/demo?x=1#y");
check(r.opened[0] === "https://www.unspool.cc/s/demo?x=1#y", "an older bare-domain link opens on www, path, query and hash kept", r.opened);
r = await tap("https://evil.example/phish");
check(r.opened[0] === "https://www.unspool.cc/phish", "a link on another site never leaves this site", r.opened);
r = await tap("//evil.example/x");
check(r.opened[0]?.startsWith("https://www.unspool.cc/") === true, "a protocol-relative link stays on this site", r.opened);
r = await tap(undefined);
check(r.opened[0] === "https://www.unspool.cc/", "no link opens the home page", r.opened);
r = await tap("https://unspool.cc/studio", [{ url: "https://www.unspool.cc/library", focus: async () => undefined, navigate: async () => undefined }]);
check(r.navigated[0] === "https://www.unspool.cc/studio" && !r.opened.length, "an open Unspool window is reused and sent to the page on www", r);

// ---- 3. The daily cron ----
console.log("\n== The daily push cron");
const paidProfile = { ...freeProfile, plan: "sub", tier: "pro", subscription_status: "active", current_period_start: new Date(Date.now() - 864e5).toISOString(), current_period_end: new Date(Date.now() + 6 * 864e5).toISOString() };
const now = new Date().toISOString();
const queuedDoc = { id: "doc-B", user_id: USER, status: "queued", title: "Queued notes", file_name: "b.pdf", created_at: "2026-12-17T10:00:00Z", updated_at: "2026-12-17T10:00:00Z" };
const readyDoc = { id: "doc-R", user_id: USER, status: "ready", title: "Old notes", file_name: "r.pdf", created_at: "2026-12-10T10:00:00Z", updated_at: "2026-12-10T10:00:00Z" };
const makingDoc = { id: "doc-A", user_id: USER, status: "planning", title: "Being made", file_name: "a.pdf", created_at: now, updated_at: now };
const runCron = async () => (await GET(new Request("https://www.unspool.cc/api/cron/push", { headers: { authorization: "Bearer cron-test" } }))).json();
const studioReady = async (profile: Row) => (await queueState({ userId: USER, profile: profile as never })).ready;

reset(freeProfile, [queuedDoc, readyDoc], { ok: false });
let out = await runCron();
check(!pushes.some((p) => p.tag === "queue"), "free account, the free-reel count fails: no 'ready' push", pushes);
check(pushes.length === 1 && pushes[0].tag === "refresh", "  ... it gets the Daily refresh instead", pushes);
check((await studioReady(freeProfile)) === false, "  ... and the Studio agrees: no Ready button");

reset(freeProfile, [queuedDoc, readyDoc], { ok: true, used: 3 });
await runCron();
check(!pushes.some((p) => p.tag === "queue"), "free account at its daily cap: no 'ready' push", pushes);

reset(freeProfile, [queuedDoc, readyDoc, makingDoc], { ok: true, used: 1 });
await runCron();
check(!pushes.some((p) => p.tag === "queue"), "free account with another upload still being made: no 'ready' push", pushes);
check((await studioReady(freeProfile)) === false, "  ... and the Studio agrees: no Ready button");

reset(freeProfile, [queuedDoc, readyDoc], { ok: true, used: 1 });
out = await runCron();
check(pushes.length === 1 && pushes[0].tag === "queue" && pushes[0].title === "Your free reel is ready ⏰" && pushes[0].url === "/studio", "free account whose turn has come: the 'free reel is ready' push", pushes);
check(out.queuedSent === 1 && out.refreshSent === 0, "  ... counted as one queue push", out);
check((await studioReady(freeProfile)) === true, "  ... and the Studio shows the Ready button");

reset(paidProfile, [queuedDoc, readyDoc], { ok: true, used: 0 });
await runCron();
check(pushes.length === 1 && pushes[0].tag === "queue" && pushes[0].title === "Your upload is ready to make ⏰", "paid account with an upload queued from its free days: paid wording", pushes);

// The Daily refresh: skipped when today's question (Eastern day) was answered, sent otherwise. The times hold whenever
// the script runs: today's answer is a moment ago (a minute ago is yesterday just after midnight Eastern), and the
// earlier answer is 30 hours ago (an Eastern day can last 25 hours, so 24 hours ago can still be today).
const visit = (startedAt: number, events: Row[]) => ({ id: crypto.randomUUID(), user_id: USER, started_at: new Date(startedAt).toISOString(), last_seen_at: new Date(startedAt + 60e3).toISOString(), events });
reset(freeProfile, [readyDoc], { ok: true, used: 0 }, [visit(Date.now() - 5000, [{ t: 0, name: "page" }, { t: 4999, name: "refresh_answered", detail: "right" }])]);
await runCron();
check(pushes.length === 0, "today's question already answered: no Daily refresh push", pushes);

const easternDay = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const earlier = Date.now() - 30 * 3600e3;
reset(freeProfile, [readyDoc], { ok: true, used: 0 }, [visit(earlier, [{ t: 1000, name: "refresh_answered", detail: "wrong" }])]);
// Seen today, but the answer was given on an earlier day (Eastern): still today's question to answer.
db.visits[0].last_seen_at = new Date().toISOString();
await runCron();
check(easternDay(earlier + 1000) !== easternDay(Date.now()) && pushes.length === 1 && pushes[0].tag === "refresh", "an answer from an earlier day: today's Daily refresh push still goes", pushes);

reset(freeProfile, [readyDoc], { ok: true, used: 0 }, [visit(Date.now() - 60e3, [{ t: 0, name: "refresh_shown" }])]);
await runCron();
check(pushes.length === 1 && pushes[0].tag === "refresh", "question shown but not answered: the Daily refresh push goes", pushes);

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
