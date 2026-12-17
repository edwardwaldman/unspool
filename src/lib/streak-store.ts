import "server-only";
import { addDays, computeStreak, STREAK_LOOKBACK_DAYS, type Day, type StreakState } from "./streak";
import { adminClient } from "./supabase/admin";

// public.study_days (supabase/migrations/20261217200000_engagement_switches_study_days.sql): one row per account per
// day studied. Until that migration is applied every read and write here fails quietly: null, never a thrown error.

/** Mark `day` as studied for this account (idempotent). False when it couldn't be saved (e.g. no table yet). */
export async function recordStudyDay(userId: string, day: Day): Promise<boolean> {
  try {
    const { error } = await adminClient().from("study_days").upsert({ user_id: userId, day }, { onConflict: "user_id,day", ignoreDuplicates: true });
    if (error) console.warn("[streak] save failed:", error.message);
    return !error;
  } catch (err) {
    console.warn("[streak] save failed:", (err as Error)?.message);
    return false;
  }
}

/** This account's streak as of `today` (their local day), or null when it can't be read (e.g. no table yet). */
export async function readStreak(userId: string, today: Day): Promise<StreakState | null> {
  try {
    const { data, error } = await adminClient()
      .from("study_days")
      .select("day")
      .eq("user_id", userId)
      .gte("day", addDays(today, -STREAK_LOOKBACK_DAYS))
      .lte("day", addDays(today, 1))
      .order("day", { ascending: false })
      .limit(STREAK_LOOKBACK_DAYS + 2);
    if (error) {
      console.warn("[streak] read failed:", error.message);
      return null;
    }
    return computeStreak(((data ?? []) as { day: string }[]).map((r) => String(r.day).slice(0, 10)), today);
  } catch (err) {
    console.warn("[streak] read failed:", (err as Error)?.message);
    return null;
  }
}
