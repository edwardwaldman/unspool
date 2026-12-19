import React from "react";
import { clamp } from "../anim";
import { sweepStops } from "./common";
import { Stage3D, Box3D, Cam } from "./three";
import { camAt, evAt, project } from "./journey";
import { HiLeaf } from "./iso";
import { Verdict } from "../Overlays";

// The touchscreen journey (how-touchscreens-work, owner reference #6: "Recreate this too"; the reference sets the bar,
// the shot types and the pacing only, everything here is our own design, drawn in code from the refs.md references).
// ONE world and ONE continuous camera, as in journey.tsx: a phone lies flat on black; fingertips, a pen, a wool glove and
// water drops come down onto it from above (flat top-view art held at a height, with a contact shadow that sharpens as
// they land). The cover glass lifts off the phone into an exploded stack (glass / see-through sensor grid / display), the
// camera dives to the grid of diamond electrodes (rows one way, columns the other), lands on one crossing, where the
// charge stands up as arcs and the crossing's reading shows; a finger steals arcs and the readings dip into a heat map;
// the centre of the dip is found; two fingers pinch; plastic and wool change nothing; a glove's knit is seen up close
// with its metal thread lighting; a drop of water fakes a tap. Values are illustrative.
//
// props.touch: { keys (camera, journey.tsx camAt), ev [{t, name, to, dur}] (world parameters, eased), labels (part
//   callouts as in journey.tsx), marks [{t0, t1, kind: "check"|"cross", at: [x, y, z]}] (verdicts pinned to world points),
//   objs: { name: { kind: "finger"|"pen"|"glove"|"drop", path: [{t, x, y, z, a?}] } } }
// World units: px on the phone plane. The phone's screen is 440 x 920 with its top-left at (320, 440).

export const PH = { x: 540, y: 900, w: 460, h: 940, Tb: 26 };
export const SCR = { x: 320, y: 440, w: 440, h: 920 };
export const G = 36; // electrode pitch (refs.md: a real phone's sensor pitch is about 4-5 mm; 6.2 px per mm here)
export const NX = 12, NY = 25;
export const node = (i: number, j: number): [number, number] => [SCR.x + 22 + i * G, SCR.y + 28 + j * G];
export const HL = { glass: "#BFD4E6", grid: "#B8C0CA", charge: "#FFC23D", skin: "#E8B79A", dip: "#FF4D4D", thread: "#DCE3EC", water: "#9CC4E8" };

const P3: React.CSSProperties = { position: "absolute", transformStyle: "preserve-3d" };
type Pt = { t: number; x: number; y: number; z: number; a?: number; op?: number };
type Obj = { kind: string; path: Pt[]; tone?: string };
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// an object's place at time T: eased between path points (each point's t is when it arrives)
export function objAt(o: Obj, T: number): Pt {
  const p = o.path;
  if (T <= p[0].t) return p[0];
  for (let i = 1; i < p.length; i++) {
    if (T < p[i].t) {
      const e = ease(clamp((T - p[i - 1].t) / (p[i].t - p[i - 1].t)));
      const L = (k: keyof Pt, d = 0) => ((p[i - 1][k] as number) ?? d) + (((p[i][k] as number) ?? d) - ((p[i - 1][k] as number) ?? d)) * e;
      return { t: T, x: L("x"), y: L("y"), z: L("z"), a: L("a"), op: L("op", 1) };
    }
  }
  return p[p.length - 1];
}

// ---------------------------------------------------------------------------------------------- readings
// each touch lowers the readings round it (a gaussian dip, illustrative): finger depth 38 (a reading of 62 right under it)
export type Touch = { x: number; y: number; d: number };
export const reading = (x: number, y: number, touches: Touch[]) => {
  let v = 100;
  for (const t of touches) v -= t.d * Math.exp(-((x - t.x) ** 2 + (y - t.y) ** 2) / (2 * (G * 0.62) ** 2));
  return v;
};

// ---------------------------------------------------------------------------------------------- the display (bottom layer)
const Display: React.FC<{ t: number; ripple: { x: number; y: number; t0: number; col: string }[]; T: number; dim: number }> = ({ t, ripple, T, dim }) => {
  const { w, h } = SCR;
  const [s0, s1, s2] = sweepStops(t, 200, 0.18);
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <radialGradient id="tw-a" cx="0.25" cy="0.2" r="0.8"><stop offset="0%" stopColor="#2B3F7A" /><stop offset="60%" stopColor="#141A36" /><stop offset="100%" stopColor="#090B16" /></radialGradient>
        <radialGradient id="tw-b" cx="0.85" cy="0.85" r="0.6"><stop offset="0%" stopColor="#5B2A6E" stopOpacity={0.8} /><stop offset="100%" stopColor="#5B2A6E" stopOpacity={0} /></radialGradient>
        <pattern id="tw-px" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="1" height="3" fill="#FF3B3B" /><rect x="1" width="1" height="3" fill="#3BFF6A" /><rect x="2" width="1" height="3" fill="#3B6BFF" /></pattern>
        <linearGradient id="tw-sw" x1="0" y1="0" x2="1" y2="0.6"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.08} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
      </defs>
      <rect width={w} height={h} rx={44} fill="url(#tw-a)" />
      <rect width={w} height={h} rx={44} fill="url(#tw-b)" />
      {/* our own generic home screen: status dots, the time, four rows of rounded app tiles, a dock (no real OS copied) */}
      <circle cx={w / 2} cy={24} r={9} fill="#05060A" />
      <text x={30} y={30} fontSize={15} fontWeight={700} fill="#E8ECF6" fontFamily="Inter, sans-serif">10:08</text>
      {[0, 1, 2].map((k) => <rect key={k} x={w - 80 + k * 14} y={20} width={9} height={10} rx={2} fill="#E8ECF6" opacity={0.85} />)}
      <text x={w / 2} y={150} textAnchor="middle" fontSize={64} fontWeight={300} fill="#F1F3FA" fontFamily="Inter, sans-serif" letterSpacing={-1}>10:08</text>
      <text x={w / 2} y={182} textAnchor="middle" fontSize={16} fontWeight={500} fill="#AAB3CC" fontFamily="Inter, sans-serif">Sunday 13 December</text>
      {[...Array(16)].map((_, k) => {
        const cx = 48 + (k % 4) * 98, cy = 260 + Math.floor(k / 4) * 112;
        const hue = [205, 150, 30, 340, 260, 190, 45, 120, 0, 280, 170, 220, 95, 315, 15, 240][k];
        return <g key={k}><rect x={cx} y={cy} width={70} height={70} rx={18} fill={`hsl(${hue},55%,${42 + (k % 3) * 6}%)`} />
          <rect x={cx} y={cy} width={70} height={30} rx={18} fill="#fff" opacity={0.12} />
          <rect x={cx + 14} y={cy + 82} width={42} height={7} rx={3.5} fill="#C9D0E2" opacity={0.5} /></g>;
      })}
      <rect x={24} y={h - 130} width={w - 48} height={100} rx={34} fill="#fff" opacity={0.1} />
      {[0, 1, 2, 3].map((k) => <rect key={k} x={48 + k * 98} y={h - 115} width={70} height={70} rx={18} fill={`hsl(${[210, 130, 25, 0][k]},55%,48%)`} />)}
      <rect width={w} height={h} rx={44} fill="url(#tw-px)" opacity={0.07} />
      {ripple.map((r, i) => {
        const k = (T - r.t0) / 0.7;
        if (k < 0 || k > 1) return null;
        return <g key={i}><circle cx={r.x - SCR.x} cy={r.y - SCR.y} r={10 + 70 * k} fill="none" stroke={r.col} strokeWidth={5 * (1 - k)} opacity={1 - k} />
          <circle cx={r.x - SCR.x} cy={r.y - SCR.y} r={26} fill={r.col} opacity={0.35 * (1 - k)} /></g>;
      })}
      <rect width={w} height={h} rx={44} fill="url(#tw-sw)" />
      <rect width={w} height={h} rx={44} fill="#000" opacity={dim} />
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------- the sensor grid (middle layer)
// diamond electrodes (refs.md "ITO electrode pattern"): rows of diamonds joined by narrow necks one way (drive), columns the
// other way (sense), interleaved so they barely overlap; transparent in a real phone, drawn faintly visible here
const diamond = (x: number, y: number, r: number) => `M ${x} ${y - r} L ${x + r} ${y} L ${x} ${y + r} L ${x - r} ${y} Z`;
const GridArt: React.FC<{ lit: number; rowsOn: number; colsOn: number; pulse: number; t: number; heat: (x: number, y: number) => number; heatOn: number; base: number }> = ({ lit, rowsOn, colsOn, pulse, t, heat, heatOn, base }) => {
  const r = G * 0.46;
  const rowCol = "#A9B2BD", colCol = "#848E9B";
  const rows: React.ReactNode[] = [], cols: React.ReactNode[] = [], cells: React.ReactNode[] = [];
  for (let j = 0; j < NY; j++) {
    // lights come on from the bottom row up (rules/visuals.md "Highlighting a part": like office lights)
    const on = clamp(lit * (NY + 6) - (NY - 1 - j)) ;
    const op = base + (0.6 - base) * on;
    const [, y] = node(0, j);
    rows.push(<g key={`r${j}`} opacity={op * rowsOn}>
      <rect x={SCR.x + 4} y={y - 0.9} width={SCR.w - 8} height={1.8} fill={rowCol} opacity={0.5} />
      {[...Array(NX + 1)].map((_, i) => <path key={i} d={diamond(SCR.x + 4 + i * G, y, r)} fill={rowCol} fillOpacity={0.07} stroke={rowCol} strokeWidth={0.8} strokeOpacity={0.65} />)}
    </g>);
  }
  for (let i = 0; i < NX; i++) {
    const [x] = node(i, 0);
    cols.push(<g key={`c${i}`} opacity={(base + (0.7 - base) * clamp(lit * 1.3)) * colsOn}>
      <rect x={x - 0.9} y={SCR.y + 6} width={1.8} height={SCR.h - 12} fill={colCol} opacity={0.45} />
      {[...Array(NY + 1)].map((_, j) => <path key={j} d={diamond(x, SCR.y + 10 + j * G, r * 0.92)} fill={colCol} fillOpacity={0.05} stroke={colCol} strokeWidth={0.8} strokeOpacity={0.55} />)}
    </g>);
  }
  if (heatOn > 0.01) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const [x, y] = node(i, j);
    const d = clamp((100 - heat(x, y)) / 40);
    if (d < 0.03) continue;
    cells.push(<rect key={`h${i}-${j}`} x={x - G / 2} y={y - G / 2} width={G} height={G} fill={HL.dip} opacity={heatOn * (0.1 + 0.6 * d)} />);
  }
  // the scan: a bright band runs down the rows, one row at a time (each crossing re-read about 100 times a second)
  const sy = SCR.y + ((t * 9) % (SCR.h + 200)) - 100;
  return (
    <svg width={SCR.w} height={SCR.h} viewBox={`${SCR.x} ${SCR.y} ${SCR.w} ${SCR.h}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs><linearGradient id="tg-scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={HL.charge} stopOpacity={0} /><stop offset="50%" stopColor={HL.charge} stopOpacity={0.55} /><stop offset="100%" stopColor={HL.charge} stopOpacity={0} /></linearGradient></defs>
      {cells}
      {cols}
      {rows}
      {pulse > 0.01 && <rect x={SCR.x} y={sy - 30} width={SCR.w} height={60} fill="url(#tg-scan)" opacity={pulse} />}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------- top-view props
// a fingertip seen from above (refs.md "fingertip"): the back of the finger, the nail near the tip, cylindrical shading,
// two knuckle creases; the tip is at (0, 0) and the finger runs toward +y
const FingerTop: React.FC<{ id: string; tone?: string; K?: number }> = ({ id, tone = "#E7A88A", K = 1 }) => (
  <svg width={110 * K} height={420 * K} viewBox="-55 -20 110 420" style={{ position: "absolute", left: -55 * K, top: -20 * K, overflow: "visible" }}>
    <defs>
      <linearGradient id={`${id}sk`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#9A5A44" /><stop offset="22%" stopColor={tone} /><stop offset="55%" stopColor="#F4C4A8" /><stop offset="85%" stopColor={tone} /><stop offset="100%" stopColor="#8E5240" /></linearGradient>
      <linearGradient id={`${id}nl`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#D9A99A" /><stop offset="50%" stopColor="#F8DCD2" /><stop offset="100%" stopColor="#CF9C8C" /></linearGradient>
      <radialGradient id={`${id}tip`} cx="0.5" cy="0.1" r="0.6"><stop offset="0%" stopColor="#F9C9B0" /><stop offset="100%" stopColor={tone} stopOpacity={0} /></radialGradient>
    </defs>
    <path d="M -38 400 L -40 60 Q -40 -2 0 -2 Q 40 -2 40 60 L 38 400 Z" fill={`url(#${id}sk)`} />
    <path d="M -36 60 Q -36 6 0 4 Q 36 6 36 60" fill={`url(#${id}tip)`} opacity={0.6} />
    {/* nail: a rounded shield with a pale lunula and a cuticle line */}
    <path d="M -24 98 L -25 40 Q -24 14 0 13 Q 24 14 25 40 L 24 98 Q 0 106 -24 98 Z" fill={`url(#${id}nl)`} stroke="#B98172" strokeWidth={1.4} />
    <path d="M -18 96 Q 0 84 18 96" fill="#FFF3EE" opacity={0.6} />
    <path d="M -26 101 Q 0 110 26 101" fill="none" stroke="#B5705C" strokeWidth={2} opacity={0.7} />
    <path d="M -14 22 Q 0 18 14 22 L 12 60 Q 0 58 -12 60 Z" fill="#fff" opacity={0.25} />
    {[190, 205, 300].map((y, k) => <path key={k} d={`M -26 ${y} Q 0 ${y + 8} 26 ${y}`} fill="none" stroke="#A5644F" strokeWidth={1.6} opacity={0.55} />)}
  </svg>
);
// a plain click pen from above (refs.md "ballpoint pen"): white plastic barrel, grey rubber grip, the metal tip cone at
// (0, 0), a clip near the far end
const PenTop: React.FC<{ id: string; K?: number }> = ({ id, K = 1 }) => (
  <svg width={60 * K} height={520 * K} viewBox="-30 -10 60 520" style={{ position: "absolute", left: -30 * K, top: -10 * K, overflow: "visible" }}>
    <defs>
      <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#8D939C" /><stop offset="30%" stopColor="#F3F5F8" /><stop offset="55%" stopColor="#FFFFFF" /><stop offset="100%" stopColor="#9AA0A9" /></linearGradient>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#1A2B4A" /><stop offset="45%" stopColor="#3D63A8" /><stop offset="100%" stopColor="#13213C" /></linearGradient>
      <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#6C7077" /><stop offset="50%" stopColor="#E8EBEF" /><stop offset="100%" stopColor="#5E6268" /></linearGradient>
    </defs>
    <path d="M -2 0 L 2 0 L 6 22 L -6 22 Z" fill={`url(#${id}m)`} />
    <path d="M -6 22 L 6 22 L 15 70 L -15 70 Z" fill={`url(#${id}b)`} />
    <rect x={-16} y={70} width={32} height={110} rx={5} fill={`url(#${id}g)`} />
    {[...Array(12)].map((_, k) => <rect key={k} x={-16} y={76 + k * 9} width={32} height={2} fill="#0B1424" opacity={0.5} />)}
    <rect x={-16} y={180} width={32} height={320} rx={4} fill={`url(#${id}b)`} />
    <rect x={-4} y={380} width={8} height={115} rx={3} fill={`url(#${id}m)`} />
    <rect x={-10} y={490} width={20} height={14} rx={4} fill="#3D63A8" />
  </svg>
);
// a knitted wool glove's finger from above (refs.md "knitted wool glove"): heather grey, columns of V stitches (each V two
// loops), a softer fuzzy edge; `metal` lights the touchscreen kind's conductive thread worked into the tip
export const knitV = (x: number, y: number, w: number, h: number) => `M ${x - w} ${y - h} Q ${x - w * 0.2} ${y} ${x} ${y + h * 0.35} M ${x + w} ${y - h} Q ${x + w * 0.2} ${y} ${x} ${y + h * 0.35}`;
const GloveTop: React.FC<{ id: string; metal: number; t: number; K?: number }> = ({ id, metal, t, K = 1 }) => {
  // knit: columns of V stitches, each V two plump loops leaning in (refs.md "knitted wool glove"), heather grey with
  // lighter fibres; the touchscreen kind has a silver-white thread plated into the tip stitches
  const cols = 8, rows = 34, sw = 12, sh = 12;
  const vs: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = -42 + c * sw + 6, y = 4 + r * sh;
    const tipZone = y < 96;
    const shade = 0.5 + 0.5 * Math.sin(((c + 0.5) / cols) * Math.PI);
    const g = (k: number) => Math.round(k * shade);
    const fill = `rgb(${g(150 + ((r * 7 + c * 13) % 20))},${g(150 + ((r * 7 + c * 13) % 20))},${g(160)})`;
    const lit = tipZone && metal > 0.01 && (r + c) % 2 === 0;
    for (const side of [-1, 1]) {
      const cx = x + side * sw * 0.24, cy = y + sh * 0.2;
      vs.push(<ellipse key={`${r}-${c}-${side}`} cx={cx} cy={cy} rx={sw * 0.27} ry={sh * 0.62} transform={`rotate(${side * -28} ${cx} ${cy})`} fill={fill} stroke={`rgb(${g(70)},${g(70)},${g(78)})`} strokeWidth={0.8} />);
      vs.push(<path key={`f${r}-${c}-${side}`} d={`M ${cx - side * 1.5} ${cy - sh * 0.4} q ${side * 1.2} ${sh * 0.4} 0 ${sh * 0.8}`} stroke="#fff" strokeOpacity={0.18} strokeWidth={0.7} fill="none" />);
      if (lit) {
        const tw = 0.65 + 0.35 * Math.sin(t / 5 + r * 0.9 + c + side);
        vs.push(<ellipse key={`m${r}-${c}-${side}`} cx={cx} cy={cy} rx={sw * 0.13} ry={sh * 0.5} transform={`rotate(${side * -28} ${cx} ${cy})`} fill="none" stroke="#F2F7FF" strokeWidth={1.3} opacity={metal * tw} />);
      }
    }
  }
  return (
    <svg width={120 * K} height={440 * K} viewBox="-60 -20 120 440" style={{ position: "absolute", left: -60 * K, top: -20 * K, overflow: "visible" }}>
      <defs><clipPath id={`${id}c`}><path d="M -46 420 L -48 56 Q -48 -4 0 -4 Q 48 -4 48 56 L 46 420 Z" /></clipPath>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#000" stopOpacity={0.6} /><stop offset="30%" stopColor="#000" stopOpacity={0} /><stop offset="70%" stopColor="#000" stopOpacity={0} /><stop offset="100%" stopColor="#000" stopOpacity={0.6} /></linearGradient></defs>
      <path d="M -46 420 L -48 56 Q -48 -4 0 -4 Q 48 -4 48 56 L 46 420 Z" fill="#55585F" />
      <g clipPath={`url(#${id}c)`}>{vs}<rect x={-60} y={-20} width={120} height={440} fill={`url(#${id}s)`} /></g>
      {metal > 0.01 && <path d="M -44 88 Q 0 98 44 88" fill="none" stroke="#EAF2FF" strokeWidth={2} opacity={0.5 * metal} />}
    </svg>
  );
};

// a held-up thing: flat art at height z with a contact shadow on the glass that sharpens and darkens as it lands
const Held: React.FC<{ p: Pt; z0: number; kind: string; id: string; t: number; metal?: number; tone?: string }> = ({ p, z0, kind, id, t, metal = 0, tone }) => {
  const h = Math.max(0, p.z);
  const sh = clamp(1 - h / 260);
  const K = kind === "glove" ? 8 : 4;
  const sc = kind === "finger" ? 1.3 : kind === "glove" ? 1.25 : 1.15;
  const art = kind === "finger" ? <FingerTop id={id} tone={tone} K={K} /> : kind === "pen" ? <PenTop id={id} K={K} /> : kind === "glove" ? <GloveTop id={id} metal={metal} t={t} K={K} /> : null;
  const wdt = kind === "pen" ? 26 : kind === "glove" ? 112 : 98;
  return (<>
    <div style={{ position: "absolute", left: p.x - wdt * 0.6 - h * 0.08, top: p.y - 20 + h * 0.12, width: wdt * 1.2 + h * 0.16, height: 360, borderRadius: wdt,
      background: "#000", opacity: (0.25 + 0.5 * sh) * (p.op ?? 1), filter: `blur(${4 + h * 0.08}px)`, transformOrigin: `${wdt * 0.6}px 20px`, transform: `translateZ(${z0 + 0.6}px) rotateZ(${p.a ?? 0}deg)` }} />
    <div style={{ position: "absolute", left: p.x, top: p.y, width: 0, height: 0, opacity: p.op ?? 1, transformOrigin: "0 0", transform: `translateZ(${z0 + h + 1}px) rotateZ(${p.a ?? 0}deg) scale(${sc / K})` }}>{art}</div>
  </>);
};
// a water drop on the glass (refs.md "water drop on glass"): a lens-like dome, dark refracted rim, a bright highlight,
// a caustic spot on the far side; while it falls it is a small bead above its shadow
const Drop: React.FC<{ p: Pt; z0: number; r: number }> = ({ p, z0, r }) => {
  const h = Math.max(0, p.z), land = clamp(1 - h / 40);
  const rr = r * (0.55 + 0.45 * land);
  return (<>
    <div style={{ position: "absolute", left: p.x - rr, top: p.y - rr * 0.9, width: rr * 2, height: rr * 1.8, borderRadius: "50%", background: "#000", opacity: 0.35 * (p.op ?? 1), filter: `blur(${3 + h * 0.06}px)`, transform: `translateZ(${z0 + 0.5}px)` }} />
    <HiLeaf x={p.x - rr} y={p.y - rr * 0.92} w={rr * 2} h={rr * 1.84} K={8} pre={`translateZ(${z0 + 1 + h}px)`} op={p.op ?? 1}>
      <defs><radialGradient id={`dr${Math.round(p.x)}`} cx="0.42" cy="0.38" r="0.62"><stop offset="0%" stopColor="#CFE6FF" stopOpacity={0.25} /><stop offset="70%" stopColor="#5E86B8" stopOpacity={0.35} /><stop offset="100%" stopColor="#0B1830" stopOpacity={0.85} /></radialGradient></defs>
      <ellipse cx={rr} cy={rr * 0.92} rx={rr} ry={rr * 0.92} fill={`url(#dr${Math.round(p.x)})`} stroke="#A9CCF5" strokeOpacity={0.6} strokeWidth={rr * 0.04} />
      <ellipse cx={rr * 0.68} cy={rr * 0.55} rx={rr * 0.26} ry={rr * 0.16} fill="#fff" opacity={0.85} transform={`rotate(-30 ${rr * 0.68} ${rr * 0.55})`} />
      <ellipse cx={rr * 1.3} cy={rr * 1.35} rx={rr * 0.22} ry={rr * 0.1} fill="#DDEBFF" opacity={0.45} />
    </HiLeaf>
  </>);
};

// ---------------------------------------------------------------------------------------------- charge arcs (upright)
// field lines between a crossing's row diamond and its column diamond, standing up out of the grid like little bridges;
// near a conductor they stretch up toward it and turn the conductor's colour (the charge it steals). Drawn K times large.
const ArcCard: React.FC<{ x: number; y: number; z: number; rot: number; on: number; steal: number; t: number; seed: number; hue?: string }> = ({ x, y, z, rot, on, steal, t, seed, hue = HL.charge }) => {
  const w = G * 1.2, h = G * 1.5, K = 10;
  const arcs = [0.2, 0.3, 0.4];
  return (
    <div style={{ ...P3, left: x, top: y, width: 0, height: 0, transform: `translateZ(${z}px) rotateZ(${rot}deg)` }}>
      <div style={{ position: "absolute", left: -w / 2, top: 0, width: w * K, height: h * K, transformOrigin: "0 0", transform: `rotateX(90deg) scale(${1 / K})`, opacity: on }}>
        <svg width={w * K} height={h * K} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs><filter id="tw-bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={0.9} /></filter></defs>
          {/* svg y runs up from the grid (rotateX(90) stands the card up with local y -> height) */}
          {arcs.map((a, k) => {
            const half = w * a, peak = h * (0.18 + a * 0.45) * (1 + steal * (1.2 + k * 0.3));
            const cx = w / 2;
            const d = steal > 0.02 && k === 2
              ? `M ${cx - half} 0 C ${cx - half} ${peak * 0.8}, ${cx - 2} ${peak * 0.9}, ${cx} ${h}`
              : `M ${cx - half} 0 C ${cx - half} ${peak}, ${cx + half} ${peak}, ${cx + half} 0`;
            const col = k >= 3 - Math.round(steal * 3) ? "#FFE6B0" : hue;
            const dash = (t * 0.9 + seed * 7 + k * 5) % 12;
            return <g key={k}>
              <path d={d} fill="none" stroke={col} strokeWidth={3.4} opacity={0.22} strokeLinecap="round" filter="url(#tw-bloom)" />
              <path d={d} fill="none" stroke="#FFF1C2" strokeWidth={0.7} opacity={0.95} strokeLinecap="round" />
              <path d={d} fill="none" stroke="#FFF3D6" strokeWidth={0.55} strokeDasharray="3 9" strokeDashoffset={-dash} opacity={0.9} />
            </g>;
          })}
        </svg>
      </div>
    </div>
  );
};

// HiLeaf with soft edges (a radial mask), so a crisp macro window never shows its border against the softer grid
const SoftLeaf: React.FC<{ x: number; y: number; w: number; h: number; K: number; pre: string; op: number; children: React.ReactNode }> = ({ x, y, w, h, K, pre, op, children }) => {
  const m = "radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%)";
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w * K, height: h * K, transformOrigin: "0 0", transform: `${pre} scale(${1 / K})`, opacity: op, WebkitMaskImage: m, maskImage: m }}>
      <svg width={w * K} height={h * K} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{children}</svg>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------- the world
type Label = { t0: number; t1: number; name: string; model?: string; role?: string; tm?: number; tr?: number; col?: string; at: [number, number, number]; side?: number; ly?: number };

export const TouchJourney: React.FC<{ P: any; T: number; f: number; style: any }> = ({ P, T, f, style }) => {
  const J = P.touch;
  const pose = camAt(T, J.keys);
  const q = (name: string, def = 0) => evAt(T, J.ev, name, def);
  const lift = q("lift");           // 0: the stack assembled, 1: the cover glass and the sensor grid lifted apart
  const glassOp = 1 - q("glassOff");
  const gridLit = q("gridLit"), gridSeen = q("gridSeen");
  const zDisp = PH.Tb, zGrid = PH.Tb + 2 + lift * 70, zGlass = PH.Tb + 4 + lift * 150;
  const zTop = PH.Tb + 5; // the glass surface when assembled: things land here

  // the objects and the touches they make (a conductor within 6 px of the glass counts; values illustrative)
  const objs: Record<string, Obj> = J.objs || {};
  const at: Record<string, Pt> = {};
  for (const [k, o] of Object.entries(objs)) at[k] = objAt(o, T);
  // readings fall only where a conductor touches; each touch is gated by its own event (J.touches: {obj, ev, d, dy})
  const touches: Touch[] = [];
  for (const tc of J.touches || []) {
    const p = at[tc.obj], g = q(tc.ev);
    if (!p || g < 0.01) continue;
    touches.push({ x: p.x, y: p.y + (tc.dy ?? 0), d: tc.d * g * clamp(1 - p.z / 30) });
  }
  const heatOn = q("heat");
  const heat = (x: number, y: number) => reading(x, y, touches);

  // perspective: the eye must stay in front of everything drawn (a point behind it blanks the frame in the render browser)
  const sx = Math.sin((pose.rx * Math.PI) / 180), cxz = Math.cos((pose.rx * Math.PI) / 180);
  const a = (pose.rz * Math.PI) / 180, nx = Math.sin(a), ny = Math.cos(a);
  let reach = 0;
  const pts: [number, number, number][] = [[PH.x - PH.w / 2, PH.y - PH.h / 2, 0], [PH.x + PH.w / 2, PH.y - PH.h / 2, 0], [PH.x - PH.w / 2, PH.y + PH.h / 2, 0], [PH.x + PH.w / 2, PH.y + PH.h / 2, 0],
    [PH.x - PH.w / 2, PH.y + PH.h / 2, zGlass + 20], [PH.x + PH.w / 2, PH.y + PH.h / 2, zGlass + 20]];
  for (const p of Object.values(at)) { pts.push([p.x - 60, p.y + 420, zTop + p.z + 4]); pts.push([p.x + 60, p.y + 420, zTop + p.z + 4]); pts.push([p.x, p.y, zTop + p.z + 4]); }
  for (const [x, y, z] of pts) reach = Math.max(reach, ((x - pose.fx) * nx + (y - pose.fy) * ny) * sx + z * cxz);
  const persp = Math.max(1700, pose.s * reach * 1.3 + 300);
  const cam: Cam = { fx: pose.fx, fy: pose.fy, s: pose.s, rx: pose.rx, rz: pose.rz, ry: pose.ry, cx: P.cx ?? 540, cy: P.cy ?? 900, persp };

  // ripples on the display where a tap registers (world events "tapA" etc. carry their own place in J.taps)
  const ripple = (J.taps || []).filter((r: any) => T >= r.t && T < r.t + 0.8).map((r: any) => ({ x: r.x, y: r.y, t0: r.t, col: r.col || "#C8F23C" }));
  // charge arcs at the crossings round the focus node (only when the camera is close enough to see them)
  const arcsOn = q("arcs");
  const arcNodes: [number, number][] = [];
  if (arcsOn > 0.01) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const [x, y] = node(i, j);
    if (Math.hypot(x - pose.fx, y - pose.fy) < G * (pose.s > 8 ? 2.3 : pose.s > 4.5 ? 3.2 : 4.2)) arcNodes.push([i, j]);
  }
  const nums = q("nums"), numsWide = q("numsWide");
  const scan = q("scan");
  const metal = q("metal");
  // the macro window (crisp diamonds, crossing dots, readings) round the two macro landings
  const macro = clamp((pose.s - 3) / 2);
  const MW = J.macro || { i0: 1, j0: 7, n: 10 };
  const [mx0, my0] = node(MW.i0, MW.j0);
  const mw = (MW.n - 1) * G + G, mxl = mx0 - G / 2, myt = my0 - G / 2;
  const valCol = (v: number) => (v > 97 ? "#E9EEF6" : v > 85 ? "#D9C8FF" : "#FFFFFF");
  const centre = q("centre");
  const ctr = J.centre || { x: 535, y: 915 };

  return (
    <>
      <Stage3D cam={cam}>
        {/* the phone: a dark aluminium frame block, the display, the sensor grid and the cover glass above it */}
        <div style={{ position: "absolute", left: PH.x - PH.w / 2 - 50, top: PH.y - PH.h / 2 - 30, width: PH.w + 100, height: PH.h + 110, borderRadius: 120, background: "#000", opacity: 0.85, filter: "blur(30px)", transform: "translateZ(0.3px)" }} />
        <Box3D x={PH.x - PH.w / 2} y={PH.y - PH.h / 2} w={PH.w} h={PH.Tb} d={PH.h} radius={64} topBg="#05060A"
          sides={{ s: "linear-gradient(#5A606A, #1E2126)", e: "linear-gradient(to right, #4A5058, #1A1C20)", w: "linear-gradient(to right, #1A1C20, #4A5058)", n: "#25282E" }} />
        <div style={{ position: "absolute", left: SCR.x, top: SCR.y, width: SCR.w, height: SCR.h, transform: `translateZ(${zDisp + 0.5}px)` }}>
          <Display t={f} ripple={ripple} T={T} dim={0.88 * q("dim")} />
        </div>
        {/* sensor grid: nearly invisible under the assembled glass (it is transparent), shown once the camera goes inside */}
        <div style={{ position: "absolute", left: SCR.x, top: SCR.y, width: SCR.w, height: SCR.h, transform: `translateZ(${zGrid + 0.5}px)`, opacity: Math.max(0.05, gridSeen) }}>
          <GridArt lit={gridLit} rowsOn={1} colsOn={1} pulse={scan} t={f} heat={heat} heatOn={heatOn} base={0.18} />
        </div>
        {/* readings on every crossing for the wide heat-map views (illustrative values) */}
        {numsWide > 0.01 && <HiLeaf x={SCR.x} y={SCR.y} w={SCR.w} h={SCR.h} K={3} pre={`translateZ(${zGrid + 1.2}px)`} op={numsWide}>
          {[...Array(NY)].map((_, j) => [...Array(NX)].map((__, i) => {
            const [x, y] = node(i, j); const v = Math.round(heat(x, y));
            return <text key={`${i}-${j}`} x={x - SCR.x} y={y - SCR.y + 4} fontSize={10.5} textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace" fontWeight={700} fill={valCol(v)} opacity={v > 97 ? 0.55 : 1}>{v}</text>;
          }))}
        </HiLeaf>}
        {/* macro window: crisp electrodes, glowing crossing dots and readings round the landing node */}
        {macro > 0.01 && gridSeen > 0.2 && <SoftLeaf x={mxl} y={myt} w={mw} h={mw} K={10} pre={`translateZ(${zGrid + 1}px)`} op={macro}>
          {[...Array(MW.n)].map((_, jj) => [...Array(MW.n)].map((__, ii) => {
            const [x, y] = node(MW.i0 + ii, MW.j0 + jj); const lx = x - mxl, ly = y - myt;
            const v = heat(x, y), d = clamp((100 - v) / 40);
            return <g key={`${ii}-${jj}`}>
              <path d={diamond(lx - G / 2, ly, G * 0.46)} fill="#C8D3DE" fillOpacity={0.08} stroke="#E6EEF6" strokeWidth={0.45} strokeOpacity={0.8} />
              <path d={`M ${lx - G / 2 - G * 0.4} ${ly - 0.6} L ${lx - G / 2} ${ly - G * 0.4} L ${lx - G / 2 + G * 0.4} ${ly - 0.6}`} fill="none" stroke="#FFFFFF" strokeWidth={0.35} strokeOpacity={0.5} />
              <path d={diamond(lx, ly - G / 2, G * 0.42)} fill="#9AA6B4" fillOpacity={0.06} stroke="#C9D3DE" strokeWidth={0.45} strokeOpacity={0.65} />
              <rect x={lx - 3} y={ly - 0.7} width={6} height={1.4} fill="#E6EEF6" opacity={0.7} />
              <circle cx={lx} cy={ly} r={1.6 + 1.6 * d} fill={d > 0.05 ? HL.dip : HL.charge} opacity={(0.25 + 0.6 * gridLit) * (d > 0.05 ? 1 : 0.35 + 0.65 * arcsOn)} />
              <circle cx={lx} cy={ly} r={4 + 4 * d} fill={d > 0.05 ? HL.dip : HL.charge} opacity={(0.06 + 0.16 * gridLit) * (d > 0.05 ? 1 : arcsOn)} />
              {nums > 0.01 && <text x={lx + 6} y={ly - 6} fontSize={6.2} fontFamily="'DejaVu Sans Mono', monospace" fontWeight={700} fill={valCol(v)} opacity={nums}>{Math.round(v)}</text>}
            </g>;
          }))}
        </SoftLeaf>}
        {/* charge arcs standing on the crossings */}
        {arcNodes.map(([i, j]) => {
          const [x, y] = node(i, j);
          let steal = 0;
          for (const t of touches) steal = Math.max(steal, clamp(1 - Math.hypot(x - t.x, y - t.y) / (G * 1.6)) * (t.d / 38));
          return <ArcCard key={`a${i}-${j}`} x={x} y={y} z={zGrid + 1.5} rot={-pose.rz} on={arcsOn} steal={steal * q("steal")} t={f} seed={i * 31 + j} />;
        })}
        {/* the centre of the dip: a crosshair ring between the crossings (the phone interpolates finer than the grid) */}
        {centre > 0.01 && <HiLeaf x={ctr.x - 40} y={ctr.y - 40} w={80} h={80} K={8} pre={`translateZ(${zGrid + 2}px)`} op={centre}>
          <circle cx={40} cy={40} r={14 + 10 * (1 - centre)} fill="none" stroke={HL.dip} strokeWidth={2.2} />
          <circle cx={40} cy={40} r={3} fill="#fff" />
          {[0, 90, 180, 270].map((d) => <line key={d} x1={40 + Math.cos((d * Math.PI) / 180) * 18} y1={40 + Math.sin((d * Math.PI) / 180) * 18} x2={40 + Math.cos((d * Math.PI) / 180) * 30} y2={40 + Math.sin((d * Math.PI) / 180) * 30} stroke="#fff" strokeWidth={1.6} />)}
        </HiLeaf>}
        {/* the cover glass: a clear slab with a bright edge, a soft reflection and a moving sweep */}
        {glassOp > 0.01 && (() => {
          const [s0, s1, s2] = sweepStops(f + 30, 170, 0.14);
          return <div style={{ position: "absolute", left: PH.x - PH.w / 2 + 3, top: PH.y - PH.h / 2 + 3, width: PH.w - 6, height: PH.h - 6, borderRadius: 60, transform: `translateZ(${zGlass + 0.8}px)`, opacity: glassOp,
            background: `linear-gradient(125deg, rgba(255,255,255,0) ${s0 * 100}%, rgba(255,255,255,${0.16 + 0.1 * lift}) ${s1 * 100}%, rgba(255,255,255,0) ${s2 * 100}%), linear-gradient(160deg, rgba(190,220,255,${0.05 + 0.08 * lift}), rgba(255,255,255,0.02) 40%, rgba(160,200,255,${0.04 + 0.08 * lift}))`,
            boxShadow: `inset 0 0 0 2px rgba(200,230,255,${0.25 + 0.35 * lift}), inset 0 0 24px rgba(160,210,255,${0.1 + 0.2 * q("glassLit")})` }} />;
        })()}
        {/* things that come down onto the glass */}
        {Object.entries(objs).map(([k, o]) => {
          const p = at[k];
          if ((p.op ?? 1) < 0.01) return null;
          if (o.kind === "drop") return <Drop key={k} p={p} z0={zTop} r={42} />;
          return <Held key={k} p={p} z0={zTop} kind={o.kind} id={`th-${k}`} t={f} metal={o.kind === "glove" ? metal : 0} tone={o.tone} />;
        })}
      </Stage3D>
      {/* verdicts pinned to world points (the contest: who registers a tap) */}
      {(J.marks || []).map((m: any, i: number) => {
        if (T < m.t0 || T > m.t1 + 0.3) return null;
        const [x, y] = project(cam, m.at[0], m.at[1], m.at[2]);
        return <Verdict key={i} f={f} at={Math.round(m.t0 * 30)} kind={m.kind} x={x} y={y} style={style} size={m.size ?? 96} hideAt={Math.round(m.t1 * 30)} />;
      })}
      {/* camera look: vignette always; macro edge blur; the top of the stage dark for the captions */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 75% 50% at 50% 47%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 700, background: "linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.78) 38%, rgba(0,0,0,0.4) 70%, rgba(0,0,0,0) 100%)" }} />
      {pose.s > 5 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, backdropFilter: `blur(${(7 * clamp((pose.s - 5) / 7)).toFixed(1)}px)`,
        WebkitMaskImage: "radial-gradient(ellipse 60% 30% at 50% 47%, transparent 50%, #000 100%)", maskImage: "radial-gradient(ellipse 60% 30% at 50% 47%, transparent 50%, #000 100%)" }} />}
      <PartLabels labels={J.labels || []} T={T} cam={cam} />
    </>
  );
};

// part callouts (rules/visuals.md "Highlighting a part"): a ring dot ON the part in its colour, a thin leader line, a
// three-line label in the dark open space (PART / what it really is / its role), each line on the word that says it
export const PartLabels: React.FC<{ labels: Label[]; T: number; cam: Cam }> = ({ labels, T, cam }) => (
  <>{labels.map((lb, i) => {
    if (T < lb.t0 - 0.1 || T > lb.t1 + 0.4) return null;
    const a = clamp((T - lb.t0) / 0.25) * (1 - clamp((T - lb.t1) / 0.35));
    const [x, y] = project(cam, lb.at[0], lb.at[1], lb.at[2]);
    const side = lb.side ?? -1;
    const lw = 360, lh = 112;
    const lx = side < 0 ? 64 : 1080 - 150 - lw, ly = lb.ly ?? 500;
    const ln = (t?: number) => (t === undefined ? 1 : clamp((T - t) / 0.25));
    const col = lb.col || "#FFFFFF";
    const ex = side < 0 ? lx + 4 : lx + lw - 4, ey = ly + lh + 4;
    const draw = clamp((T - lb.t0) / 0.35);
    return (
      <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: a }}>
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
          <line x1={x} y1={y} x2={x + (ex - x) * draw} y2={y + (ey - y) * draw} stroke="rgba(255,255,255,0.7)" strokeWidth={1.6} />
          <circle cx={x} cy={y} r={10} fill="none" stroke={col} strokeWidth={2.6} />
          <circle cx={x} cy={y} r={3.4} fill={col} />
        </svg>
        <div style={{ position: "absolute", left: lx - 50, top: ly - 40, width: lw + 120, height: lh + 80, background: "radial-gradient(closest-side, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%)" }} />
        <div style={{ position: "absolute", left: lx, top: ly, width: lw, fontFamily: "Inter, 'DejaVu Sans', sans-serif", whiteSpace: "nowrap", textShadow: "0 2px 10px rgba(0,0,0,0.95)" }}>
          <div style={{ fontSize: 27, letterSpacing: "0.2em", fontWeight: 600, color: "#F4F5F7" }}><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 6, background: col, marginRight: 12, verticalAlign: "middle", boxShadow: `0 0 12px ${col}` }} />{lb.name}</div>
          {lb.model && <div style={{ fontSize: 23, color: "#A4AAB6", marginTop: 6, opacity: ln(lb.tm), transform: `translateY(${(1 - ln(lb.tm)) * 6}px)` }}>{lb.model}</div>}
          {lb.role && <div style={{ fontSize: 23, color: "#727986", marginTop: 4, opacity: ln(lb.tr), transform: `translateY(${(1 - ln(lb.tr)) * 6}px)` }}>{lb.role}</div>}
        </div>
      </div>
    );
  })}</>
);
