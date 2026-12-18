import { supabaseConfigured } from "@/lib/config";
import { resolveExperiments } from "@/lib/experiments";
import { CONTROL, isExperimentKey, plusWeekCents } from "@/lib/experiments-shared";
import { json } from "@/lib/http";
import { claimRate } from "@/lib/rate";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * This visitor's A/B test arms, for pages that show something a test changes (/pricing, plan lists, the paywall).
 * POST { keys }: also logs the first exposure to those tests (once per visitor); `fresh` lists the ones logged now so
 * the page adds an "exp" event to the visit log. Prices here are display only: the checkout reads the arm itself.
 */
async function handle(keys: unknown) {
  const asked = Array.isArray(keys) ? keys.filter(isExperimentKey) : [];
  if (!supabaseConfigured) return json({ variants: CONTROL, plusWeekCents: plusWeekCents("control"), fresh: [] });
  // Logging a first exposure is a write anyone can ask for, with a new visitor id on every call without the cookie: a
  // network gets 240 logging calls an hour (as /api/track), so a script can't fill a test's arms with visitors who never
  // came. Past that the arms are still answered (the page needs them), just not logged. Asked alongside the viewer, so
  // the price spots waiting on this answer don't wait for one more round trip.
  const [viewer, allowed] = await Promise.all([getViewer(), asked.length ? clientIpHash().then((ip) => claimRate(`exp:${ip}`, 240, 3600)) : null]);
  const record = allowed === true ? asked : [];
  const { variants, fresh, preview } = await resolveExperiments(viewer, { record, createVisitor: true });
  return json({ variants, plusWeekCents: plusWeekCents(variants.price_week), fresh, preview }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  return handle([]);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { keys?: unknown };
  return handle(body.keys);
}
