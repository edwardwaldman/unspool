import React from "react";
import { clamp } from "../anim";
import { C, Paper } from "./common";

// The script's school metaphor drawn big and literal (owner 2026-12-13: "draw the metaphor"), each piece drawn in code
// after the photos in refs.md (school locker, school corridor, library bookshelves, library table + banker's lamp,
// school desk + desk lamp, photocopy stack): the processor is the thinker at a desk, the graphics card's memory a
// locker, RAM the library, PCIe a narrow hallway with photocopies carried down it, the one chip a shared table.

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ steel school locker (graphics card's own memory)
export const Locker: React.FC<{ x: number; y: number; s?: number; open: number; t: number }> = ({ x, y, s = 1, open, t }) => {
  const W = 230, H = 540;
  const rise = clamp(open * 1.6);
  const a = clamp((open - 0.45) / 0.55) * 68; // door angle
  const dw = W * Math.cos((a * Math.PI) / 180);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: rise }}>
      <g transform={`translate(${x} ${y + (1 - rise) * 160}) scale(${s})`}>
        <defs>
          <linearGradient id="lk-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#3B4F6B" /><stop offset="45%" stopColor="#6A84A6" /><stop offset="100%" stopColor="#2E3E55" /></linearGradient>
          <linearGradient id="lk-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0B0F17" /><stop offset="100%" stopColor="#1A2232" /></linearGradient>
        </defs>
        <rect x={-14} y={H - 10} width={W + 28} height={40} rx={20} fill="#000" opacity={0.8} filter="url(#st-blur12)" />
        <rect x={-10} y={-10} width={W + 20} height={H + 20} rx={10} fill={C.violet} opacity={0.25 + 0.15 * Math.sin(t / 9)} filter="url(#st-blur24)" />
        <rect x={0} y={0} width={W} height={H} rx={6} fill="#1E2838" stroke="#0A0E15" strokeWidth={3} />
        {/* inside: shelves holding the card's own memory chips */}
        <rect x={10} y={10} width={W - 20} height={H - 20} rx={3} fill="url(#lk-in)" />
        {[0, 1, 2, 3].map((r) => (
          <g key={r}>
            <rect x={14} y={60 + r * 120} width={W - 28} height={6} fill="#56657E" />
            {[0, 1].map((c) => <g key={c}>
              <rect x={30 + c * 92} y={10 + r * 120} width={76} height={50} rx={3} fill="#121418" stroke="#3B3F48" strokeWidth={1.5} />
              <rect x={30 + c * 92} y={10 + r * 120} width={76} height={50} rx={3} fill={C.violet} opacity={0.12 + 0.18 * clamp(open * 2 - 1)} />
              <text x={68 + c * 92} y={40 + r * 120} textAnchor="middle" fill="#B9C0CC" fontFamily="Inter, sans-serif" fontSize={13} fontWeight={700}>GDDR7</text>
            </g>)}
          </g>
        ))}
        {/* the door, swinging open on its left hinge */}
        <g transform={`translate(0 0)`}>
          <path d={`M 0 0 L ${dw} ${a * 0.35} L ${dw} ${H - a * 0.35} L 0 ${H} Z`} fill="url(#lk-steel)" stroke="#0A0E15" strokeWidth={2.5} />
          {dw > 40 && <>
            {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={dw * 0.25} y={34 + k * 14 + a * 0.06} width={dw * 0.5} height={6} rx={3} fill="#1A2433" />)}
            {[0, 1, 2, 3, 4].map((k) => <rect key={`b${k}`} x={dw * 0.25} y={H - 100 + k * 14 - a * 0.06} width={dw * 0.5} height={6} rx={3} fill="#1A2433" />)}
            <rect x={dw - 34 * (dw / W)} y={H * 0.45} width={14 * (dw / W)} height={70} rx={4} fill="#D9DEE6" stroke="#5B6474" strokeWidth={1.5} />
            <rect x={dw * 0.3} y={H * 0.25} width={dw * 0.4} height={40} rx={4} fill="#E9E4D4" />
            <text x={dw * 0.5} y={H * 0.25 + 30} textAnchor="middle" fill="#1B2433" fontFamily="Inter, sans-serif" fontWeight={800} fontSize={28 * (dw / W) + 2}>8 GB</text>
            <path d={`M 4 4 L ${dw - 4} ${4 + a * 0.35}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
          </>}
        </g>
      </g>
    </svg>
  );
};

// ------------------------------------------------------------------ the thinker's desk (the processor)
export const DeskWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const think = q.think ?? 1;
  const top = [[150, 900], [930, 900], [1080, 1330], [0, 1330]];
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <linearGradient id="dk-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3A2414" /><stop offset="100%" stopColor="#7A4E2C" /></linearGradient>
        <radialGradient id="dk-pool" cx="0.5" cy="0.4" r="0.6"><stop offset="0%" stopColor="#FFD9A0" stopOpacity={0.55} /><stop offset="100%" stopColor="#FFD9A0" stopOpacity={0} /></radialGradient>
        <linearGradient id="dk-ihs" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#F4F5F7" /><stop offset="45%" stopColor="#B9BFC8" /><stop offset="100%" stopColor="#8A919C" /></linearGradient>
      </defs>
      {/* back wall: a dark chalkboard catching the lamp */}
      <rect x={60} y={480} width={960} height={430} rx={8} fill="#121A17" stroke="#3B2A1A" strokeWidth={14} />
      <ellipse cx={420} cy={700} rx={420} ry={200} fill="#FFD9A0" opacity={0.06} />
      {/* desk */}
      <path d={`M ${top.map((p) => p.join(" ")).join(" L ")} Z`} fill="url(#dk-wood)" />
      {[...Array(16)].map((_, i) => <path key={i} d={`M ${150 - i * 9} ${900 + i * 27} L ${930 + i * 9} ${900 + i * 27}`} stroke="#2A170B" strokeWidth={1.2} opacity={0.35} />)}
      <path d="M 0 1330 L 1080 1330 L 1080 1372 L 0 1372 Z" fill="#2A190D" />
      <path d="M 0 1330 L 1080 1330" stroke="#C08A5A" strokeWidth={3} opacity={0.6} />
      <ellipse cx={560} cy={1080} rx={480} ry={210} fill="url(#dk-pool)" />
      {/* desk lamp (left): base, arm, shade */}
      <ellipse cx={210} cy={1010} rx={80} ry={22} fill="#1B1E24" />
      <path d="M 210 1000 L 250 760 L 400 690" stroke="#2B2F37" strokeWidth={16} fill="none" strokeLinecap="round" />
      <path d="M 370 650 L 470 690 L 430 770 L 330 720 Z" fill="#30343C" stroke="#0E1014" strokeWidth={3} />
      <ellipse cx={420} cy={752} rx={50} ry={16} fill="#FFE7B8" opacity={0.9} filter="url(#st-blur4)" />
      <path d="M 380 745 L 300 1060 L 860 1120 L 470 760 Z" fill="#FFE2AE" opacity={0.08} />
      {/* notebook + pencil */}
      <g transform="translate(220 1150) rotate(-8)"><rect x={-110} y={-70} width={220} height={140} rx={6} fill="#ECE7DA" /><rect x={-2} y={-70} width={4} height={140} fill="#B8B1A0" />
        {[0, 1, 2, 3, 4].map((j) => <rect key={j} x={-96} y={-50 + j * 22} width={80} height={4} fill="#9AA3B5" />)}</g>
      <g transform="translate(860 1200) rotate(24)"><rect x={-110} y={-8} width={200} height={16} rx={3} fill="#F2B632" /><path d="M 90 -8 L 120 0 L 90 8 Z" fill="#E9C9A0" /><rect x={-120} y={-8} width={14} height={16} fill="#E9898A" /></g>
      {/* the processor sitting at the desk: package seen from above at the desk's angle, thinking (gold) */}
      <g transform={`translate(560 1060) scale(1 0.62)`}>
        <rect x={-190} y={-190} width={380} height={380} rx={14} fill="#000" opacity={0.7} transform="translate(10 40)" filter="url(#st-blur12)" />
        <rect x={-190} y={-190} width={380} height={380} rx={14} fill="#1F6A44" stroke="#0E3A24" strokeWidth={4} />
        {[...Array(24)].map((_, i) => <circle key={i} cx={-170 + (i % 12) * 31} cy={i < 12 ? -172 : 172} r={4} fill="#D8B35A" />)}
        <rect x={-140} y={-140} width={280} height={280} rx={16} fill="url(#dk-ihs)" stroke="#6B7280" strokeWidth={3} />
        <path d="M -140 -140 L -100 -140 L -140 -100 Z" fill="#6B7280" />
        <rect x={-110} y={-30} width={220} height={16} rx={3} fill="#8A919C" opacity={0.6} />
        <rect x={-80} y={0} width={160} height={10} rx={3} fill="#8A919C" opacity={0.5} />
        <rect x={-150} y={-150} width={300} height={300} rx={20} fill="none" stroke={C.gold} strokeWidth={6} opacity={0.5 + 0.4 * Math.sin(t / 7)} filter="url(#st-blur4)" />
      </g>
      {/* thoughts: little sparks rising from the chip */}
      {[...Array(9)].map((_, i) => { const ph = ((t / 45) + rnd(i)) % 1; const x = 560 + (rnd(i + 9) - 0.5) * 260 + Math.sin(t / 10 + i) * 10; const y = 1000 - ph * 300;
        return <circle key={i} cx={x} cy={y} r={4 + 5 * rnd(i + 3)} fill={C.gold} opacity={think * Math.sin(ph * Math.PI) * 0.9} />; })}
    </svg>
  );
};

// ------------------------------------------------------------------ library (RAM)
export const LibraryWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const scan = q.scan ?? 1;
  const cols = 3, rows = 6, X0 = 40, Y0 = 470, W = 1000, H = 980, cw = W / cols, rh = H / rows;
  const books: React.ReactNode[] = [];
  const pal = ["#6E1F27", "#1F3A5F", "#2F5233", "#8A6420", "#4A2E5C", "#7C3A1D", "#2C4A52", "#B08D57", "#3D3D3D"];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    let x = X0 + c * cw + 18; const base = Y0 + (r + 1) * rh - 14; let i = c * 100 + r * 10;
    while (x < X0 + (c + 1) * cw - 30) {
      const bw = 16 + rnd(i) * 22, bh = rh * (0.62 + rnd(i + 1) * 0.28), col = pal[Math.floor(rnd(i + 2) * pal.length)];
      const lean = rnd(i + 3) > 0.93 ? 6 : 0;
      books.push(<g key={i} transform={`rotate(${lean} ${x} ${base})`}>
        <rect x={x} y={base - bh} width={bw} height={bh} rx={2} fill={col} />
        <rect x={x} y={base - bh} width={bw * 0.28} height={bh} fill="#fff" opacity={0.1} />
        <rect x={x + 2} y={base - bh * 0.82} width={bw - 4} height={4} fill="#E2C27A" opacity={0.75} />
        <rect x={x + 2} y={base - bh * 0.22} width={bw - 4} height={3} fill="#E2C27A" opacity={0.55} />
      </g>);
      x += bw + 2; i++;
    }
  }
  const sweep = ((t / 50) % 1.4) - 0.2;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <linearGradient id="lb-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5A3A22" /><stop offset="100%" stopColor="#2E1C10" /></linearGradient>
        <linearGradient id="lb-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FFE2B0" stopOpacity={0.22} /><stop offset="100%" stopColor="#000" stopOpacity={0.5} /></linearGradient>
        <linearGradient id="lb-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={C.teal} stopOpacity={0} /><stop offset="50%" stopColor={C.teal} stopOpacity={0.35} /><stop offset="100%" stopColor={C.teal} stopOpacity={0} /></linearGradient>
      </defs>
      <rect x={X0 - 14} y={Y0 - 20} width={W + 28} height={H + 34} rx={6} fill="url(#lb-wood)" />
      <rect x={X0} y={Y0} width={W} height={H} fill="#140C06" />
      {books}
      {[...Array(rows + 1)].map((_, r) => <rect key={r} x={X0 - 10} y={Y0 + r * rh - 14} width={W + 20} height={16} fill="#6B4528" />)}
      {[...Array(cols + 1)].map((_, c) => <rect key={c} x={X0 + c * cw - 8} y={Y0 - 20} width={16} height={H + 34} fill="#4E321C" />)}
      <rect x={X0} y={Y0} width={W} height={H} fill="url(#lb-light)" />
      <rect x={X0 + (sweep - 0.15) * W} y={Y0} width={W * 0.3} height={H} fill="url(#lb-sweep)" opacity={scan} />
    </svg>
  );
};

// ------------------------------------------------------------------ the hallway (PCIe), photocopies carried down it
export const HallwayWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const narrow = q.narrow ?? 0, copy = q.copy ?? 0, heat = q.heat ?? 0, travel = q.travel ?? 0;
  const F = 560, cx = 540, cy = 900;
  const Wd = 1.25 * (1 - 0.42 * narrow), Yf = 1.0, Yc = -1.3;
  const pr = (X: number, Y: number, Z: number): [number, number] => { const z = Math.max(0.35, Z - travel); return [cx + (X * F) / z, cy + (Y * F) / z]; };
  const poly = (pts: [number, number][]) => "M " + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join(" L ") + " Z";
  const Zn = 0.9 + travel, Zf = 16;
  const fog = (Z: number) => Math.exp(-(Z - travel) / 9);
  const lockers: React.ReactNode[] = [];
  for (let Z = 1.0; Z < Zf - 0.5; Z += 0.5) {
    if (Z - travel < 0.4) continue;
    for (const sd of [-1, 1]) {
      const X = sd * Wd;
      const q4 = [pr(X, -1.0, Z), pr(X, -1.0, Z + 0.46), pr(X, 0.85, Z + 0.46), pr(X, 0.85, Z)];
      const vents = [0, 1, 2].map((k) => { const y = -0.9 + k * 0.07; return poly([pr(X, y, Z + 0.1), pr(X, y, Z + 0.36), pr(X, y + 0.025, Z + 0.36), pr(X, y + 0.025, Z + 0.1)]); });
      lockers.push(<g key={`${Z}-${sd}`} opacity={fog(Z)}>
        <path d={poly(q4)} fill={sd < 0 ? "#3E5675" : "#33475F"} stroke="#0B1018" strokeWidth={2} />
        {vents.map((d, k) => <path key={k} d={d} fill="#141B26" />)}
        <path d={poly([pr(X, -0.1, Z + 0.38), pr(X, -0.1, Z + 0.42), pr(X, 0.05, Z + 0.42), pr(X, 0.05, Z + 0.38)])} fill="#C9D1DC" />
      </g>);
    }
  }
  const lights: React.ReactNode[] = [];
  for (let Z = 1.4; Z < Zf; Z += 1.6) {
    if (Z - travel < 0.5) continue;
    const d = poly([pr(-0.18, Yc, Z), pr(0.18, Yc, Z), pr(0.18, Yc, Z + 0.7), pr(-0.18, Yc, Z + 0.7)]);
    const [fx, fy] = pr(0, Yf, Z + 0.35);
    lights.push(<g key={Z} opacity={fog(Z)}>
      <path d={d} fill="#F4F7FF" filter="url(#st-blur4)" />
      <ellipse cx={fx} cy={fy} rx={(140 * F) / 560 / Math.max(0.5, Z - travel)} ry={(30 * F) / 560 / Math.max(0.5, Z - travel)} fill="#DDE6FF" opacity={0.35} filter="url(#st-blur8)" />
    </g>);
  }
  const papers: React.ReactNode[] = [];
  if (copy > 0.01) for (let k = 0; k < 7; k++) {
    const ph = ((t / 55) + k / 7) % 1; const Z = travel + 1.1 + ph * 12; const X = (k % 2 ? 0.28 : -0.28) * (1 - 0.3 * narrow);
    const [x, y] = pr(X, 0.72, Z); const s = 2.4 / Math.max(0.5, Z - travel);
    papers.push(<Paper key={k} x={x} y={y} s={s} rot={k % 2 ? 4 : -5} heat={heat} op={copy * fog(Z) * Math.min(1, ph * 10)} />);
  }
  const endTL = pr(-Wd, Yc, Zf), endBR = pr(Wd, Yf, Zf);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <linearGradient id="hw-floor" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#5D6470" /><stop offset="100%" stopColor="#0B0D12" /></linearGradient>
        <linearGradient id="hw-ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2A2F38" /><stop offset="100%" stopColor="#0B0D12" /></linearGradient>
      </defs>
      <path d={poly([pr(-Wd, Yf, Zn), pr(Wd, Yf, Zn), pr(Wd, Yf, Zf), pr(-Wd, Yf, Zf)])} fill="url(#hw-floor)" />
      <path d={poly([pr(-Wd, Yc, Zn), pr(Wd, Yc, Zn), pr(Wd, Yc, Zf), pr(-Wd, Yc, Zf)])} fill="url(#hw-ceil)" />
      <path d={poly([pr(-Wd, Yc, Zn), pr(-Wd, Yc, Zf), pr(-Wd, Yf, Zf), pr(-Wd, Yf, Zn)])} fill="#1A2230" />
      <path d={poly([pr(Wd, Yc, Zn), pr(Wd, Yc, Zf), pr(Wd, Yf, Zf), pr(Wd, Yf, Zn)])} fill="#161E2B" />
      {lockers}
      {lights}
      {/* the far end: the graphics card's locker room, lit violet */}
      <rect x={endTL[0]} y={endTL[1]} width={endBR[0] - endTL[0]} height={endBR[1] - endTL[1]} fill={C.violet} opacity={0.55} />
      <rect x={endTL[0] - 30} y={endTL[1] - 30} width={endBR[0] - endTL[0] + 60} height={endBR[1] - endTL[1] + 60} fill={C.violet} opacity={0.35} filter="url(#st-blur24)" />
      {/* heat haze: the walls warm up as copies burn energy */}
      {heat > 0.01 && <rect x={0} y={400} width={1080} height={1100} fill={C.red} opacity={0.12 * heat} />}
      {papers}
    </svg>
  );
};

// ------------------------------------------------------------------ one shared table (one chip, one memory)
export const TableWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const read = q.read ?? 0, page = q.page ?? 1, gone = q.gone ?? 0;
  const top = [[260, 930], [820, 930], [1060, 1380], [20, 1380]];
  const lamp = (x: number, y: number, col: string, k: number) => (
    <g key={k}>
      <ellipse cx={x} cy={y + 12} rx={46} ry={12} fill="#1A1C20" />
      <rect x={x - 5} y={y - 120} width={10} height={130} fill="#C9A24A" />
      <path d={`M ${x - 90} ${y - 110} Q ${x} ${y - 175} ${x + 90} ${y - 110} L ${x + 80} ${y - 96} L ${x - 80} ${y - 96} Z`} fill="#1F6B45" stroke="#0E3A24" strokeWidth={3} />
      <path d={`M ${x - 80} ${y - 96} L ${x - 170} ${y + 60} L ${x + 170} ${y + 60} L ${x + 80} ${y - 96} Z`} fill="#FFE2AE" opacity={0.07} />
      <circle cx={x} cy={y + 40} r={70} fill={col} opacity={0.25 * read} filter="url(#st-blur24)" />
    </g>
  );
  const P1 = [270, 1040], P2 = [810, 1040], PG = [540, 1170];
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <linearGradient id="tb-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B2414" /><stop offset="100%" stopColor="#8A5A34" /></linearGradient>
        <radialGradient id="tb-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0%" stopColor={C.gold} stopOpacity={0.6} /><stop offset="100%" stopColor={C.gold} stopOpacity={0} /></radialGradient>
      </defs>
      {/* dim shelves behind */}
      {[...Array(9)].map((_, i) => <rect key={i} x={40 + i * 112} y={500} width={100} height={400} fill="#1B120A" stroke="#2E1E12" strokeWidth={4} opacity={0.8} />)}
      {[...Array(36)].map((_, i) => <rect key={`b${i}`} x={50 + (i % 9) * 112 + (i % 3) * 30} y={520 + Math.floor(i / 9) * 95} width={24} height={80} fill={["#5C1C22", "#1F3A5F", "#2F5233", "#8A6420"][i % 4]} opacity={0.5} />)}
      <rect x={0} y={480} width={1080} height={440} fill="#000" opacity={0.45} />
      <path d={`M ${top.map((p) => p.join(" ")).join(" L ")} Z`} fill="url(#tb-wood)" />
      {[...Array(14)].map((_, i) => <path key={i} d={`M ${260 - i * 17} ${930 + i * 32} L ${820 + i * 17} ${930 + i * 32}`} stroke="#24140A" strokeWidth={1.2} opacity={0.35} />)}
      <path d="M 20 1380 L 1060 1380 L 1060 1420 L 20 1420 Z" fill="#2A190D" />
      {lamp(270, 960, C.gold, 0)}
      {lamp(810, 960, C.violet, 1)}
      {/* the two readers: processor (gold) and graphics (violet), small chips at each end of the table */}
      {[[P1, C.gold], [P2, C.violet]].map(([p, col]: any, i) => (
        <g key={i} transform={`translate(${p[0]} ${p[1]}) scale(1 0.62)`}>
          <rect x={-70} y={-70} width={140} height={140} rx={10} fill="#000" opacity={0.6} transform="translate(6 24)" filter="url(#st-blur8)" />
          <rect x={-70} y={-70} width={140} height={140} rx={10} fill="#1C1F26" stroke={col} strokeWidth={5} />
          <rect x={-46} y={-46} width={92} height={92} rx={6} fill={col} opacity={0.85} />
        </g>
      ))}
      {/* one shared page, in the middle */}
      <ellipse cx={PG[0]} cy={PG[1]} rx={260} ry={120} fill="url(#tb-glow)" opacity={page} />
      <g transform={`translate(${PG[0]} ${PG[1]}) scale(1 0.62)`} opacity={page}>
        <rect x={-150} y={-110} width={300} height={220} rx={6} fill="#000" opacity={0.5} transform="translate(8 24)" filter="url(#st-blur8)" />
        <path d="M -150 -100 Q -75 -120 0 -100 L 0 110 Q -75 90 -150 110 Z" fill="#F7F3E8" />
        <path d="M 150 -100 Q 75 -120 0 -100 L 0 110 Q 75 90 150 110 Z" fill="#EFE9DA" />
        {[...Array(7)].map((_, j) => <rect key={j} x={-130} y={-80 + j * 24} width={j % 3 === 2 ? 70 : 110} height={6} rx={3} fill="#8E96A8" />)}
        {[...Array(7)].map((_, j) => <rect key={`r${j}`} x={20} y={-80 + j * 24} width={j % 3 === 1 ? 70 : 110} height={6} rx={3} fill="#8E96A8" />)}
      </g>
      {/* both read it: two beams of light onto the same page */}
      {read > 0.01 && [[P1, C.gold], [P2, C.violet]].map(([p, col]: any, i) => (
        <g key={i} opacity={read}>
          <line x1={p[0]} y1={p[1]} x2={PG[0] + (i ? 40 : -40)} y2={PG[1] - 20} stroke={col} strokeWidth={18} opacity={0.3} filter="url(#st-blur8)" />
          <line x1={p[0]} y1={p[1]} x2={PG[0] + (i ? 40 : -40)} y2={PG[1] - 20} stroke={col} strokeWidth={5} strokeDasharray="16 10" strokeDashoffset={-t * 2} />
        </g>
      ))}
      {/* the copies that are no longer needed fade away off the table */}
      {gone < 0.99 && [0, 1, 2].map((k) => <Paper key={k} x={700 + k * 70} y={1290 - k * 10 + gone * 200} s={1.2} rot={8 + k * 6} op={(1 - gone) * clamp(read * 3)} />)}
    </svg>
  );
};
