import React from "react";
import { Img, staticFile } from "remotion";
import { clamp } from "../anim";
import { C, Paper } from "./common";
import { Locker } from "./school";

// The real-hardware levels of the studio scene, each from a freely licensed photograph (assets/, LICENSES.md):
//   pc     the inside of a 2021 gaming PC (Commons, PantheraLeo1359531, CC BY 4.0): CPU cooler over the processor,
//          four RAM sticks, the GeForce RTX graphics card in its PCIe x16 slot
//   pkg    the Apple M1 Pro package (Commons, Henriok, CC0): one SoC between two memory packages, printed markings;
//          the die inside is drawn in code after die-shot references (refs.md "SoC die"), coloured by block
//   macro  a DDR5 memory module (Commons, ITEagle Europe - Sebastiaan Broekhoven, CC BY-SA 4.0): SK hynix chips with
//          their printed part numbers, gold contacts
// Colour code for the whole video: processor = gold, graphics = violet, memory = teal, loss = red.

// ------------------------------------------------------------------ pc: the photo and its parts
export const PC = { x: 99, y: 470, s: 0.8644, w: 1020, h: 1180 };
const P = (x: number, y: number): [number, number] => [PC.x + x * PC.s, PC.y + y * PC.s];
const R = (x0: number, y0: number, x1: number, y1: number) => { const [a, b] = P(x0, y0), [c, d] = P(x1, y1); return { x: a, y: b, w: c - a, h: d - b }; };
export const PC_PARTS = {
  cpu: R(300, 50, 712, 622), ram: R(735, 178, 905, 662), gpu: R(36, 706, 1016, 944),
  lane: [P(560, 430), P(560, 610), P(470, 690), P(470, 770)] as [number, number][],
};
// points other code (shots.json overlays) can use, world px
export const PC_POINTS = { cpu: P(505, 330), ram: P(820, 420), gpu: P(520, 840), slot: P(470, 712), laneMid: P(540, 640), locker: [0, 0] };

const Outline: React.FC<{ r: { x: number; y: number; w: number; h: number }; col: string; a: number; t: number }> = ({ r, col, a, t }) => a <= 0.01 ? null : (
  <g opacity={a}>
    <rect x={r.x - 6} y={r.y - 6} width={r.w + 12} height={r.h + 12} rx={18} fill="none" stroke={col} strokeWidth={14} opacity={0.35} filter="url(#st-blur12)" />
    <rect x={r.x - 6} y={r.y - 6} width={r.w + 12} height={r.h + 12} rx={18} fill="none" stroke={col} strokeWidth={4} strokeDasharray="26 10" strokeDashoffset={-t * 1.5} />
  </g>
);

const along = (pts: [number, number][], u: number): [number, number] => {
  const seg = pts.length - 1, x = clamp(u) * seg, i = Math.min(seg - 1, Math.floor(x)), k = x - i;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
};

export const PcWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const dim = Math.max(q.cpu ?? 0, q.gpu ?? 0, q.ram ?? 0, q.vram ?? 0) * 0.5;
  const parts = PC_PARTS;
  const hole = (r: any, a: number) => a > 0.01 ? <rect x={r.x - 20} y={r.y - 20} width={r.w + 40} height={r.h + 40} rx={30} fill="#000" opacity={a} /> : null;
  const lane = q.lane ?? 0, copy = q.copy ?? 0, heat = q.heat ?? 0;
  const path = [parts.ram ? [PC_POINTS.ram[0], PC_POINTS.ram[1]] : null, [PC_POINTS.cpu[0] + 40, PC_POINTS.cpu[1] + 60], ...parts.lane, [PC_POINTS.gpu[0], PC_POINTS.gpu[1]]].filter(Boolean) as [number, number][];
  return (
    <>
      <Img src={staticFile("pc-inside.jpg")} style={{ position: "absolute", left: PC.x, top: PC.y, width: PC.w * PC.s, height: PC.h * PC.s }} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <defs>
          <mask id="st-dim"><rect x={0} y={0} width={1080} height={1920} fill="#fff" />
            <g filter="url(#st-blur12)">{hole(parts.cpu, q.cpu ?? 0)}{hole(parts.ram, q.ram ?? 0)}{hole(parts.gpu, Math.max(q.gpu ?? 0, q.vram ?? 0))}</g></mask>
        </defs>
        <rect x={0} y={0} width={1080} height={1920} fill="#000" opacity={dim} mask="url(#st-dim)" />
        <Outline r={parts.cpu} col={C.gold} a={q.cpu ?? 0} t={t} />
        <Outline r={parts.ram} col={C.teal} a={q.ram ?? 0} t={t} />
        <Outline r={parts.gpu} col={C.violet} a={q.gpu ?? 0} t={t} />
        {/* the PCIe link: processor -> x16 slot, a narrow lit hallway */}
        {lane > 0.01 && <g opacity={lane}>
          <polyline points={parts.lane.map((p) => p.join(",")).join(" ")} fill="none" stroke={heat > 0.1 ? C.red : C.gold} strokeWidth={30} opacity={0.3} filter="url(#st-blur12)" strokeLinejoin="round" />
          <polyline points={parts.lane.map((p) => p.join(",")).join(" ")} fill="none" stroke={heat > 0.1 ? C.red : C.gold} strokeWidth={6} strokeLinejoin="round" strokeDasharray="14 10" strokeDashoffset={-t * 2} />
        </g>}
        {copy > 0.01 && [...Array(5)].map((_, k) => {
          const u = ((t / 70) + k / 5) % 1;
          const [x, y] = along(path, u);
          return <Paper key={k} x={x} y={y} s={0.9} heat={heat} op={copy * Math.min(1, u * 8, (1 - u) * 8)} />;
        })}
      </svg>
      {(q.vram ?? 0) > 0.01 && <Locker x={640} y={640} s={1} open={q.vram ?? 0} t={t} />}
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

const Die: React.FC<{ x: number; y: number; w: number; h: number; reveal: number; t: number; hi: string }> = ({ x, y, w, h, reveal, t, hi }) => {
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
          <g key={i}><rect x={cx} y={cy} width={(C1.w - 12) / 4 - 5} height={C1.h * 0.62 / 2 - 5} rx={2} fill={C.gold} opacity={(hi === "cpu" ? 0.95 * pulse : 0.6)} />
            <rect x={cx + 3} y={cy + 3} width={(C1.w - 12) / 8} height={6} fill="#fff" opacity={0.35} /></g>); })}
        <rect x={C1.x + 6} y={C1.y + C1.h * 0.66} width={C1.w - 12} height={C1.h * 0.3} rx={2} fill="#C98E1E" opacity={0.55} />
        {/* GPU: a 4 x 4 grid of cores */}
        {[...Array(16)].map((_, i) => <rect key={i} x={G1.x + 6 + (i % 8) * (G1.w - 12) / 8} y={G1.y + 6 + Math.floor(i / 8) * (G1.h - 12) / 2} width={(G1.w - 12) / 8 - 5} height={(G1.h - 12) / 2 - 5} rx={2}
          fill={C.violet} opacity={hi === "gpu" ? 0.95 * pulse : 0.6} />)}
        {/* system-level cache */}
        {[...Array(12)].map((_, i) => <rect key={i} x={S1.x + 4 + (i % 4) * (S1.w - 8) / 4} y={S1.y + 4 + Math.floor(i / 4) * (S1.h - 8) / 3} width={(S1.w - 8) / 4 - 4} height={(S1.h - 8) / 3 - 4} fill={C.teal} opacity={hi === "mem" ? 0.9 : 0.45} />)}
        {/* memory interfaces along the edges facing the memory packages */}
        <rect x={x + 2} y={y + 4} width={7} height={h - 8} fill={C.teal} opacity={0.8} />
        <rect x={x + w - 9} y={y + 4} width={7} height={h - 8} fill={C.teal} opacity={0.8} />
      </g>
      {reveal < 0.99 && <rect x={x + w * reveal - 2} y={y - 6} width={4} height={h + 12} fill="#fff" opacity={0.85} filter="url(#st-blur4)" />}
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
          <Img src={staticFile("macbook-pro-14.png")} style={{ width: 1000, height: 971 }} />
          <div style={{ position: "absolute", left: 164, top: 45, width: 714, height: 440, background: "radial-gradient(ellipse at 50% 45%, #1A2340 0%, #05070C 75%)", clipPath: "polygon(0 0, 100% 1%, 95% 100%, 6% 100%)" }} />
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
        <div style={{ position: "absolute", left: PKG.cx - (IMG.w * k) / 2, top: PKG.cy - PKG.len / 2, width: IMG.w * k, height: PKG.len, transform: "rotate(-90deg)", transformOrigin: "50% 50%",
          filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.9))" }}>
          <Img src={staticFile("apple-m1-pro-package.png")} style={{ width: IMG.w * k, height: PKG.len }} />
        </div>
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
        [["cpu", 300, 50, 412, 572, -1], ["gpu", 36, 706, 980, 238, 0], ["ram", 735, 178, 170, 484, 1]].map(([name, sx, sy, sw, sh, dir]: any) => {
          const u = merge, sc = 0.62 * (1 - u) + 0.12 * u;
          const w = sw * sc, h = sh * sc;
          const startX = dir < 0 ? 210 : dir > 0 ? 870 : 540, startY = dir === 0 ? 1290 : 760;
          const x = startX + (PKG.cx - startX) * u, y = startY + (PKG.cy - startY) * u;
          return (
            <div key={name} style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: 1 - clamp((u - 0.75) * 4), borderRadius: 12, overflow: "hidden",
              boxShadow: `0 0 30px ${name === "cpu" ? C.gold : name === "gpu" ? C.violet : C.teal}`, border: `3px solid ${name === "cpu" ? C.gold : name === "gpu" ? C.violet : C.teal}` }}>
              <Img src={staticFile("pc-inside.jpg")} style={{ position: "absolute", left: -sx * sc, top: -sy * sc, width: PC.w * sc, height: PC.h * sc }} />
            </div>
          );
        })
      )}
    </>
  );
};

// ------------------------------------------------------------------ macro: memory chips, printed markings
export const MacroWorld: React.FC<{ q: Record<string, number>; t: number }> = ({ q, t }) => {
  const heat = q.heat ?? 0;
  const S = 2.05, X = -40, Y = 560;
  const chips = [62, 182, 296, 410, 868, 990, 1110, 1222].map((cx) => [X + (cx + 50) * S, Y + 240 * S]);
  return (
    <>
      <Img src={staticFile("ddr5-module.jpg")} style={{ position: "absolute", left: X, top: Y, width: 1850 * S, height: 435 * S }} />
      {/* shallow depth of field: the top and bottom of the macro fall out of focus */}
      <div style={{ position: "absolute", left: 0, top: Y - 10, width: 1080, height: 300, backdropFilter: "blur(9px)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0) 100%)", maskImage: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: Y + 435 * S - 200, width: 1080, height: 210, backdropFilter: "blur(7px)", WebkitMaskImage: "linear-gradient(to top, #000 0%, rgba(0,0,0,0) 100%)", maskImage: "linear-gradient(to top, #000 0%, rgba(0,0,0,0) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 75% 32% at 50% 52%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.9) 100%)" }} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {heat > 0.01 && chips.map(([x, y], i) => (
          <g key={i} opacity={heat * (0.75 + 0.25 * Math.sin(t / 5 + i))}>
            <ellipse cx={x} cy={y} rx={120} ry={130} fill={C.orange} opacity={0.38} filter="url(#st-blur24)" />
            <ellipse cx={x} cy={y} rx={60} ry={70} fill={C.red} opacity={0.3} filter="url(#st-blur12)" />
          </g>
        ))}
        {heat > 0.01 && [...Array(10)].map((_, i) => { const ph = ((t / 40) + i / 10) % 1; const x = 120 + i * 90 + Math.sin(t / 9 + i) * 12; const y = 1120 - ph * 260;
          return <circle key={i} cx={x} cy={y} r={3 + 3 * (1 - ph)} fill={C.orange} opacity={heat * Math.sin(ph * Math.PI) * 0.8} />; })}
      </svg>
    </>
  );
};
