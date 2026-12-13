import React from "react";
import { random } from "remotion";
import { prog, ease, easeOut } from "../anim";
import { smooth, Pt } from "../art/paint";

// Chalk / sketch ink (the "explain mode" of owner reference #4): slightly wobbly white line art drawn on stroke by
// stroke (stroke-dashoffset), hand-lettered uppercase labels, hatched colour fills. Every wobble comes from a seed, so a
// line is the same on every frame (it never "boils"), and the same seed always gives the same drawing.
//
// Units: everything is in the coordinates of the <svg> it is drawn in. `p` is a 0..1 draw-on progress.

export type Ink = { ink: string; dim: string; line: number; jitter: number; font: string; labelSize: number };
export const inkOf = (style: any): Ink => {
  const s = style.sketch || {};
  return { ink: s.ink || "#EEF0F2", dim: s.inkDim || "#9BA3AE", line: s.line ?? 4, jitter: s.jitter ?? 2.4, font: s.font || "Patrick Hand", labelSize: s.labelSize ?? 34 };
};

// smooth 1-D value noise: n(seed, t) in -1..1, continuous in t (one random value per unit of t, eased between)
const vn = (seed: string, t: number) => {
  const i = Math.floor(t), fr = t - i;
  const a = random(`${seed}:${i}`) * 2 - 1, b = random(`${seed}:${i + 1}`) * 2 - 1;
  const u = fr * fr * (3 - 2 * fr);
  return a + (b - a) * u;
};

// A hand-drawn line through pts: resampled every ~20 px, pushed sideways by smooth seeded noise (amplitude j), ends
// overshooting a little like a quick pen stroke. Returns an SVG path d.
export function wob(pts: Pt[], seed: string, j = 2.4, overshoot = 3): string {
  if (pts.length < 2) return "";
  const out: Pt[] = [];
  const segs: [Pt, Pt][] = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
  let acc = 0;
  segs.forEach(([a, b], si) => {
    let [ax, ay] = a, [bx, by] = b;
    const L = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
    if (si === 0) { ax -= ux * overshoot; ay -= uy * overshoot; }
    if (si === segs.length - 1) { bx += ux * overshoot; by += uy * overshoot; }
    const LL = Math.hypot(bx - ax, by - ay);
    const n = Math.max(2, Math.round(LL / 20));
    for (let k = si === 0 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      const off = j * vn(seed, (acc + t * LL) / 40) + 0.35 * j * vn(seed + "f", (acc + t * LL) / 11);
      out.push([ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off]);
    }
    acc += LL;
  });
  return smooth(out, false, 0.9);
}

// A hand-drawn closed loop (circle / ellipse) that overshoots its start, like a quick pen ring.
export function ring(cx: number, cy: number, rx: number, ry: number, seed: string, j = 2.4, turns = 1.08): string {
  const pts: Pt[] = [];
  const n = 36;
  const a0 = random(seed + "a") * Math.PI * 2;
  for (let k = 0; k <= n * turns; k++) {
    const a = a0 + (k / n) * Math.PI * 2;
    const r = 1 + (j / Math.max(rx, ry)) * 2.2 * vn(seed, k / 4) + 0.04 * (k / n);
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return smooth(pts, false, 1);
}

// Shared defs for a sketch <svg>: the chalk filter (edges displaced a hair, grainy alpha dropout) and a soft glow.
export const SketchDefs: React.FC<{ id?: string }> = ({ id = "sk" }) => (
  <defs>
    <filter id={`${id}-chalk`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={4} result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale={2.4} xChannelSelector="R" yChannelSelector="G" result="d" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.42" result="m" />
      <feComposite in="d" in2="m" operator="in" />
    </filter>
    <filter id={`${id}-glow`} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="7" result="b" />
      <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  </defs>
);

// One drawn stroke: d drawn on with progress p (0..1). `double` adds a fainter second pass (chalk is never one clean line).
export const Stroke: React.FC<{ d: string; p: number; color: string; w: number; double?: string; opacity?: number; dash?: string }> = ({ d, p, color, w, double, opacity = 1, dash }) => {
  if (p <= 0 || !d) return null;
  const common = { fill: "none", stroke: color, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, pathLength: 1 };
  const off = 1 - Math.min(1, p);
  return (
    <g opacity={opacity}>
      <path d={d} {...common} strokeWidth={w} strokeDasharray={dash ? undefined : "1 1"} strokeDashoffset={dash ? undefined : off} style={dash ? { strokeDasharray: dash } : undefined} />
      {double && <path d={double} {...common} strokeWidth={w * 0.55} opacity={0.45} strokeDasharray="1 1" strokeDashoffset={Math.min(1, off * 1.15)} />}
    </g>
  );
};

// Convenience: a wobbly polyline drawn on.
export const Line: React.FC<{ pts: Pt[]; p: number; seed: string; ink: Ink; color?: string; w?: number; j?: number; opacity?: number }> = ({ pts, p, seed, ink, color, w, j, opacity }) => (
  <Stroke d={wob(pts, seed, j ?? ink.jitter)} double={wob(pts, seed + "2", (j ?? ink.jitter) * 1.3, 1)} p={p} color={color || ink.ink} w={w ?? ink.line} opacity={opacity} />
);

// A wobbly rectangle: four separate pen strokes (they overshoot the corners a little), drawn one after another.
export const Box: React.FC<{ x: number; y: number; w: number; h: number; p: number; seed: string; ink: Ink; color?: string; sw?: number; opacity?: number; r?: number }> = ({ x, y, w, h, p, seed, ink, color, sw, opacity = 1 }) => {
  const sides: Pt[][] = [[[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x + w, y + h], [x, y + h]], [[x, y + h], [x, y]]];
  return (
    <g opacity={opacity}>
      {sides.map((s, i) => (
        <Stroke key={i} d={wob(s, `${seed}${i}`, ink.jitter * 0.8, 4)} double={i % 2 ? undefined : wob(s, `${seed}${i}b`, ink.jitter, 2)}
          p={Math.max(0, Math.min(1, p * 4 - i))} color={color || ink.ink} w={sw ?? ink.line} />
      ))}
    </g>
  );
};

// An arrow: a wobbly shaft and a two-stroke head, drawn on.
export const Arrow: React.FC<{ from: Pt; to: Pt; p: number; seed: string; ink: Ink; color?: string; w?: number; head?: number }> = ({ from, to, p, seed, ink, color, w, head = 18 }) => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const h1: Pt[] = [[to[0] - Math.cos(a - 0.5) * head, to[1] - Math.sin(a - 0.5) * head], to];
  const h2: Pt[] = [[to[0] - Math.cos(a + 0.5) * head, to[1] - Math.sin(a + 0.5) * head], to];
  const c = color || "";
  return (
    <g>
      <Line pts={[from, to]} p={Math.min(1, p * 1.4)} seed={seed} ink={ink} color={c} w={w} j={ink.jitter * 0.8} />
      <Line pts={h1} p={Math.max(0, p * 4 - 3)} seed={seed + "h1"} ink={ink} color={c} w={w} j={0.6} />
      <Line pts={h2} p={Math.max(0, p * 4 - 3)} seed={seed + "h2"} ink={ink} color={c} w={w} j={0.6} />
    </g>
  );
};

// Hand-lettered label: uppercase in the hand font, written on left to right (a clip that grows over the text), with a
// tiny seeded tilt so no two labels sit exactly level. anchor: "start" | "middle" | "end".
export const Label: React.FC<{
  x: number; y: number; text: string; p: number; ink: Ink; size?: number; color?: string; anchor?: "start" | "middle" | "end";
  seed?: string; id: string; weight?: number; upper?: boolean; opacity?: number; spacing?: number;
}> = ({ x, y, text, p, ink, size, color, anchor = "middle", seed = "", id, upper = true, opacity = 1, spacing = 0.05 }) => {
  if (p <= 0) return null;
  const S = size ?? ink.labelSize;
  const t = upper ? text.toUpperCase() : text;
  const W = t.length * S * 0.5 * (1 + spacing) + S * 0.4; // generous estimate of the text width (the clip only needs to cover it)
  const x0 = anchor === "start" ? x : anchor === "end" ? x - W : x - W / 2;
  const tilt = (random(`${id}${seed}tilt`) - 0.5) * 2.2;
  const cid = `lbl-${id}`.replace(/[^a-zA-Z0-9_-]/g, "_");
  return (
    <g opacity={opacity} transform={`rotate(${tilt.toFixed(2)} ${x} ${y})`}>
      <defs><clipPath id={cid}><rect x={x0 - S * 0.3} y={y - S * 1.2} width={(W + S * 0.6) * Math.min(1, p)} height={S * 1.8} /></clipPath></defs>
      <text x={x} y={y} textAnchor={anchor} clipPath={`url(#${cid})`} fill={color || ink.ink} fontFamily={`'${ink.font}', 'Inter', sans-serif`}
        fontSize={S} letterSpacing={`${spacing}em`} dominantBaseline="alphabetic">{t}</text>
    </g>
  );
};

// Hatched colour fill for a rectangle (bars, grid cells): a soft wash plus diagonal chalk hatching, revealed upward by
// `p` (a bar growing from its baseline).
export const Hatch: React.FC<{ x: number; y: number; w: number; h: number; p: number; color: string; id: string; gap?: number; wash?: number; from?: "bottom" | "left" }> = ({ x, y, w, h, p, color, id, gap = 13, wash = 0.26, from = "bottom" }) => {
  if (p <= 0 || w <= 0 || h <= 0) return null;
  const cid = `h-${id}`.replace(/[^a-zA-Z0-9_-]/g, "_");
  const ph = from === "bottom" ? h * Math.min(1, p) : h, pw = from === "left" ? w * Math.min(1, p) : w;
  const lines: string[] = [];
  for (let k = -h; k < w + h; k += gap) lines.push(`M ${x + k} ${y + h} L ${x + k + h} ${y}`);
  return (
    <g>
      <defs><clipPath id={cid}><rect x={x} y={y + h - ph} width={pw} height={ph} /></clipPath></defs>
      <g clipPath={`url(#${cid})`}>
        <rect x={x} y={y} width={w} height={h} fill={color} opacity={wash} />
        <path d={lines.join(" ")} stroke={color} strokeWidth={3} opacity={0.75} />
      </g>
    </g>
  );
};

export const dp = (f: number, at: number, len: number) => prog(f, at, len, ease);
export const dpo = (f: number, at: number, len: number) => prog(f, at, len, easeOut);
