import { rulesFromSettings, DEFAULT_GAME_SETTINGS, type Difficulty, type Rules } from "./game-settings";

// The daily challenge: the same for everyone on a given day (US Eastern). Each day picks a difficulty and two
// "twists" from the list below with a seeded random, and a target score that accounts for how hard they make it.

type Twist = { id: string; name: string; note: string; apply: (r: Rules) => void; target: number };

export const TWISTS: Twist[] = [
  { id: "tiny", name: "Tiny spool", note: "Your spool is half the size", apply: (r) => void (r.spoolW = 42), target: -5 },
  { id: "wide", name: "Wide spool", note: "A bigger spool to catch with", apply: (r) => void (r.spoolW = 92), target: 6 },
  { id: "gold", name: "Gold rush", note: "Exam tips (+5) fall three times as often", apply: (r) => void (r.goldRate = 0.15), target: 12 },
  { id: "nohearts", name: "No hearts", note: "No lives to pick back up", apply: (r) => void (r.hearts = false), target: -2 },
  { id: "onelife", name: "One life", note: "One scroll and it's over", apply: (r) => ((r.lives = 1), (r.hearts = false)), target: -8 },
  { id: "walls", name: "Walls from the start", note: "The walls close in right away", apply: (r) => ((r.walls = true), (r.wallStart = 0)), target: -3 },
  { id: "open", name: "No walls", note: "The whole width stays open", apply: (r) => void (r.walls = false), target: 4 },
  { id: "sway", name: "Wobbly ideas", note: "Ideas sway from the first one", apply: (r) => void (r.swayFrom = 0), target: -3 },
  { id: "fog", name: "Fog", note: "The top is fogged, so ideas appear late", apply: (r) => void (r.fog = true), target: -4 },
  { id: "mirror", name: "Mirror", note: "Left is right, right is left", apply: (r) => void (r.mirror = true), target: -5 },
  { id: "rush", name: "Rush hour", note: "Everything falls faster", apply: (r) => void (r.speedMul = 1.2), target: -3 },
  { id: "doom", name: "Doomscroll", note: "Many more scrolls to dodge", apply: (r) => void (r.badBoost = 0.12), target: -4 },
];

function seeded(day: string) {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export type Daily = { day: string; difficulty: Difficulty; twists: Twist[]; rules: Rules; target: number };

export function dailyFor(day: string): Daily {
  const rand = seeded(`unspool-game:${day}`);
  // Meant to be a real challenge: mostly Hard, and always a notch above free play (see below).
  const difficulty: Difficulty = rand() < 0.25 ? "normal" : "hard";
  const pool = [...TWISTS];
  const twists: Twist[] = [];
  while (twists.length < 2 && pool.length) {
    const t = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    // Don't pair opposites (tiny + wide, walls + no walls).
    if (twists.some((x) => (x.id === "tiny" && t.id === "wide") || (x.id === "wide" && t.id === "tiny") || (x.id === "walls" && t.id === "open") || (x.id === "open" && t.id === "walls") || (x.id === "onelife" && t.id === "nohearts") || (x.id === "nohearts" && t.id === "onelife"))) continue;
    twists.push(t);
  }
  // Built from the defaults (never the player's own settings), so everyone plays the same rules.
  const rules = rulesFromSettings({ ...DEFAULT_GAME_SETTINGS, difficulty, walls: true });
  // The daily baseline is tougher than free play: faster, more scrolls, rarer gold, walls and sway sooner.
  Object.assign(rules, { speedMul: 1.12, badBoost: 0.06, goldRate: 0.035, wallStart: 3, swayFrom: 8, crushers: true, crushFrom: 6, invincible: false });
  twists.forEach((t) => t.apply(rules));
  // Twists that set a value keep it; the ones that add on top of the baseline combine with it.
  if (twists.some((t) => t.id === "rush")) rules.speedMul = 1.12 * 1.2;
  if (twists.some((t) => t.id === "doom")) rules.badBoost = 0.06 + 0.12;
  const base = difficulty === "hard" ? 34 : 40;
  const target = Math.max(15, Math.round(base + twists.reduce((a, t) => a + t.target * 1.5, 0) + Math.floor(rand() * 6)));
  return { day, difficulty, twists, rules, target };
}
