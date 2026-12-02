import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { canCreateTeams, myTeams, newJoinCode } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** The teams this account is in. */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  return json({ teams: await myTeams(viewer.userId) });
}

/** Make a team; its maker is its first manager. */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  if (!canCreateTeams(viewer)) return error(403, "Teams are part of Unspool for Teams. Request a demo, or join with your manager's invite link.", { code: "teams_enterprise" });
  const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  if (!name) return error(400, "Give your team a name.");
  const db = adminClient();
  const { count } = await db.from("teams").select("id", { count: "exact", head: true }).eq("owner_id", viewer.userId);
  if ((count ?? 0) >= 5) return error(400, "You can run up to 5 teams.");
  for (let i = 0; i < 4; i++) {
    // The 5-team cap is checked again by a trigger that locks the owner, so parallel requests can't pass it.
    const { data: team, error: err } = await db.from("teams").insert({ name, owner_id: viewer.userId, join_code: newJoinCode() }).select("id").single();
    if (err?.code === "23505") continue; // join code taken: try another
    if (err?.message?.includes("team_limit")) return error(400, "You can run up to 5 teams.");
    if (err || !team) return error(500, "Couldn't make the team. Try again.");
    const { error: memberErr } = await db.from("team_members").insert({ team_id: team.id, user_id: viewer.userId, role: "manager" });
    if (memberErr) {
      await db.from("teams").delete().eq("id", team.id);
      return error(500, "Couldn't make the team. Try again.");
    }
    return json({ id: team.id });
  }
  return error(500, "Couldn't make the team. Try again.");
}
