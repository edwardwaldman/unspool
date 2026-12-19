import React from "react";
import { clamp } from "../anim";
import { C } from "./common";
import { BoardArt, PKG } from "./world";
import { Stage3D, Cam, Laptop3D, LAP } from "./three";
import { BoardContent, PkgContent, PK, MacroChipTop } from "./iso";
import { ChipBadge, LaptopLabel } from "./laptops";

// The journey (round 10, owner: "look how they zoom in on the graphics and the detail"): the whole explainer is ONE
// world drawn once and ONE continuous camera through it, no cuts. Two laptops stand side by side; inside the gaming
// laptop is its board (BoardArt's coordinates: the bottom-case tray 50..1030 x 560..1240), inside the MacBook its
// logic board with the M5 package (lib/studio/world.tsx PKG, scaled into the laptop). The camera flies between them in
// eased moves that land on the caption word, drifts between landings, and goes 3-4 levels deep (laptops -> board ->
// part -> the part's surface). Detail builds in as the camera arrives; the parts turn into the metaphor in place.
//
// props.journey: { keys: [{ t (s, the landing), dur (s), fx, fy, s, rx, rz, ry?, hop?, drift?, spin?, reach? }],
//                  ev: [{ t, name, to, dur }]  (world parameters, eased), labels: [{ t0, t1, name, model, role, at: [x, y, z] }],
//                  laptops: { mac, pc, barsAt (s), go (s) } }
// World units: board px. The Mac stands at (MAC.x, MAC.y), the PC at (PCW.x, PCW.y), both scaled LS.
export const LS = 1.2;
export const PCW = { x: 540, y: 900 };
export const MACW = { x: -560, y: 900 };
export const M5 = { k: 0.16, x: -560, y: 780 }; // the package inside the Mac: centre and scale
// world point of a package-coordinate point (PkgContent's coordinates)
export const pkgW = (x: number, y: number): [number, number] => [M5.x + (x - PKG.cx) * M5.k, M5.y + (y - PKG.cy) * M5.k];

type Key = { t: number; dur?: number; fx: number; fy: number; s: number; rx: number; rz: number; ry?: number; hop?: number; drift?: number; spin?: number; reach?: number };
type Ev = { t: number; name: string; to: number; dur?: number };
// a part callout (round 11, owner "look how it highlights a component"): a ring dot ON the part, a thin leader line to a
// three-line label in open space; each line appears as the voice says it (tm: model line, tr: role line); col = the
// part's colour (the ring)
type Label = { t0: number; t1: number; name: string; model?: string; role?: string; tm?: number; tr?: number; col?: string; at: [number, number, number]; side?: number };
type Pose = { fx: number; fy: number; s: number; rx: number; rz: number; ry: number; reach?: number };

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const P3: React.CSSProperties = { position: "absolute", transformStyle: "preserve-3d" };

const drifted = (k: Key, dt: number): Pose => ({
  fx: k.fx, fy: k.fy, s: k.s * (1 + (k.drift ?? 0.02) * dt), rx: k.rx, rz: k.rz + (k.spin ?? 0.6) * dt, ry: k.ry ?? 0, reach: k.reach,
});
// the camera at time T: hold (with a slow drift) at each landing, ease to the next landing over its `dur`
export function camAt(T: number, keys: Key[]): Pose {
  let cur = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i], dur = k.dur ?? 1, st = k.t - dur;
    if (T < st) break;
    const a = drifted(cur, st - cur.t);
    if (T < k.t) {
      const e = ease(clamp((T - st) / dur));
      const b: Pose = { fx: k.fx, fy: k.fy, s: k.s, rx: k.rx, rz: k.rz, ry: k.ry ?? 0, reach: k.reach };
      const l0 = Math.log(a.s), l1 = Math.log(b.s);
      const s = Math.exp(l0 + (l1 - l0) * e - Math.log(k.hop ?? 1) * Math.sin(Math.PI * e));
      // a big zoom keeps the landing point steady on screen (focus follows 1/scale); otherwise a plain glide
      let w = e;
      if (!k.hop && Math.abs(l1 - l0) > 0.5) w = clamp((1 / s - 1 / a.s) / (1 / b.s - 1 / a.s));
      const lerp = (x: number, y: number, u: number) => x + (y - x) * u;
      const ra = a.reach ?? 0, rb = b.reach ?? 0;
      return { fx: lerp(a.fx, b.fx, w), fy: lerp(a.fy, b.fy, w), s, rx: lerp(a.rx, b.rx, e), rz: lerp(a.rz, b.rz, e), ry: lerp(a.ry, b.ry, e),
        reach: a.reach || b.reach ? lerp(ra || rb, rb || ra, e) : undefined };
    }
    cur = k;
  }
  return drifted(cur, T - cur.t);
}
export function evAt(T: number, ev: Ev[], name: string, def = 0) {
  let v = def;
  for (const e of ev) {
    if (e.name !== name) continue;
    if (T < e.t) break;
    const p = ease(clamp((T - e.t) / (e.dur ?? 0.5)));
    v = v + (e.to - v) * p;
  }
  return v;
}

// project a world point through the camera (the same maths as Stage3D's CSS transform)
export function project(cam: Cam, x: number, y: number, z = 0): [number, number, number] {
  const r = (d: number) => (d * Math.PI) / 180;
  let px = x - cam.fx, py = y - cam.fy, pz = z;
  const cz = Math.cos(r(cam.rz)), sz = Math.sin(r(cam.rz));
  [px, py] = [px * cz - py * sz, px * sz + py * cz];
  const cx = Math.cos(r(cam.rx)), sx = Math.sin(r(cam.rx));
  [py, pz] = [py * cx - pz * sx, py * sx + pz * cx];
  px *= cam.s; py *= cam.s; pz *= cam.s;
  const ry = r(cam.ry ?? 0);
  [px, pz] = [px * Math.cos(ry) + pz * Math.sin(ry), -px * Math.sin(ry) + pz * Math.cos(ry)];
  const d = cam.persp ?? 2200, k = d / (d - pz);
  return [(cam.cx ?? 540) + px * k, (cam.cy ?? 900) + py * k, k];
}

// level of detail: only what is near the focus is drawn, and nothing reaches toward the camera past `reach` (a part of
// a layer behind the eye blanks the whole frame in the render browser); a cropped copy of a large drawing replaces the
// whole drawing when the camera is close.
type Crop = { fx: number; fy: number; nx: number; ny: number; R: number; far: number; near: number; on: boolean };
function makeCrop(p: Pose): Crop {
  const a = (p.rz * Math.PI) / 180, nx = Math.sin(a), ny = Math.cos(a);
  const cosx = Math.max(0.35, Math.cos((p.rx * Math.PI) / 180));
  const near = p.reach ?? 640 / (p.s * cosx);
  const R = 1500 / p.s, far = 3400 / (p.s * cosx);
  return { fx: p.fx, fy: p.fy, nx, ny, R, far, near, on: p.s > 1.25 };
}
const visIn = (c: Crop, loose = false) => (x: number, y: number, w: number, h: number) => {
  if (!c.on) return true;
  let vmin = 1e9, vmax = -1e9, umin = 1e9, umax = -1e9;
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    const dx = px - c.fx, dy = py - c.fy, v = dx * c.nx + dy * c.ny, u = dx * c.ny - dy * c.nx;
    vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); umin = Math.min(umin, u); umax = Math.max(umax, u);
  }
  return vmax > -c.far && vmin < c.near && umax > -c.R && umin < c.R && (loose || vmax < c.near * 1.15 + 6);
};
// a large flat drawing, cut to the camera's neighbourhood: an oriented rectangle (across R, far side `far`, near side
// `near`), its edges fading out so the cut never shows as a line
const ArtLeaf: React.FC<{ c: Crop; x: number; y: number; w: number; h: number; z?: number; children: React.ReactNode }> = ({ c, x, y, w, h, z = 0, children }) => {
  if (!c.on) return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: `translateZ(${z}px)` }}>
      <svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0 }}>{children}</svg>
    </div>
  );
  const W = 2 * c.R, H = c.far + c.near;
  const deg = (Math.atan2(c.nx, c.ny) * 180) / Math.PI; // the rotation that brings +y onto the near direction
  const fade = `linear-gradient(to right, transparent 0, #000 12%, #000 88%, transparent 100%), linear-gradient(to bottom, transparent 0, #000 10%, #000 92%, transparent 100%)`;
  return (
    <div style={{ position: "absolute", left: c.fx, top: c.fy, width: 0, height: 0, transform: `translateZ(${z}px) rotateZ(${-deg}deg)` }}>
      <div style={{ position: "absolute", left: -c.R, top: -c.far, width: W, height: H, overflow: "hidden", WebkitMaskImage: fade, WebkitMaskComposite: "source-in", maskImage: fade, maskComposite: "intersect" as any }}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
          <g transform={`translate(${c.R} ${c.far}) rotate(${deg}) translate(${-c.fx} ${-c.fy})`}>{children}</g>
        </svg>
      </div>
    </div>
  );
};

// the MacBook's insides (drawn in code from the refs.md "MacBook Pro 14" teardown references): the aluminium bottom
// case, the logic board across the top with the M5 package, the six-cell battery below, speakers at both ends, one fan
const MacInside: React.FC<{ t: number }> = ({ t }) => {
  const x0 = MACW.x - (LAP.mac.W * LS) / 2 + 8, y0 = MACW.y - (LAP.mac.D * LS) / 2 + 8, w = LAP.mac.W * LS - 16, h = LAP.mac.D * LS - 16;
  const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
  return (
    <g>
      <defs>
        <linearGradient id="jm-al" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3A3E45" /><stop offset="100%" stopColor="#24272C" /></linearGradient>
        <linearGradient id="jm-pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#123526" /><stop offset="100%" stopColor="#0A1E15" /></linearGradient>
        <linearGradient id="jm-bat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#202227" /><stop offset="100%" stopColor="#141518" /></linearGradient>
      </defs>
      <rect x={x0} y={y0} width={w} height={h} rx={26} fill="url(#jm-al)" stroke="#5A5F67" strokeWidth={2} />
      {/* logic board across the top, the package sits in its middle */}
      <rect x={MACW.x - 330} y={y0 + 40} width={590} height={230} rx={14} fill="url(#jm-pcb)" stroke="#04100A" strokeWidth={2} />
      {[...Array(60)].map((_, i) => <path key={i} d={`M ${MACW.x - 320 + rnd(i) * 540} ${y0 + 50 + rnd(i + 7) * 210} h ${20 + rnd(i + 3) * 70} l 9 9 h ${10 + rnd(i + 5) * 40}`} fill="none" stroke="#B87333" strokeWidth={1} opacity={0.3} />)}
      {[...Array(90)].map((_, i) => <rect key={`s${i}`} x={MACW.x - 320 + rnd(i + 40) * 570} y={y0 + 48 + rnd(i + 80) * 214} width={rnd(i) > 0.5 ? 5 : 3} height={rnd(i) > 0.5 ? 3 : 5} fill={i % 3 ? "#7F6E52" : "#A7ACB4"} />)}
      {[["U1000", -300, 70], ["J3100", 180, 255], ["U8100", 170, 90]].map(([s, dx, dy]: any) => <text key={s} x={MACW.x + dx} y={y0 + dy} fontSize={9} fill="#E8EEF0" opacity={0.55} fontFamily="'DejaVu Sans Mono', monospace">{s}</text>)}
      {/* the fan, right of the board */}
      <circle cx={MACW.x + 340} cy={y0 + 150} r={66} fill="#111316" stroke="#4A4F57" strokeWidth={2} />
      {[...Array(28)].map((_, i) => { const a = (i / 28) * Math.PI * 2 + t / 40; return <path key={i} d={`M ${MACW.x + 340 + Math.cos(a) * 22} ${y0 + 150 + Math.sin(a) * 22} Q ${MACW.x + 340 + Math.cos(a + 0.3) * 45} ${y0 + 150 + Math.sin(a + 0.3) * 45} ${MACW.x + 340 + Math.cos(a + 0.5) * 62} ${y0 + 150 + Math.sin(a + 0.5) * 62}`} stroke="#2B2F35" strokeWidth={4} fill="none" />; })}
      <circle cx={MACW.x + 340} cy={y0 + 150} r={22} fill="#2A2D33" />
      {/* battery: six cells under the trackpad area */}
      {[...Array(6)].map((_, i) => <g key={i}><rect x={MACW.x - 400 + (i % 3) * 268} y={y0 + 300 + Math.floor(i / 3) * 140} width={258} height={130} rx={8} fill="url(#jm-bat)" stroke="#3A3E45" />
        <text x={MACW.x - 400 + (i % 3) * 268 + 129} y={y0 + 300 + Math.floor(i / 3) * 140 + 70} fontSize={10} fill="#6E737B" textAnchor="middle" fontFamily="Inter, sans-serif" letterSpacing={2}>Li-ion Polymer</text></g>)}
      {/* speakers at both ends */}
      {[-1, 1].map((d) => <rect key={d} x={MACW.x + d * 440 - 24} y={y0 + 40} width={48} height={420} rx={12} fill="#1A1C20" stroke="#3A3E45" />)}
      {[[x0 + 18, y0 + 18], [x0 + w - 18, y0 + 18], [x0 + 18, y0 + h - 18], [x0 + w - 18, y0 + h - 18]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={7} fill="#B9BEC6" /><path d={`M ${x - 4} ${y} h 8 M ${x} ${y - 4} v 8`} stroke="#4A4F57" strokeWidth={1.6} /></g>)}
    </g>
  );
};

const LapJ: React.FC<{ L: any; mode: string; f: number; t0: number; winAt: number; at: { x: number; y: number }; deck: number; lidOp: number }> = ({ L, at, deck, lidOp, ...pp }) => (
  <div style={{ ...P3, left: at.x, top: at.y, width: 0, height: 0, transform: `scale3d(${LS}, ${LS}, ${LS})` }}>
    {deck < 0.5 && <div style={{ ...P3, left: 0, top: 0, transform: "scale3d(1, 1, -1)" }}><Laptop3D L={L} {...pp} ghost={0.1} /></div>}
    <Laptop3D L={L} {...pp} deck={deck} lidOp={lidOp} />
  </div>
);

export const Journey: React.FC<{ P: any; T: number; f: number; style: any }> = ({ P, T, f }) => {
  const J = P.journey;
  const pose = camAt(T, J.keys);
  const crop = makeCrop(pose);
  const vis = visIn(crop);
  const q = (name: string, def = 0) => evAt(T, J.ev, name, def);
  // perspective: the eye stays behind everything drawn (see makeCrop); things stand up to ~90 units off the plane
  const sx = Math.sin((pose.rx * Math.PI) / 180), cxz = Math.cos((pose.rx * Math.PI) / 180);
  const lapsOn = pose.s < 2.05;
  let reachW = 0;
  for (const [x, y, z] of [[-1010, 560, 0], [1060, 560, 0], [-1010, 1250, 0], [1060, 1250, 0], [-1010, 520, lapsOn ? 640 : 90], [1060, 520, lapsOn ? 640 : 90]]) {
    reachW = Math.max(reachW, ((x - pose.fx) * crop.nx + (y - pose.fy) * crop.ny) * sx + z * cxz);
  }
  const reach = crop.on && !lapsOn ? Math.min(reachW, crop.near * 1.15 * sx + 95 * cxz) : reachW;
  const persp = Math.max(1700, pose.s * reach * 1.3);
  const cam: Cam = { fx: pose.fx, fy: pose.fy, s: pose.s, rx: pose.rx, rz: pose.rz, ry: pose.ry, cx: P.cx ?? 540, cy: P.cy ?? 900, persp };

  const L = J.laptops;
  const bars = T >= (L.barsAt ?? 1e9);
  const mode = bars ? "bars" : "race";
  const go = Math.round((L.go ?? 0.3) * 30);
  const mac = bars ? L.macBars : L.mac, pc = bars ? L.pcBars : L.pc;
  const winAt = bars ? 1e9 : go + (L.mac.finish ?? 44);
  const macDeck = q("macDeck"), pcDeck = q("pcDeck"), macLid = 1 - q("macLidOff"), pcLid = 1 - q("pcLidOff");
  const bq: Record<string, number> = {};
  for (const n of ["lift", "cpu", "gpu", "ram", "think", "tower", "lockers", "shelves", "hall", "narrow", "travel", "copy", "heat", "macro",
    "cpuLit", "gpuLit", "ramLit", "gpuRise", "ramRise", "hoCpu", "hoGpu", "hoRam"]) bq[n] = q(n, n === "lift" ? 1 : 0);
  const pq: Record<string, number> = {};
  for (const n of ["shared", "die", "table", "read", "gone", "hiCpu", "hiGpu", "hiMem", "pmacro"]) pq[n] = q(n);
  pq.rise = 1;
  const ring = q("ring");
  const near = visIn(crop, true);
  const nearPc = near(40, 550, 1000, 700), nearMac = near(MACW.x - 470, 560, 940, 640);
  const pkgBox = [pkgW(PK.x0, PK.y0), pkgW(PK.x0 + PKG.len, PK.y0 + PK.th)];

  // screen overlays: logo badges over the laptops on the wide shots, small part callouts on the close ones
  const wide = clamp((0.75 - pose.s) / 0.12);
  const lapScreen = (at: { x: number; y: number }, kind: "mac" | "pc") => {
    const g = LAP[kind];
    const lean = (g.lean * Math.PI) / 180;
    const top = project(cam, at.x, at.y + (-g.D / 2 - g.LH * Math.sin(lean)) * LS, (g.Tb + g.LH * Math.cos(lean)) * LS);
    const front = project(cam, at.x, at.y + (g.D / 2) * LS, 0);
    return { top, front };
  };
  const ms = lapScreen(MACW, "mac"), ps = lapScreen(PCW, "pc");

  return (
    <>
      <Stage3D cam={cam}>
        {/* the PC: its board inside the base (shown once the deck lifts), then the laptop around it */}
        {nearPc && pcDeck > 0.001 && <div style={{ ...P3, left: 0, top: 0, transform: "translateZ(1px)" }}>
          <BoardContent q={bq} t={f} vis={vis} tray={<ArtLeaf c={crop} x={40} y={550} w={1000} h={700}><BoardArt t={f} lift={1} /></ArtLeaf>} />
        </div>}
        {lapsOn && <LapJ L={pc} mode={mode} f={f} t0={go} winAt={winAt} at={PCW} deck={pcDeck} lidOp={pcLid} />}
        {/* the MacBook: its logic board and the M5 package inside */}
        {nearMac && macDeck > 0.001 && <div style={{ ...P3, left: 0, top: 0, transform: "translateZ(1px)" }}>
          <ArtLeaf c={crop} x={MACW.x - 470} y={560} w={940} h={640}><MacInside t={f} /></ArtLeaf>
          {vis(pkgBox[0][0], pkgBox[0][1], pkgBox[1][0] - pkgBox[0][0], pkgBox[1][1] - pkgBox[0][1]) &&
            <div style={{ ...P3, left: 0, top: 0, transformOrigin: "0 0", transform: `translate3d(${M5.x - PKG.cx * M5.k}px, ${M5.y - PKG.cy * M5.k}px, 0.5px) scale3d(${M5.k}, ${M5.k}, ${M5.k})` }}>
              <PkgContent q={pq} t={f} ring={ring} />
              {pq.pmacro > 0.01 && <MacroChipTop x={PK.L.x} y={PK.L.y} z={38.2} w={PK.L.w} h={PK.L.h} t={f} detail={pq.pmacro} lines={["LPDDR5X  128Gb", "Z5T 2534  x64", "FBGA \u00b7 QW"]} />}
            </div>}
        </div>}
        {lapsOn && <LapJ L={mac} mode={mode} f={f} t0={go} winAt={winAt} at={MACW} deck={macDeck} lidOp={macLid} />}
      </Stage3D>
      {/* logo badges and the 16 GB / 32 GB labels, pinned to the laptops on the wide shots */}
      {wide > 0.01 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: wide }}>
        {[[mac, ms], [pc, ps]].map(([Lx, sp]: any, i) => <React.Fragment key={i}>
          {!bars && <ChipBadge L={Lx} x={sp.top[0]} y={Math.max(470, sp.top[1] - 110)} toY={sp.top[1] + 30} f={100} />}
          <LaptopLabel L={Lx} mode={mode} x={sp.front[0]} y={Math.min(1300, sp.front[1] + 26)} f={100} />
        </React.Fragment>)}
      </div>}
      {/* camera look: a vignette always, and on macro shots a soft blur toward the frame edges (a fake depth of field) */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 75% 50% at 50% 47%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
      {/* the top of the stage fades to black, so captions and part labels sit on a dark ground */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 700, background: "linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.8) 38%, rgba(0,0,0,0.45) 70%, rgba(0,0,0,0) 100%)" }} />
      {pose.s > 7 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, backdropFilter: `blur(${(7 * clamp((pose.s - 7) / 8)).toFixed(1)}px)`,
        WebkitMaskImage: "radial-gradient(ellipse 62% 30% at 50% 47%, transparent 50%, #000 100%)", maskImage: "radial-gradient(ellipse 62% 30% at 50% 47%, transparent 50%, #000 100%)" }} />}
      {/* part callouts: a ring dot on the part, a 1 px leader line, a small three-line label in open space */}
      {(J.labels || []).map((lb: Label, i: number) => {
        if (T < lb.t0 - 0.1 || T > lb.t1 + 0.4) return null;
        const a = clamp((T - lb.t0) / 0.25) * (1 - clamp((T - lb.t1) / 0.35));
        const [x, y] = project(cam, lb.at[0], lb.at[1], lb.at[2]);
        const side = lb.side ?? -1;
        const lw = 340, lh = 112;
        // the label sits in the open, darkened top of the stage (top-left, or top-right for side +1), the leader runs
        // from its bottom corner down to the ring on the part
        const lx = side < 0 ? 64 : 1080 - 150 - lw, ly = 500;
        const ln = (at: number | undefined) => at === undefined ? 1 : clamp((T - at) / 0.25);
        const col = lb.col || "#FFFFFF";
        const ex = side < 0 ? lx + 4 : lx + lw - 4, ey = ly + lh + 4;
        const draw = clamp((T - lb.t0) / 0.35);
        return (
          <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: a }}>
            <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
              <line x1={x} y1={y} x2={x + (ex - x) * draw} y2={y + (ey - y) * draw} stroke="rgba(255,255,255,0.7)" strokeWidth={1.6} />
              <circle cx={x} cy={y} r={9} fill="none" stroke={col} strokeWidth={2.4} />
              <circle cx={x} cy={y} r={3} fill={col} />
            </svg>
            <div style={{ position: "absolute", left: lx - 50, top: ly - 40, width: lw + 120, height: lh + 80, background: "radial-gradient(closest-side, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%)" }} />
            <div style={{ position: "absolute", left: lx, top: ly, width: lw, fontFamily: "Inter, 'DejaVu Sans', sans-serif", whiteSpace: "nowrap", textShadow: "0 2px 10px rgba(0,0,0,0.95)" }}>
              <div style={{ fontSize: 27, letterSpacing: "0.2em", fontWeight: 600, color: "#F4F5F7" }}>{lb.name}</div>
              {lb.model && <div style={{ fontSize: 23, color: "#A4AAB6", marginTop: 6, opacity: ln(lb.tm), transform: `translateY(${(1 - ln(lb.tm)) * 6}px)` }}>{lb.model}</div>}
              {lb.role && <div style={{ fontSize: 23, color: "#727986", marginTop: 4, opacity: ln(lb.tr), transform: `translateY(${(1 - ln(lb.tr)) * 6}px)` }}>{lb.role}</div>}
            </div>
          </div>
        );
      })}
    </>
  );
};
