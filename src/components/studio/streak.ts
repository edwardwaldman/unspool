"use client";

import { useSyncExternalStore } from "react";

// A study streak kept on this device only (localStorage): a day counts once any reel is watched.
// Labelled "on this device" wherever it is shown, since it doesn't follow the account.
const KEY = "unspool_streak";
type Streak = { last: string; days: number; best?: number };

const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const yesterday = () => today(new Date(Date.now() - 86_400_000));

function read(): Streak | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Streak | null;
    return s && typeof s.days === "number" && typeof s.last === "string" ? s : null;
  } catch {
    return null;
  }
}

/** Call when a reel is watched. */
export function markStudied() {
  const s = read();
  if (s?.last === today()) return;
  const days = s?.last === yesterday() ? s.days + 1 : 1;
  try {
    localStorage.setItem(KEY, JSON.stringify({ last: today(), days, best: Math.max(days, s?.best ?? 0, s?.days ?? 0) }));
  } catch {
    /* private mode: no streak */
  }
}

/** Days in a row, or 0 when the streak is broken or never started. 0 on the server. */
export function useStreak() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const s = read();
      return s && (s.last === today() || s.last === yesterday()) ? s.days : 0;
    },
    () => 0,
  );
}

/** For the streak pop-up: the streak, the best one on this device, whether today already counts, and which of the
 * last 7 days (oldest first, ending today) were studied, worked out from the run of days ending on the last one. */
export function streakDetails() {
  const s = read();
  const alive = Boolean(s && (s.last === today() || s.last === yesterday()));
  const days = alive ? s!.days : 0;
  const doneToday = s?.last === today();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86_400_000);
    const back = 6 - i - (doneToday ? 0 : 1); // days before the last studied day
    return { label: d.toLocaleDateString(undefined, { weekday: "narrow" }), isToday: i === 6, done: alive && back >= 0 && back < days };
  });
  return { days, best: Math.max(s?.best ?? 0, days), doneToday, week };
}
