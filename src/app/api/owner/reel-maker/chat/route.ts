import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { chatEdit } from "@/lib/reel-maker/chat";
import { cleanSpec, videoRect, type ChatTurn, type ClipInfo } from "@/lib/reel-maker/spec";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Owner-only: one turn of the reel maker's chat. Takes the conversation, the edit and the clip's facts. */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });
  if (!process.env.ANTHROPIC_API_KEY) return error(503, "The chat needs ANTHROPIC_API_KEY.");
  const body = (await req.json().catch(() => null)) as { turns?: unknown; spec?: unknown; clip?: unknown } | null;
  const turns = Array.isArray(body?.turns)
    ? (body.turns as unknown[])
        .filter((t): t is ChatTurn => !!t && typeof t === "object" && ((t as ChatTurn).role === "user" || (t as ChatTurn).role === "assistant") && typeof (t as ChatTurn).text === "string")
        .slice(-16)
    : [];
  const c = body?.clip as Partial<ClipInfo> | undefined;
  if (!turns.length || !c || typeof c.duration !== "number" || typeof c.width !== "number" || typeof c.height !== "number") return error(400, "Missing the chat or the clip");
  const clip: ClipInfo = {
    id: String(c.id ?? ""),
    duration: Math.min(Math.max(c.duration, 0), 600),
    width: c.width,
    height: c.height,
    fps: Number(c.fps) || 30,
    hasAudio: Boolean(c.hasAudio),
    cuts: Array.isArray(c.cuts) ? c.cuts.filter((n): n is number => typeof n === "number").slice(0, 200) : [],
    suggestedSwitch: Number(c.suggestedSwitch) || 0,
    switchWhy: String(c.switchWhy ?? "").slice(0, 200),
    captionBox: c.captionBox && typeof c.captionBox === "object" ? c.captionBox : null,
    captionText: [],
    source: c.source === "tiktok" || c.source === "instagram" ? c.source : "upload",
  };
  try {
    const out = await chatEdit({ turns, spec: cleanSpec(body?.spec, clip.duration), clip, clipRect: videoRect(clip.width, clip.height) }, req.signal);
    return json(out);
  } catch (err) {
    console.error("[reel-maker] chat failed", err);
    return error(502, "The chat couldn't answer just now. Try again.");
  }
}
