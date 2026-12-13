import React from "react";
import { Subject, LayerProps } from "../art/subject";
import geometry from "./pc-board.subject.json";
import { iso, poly, boxFaces, lerp, P3 } from "./iso";

// "pc-board": an original painted isometric computer board, drawn after the refs stage's references (output/
// why-one-chip-laptops-are-fast/refs.md: motherboard, graphics card, RAM stick, processor chip, PCIe slot, system on a
// chip die, memory on package). No logos, no brand marks, no branded chip art: generic parts only.
//
// Layers (each its own part, so the exploded scene can label, focus, burst and move them):
//   board  the PCB slab (dark teal laminate, gold traces, vias, small capacitors, screw holes, the DIMM and PCIe slots)
//   ram    two upright memory sticks in their slots (black chips on a green PCB, gold contacts, a plain label)
//   cpu    the processor in its socket: green substrate, nickel lid (the "thinker")
//   lane   the narrow PCIe lane between the processor and the graphics card (the "hallway")
//   gpu    the separate graphics card raised on its slot: its own GPU package and four memory chips (the "locker")
//   soc    the one-chip version: one package with one die (processor half + graphics half) and memory packages beside
//          it; the shared pool and the page both halves read
//   copies photocopied pages carried from the RAM to the card along the lane
// State values (set:<name>:<value> beats, see remotion/scenes/README.md): ram, cpu, gpu, vram (glows 0..1), copy (pages
// moving), heat (energy lost on the lane), merge (0 = separate parts, 1 = everything packed onto one chip), shared
// (the pool lights), read (both halves read the same page), nocopy (the copies fade).

const G = geometry as any;
const BLUE = "#4C8DFF", GOLD = "#F5B942", HOT = "#F87171", AMBER = "#FFB65C";

type Tone3 = { top: [string, string]; left: [string, string]; right: [string, string]; edge?: string };
const Box: React.FC<{ id: string; b: [number, number, number, number, number, number]; tone: Tone3; op?: number; hi?: boolean }> = ({ id, b, tone, op = 1, hi = true }) => {
  const [u0, u1, v0, v1, h0, h1] = b;
  if (op <= 0.003 || u1 <= u0 || v1 <= v0) return null;
  const F = boxFaces(u0, u1, v0, v1, h0, h1);
  const [ax, ay] = iso(u0, v0, h1), [bx, by] = iso(u1, v1, h1);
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
      {hi && <path d={`M ${iso(u0, v1, h1).join(" ")} L ${ax} ${ay} L ${iso(u1, v0, h1).join(" ")}`} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.2} />}
      <line x1={ax} y1={ay} x2={bx} y2={by} stroke="none" />
    </g>
  );
};

// A soft glow that sits on the top face of a box (selection / "this part is talking now").
const Glow: React.FC<{ b: [number, number, number, number, number], color: string; amt: number; grow?: number }> = ({ b, color, amt, grow = 14 }) => {
  if (amt <= 0.01) return null;
  const [u0, u1, v0, v1, h] = b;
  return (
    <g opacity={amt}>
      <path d={poly([[u0 - grow, v0 - grow, h], [u1 + grow, v0 - grow, h], [u1 + grow, v1 + grow, h], [u0 - grow, v1 + grow, h]])} fill={color} opacity={0.35} filter="url(#art-soft14)" />
      <path d={poly([[u0 - 6, v0 - 6, h], [u1 + 6, v0 - 6, h], [u1 + 6, v1 + 6, h], [u0 - 6, v1 + 6, h]])} fill="none" stroke={color} strokeWidth={3} opacity={0.9} />
    </g>
  );
};

const PCB: Tone3 = { top: ["#1D5163", "#0F2E3D"], left: ["#0D2632", "#081821"], right: ["#0A1E29", "#06121A"], edge: "rgba(3,12,18,0.9)" };
const CHIP: Tone3 = { top: ["#2A2D33", "#15171B"], left: ["#121418", "#0B0C0F"], right: ["#0E1013", "#08090B"], edge: "rgba(0,0,0,0.8)" };
const NICKEL: Tone3 = { top: ["#E9ECF1", "#9DA4AF"], left: ["#8A919B", "#646A73"], right: ["#6C727B", "#4B5058"], edge: "rgba(30,34,40,0.8)" };
const SUB_GREEN: Tone3 = { top: ["#2F7A4E", "#1C4F33"], left: ["#173F29", "#10301F"], right: ["#12321F", "#0B2415"], edge: "rgba(4,20,10,0.8)" };
const STICK: Tone3 = { top: ["#2B6A47", "#1E4D34"], left: ["#2A6343", "#183C29"], right: ["#183F2B", "#0F2A1C"], edge: "rgba(4,18,10,0.85)" };
const SLOT: Tone3 = { top: ["#3A3F4A", "#23272F"], left: ["#1C1F26", "#121419"], right: ["#15181E", "#0D0F13"], edge: "rgba(0,0,0,0.8)" };
const CARD: Tone3 = { top: ["#23303F", "#141C27"], left: ["#121A24", "#0B1118"], right: ["#0E151D", "#080C11"], edge: "rgba(0,0,0,0.85)" };
const DIE: Tone3 = { top: ["#5A6B8C", "#1D2536"], left: ["#232B3B", "#151A25"], right: ["#1A202C", "#10141B"], edge: "rgba(0,0,0,0.7)" };

const L = (u: number, v: number, h = 0) => iso(u, v, h).join(" ");

// ------------------------------------------------------------------ board
const Board: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0;
  const traces: P3[][] = [];
  // gold traces in groups (straight runs with 45-degree doglegs, as on real boards)
  for (let k = 0; k < 7; k++) traces.push([[390, 300 + k * 10, 0], [440, 300 + k * 10, 0], [470, 330 + k * 10, 0], [470, 380 + k * 6, 0]]);
  for (let k = 0; k < 6; k++) traces.push([[150 + k * 12, 680, 0], [150 + k * 12, 760, 0], [210 + k * 12, 820, 0], [420, 820 + k * 0, 0]]);
  for (let k = 0; k < 5; k++) traces.push([[640, 820 + k * 12, 0], [880, 820 + k * 12, 0]]);
  for (let k = 0; k < 6; k++) traces.push([[60 + k * 12, 300, 0], [60 + k * 12, 380, 0], [100 + k * 12, 420, 0]]);
  for (let k = 0; k < 5; k++) traces.push([[660, 250 + k * 12, 0], [930, 250 + k * 12, 0]]);
  const vias: [number, number][] = [];
  for (let i = 0; i < 46; i++) { const a = (i * 137.5) % 360, r = 120 + ((i * 53) % 330); vias.push([500 + Math.cos((a * Math.PI) / 180) * r, 500 + Math.sin((a * Math.PI) / 180) * r]); }
  const caps: [number, number][] = [[90, 220], [110, 220], [130, 220], [420, 700], [440, 700], [460, 700], [900, 860], [920, 860], [80, 860], [100, 880], [700, 200], [720, 200], [740, 200], [420, 420], [420, 640]];
  return (
    <g>
      <Box id={`${id}-pcb`} b={[0, 1000, 0, 1000, -20, 0]} tone={PCB} />
      {/* laminate sheen and solder mask texture */}
      <path d={poly([[0, 0, 0], [1000, 0, 0], [1000, 1000, 0], [0, 1000, 0]])} fill="url(#pcb-sheen)" opacity={0.5} />
      <defs>
        <radialGradient id="pcb-sheen" cx="0.3" cy="0.25" r="0.8"><stop offset="0%" stopColor="#7FD3E0" stopOpacity={0.35} /><stop offset="100%" stopColor="#000" stopOpacity={0} /></radialGradient>
      </defs>
      <g opacity={1 - 0.75 * m}>
        {traces.map((t, k) => <polyline key={k} points={t.map(([u, v, h]) => L(u, v, h)).join(" ")} fill="none" stroke="#C9A24A" strokeOpacity={0.45} strokeWidth={1.4} />)}
        {vias.map(([u, v], k) => { const [x, y] = iso(u, v, 0); return <ellipse key={k} cx={x} cy={y} rx={2.6} ry={1.5} fill="#D9B45A" opacity={0.6} />; })}
        {caps.map(([u, v], k) => <Box key={k} id={`${id}-cap${k}`} b={[u, u + 12, v, v + 7, 0, 6]} tone={{ top: ["#C7A877", "#8C6E44"], left: ["#6D5434", "#4C3A22"], right: ["#5A452A", "#3E2F1C"] }} hi={false} />)}
        {/* DIMM slots under the RAM sticks */}
        {[132, 192].map((v, k) => <Box key={k} id={`${id}-dimm${k}`} b={[160, 600, v, v + 30, 0, 12]} tone={SLOT} />)}
        {/* PCIe x16 slot the graphics card stands in */}
        <Box id={`${id}-pcie`} b={[592, 626, 440, 700, 0, 24]} tone={SLOT} />
        {/* mounting holes */}
        {[[40, 40], [960, 40], [40, 960], [960, 960], [500, 960]].map(([u, v], k) => { const [x, y] = iso(u, v, 0); return <g key={k}><ellipse cx={x} cy={y} rx={13} ry={7.5} fill="#B9BEC6" /><ellipse cx={x} cy={y} rx={7} ry={4} fill="#0B141B" /></g>; })}
        {/* silkscreen corners */}
        <path d={poly([[110, 390, 0], [390, 390, 0], [390, 670, 0], [110, 670, 0]])} fill="none" stroke="#E7EEF2" strokeOpacity={0.35} strokeWidth={1.2} strokeDasharray="10 8" />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ RAM: two upright sticks
const Ram: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0, glow = q.ram ?? 0;
  const sink = lerp(118, 0, m), op = 1 - Math.min(1, m * 1.3);
  if (op <= 0.003) return null;
  const stick = (v: number, k: number) => {
    const u0 = 170, u1 = 590, v0 = v, v1 = v + 12, h0 = 6, h1 = 6 + sink;
    const face = (u: number, h: number) => iso(u, v1, h);
    const chips = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = u0 + 22 + i * 49, w = 38;
      if (a + w > u1 - 10) return null;
      const ch0 = h0 + sink * 0.35, ch1 = h0 + sink * 0.78;
      return <path key={i} d={`M ${face(a, ch0).join(" ")} L ${face(a + w, ch0).join(" ")} L ${face(a + w, ch1).join(" ")} L ${face(a, ch1).join(" ")} Z`} fill="#121419" stroke="#000" strokeWidth={0.8} />;
    });
    const gold = `M ${face(u0 + 10, h0 + 2).join(" ")} L ${face(u1 - 10, h0 + 2).join(" ")} L ${face(u1 - 10, h0 + sink * 0.2).join(" ")} L ${face(u0 + 10, h0 + sink * 0.2).join(" ")} Z`;
    const label = `M ${face(u0 + 150, h0 + sink * 0.84).join(" ")} L ${face(u0 + 270, h0 + sink * 0.84).join(" ")} L ${face(u0 + 270, h0 + sink * 0.97).join(" ")} L ${face(u0 + 150, h0 + sink * 0.97).join(" ")} Z`;
    return (
      <g key={k}>
        <Box id={`${id}-s${k}`} b={[u0, u1, v0, v1, h0, h1]} tone={STICK} />
        {sink > 20 && <>
          {chips}
          <path d={gold} fill="url(#ram-gold)" opacity={0.95} />
          {[...Array(36)].map((_, i) => { const a = face(u0 + 14 + i * 11.2, h0 + 2), b2 = face(u0 + 14 + i * 11.2, h0 + sink * 0.2); return <line key={i} x1={a[0]} y1={a[1]} x2={b2[0]} y2={b2[1]} stroke="#8A6A22" strokeWidth={0.7} />; })}
          <path d={label} fill="#E9E4D6" opacity={0.92} />
        </>}
      </g>
    );
  };
  return (
    <g opacity={op}>
      <defs><linearGradient id="ram-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#F7D77B" /><stop offset="100%" stopColor="#B88A2C" /></linearGradient></defs>
      <Glow b={[170, 590, 140, 212, 6]} color={GOLD} amt={glow} grow={20} />
      {stick(140, 0)}
      {stick(200, 1)}
      {glow > 0.01 && <path d={poly([[170, 212, 6 + sink], [590, 212, 6 + sink], [590, 140, 6 + sink], [170, 140, 6 + sink]])} fill="none" stroke={GOLD} strokeWidth={3} opacity={glow} />}
    </g>
  );
};

// ------------------------------------------------------------------ processor
const Cpu: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0, glow = q.cpu ?? 0;
  const S = G.points; void S;
  // the lid moves onto the processor half of the one die and shrinks into it
  const b: [number, number, number, number, number, number] = [lerp(180, 404, m), lerp(320, 496, m), lerp(460, 404, m), lerp(600, 516, m), lerp(16, 14, m), lerp(36, 24, m)];
  const outer = 1 - Math.min(1, m * 1.6);
  return (
    <g>
      <Box id={`${id}-sock`} b={[120, 380, 400, 660, 0, 8]} tone={SLOT} op={outer} />
      <Box id={`${id}-sub`} b={[150, 350, 430, 630, 8, 16]} tone={SUB_GREEN} op={outer} />
      {outer > 0.02 && [...Array(10)].map((_, i) => <Box key={i} id={`${id}-smd${i}`} b={[160 + i * 19, 168 + i * 19, 610, 618, 16, 19]} tone={{ top: ["#C9A875", "#8F6F45"], left: ["#6B5232", "#4C3A22"], right: ["#594429", "#3F301D"] }} op={outer} hi={false} />)}
      <Box id={`${id}-lid`} b={b} tone={m > 0.5 ? DIE : NICKEL} />
      {/* the processor half of the die: core tiles appear as the lid becomes silicon */}
      {m > 0.4 && [0, 1].map((i) => [0, 1, 2].map((j) => <Box key={`${i}${j}`} id={`${id}-core${i}${j}`} b={[b[0] + 10 + i * 44, b[0] + 46 + i * 44, b[2] + 10 + j * 36, b[2] + 40 + j * 36, b[5], b[5] + 2]} tone={{ top: ["#6FA0FF", "#2D5DC0"], left: ["#1F3E7E", "#16305F"], right: ["#183466", "#10264D"] }} op={(m - 0.4) / 0.6} hi={false} />))}
      <Glow b={[b[0], b[1], b[2], b[3], b[5]]} color={BLUE} amt={glow} />
    </g>
  );
};

// ------------------------------------------------------------------ the narrow lane (PCIe)
const Lane: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0, heat = q.heat ?? 0, t = (q._t as number) ?? 0;
  const op = 1 - Math.min(1, m * 1.5);
  if (op <= 0.003) return null;
  return (
    <g opacity={op}>
      <path d={poly([[380, 518, 0], [600, 518, 0], [600, 562, 0], [380, 562, 0]])} fill="#071219" stroke="#C9A24A" strokeOpacity={0.6} strokeWidth={1.2} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <line key={k} x1={iso(384, 522 + k * 5.4)[0]} y1={iso(384, 522 + k * 5.4)[1]} x2={iso(596, 522 + k * 5.4)[0]} y2={iso(596, 522 + k * 5.4)[1]} stroke="#E8BF5A" strokeWidth={1.3} opacity={0.85} />)}
      {/* energy lost on the way: the lane runs hot */}
      {heat > 0.01 && <g opacity={heat}>
        <path d={poly([[380, 510, 0], [600, 510, 0], [600, 570, 0], [380, 570, 0]])} fill={HOT} opacity={0.45} filter="url(#art-soft8)" />
        {[0, 1, 2, 3, 4].map((k) => {
          const ph = ((t / 40 + k / 5) % 1), [x, y] = iso(400 + k * 45, 540, 10 + ph * 90);
          return <path key={k} d={`M ${x} ${y + 8} q -7 -10 0 -18 q 7 -10 0 -18`} fill="none" stroke={AMBER} strokeWidth={3} strokeLinecap="round" opacity={(1 - ph) * 0.9} />;
        })}
      </g>}
    </g>
  );
};

// ------------------------------------------------------------------ graphics card (raised on the slot) + its own memory
const VRAM: [number, number][] = [[660, 420], [880, 420], [660, 700], [880, 700]];
const Gpu: React.FC<LayerProps> = ({ id, q = {} }) => {
  const m = q.merge ?? 0, glow = q.gpu ?? 0, locker = q.vram ?? 0;
  const outer = 1 - Math.min(1, m * 1.6);
  // the graphics package travels to the graphics half of the one die
  const pk: [number, number, number, number, number, number] = [lerp(735, 504, m), lerp(835, 596, m), lerp(530, 404, m), lerp(630, 516, m), lerp(38, 14, m), lerp(44, 24, m)];
  return (
    <g>
      {outer > 0.01 && <>
        {/* shadow of the raised card on the board */}
        <path d={poly([[630, 390, 0], [960, 390, 0], [960, 790, 0], [630, 790, 0]])} fill="#000" opacity={0.35 * outer} filter="url(#art-soft8)" />
        <Box id={`${id}-pcb`} b={[620, 950, 380, 780, 30, 38]} tone={CARD} op={outer} />
        {/* the card's gold edge fingers sit in the slot */}
        <path d={poly([[620, 450, 31], [620, 690, 31], [620, 690, 24], [620, 450, 24]])} fill="#D7AE4C" opacity={outer} />
        {[...Array(6)].map((_, k) => <polyline key={k} points={[[660, 470 + k * 14, 38], [720, 470 + k * 14, 38], [745, 545 + k * 6, 38]].map(([u, v, h]) => L(u, v, h)).join(" ")} fill="none" stroke="#C9A24A" strokeOpacity={0.4 * outer} strokeWidth={1.2} />)}
        {VRAM.map(([u, v], k) => <Box key={k} id={`${id}-vr${k}`} b={[u, u + 60, v, v + 60, 38, 46]} tone={CHIP} op={outer} />)}
        {/* the locker: a gold outline round the card's own memory */}
        {locker > 0.01 && VRAM.map(([u, v], k) => <Glow key={k} b={[u, u + 60, v, v + 60, 46]} color={GOLD} amt={locker * outer} grow={8} />)}
        {[...Array(4)].map((_, k) => <Box key={k} id={`${id}-vrm${k}`} b={[900, 920, 520 + k * 30, 540 + k * 30, 38, 52]} tone={{ top: ["#6A6F78", "#3A3E45"], left: ["#2C2F35", "#1E2025"], right: ["#25282D", "#17191D"] }} op={outer} hi={false} />)}
      </>}
      <Box id={`${id}-pkg`} b={pk} tone={m > 0.5 ? DIE : SUB_GREEN} />
      <Box id={`${id}-die`} b={[pk[0] + 22 * (1 - m), pk[1] - 22 * (1 - m), pk[2] + 22 * (1 - m), pk[3] - 22 * (1 - m), pk[5], pk[5] + 6 * (1 - m) + 2]} tone={DIE} op={1} />
      {m > 0.4 && [0, 1, 2].map((i) => [0, 1, 2].map((j) => <Box key={`${i}${j}`} id={`${id}-gc${i}${j}`} b={[pk[0] + 8 + i * 28, pk[0] + 32 + i * 28, pk[2] + 10 + j * 34, pk[2] + 38 + j * 34, pk[5] + 2, pk[5] + 4]} tone={{ top: ["#FFC970", "#C98A2A"], left: ["#7A5417", "#5C3F10"], right: ["#664612", "#4A320C"] }} op={(m - 0.4) / 0.6} hi={false} />))}
      <Glow b={[pk[0], pk[1], pk[2], pk[3], pk[5] + 2]} color={AMBER} amt={glow} />
    </g>
  );
};

// ------------------------------------------------------------------ the one-chip version: package, memory, pool, page
const Soc: React.FC<LayerProps> = ({ id, q = {}, t = 0 }) => {
  const m = q.merge ?? 0, shared = q.shared ?? 0, read = q.read ?? 0;
  if (m <= 0.01) return null;
  const a = Math.min(1, m * 1.4);
  const pg = iso(500, 470, 150 + Math.sin(t / 22) * 6);
  const cpuTop = iso(450, 460, 26), gpuTop = iso(550, 460, 26);
  return (
    <g>
      <path d={poly([[350, 370, 0], [650, 370, 0], [650, 660, 0], [350, 660, 0]])} fill="#000" opacity={0.4 * a} filter="url(#art-soft8)" />
      <Box id={`${id}-pkg`} b={[360, 640, 380, 650, 0, 12]} tone={SUB_GREEN} op={a} />
      <Box id={`${id}-frame`} b={[392, 608, 396, 528, 12, 14]} tone={SLOT} op={a} />
      {/* memory packages in the same package, millimetres from the die */}
      {[[404, 492], [508, 596]].map(([u0, u1], k) => <Box key={k} id={`${id}-mem${k}`} b={[u0, u1, 548, 626, 12, 22]} tone={CHIP} op={Math.max(0, (m - 0.3) / 0.7)} />)}
      {[...Array(12)].map((_, k) => <Box key={k} id={`${id}-pc${k}`} b={[372 + k * 22, 384 + k * 22, 632, 640, 12, 15]} tone={{ top: ["#C9A875", "#8F6F45"], left: ["#6B5232", "#4C3A22"], right: ["#594429", "#3F301D"] }} op={a} hi={false} />)}
      {/* the shared pool: one memory both halves use */}
      {shared > 0.01 && <g opacity={shared}>
        <path d={poly([[396, 540, 22], [604, 540, 22], [604, 634, 22], [396, 634, 22]])} fill={GOLD} opacity={0.4} filter="url(#art-soft14)" />
        <path d={poly([[398, 542, 23], [602, 542, 23], [602, 632, 23], [398, 632, 23]])} fill="none" stroke={GOLD} strokeWidth={3.2} />
        <path d={`M ${L(450, 528, 24)} L ${L(450, 548, 24)}`} stroke={BLUE} strokeWidth={4} strokeLinecap="round" />
        <path d={`M ${L(550, 528, 24)} L ${L(550, 548, 24)}`} stroke={AMBER} strokeWidth={4} strokeLinecap="round" />
      </g>}
      {/* both halves read the same page: one sheet, two beams, no copy */}
      {read > 0.01 && <g opacity={read}>
        <line x1={cpuTop[0]} y1={cpuTop[1]} x2={pg[0] - 20} y2={pg[1] + 34} stroke={BLUE} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 12" strokeDashoffset={-t * 1.5} />
        <line x1={gpuTop[0]} y1={gpuTop[1]} x2={pg[0] + 20} y2={pg[1] + 34} stroke={AMBER} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 12" strokeDashoffset={-t * 1.5} />
        <g transform={`translate(${pg[0]} ${pg[1]}) scale(${0.85 + 0.15 * read})`}>
          <rect x={-46} y={-58} width={92} height={116} rx={6} fill="#000" opacity={0.35} filter="url(#art-soft4)" transform="translate(6 8)" />
          <rect x={-46} y={-58} width={92} height={116} rx={6} fill="#F4F1EA" />
          <path d="M 26 -58 L 46 -38 L 26 -38 Z" fill="#CFC9BA" />
          {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={-32} y={-34 + k * 14} width={k === 5 ? 36 : 62} height={5} rx={2.5} fill="#8E96A8" />)}
        </g>
      </g>}
    </g>
  );
};

// ------------------------------------------------------------------ photocopies travelling RAM -> processor -> lane -> card
const PATH: P3[] = [[380, 214, 132], [330, 330, 70], [300, 470, 60], [360, 540, 30], [600, 540, 30], [690, 450, 56]];
const along = (p: number): [number, number] => {
  const seg = PATH.length - 1, x = Math.min(seg - 1e-6, Math.max(0, p * seg)), i = Math.floor(x), k = x - i;
  const a = PATH[i], b = PATH[i + 1];
  return iso(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
};
const Copies: React.FC<LayerProps> = ({ q = {}, t = 0 }) => {
  const c = (q.copy ?? 0) * (1 - Math.min(1, (q.merge ?? 0) * 2)) * (1 - (q.nocopy ?? 0));
  if (c <= 0.01) return null;
  const N = 5;
  return (
    <g opacity={c}>
      {[...Array(N)].map((_, k) => {
        const ph = ((t / 70) + k / N) % 1;
        const [x, y] = along(ph);
        const fade = Math.min(1, ph * 8, (1 - ph) * 8);
        return (
          <g key={k} transform={`translate(${x} ${y}) rotate(-8)`} opacity={fade}>
            <rect x={-22} y={-28} width={44} height={56} rx={3} fill="#000" opacity={0.35} transform="translate(4 6)" />
            <rect x={-22} y={-28} width={44} height={56} rx={3} fill="#F4F1EA" stroke="#B9B2A2" strokeWidth={1} />
            <rect x={-18} y={-24} width={44} height={56} rx={3} fill="#E3DED2" opacity={0.6} transform="translate(-6 -4)" />
            {[0, 1, 2, 3].map((j) => <rect key={j} x={-15} y={-16 + j * 10} width={j === 3 ? 18 : 30} height={3.5} rx={1.7} fill="#8E96A8" />)}
          </g>
        );
      })}
    </g>
  );
};

const Shadow: React.FC<LayerProps> = () => {
  const [x0, y0] = iso(0, 1000, -20), [x1] = iso(1000, 0, -20), [, yb] = iso(1000, 1000, -20);
  return <ellipse cx={(x0 + x1) / 2} cy={(y0 + yb) / 2 + 40} rx={(x1 - x0) * 0.5} ry={(yb - y0) * 0.55} fill="#000" opacity={0.55} filter="url(#art-shadow)" />;
};

// pass the frame to layers that animate continuously
const withT = (C: React.FC<LayerProps>): React.FC<LayerProps> => (p) => <C {...p} q={{ ...(p.q || {}), _t: p.t ?? 0 }} />;

export const PcBoard: Subject = {
  geometry: G,
  layers: { shadow: Shadow, board: Board, ram: Ram, lane: withT(Lane), cpu: Cpu, gpu: Gpu, soc: Soc, copies: Copies },
  order: ["shadow", "board", "ram", "lane", "soc", "cpu", "gpu", "copies"],
};
