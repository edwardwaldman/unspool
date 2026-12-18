// Nightly orphan sweep (sweepOrphanFiles in src/app/api/cron/cleanup/route.ts), offline: the real cron route runs with
// the real supabase-js client against an in-memory stand-in for the documents table and the audio, videos and
// documents buckets, so nothing real is read or removed. The other steps of the run (anonymous uploads, temp-mail list,
// Stripe, voice repair) are stand-ins. Like an API gateway with a limit on the request line, the stand-in answers any
// request whose URL is over 8,000 characters with 431 (a lookup of about 200 document ids). Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/cron-sweep-test.mts
// Each made-up document has two voice clips, a video and an uploaded original. Checks:
// - 1,500 live documents: nothing is removed; each lookup asks for at most 100 ids and none is refused; the folders
//   past the first 1,000 of each bucket are looked up too.
// - 1,200 documents, 6 of them deleted (2 past the first 1,000 folders): exactly those 6 documents' files are removed,
//   except a voice clip written 10 minutes ago; videos/downloads/ and non-document names are left alone.
// - one lookup answers 500 (statement timeout): nothing is removed from that bucket; the other buckets are swept.
// - one lookup comes back with no error and no rows (an empty 404, which supabase-js reports as a success with no data):
//   nothing is removed from that bucket either.
// - a failed storage listing (a bucket's second page, one folder's contents) means "skip", never "empty, so orphan".
// - slow storage (each call takes a second of the run's clock): the sweep stops at its budget, so voice repair, which
//   runs after it and needs at least 70 s, still runs.
import { randomUUID } from "node:crypto";
import { register } from "node:module";
import { mock } from "node:test";

// next/server: after() runs nothing here; NextResponse.json is a plain JSON Response (what lib/http.ts uses).
// next/headers: request-only, never called by the cron run (stubbed in case a module it loads imports it).
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } }`;
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.CRON_SECRET = "cron-test-secret";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// The run's clock: a stand-in storage call can "take" time without the test waiting for it.
const realNow = Date.now.bind(Date);
let skew = 0;
Date.now = () => realNow() + skew;

// ---------------------------------------------------------------------------------------------------------------------
// Stand-ins for the database and file storage
// ---------------------------------------------------------------------------------------------------------------------
type Bucket = "audio" | "videos" | "documents";
const BUCKETS: Bucket[] = ["audio", "videos", "documents"];
/** bucket -> object path -> created_at */
let objects: Record<Bucket, Map<string, string>>;
let liveDocs: Set<string>;
let lookups: string[][];
let lookupStatuses: number[];
let removed: string[];
let unexpected: string[];
/** A documents lookup that asks for this id answers 500. */
let failLookupWith: string | null;
/** A documents lookup that asks for this id answers 404 with an empty body (no error, no data, in supabase-js). */
let emptyLookupWith: string | null;
/** A storage listing for which this returns true answers 500. */
let failListing: (bucket: Bucket, prefix: string, offset: number) => boolean;
let msPerStorageCall: number;
let msForAnonymousStep: number;
let voiceBudget: number | null;

function reset() {
  objects = { audio: new Map(), videos: new Map(), documents: new Map() };
  liveDocs = new Set();
  lookups = [];
  lookupStatuses = [];
  removed = [];
  unexpected = [];
  failLookupWith = null;
  emptyLookupWith = null;
  failListing = () => false;
  msPerStorageCall = 0;
  msForAnonymousStep = 0;
  voiceBudget = null;
  skew = 0;
}

const OLD = new Date(realNow() - 2 * 864e5).toISOString();
/** One document's files: voice clips for reels 1 and 2, reel 1's video, and the uploaded original. */
function seed(id: string, alive: boolean) {
  if (alive) liveDocs.add(id);
  objects.audio.set(`${id}/1/hook-1700000000000.mp3`, OLD);
  objects.audio.set(`${id}/2/line-1-1700000000000.mp3`, OLD);
  objects.videos.set(`${id}/1/reel-1.mp4`, OLD);
  objects.documents.set(`${id}/source.pdf`, OLD);
}
/** Sorted, so a document's position is its folder's position in a bucket listing (names ascending). */
const makeIds = (n: number) => Array.from({ length: n }, () => randomUUID()).sort();
/** Every file of these documents in `bucket` (what the sweep should remove for orphans). */
const filesOf = (bucket: Bucket, ids: string[]) => [...objects[bucket].keys()].filter((p) => ids.includes(p.split("/")[0])).map((p) => `${bucket}/${p}`);

type Entry = { name: string; id: string | null; created_at: string | null; updated_at: string | null; last_accessed_at: string | null; metadata: Record<string, unknown> | null };
/** What Storage's list (v1) answers: the entries one level under `prefix`, folders and files, by name. */
function listLevel(bucket: Bucket, prefix: string, limit: number, offset: number): Entry[] {
  const base = prefix ? `${prefix.replace(/\/+$/, "")}/` : "";
  const level = new Map<string, Entry>();
  for (const [path, createdAt] of objects[bucket]) {
    if (!path.startsWith(base)) continue;
    const rest = path.slice(base.length);
    const slash = rest.indexOf("/");
    if (slash === -1) level.set(rest, { name: rest, id: `obj-${bucket}-${path}`, created_at: createdAt, updated_at: createdAt, last_accessed_at: createdAt, metadata: { size: 1 } });
    else if (!level.has(rest.slice(0, slash))) level.set(rest.slice(0, slash), { name: rest.slice(0, slash), id: null, created_at: null, updated_at: null, last_accessed_at: null, metadata: null });
  }
  return [...level.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).slice(offset, offset + limit);
}

const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(href);
  const method = (init?.method ?? "GET").toUpperCase();
  const body = typeof init?.body === "string" && init.body ? JSON.parse(init.body) : {};
  // An API gateway's limit on the request line.
  if (href.length > 8_000) {
    if (url.pathname === "/rest/v1/documents") lookupStatuses.push(431);
    return new Response("Request Header Fields Too Large", { status: 431 });
  }
  if (url.pathname === "/rest/v1/documents" && method === "GET" && url.searchParams.get("select") === "id") {
    const asked = (url.searchParams.get("id") ?? "").replace(/^in\.\(|\)$/g, "").split(",").filter(Boolean);
    lookups.push(asked);
    if (failLookupWith && asked.includes(failLookupWith)) {
      lookupStatuses.push(500);
      return reply({ code: "57014", details: null, hint: null, message: "canceling statement due to statement timeout" }, 500);
    }
    if (emptyLookupWith && asked.includes(emptyLookupWith)) {
      lookupStatuses.push(404);
      return new Response(null, { status: 404 });
    }
    lookupStatuses.push(200);
    // Like Postgres: a uuid matches in any case, and comes back in lowercase.
    return reply(asked.filter((id) => liveDocs.has(id.toLowerCase())).map((id) => ({ id: id.toLowerCase() })));
  }
  if (url.pathname.startsWith("/rest/v1/")) {
    // The run's other steps (anonymous uploads past 7 days, usage and visit logs): nothing to do here.
    if (url.pathname === "/rest/v1/documents" && method === "GET") {
      skew += msForAnonymousStep;
      msForAnonymousStep = 0;
      return reply([]);
    }
    return method === "GET" ? reply([]) : new Response(null, { status: 204 });
  }
  const list = /^\/storage\/v1\/object\/list\/([^/]+)$/.exec(url.pathname);
  if (list && method === "POST") {
    skew += msPerStorageCall;
    const bucket = list[1] as Bucket;
    const prefix = String(body.prefix ?? "");
    const offset = Number(body.offset ?? 0);
    if (failListing(bucket, prefix, offset)) return reply({ statusCode: "500", error: "internal", message: "Internal Server Error" }, 500);
    return reply(listLevel(bucket, prefix, Number(body.limit ?? 100), offset));
  }
  const rm = /^\/storage\/v1\/object\/([^/]+)$/.exec(url.pathname);
  if (rm && method === "DELETE") {
    skew += msPerStorageCall;
    const bucket = rm[1] as Bucket;
    const gone: Entry[] = [];
    for (const p of body.prefixes as string[]) {
      if (objects[bucket].delete(p)) {
        removed.push(`${bucket}/${p}`);
        gone.push({ name: p, id: `obj-${bucket}-${p}`, created_at: OLD, updated_at: OLD, last_accessed_at: OLD, metadata: {} });
      }
    }
    return reply(gone);
  }
  unexpected.push(`${method} ${url.pathname}`);
  return reply({ message: "not stubbed" }, 404);
}) as typeof fetch;

// ---------------------------------------------------------------------------------------------------------------------
// The run's other steps: stand-ins (installed before the route is loaded)
// ---------------------------------------------------------------------------------------------------------------------
const lib = (p: string) => new URL(`../src/lib/${p}`, import.meta.url).href;
mock.module(lib("voice-repair.ts"), {
  namedExports: {
    repairVoiceless: async (_limit: number, budgetMs: number) => {
      voiceBudget = budgetMs;
      return { fixed: 0, checked: 0, down: false };
    },
  },
});
mock.module(lib("stripe.ts"), { namedExports: { reconcileStaleSubscriptions: async () => 0 } });
mock.module(lib("blocked-email.ts"), { namedExports: { refreshBlockedEmailDomains: async () => ({ fetched: 0, added: 0, removed: 0 }) } });
mock.module(lib("spool.ts"), { namedExports: { deleteDocument: async () => undefined } });
mock.module(lib("moderation.ts"), { namedExports: { STRIKE_DAYS: 30 } });

const { GET } = await import("../src/app/api/cron/cleanup/route.ts");
/** One cron run, as Vercel calls it. Returns how long it took on the run's clock. */
async function run() {
  const [log, err] = [console.log, console.error];
  const logged: string[] = [];
  const notes: string[] = [];
  console.error = (...args: unknown[]) => void logged.push(args.map(String).join(" "));
  console.log = (...args: unknown[]) => void notes.push(args.map(String).join(" "));
  const began = Date.now();
  try {
    const res = await GET(new Request("https://www.unspool.test/api/cron/cleanup", { headers: { authorization: "Bearer cron-test-secret" } }));
    console.log = log;
    check(res.status === 200, `the run answers 200 (got ${res.status})`);
  } finally {
    [console.log, console.error] = [log, err];
  }
  return { took: Date.now() - began, logged, notes };
}
const sameSet = (a: string[], b: string[]) => {
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.length === sb.length && sa.every((x, i) => x === sb[i]);
};

// ---------------------------------------------------------------------------------------------------------------------
console.log("\n1,500 live documents; a lookup whose URL is over 8,000 characters is refused with 431");
reset();
{
  const ids = makeIds(1500);
  for (const id of ids) seed(id, true);
  const before = BUCKETS.reduce((n, b) => n + objects[b].size, 0);
  const { logged, notes } = await run();
  check(removed.length === 0, `nothing removed (removed ${removed.length} of ${before} files)`);
  check(BUCKETS.every((b) => notes.includes(`[cleanup] orphan sweep: ${b}: 1500 folders, 0 without a document`)), `each bucket's sweep logged: ${notes.find((n) => n.includes("orphan sweep")) ?? "nothing"}`);
  const biggest = Math.max(0, ...lookups.map((l) => l.length));
  check(biggest > 0 && biggest <= 100, `each lookup asks for at most 100 ids (largest: ${biggest})`);
  check(lookupStatuses.every((s) => s === 200), `no lookup refused (statuses: ${[...new Set(lookupStatuses)].join(", ")})`);
  const asked = new Set(lookups.flat());
  check(ids.every((id) => asked.has(id)), `all 1,500 folders looked up, past the first 1,000 too (${ids.filter((id) => asked.has(id)).length} of 1,500)`);
  check(lookups.length === 3 * 15, `15 lookups per bucket (${lookups.length} in all)`);
  check(unexpected.length === 0, `no unexpected requests ${unexpected.slice(0, 3).join("; ")}`);
  check(!logged.some((l) => /fail/i.test(l)), `no failure logged ${logged.filter((l) => /fail/i.test(l)).slice(0, 2).join(" | ")}`);
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("\n1,200 documents, 6 of them deleted (orphans), 2 of those past the first 1,000 folders");
reset();
{
  const ids = makeIds(1200);
  const orphans = [ids[0], ids[400], ids[999], ids[1000], ids[1100], ids[1199]];
  for (const id of ids) seed(id, !orphans.includes(id));
  // A voice clip of a deleted document written 10 minutes ago: its document may be mid-creation, so it stays.
  const fresh = `${orphans[1]}/3/hook-1700000000001.mp3`;
  objects.audio.set(fresh, new Date(Date.now() - 10 * 60e3).toISOString());
  // Not document folders: recorded downloads, a placeholder file, an odd folder name, and a live document's id in
  // capitals (its row comes back in lowercase, so it must not be taken for a missing document). Never touched.
  const others = {
    audio: [`${ids[1].toUpperCase()}/1/hook-1700000000000.mp3`],
    videos: [`downloads/${randomUUID()}.mp4`, ".emptyFolderPlaceholder"],
    documents: [`not-a-uuid-folder-name-of-36-chars/x.pdf`, `------------------------------------/x.pdf`],
  };
  for (const p of others.audio) objects.audio.set(p, OLD);
  for (const p of others.videos) objects.videos.set(p, OLD);
  for (const p of others.documents) objects.documents.set(p, OLD);
  const want = BUCKETS.flatMap((b) => filesOf(b, orphans)).filter((p) => p !== `audio/${fresh}`);
  await run();
  check(sameSet(removed, want), `exactly the 6 deleted documents' ${want.length} files removed (removed ${removed.length}; live documents' files among them: ${removed.filter((p) => liveDocs.has(p.split("/")[1].toLowerCase())).length})`);
  check(objects.audio.has(fresh), "the voice clip written 10 minutes ago is kept");
  check(([["audio", others.audio], ["videos", others.videos], ["documents", others.documents]] as const).every(([b, ps]) => ps.every((p) => !removed.includes(`${b}/${p}`))), "downloads/, names that aren't document ids, and a live id in capitals left alone");
  check(lookupStatuses.every((s) => s === 200), `no lookup refused (statuses: ${[...new Set(lookupStatuses)].join(", ")})`);
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("\nOne lookup answers 500 (statement timeout)");
reset();
{
  const ids = makeIds(150);
  const orphans = [ids[3], ids[75], ids[149]];
  for (const id of ids) seed(id, !orphans.includes(id));
  // A folder only the videos bucket has, named to sort last: the videos lookup that includes it (the second of two)
  // fails after the first one worked.
  const onlyInVideos = "ffffffff-ffff-4fff-bfff-ffffffffffff";
  liveDocs.add(onlyInVideos);
  objects.videos.set(`${onlyInVideos}/1/reel-1.mp4`, OLD);
  failLookupWith = onlyInVideos;
  const want = [...filesOf("audio", orphans), ...filesOf("documents", orphans)];
  const { logged } = await run();
  check(lookupStatuses.includes(500), `a lookup answered 500 (statuses: ${lookupStatuses.join(", ")})`);
  check(!removed.some((p) => p.startsWith("videos/")), `nothing removed from videos (removed ${removed.filter((p) => p.startsWith("videos/")).length})`);
  check(sameSet(removed, want), `audio and documents still swept: exactly the 3 orphans' ${want.length} files removed (removed ${removed.length})`);
  check(logged.some((l) => /videos/.test(l)), "the skipped bucket is logged");
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("\nOne lookup comes back with no error and no rows (an empty 404: supabase-js reports a success with no data)");
reset();
{
  const ids = makeIds(150);
  const orphans = [ids[3], ids[75], ids[149]];
  for (const id of ids) seed(id, !orphans.includes(id));
  // A folder only the documents bucket has, named to sort last: the second documents lookup comes back empty.
  const onlyInDocuments = "ffffffff-ffff-4fff-bfff-ffffffffffff";
  liveDocs.add(onlyInDocuments);
  objects.documents.set(`${onlyInDocuments}/source.pdf`, OLD);
  emptyLookupWith = onlyInDocuments;
  const want = [...filesOf("audio", orphans), ...filesOf("videos", orphans)];
  const { logged } = await run();
  check(lookupStatuses.includes(404), `a lookup came back empty (statuses: ${lookupStatuses.join(", ")})`);
  check(!removed.some((p) => p.startsWith("documents/")), `nothing removed from documents (removed ${removed.filter((p) => p.startsWith("documents/")).length})`);
  check(sameSet(removed, want), `audio and videos still swept: exactly the 3 orphans' ${want.length} files removed (removed ${removed.length})`);
  check(logged.some((l) => /for documents; nothing removed/.test(l)), "the skipped bucket is logged");
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("\nA failed storage listing is skipped, never read as an empty folder");
reset();
{
  const ids = makeIds(1100);
  const orphans = [ids[10], ids[500], ids[1050], ids[1090]];
  for (const id of ids) seed(id, !orphans.includes(id));
  // The documents bucket's second page of folders fails, and so does the listing of one orphan's audio folder.
  failListing = (bucket, prefix, offset) => (bucket === "documents" && prefix === "" && offset >= 1000) || (bucket === "audio" && prefix === orphans[1]);
  const want = [...filesOf("audio", orphans.filter((id) => id !== orphans[1])), ...filesOf("videos", orphans)];
  const { logged } = await run();
  check(!removed.some((p) => p.startsWith("documents/")), `nothing removed from documents (removed ${removed.filter((p) => p.startsWith("documents/")).length})`);
  check(sameSet(removed, want), `audio (less the folder that could not be listed) and videos swept: ${want.length} files (removed ${removed.length})`);
  check(filesOf("audio", [orphans[1]]).length === 2, "the folder that could not be listed keeps its files");
  check(logged.length >= 2, `both failures logged (${logged.length} lines)`);
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("\nSlow storage: the sweep stops at its budget and voice repair still runs");
reset();
{
  const ids = makeIds(400);
  for (const id of ids) seed(id, false); // all deleted: 1,600 files that may all be removed
  msPerStorageCall = 1000;
  msForAnonymousStep = 100_000; // the anonymous-upload step used 100 s of the run
  const total = BUCKETS.reduce((n, b) => n + objects[b].size, 0);
  const { took } = await run();
  check(voiceBudget !== null && voiceBudget >= 70_000, `voice repair handed at least 70 s (got ${voiceBudget === null ? "nothing" : Math.round(voiceBudget / 1000) + " s"})`);
  check(took <= 300_000, `the run fits in 300 s (took ${Math.round(took / 1000)} s of its clock)`);
  check(removed.length > 0 && removed.length < total, `some orphans removed, the rest left for the next run (${removed.length} of ${total})`);
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("\n50 live documents (one lookup each bucket, under the URL limit either way): nothing removed");
reset();
{
  const ids = makeIds(50);
  for (const id of ids) seed(id, true);
  await run();
  check(removed.length === 0, `nothing removed (removed ${removed.length})`);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
