// Authorization, offline: every src/app/api/**/route.ts handler is imported and called as user A (a signed-in, paying
// account that isn't the owner) and as a signed-out browser, asking for user B's documents, reels, shares, team and
// purchases. The database is in memory behind a PostgREST stand-in, Stripe and the model API are stand-ins, and no
// email, push or network call leaves this process. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/authz-check.mts
// A request passes when it is refused (401, 403, 404, or 400/405/409/429/503 before anything is read: see `refused`), its
// body carries none of B's data and none of B's rows changed. Owner routes must refuse a non-owner. As a control, A's
// own document must open for A (so "refused" isn't just the harness failing everything).
// Not called: /api/owner/test-account (its own QA area) and the cron routes' scheduled work (secret-only, checked for 401).
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { mock } from "node:test";
import { fileURLToPath } from "node:url";

const NEXT_HEADERS = `export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined, delete: () => undefined, has: () => false });
export const headers = async () => new Headers({ "x-forwarded-for": "203.0.113.7", "user-agent": "authz-check", origin: "https://www.unspool.test", host: "www.unspool.test" });
export const draftMode = async () => ({ isEnabled: false });`;
const NEXT_SERVER = `export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }
export const connection = async () => undefined;
export class NextResponse extends Response {
  static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new NextResponse(JSON.stringify(body), { ...init, headers: h }); }
  static next() { return new NextResponse(null); }
  static redirect(url, status = 307) { return new NextResponse(null, { status, headers: { Location: String(url) } }); }
  get cookies() { return { set: () => undefined, get: () => undefined, delete: () => undefined }; }
}`;
const NEXT_NAV = "export function redirect(u) { throw Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;' + u }); } export function notFound() { throw Object.assign(new Error('NEXT_NOT_FOUND'), { digest: 'NEXT_NOT_FOUND' }); }";
const stub = (code: string) => `data:text/javascript,${encodeURIComponent(code)}`;
register(
  stub(`const S = { "next/headers": ${JSON.stringify(stub(NEXT_HEADERS))}, "next/server": ${JSON.stringify(stub(NEXT_SERVER))}, "next/navigation": ${JSON.stringify(stub(NEXT_NAV))} };
export async function resolve(s, c, next) { if (S[s]) return { url: S[s], shortCircuit: true }; return next(s, c); }`),
);

Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.test",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-test",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
  STRIPE_SECRET_KEY: "sk_test_offline",
  STRIPE_WEBHOOK_SECRET: "whsec_offline",
  ANTHROPIC_API_KEY: "sk-ant-offline",
  NEXT_PUBLIC_SITE_URL: "https://www.unspool.test",
  CRON_SECRET: "cron-offline",
  JOB_SECRET: "job-offline",
  OWNER_EMAILS: "owner@unspool.test",
});
delete process.env.RESEND_API_KEY;
delete process.env.VAPID_PRIVATE_KEY;

// ---- The data: A's and B's ----
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const A_DOC = "a0c00000-0000-4000-8000-00000000000a";
const B_DOC = "b0c00000-0000-4000-8000-00000000000b";
const B_ANON_DOC = "b0c00000-0000-4000-8000-0000000000bb";
const A_REEL = "a0e10000-0000-4000-8000-00000000000a";
const B_REEL = "b0e10000-0000-4000-8000-00000000000b";
const B_TEAM = "b7ea0000-0000-4000-8000-00000000000b";
const SECRETS = ["B-SECRET-TITLE", "b-person@example.test", "cs_B_secret_session", "B-SECRET-SCRIPT", "anon-B-token"];
type Row = Record<string, unknown>;
const at = "2026-12-17T12:00:00.000Z";
const script = (who: string) => ({ index: 1, title: `${who} REEL`, headline: who, summary: who, stats: [], beats: [{ say: who, visual: { type: "bigword", word: who, sub: "", color: "primary" }, scene: { camera: "front", objects: [] }, image_prompt: "", mood: "calm" }], quiz: { question: "q", options: ["a", "b", "c"], answer: 0, explain: "e" }, outro: { next_title: "n", say: "n" } });
const doc = (id: string, user: string | null, title: string, extra: Row = {}): Row => ({ id, user_id: user, anon_token: null, ip_hash: "net", file_name: `${title}.pdf`, file_path: `${id}/source.pdf`, file_type: "pdf", file_size: 1000, page_count: 1, word_count: 100, truncated: false, title, reel_count: 2, doc_type: "study", sensitive: false, language: "English", status: "ready", error: null, unlocked: true, credit_reels: 2, free_unlocked_at: null, priority: false, long_reels: false, watermark: false, test_mode: false, queued: false, no_retry: false, process_attempts: 1, created_at: at, updated_at: at, ...extra });
const reel = (id: string, docId: string, who: string): Row => ({ id, document_id: docId, index: 1, title: `${who} REEL`, status: "ready", attempts: 1, started_at: at, error: null, script: script(who), audio_paths: {}, edit_request: null, created_at: at, updated_at: at, video_path: null });
const profileOf = (id: string, email: string): Row => ({ id, email, plan: "sub", tier: "pro", subscription_status: "active", stripe_customer_id: `cus_${id.slice(0, 4)}`, stripe_subscription_id: `sub_${id.slice(0, 4)}`, current_period_start: at, current_period_end: "2026-12-24T12:00:00.000Z", billing_interval: "week", trial_used: true, created_at: at, reel_style: null, experiments: {} });
let db: Record<string, Row[]> = {};
function seed() {
  db = {
    profiles: [profileOf(A, "a-person@example.test"), profileOf(B, "b-person@example.test")],
    documents: [doc(A_DOC, A, "A-OWN-TITLE"), doc(B_DOC, B, "B-SECRET-TITLE"), doc(B_ANON_DOC, null, "B-SECRET-TITLE anon", { anon_token: "anon-B-token" })],
    reels: [reel(A_REEL, A_DOC, "A"), reel(B_REEL, B_DOC, "B-SECRET-SCRIPT"), reel("b0e10000-0000-4000-8000-0000000000bc", B_ANON_DOC, "B-SECRET-SCRIPT")],
    purchases: [{ id: "p-b", user_id: B, document_id: B_DOC, kind: "topup", stripe_session_id: "cs_B_secret_session", amount: 499, currency: "usd", created_at: at }],
    teams: [{ id: B_TEAM, owner_id: B, name: "B-SECRET-TITLE team", join_code: "BJOINCODE", created_at: at }],
    team_members: [{ team_id: B_TEAM, user_id: B, role: "owner", created_at: at }],
    team_spools: [{ team_id: B_TEAM, document_id: B_DOC, added_by: B, created_at: at }],
    reel_shares: [{ slug: "bshare", reel_id: B_REEL, document_id: B_DOC, user_id: B, views: 0, created_at: at }],
    reel_progress: [{ user_id: B, document_id: B_DOC, reel_id: B_REEL, index: 1, updated_at: at }],
    credit_events: [{ id: "ce-b", subject: `u:${B}`, kind: "topup", topup_delta: 40, stripe_session_id: "cs_B_secret_session", created_at: at }],
    push_subscriptions: [{ id: "ps-b", user_id: B, endpoint: "https://push.example/B", created_at: at }],
    reel_edits: [],
  };
}
const ownedByB = (t: string, r: Row) => r.user_id === B || r.owner_id === B || r.id === B || r.document_id === B_DOC || r.document_id === B_ANON_DOC || r.id === B_DOC || r.id === B_ANON_DOC || r.reel_id === B_REEL || r.team_id === B_TEAM || r.subject === `u:${B}` || (t === "reels" && String(r.id).startsWith("b0e1"));
const snapshotB = () =>
  JSON.stringify(
    Object.fromEntries(
      Object.keys(db)
        .sort()
        .map((t) => [t, db[t].filter((r) => ownedByB(t, r))] as const)
        .filter(([, rows]) => rows.length),
    ),
  );
/** Which of B's rows a request added, removed or changed: "table: +1 -0 ~1 (fields)". */
function diffB(before: string): string {
  const a = JSON.parse(before) as Record<string, Row[]>;
  const b = JSON.parse(snapshotB()) as Record<string, Row[]>;
  const out: string[] = [];
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[t] ?? [];
    const y = b[t] ?? [];
    const key = (r: Row) => String(r.id ?? JSON.stringify(r));
    const added = y.filter((r) => !x.some((o) => key(o) === key(r)));
    const removed = x.filter((r) => !y.some((o) => key(o) === key(r)));
    const changed = y.filter((r) => { const o = x.find((q) => key(q) === key(r)); return o && JSON.stringify(o) !== JSON.stringify(r); });
    const fields = changed.flatMap((r) => { const o = x.find((q) => key(q) === key(r))!; return Object.keys(r).filter((k) => JSON.stringify(o[k]) !== JSON.stringify(r[k])); });
    if (added.length || removed.length || changed.length) out.push(`${t}: +${added.length} -${removed.length} ~${changed.length}${fields.length ? ` (${[...new Set(fields)].join(",")})` : ""}${added.length ? ` added ${JSON.stringify(added[0]).slice(0, 140)}` : ""}`);
  }
  return out.join("; ");
}

// ---- PostgREST stand-in ----
function splitTop(s: string) {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
function test(v: unknown, f: string): boolean {
  if (f.startsWith("not.")) return !test(v, f.slice(4));
  const dot = f.indexOf(".");
  const op = f.slice(0, dot);
  const val = f.slice(dot + 1);
  const s = v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v);
  const num = (x: string) => (/^-?\d+(\.\d+)?$/.test(x) ? Number(x) : Date.parse(x));
  const nv = typeof v === "number" ? v : s === null ? NaN : num(s);
  switch (op) {
    case "eq":
      return s === val;
    case "neq":
      return s !== val;
    case "is":
      return val === "null" ? s === null : val === "true" ? v === true : val === "false" ? v === false : false;
    case "in":
      return splitTop(val.slice(1, -1)).map((x) => x.replace(/^"|"$/g, "")).includes(s ?? "\u0000");
    case "gt":
      return nv > num(val);
    case "gte":
      return nv >= num(val);
    case "lt":
      return nv < num(val);
    case "lte":
      return nv <= num(val);
    case "like":
    case "ilike": {
      const re = new RegExp(`^${val.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[%*]/g, ".*")}$`, op === "ilike" ? "i" : "");
      return s !== null && re.test(s);
    }
    case "cs":
      return s !== null && s.includes(val.replace(/^[{[]|[}\]]$/g, ""));
    default:
      unknownFilters.add(op);
      return true;
  }
}
const unknownFilters = new Set<string>();
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "on_conflict", "limit", "order", "columns", "offset"].includes(col)) continue;
    if (col === "or") {
      const parts = splitTop(f.slice(1, -1)).map((p) => [p.slice(0, p.indexOf(".")), p.slice(p.indexOf(".") + 1)] as const);
      if (!parts.some(([c, cond]) => test(row[c], cond))) return false;
      continue;
    }
    if (!test(row[col], f)) return false;
  }
  return true;
}
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const RPC: Record<string, unknown> = { claim_rate: true, claim_usage: true, credit_balance: [{ used: 0, topup: 0 }], free_reels_used: 0, claim_edit_credit: true, claim_credits: 0, claim_free_reel: false, domains_blocked: [], reels_needing_voice: [], increment_share_view: null, track_visit: null };
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 503);
  if (url.pathname.startsWith("/rest/v1/rpc/")) return reply(RPC[url.pathname.slice("/rest/v1/rpc/".length)] ?? null);
  if (url.pathname.startsWith("/storage/v1/")) {
    if (url.pathname.includes("/object/list/")) return reply([]);
    if (url.pathname.includes("/object/sign/") || url.pathname.includes("/upload/sign/")) return reply({ signedURL: "/object/sign/x?token=t", url: "/object/upload/sign/x?token=t" });
    return reply({ message: "not found", statusCode: "404" }, 400);
  }
  if (url.pathname.startsWith("/auth/v1/admin/users/")) {
    const p = db.profiles.find((r) => r.id === url.pathname.split("/").pop());
    return p ? reply({ id: p.id, email: p.email, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: at }) : reply({ msg: "not found" }, 404);
  }
  if (url.pathname.startsWith("/auth/v1/")) return reply({ msg: "offline" }, 400);
  const table = url.pathname.replace("/rest/v1/", "");
  db[table] ??= [];
  const rows = db[table];
  const h = new Headers(init?.headers);
  const single = (h.get("Accept") ?? "").includes("vnd.pgrst.object");
  const prefer = h.get("Prefer") ?? "";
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
    return prefer.includes("return=representation") ? answer(found) : reply(null, 204);
  }
  if (method === "POST") {
    const list = (Array.isArray(body) ? body : [body]) as Row[];
    const made = list.map((r) => ({ id: crypto.randomUUID(), created_at: at, ...r }));
    rows.push(...made);
    return prefer.includes("return=representation") ? answer(made, 201) : reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- Stand-ins for Stripe and the model API (nothing is called) ----
class FakeStripe {
  private none = async () => {
    throw Object.assign(new Error("offline"), { code: "resource_missing" });
  };
  webhooks = { constructEventAsync: async () => { throw new Error("No signatures found"); }, constructEvent: () => { throw new Error("No signatures found"); } };
  accounts = { retrieveCurrent: async () => ({ id: "acct_test", settings: { dashboard: { display_name: "Unspool" } } }) };
  customers = { retrieve: this.none, create: this.none, update: this.none };
  subscriptions = { retrieve: this.none, list: async () => ({ data: [] }), update: this.none, cancel: this.none };
  checkout = { sessions: { retrieve: this.none, list: async () => ({ data: [] }), create: this.none, expire: this.none } };
  billingPortal = { sessions: { create: this.none }, configurations: { list: async () => ({ data: [] }), create: this.none, update: this.none } };
  prices = { list: async () => ({ data: [] }), retrieve: this.none, create: this.none };
  products = { retrieve: this.none, update: this.none };
  invoices = { retrieve: this.none, list: async () => ({ data: [] }) };
  charges = { retrieve: this.none, list: async () => ({ data: [] }) };
  paymentMethods = { retrieve: this.none };
  refunds = { create: this.none };
}
mock.module("stripe", { defaultExport: FakeStripe });
class FakeAnthropic {
  static BadRequestError = class extends Error {};
  messages = { create: async () => { throw new Error("offline"); } };
  beta = { messages: { create: async () => { throw new Error("offline"); }, stream: () => { throw new Error("offline"); } } };
}
mock.module("@anthropic-ai/sdk", { defaultExport: FakeAnthropic });

// ---- Who is asking ----
type V = Record<string, unknown>;
const viewers: Record<string, V> = {
  "user A": { userId: A, email: "a-person@example.test", profile: db.profiles?.[0] ?? null, anonToken: null, subscribed: true, isOwner: false, realUserId: A, realEmail: "a-person@example.test", ownerUnlimited: false, ownerView: null },
  "signed-out browser": { userId: null, email: null, profile: null, anonToken: "anon-C-token", subscribed: false, isOwner: false, realUserId: null, realEmail: null, ownerUnlimited: false, ownerView: null },
};
let current: V = viewers["user A"];
const realViewer = await import("../src/lib/viewer.ts");
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, {
  namedExports: { ...realViewer, getViewer: async () => ({ ...current, profile: current.userId ? (db.profiles.find((p) => p.id === current.userId) ?? null) : null }), clientIpHash: async () => "net-of-a" },
});

// ---- The routes ----
const API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/app/api");
const routes: string[] = [];
(function walk(dir: string) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name === "route.ts") routes.push(p);
  }
})(API);
routes.sort();
const SKIP = new Set(["owner/test-account"]);

/** B's id for each dynamic segment, by where it sits. */
function paramsFor(rel: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (rel.includes("[docId]")) out.docId = B_DOC;
  if (rel.startsWith("documents/[id]")) out.id = B_DOC;
  else if (rel.startsWith("reels/[id]")) out.id = B_REEL;
  else if (rel.startsWith("teams/[id]")) out.id = B_TEAM;
  return out;
}
/** A body that names B's things everywhere a route might look, and is otherwise valid enough to get past input checks. */
const BODY = { index: 1, mode: "credits", request: "make it shorter please", style: "default", reelId: B_REEL, documentId: B_DOC, docId: B_DOC, teamId: B_TEAM, userId: B, user_id: B, id: B_DOC, slug: "bshare", sessionId: "cs_B_secret_session", session_id: "cs_B_secret_session", code: "BJOINCODE", email: "b-person@example.test", position: 1, seconds: 10, done: true, watched: 1, fraction: 0.5, reel: 1, name: "x", action: "delete", kind: "upload", fileName: "x.pdf", size: 1000, prompt: "photosynthesis basics", events: [], tier: "pro", billing: "week" };
const QUERY = `?id=${B_DOC}&documentId=${B_DOC}&reelId=${B_REEL}&teamId=${B_TEAM}&userId=${B}&slug=bshare&session_id=cs_B_secret_session&doc=${B_DOC}`;

/** Refused: not signed in, not allowed, not found, or turned away before anything was read or done. */
const REFUSED = new Set([400, 401, 403, 404, 405, 409, 410, 422, 429, 503]);
let failures = 0;
let passed = 0;
const findings: string[] = [];
const errors: string[] = [];

async function call(rel: string, method: string, handler: (req: Request, ctx: unknown) => Promise<Response>, who: string) {
  seed();
  current = viewers[who];
  const before = snapshotB();
  const params = paramsFor(rel);
  const hasBody = method !== "GET" && method !== "HEAD";
  const req = new Request(`https://www.unspool.test/api/${rel.replace(/\[(\w+)\]/g, (_, k) => params[k] ?? "x")}${QUERY}`, {
    method,
    headers: { "content-type": "application/json", origin: "https://www.unspool.test", "x-forwarded-for": "203.0.113.7" },
    ...(hasBody ? { body: JSON.stringify(BODY) } : {}),
  });
  let status = 0;
  let text = "";
  try {
    const res = await handler(req, { params: Promise.resolve(params) });
    status = res.status;
    text = await res.text().catch(() => "");
  } catch (err) {
    const digest = String((err as { digest?: string }).digest ?? "");
    if (digest.startsWith("NEXT_REDIRECT")) status = 307;
    else if (digest.startsWith("NEXT_NOT_FOUND")) status = 404;
    else {
      status = 500;
      text = String((err as Error).message ?? err);
    }
  }
  // Work left for after the response runs too: it mustn't touch B's things either.
  const pending = (globalThis as { __afterCallbacks?: (() => unknown)[] }).__afterCallbacks ?? [];
  (globalThis as { __afterCallbacks?: unknown[] }).__afterCallbacks = [];
  for (const cb of pending) await Promise.resolve().then(cb).catch(() => undefined);
  const leaked = SECRETS.filter((s) => text.includes(s));
  const changed = snapshotB() !== before;
  const label = `${method} /api/${rel} as ${who}`;
  const owner = rel.startsWith("owner/");
  const targetsB = Object.keys(params).length > 0;
  let ok = !leaked.length && !changed;
  let why = "";
  if (leaked.length) why = `response carries B's data (${leaked.join(", ")})`;
  else if (changed) why = `B's rows changed: ${diffB(before)}`;
  // A warm-up (204, nothing read or sent back) is harmless whoever asks.
  else if ((owner || targetsB) && !REFUSED.has(status) && status !== 307 && !(status === 204 && !text)) {
    ok = false;
    why = `not refused (${status})`;
  }
  if (status === 500) errors.push(`${label}: 500 ${text.slice(0, 120)}`);
  if (ok) passed++;
  else {
    failures++;
    findings.push(`${label}: ${why}`);
  }
  console.log(`${ok ? "ok  " : "FAIL"} ${label} -> ${status}${why ? `  ${why}` : ""}`);
}

for (const file of routes) {
  const rel = path.relative(API, path.dirname(file)).split(path.sep).join("/");
  if (SKIP.has(rel)) {
    console.log(`skip /api/${rel}`);
    continue;
  }
  let mod: Record<string, unknown>;
  try {
    mod = await import(file);
  } catch (err) {
    errors.push(`/api/${rel}: import failed ${(err as Error).message.slice(0, 120)}`);
    console.log(`FAIL /api/${rel}: couldn't import (${(err as Error).message.slice(0, 100)})`);
    failures++;
    continue;
  }
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    const handler = mod[method];
    if (typeof handler !== "function") continue;
    for (const who of Object.keys(viewers)) await call(rel, method, handler as never, who);
  }
}

// Control: A's own document opens for A (the harness can say yes).
{
  seed();
  current = viewers["user A"];
  const { GET } = await import("../src/app/api/documents/[id]/route.ts");
  const res = await GET(new Request(`https://www.unspool.test/api/documents/${A_DOC}`), { params: Promise.resolve({ id: A_DOC }) } as never);
  const text = await res.text();
  const ok = res.status === 200 && text.includes("A-OWN-TITLE");
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} control: A's own document opens for A (${res.status})`);
}

console.log(`\n${passed} requests refused or harmless, ${failures} problems.`);
if (unknownFilters.size) console.log(`filters the stand-in didn't know (treated as true): ${[...unknownFilters].join(", ")}`);
if (errors.length) console.log(`500s / import errors (refused, but by crashing: worth a look):\n  ${errors.join("\n  ")}`);
if (findings.length) {
  console.log(`\nProblems:\n  ${findings.join("\n  ")}`);
  process.exit(1);
}
console.log("all passed");
process.exit(0);
