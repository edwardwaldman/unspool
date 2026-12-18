// Anthropic's spend-limit errors, offline (src/lib/spend-limit.ts): which error answers the SDK sends again, what the
// owner's alert says, and what happens to a reel that stops at one. The Anthropic API, the database, the job endpoint
// and the email service all answer from this file (anything else throws), so nothing real is called, charged or sent.
// Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/spend-limit-test.mts
// The error answers are the ones Anthropic documents (platform.claude.com/docs/en/api/rate-limits and /api/errors,
// read 18 Dec 2026): the tier's monthly cap is a 429 rate_limit_error with error.details.error_code
// "enforced_spend_limit_reached" and no retry-after; a limit set in the Console is a 400 invalid_request_error whose
// message starts "You have reached your specified (workspace) API usage limits".
import { register } from "node:module";

// Request-only Next.js helpers some of the pipeline's modules import (never called here): stubbed.
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.ANTHROPIC_API_KEY = "test-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.NEXT_PUBLIC_SITE_URL = "https://unspool.test";
process.env.RESEND_API_KEY = "test-resend-key";
process.env.OWNER_EMAILS = "owner@example.test";
for (const k of ["ANTHROPIC_WORKSPACE_ID", "ELEVENLABS_API_KEY", "OPENAI_API_KEY", "JOB_BASE_URL", "JOB_SECRET", "TWILIO_ACCOUNT_SID", "NTFY_TOPIC", "ALERT_SMS_TO"]) delete process.env[k];

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---------------------------------------------------------------------------------------------------------------------
// The error answers. Retried ones say "retry-after-ms: 5" so the SDK's waits stay short; the spend cap has no
// retry-after at all (as documented), so a retry would wait the SDK's own 0.5-2 s backoff.
// ---------------------------------------------------------------------------------------------------------------------
type Shape = { status: number; type: string; message: string; code?: string; retryAfterMs?: string };
const SHAPES: Record<string, Shape> = {
  "spend 400 (own limit)": { status: 400, type: "invalid_request_error", message: "You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC." },
  "spend 400 (workspace limit)": { status: 400, type: "invalid_request_error", message: "You have reached your specified workspace API usage limits. You will regain access on 2027-01-01 at 00:00 UTC." },
  "spend 429 (tier cap)": {
    status: 429,
    type: "rate_limit_error",
    message: "You have reached your API usage limits: your organization has crossed its monthly API usage threshold, set based on your organization's API tier. You will regain access on 2027-01-01 at 00:00 UTC.",
    code: "enforced_spend_limit_reached",
  },
  "plain 429 (rate limit)": { status: 429, type: "rate_limit_error", message: "This request would exceed the rate limit for your organization of 50 requests per minute.", retryAfterMs: "5" },
  "ramp 429": { status: 429, type: "rate_limit_error", message: "Your usage rose too quickly. Please slow down.", code: "ramp_limit_exceeded", retryAfterMs: "5" },
  "529 overloaded": { status: 529, type: "overloaded_error", message: "Overloaded", retryAfterMs: "5" },
  "500 api error": { status: 500, type: "api_error", message: "Internal server error", retryAfterMs: "5" },
  "other 400 (bad request)": { status: 400, type: "invalid_request_error", message: "max_tokens: Field required" },
};
const SPEND: Record<string, "own_limit" | "tier_cap"> = { "spend 400 (own limit)": "own_limit", "spend 400 (workspace limit)": "own_limit", "spend 429 (tier cap)": "tier_cap" };
let answer = "spend 429 (tier cap)";
const answerFor = (s: Shape) =>
  new Response(JSON.stringify({ type: "error", error: { type: s.type, message: s.message, ...(s.code ? { details: { error_code: s.code } } : {}) }, request_id: "req_test" }), {
    status: s.status,
    headers: { "content-type": "application/json", "request-id": "req_test", ...(s.retryAfterMs ? { "retry-after-ms": s.retryAfterMs } : {}) },
  });

// ---------------------------------------------------------------------------------------------------------------------
// The database (PostgREST), as much of it as one reel's run and the failure alert read and write.
// ---------------------------------------------------------------------------------------------------------------------
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const now = new Date().toISOString();
const DOC = {
  id: "doc-1",
  user_id: null,
  ip_hash: "ip-test",
  file_name: "notes.md",
  extracted_text: "A made-up test document about photosynthesis. Plants turn light, water and carbon dioxide into sugar and oxygen. ".repeat(20),
  doc_type: "study",
  sensitive: false,
  language: "English",
  unlocked: false,
  title: "Photosynthesis",
  long_reels: false,
  watermark: false,
  test_mode: false,
  created_at: now,
  updated_at: now,
  paid_reels: 3,
  credit_reels: 3,
  reused_from: null,
  status: "scripting",
};
const SIBLINGS = [1, 2, 3].map((i) => ({ index: i, title: `PART ${i}`, hook: `Hook ${i}.`, section: `Section ${i}` }));
const reelRow = () => ({ id: "reel-2", document_id: "doc-1", ...SIBLINGS[1], status: "pending", attempts: 0, started_at: null, updated_at: now, edit_request: null, script_json: null, audio_paths: null, error: null, error_detail: null });
let failedDocs: { id: string; status: string; error: string; error_detail: string; test_mode: boolean; updated_at: string }[] = [];
const reelPatches: Record<string, unknown>[] = [];
const rpcs: string[] = [];
const jobs: string[] = [];
const emails: { subject: string; text: string; html: string }[] = [];
let apiRequests = 0;

async function database(url: URL, method: string, headers: Headers, body: unknown) {
  const one = (headers.get("accept") ?? "").includes("vnd.pgrst.object");
  const table = url.pathname.replace("/rest/v1/", "");
  const select = url.searchParams.get("select") ?? "";
  if (table.startsWith("rpc/")) {
    rpcs.push(table.slice(4));
    return json(true);
  }
  if (table === "pipeline_timings") return new Response(null, { status: 201 });
  if (table === "app_settings") return json(one ? { pipeline_flags: {} } : [{ pipeline_flags: {} }]);
  if (table === "reels") {
    if (method === "PATCH") {
      reelPatches.push(body as Record<string, unknown>);
      return select ? json(one ? { id: "reel-2" } : [{ id: "reel-2" }]) : new Response(null, { status: 204 });
    }
    if (url.searchParams.get("id")) return json(one ? reelRow() : [reelRow()]);
    if (select.startsWith("index,title")) return json(SIBLINGS);
    return json(one ? null : []);
  }
  if (table === "documents") {
    if (method === "PATCH") return new Response(null, { status: 204 });
    // The failure alert's read of the newest finished uploads.
    if (select.startsWith("id,status,error")) return json(failedDocs);
    // Another document sharing this one's topic (topic-reuse): none.
    if (url.searchParams.get("or")) return json([]);
    return json(one ? DOC : [DOC]);
  }
  return json(one ? null : []);
}

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  const raw = init?.body ?? null;
  const body = typeof raw === "string" && raw ? JSON.parse(raw) : null;
  if (url.host === "api.anthropic.com") {
    apiRequests++;
    return answerFor(SHAPES[answer]);
  }
  if (url.host === "supabase.test") return database(url, method, headers, body);
  if (url.host === "unspool.test" && url.pathname.startsWith("/api/jobs/")) {
    jobs.push(url.pathname.slice("/api/jobs/".length));
    return new Response(null, { status: 202 });
  }
  if (url.host === "api.resend.com") {
    emails.push(body as { subject: string; text: string; html: string });
    return json({ id: "email-test" });
  }
  throw new Error(`unexpected network call in a test: ${url.href}`);
}) as typeof fetch;

// The pipeline's own logging stays out of the way (a reel failing is expected here).
const quiet = { error: console.error, warn: console.warn, info: console.info };
console.error = () => undefined;
console.warn = () => undefined;
console.info = () => undefined;

const { planSpool } = await import("../src/lib/claude.ts");
const { spendLimitError, spendLimitInDetail, SPEND_LIMIT_TITLE, SPEND_LIMIT_REEL_ERROR, SPEND_LIMIT_DOCUMENT_ERROR } = await import("../src/lib/spend-limit.ts");
const { classifyFailure } = await import("../src/lib/ai-status.ts");
const { alertOnFailureStreak } = await import("../src/lib/failure-alert.ts");
const { generateReel } = await import("../src/lib/pipeline.ts");
const { LIMITS } = await import("../src/lib/config.ts");
const { enforceContentRules, ContentBlockedError } = await import("../src/lib/moderation.ts");

/** The error as the pipeline saves it in error_detail (pipeline.ts errorDetail, without the key masking). */
const detailOf = (err: unknown) => {
  const e = err as { name?: string; status?: number; message?: string };
  return `${e?.name ?? "Error"}${e?.status ? ` ${e.status}` : ""}: ${e?.message ?? String(err)}`;
};

const out: string[] = [];
const log = (line: string) => {
  out.push(line);
  quiet.info(line);
};

// ---------------------------------------------------------------------------------------------------------------------
// 1. The SDK's own retries (maxRetries 3 in claude.ts): one request for a spend limit, four for the rest.
// ---------------------------------------------------------------------------------------------------------------------
const text = "A made-up test document. ".repeat(50);
const errors: Record<string, unknown> = {};
for (const [name, shape] of Object.entries(SHAPES)) {
  answer = name;
  apiRequests = 0;
  const t0 = Date.now();
  const err = await planSpool("test.md", text, { noThinking: true }).then(
    () => null,
    (e: unknown) => e,
  );
  errors[name] = err;
  const spend = SPEND[name];
  const want = spend || shape.status === 400 ? 1 : 4;
  log(`  ${name}: ${apiRequests} request(s) in ${Date.now() - t0} ms`);
  check(err !== null, `${name}: the call fails`);
  check(apiRequests === want, `${name}: ${want === 1 ? "sent once, not retried" : "retried by the SDK (1 + 3 retries)"} (got ${apiRequests})`);
  check(spendLimitError(err) === (spend ?? null), `${name}: spendLimitError says ${spend ?? "not a spend limit"} (got ${spendLimitError(err)})`);
  const detail = detailOf(err);
  check(spendLimitInDetail(detail) === (spend ?? null), `${name}: read back from the saved error_detail the same way`);
  check(classifyFailure(detail) === (spend ? "spend_limit" : "other"), `${name}: classifyFailure -> ${spend ? "spend_limit" : "other"} (got ${classifyFailure(detail)})`);
}
// The credit-balance 400 (15 Dec) is still "no_credit", and a key problem still "bad_key".
check(classifyFailure('Error 400: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits."}}') === "no_credit", "credit balance too low: still no_credit");
check(classifyFailure('Error 401: 401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}') === "bad_key", "invalid x-api-key: still bad_key");
// Only an API error's own text counts: a parser's error quoting a document that contains the words never matches.
check(spendLimitInDetail("Error: could not parse page 3: You have reached your specified API usage limits") === null, "the words in a non-API error: not a spend limit");
check(spendLimitError(new Error("You have reached your specified API usage limits")) === null, "a plain Error with the words: not a spend limit");
check(spendLimitError(Object.assign(new Error("429"), { status: 429 })) === null, "a 429 without the error code: not a spend limit");

// ---------------------------------------------------------------------------------------------------------------------
// 2. The owner's alert (2 uploads failed in a row): the right headline and fix, not "Something else is failing".
// ---------------------------------------------------------------------------------------------------------------------
async function alertFor(name: string) {
  const detail = detailOf(errors[name]);
  failedDocs = ["doc-a", "doc-b"].map((id, i) => ({ id, status: "failed", error: "x", error_detail: detail, test_mode: false, updated_at: new Date(Date.now() - i * 1000).toISOString() }));
  emails.length = 0;
  await alertOnFailureStreak("doc-a");
  return emails[0] ?? null;
}
{
  const mail = await alertFor("spend 429 (tier cap)");
  check(Boolean(mail), "tier cap: the owner is emailed");
  check(Boolean(mail?.text.includes(SPEND_LIMIT_TITLE)), `tier cap: the email says "${SPEND_LIMIT_TITLE}"`);
  check(Boolean(mail?.text.includes("monthly spend cap") && mail.text.includes("00:00 UTC on the 1st") && mail.text.includes("platform.claude.com/spending/rate-limits")), "tier cap: ...the tier's monthly cap, when it ends, and the Rate limits page");
  check(!mail?.text.includes("Something else is failing") && !mail?.text.includes("Add credits"), "tier cap: ...not \"Something else is failing\" or \"Add credits\"");
  log(`  tier cap alert: ${mail?.subject} | ${mail?.text.split("\n").find((l) => l.includes(SPEND_LIMIT_TITLE))?.slice(0, 160)}...`);
}
{
  const mail = await alertFor("spend 400 (own limit)");
  check(Boolean(mail?.text.includes(SPEND_LIMIT_TITLE) && mail.text.includes("platform.claude.com/spending/spend-limits")), "own limit: the email says the spend limit was reached, with the Spend limits page");
  check(!mail?.text.includes("Something else is failing"), "own limit: ...not \"Something else is failing\"");
}
{
  const mail = await alertFor("529 overloaded");
  check(Boolean(mail?.text.includes("Something else is failing")) && !mail?.text.includes(SPEND_LIMIT_TITLE), "529 overloaded: the alert stays \"Something else is failing\"");
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. A reel whose writer stops at a spend limit: failed for good with its own message, refunded, never sent again.
//    The others: back in the queue to be tried again, as before, and not refunded.
// ---------------------------------------------------------------------------------------------------------------------
async function reelRun(name: string) {
  answer = name;
  apiRequests = 0;
  reelPatches.length = 0;
  rpcs.length = 0;
  jobs.length = 0;
  await generateReel("reel-2");
  const failed = reelPatches.find((p) => p.status === "failed");
  const forGood = reelPatches.find((p) => p.attempts === LIMITS.maxReelAttempts && !("status" in p));
  const requeued = reelPatches.find((p) => p.status === "pending");
  return { failed, forGood, requeued, refunds: rpcs.filter((r) => r === "refund_reel_credit").length, jobs: [...jobs], requests: apiRequests };
}
for (const name of Object.keys(SPEND)) {
  const r = await reelRun(name);
  log(`  reel, ${name}: ${r.requests} request(s), patches ${JSON.stringify(reelPatches.map((p) => Object.keys(p).join("+")))}, refunds ${r.refunds}, jobs ${r.jobs.length}`);
  check(r.requests === 1, `reel, ${name}: the writer's request is sent once (got ${r.requests})`);
  check(Boolean(r.failed) && !r.requeued, `reel, ${name}: marked failed, not put back in the queue`);
  check(r.failed?.error === SPEND_LIMIT_DOCUMENT_ERROR && r.forGood?.error === SPEND_LIMIT_REEL_ERROR, `reel, ${name}: its message says a limit on our side and that the credit was given back`);
  check(r.forGood?.attempts === LIMITS.maxReelAttempts, `reel, ${name}: attempts used up (${LIMITS.maxReelAttempts}), so neither Retry nor the queue sends it again`);
  check(r.refunds === 1, `reel, ${name}: its credit is given back once (got ${r.refunds})`);
  check(r.jobs.length === 0, `reel, ${name}: no new job sent (got ${r.jobs.join(",") || "none"})`);
}
for (const name of ["plain 429 (rate limit)", "529 overloaded", "500 api error"]) {
  const r = await reelRun(name);
  log(`  reel, ${name}: ${r.requests} request(s), refunds ${r.refunds}, jobs ${r.jobs.join(",") || "none"}`);
  check(r.requests === 4, `reel, ${name}: the SDK still retries (got ${r.requests} requests)`);
  check(Boolean(r.requeued) && !r.failed && r.jobs.join(",") === "reel", `reel, ${name}: put back in the queue and sent again, as before`);
  check(r.refunds === 0, `reel, ${name}: not refunded (it will be tried again)`);
}
{
  // A plain 400 (a bad request) fails the reel as before: not retried, not refunded on its first attempt.
  const r = await reelRun("other 400 (bad request)");
  check(r.requests === 1 && Boolean(r.failed) && !r.forGood && r.refunds === 0 && r.jobs.length === 0, "reel, other 400: failed as before (retry button, attempts and credit kept)");
  check(r.failed?.error !== SPEND_LIMIT_DOCUMENT_ERROR, "reel, other 400: not given the spend-limit message");
}

// ---------------------------------------------------------------------------------------------------------------------
// 4. The content check before each document (moderation.ts) tries 3 times on an error: not at a spend limit.
// ---------------------------------------------------------------------------------------------------------------------
for (const [name, want] of [["spend 400 (own limit)", 1], ["spend 429 (tier cap)", 1], ["plain 429 (rate limit)", 12], ["529 overloaded", 12]] as const) {
  answer = name;
  apiRequests = 0;
  const err = await enforceContentRules("Notes about photosynthesis.", { id: "doc-1", user_id: null, ip_hash: "ip-test" }).then(
    () => null,
    (e: unknown) => e,
  );
  log(`  content check, ${name}: ${apiRequests} request(s)`);
  check(apiRequests === want, `content check, ${name}: ${want === 1 ? "one request, then it stops" : "3 tries of 4 requests, as before"} (got ${apiRequests})`);
  check(Boolean(err) && !(err instanceof ContentBlockedError) && spendLimitError(err) === (SPEND[name] ?? null), `content check, ${name}: fails with the API's own error (never "against the content rules")`);
}

console.error = quiet.error;
console.warn = quiet.warn;
console.info = quiet.info;
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
