import React from "react";
import { Subject, LayerProps } from "../art/subject";
import geometry from "./pc-board.subject.json";
import { iso, poly, boxFaces, lerp, P3 } from "./iso";

// "pc-board": an original painted isometric computer board, drawn after the refs stage's references
// (output/why-one-chip-laptops-are-fast/refs.md: motherboard, graphics card, RAM stick, processor chip, PCIe slot,
// system on a chip die, memory on package). Generic parts only: no logos, no brand marks, no branded chip art.
//
// Layers (each its own exploded part, so it can be labelled, focused, burst and moved):
//   shadow  soft contact shadow under the board
//   board   green PCB slab: gold traces, vias, capacitors, VRM chokes under a finned heatsink, I/O housings, a chipset
//           heatsink, an M.2 drive, the coin cell, the DIMM slots and the PCIe x16 slot
//   ram     two upright memory sticks in their slots (black chips on green PCB, gold contacts, a plain label)
//   cpu     the processor in its socket: green substrate, nickel lid (the "thinker")
//   lane    the narrow PCIe lane between the processor and the graphics card, walled like a hallway
//   gpu     the separate graphics card standing off the slot: its GPU package and four memory chips (the "locker")
//   soc     the one-chip version: one package, one die (processor half + graphics half), memory packages beside it,
//           the shared pool and the one page both halves read
//   copies  photocopied pages carried RAM -> processor -> lane -> the card's memory
// State values (set:<name>:<value> beats): ram, cpu, gpu, vram (glows 0..1), copy (pages moving), heat (energy lost on
// the lane), merge (0 separate parts -> 1 everything packed onto one chip), shared (the pool lights), read (both halves
// read the same page), pulse (data pulses on the traces, default 1).

const G = geometry as any;
const BLUE = "#4C8DFF", GOLD = "#F5B942", HOT = "#F87171", AMBER = "#FFB65C";

type Tone3 = { top: [string, string]; left: [string, string]; right: [string, string]; edge?: string };
type B6 = [number, number, number, number, number, number];
const L = (u: number, v: number, h = 0) => iso(u, v, h).join(" ");

const Box: React.FC<{ id: string; b: B6; tone: Tone3; op?: number; hi?: boolean }> = ({ id, b, tone, op = 1, hi = true }) => {
  const [u0, u1, v0, v1, h0, h1] = b;
  if (op <= 0.003 || u1 <= u0 || v1 <= v0) return null;
  const F = boxFaces(u0, u1, v0, v1, h0, h1);
  return (
    <g opacity={op}>
      <defs>
        <linearGradient id={`${id}-t`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={tone.top[0]} /><stop offset="100%" stopColor={tone.top[1]} /></linearGradient>
        <linearGradient id={`${id}-l`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={tone.left[0]} /><stop offset="100%" stopColor={tone.left[1]} /></linearGradient>
        <linearGradient id={`${id}-r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={tone.right[0]} /><stop offset="100%" stopColor={tone.right[1]} /></linearGradient>
      </defs>
      {h1 > h0 && <path d={F.left} fill={`url(#${id}-l)`} stroke={tone.edge || "rgba(0,0,0,0.5)"} strokeWidth={0.8} />}
      {h1 > h0 && <path d={F.right} fill={`url(#${id}-r)`} stroke={tone.edge || "rgba(0,0,0,0.5)"} strokeWidth={0.8} />}
      <path d={F.top} fill={`url(#${id}-t)`} stroke={tone.edge || "rgba(0,0,0,0.45)"} strokeWidth={0.8} />
      {hi && <path d={`M ${L(u0, v1, h1)} L ${L(u0, v0, h1)} L ${L(u1, v0, h1)}`} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={1.2} />}
    </g>
  );
};

// An upright cylinder (electrolytic capacitor, coin cell): body + lit top with the scored cross real caps carry.
const Cyl: React.FC<{ u: number; v: number; r: number; h: number; body?: string; top?: string; cross?: boolean }> = ({ u, v, r, h, body = "#2A3440", top = "#C9CFD8", cross = true }) => {
  const [x, y] = iso(u, v, 0), [, yt] = iso(u, v, h);
  const rx = r * 0.86 * 0.56 * 1.414 * 0.71, ry = rx * 0.58;
  return (
    <g>
      <path d={`M ${x - rx} ${yt} L ${x - rx} ${y} A ${rx} ${ry} 0 0 0 ${x + rx} ${y} L ${x + rx} ${yt} Z`} fill={body} />
      <path d={`M ${x - rx * 0.55} ${yt + 2} L ${x - rx * 0.55} ${y + ry * 0.7}`} stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={rx * 0.3} />
      <ellipse cx={x} cy={yt} rx={rx} ry={ry} fill={top} stroke="rgba(0,0,0,0.5)" strokeWidth={0.8} />
      {cross && <path d={`M ${x - rx * 0.6} ${yt} L ${x + rx * 0.6} ${yt} M ${x} ${yt - ry * 0.6} L ${x} ${yt + ry * 0.6}`} stroke="#7D8590" strokeWidth={1.1} />}
    </g>
  );
};

// A finned heatsink: a block with parallel fins (lines along u) on top.
const Sink: React.FC<{ id: string; b: B6; op?: number; fins?: number; tone?: Tone3 }> = ({ id, b, op = 1, fins = 9, tone }) => {
  const [u0, u1, v0, v1, , h1] = b;
  const T: Tone3 = tone || { top: ["#8E99A8", "#4A5361"], left: ["#5B6574", "#353C47"], right: ["#454D59", "#2A3038"], edge: "rgba(10,14,20,0.8)" };
  return (
    <g opacity={op}>
      <Box id={id} b={b} tone={T} />
      {[...Array(fins)].map((_, k) => { const v = v0 + ((k + 0.5) * (v1 - v0)) / fins; return <path key={k} d={`M ${L(u0 + 4, v, h1)} L ${L(u1 - 4, v, h1)}`} stroke="#1E242C" strokeWidth={2} opacity={0.75} />; })}
    </g>
  );
};

const Glow: React.FC<{ b: [number, number, number, number, number]; color: string; amt: number; grow?: number }> = ({ b, color, amt, grow = 14 }) => {
  if (amt <= 0.01) return null;
  const [u0, u1, v0, v1, h] = b;
  return (
    <g opacity={amt}>
      <path d={poly([[u0 - grow, v0 - grow, h], [u1 + grow, v0 - grow, h], [u1 + grow, v1 + grow, h], [u0 - grow, v1 + grow, h]])} fill={color} opacity={0.35} filter="url(#art-soft14)" />
      <path d={poly([[u0 - 6, v0 - 6, h], [u1 + 6, v0 - 6, h], [u1 + 6, v1 + 6, h], [u0 - 6, v1 + 6, h]])} fill="none" stroke={color} strokeWidth={3} opacity={0.95} />
    </g>
  );
};

// refs.md (motherboard, graphics card, RAM stick): green solder mask, black epoxy chips, gold contacts, nickel lids,
// black plastic slots, aluminium heatsinks.
const PCB: Tone3 = { top: ["#24755A", "#0F3B2C"], left: ["#0F3127", "#08211A"], right: ["#0B271F", "#061812"], edge: "rgba(2,14,10,0.9)" };
const CHIP: Tone3 = { top: ["#2C2F35", "#141619"], left: ["#121418", "#0B0C0F"], right: ["#0E1013", "#08090B"], edge: "rgba(0,0,0,0.8)" };
const NICKEL: Tone3 = { top: ["#F2F4F7", "#9BA3AE"], left: ["#8A919B", "#646A73"], right: ["#6C727B", "#4B5058"], edge: "rgba(30,34,40,0.8)" };
const SUB_GREEN: Tone3 = { top: ["#2E8A57", "#1B5234"], left: ["#173F29", "#10301F"], right: ["#12321F", "#0B2415"], edge: "rgba(4,20,10,0.8)" };
const STICK: Tone3 = { top: ["#2E7A50", "#1E4D34"], left: ["#2F7049", "#1A432D"], right: ["#183F2B", "#0F2A1C"], edge: "rgba(4,18,10,0.85)" };
const SLOT: Tone3 = { top: ["#3A3F4A", "#23272F"], left: ["#1C1F26", "#121419"], right: ["#15181E", "#0D0F13"], edge: "rgba(0,0,0,0.8)" };
const CARD: Tone3 = { top: ["#1F6A4C", "#113E2C"], left: ["#0F3125", "#08211A"], right: ["#0B271E", "#061811"], edge: "rgba(0,10,6,0.9)" };
const DIE: Tone3 = { top: ["#9AA6BE", "#38425A"], left: ["#2B3344", "#1A1F2A"], right: ["#222937", "#141820"], edge: "rgba(0,0,0,0.7)" };
const CHOKE: Tone3 = { top: ["#5F6672", "#3A3F48"], left: ["#30353D", "#22262C"], right: ["#2A2E35", "#1B1E23"], edge: "rgba(0,0,0,0.8)" };
const SMD: Tone3 = { top: ["#C9A875", "#8F6F45"], left: ["#6B5232", "#4C3A22"], right: ["#594429", "#3F301D"] };

// ------------------------------------------------------------------ board
const TRACES: P3[][] = (() => {
  const t: P3[][] = [];
  for (let k = 0; k < 8; k++) t.push([[420, 250 + k * 10, 0], [470, 250 + k * 10, 0], [500, 280 + k * 10, 0], [500, 330 + k * 8, 0]]);
  for (let k = 0; k < 6; k++) t.push([[150 + k * 12, 690, 0], [150 + k * 12, 740, 0], [190 + k * 12, 780, 0]]);
  for (let k = 0; k < 6; k++) t.push([[640, 850 + k * 12, 0], [930, 850 + k * 12, 0]]);
  for (let k = 0; k < 6; k++) t.push([[300, 880 + k * 10, 0], [440, 880 + k * 10, 0], [470, 850 + k * 10, 0]]);
  for (let k = 0; k < 5; k++) t.push([[700, 230 + k * 12, 0], [960, 230 + k * 12, 0]]);
  for (let k = 0; k < 5; k++) t.push([[120, 450 + k * 12, 0], [110, 450 + k * 12, 0]]);
  for (let k = 0; k < 7; k++) t.push([[420, 600 + k * 9, 0], [520, 600 + k * 9, 0], [560, 640 + k * 9, 0], [560, 700, 0]]);
  return t;
})();
const VIAS: [number, number][] = [...Array(70)].map((_, i) => { const a = (i * 137.5) % 360, r = 90 + ((i * 53) % 380); return [500 + Math.cos((a * Math.PI) / 180) * r, 500 + Math.sin((a * Math.PI) / 180) * r]; });
const CAPS: [number, number, number, number][] = [[440, 385, 14, 34], [440, 420, 14, 34], [440, 455, 14, 34], [90, 700, 16, 40], [120, 720, 16, 40], [600, 880, 13, 30], [630, 880, 13, 30], [720, 160, 13, 30], [750, 160, 13, 30]];

const Board: React.FC<LayerProps> = ({ id, q = {}, t = 0 }) => {
  const m = q.merge ?? 0, pulse = q.pulse ?? 1;
  const det = 1 - 0.8 * m;
  return (
    <g>
      <Box id={`${id}-pcb`} b={[0, 1000, 0, 1000, -22, 0]} tone={PCB} />
      <defs>
        <radialGradient id={`${id}-sheen`} cx="0.35" cy="0.3" r="0.75"><stop offset="0%" stopColor="#9BF0C8" stopOpacity={0.28} /><stop offset="100%" stopColor="#000" stopOpacity={0} /></radialGradient>
      </defs>
      <path d={poly([[0, 0, 0], [1000, 0, 0], [1000, 1000, 0], [0, 1000, 0]])} fill={`url(#${id}-sheen)`} />
      <g opacity={det}>
        {TRACES.map((tr, k) => <polyline key={k} points={tr.map(([u, v, h]) => L(u, v, h)).join(" ")} fill="none" stroke="#D8B35A" strokeOpacity={0.5} strokeWidth={1.4} />)}
        {/* data pulses running along the traces: the board is alive */}
        {pulse > 0.01 && TRACES.map((tr, k) => {
          const ph = ((t / 50 + k * 0.37) % 1), n = tr.length - 1, x = ph * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
          const a = tr[i], b = tr[i + 1], [px, py] = iso(lerp(a[0], b[0], f), lerp(a[1], b[1], f), 0);
          return <circle key={`p${k}`} cx={px} cy={py} r={2.6} fill="#FFE7A3" opacity={pulse * 0.9 * Math.sin(ph * Math.PI)} />;
        })}
        {VIAS.map(([u, v], k) => { const [x, y] = iso(u, v, 0); return <ellipse key={k} cx={x} cy={y} rx={2.6} ry={1.5} fill="#E2C06A" opacity={0.55} />; })}
        {/* I/O housings along the back edge */}
        {[[100, 170], [190, 260], [280, 340], [360, 430]].map(([v0, v1], k) => <Box key={k} id={`${id}-io${k}`} b={[18, 76, v0, v1, 0, k === 1 ? 70 : 56]} tone={k % 2 ? NICKEL : SLOT} />)}
        {/* VRM: chokes along the socket's left side, the top row under a finned heatsink */}
        <Sink id={`${id}-vrmsink`} b={[118, 420, 300, 336, 0, 58]} fins={6} />
        {[...Array(9)].map((_, k) => <Box key={k} id={`${id}-ch${k}`} b={[84, 108, 380 + k * 30, 404 + k * 30, 0, 24]} tone={CHOKE} />)}
        {/* chipset under its own heatsink, an M.2 drive, the coin cell */}
        <Sink id={`${id}-pch`} b={[470, 590, 700, 820, 0, 40]} fins={8} tone={{ top: ["#A33A3A", "#5E1D1D"], left: ["#6A2222", "#401313"], right: ["#561B1B", "#341010"], edge: "rgba(20,0,0,0.8)" }} />
        <Box id={`${id}-m2`} b={[160, 430, 800, 836, 0, 6]} tone={{ top: ["#1B2733", "#0E151C"], left: ["#0B1117", "#070B0F"], right: ["#0B1117", "#070B0F"] }} />
        {[0, 1, 2].map((k) => <Box key={k} id={`${id}-m2c${k}`} b={[190 + k * 75, 250 + k * 75, 806, 830, 6, 9]} tone={CHIP} hi={false} />)}
        <Cyl u={300} v={900} r={26} h={8} body="#9DA4AE" top="#D7DCE3" cross={false} />
        {CAPS.map(([u, v, r, h], k) => <Cyl key={k} u={u} v={v} r={r} h={h} />)}
        {[...Array(14)].map((_, k) => <Box key={k} id={`${id}-smd${k}`} b={[660 + (k % 7) * 18, 670 + (k % 7) * 18, 880 + Math.floor(k / 7) * 22, 888 + Math.floor(k / 7) * 22, 0, 5]} tone={SMD} hi={false} />)}
        {/* DIMM slots with their latches; the PCIe x16 slot the graphics card stands in */}
        {[112, 172].map((v, k) => <g key={k}><Box id={`${id}-dimm${k}`} b={[130, 660, v, v + 32, 0, 14]} tone={SLOT} /><Box id={`${id}-lt${k}`} b={[120, 136, v - 2, v + 34, 0, 26]} tone={{ top: ["#E8E3D6", "#B9B3A4"], left: ["#A39D8E", "#7F7A6D"], right: ["#8D887B", "#6A665B"] }} /><Box id={`${id}-rt${k}`} b={[654, 670, v - 2, v + 34, 0, 26]} tone={{ top: ["#E8E3D6", "#B9B3A4"], left: ["#A39D8E", "#7F7A6D"], right: ["#8D887B", "#6A665B"] }} /></g>)}
        <Box id={`${id}-pcie`} b={[636, 668, 360, 790, 0, 26]} tone={SLOT} />
        {[[40, 40], [960, 40], [40, 960], [960, 960], [520, 960]].map(([u, v], k) => { const [x, y] = iso(u, v, 0); return <g key={k}><ellipse cx={x} cy={y} rx={13} ry={7.5} fill="#C3C8CF" /><ellipse cx={x} cy={y} rx={7} ry={4} fill="#0B141B" /></g>; })}
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ RAM: two upright sticks
const Ram: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0, glow = q.ram ?? 0;
  const sink = lerp(168, 0, Math.min(1, m * 1.2)), op = 1 - Math.min(1, m * 1.3);
  if (op <= 0.003) return null;
  const stick = (v: number, k: number) => {
    const u0 = 150, u1 = 640, v1 = v + 14, h0 = 8, h1 = 8 + sink;
    const face = (u: number, h: number) => iso(u, v1, h);
    const quad = (a: number, b: number, c: number, d: number) => `M ${face(a, c).join(" ")} L ${face(b, c).join(" ")} L ${face(b, d).join(" ")} L ${face(a, d).join(" ")} Z`;
    return (
      <g key={k}>
        <Box id={`${id}-s${k}`} b={[u0, u1, v, v1, h0, h1]} tone={STICK} />
        {sink > 30 && <>
          {[...Array(8)].map((_, i) => <path key={i} d={quad(u0 + 26 + i * 57, u0 + 70 + i * 57, h0 + sink * 0.3, h0 + sink * 0.74)} fill="#14161B" stroke="#000" strokeWidth={0.8} />)}
          {[...Array(8)].map((_, i) => <path key={`h${i}`} d={quad(u0 + 28 + i * 57, u0 + 68 + i * 57, h0 + sink * 0.7, h0 + sink * 0.73)} fill="#FFFFFF" opacity={0.12} />)}
          <path d={quad(u0 + 10, u1 - 10, h0 + 1, h0 + sink * 0.16)} fill="url(#ram-gold)" />
          {[...Array(42)].map((_, i) => { const a = face(u0 + 14 + i * 11.4, h0 + 1), b2 = face(u0 + 14 + i * 11.4, h0 + sink * 0.16); return <line key={i} x1={a[0]} y1={a[1]} x2={b2[0]} y2={b2[1]} stroke="#7E6020" strokeWidth={0.7} />; })}
          <path d={quad(u0 + 190, u0 + 320, h0 + sink * 0.8, h0 + sink * 0.95)} fill="#ECE7DA" opacity={0.95} />
        </>}
      </g>
    );
  };
  return (
    <g opacity={op}>
      <defs><linearGradient id="ram-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#F7D77B" /><stop offset="100%" stopColor="#B88A2C" /></linearGradient></defs>
      <Glow b={[150, 640, 120, 202, 8]} color={GOLD} amt={glow} grow={22} />
      {stick(128, 0)}
      {stick(188, 1)}
      {glow > 0.01 && <path d={`M ${L(150, 202, 8 + sink)} L ${L(640, 202, 8 + sink)} L ${L(640, 128, 8 + sink)}`} fill="none" stroke={GOLD} strokeWidth={3.4} opacity={glow} />}
    </g>
  );
};

// ------------------------------------------------------------------ processor
const SOC_CPU: B6 = [380, 500, 386, 524, 14, 26];
const SOC_GPU: B6 = [506, 622, 386, 524, 14, 26];
const Cpu: React.FC<LayerProps> = ({ id, q = {}, t = 0 }) => {
  const m = q.merge ?? 0, glow = q.cpu ?? 0;
  const k = Math.min(1, m * 1.15);
  const b: B6 = [lerp(180, SOC_CPU[0], k), lerp(350, SOC_CPU[1], k), lerp(430, SOC_CPU[2], k), lerp(600, SOC_CPU[3], k), lerp(18, SOC_CPU[4], k), lerp(42, SOC_CPU[5], k)];
  const outer = 1 - Math.min(1, m * 1.6);
  return (
    <g>
      <Box id={`${id}-sock`} b={[120, 410, 370, 660, 0, 10]} tone={SLOT} op={outer} />
      <Box id={`${id}-sub`} b={[150, 380, 400, 630, 10, 18]} tone={SUB_GREEN} op={outer} />
      {outer > 0.02 && <Box id={`${id}-lever`} b={[396, 404, 380, 650, 10, 16]} tone={NICKEL} op={outer} hi={false} />}
      {outer > 0.02 && [...Array(10)].map((_, i) => <Box key={i} id={`${id}-smd${i}`} b={[164 + i * 21, 172 + i * 21, 612, 620, 18, 21]} tone={SMD} op={outer} hi={false} />)}
      <Box id={`${id}-lid`} b={b} tone={m > 0.55 ? DIE : NICKEL} />
      {/* brushed sheen on the nickel lid */}
      {m < 0.5 && <path d={poly([[b[0] + 10, b[2] + 8, b[5]], [b[0] + 60, b[2] + 8, b[5]], [b[0] + 10, b[2] + 70, b[5]]])} fill="#FFFFFF" opacity={0.22 * (1 - m * 2)} />}
      {/* the thinker: a slow pulse of activity on the lid when it is the one talking */}
      {glow > 0.01 && m < 0.5 && [0, 1, 2].map((r) => { const ph = ((t / 36 + r / 3) % 1); const s = 20 + ph * 70; return <path key={r} d={poly([[265 - s, 515 - s, 43], [265 + s, 515 - s, 43], [265 + s, 515 + s, 43], [265 - s, 515 + s, 43]])} fill="none" stroke={BLUE} strokeWidth={2.4} opacity={glow * (1 - ph)} />; })}
      {m > 0.4 && [0, 1].map((i) => [0, 1, 2].map((j) => <Box key={`${i}${j}`} id={`${id}-core${i}${j}`} b={[b[0] + 10 + i * 54, b[0] + 56 + i * 54, b[2] + 10 + j * 42, b[2] + 46 + j * 42, b[5], b[5] + 2]} tone={{ top: ["#7DAAFF", "#2D5DC0"], left: ["#1F3E7E", "#16305F"], right: ["#183466", "#10264D"] }} op={(m - 0.4) / 0.6} hi={false} />))}
      <Glow b={[b[0], b[1], b[2], b[3], b[5]]} color={BLUE} amt={glow} />
    </g>
  );
};

// ------------------------------------------------------------------ the narrow lane (PCIe), walled like a hallway
const Lane: React.FC<LayerProps> = ({ id, q = {}, t = 0 }) => {
  const m = q.merge ?? 0, heat = q.heat ?? 0;
  const op = 1 - Math.min(1, m * 1.5);
  if (op <= 0.003) return null;
  return (
    <g opacity={op}>
      <path d={poly([[410, 500, 0], [640, 500, 0], [640, 560, 0], [410, 560, 0]])} fill="#06120D" />
      {[...Array(9)].map((_, k) => { const v = 506 + k * 6; return <line key={k} x1={iso(414, v)[0]} y1={iso(414, v)[1]} x2={iso(636, v)[0]} y2={iso(636, v)[1]} stroke="#E8BF5A" strokeWidth={1.3} opacity={0.9} />; })}
      {heat > 0.01 && <path d={poly([[410, 494, 0], [640, 494, 0], [640, 566, 0], [410, 566, 0]])} fill={HOT} opacity={0.55 * heat} filter="url(#art-soft8)" />}
      <Box id={`${id}-wl`} b={[410, 640, 492, 500, 0, 16]} tone={SLOT} />
      <Box id={`${id}-wr`} b={[410, 640, 560, 568, 0, 16]} tone={SLOT} />
      {/* energy lost on the way: heat wisps rise off the lane */}
      {heat > 0.01 && <g opacity={heat}>
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const ph = ((t / 38 + k / 6) % 1), [x, y] = iso(430 + k * 40, 530, 20 + ph * 110);
          return <path key={k} d={`M ${x} ${y + 8} q -8 -11 0 -20 q 8 -11 0 -20`} fill="none" stroke={AMBER} strokeWidth={3.2} strokeLinecap="round" opacity={(1 - ph) * 0.95} />;
        })}
      </g>}
    </g>
  );
};

// ------------------------------------------------------------------ graphics card on its slot + its own memory
const VRAM: [number, number][] = [[700, 380], [890, 380], [700, 700], [890, 700]];
const Gpu: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0, glow = q.gpu ?? 0, locker = q.vram ?? 0;
  const outer = 1 - Math.min(1, m * 1.6);
  const k = Math.min(1, m * 1.15);
  const pk: B6 = [lerp(757, SOC_GPU[0], k), lerp(887, SOC_GPU[1], k), lerp(505, SOC_GPU[2], k), lerp(635, SOC_GPU[3], k), lerp(42, SOC_GPU[4], k), lerp(48, SOC_GPU[5], k)];
  const inset = 26 * (1 - k);
  return (
    <g>
      {outer > 0.01 && <>
        <path d={poly([[680, 350, 0], [995, 350, 0], [995, 830, 0], [680, 830, 0]])} fill="#000" opacity={0.4 * outer} filter="url(#art-soft8)" />
        <Box id={`${id}-pcb`} b={[664, 980, 330, 810, 34, 42]} tone={CARD} op={outer} />
        {/* gold edge fingers in the slot */}
        <path d={poly([[664, 400, 35], [664, 760, 35], [664, 760, 27], [664, 400, 27]])} fill="#E0B550" opacity={outer} />
        {[...Array(8)].map((_, i) => <polyline key={i} points={[[680, 470 + i * 14, 42], [730, 470 + i * 14, 42], [757, 520 + i * 12, 42]].map(([u, v, h]) => L(u, v, h)).join(" ")} fill="none" stroke="#D8B35A" strokeOpacity={0.45 * outer} strokeWidth={1.2} />)}
        {VRAM.map(([u, v], i) => <Box key={i} id={`${id}-vr${i}`} b={[u, u + 70, v, v + 50, 42, 50]} tone={CHIP} op={outer} />)}
        {locker > 0.01 && VRAM.map(([u, v], i) => <Glow key={i} b={[u, u + 70, v, v + 50, 50]} color={GOLD} amt={locker * outer} grow={8} />)}
        {/* power stage: chokes and capacitors at the card's far end */}
        {[...Array(5)].map((_, i) => <Box key={i} id={`${id}-pc${i}`} b={[930, 956, 440 + i * 34, 466 + i * 34, 42, 62]} tone={CHOKE} op={outer} />)}
        {outer > 0.3 && [0, 1, 2].map((i) => <Cyl key={i} u={940} v={640 + i * 34} r={12} h={28} />)}
        <Box id={`${id}-pwr`} b={[940, 976, 340, 420, 42, 66]} tone={SLOT} op={outer} />
        {/* metal bracket with display ports at the card's short end (refs: every card photo shows one) */}
        <Box id={`${id}-brk`} b={[668, 976, 810, 818, 30, 104]} tone={NICKEL} op={outer} hi={false} />
        {[[700, 770, 50, 82], [800, 860, 50, 82], [885, 945, 50, 82]].map(([u0, u1, h0, h1], i) => <path key={i} d={poly([[u0, 818, h0], [u1, 818, h0], [u1, 818, h1], [u0, 818, h1]])} fill="#141820" opacity={outer} />)}
      </>}
      <Box id={`${id}-pkg`} b={pk} tone={m > 0.55 ? DIE : SUB_GREEN} />
      <Box id={`${id}-die`} b={[pk[0] + inset, pk[1] - inset, pk[2] + inset, pk[3] - inset, pk[5], pk[5] + 6 * (1 - k) + 2]} tone={DIE} />
      {m < 0.5 && <path d={poly([[pk[0] + inset + 6, pk[2] + inset + 6, pk[5] + 8], [pk[0] + inset + 40, pk[2] + inset + 6, pk[5] + 8], [pk[0] + inset + 6, pk[2] + inset + 40, pk[5] + 8]])} fill="#FFFFFF" opacity={0.25 * (1 - m * 2)} />}
      {m > 0.4 && [0, 1, 2].map((i) => [0, 1, 2].map((j) => <Box key={`${i}${j}`} id={`${id}-gc${i}${j}`} b={[pk[0] + 8 + i * 36, pk[0] + 40 + i * 36, pk[2] + 10 + j * 42, pk[2] + 46 + j * 42, pk[5] + 2, pk[5] + 4]} tone={{ top: ["#FFC970", "#C98A2A"], left: ["#7A5417", "#5C3F10"], right: ["#664612", "#4A320C"] }} op={(m - 0.4) / 0.6} hi={false} />))}
      <Glow b={[pk[0], pk[1], pk[2], pk[3], pk[5] + 2]} color={AMBER} amt={glow} />
    </g>
  );
};

// ------------------------------------------------------------------ the one-chip version
const Soc: React.FC<LayerProps> = ({ id, q = {}, t = 0 }) => {
  const m = q.merge ?? 0, shared = q.shared ?? 0, read = q.read ?? 0;
  if (m <= 0.01) return null;
  const a = Math.min(1, m * 1.4), mem = Math.max(0, (m - 0.35) / 0.65);
  const pg = iso(500, 455, 175 + Math.sin(t / 22) * 6);
  const cpuTop = iso(440, 455, 28), gpuTop = iso(564, 455, 28);
  return (
    <g>
      <path d={poly([[330, 350, 0], [670, 350, 0], [670, 690, 0], [330, 690, 0]])} fill="#000" opacity={0.45 * a} filter="url(#art-soft8)" />
      <Box id={`${id}-pkg`} b={[340, 660, 360, 680, 0, 12]} tone={SUB_GREEN} op={a} />
      <Box id={`${id}-frame`} b={[372, 630, 378, 532, 12, 14]} tone={SLOT} op={a} />
      {/* the memory sits in the same package, right beside the die */}
      {[[380, 494], [506, 620]].map(([u0, u1], k) => <Box key={k} id={`${id}-mem${k}`} b={[u0, u1, 552, 662, 12, 24]} tone={CHIP} op={mem} />)}
      {[...Array(13)].map((_, k) => <Box key={k} id={`${id}-pc${k}`} b={[352 + k * 23, 364 + k * 23, 668, 676, 12, 15]} tone={SMD} op={a} hi={false} />)}
      {shared > 0.01 && <g opacity={shared}>
        <path d={poly([[376, 548, 24], [624, 548, 24], [624, 666, 24], [376, 666, 24]])} fill={GOLD} opacity={0.42} filter="url(#art-soft14)" />
        <path d={poly([[378, 550, 25], [622, 550, 25], [622, 664, 25], [378, 664, 25]])} fill="none" stroke={GOLD} strokeWidth={3.4} />
        {/* both halves wired to the same pool */}
        <path d={`M ${L(440, 526, 26)} L ${L(440, 552, 26)}`} stroke={BLUE} strokeWidth={5} strokeLinecap="round" />
        <path d={`M ${L(564, 526, 26)} L ${L(564, 552, 26)}`} stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
      </g>}
      {read > 0.01 && <g opacity={read}>
        <line x1={cpuTop[0]} y1={cpuTop[1]} x2={pg[0] - 22} y2={pg[1] + 40} stroke={BLUE} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 12" strokeDashoffset={-t * 1.5} />
        <line x1={gpuTop[0]} y1={gpuTop[1]} x2={pg[0] + 22} y2={pg[1] + 40} stroke={AMBER} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 12" strokeDashoffset={-t * 1.5} />
        <g transform={`translate(${pg[0]} ${pg[1]}) scale(${0.85 + 0.15 * read})`}>
          <rect x={-50} y={-62} width={100} height={124} rx={6} fill="#000" opacity={0.35} filter="url(#art-soft4)" transform="translate(6 8)" />
          <rect x={-50} y={-62} width={100} height={124} rx={6} fill="#F4F1EA" />
          <path d="M 28 -62 L 50 -40 L 28 -40 Z" fill="#CFC9BA" />
          {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={-35} y={-36 + k * 15} width={k === 5 ? 38 : 68} height={5.5} rx={2.7} fill="#8E96A8" />)}
        </g>
      </g>}
    </g>
  );
};

// ------------------------------------------------------------------ photocopies: RAM -> processor -> lane -> card memory
const PATH: P3[] = [[400, 210, 150], [330, 330, 90], [300, 470, 70], [400, 530, 34], [640, 530, 34], [735, 420, 64]];
const along = (p: number): [number, number] => {
  const seg = PATH.length - 1, x = Math.min(seg - 1e-6, Math.max(0, p * seg)), i = Math.floor(x), k = x - i;
  const a = PATH[i], b = PATH[i + 1];
  return iso(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
};
const Copies: React.FC<LayerProps> = ({ q = {}, t = 0 }) => {
  const c = (q.copy ?? 0) * (1 - Math.min(1, (q.merge ?? 0) * 2.2));
  if (c <= 0.01) return null;
  const N = 6;
  return (
    <g opacity={c}>
      {[...Array(N)].map((_, k) => {
        const ph = ((t / 80) + k / N) % 1;
        const [x, y] = along(ph);
        const fade = Math.min(1, ph * 8, (1 - ph) * 8);
        return (
          <g key={k} transform={`translate(${x} ${y}) rotate(-8)`} opacity={fade}>
            <rect x={-24} y={-30} width={48} height={60} rx={3} fill="#000" opacity={0.35} transform="translate(5 7)" />
            <rect x={-24} y={-30} width={48} height={60} rx={3} fill="#E3DED2" transform="translate(-6 -5)" />
            <rect x={-24} y={-30} width={48} height={60} rx={3} fill="#F4F1EA" stroke="#B9B2A2" strokeWidth={1} />
            {[0, 1, 2, 3].map((j) => <rect key={j} x={-16} y={-18 + j * 11} width={j === 3 ? 20 : 32} height={3.8} rx={1.8} fill="#8E96A8" />)}
          </g>
        );
      })}
    </g>
  );
};

const Shadow: React.FC<LayerProps> = () => {
  const [x0, y0] = iso(0, 1000, -22), [x1] = iso(1000, 0, -22), [, yb] = iso(1000, 1000, -22);
  return <ellipse cx={(x0 + x1) / 2} cy={(y0 + yb) / 2 + 40} rx={(x1 - x0) * 0.52} ry={(yb - y0) * 0.6} fill="#000" opacity={0.6} filter="url(#art-shadow)" />;
};

export const PcBoard: Subject = {
  geometry: G,
  layers: { shadow: Shadow, board: Board, ram: Ram, lane: Lane, cpu: Cpu, gpu: Gpu, soc: Soc, copies: Copies },
  order: ["shadow", "board", "ram", "lane", "soc", "cpu", "gpu", "copies"],
};
