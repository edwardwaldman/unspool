import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { startQueued } from "@/lib/queue";
import { limitPaidWork } from "@/lib/rate-guard";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

/** The Ready button on a queued upload: start making it now, if its turn has come (src/lib/queue.ts). */
export async function POST(_req: Request, ctx: RouteContext<"/api/documents/[id]/make">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const limit = await limitPaidWork("make", viewer, await clientIpHash());
  if (!limit.ok) return error(limit.status, limit.message, { code: "slow_down" });
  const res = await startQueued(viewer, id);
  return res.ok ? json({ ok: true }) : error(409, res.error);
}
