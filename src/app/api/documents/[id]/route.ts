import { viewerDTO } from "@/lib/credits";
import { loadDocument } from "@/lib/access";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { buildSpool, deleteDocument, spoolVersion } from "@/lib/spool";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

export async function GET(req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  // A warm-up from the uploader (warmUploads in upload-store.ts): the loading screen's first fetch then lands on a
  // running instance. Nothing is read.
  if (id === "warm") return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  // Polls (use-spool) send back the version they were last given (`v`), and `viewer=1` when the viewer is due again.
  const params = new URL(req.url).searchParams;
  const sent = params.get("v");
  const viewer = await getViewer();
  // When it's wanted, the viewer (usage meter) is read side by side with the spool, not after it. Awaited below; the
  // no-op catch only keeps a 404, returned before that, from leaving a failure unhandled.
  const viewerOut = !sent || params.get("viewer") === "1" ? viewerDTO(viewer) : null;
  viewerOut?.catch(() => undefined);
  const doc = await loadDocument(id, viewer, { ownerMayView: true });
  if (!doc) return error(404, "Not found");
  // reuseLinks: links signed in the last 10 minutes are handed out again; this page renews them (use-spool).
  const spool = await buildSpool(doc, viewer, { heal: true, reuseLinks: true });
  const v = spoolVersion(spool);
  // Nothing changed since that version: say so in a few bytes, instead of every reel and every link again.
  if (sent === v) return json({ unchanged: true, v, ...(viewerOut ? { viewer: await viewerOut } : {}) });
  return json({ spool, viewer: await (viewerOut ?? viewerDTO(viewer)), v });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  const doc = await loadDocument(id, viewer);
  if (!doc) return error(404, "Not found");
  // The queue's Remove (?queued=1) only removes an upload still waiting in the queue: a Studio that hadn't caught up
  // (started from another tab or device meanwhile) could otherwise delete one that was being made.
  if (new URL(req.url).searchParams.get("queued") === "1" && doc.status !== "queued") {
    return error(409, "That upload isn't waiting in your queue any more.", { code: "not_queued" });
  }
  await deleteDocument(doc);
  return json({ ok: true });
}
