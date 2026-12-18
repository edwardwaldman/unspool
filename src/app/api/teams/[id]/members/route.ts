import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { roleIn, rotateJoinCode } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * Leave a team yourself, or (managers) remove someone. The team's owner can't be removed. Removing someone also
 * changes the team's code: they still had the old link and could have walked straight back in.
 */
export async function DELETE(req: Request, ctx: RouteContext<"/api/teams/[id]/members">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  // Who's asking comes first: someone outside the team learns nothing about it (not even that it exists).
  const role = await roleIn(id, viewer.userId);
  if (!role) return error(404, "Not found");
  const body = (await req.json().catch(() => null)) as { userId?: unknown } | null;
  const target = typeof body?.userId === "string" ? body.userId : viewer.userId;
  if (target !== viewer.userId && role !== "manager") return error(403, "Only managers can remove people.");
  const db = adminClient();
  const { data: team } = await db.from("teams").select("owner_id").eq("id", id).maybeSingle<{ owner_id: string }>();
  if (!team) return error(404, "Not found");
  if (target === team.owner_id) return error(400, "The team's owner can't be removed.");
  const { error: err } = await db.from("team_members").delete().eq("team_id", id).eq("user_id", target);
  if (err) return error(500, "Couldn't do that. Try again.");
  if (target === viewer.userId) return json({ ok: true, newCode: false });
  // The new code is what keeps them out: say so when it couldn't be changed (it always said it had been), so the
  // manager makes a new link by hand instead of believing the old one is dead.
  const newCode = await rotateJoinCode(id);
  return json({ ok: true, newCode, ...(newCode ? {} : { warning: "Removed, but the invite link didn't change. Press “Make a new link” so they can't rejoin with the old one." }) });
}
