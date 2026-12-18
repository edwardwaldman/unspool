import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { activeTeams, cleanJoinCode } from "@/lib/teams";
import { claimUsage } from "@/lib/usage";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

const TEAM_CAP = 500;
/** Wrong codes a day per account AND per network (so making more accounts doesn't buy more guesses). */
const WRONG_CODES_PER_DAY = 20;
const PAUSED = "Too many wrong team codes were tried from this account or network today. Try again later, or ask your manager to check the code.";
const UNAVAILABLE = "Joining is briefly unavailable. Try again in a minute.";

/**
 * Join a team with its code (from the manager's invite link or typed in). `preview: true` only names the team, so the
 * invite page can ask "Join <team>?" before anything is shared with its managers.
 *
 * Only a code that matches no team counts as a try. Every preview and join used to count, against the account and its
 * whole network: one office or restaurant wifi ran out after 10 people had opened the invite link (a preview and a
 * join each), and everyone after them saw "Too many tries" on the link itself for a day. Once 20 wrong codes have come
 * from an account or network, it can't look up any code (right or wrong) until the day's tries age out: if right codes
 * still went through, a guesser over the limit would learn which codes are right from the answer alone.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { code?: unknown; preview?: unknown } | null;
  const code = cleanJoinCode(body?.code);
  if (!code) return error(400, "That isn't a team code. Codes are 10 letters and numbers.");
  const db = adminClient();
  const ipHash = await clientIpHash();
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  // Fails closed: a database hiccup must not lift the guessing limit.
  const { count: wrong, error: countErr } = await db
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("kind", "team_join")
    .gt("created_at", since)
    .or(`user_id.eq.${viewer.userId},ip_hash.eq.${ipHash}`);
  if (countErr || typeof wrong !== "number") return error(503, UNAVAILABLE);
  if (wrong >= WRONG_CODES_PER_DAY) return error(429, PAUSED);
  const { data: team, error: lookupErr } = await db.from("teams").select("id,name").eq("join_code", code).maybeSingle<{ id: string; name: string }>();
  if (lookupErr) return error(503, UNAVAILABLE);
  if (!team || !(await activeTeams([team.id])).has(team.id)) {
    // A wrong code: this is the try that counts (claim_usage also refuses it when parallel guesses got past the count).
    const allowed = await claimUsage({ kind: "team_join", scope: "user_or_ip", limit: WRONG_CODES_PER_DAY, userId: viewer.userId, ipHash });
    if (allowed === null) return error(503, UNAVAILABLE);
    if (!allowed) return error(429, PAUSED);
    return error(404, "No team has that code. Check it with your manager.");
  }
  if (body?.preview === true) return json({ name: team.name });
  // The 500 cap is enforced again by a trigger that locks the team, so joins racing each other can't pass it.
  const { error: err } = await db.from("team_members").upsert({ team_id: team.id, user_id: viewer.userId, role: "member" }, { onConflict: "team_id,user_id", ignoreDuplicates: true });
  if (err?.message?.includes("team_full")) return error(400, `This team is full (${TEAM_CAP} people).`);
  if (err) return error(500, "Couldn't join the team. Try again.");
  return json({ id: team.id, name: team.name });
}
