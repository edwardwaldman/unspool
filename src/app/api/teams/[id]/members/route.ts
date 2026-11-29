import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { roleIn } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Leave a team yourself, or (managers) remove someone. The team's owner can't be removed. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/teams/[id]/members">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { userId?: unknown } | null;
  const target = typeof body?.userId === "string" ? body.userId : viewer.userId;
  const db = adminClient();
  const { data: team } = await db.from("teams").select("owner_id").eq("id", id).maybeSingle<{ owner_id: string }>();
  if (!team) return error(404, "Not found");
  if (target === team.owner_id) return error(400, "The team's owner can't be removed.");
  if (target !== viewer.userId && (await roleIn(id, viewer.userId)) !== "manager") return error(403, "Only managers can remove people.");
  await db.from("team_members").delete().eq("team_id", id).eq("user_id", target);
  return json({ ok: true });
}
