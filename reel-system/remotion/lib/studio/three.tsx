import React from "react";
import { prog, easeOut, clamp } from "../anim";
import { Quad, sub, sweepStops, C, AppleLogo } from "./common";
import { Keyboard, Grille, ScreenUI, ROWS_MAC, ROWS_PC } from "./laptops";

// Real depth for the studio scene (round 9, owner "look at it again": every shot was flat and straight-on). CSS 3D in
// the render browser: a camera looks at a ground plane (the floor, a board, a package) from above at an angle; things on
// it are boxes with real side faces, standing cards (lockers, shelves, a lamp) and discs, all drawn in code.
//   Stage3D  camera: focus point (fx, fy) on the plane at screen (cx, cy), scale s, tilt rx (0 = straight down,
//            60 = a 30-degree look across the floor), orbit rz (degrees about the vertical axis), perspective.
//   Box3D    a block on the plane: top face (any content), four side faces with their own shading, optional `op`
//            (per-face opacity, used for floor reflections; opacity on a 3D group would flatten it).
//   Stand    an upright card standing on a line of the plane, facing the camera's front (+y).
//   Shadow   a soft contact / drop shadow on the plane.
//   Laptop3D a laptop built from blocks: base with keyboard deck, hinge, lid opened ~105 degrees with the screen UI.
// Nothing here uses filter/opacity/overflow on a 3D group (each would flatten it); effects live on leaf faces.
export type Cam = { fx: number; fy: number; s: number; rx: number; rz: number; cx?: number; cy?: number; persp?: number; ry?: number };

const P3: React.CSSProperties = { position: "absolute", transformStyle: "preserve-3d" };

export const Stage3D: React.FC<{ cam: Cam; children?: React.ReactNode }> = ({ cam, children }) => (
  <div style={{ position: "absolute", left: cam.cx ?? 540, top: cam.cy ?? 900, width: 0, height: 0, perspective: cam.persp ?? 2200, perspectiveOrigin: "0 0" }}>
    <div style={{ ...P3, left: 0, top: 0, width: 0, height: 0, transformOrigin: "0 0",
      transform: `rotateY(${cam.ry ?? 0}deg) scale3d(${cam.s}, ${cam.s}, ${cam.s}) rotateX(${cam.rx}deg) rotateZ(${cam.rz}deg) translate3d(${-cam.fx}px, ${-cam.fy}px, 0)` }}>
      {children}
    </div>
  </div>
);

export type Sides = { n?: string; s?: string; e?: string; w?: string };
export const Box3D: React.FC<{ x: number; y: number; w: number; d: number; h: number; z?: number; top?: React.ReactNode; topBg?: string; sides?: Sides; side?: string;
  front?: React.ReactNode; op?: number; radius?: number; rot?: number }> = ({ x, y, w, d, h, z = 0, top, topBg, sides = {}, side = "#222", front, op = 1, radius = 0, rot = 0 }) => (
  <div style={{ ...P3, left: x, top: y, width: w, height: d, transform: `translateZ(${z}px) rotateZ(${rot}deg)` }}>
    {/* north and west first, south and east last (the camera sees those) */}
    <div style={{ position: "absolute", left: 0, top: -h, width: w, height: h, transformOrigin: "50% 100%", transform: "rotateX(-90deg)", background: sides.n ?? side, opacity: op }} />
    <div style={{ position: "absolute", left: 0, top: 0, width: h, height: d, transformOrigin: "0 50%", transform: "rotateY(-90deg)", background: sides.w ?? side, opacity: op }} />
    <div style={{ position: "absolute", left: w, top: 0, width: h, height: d, transformOrigin: "0 50%", transform: "rotateY(-90deg)", background: sides.e ?? side, opacity: op }} />
    <div style={{ position: "absolute", left: 0, top: d - h, width: w, height: h, transformOrigin: "50% 100%", transform: "rotateX(-90deg)", background: sides.s ?? side, opacity: op, overflow: "hidden" }}>{front}</div>
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: d, transform: `translateZ(${h}px)`, background: topBg, borderRadius: radius, opacity: op, overflow: "hidden" }}>{top}</div>
  </div>
);

export const Stand: React.FC<{ x: number; y: number; w: number; h: number; z?: number; rot?: number; lean?: number; op?: number; children?: React.ReactNode }> = ({ x, y, w, h, z = 0, rot = 0, lean = 0, op = 1, children }) => (
  <div style={{ ...P3, left: x, top: y, width: 0, height: 0, transform: `translateZ(${z}px) rotateZ(${rot}deg)` }}>
    <div style={{ position: "absolute", left: -w / 2, top: -h, width: w, height: h, transformOrigin: "50% 100%", transform: `rotateX(${-90 + lean}deg)`, opacity: op }}>{children}</div>
  </div>
);

export const Shadow: React.FC<{ x: number; y: number; w: number; d: number; blur?: number; op?: number; r?: number | string; z?: number }> = ({ x, y, w, d, blur = 18, op = 0.8, r = 12, z = 0.5 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: d, borderRadius: r, background: "#000", opacity: op, filter: `blur(${blur}px)`, transform: `translateZ(${z}px)` }} />
);

// a disc (round table, fan hub): stacked rims, a top face
export const Disc: React.FC<{ x: number; y: number; r: number; h: number; z?: number; top?: React.ReactNode; topBg?: string; rim?: string; n?: number; op?: number }> = ({ x, y, r, h, z = 0, top, topBg, rim = "#7A5A1E", n = 10, op = 1 }) => (
  <div style={{ ...P3, left: x - r, top: y - r, width: 2 * r, height: 2 * r, transform: `translateZ(${z}px)` }}>
    {[...Array(n)].map((_, i) => <div key={i} style={{ position: "absolute", inset: 0, borderRadius: "50%", background: rim, opacity: op, transform: `translateZ(${(i * h) / n}px)` }} />)}
    <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: topBg, opacity: op, transform: `translateZ(${h}px)`, overflow: "hidden" }}>{top}</div>
  </div>
);

// ----------------------------------------------------------------------------------------------- laptops in 3D
// mac: a 14-inch MacBook Pro (refs.md "MacBook Pro 14"): thin silver slab, notch, speaker grilles, wide trackpad.
// pc:  a 16-inch gaming laptop (refs.md "Gaming laptop (RTX 5060 Laptop)"): dark gunmetal, twice as thick, an angular
//      hinge bar with rear vents, a backlit keyboard with number pad, a thin RGB strip along the front edge.
export const LAP = {
  mac: { W: 760, D: 520, Tb: 15, LH: 490, Tl: 8, lean: 14, metal: ["#F3F4F6", "#D5D8DD", "#AEB3BA", "#8F949C"] },
  pc: { W: 820, D: 570, Tb: 36, LH: 505, Tl: 15, lean: 16, metal: ["#5B616B", "#41464E", "#2C3036", "#1C1F23"] },
};
const rect = (x: number, y: number, w: number, h: number): Quad => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

const Deck: React.FC<{ kind: string; id: string; t: number }> = ({ kind, id, t }) => {
  const mac = kind === "mac";
  const { W, D, metal } = LAP[mac ? "mac" : "pc"];
  const [s0, s1, s2] = sweepStops(t + (mac ? 0 : 60), 170, 0.13);
  const well = mac ? rect(W * 0.085, D * 0.05, W * 0.83, D * 0.43) : rect(W * 0.04, D * 0.05, W * 0.92, D * 0.47);
  const pad = mac ? rect(W * 0.3, D * 0.55, W * 0.4, D * 0.4) : rect(W * 0.3, D * 0.6, W * 0.34, D * 0.35);
  return (
    <svg width={W} height={D} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id={`${id}-dk`} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0%" stopColor={metal[1]} /><stop offset="55%" stopColor={metal[0]} /><stop offset="100%" stopColor={metal[1]} /></linearGradient>
        <linearGradient id={`${id}-sw`} x1="0" y1="0" x2="1" y2="0.35"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={mac ? 0.35 : 0.16} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        <linearGradient id={`${id}-cap`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={mac ? "#1C1D20" : "#22252B"} /><stop offset="100%" stopColor={mac ? "#0E0F11" : "#121418"} /></linearGradient>
        <linearGradient id={`${id}-pad`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={mac ? "#DADDE2" : "#2E3238"} /><stop offset="100%" stopColor={mac ? "#C4C8CE" : "#24272C"} /></linearGradient>
        <filter id={`${id}-br`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.006" numOctaves={2} seed={7} /><feColorMatrix type="saturate" values="0" /></filter>
        <filter id={`${id}-kglow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={3} /></filter>
      </defs>
      <rect width={W} height={D} fill={`url(#${id}-dk)`} />
      <rect width={W} height={D} filter={`url(#${id}-br)`} opacity={mac ? 0.08 : 0.12} style={{ mixBlendMode: "overlay" }} />
      {!mac && [...Array(9)].map((_, k) => <path key={k} d={`M ${W * 0.02 + k * 7} ${D * 0.62} l 26 -26`} stroke="#15171A" strokeWidth={3} opacity={0.6} />)}
      <rect x={well[0][0]} y={well[0][1]} width={well[1][0] - well[0][0]} height={well[2][1] - well[0][1]} rx={6} fill="#050506" stroke={mac ? "#8C9097" : "#111"} strokeWidth={1.5} />
      {mac
        ? <Keyboard q={sub(well, 0.012, 0.03, 0.988, 0.975)} rows={ROWS_MAC} total={15} cap={`url(#${id}-cap)`} legend="#E9EBEF" id={id} />
        : <Keyboard q={sub(well, 0.01, 0.03, 0.99, 0.975)} rows={ROWS_PC} total={19} cap={`url(#${id}-cap)`} legend="#DFF3FF" glow="#7FD8FF" id={id} />}
      {mac && <><Grille q={rect(W * 0.03, D * 0.06, W * 0.04, D * 0.41)} cols={5} rows={30} fill="#6E737B" /><Grille q={rect(W * 0.93, D * 0.06, W * 0.04, D * 0.41)} cols={5} rows={30} fill="#6E737B" /></>}
      <rect x={pad[0][0]} y={pad[0][1]} width={pad[1][0] - pad[0][0]} height={pad[2][1] - pad[0][1]} rx={10} fill={`url(#${id}-pad)`} stroke={mac ? "#A3A8B0" : "#555B64"} strokeWidth={1.5} />
      <rect x={pad[0][0] + 4} y={pad[0][1] + 3} width={pad[1][0] - pad[0][0] - 8} height={6} rx={3} fill="#fff" opacity={mac ? 0.35 : 0.1} />
      {!mac && <><rect x={W * 0.75} y={D * 0.62} width={W * 0.2} height={8} rx={4} fill="#0D0E10" /><text x={W * 0.85} y={D * 0.7} fontSize={14} fill="#7D848F" textAnchor="middle" fontFamily="Inter, sans-serif" letterSpacing={3}>RTX</text></>}
      <rect width={W} height={D} fill={`url(#${id}-sw)`} />
      <rect x={1} y={1} width={W - 2} height={D - 2} fill="none" stroke="#fff" strokeOpacity={mac ? 0.55 : 0.18} strokeWidth={2} />
    </svg>
  );
};

const ScreenFace: React.FC<{ kind: string; L: any; mode: string; p: number; col: string; f: number; id: string }> = ({ kind, L, mode, p, col, f, id }) => {
  const mac = kind === "mac";
  const { W, LH, metal } = LAP[mac ? "mac" : "pc"];
  const m = mac ? { l: 14, t: 16, r: 14, b: 16 } : { l: 22, t: 26, r: 22, b: 46 };
  const sw = W - m.l - m.r, sh = LH - m.t - m.b;
  const [s0, s1, s2] = sweepStops(f + 20, 210, 0.2);
  return (
    <div style={{ position: "absolute", inset: 0, borderRadius: mac ? 16 : 6, background: `linear-gradient(90deg, ${metal[2]}, ${metal[0]} 50%, ${metal[2]})`, padding: 3, boxSizing: "border-box" }}>
      <div style={{ position: "absolute", inset: 3, borderRadius: mac ? 13 : 4, background: "linear-gradient(135deg, #1A1D22, #040506)" }} />
      <div style={{ position: "absolute", left: m.l, top: m.t, width: sw, height: sh, overflow: "hidden", background: "#000" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1280, height: 800, transformOrigin: "0 0", transform: `scale(${sw / 1280}, ${sh / 800})` }}>
          <ScreenUI kind={kind} mode={mode} L={L} p={p} col={col} f={f} />
        </div>
      </div>
      {mac && <div style={{ position: "absolute", left: W / 2 - 40, top: m.t - 1, width: 80, height: 15, background: "#030405", borderRadius: "0 0 8px 8px" }} />}
      <div style={{ position: "absolute", left: W / 2 - 3, top: mac ? 5 : 10, width: 6, height: 6, borderRadius: 3, background: "#17202C" }} />
      {!mac && <div style={{ position: "absolute", left: 0, right: 0, bottom: 14, textAlign: "center", color: "#5D646E", fontSize: 12, letterSpacing: 6, fontFamily: "Inter, sans-serif" }}>· · ·</div>}
      {/* glass glare: a soft diagonal sheen that drifts */}
      <svg width={W} height={LH} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs><linearGradient id={`${id}-gl`} x1="0" y1="0" x2="1" y2="0.7"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.1} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient></defs>
        <rect width={W} height={LH} fill={`url(#${id}-gl)`} />
      </svg>
    </div>
  );
};

// deck (journey): 0 = closed; rising to 1 lifts the keyboard deck off the base and fades it, so the board inside shows.
// lidOp fades the lid away when the camera goes inside.
export const Laptop3D: React.FC<{ L: any; mode: string; f: number; t0: number; winAt: number; ghost?: number; open?: number; deck?: number; lidOp?: number }> = ({ L, mode, f, t0, winAt, ghost, open = 1, deck = 0, lidOp = 1 }) => {
  const kind = L.kind || "mac", mac = kind === "mac";
  const g = LAP[mac ? "mac" : "pc"];
  const { W, D, Tb, LH, Tl, lean, metal } = g;
  const run = mode === "idle" ? 0 : Math.max(0, f - t0);
  const p = mode === "race" ? Math.min(1, run / Math.max(1, L.finish ?? 60)) : 0;
  const col = mode === "bars" ? (L.win ? C.green : "#E6EAF2") : L.win ? C.green : C.red;
  const op = ghost ?? 1;
  const id = `l3-${kind}${ghost ? "-g" : ""}`;
  const side = (a: string, b: string) => `linear-gradient(to bottom, ${a}, ${b})`;
  const rgb = !mac ? (
    // a thin RGB strip along the front lip, colour drifting
    <div style={{ position: "absolute", left: W * 0.08, right: W * 0.08, top: Tb * 0.42, height: 4, borderRadius: 2, boxShadow: "0 0 10px rgba(120,200,255,0.9)",
      background: `linear-gradient(90deg, hsl(${(f * 3) % 360},90%,60%), hsl(${(f * 3 + 120) % 360},90%,60%), hsl(${(f * 3 + 240) % 360},90%,60%), hsl(${(f * 3 + 360) % 360},90%,60%))` }} />
  ) : <div style={{ position: "absolute", left: W / 2 - 50, width: 100, top: 0, height: 6, borderRadius: "0 0 50px 50px", background: "#7C8188" }} />;
  const lidAngle = -(90 - lean) * open;
  return (
    <div style={{ ...P3, left: -W / 2, top: -D / 2, width: W, height: D }}>
      {!ghost && <Shadow x={-30} y={-40} w={W + 60} d={D + 70} blur={26} op={0.85} r={30} />}
      <Box3D x={0} y={0} w={W} d={D} h={Tb} op={op} top={deck > 0.001 ? undefined : <Deck kind={kind} id={id} t={f} />} topBg={deck > 0.001 ? "rgba(0,0,0,0)" : undefined}
        sides={{ s: side(metal[1], metal[3]), e: `linear-gradient(to right, ${metal[2]}, ${metal[3]})`, w: `linear-gradient(to right, ${metal[2]}, ${metal[3]})`, n: metal[3] }}
        front={rgb} />
      {deck > 0.001 && deck < 0.999 && !ghost && <div style={{ position: "absolute", left: 0, top: 0, width: W, height: D, opacity: 1 - deck * deck,
        transform: `translateZ(${Tb + 30 * deck}px) translateY(${-(D + 80) * deck * deck * (3 - 2 * deck)}px)` }}><Deck kind={kind} id={id} t={f} /></div>}
      {!mac && !ghost && (
        // the angular hinge bar with the rear vents
        <Box3D x={W * 0.06} y={-34} w={W * 0.88} d={40} h={Tb + 10} op={op} sides={{ s: "#15171A", n: "#0C0D0F", e: "#1F2226", w: "#1F2226" }}
          topBg={`repeating-linear-gradient(90deg, #26292E 0 10px, #0B0C0E 10px 16px)`} />
      )}
      {!ghost && lidOp > 0.01 && <div style={{ ...P3, left: 0, top: -LH, width: W, height: LH, transformOrigin: "50% 100%", transform: `translateZ(${mac ? Tb - 2 : Tb + 4}px) rotateX(${lidAngle}deg)` }}>
        <Box3D x={0} y={0} w={W} d={LH} h={Tl} op={op * lidOp} top={<ScreenFace kind={kind} L={L} mode={mode} p={p} col={col} f={f} id={id} />}
          sides={{ s: metal[2], n: metal[1], e: metal[2], w: metal[2] }} />
      </div>}
    </div>
  );
};

// a whole laptop with its floor reflection, standing on the floor at (x, y), turned rz degrees
export const LaptopOnFloor: React.FC<{ L: any; mode: string; f: number; t0: number; winAt: number }> = (pp) => {
  const { L, f, winAt, mode } = pp;
  const rz = L.rz ?? 0;
  const glow = L.win && mode === "race" ? prog(f, winAt, 10, easeOut) : 0;
  const col = mode === "bars" ? (L.win ? C.green : "#E6EAF2") : L.win ? C.green : C.red;
  const pop = L.win && mode === "race" ? 1 + 0.035 * Math.sin(clamp((f - winAt) / 10) * Math.PI) : 1;
  return (
    <div style={{ ...P3, left: L.fx ?? 0, top: L.fy ?? 0, width: 0, height: 0, transform: `rotateZ(${rz}deg) scale3d(${pop}, ${pop}, ${pop})` }}>
      {/* screen light on the floor */}
      <div style={{ position: "absolute", left: -500, top: -520, width: 1000, height: 900, borderRadius: "50%", background: col, opacity: 0.10 + 0.18 * glow, filter: "blur(110px)", transform: "translateZ(0.2px)" }} />
      <div style={{ ...P3, left: 0, top: 0, transform: "scale3d(1, 1, -1)" }}><Laptop3D {...pp} ghost={0.1} /></div>
      <Laptop3D {...pp} />
    </div>
  );
};
