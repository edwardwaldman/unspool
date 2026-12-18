import { freeReelLimit, loadDocument } from "@/lib/access";
import { LIMITS, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { dispatch } from "@/lib/jobs";
import { makeReelsAhead } from "@/lib/pipeline";
import { limitPaidWork } from "@/lib/rate-guard";
import { adminClient } from "@/lib/supabase/admin";
import { claimUsage } from "@/lib/usage";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

export async function POST(_req: Request, ctx: RouteContext<"/api/documents/[id]/retry">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  const doc = await loadDocument(id, viewer);
  if (!doc) return error(404, "Not found");
  const db = adminClient();

  const { data } = await db.from("reels").select("id,index,status,attempts,started_at,error").eq("document_id", id);
  const reels = (data ?? []) as { id: string; index: number; status: string; attempts: number; started_at: string | null; error: string | null }[];
  // Re-plan only a document that failed before it had a plan, and only for a failure retrying can fix: an unreadable
  // file, a content-rules block or an upload that never arrived (its upload was given back) fails the same way again.
  const reprocess = doc.status === "failed" && reels.length === 0;
  if (reprocess && doc.no_retry) return error(409, "This file can't be made into reels. Try uploading a different file.", { code: "retry_limit" });
  // Re-queue reels the viewer can play (reel 1 plus any dripped free reels, or all when unlocked), and
  // only while they have generation attempts left, so a reel that keeps failing can't be retried forever.
  const { playable } = freeReelLimit(doc, viewer, { reelRows: reels.length });
  const failed = reels.filter((r) => r.status === "failed" && r.index <= playable);
  // A reel stopped a moment ago may still be finishing the step it was on (the job checks for a stop between steps):
  // starting it again straight away would pay for that step twice, so stop/retry/stop/retry can't multiply the cost.
  const busy = (r: { started_at: string | null; error: string | null }) =>
    Boolean(r.error?.startsWith("Stopped")) && Boolean(r.started_at) && Date.now() - Date.parse(r.started_at!) < 2 * 60e3;
  const failedToRun = failed.filter((r) => r.attempts < LIMITS.maxReelAttempts && !busy(r));
  const pendingPlayable = reels.filter((r) => r.status === "pending" && r.index <= playable);
  const toRun = [...failedToRun, ...pendingPlayable];
  if (!reprocess && !toRun.length) {
    if (failed.some(busy)) return error(429, "That reel is still finishing up. Try again in a few minutes.", { code: "slow_down" });
    if (failed.length) return error(429, "This reel couldn't be made. Try uploading the document again.", { code: "retry_limit" });
    return json({ ok: true });
  }

  // Every retry that does work costs model/TTS calls: capped per viewer and per network (across documents), and per
  // document per day.
  const ipHash = await clientIpHash();
  const limit = await limitPaidWork("retry", viewer, ipHash);
  if (!limit.ok) return error(limit.status, limit.message, { code: "slow_down" });
  const allowed = await claimUsage({
    kind: "retry",
    scope: "document",
    limit: viewer.ownerUnlimited ? 1_000_000 : LIMITS.retriesPerDocumentPerDay,
    userId: viewer.userId,
    ipHash,
    documentId: id,
  });
  if (allowed === null) return error(503, "Retrying is briefly unavailable. Try again in a minute.");
  if (!allowed) return error(429, "Too many retries for this document today. Try again tomorrow.", { code: "limit" });

  if (reprocess) {
    await dispatch({ name: "process", documentId: id });
    return json({ ok: true });
  }
  if (doc.status === "failed") {
    await db.from("documents").update({ status: "scripting", error: null }).eq("id", id).eq("status", "failed");
  } else if (doc.status === "ready" && failedToRun.length) {
    // Being made again: a settled document left "ready" with a reel generating was never looked after.
    await db.from("documents").update({ status: "scripting" }).eq("id", id).eq("status", "ready");
  }
  // A pending reel 1 is sent straight away (the queue never sends reel 1: it's the one being waited on).
  for (const r of [...failedToRun, ...pendingPlayable.filter((p) => p.index === 1)]) await dispatch({ name: "reel", reelId: r.id });
  // Later pending reels go through the normal queue: a few at a time, and paid reels the viewer isn't near yet keep
  // waiting (just-in-time reels) instead of all being sent at once.
  if (pendingPlayable.some((p) => p.index > 1)) await makeReelsAhead(id).catch((err) => console.error("[retry] queueing pending reels failed", id, err));
  return json({ ok: true });
}
