import { loadDocument } from "@/lib/access";
import { MAX_REELS, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { makeReelsAhead } from "@/lib/pipeline";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * The viewer is on reel `index` of their document: send off the paid reels just ahead of it that are still waiting
 * (just-in-time reels, src/lib/pipeline.ts reelsWaiting). Only for the document's own viewer; never pays for anything.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { index?: unknown } | null;
  const index = typeof body?.index === "number" && Number.isInteger(body.index) && body.index >= 1 && body.index <= MAX_REELS ? body.index : null;
  if (!index) return error(400, "bad reel");
  const viewer = await getViewer();
  const doc = await loadDocument(id, viewer);
  if (!doc) return error(404, "Not found");
  const queued = await makeReelsAhead(doc.id, index).catch((err) => {
    console.error("[ahead] making the next reels failed", doc.id, err);
    return 0;
  });
  return json({ ok: true, queued });
}
