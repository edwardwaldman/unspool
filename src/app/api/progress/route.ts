import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { teamCanWatch } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * A signed-in person watched a reel (and maybe answered its quiz): saved for Teams progress. Only for reels they can
 * see (their own document, or one shared with a team they're in). Whether the answer is right is worked out here.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return json({ ok: false });
  const body = (await req.json().catch(() => null)) as { reelId?: unknown; answer?: unknown } | null;
  const reelId = typeof body?.reelId === "string" && /^[0-9a-f-]{36}$/i.test(body.reelId) ? body.reelId : null;
  if (!reelId) return error(400, "bad reel");
  const db = adminClient();
  const { data: reel } = await db
    .from("reels")
    .select("id,document_id,status,quiz_answer:script_json->quiz->answer")
    .eq("id", reelId)
    .maybeSingle<{ id: string; document_id: string; status: string; quiz_answer: number | null }>();
  // Only a reel that exists to be watched counts (a pending or failed one would pad the manager's progress view).
  if (!reel || reel.status !== "ready") return error(404, "Not found");
  const { data: doc } = await db.from("documents").select("user_id").eq("id", reel.document_id).maybeSingle<{ user_id: string | null }>();
  const allowed = doc?.user_id === viewer.userId || (await teamCanWatch(viewer.userId, reel.document_id));
  if (!allowed) return error(404, "Not found");
  const answer = typeof body?.answer === "number" && Number.isInteger(body.answer) && body.answer >= 0 && body.answer < 8 ? body.answer : null;
  const row: Record<string, unknown> = { user_id: viewer.userId, reel_id: reel.id, document_id: reel.document_id, updated_at: new Date().toISOString() };
  // The first answer is the one that counts: answering again (after seeing which choice was right) used to
  // overwrite it, so every quiz could be turned into a "right" in the manager's view.
  const { data: before } = await db.from("reel_progress").select("quiz_answer").eq("user_id", viewer.userId).eq("reel_id", reel.id).maybeSingle<{ quiz_answer: number | null }>();
  if (answer !== null && before?.quiz_answer == null) Object.assign(row, { quiz_answer: answer, quiz_correct: typeof reel.quiz_answer === "number" ? answer === reel.quiz_answer : null });
  await db.from("reel_progress").upsert(row, { onConflict: "user_id,reel_id" });
  return json({ ok: true });
}
