import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { fetchLinkVideo, LinkError } from "@/lib/reel-maker/fetch-link";
import { MediaError } from "@/lib/reel-maker/media";
import { analyzeClip, isClipId, newClipId, renderClip, saveSource, sourceLink, sourceUploadLink } from "@/lib/reel-maker/store";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// A render runs ffmpeg in this function (a 15 s clip takes well under a minute).
export const maxDuration = 300;

/**
 * Owner-only: the before/after reel maker (/owner/reel-maker). One POST with an action:
 * - link {url}: download a TikTok or Instagram video, store it, read it, and return a first edit
 * - upload {}: a one-time link to upload a file to (the fallback when a link can't be downloaded)
 * - analyze {id}: read an uploaded clip and return a first edit
 * - open {id}: a fresh link to play a stored clip (reopening a saved edit)
 * - render {id, spec}: make the MP4
 * Anyone but the owner gets a 404, as if it didn't exist.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") return error(400, "Missing action");
  try {
    switch (body.action) {
      case "link": {
        if (typeof body.url !== "string" || body.url.length > 2000) return error(400, "Paste a TikTok or Instagram link.");
        const got = await fetchLinkVideo(body.url, req.signal);
        const id = newClipId();
        await saveSource(id, got.mp4);
        const { clip, spec } = await analyzeClip(id, { source: got.kind, sourceUrl: got.finalUrl }, startSpec(body.spec));
        return json({ clip, spec, sourceUrl: await sourceLink(id), title: got.title, author: got.author });
      }
      case "upload": {
        const id = newClipId();
        return json({ id, ...(await sourceUploadLink(id)) });
      }
      case "analyze": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        const { clip, spec } = await analyzeClip(body.id, { source: "upload" }, startSpec(body.spec));
        return json({ clip, spec, sourceUrl: await sourceLink(body.id) });
      }
      case "open": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        return json({ sourceUrl: await sourceLink(body.id) });
      }
      case "render": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        return json(await renderClip(body.id, body.spec, req.signal));
      }
      default:
        return error(400, "Unknown action");
    }
  } catch (err) {
    if (err instanceof LinkError || err instanceof MediaError) return error(422, err.message);
    console.error("[reel-maker]", body.action, err);
    return error(500, "Something went wrong on the server. Try again.");
  }
}

/** The caption texts to start from (the last ones used), so a new clip keeps them. */
function startSpec(raw: unknown) {
  if (!raw || typeof raw !== "object") return {};
  const s = raw as Record<string, unknown>;
  const out: { before?: string; after?: string; textSize?: number } = {};
  if (typeof s.before === "string") out.before = s.before.slice(0, 200);
  if (typeof s.after === "string") out.after = s.after.slice(0, 200);
  if (typeof s.textSize === "number" && s.textSize >= 20 && s.textSize <= 110) out.textSize = Math.round(s.textSize);
  return out;
}
