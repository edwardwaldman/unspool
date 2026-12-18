"use client";

import { useSyncExternalStore } from "react";

/** Which learning and habit features are on (GET /api/streak/switches; src/lib/streak-switches.ts on the server). */
export type Switches = { quizWhy: boolean; quizReview: boolean; shareCard: boolean; streak: boolean };

export const ALL_OFF: Switches = { quizWhy: false, quizReview: false, shareCard: false, streak: false };

let value: Switches = ALL_OFF;
let started = false;
const listeners = new Set<() => void>();

/** Asked once per page load; anything but a clean answer leaves everything off. */
function load() {
  if (started || typeof window === "undefined") return;
  started = true;
  fetch("/api/streak/switches")
    .then((r) => (r.ok ? r.json() : null))
    .then((b: Partial<Record<keyof Switches, unknown>> | null) => {
      if (!b) return;
      const next: Switches = { quizWhy: b.quizWhy === true, quizReview: b.quizReview === true, shareCard: b.shareCard === true, streak: b.streak === true };
      if (!Object.values(next).some(Boolean)) return;
      value = next;
      for (const l of listeners) l();
    })
    .catch(() => undefined);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  load();
  return () => listeners.delete(cb);
}
const idle = () => () => undefined;

/**
 * The switches: all off until the answer comes (and on the server), so nothing new shows unless one is on. `enabled`
 * false (the landing page's silent loop, a recording, a shared reel's page): no request, all off.
 */
export function useSwitches(enabled = true): Switches {
  const s = useSyncExternalStore(
    enabled ? subscribe : idle,
    () => value,
    () => ALL_OFF,
  );
  return enabled ? s : ALL_OFF;
}
