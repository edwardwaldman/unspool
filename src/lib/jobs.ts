import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { siteUrl } from "./config";

// Long-running generation work runs in its own function invocation per job, so a document's
// reels generate in parallel and no single request hits the platform time limit.

export type Job = { name: "process"; documentId: string } | { name: "reel"; reelId: string } | { name: "revoice" };

/**
 * Shared secret for the internal job endpoints: JOB_SECRET, else a key derived from the service role key
 * (so the raw service key never travels in a header). Null when neither is set: the endpoints then
 * refuse every call and dispatch runs jobs inline - never a guessable default.
 */
export function jobSecret(): string | null {
  if (process.env.JOB_SECRET) return process.env.JOB_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return serviceKey ? createHmac("sha256", serviceKey).update("unspool:job-secret").digest("hex") : null;
}

/** Constant-time comparison of a presented secret with the expected one; false if either is missing. */
export function secretMatches(given: string | null | undefined, expected: string | null | undefined) {
  if (!given || !expected) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** True when the request carries the job secret. */
export function isJobRequest(req: Request) {
  return secretMatches(req.headers.get("x-job-secret"), jobSecret());
}

function jobBaseUrl() {
  if (process.env.JOB_BASE_URL) return process.env.JOB_BASE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return siteUrl();
}

/**
 * `inline` (pipeline flag inline_process_start): a document's processing run straight after the response of the request
 * that started it. `ready`: work that request is still finishing for the document (a typed topic's cleaned-up title and
 * reuse keys), which processDocument waits for before it first reads them. In-process only, so it's used only with
 * `inline`: any other dispatch must be sent after that work is done (the caller awaits it first).
 */
type RunOpts = { inline?: boolean; ready?: Promise<unknown> };

async function runInline(job: Job, opts: RunOpts = {}) {
  if (job.name === "revoice") {
    const { repairVoiceless } = await import("./voice-repair");
    await repairVoiceless(20, 240_000);
    return;
  }
  const { processDocument, generateReel } = await import("./pipeline");
  if (job.name === "process") {
    try {
      await processDocument(job.documentId, opts);
    } finally {
      // Kept running to the end in this invocation, however processing ended (it never rejects).
      await opts.ready;
    }
  } else await generateReel(job.reelId);
}

/**
 * Kick off a job in a separate invocation. Falls back to running it after this response.
 * `opts.inline` (pipeline flag inline_process_start, for a document's start only): run it after this response straight
 * away, skipping the request to the job endpoint and that invocation's start-up. The calling route must allow the job's
 * time (maxDuration 300, as the job route does).
 */
export async function dispatch(job: Job, opts: RunOpts = {}) {
  if (opts.inline) {
    after(() => runInline(job, { inline: true, ...(opts.ready ? { ready: opts.ready } : {}) }));
    return;
  }
  const secret = jobSecret();
  if (!secret) {
    after(() => runInline(job));
    return;
  }
  const headers: Record<string, string> = { "Content-Type": "application/json", "x-job-secret": secret };
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) {
    headers["x-vercel-protection-bypass"] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  }
  try {
    const res = await fetch(`${jobBaseUrl()}/api/jobs/${job.name}`, {
      method: "POST",
      headers,
      body: JSON.stringify(job),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status !== 202) throw new Error(`job endpoint returned ${res.status}`);
  } catch (err) {
    console.warn(`[jobs] dispatch of ${job.name} failed, running inline:`, err);
    after(() => runInline(job));
  }
}
