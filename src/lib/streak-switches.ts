import "server-only";
import { adminClient } from "./supabase/admin";

/**
 * Switches for the learning and habit features (quiz "Why", the missed-question review, the share card and the
 * account streak), kept in public.app_settings.engagement_flags (jsonb) so they can be flipped without a deploy, e.g.
 *   update app_settings set engagement_flags = engagement_flags || '{"quiz_why": true}' where id;
 * Every switch is off by default. A missing column (supabase/migrations/20261217200000_engagement_switches_study_days.sql
 * not applied yet), a missing key, a non-true value or a failed read all mean off.
 */
export type EngagementSwitches = {
  /** After a quiz answer: a tick or cross with the word, and a one-line "Why" from the reel's own content. */
  quiz_why: boolean;
  /** Quiz questions missed in a document come back at the end of its last reel. */
  quiz_review: boolean;
  /** "Share what you learned" at the end of a document's reels: an image card with the reel title and the score. */
  share_card: boolean;
  /** The account study streak (public.study_days) with one forgiven day a week. */
  streak: boolean;
};

export const SWITCHES_OFF: EngagementSwitches = { quiz_why: false, quiz_review: false, share_card: false, streak: false };
const KEYS = Object.keys(SWITCHES_OFF) as (keyof EngagementSwitches)[];

/** Only a literal true turns a switch on ("true", 1 or an object stay off). */
export function parseSwitches(raw: unknown): EngagementSwitches {
  const out = { ...SWITCHES_OFF };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const k of KEYS) out[k] = (raw as Record<string, unknown>)[k] === true;
  return out;
}

const TTL = 60_000;
let cached: { at: number; value: EngagementSwitches } | null = null;
let warned = false;

/** The switches, read at most every 60 s per server instance. Never throws; anything unexpected means all off. */
export async function engagementSwitches(): Promise<EngagementSwitches> {
  // Local development only: ENGAGEMENT_SWITCHES='{"quiz_why":true}' turns switches on without a database. Never read in
  // a production build (Vercel previews included).
  if (process.env.NODE_ENV !== "production" && process.env.ENGAGEMENT_SWITCHES) {
    try {
      return parseSwitches(JSON.parse(process.env.ENGAGEMENT_SWITCHES));
    } catch {
      return { ...SWITCHES_OFF };
    }
  }
  if (cached && Date.now() - cached.at < TTL) return cached.value;
  let value = { ...SWITCHES_OFF };
  try {
    const { data, error } = await adminClient().from("app_settings").select("engagement_flags").eq("id", true).maybeSingle();
    // Before the migration adds the column the read fails: all off, said once per instance.
    if (error) {
      if (!warned) console.warn("[engagement] switches unavailable, all off:", error.message);
      warned = true;
    } else value = parseSwitches((data as { engagement_flags?: unknown } | null)?.engagement_flags);
  } catch (err) {
    if (!warned) console.warn("[engagement] switches unavailable, all off:", (err as Error)?.message);
    warned = true;
  }
  cached = { at: Date.now(), value };
  return value;
}
