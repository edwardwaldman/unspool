import "server-only";
import { randomInt } from "node:crypto";
import { isOwnerEmail } from "./owner";
import { adminClient } from "./supabase/admin";

// Unspool for Teams, version 1. A team has one owner (a manager), members who join with a link, a list of training
// spools (documents the managers made), and each member's progress (public.reel_progress). Every check here is
// server side; the tables have no public access.

export type Role = "manager" | "member";
export type TeamRow = { id: string; name: string; owner_id: string; join_code: string; created_at: string };

/** Letters and digits that can't be misread (no 0/O, 1/I/L). */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_LENGTH = 10;

/**
 * A 10-character join code (about 8 x 10^14 possibilities). The old 6-digit codes had a million: with a limit of 20
 * tries per account, a few hundred free accounts could find a team. These can't be guessed at any rate.
 */
export function newJoinCode() {
  let out = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) out += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  return out;
}

/** Give a team a fresh code, so links and codes handed out before stop working. */
export async function rotateJoinCode(teamId: string) {
  const db = adminClient();
  for (let i = 0; i < 4; i++) {
    const { error: err } = await db.from("teams").update({ join_code: newJoinCode() }).eq("id", teamId);
    if (!err) return true;
    if (err.code !== "23505") return false;
  }
  return false;
}

/** A typed or linked code as it is stored: capitals, no spaces or dashes. Empty when it can't be one. */
export function cleanJoinCode(raw: unknown) {
  if (typeof raw !== "string") return "";
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === JOIN_CODE_LENGTH && [...c].every((ch) => CODE_ALPHABET.includes(ch)) ? c : "";
}

/**
 * Which of these teams are switched on: a team runs only while the account that made it still has Unspool for Teams
 * (profiles.teams_enabled) or is the site owner. Turning an enterprise account off used to leave its teams working.
 */
export async function activeTeams(teamIds: string[]): Promise<Set<string>> {
  if (!teamIds.length) return new Set();
  const db = adminClient();
  const { data: teams } = await db.from("teams").select("id,owner_id").in("id", teamIds);
  const owners = [...new Set((teams ?? []).map((t) => t.owner_id as string))];
  if (!owners.length) return new Set();
  const { data: profiles } = await db.from("profiles").select("id,email,teams_enabled").in("id", owners);
  const on = new Set((profiles ?? []).filter((p) => p.teams_enabled || isOwnerEmail(p.email as string | null)).map((p) => p.id as string));
  return new Set((teams ?? []).filter((t) => on.has(t.owner_id as string)).map((t) => t.id as string));
}

/**
 * A display name as other people see it: no control or direction-changing characters (which can make one name read
 * as another), single spaces, at most 40 characters. The name is set by the user, so never show it raw.
 */
export function cleanName(raw: unknown) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

/** Starting a team is for enterprise accounts (profiles.teams_enabled) and the owner; everyone else joins by invite link. */
export function canCreateTeams(viewer: { ownerUnlimited: boolean; profile: { teams_enabled?: boolean } | null }) {
  return viewer.ownerUnlimited || Boolean(viewer.profile?.teams_enabled);
}

/** This person's role in a team that is switched on (null: not in it, or the team is off). */
export async function roleIn(teamId: string, userId: string): Promise<Role | null> {
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return null;
  const { data } = await adminClient().from("team_members").select("role").eq("team_id", teamId).eq("user_id", userId).maybeSingle<{ role: Role }>();
  if (!data?.role) return null;
  return (await activeTeams([teamId])).has(teamId) ? data.role : null;
}

export async function myTeams(userId: string) {
  const db = adminClient();
  const { data: rows } = await db.from("team_members").select("team_id,role").eq("user_id", userId);
  if (!rows?.length) return [];
  const live = await activeTeams(rows.map((r) => r.team_id as string));
  const ids = rows.map((r) => r.team_id as string).filter((id) => live.has(id));
  if (!ids.length) return [];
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
  const { data: mine } = await db
    .from("team_members")
    .select("team_id")
    .eq("user_id", userId)
    .in("team_id", shared.map((s) => s.team_id as string));
  if (!mine?.length) return false;
  const live = await activeTeams(mine.map((m) => m.team_id as string));
  return live.size > 0;
}

/** "jo***@gmail.com": managers see who's who without every address spelled out on screen. */
export function maskEmail(e: string | null | undefined) {
  if (!e) return "Someone";
  return e.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2");
}
