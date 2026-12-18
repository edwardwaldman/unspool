// The account study streak, worked out from the days someone studied (public.study_days, one row per account per day
// in their own time zone). Pure functions only, so the API route and the tests share them.
//
// A day counts once a reel is watched to its end or a quiz is answered. One missed day a week is forgiven
// automatically (a "freeze"): two forgiven days are always at least FREEZE_GAP_DAYS apart, and two missed days in a
// row end the streak. Forgiven days keep the streak alive but don't add to it. Today never counts as missed while it
// is still today.

/** A calendar day, YYYY-MM-DD. */
export type Day = string;

/** At most one forgiven (frozen) day in any this-many days. */
export const FREEZE_GAP_DAYS = 7;
/** How far back a streak is read (and the longest one shown). */
export const STREAK_LOOKBACK_DAYS = 400;

export type StreakState = {
  /** The day this was worked out for (the person's today). */
  asOf: Day;
  /** Days studied in the current run (forgiven days not counted); 0 when there is no run. */
  days: number;
  /** Today already counts. */
  today: boolean;
  /** Days in the current run that were missed and forgiven, newest first. */
  frozen: Day[];
  /** The next missed day (today if not studied yet, else tomorrow) would be forgiven. */
  freezeReady: boolean;
  /** The longest run in the days read. */
  best: number;
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (d: unknown): d is Day => typeof d === "string" && DAY_RE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

/** The day n days after (or before, for negative n) `day`. */
export function addDays(day: Day, n: number): Day {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (b later = positive). */
export const daysBetween = (a: Day, b: Day) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

/**
 * An IANA time zone name the runtime knows ("Europe/Prague", "America/New_York", "UTC"), or null. What the browser
 * sends is client-controlled: only names of the usual shape are tried.
 */
export function validTimeZone(tz: unknown): string | null {
  if (typeof tz !== "string" || tz.length > 64 || !/^(?:UTC|[A-Za-z]+(?:\/[A-Za-z0-9_+-]+){1,2})$/.test(tz)) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

/** The calendar day it is at `now` in time zone `tz` (a valid zone; see validTimeZone). */
export function localDay(now: Date, tz: string): Day {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The current run ending today (or yesterday, while today isn't studied yet), the days forgiven in it, and the best. */
export function computeStreak(studied: Iterable<Day>, today: Day): StreakState {
  const set = new Set<Day>();
  for (const d of studied) if (isDay(d) && d <= today) set.add(d);
  const doneToday = set.has(today);

  // The current run, walking back from today (or yesterday).
  let cursor = doneToday ? today : addDays(today, -1);
  let days = 0;
  const frozen: Day[] = [];
  // A missed day is forgiven only once a studied day is found before it (else the run ended there).
  let pending: Day | null = null;
  for (let guard = 0; guard < STREAK_LOOKBACK_DAYS + 2; guard++) {
    if (set.has(cursor)) {
      if (pending) {
        frozen.push(pending);
        pending = null;
      }
      days++;
    } else {
      if (pending) break; // two missed days in a row
      const last = frozen[frozen.length - 1];
      if (last && daysBetween(cursor, last) < FREEZE_GAP_DAYS) break; // a day already forgiven this week
      pending = cursor;
    }
    cursor = addDays(cursor, -1);
  }

  const nextMiss = doneToday ? addDays(today, 1) : today;
  const freezeReady = days > 0 && frozen.every((f) => daysBetween(f, nextMiss) >= FREEZE_GAP_DAYS);
  return { asOf: today, days, today: doneToday, frozen, freezeReady, best: Math.max(days, bestRun([...set].sort())) };
}

/** The longest run, oldest first, forgiving a lone missed day when none was forgiven in the week before it. */
function bestRun(sorted: Day[]) {
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  let lastFreeze: Day | null = null;
  for (const d of sorted) {
    const gap = prev ? daysBetween(prev, d) - 1 : -1;
    if (prev === null) run = 1;
    else if (gap === 0) run++;
    else if (gap === 1 && (!lastFreeze || daysBetween(lastFreeze, addDays(prev, 1)) >= FREEZE_GAP_DAYS)) {
      lastFreeze = addDays(prev, 1);
      run++;
    } else {
      run = 1;
      lastFreeze = null;
    }
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
