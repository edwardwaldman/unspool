// A reel's failures, offline: the writer and the voice are stand-ins, and the database, file storage and the job
// endpoint answer from this file (anything else on the network gets a 404), so nothing real is called or charged.
// Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-retry-test.mts
// Checks generateReel (src/lib/pipeline.ts):
// - the model busy (529) before the script is written: the reel goes back in the queue after a pause, its attempt given
//   back, the count kept in error_detail; once TRANSIENT_FREE are used, attempts count again; out of attempts it fails
//   for good and its credit comes back (it used to spend all 5 attempts in well under a minute, back to back);
// - a writer that times out still counts an attempt (each costs a whole call);
// - a reel stopped during the pause is not sent again;
// - the final save failing (a database blip that outlasts the retries) is not logged as saved and the reel is put back
//   in the queue, instead of being left "generating" for the healer to make again from scratch.
import { register } from "node:module";
import { mock } from "node:test";

const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.JOB_BASE_URL = "https://jobs.test";
process.env.VIDEO_RENDER = "off";
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ELEVENLABS_API_KEY;
delete process.env.OPENAI_API_KEY;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---------------------------------------------------------------------------------------------------------------------
// Stand-ins: the writer, the owner's tier, the voice, the voice alert.
// ---------------------------------------------------------------------------------------------------------------------
const { SAMPLE_SPOOL } = await import("../src/lib/sample.ts");
const SCRIPT = structuredClone(SAMPLE_SPOOL.reels.find((r) => r.script)!.script!);
type WriterMode = "busy" | "timeout" | "connection" | "ok";
let writer: WriterMode = "busy";
let writes = 0;
const claudeUrl = new URL("../src/lib/claude.ts", import.meta.url).href;
const realClaude = await import(claudeUrl);
mock.module(claudeUrl, {
  namedExports: {
    ...realClaude,
    writeReelScript: async () => {
      writes++;
      if (writer === "busy") throw Object.assign(new Error('529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}'), { status: 529 });
      if (writer === "timeout") throw Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" });
      // The SDK's APIConnectionError once its own retries are spent: no status, "Connection error.".
      if (writer === "connection") throw new Error("Connection error.");
      return structuredClone(SCRIPT);
    },
  },
});
const creditsUrl = new URL("../src/lib/credits.ts", import.meta.url).href;
const realCredits = await import(creditsUrl);
mock.module(creditsUrl, {
  namedExports: { ...realCredits, ownerEntitlement: async () => ({ tier: "pro", trialing: false, trialEndsAt: null, subject: "u:test", allowance: 0, periodStart: "", resetsAt: "" }) },
});
const ttsUrl = new URL("../src/lib/tts.ts", import.meta.url).href;
const realTts = await import(ttsUrl);
mock.module(ttsUrl, {
  namedExports: {
    ...realTts,
    synthesizeReel: async (lines: string[]) => lines.map(() => ({ audio: Buffer.from("mp3"), duration: 2, words: [0, 0.5], exact: true })),
  },
});
const repairUrl = new URL("../src/lib/voice-repair.ts", import.meta.url).href;
const realRepair = await import(repairUrl);
mock.module(repairUrl, { namedExports: { ...realRepair, alertIfVoiceDown: async () => undefined, kickVoiceRepair: async () => undefined } });
const readyUrl = new URL("../src/lib/ready-email.ts", import.meta.url).href;
const realReady = await import(readyUrl);
mock.module(readyUrl, { namedExports: { ...realReady, notifyFirstReelReady: async () => undefined } });

// ---------------------------------------------------------------------------------------------------------------------
// The database, storage and job endpoint.
// ---------------------------------------------------------------------------------------------------------------------
type Row = Record<string, unknown>;
const NOW = () => new Date().toISOString();
const doc: Row = { id: "doc-1", user_id: "user-1", ip_hash: "ip", file_name: "notes.pdf", extracted_text: "Cells make energy in mitochondria. ".repeat(20), doc_type: "study", sensitive: false, language: "English", unlocked: true, title: "Notes", long_reels: false, watermark: false, credit_reels: 5, paid_reels: 5, reused_from: null, test_mode: false, status: "scripting", priority: false, created_at: NOW(), updated_at: NOW() };
const REEL_ID = "11111111-2222-4333-8444-555555555555";
let reel: Row = {};
const freshReel = (over: Row = {}) => ({ id: REEL_ID, document_id: "doc-1", index: 2, title: "How cells make energy", hook: "Your cells run on tiny power plants.", section: "p1", status: "pending", attempts: 0, error: null, error_detail: null, edit_request: null, script_json: null, audio_paths: null, video_path: null, video_meta: null, started_at: null, created_at: NOW(), updated_at: NOW(), ...over });
const reelPatches: { body: Row; matched: boolean; at: number }[] = [];
const dispatches: { reelId: string; at: number }[] = [];
const rpcs: string[] = [];
let failReadySave = false;
let failDocPatch = false;
const errors: string[] = [];
/** Called on each reel update that matched (a test can stop the reel meanwhile). */
let onPatch: ((body: Row) => void) | null = null;

/** PostgREST's eq / in / lte filters on one row, from the query string. */
function matches(row: Row, params: URLSearchParams) {
  for (const [k, v] of params) {
    if (k === "select" || k === "order" || k === "limit") continue;
    const [op, ...rest] = v.split(".");
    const val = rest.join(".");
    const have = row[k];
    if (op === "eq" && String(have) !== val && !(typeof have === "string" && Date.parse(have) === Date.parse(val) && /\d{4}-\d\d-\d\dT/.test(val))) return false;
    if (op === "in" && !val.replace(/^\(|\)$/g, "").split(",").includes(String(have))) return false;
    if (op === "lte" && !(Number(have) <= Number(val))) return false;
    if (op === "is" && !(val === "null" ? have == null : String(have) === val)) return false;
  }
  return true;
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  const headers = new Headers(init?.headers);
  const one = (headers.get("accept") ?? "").includes("vnd.pgrst.object");
  const wantRows = (headers.get("prefer") ?? "").includes("return=representation");
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (url.host === "jobs.test" && url.pathname === "/api/jobs/reel") {
    dispatches.push({ reelId: (body as { reelId: string }).reelId, at: Date.now() });
    return new Response(null, { status: 202 });
  }
  if (url.host !== "supabase.test") return new Response("not here", { status: 404 });
  if (url.pathname.startsWith("/storage/v1/object/")) return json({ Key: url.pathname });
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    rpcs.push(url.pathname.slice("/rest/v1/rpc/".length));
    return json(url.pathname.endsWith("claim_rate") ? true : null);
  }
  if (url.pathname === "/rest/v1/app_settings") return json(one ? { pipeline_flags: {} } : [{ pipeline_flags: {} }]);
  if (url.pathname === "/rest/v1/documents") {
    if (method === "PATCH" && failDocPatch) return json({ message: "upstream connect error", code: "", details: null, hint: null }, 503);
    if (method === "PATCH") Object.assign(doc, body);
    return json(one ? { ...doc } : [{ ...doc }]);
  }
  if (url.pathname === "/rest/v1/reels") {
    const hit = matches(reel, url.searchParams);
    if (method === "PATCH") {
      if (failReadySave && (body as Row).status === "ready") {
        reelPatches.push({ body, matched: false, at: Date.now() });
        return json({ message: "upstream connect error", code: "", details: null, hint: null }, 503);
      }
      reelPatches.push({ body, matched: hit, at: Date.now() });
      if (hit) {
        Object.assign(reel, body, { updated_at: NOW() });
        onPatch?.(body);
      }
      if (!wantRows) return new Response(null, { status: 204 });
      return json(hit ? [{ ...reel }] : []);
    }
    const rows = hit ? [{ ...reel }] : [];
    return json(one ? rows[0] ?? null : rows);
  }
  return json(one ? null : []);
}) as typeof fetch;

const info = console.info;
const saves: string[] = [];
console.info = (...args: unknown[]) => {
  const line = args.map(String).join(" ");
  const m = /\[pipeline\] timing (\w+)=/.exec(line);
  if (m) saves.push(m[1]);
  else if (!line.startsWith("[pipeline]")) info(...args);
};
console.warn = () => undefined;
const error = console.error;
console.error = (...args: unknown[]) => {
  const line = args.map(String).join(" ");
  errors.push(line);
  if (!/generateReel failed|saving the video failed|settling the document failed/.test(line)) error(...args);
};

const pipeline = await import("../src/lib/pipeline.ts");
const { LIMITS } = await import("../src/lib/config.ts");

async function run(over: Row, mode: WriterMode, opts: { budgetMs: number }) {
  reel = freshReel(over);
  writer = mode;
  writes = 0;
  reelPatches.length = 0;
  dispatches.length = 0;
  rpcs.length = 0;
  saves.length = 0;
  const t0 = Date.now();
  await pipeline.generateReel(REEL_ID, { deadline: Date.now() + opts.budgetMs });
  return { t0, ms: Date.now() - t0 };
}

// The schedule itself (checked, not called, when the build under test has none).
const hasSchedule = typeof pipeline.transientPause === "function" && typeof pipeline.transientCount === "function";
check(hasSchedule && pipeline.transientPause(0) === 5000 && pipeline.transientPause(1) === 15000 && pipeline.transientPause(2) === 45000 && pipeline.transientPause(3) === 60000 && pipeline.transientPause(20) === 60000, "pauses before trying again: 5 s, 15 s, 45 s, then 60 s");
check(hasSchedule && pipeline.transientCount("transient 7: APIError 529: overloaded") === 7 && pipeline.transientCount("Error: something") === 0 && pipeline.transientCount(null) === 0, "the count is read back from error_detail");

{
  // Busy before the script: first failure. 20 s of job left, so the whole first pause (5 s) fits.
  const { t0 } = await run({}, "busy", { budgetMs: 20_000 });
  const requeue = reelPatches.find((p) => p.body.status === "pending");
  check(writes === 1, "the writer was asked once");
  check(reel.status === "pending" && reel.attempts === 0, `back in the queue with its attempt given back (status ${reel.status}, attempts ${reel.attempts})`);
  check(String(reel.error_detail).startsWith("transient 1: ") && /529/.test(String(reel.error_detail)), `error_detail keeps the count and the cause (${String(reel.error_detail).slice(0, 40)}...)`);
  check(dispatches.length === 1 && dispatches[0].reelId === REEL_ID, "sent again once");
  check(Boolean(requeue) && requeue!.at - t0 >= 4900, `after the first pause (${requeue ? requeue.at - t0 : "?"} ms, was sent back at once)`);
}
{
  // Forgiveness used up: the attempt counts again. A short job (3 s left after the 10 s margin) keeps the pause short.
  const { t0 } = await run({ attempts: 1, error_detail: "transient 8: APIError 529: overloaded" }, "busy", { budgetMs: 13_000 });
  const requeue = reelPatches.find((p) => p.body.status === "pending");
  check(reel.status === "pending" && reel.attempts === 2 && String(reel.error_detail).startsWith("transient 9: "), `after ${8} free tries the attempt counts (attempts ${reel.attempts}, ${String(reel.error_detail).slice(0, 12)})`);
  check(dispatches.length === 1 && Boolean(requeue) && requeue!.at - t0 >= 2500 && requeue!.at - t0 < 8000, `the pause is cut to the job's time left (${requeue ? requeue.at - t0 : "?"} ms)`);
}
{
  // Out of attempts (the last one fails busy, forgiveness used up): failed for good, credit back, not sent again.
  await run({ attempts: LIMITS.maxReelAttempts - 1, error_detail: "transient 12: APIError 529: overloaded" }, "busy", { budgetMs: 11_000 });
  check(reel.status === "failed" && reel.attempts === LIMITS.maxReelAttempts && dispatches.length === 0, `out of attempts: failed, not sent again (status ${reel.status}, attempts ${reel.attempts})`);
  check(rpcs.includes("refund_reel_credit"), "...and its credit given back");
}
{
  // Busy at attempt 4 with forgiveness left: it doesn't fail (before: the 5th attempt failed it for good).
  await run({ attempts: LIMITS.maxReelAttempts - 1, error_detail: "transient 2: APIError 529: overloaded" }, "busy", { budgetMs: 11_000 });
  check(reel.status === "pending" && reel.attempts === LIMITS.maxReelAttempts - 1 && dispatches.length === 1 && !rpcs.includes("refund_reel_credit"), `a busy failure on the last attempt is given back, not failed (status ${reel.status}, attempts ${reel.attempts})`);
}
{
  // A writer that timed out counts its attempt (a call that runs long costs a whole call each time).
  await run({}, "timeout", { budgetMs: 11_000 });
  check(reel.status === "pending" && reel.attempts === 1 && String(reel.error_detail).startsWith("transient 1: ") && dispatches.length === 1, `a timed-out writer counts its attempt (attempts ${reel.attempts})`);
}
{
  // The model API unreachable (the SDK's own retries spent): a hiccup like the others, not a failed reel.
  await run({}, "connection", { budgetMs: 11_000 });
  check(reel.status === "pending" && reel.attempts === 0 && dispatches.length === 1, `"Connection error." from the model API is retried, its attempt given back (status ${reel.status}, attempts ${reel.attempts})`);
}
{
  // The uploaded file's download: unreadable only when the file isn't there.
  const missing = pipeline.downloadFailure?.({ message: "Object not found", statusCode: "404", status: 400 });
  const blip = pipeline.downloadFailure?.({ message: "upstream timeout", status: 504 });
  const { ExtractionError } = await import("../src/lib/extract.ts");
  check(missing instanceof ExtractionError, "a missing file is reported as unreadable, as before (final)");
  check(blip instanceof Error && !(blip instanceof ExtractionError) && (blip as { status?: number }).status === 504 && /upstream timeout/.test(blip.message), "a storage 504 stays a retryable error with its cause (was reported as an unreadable file)");
}
{
  // Stopped during the pause: the re-queue doesn't land and nothing is sent.
  onPatch = (body) => {
    if (body.status === "generating") setTimeout(() => Object.assign(reel, { status: "failed", error: "Stopped. Tap retry to make it." }), 200);
  };
  await run({}, "busy", { budgetMs: 13_000 });
  onPatch = null;
  check(reel.status === "failed" && reel.error === "Stopped. Tap retry to make it." && dispatches.length === 0, `stopped while it waited: stays stopped, not sent again (status ${reel.status}, ${dispatches.length} sent)`);
}
{
  // The final save of reel 1 fails (503) every time: tried 3 times, then the reel goes back in the queue (it counts: the
  // script was written), and no save or ready timing is logged.
  failReadySave = true;
  await run({ index: 1 }, "ok", { budgetMs: 16_000 });
  failReadySave = false;
  const tries = reelPatches.filter((p) => p.body.status === "ready").length;
  check(tries === 3, `the final save is tried 3 times through a blip (${tries})`);
  check(reel.status === "pending" && reel.attempts === 1 && dispatches.length === 1, `then the reel is put back in the queue, not left "generating" (status ${reel.status}, attempts ${reel.attempts})`);
  check(!saves.includes("save") && !saves.includes("ready"), "and no save or ready timing claims it was saved");
}
{
  // And when the save works: ready, error_detail cleared (the transient count starts again next time).
  await run({ error_detail: "transient 3: APIError 529: overloaded" }, "ok", { budgetMs: 60_000 });
  check(reel.status === "ready" && reel.error_detail === null && dispatches.length === 0, `a reel made after transient failures is saved ready with error_detail cleared (status ${reel.status})`);
}

{
  // Settling a document whose status update fails: not reported as settled, and said in the logs.
  reel = freshReel({ status: "ready" });
  doc.status = "scripting";
  failDocPatch = true;
  errors.length = 0;
  const settled = await pipeline.settleDocument("doc-1");
  failDocPatch = false;
  check(settled === false && errors.some((l) => /settling the document failed/.test(l)), `a settle whose update fails isn't reported as settled (returned ${settled}) and is logged`);
}

console.info = info;
console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
