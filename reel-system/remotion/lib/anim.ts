import { Easing, interpolate } from "remotion";

export const ease = Easing.bezier(0.45, 0, 0.25, 1); // ease-in-out
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// 0 -> 1 progress starting at frame `at` over `len` frames, eased in-out.
export const prog = (f: number, at: number, len: number, e = ease) =>
  interpolate(f, [at, at + Math.max(1, len)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });

// Frame of beat k (relative), or a fallback frame when the beat doesn't exist.
export const beatAt = (beats: number[], k: number, fallback = 1e9) => (k < beats.length ? beats[k] : fallback);

// Index of the beat whose action matches, -1 if none.
export const actionIndex = (shot: { beats?: { action?: string }[] }, name: string) =>
  (shot.beats || []).findIndex((b) => (b.action || "").split(":")[0] === name);

// Frame of the first beat with this action (relative), or fallback.
export const actionAt = (shot: { beats?: { action?: string }[] }, beats: number[], name: string, fallback = 1e9) => {
  const i = actionIndex(shot, name);
  return i >= 0 ? beats[i] : fallback;
};

// All beats with an action name, returning [{frame, arg}].
export const actions = (shot: { beats?: { action?: string }[] }, beats: number[], name: string) =>
  (shot.beats || [])
    .map((b, i) => ({ a: b.action || "", frame: beats[i] }))
    .filter((x) => x.a.split(":")[0] === name)
    .map((x) => ({ frame: x.frame, arg: x.a.split(":").slice(1).join(":") }));

// Pop-in: scale 0.85 -> 1 and fade, eased out.
export const pop = (f: number, at: number, len = 8) => {
  const p = prog(f, at, len, easeOut);
  return { opacity: p, transform: `scale(${0.85 + 0.15 * p})` };
};

// Count-up value.
export const countUp = (f: number, at: number, from: number, to: number, len = 15) => from + (to - from) * prog(f, at, len, easeOut);

export const fmt = (v: number, decimals = 0) => v.toFixed(decimals);

export const color = (style: any, c?: string, fallback = "text") => {
  const k = c || fallback;
  return style.colors[k] || k;
};
