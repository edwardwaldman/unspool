import { supabaseConfigured } from "@/lib/config";
import { resolveExperiments } from "@/lib/experiments";
import { CONTROL, isExperimentKey, plusWeekCents } from "@/lib/experiments-shared";
import { json } from "@/lib/http";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * This visitor's A/B test arms, for pages that show something a test changes (/pricing, plan lists, the paywall).
 * POST { keys }: also logs the first exposure to those tests (once per visitor); `fresh` lists the ones logged now so
 * the page adds an "exp" event to the visit log. Prices here are display only: the checkout reads the arm itself.
 */
async function handle(keys: unknown) {
  const record = Array.isArray(keys) ? keys.filter(isExperimentKey) : [];
  if (!supabaseConfigured) return json({ variants: CONTROL, plusWeekCents: plusWeekCents("control"), fresh: [] });
  const viewer = await getViewer();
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
