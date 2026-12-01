import { supabaseConfigured } from "@/lib/config";
import { json } from "@/lib/http";
import { entitlementFor, topupBalance } from "@/lib/credits";
import { appSettings } from "@/lib/settings";
import { freeDocumentUsed } from "@/lib/usage";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Whether to show the "you've used your free document" banner. */
export async function GET() {
  if (!supabaseConfigured) return json({ used: false });
  const viewer = await getViewer();
  if (!viewer.userId || viewer.subscribed || viewer.ownerUnlimited) return json({ used: false });
  if ((await appSettings()).openAccess) return json({ used: false });
  // Bought credits left: uploads use them and start straight away, so "new uploads wait in your queue" was wrong.
  if ((await topupBalance(entitlementFor(viewer.profile).subject)) > 0) return json({ used: false });
  return json({ used: await freeDocumentUsed(viewer.userId) });
}
