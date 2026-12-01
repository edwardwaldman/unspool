import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { claimUsage } from "@/lib/usage";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Join a team with its code (from the manager's invite link). */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "") : "";
  if (code.length !== 6) return error(400, "Team codes are 6 digits.");
  // 20 tries a day per account: enough for typos, far too few to guess a code.
  const allowed = await claimUsage({ kind: "team_join", scope: "user", limit: 20, userId: viewer.userId });
  // Fails closed: a database hiccup must not lift the guessing limit.
  if (allowed === null) return error(503, "Joining is briefly unavailable. Try again in a minute.");
  if (!allowed) return error(429, "Too many tries today. Ask your manager for the invite link.");
  const db = adminClient();
  const { data: team } = await db.from("teams").select("id,name").eq("join_code", code).maybeSingle<{ id: string; name: string }>();
  if (!team) return error(404, "No team has that code. Check it with your manager.");
  const { count } = await db.from("team_members").select("user_id", { count: "exact", head: true }).eq("team_id", team.id);
  if ((count ?? 0) >= 500) return error(400, "This team is full.");
  await db.from("team_members").upsert({ team_id: team.id, user_id: viewer.userId, role: "member" }, { onConflict: "team_id,user_id", ignoreDuplicates: true });
  return json({ id: team.id, name: team.name });
}
