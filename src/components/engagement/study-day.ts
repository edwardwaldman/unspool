"use client";

import { useCallback, useSyncExternalStore } from "react";
import { localDay, type StreakState } from "@/lib/streak";

// The account study streak in the browser (switch streak): tells the server once a day that today counts, and reads
// the streak for the chip and the end-of-document card. Nothing is stored in the browser: the day already sent is kept
// in this page's memory only (the server ignores a second one for the same day anyway).

const zone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};
const today = () => {
  try {
    return localDay(new Date(), zone());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};

type Snapshot = { state: "idle" | "loading" | "off" | "on"; streak: StreakState | null };
let snap: Snapshot = { state: "idle", streak: null };
const listeners = new Set<() => void>();
const set = (s: Snapshot) => {
  snap = s;
  for (const l of listeners) l();
};

function fetchStreak() {
  if (snap.state === "loading") return;
  set({ ...snap, state: "loading" });
  fetch(`/api/streak?tz=${encodeURIComponent(zone())}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((b: { on?: boolean; streak?: StreakState } | null) => set(b?.on && b.streak ? { state: "on", streak: b.streak } : { state: "off", streak: null }))
    .catch(() => set({ state: "off", streak: null }));
}

let sentDay: string | null = null;

/** Today counts as studied (a reel watched to its end, a quiz answered). One request a day per page at most. */
export function markStudyDay() {
  const day = today();
  if (sentDay === day) return;
  sentDay = day;
  fetch("/api/streak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tz: zone() }), keepalive: true })
    .then((r) => (r.ok ? r.json() : null))
    .then((b: { on?: boolean; saved?: boolean } | null) => {
      if (!b?.saved) return;
      // A streak already on screen moves on to include today.
      if (snap.state !== "idle") fetchStreak();
    })
    .catch(() => {
      sentDay = null;
    });
}

const IDLE: Snapshot = { state: "idle", streak: null };

/** The signed-in account's streak, or null (off, signed out, not read yet, or no table yet). `enabled` false: no request. */
export function useAccountStreak(enabled: boolean): StreakState | null {
  const subscribe = useCallback(
    (cb: () => void) => {
      listeners.add(cb);
      if (enabled && snap.state === "idle") queueMicrotask(fetchStreak);
      return () => {
        listeners.delete(cb);
      };
    },
    [enabled],
  );
  const s = useSyncExternalStore(
    subscribe,
    () => snap,
    () => IDLE,
  );
  return enabled && s.state === "on" ? s.streak : null;
}
