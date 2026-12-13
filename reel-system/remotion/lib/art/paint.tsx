import React from "react";

// Paint primitives for subject art (real things drawn as layered, original illustrations: organs, devices, plants...).
// Everything is plain SVG drawn in the subject's own local coordinates, so a subject can be scaled, burst apart and
// re-assembled by the exploded scene. Look: soft painterly shading (radial body gradient lit from the top-left, an
// inner-shadow edge, a specular highlight, a cool rim light so the shape pops off the navy background) and a fine
// fibrous texture (feTurbulence pushed through feDisplacementMap, clipped to the shape, at low opacity).
// Ids: anything with a clip path or gradient takes an `id` prefix that is unique per drawn instance (shot + part).

export type Pt = [number, number];
export type Tone = { lo: string; base: string; hi: string; edge?: string; cut?: string; lumen?: string };

const n2 = (v: number) => (Math.round(v * 10) / 10).toString();
const P = (p: Pt) => `${n2(p[0])} ${n2(p[1])}`;
export const LIGHT: Pt = [-0.6, -0.8]; // towards the key light (top-left)

// Smooth path through points (Catmull-Rom -> cubic Bezier). closed: a body outline; open: a vessel centreline.
export function smooth(pts: Pt[], closed = true, t = 1): string {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M ${P(pts[0])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1: Pt = [p1[0] + ((p2[0] - p0[0]) / 6) * t, p1[1] + ((p2[1] - p0[1]) / 6) * t];
    const c2: Pt = [p2[0] - ((p3[0] - p1[0]) / 6) * t, p2[1] - ((p3[1] - p1[1]) / 6) * t];
    d += ` C ${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d + (closed ? " Z" : "");
}

// Sample an open Catmull-Rom curve through pts.
export function sample(pts: Pt[], per = 10): Pt[] {
  if (pts.length < 2) return pts.slice();
  const out: Pt[] = [];
  const n = pts.length;
  const at = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[n - 1]);
  return out;
}

// A ribbon (closed polygon) along a centreline: width w(t) (t 0..1 along the line), shifted sideways by off(t, normal)
// pixels. Used for vessels (constant width) and tapering branches.
export function ribbon(c: Pt[], w: (t: number) => number, off: (t: number, n: Pt) => number = () => 0): string {
  const L: Pt[] = [], R: Pt[] = [];
  const N = c.length;
  for (let i = 0; i < N; i++) {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(N - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const nrm: Pt = [-dy, dx];
    const t = i / (N - 1);
    const hw = w(t) / 2, o = off(t, nrm);
    L.push([c[i][0] + nrm[0] * (o + hw), c[i][1] + nrm[1] * (o + hw)]);
    R.push([c[i][0] + nrm[0] * (o - hw), c[i][1] + nrm[1] * (o - hw)]);
  }
  return "M " + L.map(P).join(" L ") + " L " + R.reverse().map(P).join(" L ") + " Z";
}

const lit = (n: Pt) => n[0] * LIGHT[0] + n[1] * LIGHT[1]; // -1..1: how much this side faces the light

// Shared filters for every subject: put <ArtDefs /> once in the svg that draws subject layers. Identical definitions
// in several svgs of one page are harmless (the id resolves to an identical filter).
export const ArtDefs: React.FC = () => (
  <defs>
    {/* fibrous texture: stretched fractal noise, bent by a low-frequency displacement, kept as dark streaks */}
    <filter id="art-fibers" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.085" numOctaves={2} seed={7} result="n" />
      <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves={1} seed={3} result="w" />
      <feDisplacementMap in="n" in2="w" scale={46} xChannelSelector="R" yChannelSelector="G" result="d" />
      <feColorMatrix in="d" type="matrix" values="0 0 0 0 0.10  0 0 0 0 0.0  0 0 0 0 0.02  3.2 0 0 0 -1.55" />
    </filter>
    <filter id="art-fibers-lite" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.085" numOctaves={2} seed={11} result="n" />
      <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves={1} seed={5} result="w" />
      <feDisplacementMap in="n" in2="w" scale={46} xChannelSelector="R" yChannelSelector="G" result="d" />
      <feColorMatrix in="d" type="matrix" values="0 0 0 0 1  0 0 0 0 0.86  0 0 0 0 0.82  -3.2 0 0 0 1.45" />
    </filter>
    <filter id="art-soft4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" /></filter>
    <filter id="art-soft8" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8" /></filter>
    <filter id="art-soft14" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="14" /></filter>
    <filter id="art-soft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
    <filter id="art-shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26" /></filter>
    <linearGradient id="art-rim-l" x1="1" y1="0" x2="0" y2="0.35">
      <stop offset="0%" stopColor="#B9CCFF" stopOpacity={0} />
      <stop offset="60%" stopColor="#B9CCFF" stopOpacity={0} />
      <stop offset="100%" stopColor="#C8D6FF" stopOpacity={0.6} />
    </linearGradient>
    <linearGradient id="art-rim" x1="0" y1="0" x2="1" y2="0.35">
      <stop offset="0%" stopColor="#B9CCFF" stopOpacity={0} />
      <stop offset="55%" stopColor="#B9CCFF" stopOpacity={0} />
      <stop offset="100%" stopColor="#C8D6FF" stopOpacity={0.75} />
    </linearGradient>
  </defs>
);

// A painted body (a chamber, a lobe, a muscle): radial gradient lit from the top-left, fibrous texture, inner-shadow
// edge, specular highlight, cool rim light on the right/lower edge, thin dark outline.
export const Body: React.FC<{
  id: string; d: string; tone: { hi: string; mid: string; lo: string; edge: string };
  box: [number, number, number, number]; // x0, y0, x1, y1 of the shape (texture + highlight placement)
  light?: [number, number]; fiber?: number; fiberOpacity?: number; inner?: number; spec?: [number, number, number, number, number?] | null;
  rim?: number; rimSide?: "right" | "left"; outline?: string; children?: React.ReactNode;
}> = ({ id, d, tone, box, light = [0.32, 0.26], fiber = 35, fiberOpacity = 0.5, inner = 16, spec, rim = 1, rimSide = "right", outline = "rgba(30,2,6,0.7)", children }) => {
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) * 0.62;
  const sp = spec === undefined ? [x0 + (x1 - x0) * 0.32, y0 + (y1 - y0) * 0.24, (x1 - x0) * 0.2, (y1 - y0) * 0.1, -25] : spec;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-g`} cx={light[0]} cy={light[1]} r={0.95} fx={light[0]} fy={light[1]}>
          <stop offset="0%" stopColor={tone.hi} />
          <stop offset="48%" stopColor={tone.mid} />
          <stop offset="100%" stopColor={tone.lo} />
        </radialGradient>
        <clipPath id={`${id}-c`}><path d={d} /></clipPath>
      </defs>
      <path d={d} fill={`url(#${id}-g)`} />
      <g clipPath={`url(#${id}-c)`}>
        {fiberOpacity > 0 && (
          <g transform={`rotate(${fiber} ${cx} ${cy})`}>
            <rect x={cx - R} y={cy - R} width={2 * R} height={2 * R} filter="url(#art-fibers)" opacity={fiberOpacity} />
            <rect x={cx - R} y={cy - R} width={2 * R} height={2 * R} filter="url(#art-fibers-lite)" opacity={fiberOpacity * 0.45} />
          </g>
        )}
        {children}
        {inner > 0 && <path d={d} fill="none" stroke={tone.edge} strokeWidth={inner * 2.2} opacity={0.85} filter="url(#art-soft8)" />}
        {sp && <ellipse cx={sp[0]} cy={sp[1]} rx={sp[2]} ry={sp[3]} transform={`rotate(${sp[4] ?? -25} ${sp[0]} ${sp[1]})`} fill="#FFF4EE" opacity={0.3} filter="url(#art-soft8)" />}
        {sp && <ellipse cx={sp[0] - sp[2] * 0.15} cy={sp[1] - sp[3] * 0.1} rx={sp[2] * 0.42} ry={sp[3] * 0.32} transform={`rotate(${sp[4] ?? -25} ${sp[0]} ${sp[1]})`} fill="#FFFFFF" opacity={0.32} filter="url(#art-soft4)" />}
      </g>
      {rim > 0 && <path d={d} fill="none" stroke={rimSide === "left" ? "url(#art-rim-l)" : "url(#art-rim)"} strokeWidth={3.2} opacity={rim} />}
      <path d={d} fill="none" stroke={outline} strokeWidth={1.6} />
    </g>
  );
};

// A shaded vessel (aorta, vena cava, a coronary branch): a tube along a smooth centreline, tapering from w0 to w1,
// lit from the top-left whatever its direction (the highlight band slides toward the lit side), with optional cut-open
// ends showing the wall and the dark lumen.
export const Tube: React.FC<{
  pts: Pt[]; w: number | [number, number]; tone: Tone; cap?: "start" | "end" | "both" | null; capTilt?: number;
  outline?: boolean; per?: number; spec?: boolean;
}> = ({ pts, w, tone, cap = null, capTilt = 0.42, outline = true, per = 10, spec = true }) => {
  const c = sample(pts, per);
  const [w0, w1] = typeof w === "number" ? [w, w] : w;
  const W = (t: number) => w0 + (w1 - w0) * t;
  const caps: React.ReactNode[] = [];
  const capAt = (i: number, j: number, key: string) => {
    const p = c[i], q = c[j];
    const ang = (Math.atan2(p[1] - q[1], p[0] - q[0]) * 180) / Math.PI + 90;
    const ww = W(i === 0 ? 0 : 1);
    caps.push(
      <g key={key} transform={`translate(${n2(p[0])} ${n2(p[1])}) rotate(${n2(ang)})`}>
        <ellipse cx={0} cy={0} rx={ww / 2 + 0.5} ry={(ww / 2) * capTilt + 0.5} fill={tone.cut || "#E9A391"} stroke="rgba(40,4,8,0.6)" strokeWidth={1.2} />
        <ellipse cx={0} cy={ww * 0.02} rx={ww * 0.36} ry={ww * 0.36 * capTilt} fill={tone.lumen || "#3A0609"} />
        <ellipse cx={-ww * 0.08} cy={-ww * 0.04 * capTilt} rx={ww * 0.2} ry={ww * 0.12 * capTilt} fill="#FFF" opacity={0.18} />
      </g>
    );
  };
  if (cap === "end" || cap === "both") capAt(c.length - 1, c.length - 2, "e");
  if (cap === "start" || cap === "both") capAt(0, 1, "s");
  const wide = Math.max(w0, w1);
  return (
    <g>
      {outline && <path d={ribbon(c, (t) => W(t) + 3.2)} fill={tone.edge || "rgba(30,2,6,0.75)"} />}
      <path d={ribbon(c, W)} fill={tone.lo} />
      <path d={ribbon(c, (t) => W(t) * 0.8, (t, n) => W(t) * 0.09 * lit(n))} fill={tone.base} />
      <path d={ribbon(c, (t) => W(t) * 0.42, (t, n) => W(t) * 0.2 * lit(n))} fill={tone.hi} opacity={0.85} filter={wide > 14 ? "url(#art-soft2)" : undefined} />
      {spec && wide > 10 && <path d={ribbon(c, (t) => W(t) * 0.09, (t, n) => W(t) * 0.27 * lit(n))} fill="#FFFFFF" opacity={0.42} />}
      {caps}
    </g>
  );
};

// A tapering branch tree: [{pts, w: [w0, w1]}] drawn as thin tubes (coronary arteries, veins, nerves, roots, twigs).
export type Branch = { pts: Pt[]; w: [number, number] };
export const Branches: React.FC<{ list: Branch[]; tone: Tone }> = ({ list, tone }) => (
  <g>
    {list.map((b, i) => <Tube key={i} pts={b.pts} w={b.w} tone={tone} outline per={8} spec={b.w[0] > 6} />)}
  </g>
);

// A crinkled edge (an auricle's rim, a leaf margin): small scallops along an open polyline.
export function scallop(pts: Pt[], depth = 5, every = 14): string {
  const c = sample(pts, 12);
  let acc = 0, d = `M ${P(c[0])}`;
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i];
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1;
    const k = Math.sin((acc / every) * Math.PI * 2) * depth;
    d += ` L ${P([b[0] + (nx / L) * k, b[1] + (ny / L) * k])}`;
  }
  return d;
}
