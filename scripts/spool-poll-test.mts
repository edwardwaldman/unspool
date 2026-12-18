// Spool polling (GET /api/documents/[id], lib/spool.ts, lib/credits.ts viewerDTO), offline: Supabase answers from this
// file and counts every call, so nothing real is read. Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/spool-poll-test.mts
// Checks:
// - a poll that sends back the version it was given gets {unchanged} with nothing signed and no viewer read; one that
//   asks for the viewer gets it; a stale or missing version gets the whole spool, in the same shape as before;
// - the version changes when the spool would (a reel made, a line voiced, the document's status) and not when only the
//   signed links would;
// - links signed in the last 10 minutes are reused where asked (the document route): a second fetch signs nothing, a
//   new reel signs only its own clips; without the option (All spools, a team's training) every link is signed again;
// - "has this account made a reel" is one row (no exact count), and isn't asked again once it's yes.
import { register } from "node:module";

(globalThis as Record<string, unknown>).__jar = new Map<string, string>();
const NEXT_HEADERS = `
const jar = () => globalThis.__jar;
export const cookies = async () => ({ get: (n) => (jar().has(n) ? { name: n, value: jar().get(n) } : undefined), getAll: () => [...jar()].map(([name, value]) => ({ name, value })), set: (n, v) => { jar().set(n, typeof v === "string" ? v : v?.value); }, delete: (n) => { jar().delete(n); } });
export const headers = async () => new Headers();`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---- Supabase: one document and its reels, made up; every call counted by kind ----
type Row = Record<string, unknown>;
const DOC = "11111111-1111-4111-8111-111111111111";
const USER = "00000000-0000-4000-8000-0000000000a1";
const clip = (i: number, k: string) => ({ path: `${DOC}/${i}/${k}-1.mp3`, duration: 3, words: [0, 0.5] });
const script = (i: number) => ({ index: i, title: `REEL ${i}`, headline: "h", summary: "s", stats: [], beats: [{ say: "a line", visual: { type: "bigword", word: "W", sub: "", color: "primary" } }] });
const state = {
  doc: {} as Row,
  reels: [] as Row[],
};
function reset(anon: string) {
  state.doc = {
    id: DOC, user_id: null, anon_token: anon, ip_hash: null, file_name: "notes.pdf", file_path: `${DOC}/notes.pdf`, file_type: "pdf", file_size: 1,
    page_count: 3, word_count: 900, truncated: false, title: "Notes", reel_count: 4, doc_type: "study", sensitive: false, status: "scripting",
    error: null, unlocked: true, credit_reels: 4, free_unlocked_at: null, priority: false, long_reels: false, watermark: false, test_mode: false,
    queued: false, no_retry: false, process_attempts: 1, created_at: new Date(Date.now() - 60_000).toISOString(), updated_at: new Date().toISOString(),
  };
  state.reels = [
    { id: "r1", index: 1, title: "One", hook: "h1", status: "ready", error: null, script_json: script(1), audio_paths: { b0: clip(1, "b0"), b1: clip(1, "b1") }, started_at: null, video_path: `${DOC}/1/reel-1.mp4`, video_meta: { segments: [] } },
    { id: "r2", index: 2, title: "Two", hook: "h2", status: "ready", error: null, script_json: script(2), audio_paths: { b0: clip(2, "b0"), b1: clip(2, "b1") }, started_at: null, video_path: null, video_meta: null },
    { id: "r3", index: 3, title: "Three", hook: "h3", status: "generating", error: null, script_json: null, audio_paths: null, started_at: new Date().toISOString(), video_path: null, video_meta: null },
    { id: "r4", index: 4, title: "Four", hook: "h4", status: "pending", error: null, script_json: null, audio_paths: null, started_at: null, video_path: null, video_meta: null },
  ];
}
const calls: Record<string, number> = {};
const signedPaths: string[] = [];
const bump = (k: string) => (calls[k] = (calls[k] ?? 0) + 1);
const callsNow = () => ({ ...calls });
const diff = (a: Record<string, number>, b: Record<string, number>) =>
  Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => [k, (b[k] ?? 0) - (a[k] ?? 0)]).filter(([, n]) => n));
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  const sign = url.pathname.match(/^\/storage\/v1\/object\/sign\/([^/]+)$/);
  if (sign) {
    const body = JSON.parse(String(init?.body)) as { paths: string[] };
    bump(`sign:${sign[1]}`);
    signedPaths.push(...body.paths);
    return reply(body.paths.map((path) => ({ error: null, path, signedURL: `/object/sign/${sign[1]}/${path}?token=${Math.random().toString(36).slice(2)}` })));
  }
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    const fn = url.pathname.slice("/rest/v1/rpc/".length);
    bump(`rpc:${fn}`);
    if (fn === "credit_balance") return reply([{ used: 1, topup: 0 }]);
    if (fn === "free_reels_used") return reply(0);
    if (fn === "claim_rate") return reply(true);
    return reply(null);
  }
  const table = url.pathname.replace("/rest/v1/", "");
  const select = url.searchParams.get("select") ?? "";
  const counted = (new Headers(init?.headers).get("Prefer") ?? "").includes("count=");
  bump(`${method}:${table}${select.includes("!inner") ? ":join" : ""}${counted ? ":count" : ""}`);
  if (table === "documents") return reply(url.searchParams.get("id") === `eq.${DOC}` ? [state.doc] : []);
  if (table === "reels" && select.includes("!inner")) {
    const ready = state.reels.filter((r) => r.status === "ready").map((r) => ({ id: r.id, documents: { user_id: USER } }));
    if (method === "HEAD") return reply(null, 200, { "Content-Range": `0-0/${ready.length}` });
    return reply(ready.slice(0, Number(url.searchParams.get("limit") ?? ready.length)));
  }
  if (table === "reels") return reply(state.reels.map((r) => ({ ...r })));
  return reply([]);
}) as typeof fetch;

const { newAnonToken } = await import("../src/lib/anon-token.ts");
const { buildSpool, spoolVersion } = await import("../src/lib/spool.ts");
const { viewerDTO } = await import("../src/lib/credits.ts");
const route = await import("../src/app/api/documents/[id]/route.ts");
type Viewer = import("../src/lib/viewer.ts").Viewer;
type SpoolDTO = import("../src/lib/spool-types.ts").SpoolDTO;

const anon = await newAnonToken();
(globalThis as unknown as { __jar: Map<string, string> }).__jar.set("unspool_anon", anon.value);
reset(anon.id);
const viewer: Viewer = { userId: null, email: null, profile: null, anonToken: anon.id, subscribed: false, isOwner: false, realUserId: null, realEmail: null, ownerUnlimited: false, ownerView: null };

// ---- The spool and its version ----
{
  const before = callsNow();
  const spool = await buildSpool(state.doc as never, viewer, { reuseLinks: true });
  const made = diff(before, callsNow());
  const r1 = spool.reels[0];
  check(Boolean(r1.audio?.b0.url?.startsWith("https://supabase.test/storage/v1/object/sign/audio/")) && Boolean(r1.videoUrl?.includes("/object/sign/videos/")), "full spool: reel 1's clips and video come signed");
  check(spool.reels[1].script !== undefined && !spool.reels[1].videoUrl && spool.reels[2].script === undefined && spool.reels[3].status === "pending", "full spool: same reels, scripts only where playable");
  check(made["sign:audio"] === 1 && made["sign:videos"] === 1, `full spool: audio and video signed once each (${JSON.stringify(made)})`);

  const beforeAgain = callsNow();
  const again = await buildSpool(state.doc as never, viewer, { reuseLinks: true });
  const spentAgain = diff(beforeAgain, callsNow());
  check(!spentAgain["sign:audio"] && !spentAgain["sign:videos"], `links signed in the last 10 minutes are reused: nothing signed again (${JSON.stringify(spentAgain)})`);
  check(again.reels[0].audio?.b0.url === r1.audio?.b0.url && again.reels[0].videoUrl === r1.videoUrl, "reused links are the very same links");
  check(JSON.stringify(again) === JSON.stringify(spool), "the second spool is identical to the first");
  // Callers that don't ask to reuse (All spools and a team's training load once and keep their links) still get links
  // signed now, a full hour, as before this change.
  const beforePlain = callsNow();
  const plain = await buildSpool(state.doc as never, viewer);
  const spentPlain = diff(beforePlain, callsNow());
  check(spentPlain["sign:audio"] === 1 && spentPlain["sign:videos"] === 1 && plain.reels[0].audio?.b0.url !== r1.audio?.b0.url, `without reuseLinks every link is signed again (${JSON.stringify(spentPlain)})`);

  const a = spoolVersion(spool);
  check(a.length > 10 && spoolVersion(again) === a, "version: the same spool gives the same version");
  const resigned = { ...spool, reels: spool.reels.map((r) => (r.audio ? { ...r, videoUrl: r.videoUrl && `${r.videoUrl.split("?")[0]}?token=other`, audio: Object.fromEntries(Object.entries(r.audio).map(([k, x]) => [k, { ...x, url: `${x.url?.split("?")[0]}?token=other` }])) } : r)) };
  check(spoolVersion(resigned) === a, "version: the same spool with every link signed again keeps its version");

  state.reels[2] = { ...state.reels[2], status: "ready", script_json: script(3), audio_paths: { b0: clip(3, "b0") } };
  const n = signedPaths.length;
  const beforeNew = callsNow();
  const withThree = await buildSpool(state.doc as never, viewer, { reuseLinks: true });
  check(spoolVersion(withThree) !== a, "version: changes when a reel is made");
  check(diff(beforeNew, callsNow())["sign:audio"] === 1 && signedPaths.slice(n).join() === `${DOC}/3/b0-1.mp3`, "a newly made reel signs only its own clips");
  check(Boolean(withThree.reels[2].audio?.b0.url), "the new reel's clip is signed");

  state.reels[2] = { ...state.reels[2], audio_paths: { b0: clip(3, "b0"), b1: clip(3, "b1") } };
  const voiced = await buildSpool(state.doc as never, viewer, { reuseLinks: true });
  check(spoolVersion(voiced) !== spoolVersion(withThree), "version: changes when a line's voice lands");
  state.doc = { ...state.doc, status: "ready" };
  const settled = await buildSpool(state.doc as never, viewer, { reuseLinks: true });
  check(spoolVersion(settled) !== spoolVersion(voiced), "version: changes with the document's status");
}

// ---- The route, as the polling client calls it ----
{
  reset(anon.id);
  const get = async (q = "", id = DOC) => {
    const res = await route.GET(new Request(`https://www.unspool.test/api/documents/${id}${q}`), { params: Promise.resolve({ id }) } as never);
    return { status: res.status, body: (await res.json()) as { spool?: SpoolDTO; viewer?: unknown; v?: string; unchanged?: boolean } };
  };
  const first = await get();
  check(first.status === 200 && Boolean(first.body.spool) && Boolean(first.body.viewer) && typeof first.body.v === "string", "route: a first load gets {spool, viewer, v}");
  check((first.body.viewer as { signedIn?: boolean })?.signedIn === false && first.body.spool?.reels.length === 4, "route: the spool and viewer are the ones the client already reads");

  const before = callsNow();
  const poll = await get(`?v=${encodeURIComponent(first.body.v!)}`);
  const spent = diff(before, callsNow());
  check(poll.body.unchanged === true && poll.body.v === first.body.v && !poll.body.spool && !("viewer" in poll.body), "route: an unchanged poll answers {unchanged, v} only");
  check(!spent["sign:audio"] && !spent["sign:videos"], `route: an unchanged poll signs nothing (${JSON.stringify(spent)})`);
  check(JSON.stringify(poll.body).length < 80, `route: an unchanged answer is tiny (${JSON.stringify(poll.body).length} bytes vs ${JSON.stringify(first.body).length})`);

  const withViewer = await get(`?v=${encodeURIComponent(first.body.v!)}&viewer=1`);
  check(withViewer.body.unchanged === true && Boolean(withViewer.body.viewer), "route: viewer=1 adds the viewer to an unchanged answer");

  const stale = await get(`?v=not-the-version`);
  check(Boolean(stale.body.spool) && stale.body.v === first.body.v && Boolean(stale.body.viewer), "route: a stale version gets the whole spool");

  state.reels[2] = { ...state.reels[2], status: "ready", script_json: script(3), audio_paths: { b0: clip(3, "b0") } };
  const changed = await get(`?v=${encodeURIComponent(first.body.v!)}`);
  check(Boolean(changed.body.spool) && changed.body.v !== first.body.v && changed.body.spool?.reels[2].status === "ready", "route: a change since that version sends the whole spool and a new version");

  const missing = await get("", "22222222-2222-4222-8222-222222222222");
  check(missing.status === 404, "route: someone else's or a missing document is still a 404");
}

// ---- Has this account made a reel? ----
{
  reset(anon.id);
  const signedIn: Viewer = { ...viewer, userId: USER, email: "qa@example.test", profile: { id: USER, email: "qa@example.test", plan: "free", stripe_customer_id: null, stripe_subscription_id: null, subscription_status: null, current_period_end: null } };
  const before = callsNow();
  const dto = await viewerDTO(signedIn);
  const first = diff(before, callsNow());
  check(dto.madeReel === true && first["GET:reels:join"] === 1 && !first["HEAD:reels:join:count"] && !first["GET:reels:join:count"], `madeReel: one row read, no exact count (${JSON.stringify(first)})`);
  const mid = callsNow();
  const dto2 = await viewerDTO(signedIn);
  check(dto2.madeReel === true && !diff(mid, callsNow())["GET:reels:join"], "madeReel: not asked again once it's yes");
  const fresh: Viewer = { ...signedIn, userId: "00000000-0000-4000-8000-0000000000b2" };
  state.reels = state.reels.map((r) => ({ ...r, status: "pending" }));
  const none = await viewerDTO(fresh);
  check(none.madeReel === false, "madeReel: no ready reel reads no");
}

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
