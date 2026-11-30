"use client";

import { useSyncExternalStore } from "react";

// Settings for "Catch the key ideas" (the Game page and the loading screen's game), kept on this device.
export type Difficulty = "easy" | "normal" | "hard";
export type GameSettings = {
  /** The game's blips and chimes (the app's mute still silences them too). */
  sound: boolean;
  difficulty: Difficulty;
  /** The walls that close in as the score climbs. */
  walls: boolean;
  /** How fast the arrow keys slide the spool. */
  keySpeed: "slow" | "normal" | "fast";
  spool: "small" | "normal" | "big";
  lives: 1 | 3 | 5;
  /** Overall fall speed on top of the difficulty. */
  speed: "chill" | "normal" | "turbo";
  gold: "rare" | "normal" | "lots";
  /** Heart and ⚡ blink pickups. */
  powerups: boolean;
  /** Ideas sway side to side as the score climbs. */
  sway: boolean;
  /** The top of the play area is fogged. */
  fog: boolean;
  /** Left is right, right is left. */
  mirror: boolean;
  /** Start the next round by itself after a game over (off: tap to play again). */
  autoRestart: boolean;
  /** Crusher bars that fall with a gap: be under the gap or lose a life. */
  crushers: boolean;
  /** Nothing costs a life (for practice). Rounds don't count towards your best. */
  invincible: boolean;
};

const KEY = "unspool_game_settings";
export const DEFAULT_GAME_SETTINGS: GameSettings = {
  sound: true,
  difficulty: "normal",
  walls: true,
  keySpeed: "normal",
  spool: "normal",
  lives: 3,
  speed: "normal",
  gold: "normal",
  powerups: true,
  sway: true,
  fog: false,
  mirror: false,
  autoRestart: true,
  crushers: true,
  invincible: false,
};
const CHANGED = "unspool:game-settings";

let cache: GameSettings | null = null;
export function getGameSettings(): GameSettings {
  if (cache) return cache;
  if (typeof window === "undefined") return DEFAULT_GAME_SETTINGS;
  try {
    cache = { ...DEFAULT_GAME_SETTINGS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<GameSettings>) };
  } catch {
    cache = DEFAULT_GAME_SETTINGS;
  }
  return cache;
}

export function setGameSettings(patch: Partial<GameSettings>) {
  cache = { ...getGameSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

const subscribe = (cb: () => void) => (window.addEventListener(CHANGED, cb), () => window.removeEventListener(CHANGED, cb));
export const useGameSettings = () => useSyncExternalStore(subscribe, getGameSettings, () => DEFAULT_GAME_SETTINGS);

/** Fall speed and spawn rate multipliers, and the share of distractions, per difficulty. */
export const DIFFICULTY = {
  easy: { speed: 0.8, spawn: 1.25, bad: 0.26 },
  normal: { speed: 1, spawn: 1, bad: 0.36 },
  hard: { speed: 1.22, spawn: 0.82, bad: 0.44 },
} as const;
export const KEY_SPEED = { slow: 1, normal: 1.5, fast: 2.2 } as const;

/** Everything that shapes a round. Free play builds it from the settings above; the daily challenge fixes its own. */
export type Rules = {
  difficulty: Difficulty;
  walls: boolean;
  /** Score at which the walls start closing in. */
  wallStart: number;
  /** Spool width in px (64 normal). */
  spoolW: number;
  /** Chance a drop is a gold exam tip. */
  goldRate: number;
  /** Heart pickups can fall. */
  hearts: boolean;
  /** ⚡ blink pickups can fall. */
  blink: boolean;
  /** Score from which drops can sway. */
  swayFrom: number;
  /** The top of the play area is fogged, so drops appear late. */
  fog: boolean;
  /** Left is right and right is left. */
  mirror: boolean;
  lives: number;
  /** Extra fall-speed multiplier on top of the difficulty. */
  speedMul: number;
  /** Extra share of distractions on top of the difficulty. */
  badBoost: number;
  /** Crusher bars fall (from this score on). */
  crushers: boolean;
  crushFrom: number;
  invincible: boolean;
};

export function rulesFromSettings(s: GameSettings): Rules {
  return {
    difficulty: s.difficulty,
    walls: s.walls,
    wallStart: 6,
    spoolW: { small: 46, normal: 64, big: 88 }[s.spool] ?? 64,
    goldRate: { rare: 0.02, normal: 0.05, lots: 0.12 }[s.gold] ?? 0.05,
    hearts: s.powerups,
    blink: s.powerups,
    swayFrom: s.sway ? 12 : 9999,
    fog: s.fog,
    mirror: s.mirror,
    lives: s.lives,
    speedMul: { chill: 0.82, normal: 1, turbo: 1.25 }[s.speed] ?? 1,
    badBoost: 0,
    crushers: s.crushers,
    crushFrom: 10,
    invincible: s.invincible,
  };
}
