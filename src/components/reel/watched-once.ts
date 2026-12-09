// Free reels play once (owner's call, Dec 9 2026): on the free plan, a reel watched to its end opens the paywall when
// it's played again. This remembers which reels were finished, in this browser.
//
// A reel counts as watched for the gate once it has ended and then left the screen (or on the next page load): while
// it sits on its last frame the replay buttons ask for the paywall themselves, and its playback isn't stopped under
// it. Kept in localStorage so a reload doesn't hand out a second free play; it's a nudge, not a lock.

import { useSyncExternalStore } from "react";

const KEY = "unspool_watched_once";
const MAX = 300;
let gated: Set<string> | null = null;
const listeners = new Set<() => void>();

function stored(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function gatedSet() {
  gated ??= new Set(stored());
  return gated;
}

/** The reel played to its end: remembered for the next page load. */
export function markEnded(id: string) {
  try {
    const ids = stored().filter((x) => x !== id);
    ids.push(id);
    window.localStorage.setItem(KEY, JSON.stringify(ids.slice(-MAX)));
  } catch {
    // storage blocked: the gate still applies for the rest of this visit (markLeft)
  }
}

/** A reel that ended has left the screen: from now on, playing it again opens the paywall. */
export function markLeft(id: string) {
  const s = gatedSet();
  if (s.has(id)) return;
  s.add(id);
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True once this reel was watched to its end and left (in this visit or an earlier one). False on the server. */
export function useWatchedOnce(id: string) {
  return useSyncExternalStore(subscribe, () => gatedSet().has(id), () => false);
}
