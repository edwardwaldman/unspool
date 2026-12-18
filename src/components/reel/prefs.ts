"use client";

import { useSyncExternalStore } from "react";

// Player preferences shared by every reel (like TikTok's global mute), persisted per device.

export type Prefs = {
  muted: boolean;
  /** True when the browser blocked autoplay with sound and we muted to keep playing. */
  autoMuted: boolean;
  speed: 1 | 1.25 | 1.5 | 2;
  /** Held down on the right side of a reel: plays at 2x until let go (never persisted). */
  boost: boolean;
  /** The soft background music under reels. */
  music: boolean;
  /** Read reels that have no generated voiceover with the device's built-in voice (off unless the person turns it on:
   * it read reels in a robotic voice, often in the wrong language). */
  deviceVoice: boolean;
};

const KEY = "unspool:prefs";
/** Bumped when a default changes for everyone, including people who saved their prefs under the old one. */
const VERSION = 2;
const DEFAULTS: Prefs = { muted: false, autoMuted: false, speed: 1, boost: false, music: true, deviceVoice: false };

let state: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Prefs> & { v?: number };
      // Saved before version 2: the phone voice was on by default and every save carried it, so it wasn't a choice.
      if ((saved.v ?? 1) < 2) saved.deviceVoice = false;
      delete saved.v;
      state = { ...DEFAULTS, ...saved, autoMuted: false, boost: false };
    }
  } catch {
    // storage unavailable: keep defaults
  }
}

/** The playback rate right now: 2x while held, else the chosen speed. */
export const rateOf = (p: Prefs) => (p.boost ? 2 : p.speed);

export function getPrefs(): Prefs {
  load();
  return state;
}

export function setPrefs(patch: Partial<Prefs>) {
  load();
  state = { ...state, ...patch };
  try {
    // A mute the browser forced (autoplay with sound blocked) isn't the person's choice: never save it, or every later
    // visit started muted with no "tap for sound" hint (the hint only shows for an automatic mute).
    window.localStorage.setItem(KEY, JSON.stringify({ ...state, muted: state.autoMuted ? false : state.muted, autoMuted: undefined, boost: undefined, v: VERSION }));
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

// One subscribe function for every caller: an inline one is a new function each render, so React unsubscribed and
// subscribed again on every render (every frame of a playing reel).
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
const serverPrefs = () => DEFAULTS;

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, serverPrefs);
}

// Saved ("hearted") reels, per device.
const SAVED_KEY = "unspool:saved";
export function loadSaved(): Set<string> {
  try {
    return new Set(JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}
export function toggleSaved(id: string): boolean {
  const s = loadSaved();
  const on = !s.has(id);
  if (on) s.add(id);
  else s.delete(id);
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify([...s]));
  } catch {
    // ignore
  }
  return on;
}
