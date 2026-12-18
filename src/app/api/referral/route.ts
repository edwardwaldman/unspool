import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { referralSettings, referralSummary } from "@/lib/referral";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * The signed-in account's invite link and how it's going (the Studio's invite card). `{ enabled: false }` while
 * referrals are off, answered from the cached switch before anything else, since every Studio visit asks.
 */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  if (!(await referralSettings()).enabled) return json({ enabled: false });
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Not signed in");
  return json(await referralSummary(viewer.userId));
}
