import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { referralArm, referralSettings, referralSummary } from "@/lib/referral";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * The signed-in account's invite link and how it's going (the Studio's invite card). `{ enabled: false }` while
 * referrals are off, answered from the cached switch before anything else, since every Studio visit asks; and for the
 * referrals A/B test's control arm (card 14), whose exposure is logged here like the test arm's. `fresh`: the exposure
 * was logged just now, for the visit log's "exp" event.
 */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  if (!(await referralSettings()).enabled) return json({ enabled: false });
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Not signed in");
  const arm = await referralArm(viewer);
  const headers = { "Cache-Control": "no-store" };
  if (!arm.show) return json({ enabled: false, fresh: arm.fresh }, { headers });
  return json({ ...(await referralSummary(viewer.userId)), fresh: arm.fresh }, { headers });
}
