import { viewerDTO } from "@/lib/credits";
import { supabaseConfigured } from "@/lib/config";
import { json, notConfigured } from "@/lib/http";
import { buildSpool, listDocuments } from "@/lib/spool";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

/** "All my spools": every document's viewable reels, newest document first. */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  const docs = (await listDocuments(viewer, 20)).filter((d) => d.status !== "failed" && d.status !== "uploading");
  const spools = await Promise.all(docs.map((d) => buildSpool(d, viewer)));
  return json({ spools, viewer: await viewerDTO(viewer) });
}
