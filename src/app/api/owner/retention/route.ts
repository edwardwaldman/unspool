import { error, json } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { retentionReport, retentionWeeks } from "@/lib/retention-data";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

// The owner page /owner/retention: cohort retention, the activation funnel and the revenue cohort, as counts only.
// Owner only, Face ID unlocked, like the experiments page; anyone else gets the same 404 as a missing route.

/** ?weeks=1..12 (default 8): how many weekly cohorts to read. */
export async function GET(req: Request) {
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });
  const report = await retentionReport(retentionWeeks(new URL(req.url).searchParams.get("weeks")));
  return json(report, { headers: { "Cache-Control": "private, no-store" } });
}
