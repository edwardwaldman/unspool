import React from "react";
import { clamp } from "../anim";
import { C, Paper, sweepStops, AppleLogo, quadPath } from "./common";
import { LaptopBody, BOX, SCREEN } from "./laptops";
import { Locker } from "./school";

// The hardware levels of the studio scene, all drawn in code as realistic animated art (owner 2026-12-13: "extremely
// realistic animated not photos"); the photos in refs.md are references only:
//   pc     the inside of a 16-inch gaming LAPTOP, bottom cover off (refs.md "Gaming laptop interior"): two fans with
//          spinning blades and copper fin stacks, a heat-pipe cooler that lifts off, the processor and the graphics
//          chip as bare dies on their substrates, the graphics chip's four GDDR packages, the PCIe lanes between them
//          as a bundle of copper traces, two SO-DIMM RAM sticks, an M.2 SSD, the battery
//   pkg    an Apple M-series package (refs.md "Apple M-series package"): substrate, the SoC under its polished lid,
//          two LPDDR memory packages with laser-etched markings, solder balls; the die inside drawn after die shots
//   macro  a DDR5 SO-DIMM close up (refs.md "RAM stick"): solder-mask PCB, DRAM packages with etched markings,
//          passives, PMIC, gold contact fingers, depth of field
// Colour code for the whole video: processor = gold, graphics = violet, memory = teal, loss = red.

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ pc: the gaming laptop's mainboard
export const PC_PARTS = {
  cpu: { x: 352, y: 672, w: 130, h: 128 }, gpu: { x: 552, y: 592, w: 228, h: 232 }, ram: { x: 748, y: 842, w: 254, h: 116 },
  lane: [[417, 800], [417, 838], [640, 838], [640, 820]] as [number, number][],
};
export const PC_POINTS = { cpu: [417, 736], gpu: [640, 735], ram: [875, 900], slot: [528, 838], laneMid: [528, 838] };

export const Fan: React.FC<{ cx: number; cy: number; r: number; t: number; dir: number }> = ({ cx, cy, r, t, dir }) => (
  <g>
    <circle cx={cx} cy={cy} r={r + 10} fill="#0B0C0E" stroke="#2A2D33" strokeWidth={2} />
    <circle cx={cx} cy={cy} r={r} fill="#050506" />
    <circle cx={cx} cy={cy} r={r * 0.92} fill="#3A3F48" opacity={0.18} />
    <g transform={`rotate(${(t * 14 * dir) % 360} ${cx} ${cy})`}>
      {[...Array(31)].map((_, k) => (
        <path key={k} transform={`rotate(${(k * 360) / 31} ${cx} ${cy})`} fill="#2B2F36" stroke="#4A505A" strokeWidth={0.6}
          d={`M ${cx + r * 0.36} ${cy - 3} Q ${cx + r * 0.7} ${cy - r * 0.16 * dir} ${cx + r * 0.95} ${cy - r * 0.08 * dir} L ${cx + r * 0.95} ${cy + 5} Q ${cx + r * 0.66} ${cy - r * 0.04 * dir} ${cx + r * 0.36} ${cy + 4} Z`} />
      ))}
    </g>
    <circle cx={cx} cy={cy} r={r * 0.95} fill="none" stroke="#9AA3B0" strokeWidth={r * 0.55} opacity={0.05} />
    <circle cx={cx} cy={cy} r={r * 0.36} fill="#17191D" stroke="#3B4048" strokeWidth={2} />
    <circle cx={cx} cy={cy} r={r * 0.26} fill="#22262C" />
    <circle cx={cx - r * 0.08} cy={cy - r * 0.08} r={r * 0.1} fill="#fff" opacity={0.06} />
  </g>
);

// a bare die on its substrate (processor / graphics chip): green-black substrate, gold-ringed pads, passives, mirror die
export const ChipOnBoard: React.FC<{ x: number; y: number; w: number; h: number; dw: number; dh: number; t: number; id: string; seed: number }> = ({ x, y, w, h, dw, dh, t, id, seed }) => {
  const [s0, s1, s2] = sweepStops(t + seed * 40, 120, 0.12);
  const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
  return (
    <g>
      <rect x={x + 4} y={y + 6} width={w} height={h} rx={4} fill="#000" opacity={0.6} filter="url(#st-blur4)" />
      <rect x={x} y={y} width={w} height={h} rx={4} fill="#1B3B2C" stroke="#0A1A12" strokeWidth={1.5} />
      <rect x={x} y={y} width={w} height={h} rx={4} fill="url(#st-logic)" opacity={0.12} />
      {[...Array(Math.round(w / 9))].map((_, k) => <g key={k}><rect x={x + 5 + k * 9} y={y + 3} width={4} height={3} fill="#C9A24A" opacity={0.8} /><rect x={x + 5 + k * 9} y={y + h - 6} width={4} height={3} fill="#C9A24A" opacity={0.8} /></g>)}
      {[...Array(14)].map((_, k) => { const a = rnd(seed * 50 + k), b = rnd(seed * 70 + k); const side = k % 4;
        const px = side < 2 ? dx - 14 - b * 10 + (side ? dw + 20 + b * 10 : 0) : dx + a * dw; const py = side < 2 ? dy + a * dh : dy - 14 - b * 8 + (side === 3 ? dh + 20 + b * 8 : 0);
        return <rect key={k} x={px} y={py} width={6} height={3.5} fill={k % 3 ? "#8C7A5A" : "#B8BCC4"} stroke="#2A2418" strokeWidth={0.4} />; })}
      <defs><linearGradient id={`${id}-die`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#5C6A86" /><stop offset="45%" stopColor="#1C2232" /><stop offset="100%" stopColor="#3E3858" /></linearGradient>
        <linearGradient id={`${id}-sw`} x1="0" y1="0" x2="1" y2="0.6"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.45} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient></defs>
      <rect x={dx} y={dy} width={dw} height={dh} rx={1.5} fill={`url(#${id}-die)`} stroke="#8E9AB6" strokeWidth={1} />
      <rect x={dx} y={dy} width={dw} height={dh} fill="url(#st-logic)" opacity={0.25} />
      <rect x={dx} y={dy} width={dw} height={dh} fill={`url(#${id}-sw)`} />
    </g>
  );
};

export const Package: React.FC<{ x: number; y: number; w: number; h: number; lines: string[]; rot?: number }> = ({ x, y, w, h, lines, rot = 0 }) => (
  <g transform={rot ? `rotate(${rot} ${x + w / 2} ${y + h / 2})` : undefined}>
    <rect x={x + 3} y={y + 5} width={w} height={h} rx={2} fill="#000" opacity={0.6} filter="url(#st-blur4)" />
    <rect x={x} y={y} width={w} height={h} rx={2} fill="#141518" stroke="#26282D" strokeWidth={1} />
    <rect x={x} y={y} width={w} height={h * 0.35} rx={2} fill="#fff" opacity={0.05} />
    <circle cx={x + 5} cy={y + 5} r={1.8} fill="#4A4E56" />
    {lines.map((l, i) => <text key={i} x={x + w / 2} y={y + h * 0.36 + i * h * 0.24} fontSize={h * 0.17} fill="#8D929B" textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace" letterSpacing={0.5}>{l}</text>)}
  </g>
);

// a SO-DIMM laptop RAM stick, landscape, contacts along the bottom edge
export const SoDimm: React.FC<{ x: number; y: number; w: number; h: number; id: string }> = ({ x, y, w, h, id }) => (
  <g>
    <rect x={x + 4} y={y + 6} width={w} height={h} rx={3} fill="#000" opacity={0.6} filter="url(#st-blur4)" />
    <rect x={x} y={y} width={w} height={h} rx={3} fill="#0F5638" stroke="#083322" strokeWidth={1} />
    <rect x={x} y={y} width={w} height={h} rx={3} fill="url(#st-logic)" opacity={0.08} />
    {[0, 1, 2, 3].map((k) => <Package key={k} x={x + w * (0.06 + k * 0.235)} y={y + h * 0.12} w={w * 0.19} h={h * 0.48} lines={["D5 16Gb", "2425"]} />)}
    {[...Array(Math.round(w / 4.2))].map((_, k) => <rect key={k} x={x + 3 + k * 4.2} y={y + h * 0.82} width={2.6} height={h * 0.16} fill="url(#st-gold)" />)}
    <rect x={x + w * 0.44} y={y + h * 0.8} width={w * 0.03} height={h * 0.2} fill="#0F5638" />
  </g>
);

export const BoardArt: React.FC<{ t: number; lift: number }> = ({ t, lift }) => {
  // copper traces (seeded, Manhattan with 45-degree bends) under everything
  const traces: React.ReactNode[] = [];
  for (let i = 0; i < 70; i++) {
    const x0 = 90 + rnd(i) * 860, y0 = 600 + rnd(i + 100) * 340, l = 30 + rnd(i + 200) * 120, d = rnd(i + 300) > 0.5 ? 1 : -1;
    traces.push(<path key={i} d={`M ${x0} ${y0} h ${l} l ${14 * d} ${14} h ${l * 0.6}`} fill="none" stroke="#B87333" strokeWidth={1.1} opacity={0.32} />);
  }
  const vias = [...Array(90)].map((_, i) => <circle key={i} cx={90 + rnd(i + 400) * 900} cy={600 + rnd(i + 500) * 350} r={1.6} fill="#C9A24A" opacity={0.5} />);
  const smd = [...Array(120)].map((_, i) => <rect key={i} x={90 + rnd(i + 600) * 900} y={600 + rnd(i + 700) * 350} width={rnd(i) > 0.5 ? 6 : 3.5} height={rnd(i) > 0.5 ? 3.5 : 6} fill={i % 3 ? "#7F6E52" : "#A7ACB4"} />);
  const lifted = clamp(lift);
  return (
    <g>
      <defs>
        <linearGradient id="bd-tray" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#30343B" /><stop offset="100%" stopColor="#1E2126" /></linearGradient>
        <linearGradient id="bd-mask" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#0F2E23" /><stop offset="100%" stopColor="#08190F" /></linearGradient>
        <linearGradient id="bd-cu" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F2B48A" /><stop offset="40%" stopColor="#C46F3E" /><stop offset="100%" stopColor="#7A3A19" /></linearGradient>
        <linearGradient id="bd-fin" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#9C5A30" /><stop offset="50%" stopColor="#E0A178" /><stop offset="100%" stopColor="#9C5A30" /></linearGradient>
        <linearGradient id="st-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FFE7A3" /><stop offset="50%" stopColor="#D4A23C" /><stop offset="100%" stopColor="#8A6418" /></linearGradient>
      </defs>
      {/* bottom-case tray (magnesium), screw posts */}
      <rect x={42} y={552} width={996} height={696} rx={40} fill="#000" opacity={0.8} filter="url(#st-blur24)" />
      <rect x={50} y={560} width={980} height={680} rx={36} fill="url(#bd-tray)" stroke="#555B64" strokeWidth={2.5} />
      <rect x={58} y={568} width={964} height={664} rx={30} fill="none" stroke="#0D0E10" strokeWidth={3} />
      {[[78, 590], [1002, 590], [78, 1212], [1002, 1212], [540, 1212], [300, 1212], [780, 1212]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={9} fill="#B9BEC6" /><path d={`M ${x - 5} ${y} h 10 M ${x} ${y - 5} v 10`} stroke="#4A4F57" strokeWidth={2} /></g>)}
      {/* mainboard */}
      <rect x={80} y={588} width={920} height={372} rx={14} fill="url(#bd-mask)" stroke="#04100A" strokeWidth={2} />
      <clipPath id="bd-clip"><rect x={84} y={592} width={912} height={364} rx={12} /></clipPath>
      <g clipPath="url(#bd-clip)">{traces}{vias}{smd}</g>
      {[["U1", 350, 664], ["U4", 548, 586], ["PCH", 480, 900], ["C1023", 310, 820], ["J12", 960, 830], ["Q7", 120, 830]].map(([s, x, y]: any) => <text key={s} x={x} y={y} fontSize={10} fill="#E8EEF0" opacity={0.6} fontFamily="'DejaVu Sans Mono', monospace">{s}</text>)}
      {/* fin stacks at the rear vents, then the fans */}
      {[[104, 300], [780, 976]].map(([x0, x1], i) => <g key={i}><rect x={x0} y={590} width={x1 - x0} height={22} fill="url(#bd-fin)" />{[...Array(Math.round((x1 - x0) / 5))].map((_, k) => <rect key={k} x={x0 + k * 5} y={590} width={1.2} height={22} fill="#5A2E14" opacity={0.7} />)}</g>)}
      <Fan cx={202} cy={722} r={98} t={t} dir={1} />
      <Fan cx={878} cy={722} r={98} t={t} dir={-1} />
      {/* the processor and the graphics chip, the GDDR around the graphics chip, the PCIe lanes between them */}
      <ChipOnBoard x={362} y={682} w={110} h={108} dw={64} dh={44} t={t} id="bd-cpu" seed={1} />
      <ChipOnBoard x={565} y={660} w={150} h={150} dw={88} dh={76} t={t} id="bd-gpu" seed={2} />
      <Package x={572} y={600} w={56} h={42} lines={["GDDR7", "16Gb"]} />
      <Package x={652} y={600} w={56} h={42} lines={["GDDR7", "16Gb"]} />
      <Package x={726} y={662} w={50} h={46} lines={["GDDR7", "16Gb"]} />
      <Package x={726} y={760} w={50} h={46} lines={["GDDR7", "16Gb"]} />
      {[...Array(8)].map((_, k) => <polyline key={k} points={`${405 + k * 3},797 ${405 + k * 3},${832 + k * 1.6} ${628 + k * 3},${832 + k * 1.6} ${628 + k * 3},812`} fill="none" stroke="#D08A4E" strokeWidth={1.3} opacity={0.75} />)}
      {/* two SO-DIMM sticks stacked in their slots, latches either side */}
      <rect x={752} y={846} width={246} height={108} rx={3} fill="#111" />
      <SoDimm x={762} y={851} w={226} h={98} id="bd-ram1" />
      {[748, 992].map((x) => <rect key={x} x={x} y={856} width={8} height={88} rx={2} fill="#C6CBD3" />)}
      {/* M.2 SSD */}
      <rect x={104} y={858} width={220} height={58} rx={3} fill="#121316" stroke="#2A2D33" />
      <Package x={124} y={866} w={56} h={42} lines={["NVMe", "CTRL"]} />
      <Package x={192} y={866} w={56} h={42} lines={["TLC", "512G"]} />
      <Package x={258} y={866} w={56} h={42} lines={["TLC", "512G"]} />
      {/* battery and speakers */}
      <rect x={150} y={978} width={780} height={236} rx={14} fill="#121315" stroke="#2C2F35" strokeWidth={2} />
      {[1, 2].map((k) => <line key={k} x1={150 + k * 260} y1={984} x2={150 + k * 260} y2={1208} stroke="#1E2024" strokeWidth={3} />)}
      <rect x={150} y={978} width={780} height={60} rx={14} fill="#fff" opacity={0.03} />
      <text x={540} y={1102} fontSize={17} fill="#7D828B" textAnchor="middle" fontFamily="Inter, sans-serif" letterSpacing={2}>Li-ion Polymer Battery Pack · 15.36 V · 80 Wh</text>
      <text x={540} y={1128} fontSize={12} fill="#5E636B" textAnchor="middle" fontFamily="Inter, sans-serif">Do not puncture · Do not dispose of in fire</text>
      <rect x={520} y={950} width={40} height={30} fill="#1A1B1F" />
      {[64, 948].map((x) => <rect key={x} x={x} y={1070} width={68} height={140} rx={12} fill="#0B0C0E" stroke="#2B2E34" />)}
      {/* the heat-pipe cooler: copper cold plates over both chips, three pipes to the fin stacks; it lifts off */}
      <g opacity={1 - lifted} transform={`translate(0 ${-90 * lifted}) translate(540 760) scale(${1 + 0.05 * lifted}) translate(-540 -760)`}>
        <g filter="url(#st-blur4)" opacity={0.7}><rect x={360} y={690} width={360} height={120} rx={10} fill="#000" transform="translate(8 14)" /></g>
        {[[260, 700, 0], [262, 735, 1], [264, 770, 2]].map(([x0, y, k]) => <path key={k} d={`M 150 ${612} C 150 ${y} ${x0} ${y} 400 ${y} L 690 ${y} C 820 ${y} 870 ${y} 870 612`} fill="none" stroke="url(#bd-cu)" strokeWidth={15} strokeLinecap="round" />)}
        <rect x={372} y={694} width={90} height={84} rx={6} fill="url(#bd-cu)" stroke="#5A2A10" />
        <rect x={585} y={680} width={110} height={110} rx={6} fill="url(#bd-cu)" stroke="#5A2A10" />
        {[[380, 700], [680, 690], [380, 770], [680, 780]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill="#C6CBD3" />)}
      </g>
    </g>
  );
};

const Outline: React.FC<{ r: { x: number; y: number; w: number; h: number }; col: string; a: number; t: number }> = ({ r, col, a, t }) => a <= 0.01 ? null : (
  <g opacity={a}>
    <rect x={r.x - 6} y={r.y - 6} width={r.w + 12} height={r.h + 12} rx={14} fill="none" stroke={col} strokeWidth={14} opacity={0.35} filter="url(#st-blur12)" />
    <rect x={r.x - 6} y={r.y - 6} width={r.w + 12} height={r.h + 12} rx={14} fill="none" stroke={col} strokeWidth={4} strokeDasharray="22 9" strokeDashoffset={-t * 1.5} />
  </g>
);

const along = (pts: [number, number][], u: number): [number, number] => {
  const seg = pts.length - 1, x = clamp(u) * seg, i = Math.min(seg - 1, Math.floor(x)), k = x - i;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
};

export const PcWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const dim = Math.max(q.cpu ?? 0, q.gpu ?? 0, q.ram ?? 0, q.vram ?? 0) * 0.55;
  const parts = PC_PARTS;
  const hole = (r: any, a: number) => a > 0.01 ? <rect x={r.x - 18} y={r.y - 18} width={r.w + 36} height={r.h + 36} rx={24} fill="#000" opacity={a} /> : null;
  const lane = q.lane ?? 0, copy = q.copy ?? 0, heat = q.heat ?? 0;
  const path = [PC_POINTS.ram, PC_POINTS.cpu, ...parts.lane, PC_POINTS.gpu] as [number, number][];
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <BoardArt t={t} lift={q.lift ?? 1} />
        <defs>
          <mask id="st-dim"><rect x={0} y={0} width={1080} height={1920} fill="#fff" />
            <g filter="url(#st-blur12)">{hole(parts.cpu, q.cpu ?? 0)}{hole(parts.ram, q.ram ?? 0)}{hole(parts.gpu, Math.max(q.gpu ?? 0, q.vram ?? 0))}</g></mask>
        </defs>
        <rect x={0} y={0} width={1080} height={1920} fill="#000" opacity={dim} mask="url(#st-dim)" />
        <Outline r={parts.cpu} col={C.gold} a={q.cpu ?? 0} t={t} />
        <Outline r={parts.ram} col={C.teal} a={q.ram ?? 0} t={t} />
        <Outline r={parts.gpu} col={C.violet} a={q.gpu ?? 0} t={t} />
        {lane > 0.01 && <g opacity={lane}>
          <polyline points={parts.lane.map((p) => p.join(",")).join(" ")} fill="none" stroke={heat > 0.1 ? C.red : C.gold} strokeWidth={26} opacity={0.3} filter="url(#st-blur12)" strokeLinejoin="round" />
          <polyline points={parts.lane.map((p) => p.join(",")).join(" ")} fill="none" stroke={heat > 0.1 ? C.red : C.gold} strokeWidth={5} strokeLinejoin="round" strokeDasharray="12 8" strokeDashoffset={-t * 2} />
        </g>}
        {copy > 0.01 && [...Array(5)].map((_, k) => {
          const u = ((t / 70) + k / 5) % 1;
          const [x, y] = along(path, u);
          return <Paper key={k} x={x} y={y} s={0.7} heat={heat} op={copy * Math.min(1, u * 8, (1 - u) * 8)} />;
        })}
      </svg>
      {(q.vram ?? 0) > 0.01 && <Locker x={800} y={560} s={0.5} open={q.vram ?? 0} t={t} />}
    </>
  );
};

// ------------------------------------------------------------------ pkg: one chip, its memory, its die
export const PKG = { cx: 540, cy: 840, len: 920 };
const IMG = { w: 1314, h: 2878 };
// screen point of a place on the package: u along the length (photo top = left), w across (photo left = bottom)
export const pkgPt = (u: number, w: number): [number, number] => {
  const k = PKG.len / IMG.h, th = IMG.w * k;
  return [PKG.cx - PKG.len / 2 + PKG.len * u, PKG.cy + th / 2 - th * w];
};

// cols (optional): block colours { cpu, gpu, mem } (the one-chip reel's round-11 part colours); default gold / violet / teal
export const Die: React.FC<{ x: number; y: number; w: number; h: number; reveal: number; t: number; hi: string; cols?: { cpu: string; gpu: string; mem: string } }> = ({ x, y, w, h, reveal, t, hi, cols }) => {
  const K = cols || { cpu: C.gold, gpu: C.violet, mem: C.teal };
  if (reveal <= 0.01) return null;
  // die-shot style blocks (refs.md "SoC die"): CPU cluster (gold), GPU cores (violet), caches (teal), memory interfaces
  // along the long edges, fine logic texture everywhere
  const cpu = { x: 0.05, y: 0.06, w: 0.42, h: 0.4 }, gpu = { x: 0.05, y: 0.52, w: 0.9, h: 0.42 }, slc = { x: 0.52, y: 0.06, w: 0.43, h: 0.4 };
  const blk = (b: any) => ({ x: x + b.x * w, y: y + b.y * h, w: b.w * w, h: b.h * h });
  const C1 = blk(cpu), G1 = blk(gpu), S1 = blk(slc);
  const pulse = 0.75 + 0.25 * Math.sin(t / 8);
  return (
    <g>
      <clipPath id="st-die-clip"><rect x={x} y={y} width={w * reveal} height={h} /></clipPath>
      <g clipPath="url(#st-die-clip)">
        <rect x={x} y={y} width={w} height={h} rx={4} fill="url(#st-silicon)" stroke="#9AA7C7" strokeWidth={1.5} />
        <rect x={x} y={y} width={w} height={h} fill="url(#st-logic)" opacity={0.55} />
        {/* CPU cluster: 2 x 4 performance cores with their L2 */}
        {[...Array(8)].map((_, i) => { const cx = C1.x + 6 + (i % 4) * (C1.w - 12) / 4, cy = C1.y + 6 + Math.floor(i / 4) * (C1.h * 0.62) / 2; return (
          <g key={i}><rect x={cx} y={cy} width={(C1.w - 12) / 4 - 5} height={C1.h * 0.62 / 2 - 5} rx={2} fill={K.cpu} opacity={(hi === "cpu" ? 0.95 * pulse : cols ? 0.28 : 0.6)} />
            <rect x={cx + 3} y={cy + 3} width={(C1.w - 12) / 8} height={6} fill="#fff" opacity={0.35} /></g>); })}
        <rect x={C1.x + 6} y={C1.y + C1.h * 0.66} width={C1.w - 12} height={C1.h * 0.3} rx={2} fill="#C98E1E" opacity={0.55} />
        {/* GPU: a 4 x 4 grid of cores */}
        {[...Array(16)].map((_, i) => <rect key={i} x={G1.x + 6 + (i % 8) * (G1.w - 12) / 8} y={G1.y + 6 + Math.floor(i / 8) * (G1.h - 12) / 2} width={(G1.w - 12) / 8 - 5} height={(G1.h - 12) / 2 - 5} rx={2}
          fill={K.gpu} opacity={hi === "gpu" ? 0.95 * pulse : cols ? 0.28 : 0.6} />)}
        {/* system-level cache */}
        {[...Array(12)].map((_, i) => <rect key={i} x={S1.x + 4 + (i % 4) * (S1.w - 8) / 4} y={S1.y + 4 + Math.floor(i / 4) * (S1.h - 8) / 3} width={(S1.w - 8) / 4 - 4} height={(S1.h - 8) / 3 - 4} fill={K.mem} opacity={hi === "mem" ? 0.9 : cols ? 0.25 : 0.45} />)}
        {/* memory interfaces along the edges facing the memory packages */}
        <rect x={x + 2} y={y + 4} width={7} height={h - 8} fill={K.mem} opacity={0.8} />
        <rect x={x + w - 9} y={y + 4} width={7} height={h - 8} fill={K.mem} opacity={0.8} />
      </g>
      {reveal < 0.99 && <rect x={x + w * reveal - 2} y={y - 6} width={4} height={h + 12} fill="#fff" opacity={0.85} filter="url(#st-blur4)" />}
    </g>
  );
};

// the package drawn after the Apple M1 Pro reference: substrate, two LPDDR packages, the SoC under a polished lid
const PackageArt: React.FC<{ t: number; th: number; memL: number[][]; memR: number[][]; die: { x: number; y: number; w: number; h: number } }> = ({ t, th, memL, memR, die }) => {
  const x0 = PKG.cx - PKG.len / 2, y0 = PKG.cy - th / 2;
  const [s0, s1, s2] = sweepStops(t, 140, 0.14);
  const mem = (m: number[][], k: number) => { const [a, b] = m; return { x: a[0], y: b[1], w: b[0] - a[0], h: a[1] - b[1], k }; };
  return (
    <g>
      <defs>
        <linearGradient id="pk-sub" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#2A3A30" /><stop offset="100%" stopColor="#141D17" /></linearGradient>
        <linearGradient id="pk-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#D9DDE3" /><stop offset="45%" stopColor="#9AA0A9" /><stop offset="100%" stopColor="#C7CCD3" /></linearGradient>
        <linearGradient id="pk-epoxy" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1E2024" /><stop offset="100%" stopColor="#0B0C0E" /></linearGradient>
        <linearGradient id="pk-sw" x1="0" y1="0" x2="1" y2="0.5"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.4} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        <filter id="pk-brush" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.9" numOctaves={2} seed={4} /><feColorMatrix type="saturate" values="0" /></filter>
      </defs>
      <rect x={x0} y={y0} width={PKG.len} height={th} rx={10} fill="url(#pk-sub)" stroke="#0A0F0B" strokeWidth={2} />
      <rect x={x0} y={y0} width={PKG.len} height={th} rx={10} fill="url(#st-logic)" opacity={0.07} />
      {[...Array(60)].map((_, k) => <rect key={k} x={x0 + 14 + k * ((PKG.len - 28) / 60)} y={y0 + 6} width={7} height={4} fill="#C9A24A" opacity={0.7} />)}
      {[...Array(60)].map((_, k) => <rect key={`b${k}`} x={x0 + 14 + k * ((PKG.len - 28) / 60)} y={y0 + th - 10} width={7} height={4} fill="#C9A24A" opacity={0.7} />)}
      {[...Array(46)].map((_, k) => { const side = k % 2, j = Math.floor(k / 2); return <rect key={`c${k}`} x={side ? die.x + die.w + 10 : die.x - 22} y={die.y + 8 + j * ((die.h - 16) / 23)} width={12} height={6} fill={j % 3 ? "#8C7A5A" : "#B8BCC4"} />; })}
      {[mem(memL, 0), mem(memR, 1)].map((m) => (
        <g key={m.k}>
          <rect x={m.x + 4} y={m.y + 8} width={m.w} height={m.h} rx={6} fill="#000" opacity={0.7} filter="url(#st-blur8)" />
          <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={6} fill="url(#pk-epoxy)" stroke="#2A2D33" strokeWidth={1.5} />
          <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={6} fill="url(#pk-sw)" opacity={0.5} />
          <circle cx={m.x + 16} cy={m.y + 16} r={5} fill="#3A3E45" />
          {["LPDDR5X", "128Gb  x64", "Z5T  2534", "FBGA  QW"].map((l, i) => (
            <text key={i} x={m.x + m.w / 2} y={m.y + m.h * 0.36 + i * 34} fontSize={23} fill="#8E939C" textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace" letterSpacing={1.5}>{l}</text>))}
        </g>
      ))}
      <rect x={die.x - 4} y={die.y + 6} width={die.w + 8} height={die.h} rx={8} fill="#000" opacity={0.7} filter="url(#st-blur8)" />
      <rect x={die.x} y={die.y} width={die.w} height={die.h} rx={8} fill="url(#pk-lid)" stroke="#6E747D" strokeWidth={2} />
      <rect x={die.x} y={die.y} width={die.w} height={die.h} rx={8} filter="url(#pk-brush)" opacity={0.12} />
      <rect x={die.x} y={die.y} width={die.w} height={die.h} rx={8} fill="url(#pk-sw)" />
      <g transform={`translate(${die.x + die.w / 2 - 26} ${die.y + die.h * 0.3})`} opacity={0.55}><path transform="scale(0.065)" fill="#4A4F57" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" /></g>
      <text x={die.x + die.w / 2} y={die.y + die.h * 0.62} fontSize={30} fontWeight={700} fill="#4A4F57" opacity={0.6} textAnchor="middle" fontFamily="Inter, sans-serif">M5</text>
      <text x={die.x + die.w / 2} y={die.y + die.h * 0.72} fontSize={15} fill="#4A4F57" opacity={0.5} textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace">APL1209  2541</text>
    </g>
  );
};

export const PkgWorld: React.FC<{ q: Record<string, number>; t: number; intro?: boolean; thumbs?: boolean }> = ({ q, t, intro, thumbs }) => {
  const inside = intro ? (q.inside ?? 0) : 1;
  const k = PKG.len / IMG.h, th = IMG.w * k;
  const shared = q.shared ?? 0, read = q.read ?? 0, die = q.die ?? 0, merge = thumbs ? (q.merge ?? 0) : 1;
  const memL = [pkgPt(0.03, 0.1), pkgPt(0.3, 0.9)], memR = [pkgPt(0.7, 0.1), pkgPt(0.97, 0.9)];
  const dieBox = (() => { const [x0, y0] = pkgPt(0.335, 0.92), [x1, y1] = pkgPt(0.665, 0.08); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; })();
  const pkgOp = clamp(inside * 1.4 - 0.2) * clamp(0.25 + merge * 0.75);
  const pkgSc = 0.55 + 0.45 * inside;
  const hi = q.hiCpu ? "cpu" : q.hiGpu ? "gpu" : q.hiMem ? "mem" : "";
  const page = pkgPt(0.5, 0.5);
  return (
    <>
      {intro && inside < 0.999 && (
        <div style={{ position: "absolute", left: 40, top: 470, width: 1000, height: 971, opacity: 1 - clamp(inside * 1.3), transformOrigin: "50% 26%", transform: `scale(${1 + 2.2 * inside})`, filter: `blur(${(inside * 10).toFixed(1)}px)` }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: BOX.w, height: BOX.h, transformOrigin: "0 0", transform: `scale(${1000 / BOX.w})` }}>
            <LaptopBody kind="mac" id="intro-mac" t={t} />
            <svg width={BOX.w} height={BOX.h} style={{ position: "absolute", left: 0, top: 0 }}>
              <defs><radialGradient id="intro-scr" cx="0.5" cy="0.45" r="0.7"><stop offset="0%" stopColor="#1A2340" /><stop offset="100%" stopColor="#05070C" /></radialGradient></defs>
              <path d={quadPath(SCREEN.mac)} fill="url(#intro-scr)" />
            </svg>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: pkgOp, transformOrigin: `${PKG.cx}px ${PKG.cy}px`, transform: `scale(${pkgSc})` }}>
        {/* light pool + contact shadow under the package */}
        <div style={{ position: "absolute", left: PKG.cx - 520, top: PKG.cy - 330, width: 1040, height: 660, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(120,150,255,0.16) 0%, rgba(0,0,0,0) 70%)" }} />
        <div style={{ position: "absolute", left: PKG.cx - PKG.len / 2, top: PKG.cy + th / 2 - 10, width: PKG.len, height: 60, borderRadius: "50%", background: "#000", filter: "blur(18px)", opacity: 0.9 }} />
        {/* substrate edge with its BGA solder-ball grid peeking out underneath (refs.md "BGA solder balls") */}
        <div style={{ position: "absolute", left: PKG.cx - PKG.len / 2 + 6, top: PKG.cy + th / 2 - 6, width: PKG.len - 12, height: 16,
          background: "linear-gradient(to bottom, #2b3a2a, #121812)", borderRadius: "0 0 4px 4px" }} />
        <svg width={PKG.len} height={30} style={{ position: "absolute", left: PKG.cx - PKG.len / 2, top: PKG.cy + th / 2 + 8, overflow: "visible" }}>
          <defs><radialGradient id="st-ball" cx="35%" cy="30%" r="70%"><stop offset="0%" stopColor="#f4f6f8" /><stop offset="45%" stopColor="#9aa3ad" /><stop offset="100%" stopColor="#3a4048" /></radialGradient></defs>
          {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={20 + i * ((PKG.len - 40) / 45)} cy={5} r={7.5} fill="url(#st-ball)" />)}
        </svg>
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.9))" }}>
          <PackageArt t={t} th={th} memL={memL} memR={memR} die={dieBox} />
        </svg>
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {shared > 0.01 && [memL, memR].map(([a, b], i) => (
            <g key={i} opacity={shared}>
              <rect x={a[0]} y={b[1]} width={b[0] - a[0]} height={a[1] - b[1]} rx={10} fill={C.teal} opacity={0.22} filter="url(#st-blur12)" />
              <rect x={a[0]} y={b[1]} width={b[0] - a[0]} height={a[1] - b[1]} rx={10} fill="none" stroke={C.teal} strokeWidth={4} />
              {[...Array(4)].map((_, j) => { const u = ((t / 30) + j / 4) % 1; const x0 = i ? a[0] : b[0], x1 = i ? dieBox.x + dieBox.w : dieBox.x; const x = x0 + (x1 - x0) * u;
                return <circle key={j} cx={x} cy={PKG.cy - 60 + j * 40} r={7} fill={C.teal} opacity={Math.sin(u * Math.PI)} />; })}
            </g>
          ))}
          <Die x={dieBox.x} y={dieBox.y} w={dieBox.w} h={dieBox.h} reveal={die} t={t} hi={hi} />
          {read > 0.01 && <g opacity={read}>
            <line x1={dieBox.x + dieBox.w * 0.26} y1={dieBox.y + dieBox.h * 0.26} x2={page[0]} y2={page[1] - 150} stroke={C.gold} strokeWidth={5} opacity={0.9} />
            <line x1={dieBox.x + dieBox.w * 0.5} y1={dieBox.y + dieBox.h * 0.75} x2={page[0]} y2={page[1] - 150} stroke={C.violet} strokeWidth={5} opacity={0.9} />
            <Paper x={page[0]} y={page[1] - 170} s={1.6} rot={0} />
            <circle cx={page[0]} cy={page[1] - 170} r={70} fill={C.gold} opacity={0.18} filter="url(#st-blur12)" />
          </g>}
        </svg>
      </div>
      {thumbs && merge < 0.999 && (
        // the three separate parts (photo crops of the PC) fly in and shrink into the one package
        [["cpu", 342, 662, 150, 148, -1], ["gpu", 545, 585, 240, 245, 0], ["ram", 742, 836, 266, 128, 1]].map(([name, sx, sy, sw, sh, dir]: any) => {
          const u = merge, sc = 1.5 * (1 - u) + 0.3 * u;
          const w = sw * sc, h = sh * sc;
          const startX = dir < 0 ? 210 : dir > 0 ? 870 : 540, startY = dir === 0 ? 1290 : 760;
          const x = startX + (PKG.cx - startX) * u, y = startY + (PKG.cy - startY) * u;
          return (
            <div key={name} style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: 1 - clamp((u - 0.75) * 4), borderRadius: 12, overflow: "hidden",
              boxShadow: `0 0 30px ${name === "cpu" ? C.gold : name === "gpu" ? C.violet : C.teal}`, border: `3px solid ${name === "cpu" ? C.gold : name === "gpu" ? C.violet : C.teal}` }}>
              <svg width={w} height={h} viewBox={`${sx} ${sy} ${sw} ${sh}`} style={{ position: "absolute", left: 0, top: 0 }}><rect x={sx} y={sy} width={sw} height={sh} fill="#08100C" /><BoardArt t={t} lift={1} /></svg>
            </div>
          );
        })
      )}
    </>
  );
};

// ------------------------------------------------------------------ macro: a DDR5 SO-DIMM, printed markings, gold contacts
const MAC_CHIPS = [[40, 280], [305, 545], [570, 810], [835, 1075]];
export const MacroWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const heat = q.heat ?? 0;
  const Y = 720;
  const [s0, s1, s2] = sweepStops(t, 110, 0.1);
  const chips = MAC_CHIPS.map(([a, b]) => [(a + b) / 2, Y + 135]);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <defs>
          <linearGradient id="mc-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#127046" /><stop offset="100%" stopColor="#0A4A2E" /></linearGradient>
          <linearGradient id="mc-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FFF0B8" /><stop offset="35%" stopColor="#E2B24C" /><stop offset="100%" stopColor="#8E6518" /></linearGradient>
          <linearGradient id="mc-ep" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#24262B" /><stop offset="100%" stopColor="#0C0D0F" /></linearGradient>
          <linearGradient id="mc-sw" x1="0" y1="0" x2="1" y2="0.25"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.35} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        </defs>
        <rect x={-60} y={Y} width={1200} height={520} rx={10} fill="url(#mc-pcb)" />
        <rect x={-60} y={Y} width={1200} height={520} fill="url(#st-logic)" opacity={0.08} />
        {[...Array(40)].map((_, i) => <path key={i} d={`M ${-40 + rnd(i) * 1150} ${Y + 300 + rnd(i + 9) * 120} h ${60 + rnd(i + 3) * 200} l 12 12 h ${40 + rnd(i + 5) * 90}`} fill="none" stroke="#2FA36B" strokeWidth={2.2} opacity={0.45} />)}
        {[...Array(70)].map((_, i) => <circle key={i} cx={-40 + rnd(i + 30) * 1150} cy={Y + 290 + rnd(i + 60) * 140} r={3.2} fill="#D9B45A" opacity={0.55} />)}
        <circle cx={-60} cy={Y + 180} r={26} fill="#000" /><circle cx={1140} cy={Y + 180} r={26} fill="#000" />
        {MAC_CHIPS.map(([a, b], i) => (
          <g key={i}>
            <rect x={a + 6} y={Y + 48} width={b - a} height={178} rx={4} fill="#000" opacity={0.7} filter="url(#st-blur8)" />
            <rect x={a} y={Y + 40} width={b - a} height={178} rx={4} fill="url(#mc-ep)" stroke="#2E3138" strokeWidth={2} />
            <circle cx={a + 18} cy={Y + 58} r={6} fill="#3A3E45" />
            {["D5  16Gb  x8", "MT  2425  D9", "FBGA 78  -B"].map((l, j) => <text key={j} x={(a + b) / 2} y={Y + 108 + j * 40} fontSize={26} fill="#9399A3" textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace" letterSpacing={2}>{l}</text>)}
            <rect x={a} y={Y + 40} width={b - a} height={178} rx={4} fill="url(#mc-sw)" />
          </g>
        ))}
        {[...Array(54)].map((_, i) => <rect key={i} x={-30 + i * 21} y={Y + 250 + (i % 2) * 16} width={13} height={7} fill={i % 3 ? "#8C7A5A" : "#C0C4CB"} stroke="#3A3020" strokeWidth={0.6} />)}
        <rect x={500} y={Y + 312} width={110} height={70} rx={3} fill="url(#mc-ep)" /><text x={555} y={Y + 354} fontSize={18} fill="#8E939C" textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace">PMIC</text>
        <rect x={80} y={Y + 300} width={300} height={90} rx={4} fill="#ECEDEF" /><text x={230} y={Y + 338} fontSize={22} fill="#2B2E33" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={700}>16GB 1Rx8 DDR5</text>
        <text x={230} y={Y + 370} fontSize={18} fill="#555A61" textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace">PC5-5600B-SC0</text>
        {[...Array(62)].map((_, i) => { const x = -40 + i * 19; return x > 455 && x < 490 ? null : <g key={i}><rect x={x} y={Y + 420} width={13} height={92} rx={2} fill="url(#mc-gold)" /><rect x={x + 2} y={Y + 424} width={3} height={84} fill="#fff" opacity={0.35} /></g>; })}
        <rect x={-60} y={Y + 410} width={1200} height={110} fill="url(#mc-sw)" opacity={0.7} />
      </svg>
      {/* shallow depth of field: the top and bottom of the macro fall out of focus */}
      <div style={{ position: "absolute", left: 0, top: Y - 140, width: 1080, height: 200, backdropFilter: "blur(9px)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0) 100%)", maskImage: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: Y + 400, width: 1080, height: 160, backdropFilter: "blur(6px)", WebkitMaskImage: "linear-gradient(to top, #000 0%, rgba(0,0,0,0) 100%)", maskImage: "linear-gradient(to top, #000 0%, rgba(0,0,0,0) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 80% 30% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.85) 100%)" }} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {heat > 0.01 && chips.map(([x, y], i) => (
          <g key={i} opacity={heat * (0.75 + 0.25 * Math.sin(t / 5 + i))}>
            <ellipse cx={x} cy={y} rx={130} ry={110} fill={C.orange} opacity={0.38} filter="url(#st-blur24)" />
            <ellipse cx={x} cy={y} rx={70} ry={60} fill={C.red} opacity={0.3} filter="url(#st-blur12)" />
          </g>
        ))}
        {heat > 0.01 && [...Array(10)].map((_, i) => { const ph = ((t / 40) + i / 10) % 1; const x = 120 + i * 90 + Math.sin(t / 9 + i) * 12; const y = Y + 230 - ph * 260;
          return <circle key={i} cx={x} cy={y} r={3 + 3 * (1 - ph)} fill={C.orange} opacity={heat * Math.sin(ph * Math.PI) * 0.8} />; })}
      </svg>
    </>
  );
};
