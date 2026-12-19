import React from "react";
import { clamp } from "../anim";
import { C, Paper, sweepStops } from "./common";
import { BoardArt, Die, PKG, pkgPt } from "./world";
import { Stage3D, Box3D, Stand, Shadow, Disc, Cam } from "./three";

// The hardware worlds in isometric 3D (round 9): the board, the package and the RAM stick seen from above at a tilt,
// with raised chips that have side faces and drop shadows, and the school metaphor built ON the real object (owner via
// coordinator: "put the metaphor on the real object"): a desk lamp over the processor (the thinker), a locker rising
// beside the graphics chip (its own memory), bookshelves rising out of the RAM stick (the main library), lockers rising
// along the PCIe trace with a photocopy travelling down it (the hallway), a round table on the M5 package (one shared
// memory). Drawn in code from the references in refs.md; nothing traced.
export const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// a crop of the flat board drawing (used as the top face of raised parts, so tops match the board exactly)
export const BoardCrop: React.FC<{ x: number; y: number; w: number; h: number; t: number }> = ({ x, y, w, h, t }) => (
  <svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0 }}><BoardArt t={t} lift={1} /></svg>
);
export const Leaf: React.FC<{ x: number; y: number; w: number; h: number; z?: number; op?: number; children?: React.ReactNode }> = ({ x, y, w, h, z = 0.4, op = 1, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: `translateZ(${z}px)`, opacity: op }}>{children}</div>
);
export const glowBg = (col: string, a: number) => `radial-gradient(ellipse at center, ${col}${Math.round(clamp(a) * 200).toString(16).padStart(2, "0")} 0%, ${col}00 70%)`;

// silicon die top: polished, logic texture, a moving specular sweep
export const DieTop: React.FC<{ w: number; h: number; t: number; seed: number; tint?: string }> = ({ w, h, t, seed, tint }) => {
  const [s0, s1, s2] = sweepStops(t + seed * 37, 120, 0.12);
  const id = `dt${seed}`;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs><linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#6A7896" /><stop offset="45%" stopColor="#1C2232" /><stop offset="100%" stopColor="#4A4268" /></linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0.6"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.55} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient></defs>
      <rect width={w} height={h} fill={`url(#${id}g)`} />
      <rect width={w} height={h} fill="url(#st-logic)" opacity={0.3} />
      {tint && <rect width={w} height={h} fill={tint} opacity={0.25} />}
      <rect width={w} height={h} fill={`url(#${id}s)`} />
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} fill="none" stroke="#C9D3EA" strokeOpacity={0.6} />
    </svg>
  );
};

// an epoxy memory package top with laser-engraved text (dark cut + a 1 px light lip below it, so it reads engraved)
export const Engraved: React.FC<{ w: number; h: number; lines: string[]; fs: number; t: number; seed: number; color?: string }> = ({ w, h, lines, fs, t, seed, color = "#8E949E" }) => {
  const [s0, s1, s2] = sweepStops(t + seed * 23, 130, 0.14);
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs><linearGradient id={`eg${seed}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#26282D" /><stop offset="100%" stopColor="#0D0E10" /></linearGradient>
        <linearGradient id={`es${seed}`} x1="0" y1="0" x2="1" y2="0.4"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.22} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient></defs>
      <rect width={w} height={h} fill={`url(#eg${seed})`} />
      <circle cx={fs * 0.8} cy={fs * 0.8} r={fs * 0.25} fill="#3C4047" />
      {lines.map((l, i) => <g key={i} fontFamily="'DejaVu Sans Mono', monospace" fontSize={fs} textAnchor="middle" letterSpacing={fs * 0.08}>
        <text x={w / 2} y={h * 0.38 + i * fs * 1.35 + 1} fill="#fff" opacity={0.12}>{l}</text>
        <text x={w / 2} y={h * 0.38 + i * fs * 1.35} fill={color}>{l}</text>
      </g>)}
      <rect width={w} height={h} fill={`url(#es${seed})`} />
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} fill="none" stroke="#4A4E56" />
    </svg>
  );
};
export const EPOXY = { s: "linear-gradient(#1A1B1F, #050506)", e: "#0E0F11", w: "#0E0F11", n: "#111" };
export const SUBSTRATE = { s: "linear-gradient(#1F4A33, #0A1F14)", e: "#12301F", w: "#12301F", n: "#0A1F14" };

// ----------------------------------------------------------------------------- props built on the board
export const Lamp: React.FC<{ on: number }> = ({ on }) => (
  <svg width={120} height={170} viewBox="0 0 120 170" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    <defs><linearGradient id="lmp" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#1E5A3A" /><stop offset="50%" stopColor="#3FA26E" /><stop offset="100%" stopColor="#1E5A3A" /></linearGradient></defs>
    <ellipse cx={60} cy={164} rx={34} ry={6} fill="#B08D57" />
    <rect x={56} y={40} width={8} height={124} fill="#C9A24A" />
    <path d="M 14 46 Q 60 -4 106 46 Z" fill="url(#lmp)" stroke="#0F2E1E" strokeWidth={2} />
    <ellipse cx={60} cy={46} rx={46} ry={7} fill="#FFE9B0" opacity={0.4 + 0.6 * on} />
  </svg>
);
export const MiniLocker: React.FC<{ w: number; h: number; tone?: string; open?: number; label?: string }> = ({ w, h, tone = "#4A6488", open = 0, label }) => (
  <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    <rect width={w} height={h} rx={2} fill="#121A26" />
    <rect x={1.5} y={1.5} width={w - 3} height={h - 3} rx={1.5} fill={tone} />
    <rect x={1.5} y={1.5} width={(w - 3) * 0.35} height={h - 3} fill="#fff" opacity={0.12} />
    {[0, 1, 2, 3].map((k) => <rect key={k} x={w * 0.25} y={h * 0.08 + k * h * 0.045} width={w * 0.5} height={h * 0.02} rx={1} fill="#15202E" />)}
    <rect x={w * 0.72} y={h * 0.45} width={w * 0.08} height={h * 0.14} rx={1} fill="#D9DEE6" />
    {label && <text x={w / 2} y={h * 0.4} textAnchor="middle" fontSize={w * 0.22} fontWeight={800} fill="#E9E4D4" fontFamily="Inter, sans-serif">{label}</text>}
    {open > 0 && <rect x={1.5} y={1.5} width={(w - 3) * open} height={h - 3} fill="#0A0F18" />}
  </svg>
);
export const Shelf: React.FC<{ w: number; h: number; seed: number; glow?: number }> = ({ w, h, seed, glow = 0 }) => {
  const pal = ["#6E1F27", "#1F3A5F", "#2F5233", "#8A6420", "#4A2E5C", "#7C3A1D", "#2C4A52", "#B08D57"];
  const rows = 4, rh = (h - 8) / rows, out: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) { let x = 5, i = seed * 100 + r * 17; const base = 4 + (r + 1) * rh - 2;
    while (x < w - 8) { const bw = 3 + rnd(i) * 4, bh = rh * (0.6 + rnd(i + 1) * 0.32); out.push(<rect key={i} x={x} y={base - bh} width={bw} height={bh} fill={pal[Math.floor(rnd(i + 2) * pal.length)]} />); x += bw + 0.8; i++; } }
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <rect width={w} height={h} rx={2} fill="#4E321C" /><rect x={3} y={3} width={w - 6} height={h - 6} fill="#140C06" />
      {glow > 0.01 && <rect x={3} y={3} width={w - 6} height={h - 6} fill={HL.ram} opacity={0.55 * glow} />}{out}
      {[...Array(rows + 1)].map((_, r) => <rect key={r} x={0} y={2 + r * rh} width={w} height={3} fill="#6B4528" />)}
      <rect width={w} height={h} fill={glow > 0.01 ? HL.ram : C.teal} opacity={0.08} />
    </svg>
  );
};
export const PaperCard: React.FC<{ heat?: number }> = ({ heat = 0 }) => (
  <svg width={40} height={50} viewBox="-26 -36 52 72" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><Paper x={0} y={0} s={1} rot={0} heat={heat} /></svg>
);


// ----------------------------------------------------------------------------- macro detail (journey, round 10)
// HiLeaf: a flat piece of macro detail drawn K times larger and scaled back down inside its own 3D transform, so the
// render browser rasterises it at K x (a 3D layer is rasterised at its own CSS size: macro text at 20x zoom would come
// out blocky otherwise). `pre` is any transform before the scale (translateZ, a rotation for an upright strip).
export const HiLeaf: React.FC<{ x: number; y: number; w: number; h: number; K?: number; pre?: string; op?: number; children: React.ReactNode }> = ({ x, y, w, h, K = 14, pre = "", op = 1, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w * K, height: h * K, transformOrigin: "0 0", transform: `${pre} scale(${1 / K})`, opacity: op }}>
    <svg width={w * K} height={h * K} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{children}</svg>
  </div>
);
export const MacroChipTop: React.FC<{ x?: number; y?: number; z?: number; w: number; h: number; t: number; detail: number; lines?: string[] }> = ({ x = 0, y = 0, z = 0, w, h, t, detail, lines = ["MD5Q16G8", "2425  D9KT", "FBGA78 \u00b7 16Gb"] }) => {
  const [s0, s1, s2] = sweepStops(t, 120, 0.12);
  const fs = w * 0.105;
  const typed = (l: string, i: number) => l.slice(0, Math.round(l.length * clamp(detail * 2.2 - i * 0.35)));
  return (
    <HiLeaf x={x} y={y} w={w} h={h} pre={`translateZ(${z}px)`}>
      <defs><linearGradient id="mc-ep" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0%" stopColor="#2A2C31" /><stop offset="100%" stopColor="#0B0C0E" /></linearGradient>
        <filter id="mc-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="3.2" numOctaves={2} seed={9} /><feColorMatrix type="saturate" values="0" /></filter>
        <linearGradient id="mc-sw" x1="0" y1="0" x2="1" y2="0.5"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.2} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient></defs>
      <rect width={w} height={h} fill="url(#mc-ep)" />
      <rect width={w} height={h} filter="url(#mc-grain)" opacity={0.12 * detail} />
      <circle cx={w * 0.12} cy={h * 0.12} r={w * 0.035} fill="#060708" stroke="#3A3E45" strokeWidth={0.15} />
      <path d={`M ${w * 0.78} ${h * 0.1} l ${w * 0.05} ${w * 0.05} l -${w * 0.05} ${w * 0.05} l -${w * 0.05} -${w * 0.05} Z`} fill="none" stroke="#7C828C" strokeWidth={0.35} opacity={detail} />
      {lines.map((l, i) => <g key={i} fontFamily="'DejaVu Sans Mono', monospace" fontSize={fs} textAnchor="start" letterSpacing={fs * 0.06}>
        <text x={w * 0.1} y={h * 0.42 + i * fs * 1.45 + 0.18} fill="#fff" opacity={0.14}>{typed(l, i)}</text>
        <text x={w * 0.1} y={h * 0.42 + i * fs * 1.45} fill="#A3A9B3">{typed(l, i)}</text>
      </g>)}
      <rect width={w} height={h} fill="url(#mc-sw)" />
      <rect x={0.15} y={0.15} width={w - 0.3} height={h - 0.3} fill="none" stroke="#50555E" strokeWidth={0.3} />
    </HiLeaf>
  );
};
export const MacroSurround: React.FC<{ t: number; k: number }> = ({ t, k }) => {
  const cx = 762 + 226 * 0.295, cy = 851 + 98 * 0.12, w = 226 * 0.19, d = 98 * 0.48;
  const a = clamp(k * 1.5);
  return (<>
    {/* solder balls under the lifted package: a row standing along its front edge */}
    <HiLeaf x={cx + 1.5} y={cy + d - 0.9} w={w - 3} h={3.2} pre="translateZ(10.2px) rotateX(-90deg)" op={a}>
      <defs><radialGradient id="ms-ball" cx="35%" cy="30%" r="70%"><stop offset="0%" stopColor="#f6f7f9" /><stop offset="45%" stopColor="#9aa3ad" /><stop offset="100%" stopColor="#30353c" /></radialGradient></defs>
      {[...Array(13)].map((_, i) => <circle key={i} cx={1.4 + i * ((w - 5.8) / 12)} cy={1.6} r={1.35} fill="url(#ms-ball)" />)}
    </HiLeaf>
    <HiLeaf x={cx - 14} y={cy - 12} w={w + 30} h={d + 30} pre="translateZ(7.02px)" op={a}>
        <defs><linearGradient id="ms-au" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FFE9A8" /><stop offset="100%" stopColor="#B4862C" /></linearGradient></defs>
        {/* 0402 capacitors (tan body, silver ends) and resistors (black body) in a row below the package */}
        {[...Array(7)].map((_, i) => { const x = 16 + i * 6, y = d + 18.5, r = i % 3 === 2; return <g key={i}>
          <rect x={x} y={y} width={3.2} height={1.6} fill={r ? "#111" : "#B89466"} /><rect x={x - 0.4} y={y} width={0.8} height={1.6} fill="#D6DAE0" /><rect x={x + 2.8} y={y} width={0.8} height={1.6} fill="#D6DAE0" />
          <text x={x + 1.6} y={y + 3.6} fontSize={1.2} fill="#E8EEF0" opacity={0.7} textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace">{r ? `R${40 + i}` : `C${110 + i}`}</text></g>; })}
        {/* exposed gold test pads and vias at the left */}
        {[...Array(12)].map((_, i) => <circle key={i} cx={5 + (i % 2) * 4} cy={14 + Math.floor(i / 2) * 5} r={1.1} fill="url(#ms-au)" />)}
        <text x={w + 18} y={10} fontSize={1.8} fill="#E8EEF0" opacity={0.75} fontFamily="'DejaVu Sans Mono', monospace">U2</text>
        <rect x={13.4} y={11.4} width={w + 3.2} height={d + 3.2} fill="none" stroke="#E8EEF0" strokeOpacity={0.5} strokeWidth={0.25} strokeDasharray="1.2 0.8" />
    </HiLeaf>
  </>);
};


// ---- round 11 (owner: "look how it highlights a component"): every part has its own colour, the same colour as its
// caption box: processor purple, graphics green, RAM amber, shared memory lime
export const HL = { cpu: "#A874FF", gpu: "#7BDC4E", ram: "#FFB238", shared: "#C8F23C" };
const hexA = (c: string, a: number) => c + Math.round(clamp(a) * 255).toString(16).padStart(2, "0");
// a lit face: grey cells that switch on in the part's colour from the bottom row up (office lights coming on);
// lit = fill progress 0..1 (about 0.4 s on the word), b = brightness (1 while it is the subject, dimmer once it recedes)
export const Cells: React.FC<{ w: number; h: number; col: string; lit: number; b?: number; seed: number; cell?: number }> = ({ w, h, col, lit, b = 1, seed, cell = 7 }) => {
  const cols = Math.max(2, Math.round(w / cell)), rows = Math.max(1, Math.round(h / cell));
  const cw = w / cols, rh = h / rows;
  return (<svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
    <rect width={w} height={h} fill="#101218" />
    {[...Array(rows * cols)].map((_, i) => {
      const r = Math.floor(i / cols), c = i % cols, fromBottom = rows - 1 - r;
      const pat = rnd(seed + i) > 0.22;
      const on = pat && lit * (rows + 1.5) - fromBottom - rnd(seed * 3 + i) * 1.5 > 0;
      return <rect key={i} x={c * cw + cw * 0.14} y={r * rh + rh * 0.16} width={cw * 0.72} height={rh * 0.68} fill={on ? col : "#2A2E38"} opacity={on ? 0.35 + 0.65 * b * (0.8 + 0.2 * rnd(seed + i * 7)) : 1} />;
    })}
  </svg>);
};
// a lit side face as a CSS background (a Box3D side): the same cells, the lit part a bottom-up band (local x = height)
export const litSide = (col: string, lit: number, b = 1) => {
  const p = Math.round(clamp(lit) * 100);
  const on = hexA(col, 0.3 + 0.6 * b);
  return `repeating-linear-gradient(0deg, #101218 0 1.6px, rgba(0,0,0,0) 1.6px 7px), repeating-linear-gradient(90deg, #101218 0 1.6px, rgba(0,0,0,0) 1.6px 7px), linear-gradient(90deg, ${on} 0 ${p}%, #2A2E38 ${p}% 100%)`;
};
// thin glowing circuit paths tracing across a lit die (the part at work), drawn at K x so they stay sharp up close
export const CircuitTrace: React.FC<{ x: number; y: number; z: number; w: number; h: number; col: string; t: number; a: number; seed: number }> = ({ x, y, z, w, h, col, t, a, seed }) => {
  if (a <= 0.01) return null;
  const paths: string[] = [];
  for (let k = 0; k < 7; k++) {
    let px = w * (0.08 + 0.84 * rnd(seed * 13 + k)), py = h * (0.1 + 0.8 * rnd(seed * 17 + k * 3));
    let d = `M ${px.toFixed(2)} ${py.toFixed(2)}`;
    for (let j = 0; j < 4; j++) {
      const horiz = (j + k) % 2 === 0, len = (horiz ? w : h) * (0.15 + 0.3 * rnd(seed + k * 7 + j * 11)) * (rnd(k * 5 + j) > 0.5 ? 1 : -1);
      const c = Math.min(Math.abs(len) * 0.25, w * 0.04) * Math.sign(len);
      if (horiz) { px = Math.min(w * 0.95, Math.max(w * 0.05, px + len)); d += ` H ${(px - c).toFixed(2)} l ${c.toFixed(2)} ${Math.abs(c).toFixed(2)}`; py += Math.abs(c); }
      else { py = Math.min(h * 0.92, Math.max(h * 0.08, py + len)); d += ` V ${(py - c).toFixed(2)} l ${Math.abs(c).toFixed(2)} ${c.toFixed(2)}`; px += Math.abs(c); }
    }
    paths.push(d);
  }
  const L = w + h, sw = Math.max(0.25, w * 0.008), id = `ct${seed}`;
  return (
    <HiLeaf x={x} y={y} w={w} h={h} K={10} pre={`translateZ(${z}px)`} op={a}>
      <defs><filter id={id} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={sw * 1.6} /></filter></defs>
      {paths.map((d, k) => <path key={`b${k}`} d={d} fill="none" stroke={col} strokeOpacity={0.28} strokeWidth={sw} />)}
      {paths.map((d, k) => { const off = -((t / 30) * L * 0.9 + rnd(k + seed) * L) % (L * 1.4);
        return <g key={k}><path d={d} fill="none" stroke={col} strokeWidth={sw * 3} strokeDasharray={`${L * 0.22} ${L * 1.2}`} strokeDashoffset={off} filter={`url(#${id})`} />
          <path d={d} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={sw * 0.9} strokeDasharray={`${L * 0.22} ${L * 1.2}`} strokeDashoffset={off} /></g>; })}
      {paths.map((d, k) => { const m = d.match(/^M ([\d.]+) ([\d.]+)/)!; return <circle key={`n${k}`} cx={+m[1]} cy={+m[2]} r={sw * 1.8} fill="none" stroke={col} strokeWidth={sw * 0.8} />; })}
    </HiLeaf>
  );
};
// the hand-off: a glowing trace in the NEXT part's colour runs along the board toward it before the camera follows;
// p 0..1 draws it, 1..2 fades it out
export const HandOff: React.FC<{ pts: [number, number][]; col: string; p: number; t: number }> = ({ pts, col, p, t }) => {
  if (p <= 0.001 || p >= 1.999) return null;
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs) - 8, y0 = Math.min(...ys) - 8, w = Math.max(...xs) - x0 + 8, h = Math.max(...ys) - y0 + 8;
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const d = pts.map((q, i) => `${i ? "L" : "M"} ${(q[0] - x0).toFixed(1)} ${(q[1] - y0).toFixed(1)}`).join(" ");
  const head = clamp(p) * L, op = 1 - clamp(p - 1);
  let acc = 0, hx = pts[0][0], hy = pts[0][1];
  for (let i = 1; i < pts.length; i++) { const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + s >= head) { const u = (head - acc) / s; hx = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u; hy = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u; break; } acc += s; hx = pts[i][0]; hy = pts[i][1]; }
  return (
    <HiLeaf x={x0} y={y0} w={w} h={h} K={6} pre="translateZ(0.9px)" op={op}>
      <defs><filter id="ho-g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={2.2} /></filter></defs>
      <path d={d} fill="none" stroke={col} strokeOpacity={0.25} strokeWidth={1.2} />
      <path d={d} fill="none" stroke={col} strokeWidth={5} strokeDasharray={`${head} ${L + 10}`} filter="url(#ho-g)" />
      <path d={d} fill="none" stroke={col} strokeWidth={1.6} strokeDasharray={`${head} ${L + 10}`} />
      <circle cx={hx - x0} cy={hy - y0} r={7 + 1.5 * Math.sin(t / 3)} fill={col} filter="url(#ho-g)" />
      <circle cx={hx - x0} cy={hy - y0} r={2.4} fill="#fff" />
    </HiLeaf>
  );
};
export const HANDOFF = {
  cpu: [[540, 905], [540, 820], [500, 790], [474, 790], [474, 760]] as [number, number][],
  gpu: [[474, 740], [520, 740], [540, 760], [565, 760]] as [number, number][],
  ram: [[640, 812], [640, 830], [690, 880], [762, 880]] as [number, number][],
};

// ----------------------------------------------------------------------------- board
// plane coordinates are BoardArt's (lib/studio/world.tsx): board 80..1000 x 588..960, battery below
export const BOARD = { cpu: [417, 736], gpu: [640, 735], ram: [875, 900], lane: [528, 838], whole: [540, 860] };
export const GDDR = [[572, 600, 56, 42], [652, 600, 56, 42], [726, 662, 50, 46], [726, 760, 50, 46]];
export const LANE = { x0: 420, x1: 636, y: 838 };

export const BoardWorld3D: React.FC<{ q: Record<string, number>; t: number; cam: Cam; P: any }> = ({ q, t, cam }) => (
  <Stage3D cam={cam}><BoardContent q={q} t={t} /></Stage3D>
);
type Vis = (x: number, y: number, w: number, h: number) => boolean;
// windows of a lit tower face (the processor rising into the thinker's study)
const Windows: React.FC<{ w: number; h: number; col: string; seed: number }> = ({ w, h, col, seed }) => {
  const cols = Math.max(2, Math.round(w / 7)), rows = Math.max(1, Math.round(h / 7));
  return (<svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
    <rect width={w} height={h} fill="#14161C" />
    {[...Array(rows * cols)].map((_, i) => { const r = Math.floor(i / cols), c = i % cols, on = rnd(seed + i) > 0.35;
      return <rect key={i} x={c * (w / cols) + 1.2} y={r * (h / rows) + 1.2} width={w / cols - 2.4} height={h / rows - 2.4} fill={on ? col : "#232733"} opacity={on ? 0.85 : 1} />; })}
  </svg>);
};
// a locker face (the graphics memory rising into its own small locker)
const LockerFace: React.FC<{ w: number; h: number; col?: string; b?: number }> = ({ w, h, col = "#7BDC4E", b = 1 }) => (
  <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
    <rect width={w} height={h} fill="#142614" /><rect x={1} y={1} width={w / 2 - 1.5} height={h - 2} fill="#2F5A2E" /><rect x={w / 2 + 0.5} y={1} width={w / 2 - 1.5} height={h - 2} fill="#2A522A" />
    {[0, 1, 2].map((k) => <rect key={k} x={w * 0.12} y={h * 0.1 + k * 3} width={w * 0.26} height={1.2} fill={col} opacity={0.3 + 0.6 * b} />)}
    {[0, 1, 2].map((k) => <rect key={`b${k}`} x={w * 0.62} y={h * 0.1 + k * 3} width={w * 0.26} height={1.2} fill={col} opacity={0.3 + 0.6 * b} />)}
    <rect x={w / 2 - 3} y={h * 0.5} width={1.6} height={5} fill="#D9DEE6" /><rect x={w / 2 + 1.4} y={h * 0.5} width={1.6} height={5} fill="#D9DEE6" />
  </svg>
);
const WIN_E = "repeating-linear-gradient(0deg, #14161C 0 1.4px, rgba(0,0,0,0) 1.4px 7px), repeating-linear-gradient(90deg, #14161C 0 1.4px, #E8C778 1.4px 7px)";
const BOOKS_E = "repeating-linear-gradient(90deg, #6E1F27 0 3px, #1F3A5F 3px 6px, #2F5233 6px 9px, #8A6420 9px 11px, #140C06 11px 12px)";
export const BoardContent: React.FC<{ q: Record<string, number>; t: number; vis?: Vis; tray?: React.ReactNode }> = ({ q, t, vis = () => true, tray }) => {
  const tower = clamp(q.tower ?? 0), lockup = clamp(q.lockers ?? 0), shelves = clamp(q.shelves ?? 0);
  const lift = clamp(q.lift ?? 1), think = q.think ?? 0, vram = q.vram ?? 0, lib = q.lib ?? 0, hall = q.hall ?? 0, copy = q.copy ?? 0, heat = q.heat ?? 0, narrow = q.narrow ?? 0;
  const hi = { cpu: q.cpu ?? 0, gpu: q.gpu ?? 0, ram: q.ram ?? 0 };
  // round 11: lit = bottom-up fill on the word, rise = the grey block standing up before it, b = brightness
  const lit = { cpu: clamp(q.cpuLit ?? 0), gpu: clamp(q.gpuLit ?? 0), ram: clamp(q.ramLit ?? 0) };
  const bri = { cpu: 0.25 + 0.75 * clamp(hi.cpu), gpu: 0.25 + 0.75 * clamp(hi.gpu), ram: 0.25 + 0.75 * clamp(hi.ram) };
  const gpuRise = clamp(q.gpuRise ?? 0), ramRise = clamp(q.ramRise ?? 0);
  const gpuH = 5 + 34 * gpuRise, ramH = 5 + Math.max(18 * ramRise, 40 * shelves);
  const lockers: React.ReactNode[] = [];
  if (hall > 0.01) {
    const gap = 22 - 10 * narrow;
    for (let k = 0; k < 11; k++) {
      const x = LANE.x0 + 4 + k * 20.5, rise = clamp(hall * 1.6 - k * 0.05), lh = 62 * rise;
      if (rise <= 0) continue;
      lockers.push(<Stand key={`a${k}`} x={x} y={LANE.y - gap} w={20} h={lh}><MiniLocker w={20} h={lh} tone={k % 3 ? "#3F5878" : "#4D6A90"} /></Stand>);
      lockers.push(<Stand key={`b${k}`} x={x} y={LANE.y + gap} w={20} h={lh} rot={180}><MiniLocker w={20} h={lh} tone={k % 2 ? "#3F5878" : "#4D6A90"} /></Stand>);
    }
  }
  // the photocopies: RAM -> processor -> lane -> graphics
  const path: [number, number][] = [[875, 880], [600, 880], [430, 838], [636, 838], [640, 760]];
  const along = (u: number): [number, number] => { const n = path.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i; return [path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]; };
  const travel = q.travel ?? 0;
  return (
    <>
      {/* tray and board, flat */}
      {tray ?? <Leaf x={40} y={550} w={1000} h={700} z={0}>
        <svg width={1000} height={700} viewBox="40 550 1000 700" style={{ position: "absolute", left: 0, top: 0 }}><BoardArt t={t} lift={1} /></svg>
      </Leaf>}
      {/* highlights: coloured light pooled under the part being named */}
      {hi.cpu * lit.cpu > 0.01 && vis(290, 610, 260, 250) && <Leaf x={290} y={610} w={260} h={250} z={0.6} op={hi.cpu * lit.cpu}><div style={{ position: "absolute", inset: 0, background: glowBg(HL.cpu, 0.95) }} /></Leaf>}
      {hi.gpu * lit.gpu > 0.01 && vis(500, 540, 340, 340) && <Leaf x={500} y={540} w={340} h={340} z={0.6} op={hi.gpu * lit.gpu}><div style={{ position: "absolute", inset: 0, background: glowBg(HL.gpu, 0.85) }} /></Leaf>}
      {hi.ram * lit.ram > 0.01 && vis(700, 790, 360, 220) && <Leaf x={700} y={790} w={360} h={220} z={0.6} op={hi.ram * lit.ram}><div style={{ position: "absolute", inset: 0, background: glowBg(HL.ram, 0.85) }} /></Leaf>}
      {(q.hoCpu ?? 0) > 0.001 && vis(460, 740, 90, 170) && <HandOff pts={HANDOFF.cpu} col={HL.cpu} p={q.hoCpu} t={t} />}
      {(q.hoGpu ?? 0) > 0.001 && vis(470, 730, 100, 40) && <HandOff pts={HANDOFF.gpu} col={HL.gpu} p={q.hoGpu} t={t} />}
      {(q.hoRam ?? 0) > 0.001 && vis(630, 800, 140, 90) && <HandOff pts={HANDOFF.ram} col={HL.ram} p={q.hoRam} t={t} />}
      {/* raised parts with side faces and drop shadows */}
      {vis(362, 682, 112, 112) && <><Shadow x={366} y={690} w={110} d={108} blur={8} op={0.7} />
      <Box3D x={362} y={682} w={110} d={108} h={5} sides={SUBSTRATE} top={<BoardCrop x={362} y={682} w={110} h={108} t={t} />} />
      <Box3D x={385} y={714} w={64} d={44} h={4 + 50 * tower} z={5} sides={tower > 0.02 ? { s: "#000", e: litSide(HL.cpu, lit.cpu, bri.cpu), w: litSide(HL.cpu, lit.cpu, bri.cpu) } : { s: "#2A3042", e: "#1A1E2A" }}
        front={tower > 0.02 ? <Cells w={64} h={4 + 50 * tower} col={HL.cpu} lit={lit.cpu} b={bri.cpu} seed={3} /> : undefined} top={<DieTop w={64} h={44} t={t} seed={1} tint={lit.cpu * hi.cpu > 0.2 ? HL.cpu : undefined} />} />
      <CircuitTrace x={385} y={714} z={5 + 4 + 50 * tower + 0.06} w={64} h={44} col={HL.cpu} t={t} a={lit.cpu * clamp(hi.cpu * 1.4)} seed={5} /></>}
      {vis(565, 660, 155, 158) && <><Shadow x={570} y={668} w={150} d={150} blur={10} op={0.7} />
      <Box3D x={565} y={660} w={150} d={150} h={6} sides={SUBSTRATE} top={<BoardCrop x={565} y={660} w={150} h={150} t={t} />} />
      <Box3D x={596} y={697} w={88} d={76} h={gpuH} z={6} sides={gpuRise > 0.02 ? { s: "#000", e: litSide(HL.gpu, lit.gpu, bri.gpu), w: litSide(HL.gpu, lit.gpu, bri.gpu) } : { s: "#2A3042", e: "#1A1E2A" }}
        front={gpuRise > 0.02 ? <Cells w={88} h={gpuH} col={HL.gpu} lit={lit.gpu} b={bri.gpu} seed={7} /> : undefined}
        top={<DieTop w={88} h={76} t={t} seed={2} tint={lit.gpu * hi.gpu > 0.2 ? HL.gpu : undefined} />} />
      <CircuitTrace x={596} y={697} z={6 + gpuH + 0.06} w={88} h={76} col={HL.gpu} t={t} a={lit.gpu * clamp(hi.gpu * 1.4)} seed={9} /></>}
      {GDDR.map(([x, y, w, h], i) => vis(x, y, w, h + 5) && <React.Fragment key={i}><Shadow x={x + 3} y={y + 5} w={w} d={h} blur={5} op={0.6} />
        <Box3D x={x} y={y} w={w} d={h} h={7 + 46 * lockup} sides={lockup > 0.02 ? { ...EPOXY, s: "#000", e: "repeating-linear-gradient(90deg, #2F5A2E 0 9px, #142614 9px 10px)", w: "repeating-linear-gradient(90deg, #2F5A2E 0 9px, #142614 9px 10px)" } : EPOXY}
          front={lockup > 0.02 ? <LockerFace w={w} h={7 + 46 * lockup} col={HL.gpu} b={bri.gpu} /> : undefined} top={<Engraved w={w} h={h} lines={["GDDR7", "16Gb"]} fs={9} t={t} seed={10 + i} />} /></React.Fragment>)}
      {/* the SO-DIMM: PCB slab with its DRAM packages */}
      {vis(762, 851, 230, 104) && <><Shadow x={766} y={857} w={226} d={98} blur={8} op={0.7} />
      <Box3D x={762} y={851} w={226} d={98} h={4} z={3} sides={{ s: "#0B3D27", e: "#083020" }} top={<BoardCrop x={762} y={851} w={226} h={98} t={t} />} /></>}
      {[0, 1, 2, 3].map((k) => vis(762 + 226 * (0.06 + k * 0.235), 863, 43, 48) && <Box3D key={k} x={762 + 226 * (0.06 + k * 0.235)} y={851 + 98 * 0.12} w={226 * 0.19} d={98 * 0.48} h={ramH} z={7 + (k === 1 ? 3 * clamp(q.macro ?? 0) : 0)}
        sides={shelves > 0.02 ? { ...EPOXY, s: "#000", e: BOOKS_E, w: BOOKS_E } : ramRise > 0.02 ? { ...EPOXY, s: "#000", e: litSide(HL.ram, lit.ram, bri.ram), w: litSide(HL.ram, lit.ram, bri.ram) } : EPOXY}
        front={shelves > 0.02 ? <Shelf w={226 * 0.19} h={ramH} seed={k} glow={lit.ram * bri.ram} /> : ramRise > 0.02 ? <Cells w={226 * 0.19} h={ramH} col={HL.ram} lit={lit.ram} b={bri.ram} seed={11 + k} cell={6} /> : undefined}
        top={<Engraved w={226 * 0.19} h={98 * 0.48} lines={["D5 16Gb", "2425"]} fs={7.5} t={t} seed={20 + k} />} />)}
      {lit.ram * hi.ram > 0.01 && (q.macro ?? 0) < 0.01 && [0, 1, 2, 3].map((k) => vis(762 + 226 * (0.06 + k * 0.235), 863, 43, 48) &&
        <CircuitTrace key={`rt${k}`} x={762 + 226 * (0.06 + k * 0.235)} y={851 + 98 * 0.12} z={7 + ramH + 0.06} w={226 * 0.19} h={98 * 0.48} col={HL.ram} t={t} a={lit.ram * clamp(hi.ram * 1.4) * 0.8} seed={30 + k} />)}
      {/* macro: solder balls under the front lip of the DRAM package the camera lands on, and the pads around it */}
      {(q.macro ?? 0) > 0.01 && vis(820, 855, 60, 70) && <><MacroSurround t={t} k={q.macro} />
        <MacroChipTop x={762 + 226 * 0.295} y={851 + 98 * 0.12} z={7 + 3 * clamp(q.macro) + ramH + 0.05} w={226 * 0.19} h={98 * 0.48} t={t} detail={q.macro} /></>}
      {/* M.2 SSD packages and the battery block */}
      {[124, 192, 258].map((x, i) => vis(x, 866, 56, 42) && <Box3D key={x} x={x} y={866} w={56} d={42} h={5} sides={EPOXY} top={<Engraved w={56} h={42} lines={i ? ["TLC", "512G"] : ["NVMe", "CTRL"]} fs={9} t={t} seed={30 + i} />} />)}
      {(q.bat ?? 1) > 0.5 && vis(150, 978, 780, 236) && <Box3D x={150} y={978} w={780} d={236} h={14} sides={{ s: "linear-gradient(#1C1D21, #08090A)", e: "#111215" }} top={<BoardCrop x={150} y={978} w={780} h={236} t={t} />} />}
      {/* fan hubs stand proud of the blades */}
      {[[202, 722, 1], [878, 722, -1]].map(([x, y, d]) => vis(x - 34, y - 34, 68, 68) && <Disc key={x} x={x} y={y} r={34} h={10} n={4} rim="#1A1C20" topBg="radial-gradient(circle at 40% 35%, #3A3F48, #16181C)" />)}
      {/* the heat-pipe cooler, lifted off in 3D */}
      {lift < 0.999 && vis(120, 590, 800, 240) && (
        <Leaf x={120} y={590} w={800} h={240} z={14 + 240 * lift} op={1 - lift}>
          <svg width={800} height={240} viewBox="120 590 800 240" style={{ position: "absolute", left: 0, top: 0 }}>
            <defs><linearGradient id="iso-cu" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F2B48A" /><stop offset="40%" stopColor="#C46F3E" /><stop offset="100%" stopColor="#7A3A19" /></linearGradient></defs>
            {[[260, 700, 0], [262, 735, 1], [264, 770, 2]].map(([x0, y, k]) => <path key={k} d={`M 150 612 C 150 ${y} ${x0} ${y} 400 ${y} L 690 ${y} C 820 ${y} 870 ${y} 870 612`} fill="none" stroke="url(#iso-cu)" strokeWidth={15} strokeLinecap="round" />)}
            <rect x={372} y={694} width={90} height={84} rx={6} fill="url(#iso-cu)" stroke="#5A2A10" />
            <rect x={585} y={680} width={110} height={110} rx={6} fill="url(#iso-cu)" stroke="#5A2A10" />
            {[[380, 700], [680, 690], [380, 770], [680, 780]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill="#C6CBD3" />)}
          </svg>
        </Leaf>
      )}
      {lift < 0.999 && vis(360, 680, 360, 130) && <Shadow x={360} y={680} w={360} d={130} blur={20 + 30 * lift} op={0.6 * (1 - lift)} />}
      {/* ---- the metaphors, on the board ---- */}
      {think > 0.01 && vis(340, 650, 220, 170) && <>
        <Leaf x={340} y={650} w={160} h={170} z={10} op={think}><div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(255,226,160,0.55), rgba(255,226,160,0) 70%)" }} /></Leaf>
        <Stand x={500} y={700} w={60} h={85 * clamp(think * 1.5)}><div style={{ position: "absolute", inset: 0, transform: "scale(0.5)", transformOrigin: "0 0" }}><Lamp on={think} /></div></Stand>
        <Stand x={418} y={742} w={22} h={28} z={9} op={think}><PaperCard /></Stand>
      </>}
      {vram > 0.01 && vis(800, 700, 56, 30) && <Stand x={800} y={720} w={56} h={130 * clamp(vram * 1.5)}>
        <MiniLocker w={56} h={130 * clamp(vram * 1.5)} tone="#2F5A2E" open={clamp((vram - 0.6) / 0.4) * 0.8} label="8 GB" />
      </Stand>}
      {vram > 0.6 && vis(740, 640, 130, 160) && <Leaf x={740} y={640} w={130} h={160} z={1} op={clamp((vram - 0.6) * 2.5)}><div style={{ position: "absolute", inset: 0, background: glowBg(HL.gpu, 0.8) }} /></Leaf>}
      {lib > 0.01 && [0, 1, 2, 3].map((k) => vis(790 + k * 56, 855, 50, 20) && <Stand key={k} x={790 + k * 56} y={865} w={50} h={90 * clamp(lib * 1.6 - k * 0.12)}><Shelf w={50} h={90 * clamp(lib * 1.6 - k * 0.12)} seed={k} /></Stand>)}
      {vis(LANE.x0, LANE.y - 30, LANE.x1 - LANE.x0, 60) && lockers}
      {hall > 0.01 && vis(LANE.x0, LANE.y - 6, LANE.x1 - LANE.x0, 12) && <Leaf x={LANE.x0 - 6} y={LANE.y - 6} w={LANE.x1 - LANE.x0 + 12} h={12} z={0.8} op={hall}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 6, background: heat > 0.1 ? C.red : C.gold, opacity: 0.55, boxShadow: `0 0 18px ${heat > 0.1 ? C.red : C.gold}` }} /></Leaf>}
      {travel > 0.001 && [...Array(4)].map((_, k) => {
        const u = clamp(travel - k * 0.22);
        if (u <= 0 || u >= 1) return null;
        const [x, y] = along(u);
        if (!vis(x - 11, y - 4, 22, 8)) return null;
        return <Stand key={k} x={x} y={y} w={22} h={28} z={4}><PaperCard heat={heat} /></Stand>;
      })}
      {copy > 0.01 && [...Array(5)].map((_, k) => {
        const u = ((t / 70) + k / 5) % 1;
        const [x, y] = along(u);
        if (!vis(x - 11, y - 4, 22, 8)) return null;
        return <Stand key={`c${k}`} x={x} y={y} w={22} h={28} z={4} op={copy * Math.min(1, u * 8, (1 - u) * 8)}><PaperCard heat={heat} /></Stand>;
      })}
    </>
  );
};

// ----------------------------------------------------------------------------- the M5 package
export const PK = (() => {
  const k = PKG.len / 2878, th = 1314 * k;
  const memL = [pkgPt(0.03, 0.1), pkgPt(0.3, 0.9)], memR = [pkgPt(0.7, 0.1), pkgPt(0.97, 0.9)];
  const box = (m: number[][]) => ({ x: m[0][0], y: m[1][1], w: m[1][0] - m[0][0], h: m[0][1] - m[1][1] });
  const [x0, y0] = pkgPt(0.335, 0.92), [x1, y1] = pkgPt(0.665, 0.08);
  return { th, x0: PKG.cx - PKG.len / 2, y0: PKG.cy - th / 2, L: box(memL), R: box(memR), die: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
})();
export const PKG3 = { cx: PKG.cx, cy: PKG.cy, die: PK.die, L: PK.L, R: PK.R };

export const LidTop: React.FC<{ w: number; h: number; t: number }> = ({ w, h, t }) => {
  const [s0, s1, s2] = sweepStops(t, 140, 0.14);
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id="l3-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#E3E6EB" /><stop offset="45%" stopColor="#A2A8B1" /><stop offset="100%" stopColor="#CDD1D8" /></linearGradient>
        <linearGradient id="l3-sw" x1="0" y1="0" x2="1" y2="0.5"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.6} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        <filter id="l3-br" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.9" numOctaves={2} seed={4} /><feColorMatrix type="saturate" values="0" /></filter>
      </defs>
      <rect width={w} height={h} fill="url(#l3-lid)" />
      <rect width={w} height={h} filter="url(#l3-br)" opacity={0.16} />
      {/* bevel: a bright upper-left lip and a dark lower-right lip */}
      <rect x={3} y={3} width={w - 6} height={h - 6} rx={4} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={3} />
      <path d={`M ${w - 3} 6 V ${h - 3} H 6`} fill="none" stroke="#5B6068" strokeWidth={3} />
      <g transform={`translate(${w / 2 - 22} ${h * 0.24})`}><path transform="scale(0.055)" fill="#5A5F67" opacity={0.7} d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" /></g>
      {[["M5", 30, 0.64, 700], ["APL1209  2541", 13, 0.74, 400]].map(([s, fs, yy, fw]: any) => <g key={s} fontFamily={fs > 20 ? "Inter, sans-serif" : "'DejaVu Sans Mono', monospace"} fontSize={fs} fontWeight={fw} textAnchor="middle">
        <text x={w / 2} y={h * yy + 1} fill="#fff" opacity={0.5}>{s}</text><text x={w / 2} y={h * yy} fill="#50555D" opacity={0.75}>{s}</text></g>)}
      <rect width={w} height={h} fill="url(#l3-sw)" />
    </svg>
  );
};
export const Balls: React.FC<{ w: number; n: number }> = ({ w, n }) => (
  <svg width={w} height={14} style={{ position: "absolute", left: 0, bottom: 0 }}>
    <defs><radialGradient id="l3-ball" cx="35%" cy="30%" r="70%"><stop offset="0%" stopColor="#f4f6f8" /><stop offset="45%" stopColor="#9aa3ad" /><stop offset="100%" stopColor="#3a4048" /></radialGradient></defs>
    {[...Array(n)].map((_, i) => <circle key={i} cx={8 + i * ((w - 16) / (n - 1))} cy={7} r={5.5} fill="url(#l3-ball)" />)}
  </svg>
);

export const PkgWorld3D: React.FC<{ q: Record<string, number>; t: number; cam: Cam; P: any }> = ({ q, t, cam, P }) => (
  <Stage3D cam={cam}><PkgContent q={q} t={t} thumbs={!!P.thumbs} /></Stage3D>
);
// the package on its own (no camera): used by the studio pkg3d setup and inside the journey world (lib/studio/journey.tsx)
export const PkgContent: React.FC<{ q: Record<string, number>; t: number; thumbs?: boolean; ring?: number }> = ({ q, t, thumbs, ring = 0 }) => {
  const P = { thumbs };
  const rise = clamp(q.rise ?? 1), shared = q.shared ?? 0, die = q.die ?? 0, merge = P.thumbs ? q.merge ?? 0 : 1, table = q.table ?? 0, read = q.read ?? 0, gone = q.gone ?? 0;
  const hi = q.hiCpu ? "cpu" : q.hiGpu ? "gpu" : q.hiMem ? "mem" : "";
  const D = PK.die, z0 = -260 * (1 - rise);
  const subH = 12, memH = 16, lidH = 22;
  const lidZ = subH + 6 + 320 * die;
  const tc: [number, number] = [D.x + D.w / 2, D.y + D.h / 2];
  return (
    <div style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", transform: `translateZ(${z0}px)` }}>
        <Shadow x={PK.x0 - 20} y={PK.y0 - 10} w={PKG.len + 40} d={PK.th + 40} blur={30} op={0.9} r={20} />
        {/* substrate with its BGA solder balls showing along the front and right edges */}
        <Box3D x={PK.x0} y={PK.y0} w={PKG.len} d={PK.th} h={subH} z={10}
          sides={{ s: "linear-gradient(#2B3A2C, #111811)", e: "#1A251B", n: "#111", w: "#111" }}
          topBg="linear-gradient(135deg, #2A3A30, #141D17)"
          top={<svg width={PKG.len} height={PK.th} style={{ position: "absolute", left: 0, top: 0 }}>
            <rect width={PKG.len} height={PK.th} fill="url(#st-logic)" opacity={0.08} />
            {[...Array(60)].map((_, k) => <rect key={k} x={14 + k * ((PKG.len - 28) / 60)} y={6} width={7} height={4} fill="#C9A24A" opacity={0.75} />)}
            {[...Array(60)].map((_, k) => <rect key={`b${k}`} x={14 + k * ((PKG.len - 28) / 60)} y={PK.th - 10} width={7} height={4} fill="#C9A24A" opacity={0.75} />)}
            {[...Array(40)].map((_, k) => { const s2 = k % 2, j = Math.floor(k / 2); return <rect key={`c${k}`} x={(s2 ? D.x + D.w + 10 : D.x - 22) - PK.x0} y={D.y - PK.y0 + 8 + j * ((D.h - 16) / 20)} width={12} height={6} fill={j % 3 ? "#8C7A5A" : "#B8BCC4"} />; })}
          </svg>} />
        <div style={{ position: "absolute", left: PK.x0 + 8, top: PK.y0 + PK.th - 1, width: PKG.len - 16, height: 14, transformOrigin: "50% 0", transform: "translateZ(4px) rotateX(-90deg)" }}><Balls w={PKG.len - 16} n={52} /></div>
        {/* two LPDDR5X packages, engraved */}
        {[PK.L, PK.R].map((m, i) => <React.Fragment key={i}>
          <Shadow x={m.x + 6} y={m.y + 10} w={m.w} d={m.h} blur={10} op={0.7} z={subH + 10.5} />
          <Box3D x={m.x} y={m.y} w={m.w} d={m.h} h={memH} z={subH + 10} sides={EPOXY}
            top={<Engraved w={m.w} h={m.h} lines={["LPDDR5X", "128Gb  x64", "Z5T  2534", "FBGA  QW"]} fs={21} t={t} seed={40 + i} color="#9AA0AA" />} />
          {shared > 0.01 && <Leaf x={m.x - 10} y={m.y - 10} w={m.w + 20} h={m.h + 20} z={subH + memH + 11} op={shared}>
            <div style={{ position: "absolute", inset: 0, borderRadius: 10, border: `4px solid ${HL.shared}`, boxShadow: `0 0 30px ${HL.shared}, inset 0 0 30px ${HL.shared}88` }} /></Leaf>}
        </React.Fragment>)}
        {shared > 0.01 && [PK.L, PK.R].map((m, i) => [...Array(5)].map((_, j) => {
          const u = ((t / 28) + j / 5) % 1, x0 = i ? m.x : m.x + m.w, x1 = i ? D.x + D.w : D.x;
          return <Leaf key={`${i}${j}`} x={x0 + (x1 - x0) * u - 7} y={PKG.cy - 80 + j * 40} w={14} h={14} z={subH + 12} op={shared * Math.sin(u * Math.PI)}>
            <div style={{ position: "absolute", inset: 0, borderRadius: 7, background: HL.shared, boxShadow: `0 0 12px ${HL.shared}` }} /></Leaf>;
        }))}
        {/* the die (seen when the lid lifts), then the polished lid */}
        <Box3D x={D.x + 6} y={D.y + 6} w={D.w - 12} d={D.h - 12} h={5} z={subH + 10} sides={{ s: "#2A3042", e: "#1A1E2A" }}
          top={<svg width={D.w - 12} height={D.h - 12} viewBox={`${D.x + 6} ${D.y + 6} ${D.w - 12} ${D.h - 12}`} style={{ position: "absolute", left: 0, top: 0 }}><Die x={D.x + 6} y={D.y + 6} w={D.w - 12} h={D.h - 12} reveal={1} t={t} hi={hi} cols={{ cpu: HL.cpu, gpu: HL.gpu, mem: HL.shared }} /></svg>} />
        {die < 0.999 && <Box3D x={D.x} y={D.y} w={D.w} d={D.h} h={lidH} z={lidZ} op={1 - clamp(die * 1.3)}
          sides={{ s: "linear-gradient(#C9CDD3, #6E747D)", e: "linear-gradient(90deg, #9AA0A9, #5E646C)", n: "#888", w: "#888" }} top={<LidTop w={D.w} h={D.h} t={t} />} />}
        {/* the shared table rising out of the chip, both readers seated at it */}
        {table > 0.01 && <>
          <Disc x={tc[0]} y={tc[1]} r={118} h={34 * clamp(table * 1.3)} z={subH + 15} n={8} rim="#7A5A1E"
            topBg="radial-gradient(circle at 40% 35%, #F3D27A, #B68A2A 55%, #6E5012)"
            top={<div style={{ position: "absolute", inset: 14, borderRadius: "50%", border: "2px solid rgba(255,240,200,0.6)" }} />} />
          {[[tc[0] - 205, tc[1] - 20, HL.cpu], [tc[0] + 150, tc[1] - 20, HL.gpu]].map(([x, y, col]: any, i) => (
            <Box3D key={i} x={x} y={y} w={56} d={56} h={40 * clamp(table * 1.4 - 0.2)} z={subH + 15} sides={{ s: `linear-gradient(${col}, #222)`, e: "#222" }} topBg={col}
              top={<div style={{ position: "absolute", inset: 6, background: `repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0 6px, rgba(0,0,0,0.15) 6px 12px)` }} />} />
          ))}
          {read > 0.01 && <Leaf x={tc[0] - 180} y={tc[1] - 10} w={360} h={20} z={subH + 15 + 36} op={read}>
            <div style={{ position: "absolute", left: 0, top: 8, width: 150, height: 4, background: HL.cpu, boxShadow: `0 0 10px ${HL.cpu}` }} />
            <div style={{ position: "absolute", right: 0, top: 8, width: 150, height: 4, background: HL.gpu, boxShadow: `0 0 10px ${HL.gpu}` }} /></Leaf>}
          <Stand x={tc[0]} y={tc[1] + 8} w={44} h={56} z={subH + 15 + 34 * clamp(table * 1.3)} op={clamp(table * 2 - 0.6)}><div style={{ transform: "scale(1.1)", transformOrigin: "0 0" }}><PaperCard /></div></Stand>
          {gone < 0.999 && read > 0.01 && <Stand x={tc[0] + 70 + 60 * gone} y={tc[1] + 30} w={44} h={56} z={subH + 15 + 34 + 60 * gone} op={(1 - gone) * read}><PaperCard heat={0.6} /></Stand>}
        </>}
        {/* the three separate parts fly in and land on the package (one chip packs all three) */}
        {P.thumbs && merge < 0.999 && [[D.x + D.w * 0.25, D.y + D.h * 0.25, C.gold, -1], [D.x + D.w * 0.5, D.y + D.h * 0.75, C.violet, 0], [PK.R.x + PK.R.w / 2, PK.R.y + PK.R.h / 2, C.teal, 1]].map(([x, y, col, dir]: any, i) => {
          const u = clamp(merge * 1.15 - i * 0.07);
          const sx = dir < 0 ? -300 : dir > 0 ? 1380 : 540, sy = dir === 0 ? 1400 : 600;
          const px = sx + (x - sx) * u, py = sy + (y - sy) * u, pz = 40 + 380 * Math.sin(u * Math.PI) * (1 - u * 0.4);
          return <Box3D key={i} x={px - 60} y={py - 50} w={120} d={100} h={22} z={pz} op={1 - clamp((u - 0.85) * 6)} sides={{ s: `linear-gradient(${col}, #111)`, e: "#151515" }} topBg={col}
            top={<div style={{ position: "absolute", inset: 8, border: "2px solid rgba(255,255,255,0.6)", borderRadius: 4, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.25) 0 5px, rgba(255,255,255,0.1) 5px 10px)" }} />} />;
        })}
        {/* the shared-memory ring: a glowing ring on the table top, seen from above */}
        {ring > 0.01 && table > 0.01 && <Leaf x={tc[0] - 150} y={tc[1] - 150} w={300} h={300} z={subH + 15 + 34 * clamp(table * 1.3) + 1} op={ring}>
          <div style={{ position: "absolute", inset: 8, borderRadius: "50%", border: `5px solid ${HL.shared}`, boxShadow: `0 0 40px ${HL.shared}, inset 0 0 40px ${HL.shared}` }} /></Leaf>}
      </div>
  );
};

// ----------------------------------------------------------------------------- the RAM stick, macro
// one DDR5 SO-DIMM edge-on at a low tilt: engraved DRAM packages standing proud of the PCB with bevelled edges and a
// moving specular sweep, the white label, the PMIC, gold contact fingers with a bright bevel, heat on "energy"
export const RamWorld3D: React.FC<{ q: Record<string, number>; t: number; cam: Cam; P: any }> = ({ q, t, cam }) => {
  const heat = q.heat ?? 0;
  const X0 = -160, W = 1400, Y0 = 600, H = 560;
  const chips = [[-110, 190], [215, 515], [540, 840], [865, 1165]];
  const [s0, s1, s2] = sweepStops(t, 110, 0.1);
  return (
    <Stage3D cam={cam}>
      <Shadow x={X0 + 10} y={Y0 + 20} w={W} d={H} blur={30} op={0.9} />
      <Box3D x={X0} y={Y0} w={W} d={H} h={10} sides={{ s: "linear-gradient(#0C4A2E, #05200F)", e: "#073520" }}
        top={<svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
          <defs><linearGradient id="r3-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#13784B" /><stop offset="100%" stopColor="#0A4A2E" /></linearGradient>
            <linearGradient id="r3-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FFF0B8" /><stop offset="35%" stopColor="#E2B24C" /><stop offset="100%" stopColor="#8E6518" /></linearGradient>
            <linearGradient id="r3-sw" x1="0" y1="0" x2="1" y2="0.25"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.4} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient></defs>
          <rect width={W} height={H} fill="url(#r3-pcb)" /><rect width={W} height={H} fill="url(#st-logic)" opacity={0.08} />
          {[...Array(50)].map((_, i) => <path key={i} d={`M ${rnd(i) * W} ${280 + rnd(i + 9) * 150} h ${60 + rnd(i + 3) * 200} l 12 12 h ${40 + rnd(i + 5) * 90}`} fill="none" stroke="#2FA36B" strokeWidth={2.2} opacity={0.45} />)}
          {[...Array(90)].map((_, i) => <circle key={i} cx={rnd(i + 30) * W} cy={270 + rnd(i + 60) * 170} r={3.2} fill="#D9B45A" opacity={0.55} />)}
          {[...Array(64)].map((_, i) => <rect key={i} x={20 + i * 21} y={240 + (i % 2) * 16} width={13} height={7} fill={i % 3 ? "#8C7A5A" : "#C0C4CB"} stroke="#3A3020" strokeWidth={0.6} />)}
          {[...Array(70)].map((_, i) => { const x = 10 + i * 20; return x > 610 && x < 650 ? null : <g key={i}><rect x={x} y={H - 120} width={14} height={112} rx={2} fill="url(#r3-gold)" /><rect x={x + 2} y={H - 116} width={3} height={104} fill="#fff" opacity={0.55} /></g>; })}
          <rect y={H - 130} width={W} height={130} fill="url(#r3-sw)" opacity={0.8} />
        </svg>} />
      {chips.map(([a, b], i) => <React.Fragment key={i}>
        <Shadow x={X0 + 160 + a + 8} y={Y0 + 40 + 12} w={b - a} d={180} blur={12} op={0.8} z={10.5} />
        <Box3D x={X0 + 160 + a} y={Y0 + 40} w={b - a} d={180} h={18} z={10} sides={{ s: "linear-gradient(#2A2C31, #050506)", e: "linear-gradient(90deg, #1A1B1F, #050506)" }}
          top={<Engraved w={b - a} h={180} lines={["D5  16Gb  x8", "MT  2425  D9", "FBGA 78  -B"]} fs={25} t={t} seed={60 + i} color="#9AA0AA" />} />
      </React.Fragment>)}
      <Box3D x={X0 + 160 + 470} y={Y0 + 310} w={110} d={70} h={8} z={10} sides={EPOXY} top={<Engraved w={110} h={70} lines={["PMIC"]} fs={18} t={t} seed={70} />} />
      <Box3D x={X0 + 160 + 60} y={Y0 + 300} w={300} d={90} h={1.5} z={10} sides={{ s: "#ddd" }} topBg="#ECEDEF"
        top={<div style={{ fontFamily: "Inter, sans-serif", textAlign: "center", paddingTop: 14 }}><div style={{ fontSize: 22, fontWeight: 700, color: "#2B2E33" }}>16GB 1Rx8 DDR5</div><div style={{ fontSize: 18, color: "#555A61", fontFamily: "'DejaVu Sans Mono', monospace" }}>PC5-5600B-SC0</div></div>} />
      {heat > 0.01 && chips.map(([a, b], i) => <Leaf key={i} x={X0 + 160 + a - 60} y={Y0 - 10} w={b - a + 120} h={280} z={30} op={heat * (0.75 + 0.25 * Math.sin(t / 5 + i))}>
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at center, rgba(251,146,60,0.55), rgba(248,113,113,0.25) 40%, rgba(0,0,0,0) 70%)` }} /></Leaf>)}
    </Stage3D>
  );
};
