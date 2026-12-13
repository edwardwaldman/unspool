import React from "react";
import { clamp } from "../anim";
import { camAt, evAt } from "./journey";
import { Verdict } from "../Overlays";

// how-touchscreens-work, round 2 (owner: "compare why theirs is much better in detail"). Two new worlds, our own design,
// drawn in code from the refs.md references (nothing traced from the reference reel):
//
// XSecWorld: the screen cut through, seen from the side, as the main explaining shot. A graphite phone frame with a
//   bevelled cover glass, the sensor film with its see-through electrode pads (a drive pad and a sense pad per crossing),
//   the OLED pixel row and the backplate. The charge is the only bright colour: thin gold filaments with bloom that rise
//   from each drive pad through the glass and fall back to its sense pad. A conductor near the glass (a fingertip, a glove's
//   metal thread, a water drop) pulls the nearest filaments up into itself and the readings under it drop; plastic and
//   wool change nothing. A row of 5 large readings sits under the stack (values illustrative); red marks only a dip.
//   One 2D camera on the reel clock (journey.tsx camAt keys: fx, fy, s), so every cross-section shot is one continuous
//   camera: in through the glass edge, along the stack, down to one crossing, back out.
// HandScene: short real-world shots with stakes. A phone held in a gloved hand in falling snow with an incoming call
//   (generic call screen, invented caller), a wool fingertip that cannot answer, a touchscreen glove that can; and a phone
//   in the rain whose drops fake a tap. Generic UI, our own drawing, no real OS look.

// ------------------------------------------------------------------------------------------------- helpers
const rnd = (i: number) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
type Pt = { t: number; x: number; y: number; a?: number; op?: number };
type Obj = { kind: string; path: Pt[] };
function at(o: Obj, T: number): Pt {
  const p = o.path;
  if (T <= p[0].t) return p[0];
  for (let i = 1; i < p.length; i++) if (T < p[i].t) {
    const e = ease(clamp((T - p[i - 1].t) / (p[i].t - p[i - 1].t)));
    const L = (k: keyof Pt, d = 0) => ((p[i - 1][k] as number) ?? d) + (((p[i][k] as number) ?? d) - ((p[i - 1][k] as number) ?? d)) * e;
    return { t: T, x: L("x"), y: L("y"), a: L("a"), op: L("op", 1) };
  }
  return p[p.length - 1];
}
export const XC = { gold: "#FFC23D", goldCore: "#FFF1C2", dip: "#FF4D4D", skin: "#E8B79A", glass: "#BFD4E6", silver: "#DCE3EC", water: "#9CC4E8" };

// ------------------------------------------------------------------------------------------------- cross-section geometry
// world px; the glass runs from the bevelled phone edge at x = EDGE to the right past the frame
export const XS = { EDGE: -260, GT: 820, GB: 900, PAD: 913, PH: 9, DISP: 938, BP: 968, BOT: 1040, Pp: 120 };
const crossX = (c: number) => c * XS.Pp;
const SIG = XS.Pp * 0.85;

// a fingertip seen from the side, big and sculpted (refs.md "Fingertip (side view, macro)"): skin with subsurface warmth at
// the rim, a soft specular streak on the back, the nail on the back edge, print ridges on the pad. Tip at (0, 0) pointing
// down, the finger running up; `glow` lights the pad where the charge flows in.
const FingerSide: React.FC<{ id: string; glow: number; t: number }> = ({ id, glow, t }) => {
  const R = 128, L = 1100;
  const body = `M ${-R} ${-R} A ${R} ${R * 1.02} 0 0 0 ${R} ${-R} L ${R + 8} ${-L} L ${-R - 8} ${-L} Z`;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}sk`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8C3F2C" /><stop offset="9%" stopColor="#C9735A" /><stop offset="30%" stopColor="#E9AE92" />
          <stop offset="58%" stopColor="#F5CDB6" /><stop offset="80%" stopColor="#DE9C80" /><stop offset="94%" stopColor="#B5624A" /><stop offset="100%" stopColor="#7A3424" />
        </linearGradient>
        <radialGradient id={`${id}tip`} cx="0.5" cy="0.92" r="0.6"><stop offset="0%" stopColor="#FF9A7A" stopOpacity={0.55} /><stop offset="100%" stopColor="#FF9A7A" stopOpacity={0} /></radialGradient>
        <radialGradient id={`${id}gl`} cx="0.5" cy="1" r="0.75"><stop offset="0%" stopColor="#FFE3A0" stopOpacity={0.95} /><stop offset="35%" stopColor="#FFB23D" stopOpacity={0.55} /><stop offset="100%" stopColor="#FF8A2A" stopOpacity={0} /></radialGradient>
        <linearGradient id={`${id}nl`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#E9C3B6" /><stop offset="60%" stopColor="#FBE9E2" /><stop offset="100%" stopColor="#C99A8A" /></linearGradient>
        <clipPath id={`${id}cl`}><path d={body} /></clipPath>
        <filter id={`${id}bl`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={10} /></filter>
      </defs>
      <path d={body} fill={`url(#${id}sk)`} />
      <g clipPath={`url(#${id}cl)`}>
        <ellipse cx={0} cy={-60} rx={R * 1.1} ry={150} fill={`url(#${id}tip)`} />
        {/* print ridges on the pad (the side facing the glass): fine contour lines following the tip */}
        {[...Array(22)].map((_, k) => {
          const r = 24 + k * 9, cx = -10, cy = -R + 10 - k * 1.5;
          const p0 = (deg: number) => [cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r * 0.92];
          const [ax, ay] = p0(35), [bx, by] = p0(165);
          return <path key={k} d={`M ${ax} ${ay} A ${r} ${r * 0.92} 0 0 1 ${bx} ${by}`} fill="none" stroke="#8E4632" strokeWidth={1.4} opacity={0.2 - k * 0.006} />;
        })}
        {/* skin creases further up, a soft specular streak along the back */}
        {[520, 560, 820].map((y, k) => <path key={k} d={`M ${-R - 10} ${-y} Q 0 ${-y + 26} ${R + 10} ${-y - 8}`} fill="none" stroke="#A55A44" strokeWidth={3} opacity={0.35} />)}
        <path d={`M ${R * 0.38} ${-R * 0.4} Q ${R * 0.62} ${-R * 1.3} ${R * 0.55} ${-L}`} fill="none" stroke="#FFF4EC" strokeWidth={26} opacity={0.22} filter={`url(#${id}bl)`} />
        {/* the warm glow where the charge flows in */}
        {glow > 0.01 && <ellipse cx={-6} cy={-34} rx={R * 1.05} ry={120} fill={`url(#${id}gl)`} opacity={glow * (0.85 + 0.15 * Math.sin(t / 3))} />}
      </g>
      {/* the nail on the back edge: a thin curved shell near the tip, standing slightly proud of the skin */}
      <path d={`M ${R - 10} ${-R * 0.7} Q ${R + 14} ${-R * 1.3} ${R + 10} ${-R * 2.35} L ${R - 6} ${-R * 2.3} Q ${R - 2} ${-R * 1.35} ${R - 24} ${-R * 0.78} Z`} fill={`url(#${id}nl)`} stroke="#B07E6E" strokeWidth={1.5} />
      <path d={`M ${R + 4} ${-R * 1.15} Q ${R + 10} ${-R * 1.7} ${R + 8} ${-R * 2.2}`} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.45} />
    </g>
  );
};

// a clear-barrel stick pen from the side (refs.md "Ballpoint pen (clear barrel)"): faceted transparent barrel with bright
// edges, the blue ink tube inside, a brass cone and its steel ball at (0, 0)
const PenSide: React.FC<{ id: string }> = ({ id }) => (
  <g>
    <defs>
      <linearGradient id={`${id}br`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#6E5326" /><stop offset="35%" stopColor="#F2D58C" /><stop offset="55%" stopColor="#FFF0C0" /><stop offset="100%" stopColor="#7A5A22" /></linearGradient>
      <linearGradient id={`${id}ink`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#0E1B4D" /><stop offset="50%" stopColor="#3459C9" /><stop offset="100%" stopColor="#0E1B4D" /></linearGradient>
      <linearGradient id={`${id}gl`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.35} /><stop offset="18%" stopColor="#FFFFFF" stopOpacity={0.06} /><stop offset="70%" stopColor="#FFFFFF" stopOpacity={0.03} /><stop offset="88%" stopColor="#FFFFFF" stopOpacity={0.22} /><stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.05} /></linearGradient>
    </defs>
    <circle cx={0} cy={-5} r={5} fill="#E8EDF2" stroke="#7E858C" strokeWidth={1} />
    <path d="M -6 -8 L 6 -8 L 22 -78 L -22 -78 Z" fill={`url(#${id}br)`} />
    {[0, 1, 2].map((k) => <line key={k} x1={-14 + k * 2} y1={-40 - k * 10} x2={14 - k * 2} y2={-40 - k * 10} stroke="#6B4E1E" strokeWidth={1} opacity={0.5} />)}
    {/* the clear front section and barrel: the ink tube shows through */}
    <path d="M -22 -78 L 22 -78 L 38 -190 L -38 -190 Z" fill={`url(#${id}gl)`} stroke="#DDE7F2" strokeOpacity={0.6} strokeWidth={1.4} />
    <rect x={-7} y={-1000} width={14} height={930} rx={6} fill={`url(#${id}ink)`} opacity={0.95} />
    <rect x={-5} y={-120} width={10} height={40} fill="#E9EDF2" opacity={0.75} />
    <rect x={-38} y={-1000} width={76} height={810} fill={`url(#${id}gl)`} stroke="#E3ECF6" strokeOpacity={0.55} strokeWidth={1.4} />
    {[-19, 0, 19].map((x, k) => <line key={k} x1={x} y1={-1000} x2={x} y2={-190} stroke="#FFFFFF" strokeOpacity={k === 0 ? 0.12 : 0.22} strokeWidth={k === 0 ? 1 : 2} />)}
    <rect x={-33} y={-1000} width={6} height={810} fill="#FFFFFF" opacity={0.25} />
  </g>
);

// a knitted fingertip from the side (refs.md "Knitted wool glove (macro)" / "Touchscreen glove (conductive thread)"):
// rows of plump V-stitch loops following the tip's curve, stray fibres standing off the surface; `metal` lights the
// silver thread plated into the tip loops of a touchscreen glove
const KnitSide: React.FC<{ id: string; metal: number; conductive: boolean; t: number; glow: number }> = ({ id, metal, conductive, t, glow }) => {
  const R = 150, L = 1100;
  const body = `M ${-R} ${-R} A ${R} ${R} 0 0 0 ${R} ${-R} L ${R + 10} ${-L} L ${-R - 10} ${-L} Z`;
  const loops: React.ReactNode[] = [];
  const sw = 24, sh = 22;
  for (let r = 0; r < 52; r++) {
    const y = -6 - r * sh * 0.78;
    const half = y > -R ? Math.sqrt(Math.max(0, R * R - (y + R) ** 2)) : R + ((-y - R) / (L - R)) * 10;
    const n = Math.ceil((half * 2) / sw) + 1;
    for (let c = 0; c < n; c++) {
      const x = -half + (c + (r % 2) * 0.5) * sw;
      const tip = conductive && y > -230;
      const sd = rnd(r * 97 + c * 13);
      const edge = clamp(1 - Math.abs(x) / (half + 1));
      const g = Math.round((118 + sd * 40) * (0.45 + 0.55 * Math.sqrt(edge)));
      const m = tip ? metal : 0;
      const mix = (u: number, v: number) => Math.round(u + (v - u) * m);
      const fill = tip ? `rgb(${mix(g + 30, 226)},${mix(g + 34, 232)},${mix(g + 40, 242)})` : `rgb(${g + 18},${g + 8},${g + 4})`;
      for (const side of [-1, 1]) {
        const cx = x + side * sw * 0.22, cy = y;
        loops.push(<ellipse key={`${r}-${c}-${side}`} cx={cx} cy={cy} rx={sw * 0.25} ry={sh * 0.66} transform={`rotate(${side * 30} ${cx} ${cy})`} fill={fill} stroke="#211D1B" strokeWidth={1.3} />);
        // the yarn's twist: two fine plies across each loop
        loops.push(<path key={`h${r}-${c}-${side}`} d={`M ${cx - sw * 0.16} ${cy - sh * 0.3} l ${sw * 0.3} ${sh * 0.18} M ${cx - sw * 0.16} ${cy + sh * 0.05} l ${sw * 0.3} ${sh * 0.18}`} transform={`rotate(${side * 30} ${cx} ${cy})`} stroke="#FFFFFF" strokeOpacity={0.14 + 0.3 * m} strokeWidth={1.1} fill="none" />);
        if (tip) {
          const tw = 0.6 + 0.4 * Math.sin(t / 4 + r + c * 1.3 + side);
          loops.push(<ellipse key={`m${r}-${c}-${side}`} cx={cx} cy={cy} rx={sw * 0.12} ry={sh * 0.5} transform={`rotate(${side * 30} ${cx} ${cy})`} fill="none" stroke="#FFFFFF" strokeWidth={2.2} opacity={0.2 + 0.8 * metal * tw} />);
          if (metal > 0.3 && (r + c) % 3 === 0) loops.push(<circle key={`s${r}-${c}-${side}`} cx={cx} cy={cy - sh * 0.2} r={3 + 2 * tw} fill="#FFFFFF" opacity={0.5 * metal * tw} />);
        }
      }
    }
  }
  // stray fibres: short curled hairs standing off the outline
  const fib: React.ReactNode[] = [];
  for (let k = 0; k < 170; k++) {
    const u = rnd(k * 3.1), side = k % 2 ? 1 : -1;
    let x0: number, y0: number, nx: number, ny: number;
    if (u < 0.45) { const a = Math.PI * (0.05 + 0.9 * rnd(k * 7.7)); x0 = -Math.cos(a) * R; y0 = -R + Math.sin(a) * R; nx = -Math.cos(a); ny = Math.sin(a); }
    else { x0 = side * (R + 4); y0 = -R - rnd(k * 5.3) * (L - R); nx = side; ny = 0; }
    const len = 10 + rnd(k * 1.9) * 26, cu = (rnd(k * 2.3) - 0.5) * 30;
    fib.push(<path key={k} d={`M ${x0} ${y0} q ${nx * len * 0.5 + cu * ny} ${ny * len * 0.5 - cu * nx} ${nx * len} ${ny * len}`} stroke="#C9C2BC" strokeOpacity={0.35 + 0.3 * rnd(k)} strokeWidth={0.9} fill="none" />);
  }
  return (
    <g>
      <defs>
        <clipPath id={`${id}c`}><path d={body} /></clipPath>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#000" stopOpacity={0.65} /><stop offset="28%" stopColor="#000" stopOpacity={0} /><stop offset="70%" stopColor="#000" stopOpacity={0} /><stop offset="100%" stopColor="#000" stopOpacity={0.7} /></linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="1" r="0.7"><stop offset="0%" stopColor="#FFE3A0" stopOpacity={0.9} /><stop offset="100%" stopColor="#FFB23D" stopOpacity={0} /></radialGradient>
      </defs>
      <path d={body} fill="#3B3633" />
      <g clipPath={`url(#${id}c)`}>{loops}<rect x={-R - 20} y={-L} width={2 * R + 40} height={L + 10} fill={`url(#${id}s)`} />
        {glow > 0.01 && <ellipse cx={0} cy={-30} rx={R} ry={110} fill={`url(#${id}g)`} opacity={glow} />}</g>
      {fib}
    </g>
  );
};

// a water drop sitting on the glass (refs.md "Water drop on glass"): a lens-shaped dome, refracted dark rim, highlights
const DropSide: React.FC<{ id: string; w: number; h: number; glow: number }> = ({ id, w, h, glow }) => (
  <g>
    <defs>
      <radialGradient id={`${id}d`} cx="0.45" cy="0.35" r="0.75"><stop offset="0%" stopColor="#E6F2FF" stopOpacity={0.22} /><stop offset="60%" stopColor="#7FA8D6" stopOpacity={0.22} /><stop offset="100%" stopColor="#1B2E4A" stopOpacity={0.75} /></radialGradient>
      <radialGradient id={`${id}g`} cx="0.5" cy="1" r="0.8"><stop offset="0%" stopColor="#FFE3A0" stopOpacity={0.8} /><stop offset="100%" stopColor="#FFB23D" stopOpacity={0} /></radialGradient>
    </defs>
    <path d={`M ${-w / 2} 0 C ${-w / 2} ${-h * 1.05}, ${w / 2} ${-h * 1.05}, ${w / 2} 0 Z`} fill={`url(#${id}d)`} stroke="#CFE4FA" strokeOpacity={0.7} strokeWidth={2} />
    {glow > 0.01 && <path d={`M ${-w / 2} 0 C ${-w / 2} ${-h * 1.05}, ${w / 2} ${-h * 1.05}, ${w / 2} 0 Z`} fill={`url(#${id}g)`} opacity={glow} />}
    <path d={`M ${-w * 0.3} ${-h * 0.55} Q ${-w * 0.12} ${-h * 0.82} ${w * 0.08} ${-h * 0.78}`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.85} />
    <ellipse cx={w * 0.22} cy={-h * 0.18} rx={w * 0.12} ry={h * 0.07} fill="#E8F3FF" opacity={0.35} />
    <path d={`M ${-w / 2 + 4} -2 L ${w / 2 - 4} -2`} stroke="#0A1424" strokeWidth={3} opacity={0.6} />
  </g>
);

// ------------------------------------------------------------------------------------------------- the cross-section world
type XLabel = { t0: number; t1: number; name: string; model?: string; role?: string; tm?: number; tr?: number; at: [number, number]; side?: number; col?: string; ly?: number };
export const XSecWorld: React.FC<{ P: any; T: number; f: number; style: any }> = ({ P, T, f, style }) => {
  const J = P.xs;
  const pose = camAt(T, J.keys);
  const s = pose.s, fx = pose.fx, fy = pose.fy;
  const q = (n: string, d = 0) => evAt(T, J.ev, n, d);
  const SX = (x: number) => (x - fx) * s + 540, SY = (y: number) => (y - fy) * s + 960;
  const x0 = fx - 560 / s, x1 = fx + 560 / s;                         // visible world span (with margin)
  const cMin = Math.floor(x0 / XS.Pp) - 1, cMax = Math.ceil(x1 / XS.Pp) + 1;

  // objects and the touches they make: conductors pull charge (steal) and lower the readings; insulators do neither
  const objs: Record<string, Obj> = J.objs || {};
  const pos: Record<string, Pt> = {};
  for (const [k, o] of Object.entries(objs)) pos[k] = at(o, T);
  type Tc = { x: number; d: number; g: number; gr: number; tx: number; ty: number; w: number };
  const touches: Tc[] = [];
  for (const tc of J.touches || []) {
    const p = pos[tc.obj], g = q(tc.ev);
    if (!p || g < 0.01) continue;
    const near = clamp(1 - p.y / (tc.reach ?? 60));
    touches.push({ x: p.x + (tc.dx ?? 0), d: tc.d, g: g * near, gr: (tc.rev ? q(tc.rev) : g) * near, tx: p.x + (tc.dx ?? 0), ty: XS.GT - p.y - (tc.ty ?? 6), w: tc.w ?? 90 });
  }
  const reading = (c: number) => { let v = 100; for (const t of touches) v -= t.d * t.gr * Math.exp(-((crossX(c) - t.x) ** 2) / (2 * SIG * SIG)); return v; };
  const stealAt = (c: number) => { let best: Tc | null = null, k = 0; for (const t of touches) { const v = t.g * (t.d / 38) * Math.exp(-((crossX(c) - t.x) ** 2) / (2 * (SIG * 1.25) ** 2)); if (v > k) { k = v; best = t; } } return { k: clamp(k), t: best }; };

  const arcsOn = q("arcs", 1), focusC = J.focusC ?? 7, solo = q("solo");
  const flow = (f * 1.6) % 24;
  const fil: React.ReactNode[] = [], glowFil: React.ReactNode[] = [], hotFil: React.ReactNode[] = [];
  for (let c = cMin; c <= cMax; c++) {
    const xc = crossX(c);
    if (xc < XS.EDGE + 60) continue;
    const { k, t: tc } = stealAt(c);
    const dimK = 1 - solo * (c === focusC ? 0 : 0.85);
    for (let i = 0; i < 5; i++) {
      const u = 0.12 + i * 0.19;
      const xa = xc - 22 - 26 * u, xb = xc + 22 + 26 * u, y0 = XS.PAD;
      const H = (70 + 150 * u) * (0.94 + 0.06 * Math.sin(f / 9 + c + i));
      // a stolen filament: its far end leaves the sense pad and runs up into the conductor's underside
      const ks = tc ? clamp(k * (0.35 + u * 1.1)) : 0;
      const ex = xb + ((tc ? tc.tx + (u - 0.5) * tc.w : xb) - xb) * ks, ey = y0 + ((tc ? tc.ty : y0) - y0) * ks;
      const c2x = xb + (ex + (xc - ex) * 0.1 - xb) * ks, c2y = y0 - H * 1.33 + ((ey + 70) - (y0 - H * 1.33)) * ks;
      const d = `M ${SX(xa)} ${SY(y0)} C ${SX(xa)} ${SY(y0 - H * 1.33 - ks * 60)}, ${SX(c2x)} ${SY(c2y)}, ${SX(ex)} ${SY(ey)}`;
      const op = arcsOn * dimK * (0.55 + 0.45 * u);
      const hot = ks > 0.3;
      glowFil.push(<path key={`g${c}-${i}`} d={d} fill="none" stroke={hot ? "#FFB84A" : XC.gold} strokeWidth={Math.max(3, 5 * Math.sqrt(s))} opacity={op * (hot ? 0.75 : 0.42)} />);
      fil.push(<path key={`c${c}-${i}`} d={d} fill="none" stroke={hot ? "#FFF6D8" : XC.goldCore} strokeWidth={Math.max(1.1, 1.3 * Math.sqrt(s))} opacity={op} strokeLinecap="round" />);
      if (hot) {
        hotFil.push(<path key={`hg${c}-${i}`} d={d} fill="none" stroke="#FFB84A" strokeWidth={Math.max(4, 6 * Math.sqrt(s))} opacity={op * 0.5} filter="url(#xs-bloom2)" />);
        hotFil.push(<path key={`hc${c}-${i}`} d={d} fill="none" stroke="#FFF6D8" strokeWidth={Math.max(1.2, 1.4 * Math.sqrt(s))} opacity={op * 0.9} strokeLinecap="round" />);
        hotFil.push(<path key={`hp${c}-${i}`} d={d} fill="none" stroke="#FFFFFF" strokeWidth={Math.max(1.8, 2.4 * Math.sqrt(s))} strokeDasharray="2 10" strokeDashoffset={-(flow * 2.2 + i * 5 + c * 3)} opacity={op} strokeLinecap="round" />);
      }
      fil.push(<path key={`p${c}-${i}`} d={d} fill="none" stroke="#FFFFFF" strokeWidth={Math.max(1.6, 2.2 * Math.sqrt(s))} strokeDasharray={`2 ${hot ? 10 : 22}`} strokeDashoffset={-(flow * (hot ? 2.2 : 1) + i * 5 + c * 3)} opacity={op * (hot ? 1 : 0.6)} strokeLinecap="round" />);
    }
  }
  // the pixel row (OLED): R, G, B emitters; a tap sends a brightness ripple along it
  const tapT = J.tapAt, tapX = J.tapX ?? 0;
  const px: React.ReactNode[] = [];
  const pw = 9;
  for (let x = Math.max(XS.EDGE + 40, Math.floor(x0 / (pw * 3)) * pw * 3); x < x1; x += pw) {
    const k = Math.round(x / pw) % 3;
    const col = ["#FF3A44", "#38E07A", "#3A6BFF"][(k + 3) % 3];
    let b = 0.42;
    if (tapT !== undefined && T > tapT) { const r = (T - tapT) * 900, dd = Math.abs(Math.abs(x - tapX) - r); b += 0.55 * clamp(1 - dd / 60) * clamp(1 - (T - tapT) / 0.9); }
    px.push(<rect key={x} x={SX(x)} y={SY(XS.DISP)} width={Math.max(1, (pw - 2.5) * s)} height={14 * s} rx={1.5 * s} fill={col} opacity={b} />);
  }
  const pads: React.ReactNode[] = [];
  for (let c = cMin; c <= cMax; c++) {
    const xc = crossX(c);
    if (xc < XS.EDGE + 60) continue;
    for (const side of [-1, 1]) {
      const xL = xc + (side < 0 ? -66 : 22);
      pads.push(<g key={`${c}${side}`}>
        <rect x={SX(xL)} y={SY(XS.PAD - XS.PH / 2)} width={44 * s} height={XS.PH * s} rx={3 * s} fill="#C8D3DE" fillOpacity={0.14} stroke="#E6EEF6" strokeOpacity={0.75} strokeWidth={Math.max(1, 0.9 * s)} />
        <rect x={SX(xL + 3)} y={SY(XS.PAD - XS.PH / 2 + 1.2)} width={38 * s} height={1.4 * s} fill="#FFFFFF" opacity={0.45} />
      </g>);
    }
  }
  const W0 = SX(XS.EDGE), sweep = ((f * 4) % 1600) - 300;
  const centreOn = q("centre"), tapOn = q("tapMark");
  const read = q("read");
  const rc = J.readC ?? focusC;
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <linearGradient id="xs-gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#DCE8F4" stopOpacity={0.16} /><stop offset="40%" stopColor="#9DB3C9" stopOpacity={0.07} /><stop offset="100%" stopColor="#7E93A8" stopOpacity={0.12} /></linearGradient>
          <linearGradient id="xs-bp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2A2E35" /><stop offset="40%" stopColor="#1A1D22" /><stop offset="100%" stopColor="#0C0D10" /></linearGradient>
          <linearGradient id="xs-fr" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#15171B" /><stop offset="45%" stopColor="#6E747D" /><stop offset="60%" stopColor="#3A3F46" /><stop offset="100%" stopColor="#1B1E22" /></linearGradient>
          <linearGradient id="xs-sw" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#fff" stopOpacity={0} /><stop offset="50%" stopColor="#fff" stopOpacity={0.12} /><stop offset="100%" stopColor="#fff" stopOpacity={0} /></linearGradient>
          <filter id="xs-bloom" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={Math.max(3, 3.5 * Math.sqrt(s))} /></filter>
          <radialGradient id="xs-floor" cx="0.5" cy="0" r="0.8"><stop offset="0%" stopColor="#2B3038" stopOpacity={0.5} /><stop offset="100%" stopColor="#000" stopOpacity={0} /></radialGradient>
        </defs>
        {/* backplate and frame */}
        <rect x={W0} y={SY(XS.BP)} width={Math.max(0, 1200 - W0)} height={(XS.BOT - XS.BP) * s} fill="url(#xs-bp)" />
        {[...Array(6)].map((_, k) => <line key={k} x1={W0 + 30 * s} x2={1100} y1={SY(XS.BP + 12 + k * 10)} y2={SY(XS.BP + 12 + k * 10)} stroke="#3A3F47" strokeWidth={Math.max(0.6, 0.6 * s)} opacity={0.5} />)}
        <rect x={W0} y={SY(XS.BOT)} width={Math.max(0, 1200 - W0)} height={260 * s} fill="url(#xs-floor)" />
        {/* the display layer and its pixels */}
        <rect x={W0 + 20 * s} y={SY(XS.DISP - 8)} width={Math.max(0, 1200 - W0)} height={30 * s} fill="#08090C" />
        {px}
        {/* the sensor film with its see-through pads */}
        <rect x={W0 + 14 * s} y={SY(XS.GB)} width={Math.max(0, 1200 - W0)} height={(XS.PAD + 10 - XS.GB) * s} fill="#8FA2B6" opacity={0.08} />
        {pads}
        {/* the cover glass: a clear slab with bright faces, a rounded bevel at the phone's edge and a slow light sweep */}
        <path d={`M ${W0 + 60 * s} ${SY(XS.GT)} L 1200 ${SY(XS.GT)} L 1200 ${SY(XS.GB)} L ${W0 + 14 * s} ${SY(XS.GB)} Q ${W0} ${SY(XS.GB - 6)} ${W0} ${SY(XS.GB - 40)} Q ${W0 + 2 * s} ${SY(XS.GT + 6)} ${W0 + 60 * s} ${SY(XS.GT)} Z`} fill="url(#xs-gl)" />
        <rect x={SX(sweep)} y={SY(XS.GT)} width={220 * s} height={(XS.GB - XS.GT) * s} fill="url(#xs-sw)" />
        <line x1={W0 + 60 * s} x2={1200} y1={SY(XS.GT)} y2={SY(XS.GT)} stroke="#F2F7FC" strokeWidth={Math.max(1.4, 1.4 * s)} opacity={0.75} />
        <line x1={W0 + 60 * s} x2={1200} y1={SY(XS.GT) + Math.max(2, 3 * s)} y2={SY(XS.GT) + Math.max(2, 3 * s)} stroke="#FFFFFF" strokeWidth={Math.max(1, 0.8 * s)} opacity={0.18} />
        <line x1={W0 + 14 * s} x2={1200} y1={SY(XS.GB)} y2={SY(XS.GB)} stroke="#AFC3D6" strokeWidth={Math.max(1, s)} opacity={0.4} />
        <path d={`M ${W0 + 60 * s} ${SY(XS.GT)} Q ${W0 + 2 * s} ${SY(XS.GT + 6)} ${W0} ${SY(XS.GB - 40)}`} fill="none" stroke="#FFFFFF" strokeWidth={Math.max(2, 2.4 * s)} opacity={0.6} />
        {/* the frame at the phone's edge */}
        <path d={`M ${W0 - 26 * s} ${SY(XS.GT + 30)} Q ${W0 - 26 * s} ${SY(XS.GT - 4)} ${W0 + 4 * s} ${SY(XS.GT + 6)} L ${W0 + 4 * s} ${SY(XS.BOT)} L ${W0 - 10 * s} ${SY(XS.BOT)} Q ${W0 - 26 * s} ${SY(XS.BOT - 12)} ${W0 - 26 * s} ${SY(XS.BOT - 40)} Z`} fill="url(#xs-fr)" />
        {/* the charge: bloom first, then the bright cores and the flowing sparks */}
        <g filter="url(#xs-bloom)">{glowFil}</g>
        {fil}
      </svg>
      {/* things above the glass: drawn in world units through the same camera */}
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <g transform={`translate(540 960) scale(${s}) translate(${-fx} ${-fy})`}>
          {Object.entries(objs).map(([k, o]) => {
            const p = pos[k];
            if ((p.op ?? 1) < 0.01) return null;
            const st = Math.max(...touches.filter((tc) => Math.abs(tc.x - p.x) < 40).map((tc) => tc.g), 0);
            const glow = st * q("glow");
            return <g key={k} opacity={p.op ?? 1} transform={`translate(${p.x} ${XS.GT - p.y}) rotate(${p.a ?? 0})`}>
              {o.kind === "finger" && <FingerSide id={`xf${k}`} glow={glow} t={f} />}
              {o.kind === "pen" && <PenSide id={`xp${k}`} />}
              {o.kind === "wool" && <KnitSide id={`xw${k}`} metal={0} conductive={false} t={f} glow={0} />}
              {o.kind === "glove" && <KnitSide id={`xg${k}`} metal={q("metal")} conductive={true} t={f} glow={glow} />}
              {o.kind === "drop" && <DropSide id={`xd${k}`} w={320} h={132} glow={glow * 0.8} />}
            </g>;
          })}
        </g>
      </svg>
      {/* the stolen filaments again, over the conductor: the charge visibly runs up into it */}
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs><filter id="xs-bloom2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={Math.max(3, 4 * Math.sqrt(s))} /></filter></defs>
        {hotFil}
      </svg>
      {/* the found centre: a marker drops from the readings to the glass, then the tap point */}
      {centreOn > 0.01 && (() => {
        const cx = SX(J.centreX ?? 0);
        return <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, opacity: centreOn }}>
          <line x1={cx} x2={cx} y1={1080} y2={SY(XS.GT) + (1080 - SY(XS.GT)) * (1 - centreOn)} stroke={XC.dip} strokeWidth={2.4} strokeDasharray="8 8" />
          <circle cx={cx} cy={SY(XS.GT)} r={16 + 30 * tapOn} fill="none" stroke={XC.dip} strokeWidth={3} opacity={1 - 0.6 * tapOn} />
          <circle cx={cx} cy={SY(XS.GT)} r={5} fill="#fff" />
          <path d={`M ${cx - 14} 1106 L ${cx + 14} 1106 L ${cx} 1088 Z`} fill={XC.dip} />
        </svg>;
      })()}
      {/* readings: a row of 5 large numbers, each under its crossing (values illustrative); red only for a dip */}
      {read > 0.01 && <ReadRow T={T} f={f} read={read} s={s} SX={SX} rc={rc} reading={reading} solo={q("readSolo")} />}
      {/* camera look: vignette, macro edge blur */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 80% 52% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.62) 100%)" }} />
      {s > 2.2 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, backdropFilter: `blur(${(6 * clamp((s - 2.2) / 3)).toFixed(1)}px)`,
        WebkitMaskImage: "radial-gradient(ellipse 62% 36% at 50% 50%, transparent 55%, #000 100%)", maskImage: "radial-gradient(ellipse 62% 36% at 50% 50%, transparent 55%, #000 100%)" }} />}
      <XLabels labels={J.labels || []} T={T} SX={SX} SY={SY} />
    </>
  );
};

const ReadRow: React.FC<{ T: number; f: number; read: number; s: number; SX: (x: number) => number; rc: number; reading: (c: number) => number; solo: number }> = ({ read, SX, rc, reading, solo }) => {
  const cs = [rc - 2, rc - 1, rc, rc + 1, rc + 2];
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: read }}>
      <div style={{ position: "absolute", left: 0, top: 1100, width: 1080, height: 190, background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(4,5,7,0.85) 25%, rgba(4,5,7,0.85) 75%, rgba(0,0,0,0) 100%)" }} />
      <div style={{ position: "absolute", left: 70, top: 1118, fontFamily: "Inter, sans-serif", fontSize: 20, letterSpacing: "0.22em", fontWeight: 600, color: "#8A93A0" }}>READINGS</div>
      {cs.map((c, i) => {
        const v = Math.round(reading(c));
        const dip = v < 97;
        // the row stays put on screen: evenly spaced, centred, so it reads at any zoom
        const x = 540 + (i - 2) * 196;
        const op = solo > 0.01 && i !== 2 ? 1 - 0.75 * solo : 1;
        const big = i === 2 ? 1 + 0.35 * solo : 1;
        return <div key={c} style={{ position: "absolute", left: x - 90, top: 1150 - (big - 1) * 30, width: 180, textAlign: "center", opacity: op,
          fontFamily: "'DejaVu Sans Mono', monospace", fontWeight: 700, fontSize: 66 * big, color: dip ? XC.dip : "#F2F4F7", textShadow: dip ? "0 0 18px rgba(255,77,77,0.55)" : "0 2px 8px rgba(0,0,0,0.9)" }}>
          {v}
          <div style={{ height: 4, width: 70, margin: "6px auto 0", borderRadius: 2, background: dip ? XC.dip : "#4A515B", opacity: 0.9 }} />
        </div>;
      })}
      <div style={{ position: "absolute", right: 72, top: 1262, fontFamily: "Inter, sans-serif", fontSize: 18, color: "#6E7682" }}>Values illustrative</div>
    </div>
  );
};

// layer tags and part callouts for the cross-section: a ring on the part, a thin leader, three lines (name / what it is /
// its role), each line on its word; our own style: name in small caps with a colour bar
const XLabels: React.FC<{ labels: XLabel[]; T: number; SX: (x: number) => number; SY: (y: number) => number }> = ({ labels, T, SX, SY }) => (
  <>{labels.map((lb, i) => {
    if (T < lb.t0 - 0.1 || T > lb.t1 + 0.4) return null;
    const a = clamp((T - lb.t0) / 0.25) * (1 - clamp((T - lb.t1) / 0.35));
    const x = SX(lb.at[0]), y = SY(lb.at[1]);
    const side = lb.side ?? -1, lw = 380, ly = lb.ly ?? 470;
    const lx = side < 0 ? 64 : 1080 - 64 - lw;
    const ln = (t?: number) => (t === undefined ? 1 : clamp((T - t) / 0.25));
    const col = lb.col || "#FFFFFF";
    const ex = side < 0 ? lx + 150 : lx + lw - 150, ey = ly + 118;
    const draw = clamp((T - lb.t0) / 0.35);
    return (
      <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: a }}>
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={`M ${x} ${y} L ${x + (ex - x) * draw} ${y + (ey - y) * draw}`} stroke="rgba(255,255,255,0.75)" strokeWidth={1.6} fill="none" />
          <circle cx={x} cy={y} r={11} fill="none" stroke={col} strokeWidth={2.6} />
          <circle cx={x} cy={y} r={3.6} fill={col} />
        </svg>
        <div style={{ position: "absolute", left: lx - 40, top: ly - 30, width: lw + 80, height: 170, background: "radial-gradient(closest-side, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.45) 60%, rgba(0,0,0,0) 100%)" }} />
        <div style={{ position: "absolute", left: lx, top: ly, width: lw, textAlign: side < 0 ? "left" : "right", fontFamily: "Inter, 'DejaVu Sans', sans-serif", whiteSpace: "nowrap", textShadow: "0 2px 10px rgba(0,0,0,0.95)" }}>
          <div style={{ display: "inline-block", width: 44, height: 4, borderRadius: 2, background: col, boxShadow: `0 0 10px ${col}`, marginBottom: 10 }} />
          <div style={{ fontSize: 28, letterSpacing: "0.18em", fontWeight: 700, color: "#F4F5F7" }}>{lb.name}</div>
          {lb.model && <div style={{ fontSize: 23, color: "#A4AAB6", marginTop: 6, opacity: ln(lb.tm) }}>{lb.model}</div>}
          {lb.role && <div style={{ fontSize: 23, color: "#747B88", marginTop: 4, opacity: ln(lb.tr) }}>{lb.role}</div>}
        </div>
      </div>
    );
  })}</>
);

// ------------------------------------------------------------------------------------------------- real-world scenes
// a knit texture as an SVG pattern: rows of V stitches (refs.md knitted glove references), plus shading added by the caller
const KnitDefs: React.FC<{ id: string; base: string; hi: string; line: string; sc?: number }> = ({ id, base, hi, line, sc = 1 }) => (
  <pattern id={id} width={16 * sc} height={14 * sc} patternUnits="userSpaceOnUse">
    <rect width={16 * sc} height={14 * sc} fill={line} />
    <ellipse cx={4.6 * sc} cy={7 * sc} rx={3.3 * sc} ry={6.2 * sc} transform={`rotate(-24 ${4.6 * sc} ${7 * sc})`} fill={base} />
    <ellipse cx={11.4 * sc} cy={7 * sc} rx={3.3 * sc} ry={6.2 * sc} transform={`rotate(24 ${11.4 * sc} ${7 * sc})`} fill={base} />
    <path d={`M ${3.8 * sc} ${3 * sc} q ${1.2 * sc} ${4 * sc} ${0.6 * sc} ${8 * sc} M ${12.2 * sc} ${3 * sc} q ${-1.2 * sc} ${4 * sc} ${-0.6 * sc} ${8 * sc}`} stroke={hi} strokeWidth={1.1 * sc} fill="none" opacity={0.6} />
  </pattern>
);
const fuzz = (path: { x: number; y: number; nx: number; ny: number }[], seed: number, col = "#D7D2CC") =>
  path.map((p, k) => {
    const len = 6 + rnd(seed + k * 3.3) * 14, cu = (rnd(seed + k * 1.7) - 0.5) * 12;
    return <path key={`fz${seed}-${k}`} d={`M ${p.x} ${p.y} q ${p.nx * len * 0.5 + cu * p.ny} ${p.ny * len * 0.5 - cu * p.nx} ${p.nx * len} ${p.ny * len}`} stroke={col} strokeOpacity={0.4} strokeWidth={0.9} fill="none" />;
  });
// points round a rounded rectangle's outline with outward normals (for fibres)
const rrOutline = (x: number, y: number, w: number, h: number, n: number) => {
  const out: { x: number; y: number; nx: number; ny: number }[] = [];
  for (let k = 0; k < n; k++) {
    const u = k / n, per = 2 * (w + h), d = u * per;
    if (d < w) out.push({ x: x + d, y, nx: 0, ny: -1 });
    else if (d < w + h) out.push({ x: x + w, y: y + d - w, nx: 1, ny: 0 });
    else if (d < 2 * w + h) out.push({ x: x + w - (d - w - h), y: y + h, nx: 0, ny: 1 });
    else out.push({ x, y: y + h - (d - 2 * w - h), nx: -1, ny: 0 });
  }
  return out;
};

// generic call screen (our own design, not a real OS): caller initials and name, two round buttons; answered -> a timer
const CallUI: React.FC<{ w: number; h: number; T: number; answered: number; ring: number; name: string }> = ({ w, h, T, answered, ring, name }) => {
  const pulse = 1 + 0.08 * Math.sin(T * 9) * ring;
  const secs = Math.max(0, Math.floor((T - (answered > 0 ? 0 : 0)) * 0));
  return (
    <g>
      <defs>
        <linearGradient id="cu-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#273446" /><stop offset="55%" stopColor="#151B25" /><stop offset="100%" stopColor="#0B0E14" /></linearGradient>
        <linearGradient id="cu-ok" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1C3B2E" /><stop offset="100%" stopColor="#0B140F" /></linearGradient>
      </defs>
      <rect width={w} height={h} rx={52} fill="url(#cu-bg)" />
      <rect width={w} height={h} rx={52} fill="url(#cu-ok)" opacity={answered} />
      <text x={36} y={48} fontSize={20} fontWeight={700} fill="#E8ECF4" fontFamily="Inter, sans-serif">7:15</text>
      <text x={w / 2} y={150} textAnchor="middle" fontSize={22} fill="#9AA6B8" fontFamily="Inter, sans-serif" letterSpacing="0.12em">{answered > 0.5 ? "ON CALL · 00:0" + Math.min(9, 1 + Math.floor(answered * 3)) : "INCOMING CALL"}</text>
      <circle cx={w / 2} cy={290} r={92 * (answered > 0.5 ? 1 : pulse)} fill="#3B4C66" opacity={0.35 * ring} />
      <circle cx={w / 2} cy={290} r={78} fill="#5C6F8F" />
      <text x={w / 2} y={312} textAnchor="middle" fontSize={62} fontWeight={600} fill="#F2F5FA" fontFamily="Inter, sans-serif">{name.slice(0, 1)}</text>
      <text x={w / 2} y={430} textAnchor="middle" fontSize={44} fontWeight={600} fill="#FFFFFF" fontFamily="Inter, sans-serif">{name}</text>
      <text x={w / 2} y={472} textAnchor="middle" fontSize={22} fill="#8E9AAD" fontFamily="Inter, sans-serif">mobile</text>
      {secs < 0 && null}
      {/* decline / accept */}
      <g opacity={1 - answered}>
        <circle cx={w * 0.27} cy={h - 170} r={52} fill="#E5484D" />
        <path d={`M ${w * 0.27 - 26} ${h - 166} q 26 -18 52 0 l -6 10 q -20 -10 -40 0 Z`} fill="#fff" />
        <text x={w * 0.27} y={h - 90} textAnchor="middle" fontSize={20} fill="#C9D1DC" fontFamily="Inter, sans-serif">Decline</text>
        <circle cx={w * 0.73} cy={h - 170} r={52 * (1 + 0.05 * Math.sin(T * 9) * ring)} fill="#2FBF71" />
        <path d={`M ${w * 0.73 - 26} ${h - 174} q 26 -18 52 0 l -6 10 q -20 -10 -40 0 Z`} fill="#fff" />
        <text x={w * 0.73} y={h - 90} textAnchor="middle" fontSize={20} fill="#C9D1DC" fontFamily="Inter, sans-serif">Accept</text>
      </g>
      <g opacity={answered}>
        <circle cx={w / 2} cy={h - 170} r={52} fill="#E5484D" />
        <path d={`M ${w / 2 - 26} ${h - 166} q 26 -18 52 0 l -6 10 q -20 -10 -40 0 Z`} fill="#fff" />
        {[0, 1, 2].map((k) => <circle key={k} cx={w * 0.25 + k * w * 0.25} cy={h - 330} r={38} fill="#FFFFFF" opacity={0.1} />)}
      </g>
    </g>
  );
};

// generic home screen for the rain shot: clock, plain tiles (no glyphs of real apps)
const HomeUI: React.FC<{ w: number; h: number; open: number; ox: number; oy: number; ocol: string }> = ({ w, h, open, ox, oy, ocol }) => (
  <g>
    <defs><linearGradient id="hu-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#1E3A44" /><stop offset="60%" stopColor="#10202A" /><stop offset="100%" stopColor="#0A1218" /></linearGradient></defs>
    <rect width={w} height={h} rx={52} fill="url(#hu-bg)" />
    <text x={w / 2} y={150} textAnchor="middle" fontSize={78} fontWeight={300} fill="#EEF3F6" fontFamily="Inter, sans-serif">7:15</text>
    {[...Array(12)].map((_, k) => {
      const cx = 46 + (k % 4) * 94, cy = 240 + Math.floor(k / 4) * 112;
      const hue = [200, 150, 30, 340, 260, 190, 45, 120, 0, 280, 170, 220][k];
      return <g key={k}><rect x={cx} y={cy} width={72} height={72} rx={18} fill={`hsl(${hue},38%,${40 + (k % 3) * 5}%)`} /><rect x={cx} y={cy} width={72} height={30} rx={18} fill="#fff" opacity={0.1} /></g>;
    })}
    <rect x={22} y={h - 130} width={w - 44} height={100} rx={34} fill="#fff" opacity={0.08} />
    {[0, 1, 2, 3].map((k) => <rect key={k} x={46 + k * 94} y={h - 116} width={72} height={72} rx={18} fill={`hsl(${[210, 130, 25, 0][k]},38%,44%)`} />)}
    {open > 0.01 && <rect x={ox + (0 - ox) * open} y={oy + (0 - oy) * open} width={72 + (w - 72) * open} height={72 + (h - 72) * open} rx={18 + 34 * open} fill={ocol} />}
    {open > 0.6 && <text x={w / 2} y={h / 2} textAnchor="middle" fontSize={34} fontWeight={600} fill="#fff" opacity={(open - 0.6) / 0.4} fontFamily="Inter, sans-serif">Calling Dad…</text>}
  </g>
);

// a gloved finger reaching in (index finger of the other hand): a long knit capsule from the lower right, tip at (0, 0)
const GlovedFinger: React.FC<{ id: string; conductive: boolean; lit: number }> = ({ id, conductive, lit }) => {
  const W = 120, L = 900;
  return (
    <g>
      <defs>
        <KnitDefs id={`${id}k`} base="#5B5753" hi="#9C968F" line="#2B2826" />
        <KnitDefs id={`${id}p`} base="#9AA1AA" hi="#F2F6FA" line="#4A4F56" sc={0.8} />
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#000" stopOpacity={0.7} /><stop offset="30%" stopColor="#000" stopOpacity={0.05} /><stop offset="65%" stopColor="#fff" stopOpacity={0.06} /><stop offset="100%" stopColor="#000" stopOpacity={0.75} /></linearGradient>
      </defs>
      <rect x={-W / 2} y={0} width={W} height={L} rx={W / 2} fill={`url(#${id}k)`} />
      {conductive && <path d={`M ${-W / 2} ${W / 2} A ${W / 2} ${W / 2} 0 0 1 ${W / 2} ${W / 2} L ${W / 2} ${W * 0.95} Q 0 ${W * 1.1} ${-W / 2} ${W * 0.95} Z`} fill={`url(#${id}p)`} />}
      {conductive && lit > 0.01 && <ellipse cx={0} cy={W * 0.4} rx={W * 0.48} ry={W * 0.5} fill="#F4F8FF" opacity={0.25 * lit} />}
      <rect x={-W / 2} y={0} width={W} height={L} rx={W / 2} fill={`url(#${id}s)`} />
      {/* ribbed cuff far down the arm */}
      {[...Array(9)].map((_, k) => <rect key={k} x={-W / 2 - 14 + k * ((W + 28) / 9)} y={L - 160} width={(W + 28) / 9 - 4} height={200} rx={6} fill="#4A4643" stroke="#2A2725" strokeWidth={2} />)}
      {fuzz(rrOutline(-W / 2, 0, W, L - 160, 90), 11)}
    </g>
  );
};

export const HandScene: React.FC<{ P: any; T: number; f: number; style: any }> = ({ P, T, f, style }) => {
  const H = P.hand;
  const q = (n: string, d = 0) => evAt(T, H.ev || [], n, d);
  const kind = H.kind || "snow";
  const push = 1 + 0.02 * clamp((T - (H.t0 ?? 0)) / 3);
  const phW = 430, phH = 880, phX = 540 - phW / 2, phY = 420;
  const reach = q("reach"), press = q("press"), answered = q("answered"), fail = q("fail");
  // the reaching finger: from off-frame lower right to the accept button, then a press (scale down a touch)
  const ax = phX + phW * 0.73, ay = phY + phH - 170;
  const fxp = ax + (980 - ax) * (1 - reach), fyp = ay + 20 + (1500 - ay) * (1 - reach);
  const snow: React.ReactNode[] = [];
  if (kind === "snow") for (let k = 0; k < 140; k++) {
    const z = rnd(k * 2.7), sp = 60 + z * 160, x = (rnd(k) * 1200 + Math.sin(T * 0.8 + k) * 30 * z) % 1200 - 60;
    const y = ((rnd(k * 5.1) * 2100 + T * sp) % 2100) - 100;
    snow.push(<circle key={k} cx={x} cy={y} r={1.5 + z * 6} fill="#EEF3FA" opacity={0.25 + 0.55 * z} filter={z > 0.8 ? "url(#hs-b4)" : undefined} />);
  }
  const rain: React.ReactNode[] = [];
  if (kind === "rain") for (let k = 0; k < 120; k++) {
    const z = rnd(k * 3.3), sp = 1400 + z * 1400, x = rnd(k * 1.1) * 1160 - 40;
    const y = ((rnd(k * 7.7) * 2200 + T * sp) % 2200) - 150;
    rain.push(<line key={k} x1={x} y1={y} x2={x - 8 - 10 * z} y2={y + 40 + 60 * z} stroke="#BCD3E6" strokeWidth={0.8 + 1.6 * z} opacity={0.12 + 0.35 * z} />);
  }
  // drops on the glass (rain): beads that grow in; one lands on a tile and opens it
  const beads = kind === "rain" ? [...Array(26)].map((_, k) => ({ x: 30 + rnd(k * 4.4) * (phW - 60), y: 60 + rnd(k * 6.6) * (phH - 120), r: 7 + rnd(k * 9.9) * 16, t: (H.t0 ?? 0) + rnd(k * 2.2) * 1.6 })) : [];
  const ghost = q("ghost"), open = q("open");
  const gx = 46 + 1 * 94 + 36, gy = 240 + 2 * 112 + 36;
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <filter id="hs-b4" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation={3} /></filter>
          <filter id="hs-b20" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation={22} /></filter>
          <linearGradient id="hs-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={kind === "snow" ? "#0E1420" : "#0B1517"} /><stop offset="100%" stopColor="#030405" /></linearGradient>
          <KnitDefs id="hs-knit" base="#56524E" hi="#99928B" line="#292624" />
          <linearGradient id="hs-shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#000" stopOpacity={0.6} /><stop offset="40%" stopColor="#000" stopOpacity={0} /><stop offset="100%" stopColor="#000" stopOpacity={0.55} /></linearGradient>
          <linearGradient id="hs-frame" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#2A2D33" /><stop offset="50%" stopColor="#70767F" /><stop offset="100%" stopColor="#24272C" /></linearGradient>
          <radialGradient id="hs-bead" cx="0.4" cy="0.35" r="0.7"><stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.5} /><stop offset="45%" stopColor="#9FC2DE" stopOpacity={0.15} /><stop offset="100%" stopColor="#06121C" stopOpacity={0.7} /></radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#hs-bg)" />
        {/* far lights, out of focus */}
        {[...Array(9)].map((_, k) => <circle key={k} cx={rnd(k * 3) * 1080} cy={300 + rnd(k * 8) * 900} r={40 + rnd(k * 5) * 70} fill={kind === "snow" ? (k % 3 ? "#F2B56B" : "#9BB8E6") : (k % 2 ? "#5FA8B8" : "#D9A35E")} opacity={0.12 + 0.1 * rnd(k)} filter="url(#hs-b20)" />)}
        {kind === "snow" ? snow.slice(0, 90) : rain.slice(0, 80)}
        <g transform={`translate(540 860) scale(${push}) translate(-540 -860)`}>
          {/* holding hand (behind the phone): gloved palm and cuff below, fingers round the right edge, thumb on the left */}
          {kind === "snow" && <g>
            <path d={`M ${phX - 40} ${phY + phH - 260} Q ${phX - 70} ${phY + phH + 60} ${phX + 40} ${phY + phH + 220} L ${phX + phW - 20} ${phY + phH + 240} Q ${phX + phW + 70} ${phY + phH + 40} ${phX + phW + 34} ${phY + phH - 300} Z`} fill="url(#hs-knit)" />
            <path d={`M ${phX - 40} ${phY + phH - 260} Q ${phX - 70} ${phY + phH + 60} ${phX + 40} ${phY + phH + 220} L ${phX + phW - 20} ${phY + phH + 240} Q ${phX + phW + 70} ${phY + phH + 40} ${phX + phW + 34} ${phY + phH - 300} Z`} fill="url(#hs-shade)" />
            {[...Array(12)].map((_, k) => <rect key={k} x={phX + 30 + k * 32} y={phY + phH + 200} width={26} height={360} rx={8} fill="#4C4844" stroke="#262321" strokeWidth={2} />)}
          </g>}
          {/* the phone: graphite frame, black bezel, the screen */}
          <rect x={phX - 8} y={phY - 8} width={phW + 16} height={phH + 16} rx={64} fill="url(#hs-frame)" />
          <rect x={phX} y={phY} width={phW} height={phH} rx={58} fill="#020203" />
          <g transform={`translate(${phX + 10} ${phY + 10})`}>
            {kind === "snow" ? <CallUI w={phW - 20} h={phH - 20} T={T} answered={answered} ring={1 - answered} name={H.caller || "Maya"} />
              : <HomeUI w={phW - 20} h={phH - 20} open={open} ox={gx - 36} oy={gy - 36} ocol="#2F6B4F" />}
            {/* the ghost tap: a ring under the drop that landed on a tile */}
            {kind === "rain" && ghost > 0.01 && ghost < 0.999 && <circle cx={gx} cy={gy} r={20 + 70 * ghost} fill="none" stroke={XC.dip} strokeWidth={5 * (1 - ghost)} opacity={1 - ghost} />}
            {kind === "rain" && beads.map((b, k) => {
              const g = clamp((T - b.t) / 0.25);
              if (g <= 0) return null;
              const slide = k % 7 === 0 ? (T - b.t) * 40 : 0;
              return <g key={k} opacity={g}><ellipse cx={b.x} cy={b.y + slide} rx={b.r} ry={b.r * 0.92} fill="url(#hs-bead)" stroke="#DCEBF7" strokeOpacity={0.5} strokeWidth={1.2} />
                <ellipse cx={b.x - b.r * 0.3} cy={b.y + slide - b.r * 0.35} rx={b.r * 0.28} ry={b.r * 0.18} fill="#fff" opacity={0.8} /></g>;
            })}
            {kind === "rain" && (() => {
              const g = q("bigdrop");
              if (g < 0.01) return null;
              const y = gy - 400 * (1 - g);
              return <g><ellipse cx={gx} cy={y} rx={26} ry={24} fill="url(#hs-bead)" stroke="#E2F0FA" strokeOpacity={0.7} strokeWidth={1.5} /><ellipse cx={gx - 8} cy={y - 9} rx={7} ry={5} fill="#fff" opacity={0.9} /></g>;
            })()}
            <rect width={phW - 20} height={phH - 20} rx={52} fill="url(#hs-shade)" opacity={0.25} />
          </g>
          {/* glass sheen */}
          <path d={`M ${phX + 30} ${phY + 30} L ${phX + phW * 0.55} ${phY + 30} L ${phX + 30} ${phY + phH * 0.45} Z`} fill="#fff" opacity={0.05} />
          {/* the holding hand's fingers over the right edge and its thumb on the left (in front of the frame) */}
          {kind === "snow" && <g>
            {[0, 1, 2, 3].map((k) => {
              const y = phY + 330 + k * 104, x = phX + phW - 22 - k * 6, w = 96 - k * 6, h = 86;
              return <g key={k} transform={`rotate(${-8 + k * 5} ${x} ${y + h / 2})`}>
                <rect x={x} y={y} width={w} height={h} rx={h / 2} fill="url(#hs-knit)" />
                <rect x={x} y={y} width={w} height={h} rx={h / 2} fill="url(#hs-shade)" opacity={0.8} />
                <path d={`M ${x + w - 26} ${y + 10} Q ${x + w - 4} ${y + h / 2} ${x + w - 26} ${y + h - 10}`} stroke="#000" strokeOpacity={0.35} strokeWidth={4} fill="none" />
                <rect x={x} y={y + h - 8} width={w} height={10} rx={5} fill="#000" opacity={0.35} />
                {fuzz(rrOutline(x, y, w, h, 22), k * 50 + 3)}
              </g>;
            })}
            <g transform={`rotate(-28 ${phX - 10} ${phY + 640})`}>
              <rect x={phX - 70} y={phY + 600} width={110} height={230} rx={55} fill="url(#hs-knit)" />
              <rect x={phX - 70} y={phY + 600} width={110} height={230} rx={55} fill="url(#hs-shade)" opacity={0.7} />
              {fuzz(rrOutline(phX - 70, phY + 600, 110, 230, 40), 77)}
            </g>
          </g>}
          {/* the reaching finger of the other hand */}
          {kind === "snow" && reach > 0.01 && <g transform={`translate(${fxp} ${fyp}) rotate(-32) scale(${1 - 0.03 * press})`}>
            <GlovedFinger id="hs-gf" conductive={!!H.conductive} lit={answered} />
          </g>}
          {/* a tap that registers: a green ripple; one that does not: the call keeps ringing and a red cross */}
          {kind === "snow" && answered > 0.01 && answered < 0.99 && <circle cx={ax} cy={ay} r={30 + 90 * answered} fill="none" stroke="#7CF0A8" strokeWidth={6 * (1 - answered)} opacity={1 - answered} />}
        </g>
        {kind === "snow" ? snow.slice(90) : rain.slice(80)}
      </svg>
      {kind === "snow" && H.failAt !== undefined && <Verdict f={f} at={Math.round(H.failAt * 30)} kind="cross" x={ax + 70} y={ay - 150} style={style} size={110} hideAt={Math.round((H.failHide ?? H.failAt + 2) * 30)} />}
      {kind === "rain" && H.ghostAt !== undefined && T > H.ghostAt && <div style={{ position: "absolute", left: 640, top: 560, padding: "10px 22px", borderRadius: 26, background: "rgba(255,77,77,0.92)", color: "#fff",
        fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 30, letterSpacing: "0.06em", opacity: clamp((T - H.ghostAt) / 0.2) }}>GHOST TAP</div>}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 75% 55% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.65) 100%)" }} />
    </>
  );
};
