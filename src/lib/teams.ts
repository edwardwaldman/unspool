import "server-only";
import { randomBytes } from "node:crypto";
import { adminClient } from "./supabase/admin";

// Unspool for Teams, version 1. A team has one owner (a manager), members who join with a link, a list of training
// spools (documents the managers made), and each member's progress (public.reel_progress). Every check here is
// server side; the tables have no public access.

export type Role = "manager" | "member";
export type TeamRow = { id: string; name: string; owner_id: string; join_code: string; created_at: string };

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

/** An 8-character join code, easy to read out loud. */
export function newJoinCode() {
  const b = randomBytes(8);
  return Array.from(b, (x) => CODE_CHARS[x % CODE_CHARS.length]).join("");
}

/** Starting a team is for enterprise accounts (profiles.teams_enabled) and the owner; everyone else joins by invite link. */
export function canCreateTeams(viewer: { ownerUnlimited: boolean; profile: { teams_enabled?: boolean } | null }) {
  return viewer.ownerUnlimited || Boolean(viewer.profile?.teams_enabled);
}

export async function roleIn(teamId: string, userId: string): Promise<Role | null> {
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return null;
  const { data } = await adminClient().from("team_members").select("role").eq("team_id", teamId).eq("user_id", userId).maybeSingle<{ role: Role }>();
  return data?.role ?? null;
}

export async function myTeams(userId: string) {
  const db = adminClient();
  const { data: rows } = await db.from("team_members").select("team_id,role").eq("user_id", userId);
  if (!rows?.length) return [];
  const ids = rows.map((r) => r.team_id as string);
  const [{ data: teams }, { data: counts }] = await Promise.all([
    db.from("teams").select("id,name,join_code,created_at").in("id", ids),
    db.from("team_members").select("team_id").in("team_id", ids),
  ]);
  return (teams ?? []).map((t) => {
    const role = rows.find((r) => r.team_id === t.id)!.role as Role;
    return { id: t.id as string, name: t.name as string, role, joinCode: role === "manager" ? (t.join_code as string) : null, members: (counts ?? []).filter((c) => c.team_id === t.id).length };
  });
}

/** May this person watch this document through one of their teams? */
export async function teamCanWatch(userId: string, documentId: string, teamId?: string) {
  const db = adminClient();
  let q = db.from("team_spools").select("team_id").eq("document_id", documentId);
  if (teamId) q = q.eq("team_id", teamId);
  const { data: shared } = await q;
  if (!shared?.length) return false;
  const { count } = await db
    .from("team_members")
    .select("team_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("team_id", shared.map((s) => s.team_id as string));
  return Boolean(count);
}

/** "jo***@gmail.com": managers see who's who without every address spelled out on screen. */
export function maskEmail(e: string | null | undefined) {
  if (!e) return "Someone";
  return e.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2");
}
