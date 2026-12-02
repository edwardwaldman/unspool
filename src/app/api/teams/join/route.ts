import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { activeTeams, cleanJoinCode } from "@/lib/teams";
import { claimUsage } from "@/lib/usage";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

const TEAM_CAP = 500;

/**
 * Join a team with its code (from the manager's invite link or typed in). `preview: true` only names the team, so the
 * invite page can ask "Join <team>?" before anything is shared with its managers. Both count as a try.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { code?: unknown; preview?: unknown } | null;
  const code = cleanJoinCode(body?.code);
  if (!code) return error(400, "That isn't a team code. Codes are 10 letters and numbers.");
  // 20 tries a day per account AND per network, so making more accounts doesn't buy more guesses.
  const allowed = await claimUsage({ kind: "team_join", scope: "user_or_ip", limit: 20, userId: viewer.userId, ipHash: await clientIpHash() });
  // Fails closed: a database hiccup must not lift the guessing limit.
  if (allowed === null) return error(503, "Joining is briefly unavailable. Try again in a minute.");
  if (!allowed) return error(429, "Too many tries today. Ask your manager for the invite link.");
  const db = adminClient();
  const { data: team } = await db.from("teams").select("id,name").eq("join_code", code).maybeSingle<{ id: string; name: string }>();
  if (!team || !(await activeTeams([team.id])).has(team.id)) return error(404, "No team has that code. Check it with your manager.");
  if (body?.preview === true) return json({ name: team.name });
  // The 500 cap is enforced again by a trigger that locks the team, so joins racing each other can't pass it.
  const { error: err } = await db.from("team_members").upsert({ team_id: team.id, user_id: viewer.userId, role: "member" }, { onConflict: "team_id,user_id", ignoreDuplicates: true });
  if (err?.message?.includes("team_full")) return error(400, `This team is full (${TEAM_CAP} people).`);
  if (err) return error(500, "Couldn't join the team. Try again.");
  return json({ id: team.id, name: team.name });
}
