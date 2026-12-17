import { viewerDTO } from "@/lib/credits";
import { loadDocument } from "@/lib/access";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { buildSpool, deleteDocument } from "@/lib/spool";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

export async function GET(_req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  // A warm-up from the uploader (warmUploads in upload-store.ts): the loading screen's first fetch then lands on a
  // running instance. Nothing is read.
  if (id === "warm") return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const viewer = await getViewer();
  const doc = await loadDocument(id, viewer, { ownerMayView: true });
  if (!doc) return error(404, "Not found");
  const spool = await buildSpool(doc, viewer, { heal: true });
  return json({ spool, viewer: await viewerDTO(viewer) });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  const doc = await loadDocument(id, viewer);
  if (!doc) return error(404, "Not found");
  await deleteDocument(doc);
  return json({ ok: true });
}
