import { loadDocument } from "@/lib/access";
import { MAX_REELS, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { makeReelsAhead } from "@/lib/pipeline";
import { limitPaidWork } from "@/lib/rate-guard";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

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
  // Sends only reels already paid for, so a rate check that can't be made lets it through.
  const [doc, limit] = await Promise.all([loadDocument(id, viewer), limitPaidWork("ahead", viewer, await clientIpHash(), { failOpen: true })]);
  if (!doc) return error(404, "Not found");
  if (!limit.ok) return error(limit.status, limit.message, { code: "slow_down" });
  const queued = await makeReelsAhead(doc.id, index).catch((err) => {
    console.error("[ahead] making the next reels failed", doc.id, err);
    return 0;
  });
  return json({ ok: true, queued });
}
