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

/**
 * Give a team a fresh code, so links and codes handed out before stop working. A taken code tries another; any other
 * failure (a dropped connection, a database hiccup) gets one more go before it reports false.
 */
export async function rotateJoinCode(teamId: string) {
  const db = adminClient();
  let failures = 0;
  for (let i = 0; i < 5; i++) {
    const { error: err } = await db.from("teams").update({ join_code: newJoinCode() }).eq("id", teamId);
    if (!err) return true;
    if (err.code !== "23505" && ++failures >= 2) return false;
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

/** Control, invisible and direction-changing characters. Not U+200C/U+200D (ZWNJ, ZWJ): those spell words and emoji. */
const HIDDEN_CHARS = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0]/g;
/** A joiner with a space, a basic Latin character, another joiner or nothing on either side spells nothing: it only hides. */
const STRAY_JOINER = /[\u200c\u200d](?=[\u0000-\u007f\s\u200c\u200d]|$)|(?<=^|[\u0000-\u007f\s\u200c\u200d])[\u200c\u200d]/g;
const NAME_MAX = 40;
/** A cap in UTF-16 units too, so 40 long emoji sequences can't make a 400-unit name. */
const NAME_MAX_UNITS = 80;
const graphemes = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/**
 * A display name as other people see it: no control or direction-changing characters (which can make one name read
 * as another), single spaces, at most 40 characters, cut between characters as people see them.
 * The name is set by the user, so never show it raw.
 *
 * ZWNJ and ZWJ stay where they join letters or emoji (Persian "حسین‌زاده", Sinhala "ශ්‍රී", "👩‍💻"): stripping
 * them misspelled those names and split emoji in two. Cutting at 40 UTF-16 units could also leave half an emoji (a
 * lone surrogate, shown as �).
 */
export function cleanName(raw: unknown) {
  if (typeof raw !== "string") return "";
  const s = raw.replace(HIDDEN_CHARS, "").replace(/\s+/g, " ").trim().replace(STRAY_JOINER, "");
  if (!graphemes) return Array.from(s).slice(0, NAME_MAX).join("").trim();
  let out = "";
  let n = 0;
  for (const { segment } of graphemes.segment(s)) {
    if (n >= NAME_MAX || out.length + segment.length > NAME_MAX_UNITS) break;
    out += segment;
    n++;
  }
  return out.trim();
}

/** `list` in pieces of `size` (long `in.(...)` filters make a URL the database gateway refuses). */
export function chunked<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Every row a query matches. A request returns at most the project's row limit (1,000 by default) with no error, so
 * a bigger read came back cut short: page through it until the count is reached. `page` must give a stable order.
 * Null when any page fails, so a caller never shows a partial read as the whole.
 */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown; count?: number | null }>, size = 1000): Promise<T[] | null> {
  const out: T[] = [];
  let total: number | null = null;
  for (let guard = 0; guard < 500; guard++) {
    const { data, error: err, count } = await page(out.length, out.length + size - 1);
    if (err || !data) return null;
    if (typeof count === "number") total = count;
    out.push(...data);
    // Done when the count is reached, or (no count) a short page; an empty page also ends it (rows deleted meanwhile).
    if (!data.length || (total !== null ? out.length >= total : data.length < size)) return out;
  }
  return null;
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

/** The same quiz question: its text, choices and right answer. */
export function sameQuiz(a: unknown, b: unknown) {
  const key = (x: unknown) => {
    const q = (x ?? {}) as { question?: unknown; options?: unknown; answer?: unknown };
    return JSON.stringify([q.question ?? null, q.options ?? null, q.answer ?? null]);
  };
  return key(a) === key(b);
}

/**
 * An edit wrote this reel a new quiz: everyone's answers to the old question are cleared, so the next answer counts.
 * The first answer is the one kept (api/progress), so after "Edit this reel" members could never answer the new
 * question, and the manager's "quizzes right" mixed grades for two different questions. Only once the new quiz is the
 * one saved: a failed or stopped edit keeps the old quiz, and its answers.
 */
export async function clearQuizAnswersAfterEdit(reelId: string, before: unknown, after: unknown) {
  if (sameQuiz(before, after)) return;
  const db = adminClient();
  const { data: now } = await db.from("reels").select("status,quiz:script_json->quiz").eq("id", reelId).maybeSingle<{ status: string; quiz: unknown }>();
  if (now?.status !== "ready" || !sameQuiz(now.quiz, after)) return;
  const { error: err } = await db.from("reel_progress").update({ quiz_answer: null, quiz_correct: null }).eq("reel_id", reelId).not("quiz_answer", "is", null);
  if (err) console.error("[teams] clearing the old quiz's answers failed", reelId, err);
}

/** "jo***@gmail.com": managers see who's who without every address spelled out on screen. */
export function maskEmail(e: string | null | undefined) {
  if (!e) return "Someone";
  return e.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2");
}
