import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { makeReelsAhead } from "@/lib/pipeline";
import { adminClient } from "@/lib/supabase/admin";
import { roleIn } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

async function managerOf(ctx: RouteContext<"/api/teams/[id]/spools">) {
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return { err: error(401, "Sign in first.", { code: "auth" }) };
  if ((await roleIn(id, viewer.userId)) !== "manager") return { err: error(403, "Only managers can change the training list.") };
  return { id, userId: viewer.userId };
}

/** A manager adds one of their own spools to the team's training. */
export async function POST(req: Request, ctx: RouteContext<"/api/teams/[id]/spools">) {
  if (!supabaseConfigured) return notConfigured();
  const m = await managerOf(ctx);
  if ("err" in m) return m.err;
  const body = (await req.json().catch(() => null)) as { documentId?: unknown } | null;
  const docId = typeof body?.documentId === "string" ? body.documentId : "";
  const db = adminClient();
  const { data: doc } = await db.from("documents").select("id,user_id").eq("id", docId).maybeSingle<{ id: string; user_id: string | null }>();
  if (!doc || doc.user_id !== m.userId) return error(404, "You can only add spools you made.");
  await db.from("team_spools").upsert({ team_id: m.id, document_id: doc.id, added_by: m.userId }, { onConflict: "team_id,document_id", ignoreDuplicates: true });
  // A team's training has every paid reel made (members watch it in a player that loads once): make any still
  // waiting to be made just in time.
  await makeReelsAhead(doc.id).catch((err) => console.error("[teams] making the training's reels failed", doc.id, err));
  return json({ ok: true });
}

/** A manager takes a spool off the team's training (progress is kept). */
export async function DELETE(req: Request, ctx: RouteContext<"/api/teams/[id]/spools">) {
  if (!supabaseConfigured) return notConfigured();
  const m = await managerOf(ctx);
  if ("err" in m) return m.err;
  const body = (await req.json().catch(() => null)) as { documentId?: unknown } | null;
  if (typeof body?.documentId === "string") await adminClient().from("team_spools").delete().eq("team_id", m.id).eq("document_id", body.documentId);
  return json({ ok: true });
}
