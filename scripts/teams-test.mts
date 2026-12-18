// Unspool for Teams, offline: the database is an in-memory stand-in that answers like PostgREST (including its
// 1,000-row cap per request and a gateway that refuses URLs over 16 KB), and the signed-in viewer is made up, so
// nothing real is called. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/teams-test.mts
// Checks:
// - invite links: a whole shift on one office network can preview and join; only wrong codes count as tries, and once
//   20 wrong codes came from a network no code can be looked up from it (so the answer can't tell right from wrong);
// - the manager's progress view: 1,200 progress rows (over the cap) and a 450-person team (a URL over 16 KB in one
//   request) are counted in full; a reel watched between two pages of the read counts nobody twice; a failed read is
//   an error, never a page of zeros;
// - "Add training" lists documents older than the 50 newest when those are already on the team;
// - "Keep watching" gets the first reel not watched yet;
// - removing someone reports when the invite code could not be changed;
// - deleting a team: owner only, confirmed, takes its members and training list, keeps progress rows;
// - member names keep ZWNJ/ZWJ inside words and emoji and are never cut inside a character;
// - an edit that writes a new quiz clears the old answers (only once the new quiz is saved);
// - a reel counts as watched only once it has played most of the way;
// - the player's re-fetch at 40 minutes swaps in fresh media links (signed for an hour).
// TEAMS_BEFORE=<dir> runs the same checks against copies of the old files in <dir> (see the PR), to show what failed.
import { register } from "node:module";
import { mock } from "node:test";

const NEXT_HEADERS = `
export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => {}, delete: () => {} });
export const headers = async () => new Headers({ "x-forwarded-for": globalThis.__ip ?? "203.0.113.7" });`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";

const BEFORE = process.env.TEAMS_BEFORE ? new URL(`${process.env.TEAMS_BEFORE.replace(/\/?$/, "/")}`, `file://${process.cwd()}/`).href : null;
const from = (now: string, old: string) => (BEFORE ? new URL(old, BEFORE).href : new URL(now, import.meta.url).href);

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const skip = (what: string) => console.log(`n/a  ${what} (not in the old code)`);
const g = globalThis as unknown as { __ip?: string };

// ---- The database ----
type Row = Record<string, unknown>;
const TABLES = ["teams", "team_members", "team_spools", "documents", "reels", "reel_progress", "profiles", "usage_events"] as const;
type Table = (typeof TABLES)[number];
const db = Object.fromEntries(TABLES.map((t) => [t, [] as Row[]])) as Record<Table, Row[]>;
const users = new Map<string, { id: string; email: string; user_metadata: Row }>();
const MAX_ROWS = 1000;
const MAX_URL = 16 * 1024;
const calls = { claim: 0, longUrls: 0 };
let failTeamsPatch = false;
const reset = () => {
  for (const t of TABLES) db[t] = [];
  users.clear();
  calls.claim = 0;
  calls.longUrls = 0;
  failTeamsPatch = false;
};

const unq = (s: string) => decodeURIComponent(s).replace(/^"|"$/g, "");
function test(row: Row, col: string, f: string): boolean {
  const v = row[col];
  if (f.startsWith("not.")) return !test(row, col, f.slice(4));
  if (f.startsWith("eq.")) return String(v) === unq(f.slice(3));
  if (f.startsWith("in.(")) return f.slice(4, -1).split(",").map(unq).includes(String(v));
  if (f === "is.null") return v === null || v === undefined;
  if (f.startsWith("gt.")) return String(v) > unq(f.slice(3));
  if (f.startsWith("gte.")) return String(v) >= unq(f.slice(3));
  if (f.startsWith("lt.")) return String(v) < unq(f.slice(3));
  throw new Error(`filter not handled: ${col}=${f}`);
}
const META = ["select", "order", "offset", "limit", "on_conflict", "columns"];
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (META.includes(col)) continue;
    if (col === "or") {
      const parts = f.slice(1, -1).split(",");
      if (!parts.some((p) => test(row, p.slice(0, p.indexOf(".")), p.slice(p.indexOf(".") + 1)))) return false;
    } else if (!test(row, col, f)) return false;
  }
  return true;
}
function project(row: Row, select: string | null) {
  if (!select || select === "*") return row;
  const out: Row = {};
  for (const part of select.split(",")) {
    const [alias, path] = part.includes(":") ? part.split(":") : [null, part];
    const keys = path.split("->");
    let v: unknown = row[keys[0]];
    for (const k of keys.slice(1)) v = v == null ? null : (v as Row)[k];
    out[alias ?? keys[keys.length - 1]] = v ?? null;
  }
  return out;
}
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  // The gateway refuses a request line this long (Supabase answers 520; 414 here so the client doesn't retry and wait).
  if (url.href.length > MAX_URL) {
    calls.longUrls++;
    return new Response("URI too long", { status: 414 });
  }
  const user = url.pathname.match(/^\/auth\/v1\/admin\/users\/(.+)$/);
  if (user) return users.has(user[1]) ? reply(users.get(user[1])) : reply({ msg: "User not found" }, 404);
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (url.pathname === "/rest/v1/rpc/claim_usage") {
    calls.claim++;
    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const used = db.usage_events.filter((e) => e.kind === body.p_kind && String(e.created_at) > since && (e.user_id === body.p_user_id || e.ip_hash === body.p_ip_hash)).length;
    if (used >= body.p_limit) return reply(false);
    db.usage_events.push({ id: crypto.randomUUID(), kind: body.p_kind, user_id: body.p_user_id, ip_hash: body.p_ip_hash, created_at: new Date().toISOString() });
    return reply(true);
  }
  const table = url.pathname.replace("/rest/v1/", "") as Table;
  if (!TABLES.includes(table)) return reply({ message: `no table ${table}` }, 404);
  const headers = new Headers(init?.headers);
  const prefer = headers.get("Prefer") ?? "";
  const rows = db[table];
  const hit = rows.filter((r) => matches(r, url.searchParams));
  if (method === "GET" || method === "HEAD") {
    const order = url.searchParams.get("order");
    if (order) {
      const keys = order.split(",").map((o) => o.split("."));
      hit.sort((a, b) => {
        for (const [col, dir] of keys) {
          const x = String(a[col] ?? ""), y = String(b[col] ?? "");
          if (x !== y) return (x < y ? -1 : 1) * (dir === "desc" ? -1 : 1);
        }
        return 0;
      });
    }
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Math.min(MAX_ROWS, Number(url.searchParams.get("limit") ?? MAX_ROWS));
    const page = hit.slice(offset, offset + limit).map((r) => project(r, url.searchParams.get("select")));
    const range = { "Content-Range": `${offset}-${offset + page.length - 1}/${prefer.includes("count=exact") ? hit.length : "*"}` };
    if (method === "HEAD") return new Response(null, { status: 200, headers: range });
    if ((headers.get("Accept") ?? "").includes("vnd.pgrst.object+json")) return page.length === 1 ? reply(page[0], 200, range) : reply({ code: "PGRST116", message: "not one row" }, 406);
    return reply(page, 200, range);
  }
  if (method === "PATCH") {
    if (table === "teams" && failTeamsPatch) return reply({ code: "08006", message: "connection failure" }, 500);
    for (const r of hit) Object.assign(r, body);
    return reply(null, 204);
  }
  if (method === "DELETE") {
    db[table] = rows.filter((r) => !hit.includes(r));
    if (table === "teams") for (const t of ["team_members", "team_spools"] as const) db[t] = db[t].filter((r) => !hit.some((h) => h.id === r.team_id));
    return reply(null, 204);
  }
  if (method === "POST") {
    const conflict = url.searchParams.get("on_conflict")?.split(",") ?? [];
    for (const r of (Array.isArray(body) ? body : [body]) as Row[]) {
      const dup = conflict.length ? rows.find((x) => conflict.every((c) => x[c] === r[c])) : null;
      if (dup) {
        if (!prefer.includes("ignore-duplicates")) Object.assign(dup, r);
      } else rows.push({ created_at: new Date().toISOString(), ...r });
    }
    return reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- The signed-in viewer ----
let viewerId: string | null = null;
const realViewer = await import("../src/lib/viewer.ts");
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, {
  namedExports: { ...realViewer, getViewer: async () => ({ userId: viewerId, email: null, profile: { teams_enabled: true }, ownerUnlimited: false, anonToken: null, subscribed: false, ownerView: null, isOwner: false, realUserId: viewerId, realEmail: null }) },
});

const join = await import(from("../src/app/api/teams/join/route.ts", "join-route.ts"));
const one = await import(from("../src/app/api/teams/[id]/route.ts", "id-route.ts"));
const membersRoute = await import(from("../src/app/api/teams/[id]/members/route.ts", "members-route.ts"));
const teamsLib = await import(from("../src/lib/teams.ts", "teams.ts"));
const spoolLib = await import(from("../src/components/spool/use-spool.ts", "use-spool.ts"));
const watched = BEFORE ? null : await import("../src/components/reel/use-watched.ts");

const uuid = () => crypto.randomUUID();
const post = (body: unknown) => new Request("https://www.unspool.test/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const del = (body: unknown) => new Request("https://www.unspool.test/api", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
async function as<T>(userId: string, fn: () => Promise<Response>): Promise<{ status: number; body: T }> {
  viewerId = userId;
  const res = await fn();
  return { status: res.status, body: (await res.json().catch(() => ({}))) as T };
}
/** A team switched on (its owner has Teams), with this many members besides the manager. */
function makeTeam(memberCount: number) {
  const owner = uuid();
  const team = { id: uuid(), name: "Front of house", owner_id: owner, join_code: "ABCDEFGHJK", created_at: new Date().toISOString() };
  db.teams.push(team);
  db.profiles.push({ id: owner, email: "manager@example.test", teams_enabled: true });
  users.set(owner, { id: owner, email: "manager@example.test", user_metadata: { display_name: "Manager" } });
  db.team_members.push({ team_id: team.id, user_id: owner, role: "manager", joined_at: "2026-12-01T00:00:00.000Z" });
  const members: string[] = [];
  for (let i = 0; i < memberCount; i++) {
    const id = uuid();
    members.push(id);
    db.team_members.push({ team_id: team.id, user_id: id, role: "member", joined_at: `2026-12-02T00:00:${String(i % 60).padStart(2, "0")}.${String(i).padStart(3, "0")}Z` });
    users.set(id, { id, email: `person${i}@example.test`, user_metadata: { display_name: `Person ${i}` } });
  }
  return { team, owner, members };
}
/** A training document of `reels` ready reels on the team. */
function addTraining(teamId: string, owner: string, reels: number) {
  const doc = { id: uuid(), user_id: owner, title: "Food safety", file_name: "food-safety.pdf", reel_count: reels, status: "ready", created_at: new Date().toISOString() };
  db.documents.push(doc);
  db.team_spools.push({ team_id: teamId, document_id: doc.id, added_at: new Date().toISOString() });
  const ids = Array.from({ length: reels }, (_, i) => {
    const id = uuid();
    db.reels.push({ id, document_id: doc.id, status: "ready", index: i + 1, script_json: { quiz: { question: `Q${i + 1}`, options: ["a", "b"], answer: 0, explain: "" } } });
    return id;
  });
  return { doc, reels: ids };
}
const watch = (userId: string, docId: string, reelId: string, answer: number | null = null) => db.reel_progress.push({ user_id: userId, reel_id: reelId, document_id: docId, quiz_answer: answer, quiz_correct: answer === null ? null : answer === 0, updated_at: new Date().toISOString() });
type Detail = { team: { memberCount: number }; members: { id: string; progress: Record<string, { watched: number }> }[]; mine: Record<string, { watched: number; next?: number | null }>; mySpools: { id: string }[]; error?: string };

// 1. A 25-person shift opens the invite link on one office network (one public IPv4)
{
  reset();
  const { team } = makeTeam(0);
  g.__ip = "198.51.100.20";
  let joined = 0;
  let firstRefused = 0;
  let refusedText = "";
  for (let i = 0; i < 25; i++) {
    const u = uuid();
    const preview = await as<{ name?: string; error?: string }>(u, () => join.POST(post({ code: team.join_code, preview: true })));
    const go = preview.status === 200 ? await as<{ id?: string; error?: string }>(u, () => join.POST(post({ code: team.join_code }))) : preview;
    if (go.status === 200 && go.body.id === team.id) joined++;
    else if (!firstRefused) {
      firstRefused = i + 1;
      refusedText = String((go.body as { error?: string }).error);
    }
  }
  check(joined === 25, `all 25 people on one network join with the invite link (joined: ${joined}${firstRefused ? `; person ${firstRefused} was refused: "${refusedText}"` : ""})`);
  check(db.usage_events.filter((e) => e.kind === "team_join").length === 0, `previews and joins of a right code use no tries (${db.usage_events.length} recorded)`);
}

// 2. Wrong codes do count, per network: after 20, nothing can be looked up from there, right or wrong
{
  reset();
  const { team } = makeTeam(0);
  g.__ip = "198.51.100.30";
  const statuses: number[] = [];
  for (let i = 0; i < 20; i++) statuses.push((await as(uuid(), () => join.POST(post({ code: "ZZZZZZZZZZ" })))).status);
  check(statuses.every((s) => s === 404), "20 wrong codes from one network each get 'No team has that code'");
  const wrong21 = await as<{ error?: string }>(uuid(), () => join.POST(post({ code: "YYYYYYYYYY" })));
  const right21 = await as<{ error?: string }>(uuid(), () => join.POST(post({ code: team.join_code, preview: true })));
  check(wrong21.status === 429 && right21.status === 429, `the 21st try from that network is refused whether the code is wrong or right (${wrong21.status}/${right21.status}), so the answer gives nothing away`);
  check(!/ask your manager for the invite link/i.test(String(right21.body.error)), `the refusal doesn't tell someone holding the invite link to ask for the invite link ("${right21.body.error}")`);
  g.__ip = "198.51.100.31";
  const elsewhere = await as<{ id?: string }>(uuid(), () => join.POST(post({ code: team.join_code })));
  check(elsewhere.status === 200, "another network can still join");
}

// 3. The manager's progress view: 40 people x 3 trainings x 10 reels = 1,200 rows, more than one request returns
{
  reset();
  const { team, owner, members } = makeTeam(40);
  const docs = [addTraining(team.id, owner, 10), addTraining(team.id, owner, 10), addTraining(team.id, owner, 10)];
  for (const m of members) for (const d of docs) for (const r of d.reels) watch(m, d.doc.id, r);
  const res = await as<Detail>(owner, () => one.GET(new Request("https://www.unspool.test/api"), ctx(team.id)));
  const totals = res.body.members.filter((m) => m.id !== owner).map((m) => docs.reduce((n, d) => n + (m.progress[d.doc.id]?.watched ?? 0), 0));
  const short = totals.filter((t) => t < 30).length;
  check(res.status === 200 && totals.length === 40 && short === 0, `1,200 progress rows: all 40 people who finished show 30 of 30 (shown short: ${short}${short ? `, ${totals.filter((t) => t === 0).length} at 0` : ""})`);
}

// 4. A 450-person team: one request with every member id in its URL is over 16 KB
{
  reset();
  const { team, owner, members } = makeTeam(450);
  const d = addTraining(team.id, owner, 2);
  for (const m of members) watch(m, d.doc.id, d.reels[0]);
  const res = await as<Detail>(owner, () => one.GET(new Request("https://www.unspool.test/api"), ctx(team.id)));
  const counted = (res.body.members ?? []).filter((m) => m.progress[d.doc.id]?.watched === 1).length;
  check(res.status === 200 && counted === 450, `450 people who each watched 1 reel all show it (shown: ${counted}; requests refused for length: ${calls.longUrls})`);
}

// 4b. Someone finishes a reel while the manager's view is being read page by page: nobody is counted twice
if (!BEFORE) {
  reset();
  const { team, owner, members } = makeTeam(40);
  const d = addTraining(team.id, owner, 30);
  // 40 people x 29 reels = 1,160 rows: two pages. The first person in the read's order then watches reel 30 between
  // them, so every row after theirs moves down one place.
  for (const m of members) for (const r of d.reels.slice(0, 29)) watch(m, d.doc.id, r);
  const first = [...members].sort()[0];
  const realFetch = globalThis.fetch;
  let pages = 0;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await realFetch(input, init);
    if (String(input).includes("/reel_progress") && (init?.method ?? "GET") === "GET" && ++pages === 1) watch(first, d.doc.id, d.reels[29]);
    return res;
  }) as typeof fetch;
  const res = await as<Detail>(owner, () => one.GET(new Request("https://www.unspool.test/api"), ctx(team.id)));
  globalThis.fetch = realFetch;
  const has = (id: string) => db.reel_progress.filter((p) => p.user_id === id).length;
  const over = (res.body.members ?? []).filter((m) => (m.progress[d.doc.id]?.watched ?? 0) > has(m.id));
  check(res.status === 200 && pages >= 2 && over.length === 0, `a reel watched between two pages of the read counts nobody twice (pages: ${pages}; counted for more reels than they watched: ${over.length})`);
} else skip("a reel watched mid-read counts nobody twice");

// 5. A failed read is an error, not everyone at 0
if (!BEFORE) {
  reset();
  const { team, owner, members } = makeTeam(3);
  const d = addTraining(team.id, owner, 2);
  for (const m of members) watch(m, d.doc.id, d.reels[0]);
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => (String(input).includes("/reel_progress") ? new Response("boom", { status: 400 }) : realFetch(input, init))) as typeof fetch;
  const res = await as<Detail>(owner, () => one.GET(new Request("https://www.unspool.test/api"), ctx(team.id)));
  globalThis.fetch = realFetch;
  check(res.status === 503, `a progress read that fails answers 503 instead of showing everyone at 0 (status ${res.status})`);
} else skip("a failed progress read is an error");

// 6. "Add training": 60 ready documents, the 50 newest already on the team
{
  reset();
  const { team, owner } = makeTeam(1);
  const docs = Array.from({ length: 60 }, (_, i) => ({ id: uuid(), user_id: owner, title: `Doc ${i}`, file_name: `doc-${i}.pdf`, reel_count: 1, status: "ready", created_at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString() }));
  db.documents.push(...docs);
  for (const d of docs.slice(10)) db.team_spools.push({ team_id: team.id, document_id: d.id, added_at: d.created_at });
  const res = await as<Detail>(owner, () => one.GET(new Request("https://www.unspool.test/api"), ctx(team.id)));
  const offered = new Set(res.body.mySpools.map((s) => s.id));
  check(offered.size === 10 && docs.slice(0, 10).every((d) => offered.has(d.id)), `the 10 older documents can be added (offered: ${offered.size})`);
}

// 7. "Keep watching": the first reel not watched yet
if (!BEFORE) {
  reset();
  const { team, owner, members } = makeTeam(1);
  const d = addTraining(team.id, owner, 10);
  for (const i of [0, 1, 2, 4]) watch(members[0], d.doc.id, d.reels[i]);
  const res = await as<Detail>(members[0], () => one.GET(new Request("https://www.unspool.test/api"), ctx(team.id)));
  check(res.body.mine[d.doc.id]?.watched === 4 && res.body.mine[d.doc.id]?.next === 4, `watched reels 1-3 and 5: Keep watching opens at reel 4 (next: ${res.body.mine[d.doc.id]?.next})`);
} else skip("Keep watching opens at the first reel not watched");

// 8. Removing someone when the invite code can't be changed
{
  reset();
  const { team, owner, members } = makeTeam(2);
  failTeamsPatch = true;
  const res = await as<{ ok?: boolean; newCode?: boolean; warning?: string }>(owner, () => membersRoute.DELETE(del({ userId: members[0] }), ctx(team.id)));
  check(res.status === 200 && res.body.newCode === false, `the code change failed: the answer says so (newCode: ${res.body.newCode})`);
  check(!db.team_members.some((m) => m.user_id === members[0]), "the person is still removed");
  failTeamsPatch = false;
  const ok = await as<{ newCode?: boolean }>(owner, () => membersRoute.DELETE(del({ userId: members[1] }), ctx(team.id)));
  check(ok.body.newCode === true && db.teams[0].join_code !== "ABCDEFGHJK", "when it works, the team gets a new code and the answer says so");
}

// 9. Deleting a team
if (!BEFORE && typeof one.DELETE === "function") {
  reset();
  const { team, owner, members } = makeTeam(2);
  const d = addTraining(team.id, owner, 2);
  watch(members[0], d.doc.id, d.reels[0]);
  const byMember = await as(members[0], () => one.DELETE(del({ confirm: "delete" }), ctx(team.id)));
  const unconfirmed = await as(owner, () => one.DELETE(del({}), ctx(team.id)));
  check(byMember.status === 403 && unconfirmed.status === 400 && db.teams.length === 1, `a member can't delete the team (${byMember.status}), nor the owner without confirming (${unconfirmed.status})`);
  const done = await as<{ ok?: boolean }>(owner, () => one.DELETE(del({ confirm: "delete" }), ctx(team.id)));
  check(done.status === 200 && !db.teams.length && !db.team_members.length && !db.team_spools.length, "the owner deletes it: the team, its members and its training list are gone");
  check(db.documents.length === 1 && db.reels.length === 2 && db.reel_progress.length === 1, "the documents, reels and progress rows stay (progress goes with the reels, the document or the account, as the DPA says)");
} else skip("deleting a team");

// 10. Member names
{
  const { cleanName } = teamsLib as { cleanName: (s: unknown) => string };
  const cps = (s: string) => [...s].map((c) => c.codePointAt(0)!.toString(16)).join(" ");
  check(cleanName("مریم حسین\u200cزاده") === "مریم حسین\u200cزاده", "a Persian name keeps its ZWNJ (حسین‌زاده, not حسینزاده)");
  check(cps(cleanName("\u0dc1\u0dca\u200d\u0dbb\u0dd3")) === "dc1 dca 200d dbb dd3", `Sinhala ශ්‍රී keeps its ZWJ (${cps(cleanName("\u0dc1\u0dca\u200d\u0dbb\u0dd3"))})`);
  check(cleanName("Anna \u{1F469}\u200d\u{1F4BB}") === "Anna \u{1F469}\u200d\u{1F4BB}", "'Anna 👩‍💻' keeps one emoji, not two");
  const long = cleanName("a".repeat(39) + "\u{1F469}\u200d\u{1F393}");
  check(long.isWellFormed(), `39 letters then 👩‍🎓 are never cut inside a character (ends ${cps(long.slice(-2))})`);
  check(cleanName("Ann\u202ea") === "Anna" && cleanName("A\u200dnna") === "Anna" && cleanName("\u200dBob\u200c") === "Bob", "direction overrides and joiners next to Latin letters or at the ends are still removed");
  check([...cleanName("x".repeat(100))].length === 40, "still at most 40 characters");
}

// 11. An edit that writes a new quiz
if (!BEFORE) {
  reset();
  const { clearQuizAnswersAfterEdit } = teamsLib as { clearQuizAnswersAfterEdit: (id: string, a: unknown, b: unknown) => Promise<void> };
  const { team, owner, members } = makeTeam(2);
  const d = addTraining(team.id, owner, 1);
  const oldQuiz = (db.reels[0].script_json as Row).quiz;
  watch(members[0], d.doc.id, d.reels[0], 0);
  watch(members[1], d.doc.id, d.reels[0], 1);
  await clearQuizAnswersAfterEdit(d.reels[0], oldQuiz, oldQuiz);
  check(db.reel_progress.every((p) => p.quiz_answer !== null), "an edit that kept the same quiz keeps the answers");
  const newQuiz = { question: "Q1, rewritten", options: ["a", "b", "c"], answer: 2, explain: "" };
  db.reels[0].status = "generating";
  await clearQuizAnswersAfterEdit(d.reels[0], oldQuiz, newQuiz);
  check(db.reel_progress.every((p) => p.quiz_answer !== null), "while the new quiz isn't saved (a stopped or failed edit), the answers stay");
  db.reels[0].status = "ready";
  (db.reels[0].script_json as Row).quiz = newQuiz;
  await clearQuizAnswersAfterEdit(d.reels[0], oldQuiz, newQuiz);
  check(db.reel_progress.length === 2 && db.reel_progress.every((p) => p.quiz_answer === null && p.quiz_correct === null), "once the new quiz is saved, the old answers are cleared (the watched rows stay)");
} else skip("an edit's new quiz clears the old answers");

// 12. Watched means played
if (watched) {
  const { watchedNow } = watched;
  check(!watchedNow({ played: false, progress: 1, ended: true }), "a reel that never played here (swiped past, or jumped to the end) isn't watched");
  check(!watchedNow({ played: true, progress: 0.5, ended: false }), "half a reel isn't watched");
  check(watchedNow({ played: true, progress: 0.8, ended: false }) && watchedNow({ played: true, progress: 0.3, ended: true }), "most of a reel, or to its end, is");
} else skip("watched means played");

// 13. The player's re-fetch at 40 minutes renews the media links
{
  const keepStable = (spoolLib as { keepStable?: (a: unknown, b: unknown) => { reels: { audio: Record<string, { url: string }> }[] } }).keepStable;
  const realNow = Date.now;
  let now = realNow();
  Date.now = () => now;
  const spool = (token: string) => ({ id: "doc", status: "ready", reels: [{ id: "r1", index: 1, status: "ready", locked: false, audio: { hook: { url: `https://cdn.test/audio/r1/hook.mp3?token=${token}` } } }] });
  const first = keepStable!(null, spool("t0"));
  now += 40 * 60e3;
  const second = keepStable!(first, spool("t40"));
  Date.now = realNow;
  check(second.reels[0].audio.hook.url.endsWith("token=t40"), `the 40-minute re-fetch hands the player the new links (kept: ${second.reels[0].audio.hook.url.split("=")[1]}; the old ones run out at 60 minutes)`);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall teams checks passed");
process.exit(failures ? 1 : 0);
