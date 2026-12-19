import React from "react";
import { clamp } from "../anim";
import { sweepStops } from "./common";
import { Stage3D, Box3D, Cam } from "./three";
import { project } from "./journey";
import { HiLeaf } from "./iso";
import { PartLabels } from "./touch";
import { Upright } from "./server";

// The USB world (why-usb-3-ports-are-blue, owner reference #8: "Use this to practice your detail look at every frame").
// The reference sets the bar, the shot types and the pacing only; this world is our own design, drawn in code from the
// refs.md references and the USB 3.0 specification (research.md). ONE world, ONE continuous camera, as in journey.tsx:
// a graphite-and-aluminium laptop on a walnut desk, seen from its left side (the side panel faces the camera, +y). Inside
// the base, under the keyboard deck, is the I/O board with the USB 3.0 Standard-A receptacle J1 at its front edge, the
// USB host controller U7, its 24 MHz crystal, ESD array, AC-coupling caps on the transmit pair, a polyfuse and ferrite
// on VBUS, test pads, stitching vias, silkscreen. In front of the laptop, a USB 3.0 cable lies on the desk; its cut end
// is shown magnified (the spec's cross-section: UTP pair, two foil-shielded pairs with drain wires, power, braid, jacket).
// A cutaway card shows an old USB 2.0 plug in the blue port (its blades reach the springs, never the front row).
// Real two-tier contact system (USB 3.0 spec 5.3.1.1): in the receptacle the five SuperSpeed blades sit toward the
// front, the four USB 2.0 springs toward the back. Pin 1 is on the left seen from the front.
//
// props.usb: { keys [{t, dur, fx, fy, fz, s, rx, rz, drift, spin}], ev [{t, name, to, dur}], labels (PartLabels),
//   pins [{t0, t1, pin, col?, side?}] (small pin tags: "VBUS 1"), flows [{t0, t1, path, dir, col, n, speed}],
//   readouts [{t0, t1, x, y, label, from, to, dec, unit, sub, run, col}], tags [{t0, t1, text}], swap [{t, ...}] }
// World units: px, 6 px per mm. Desk plane z = 0; the side panel stands at y = SIDE_Y.

export const MM = 6;
export const SIDE_Y = 1000;
export const LAP = { x0: -260, x1: 1520, y0: 60, TB: 108 };
export const J1 = { x: 520, y0: 895, y1: SIDE_Y, w: 90 };            // the receptacle on the board (front edge flush with the panel)
export const BZ = 16;                                                  // board top surface height
export const PORTS = { hdmi: 150, usb2: 330, usb3: 520, usbc: 690, jack: 815, yellow: 1080, red: 1220, led: 1345 };
export const PORT_Z = 34;                                              // port opening centre height on the panel
export const HL = { usb2: "#FFE2A6", ss: "#7CC4FF", vbus: "#FF5B5B", gnd: "#D9DEE6", data: "#22D3EE", tx: "#FF9F43", rx: "#B38CFF", drain: "#E8ECF2", blue: "#005EB8" };
// pin x positions (seen from the front, pin 1 on the left): USB 2.0 springs at the back, SuperSpeed blades at the front
export const PIN_X: Record<number, number> = { 1: J1.x - 21, 2: J1.x - 7, 3: J1.x + 7, 4: J1.x + 21, 9: J1.x - 24, 8: J1.x - 12, 7: J1.x, 6: J1.x + 12, 5: J1.x + 24 };
export const PIN_NAME: Record<number, string> = { 1: "VBUS", 2: "D-", 3: "D+", 4: "GND", 5: "SSRX-", 6: "SSRX+", 7: "GND_DRAIN", 8: "SSTX-", 9: "SSTX+" };
export const pinAt = (p: number): [number, number, number] => (p <= 4 ? [PIN_X[p], 926, BZ + 22] : [PIN_X[p], 978, BZ + 22]);
export const CABLE = { x: 520, y0: 1130, y1: 1560, end: [520, 1640] as [number, number] };
export const XSEC = { x: 520, y: 1660, z: 40, d: 330 };                // the magnified cross-section (upright disc)
export const CUT = { x: 520, y: 1180, z: 150, w: 760, h: 360 };       // the cutaway card
export const PHONE = { x: 1270, y: 1290, w: 270, h: 560 };            // a phone lying on the desk

const P3: React.CSSProperties = { position: "absolute", transformStyle: "preserve-3d" };
const sans = "Inter, 'DejaVu Sans', sans-serif";
const mono = "'DejaVu Sans Mono', monospace";
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };

// ------------------------------------------------------------------------------------------------ camera
type Key = { t: number; dur?: number; fx: number; fy: number; fz?: number; s: number; rx: number; rz: number; drift?: number; spin?: number; hop?: number };
type Pose = { fx: number; fy: number; fz: number; s: number; rx: number; rz: number; blur: number };
const drifted = (k: Key, dt: number): Pose => ({ fx: k.fx, fy: k.fy, fz: k.fz ?? 0, s: k.s * (1 + (k.drift ?? 0.015) * dt), rx: k.rx, rz: k.rz + (k.spin ?? 0.3) * dt, blur: 0 });
// eased moves that land on word times (journey.tsx camAt), plus a focus height fz and a motion-blur amount for whips
export function usbCam(T: number, keys: Key[]): Pose {
  let cur = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i], dur = k.dur ?? 1, st = k.t - dur;
    if (T < st) break;
    const a = drifted(cur, st - cur.t);
    if (T < k.t) {
      const u = clamp((T - st) / dur), e = ease(u);
      const l0 = Math.log(a.s), l1 = Math.log(k.s);
      const s = Math.exp(l0 + (l1 - l0) * e - Math.log(k.hop ?? 1) * Math.sin(Math.PI * e));
      let w = e;
      if (!k.hop && Math.abs(l1 - l0) > 0.5) w = clamp((1 / s - 1 / a.s) / (1 / k.s - 1 / a.s));
      const L = (x: number, y: number, v: number) => x + (y - x) * v;
      // speed of the move (for the whip blur): screen px per frame, roughly
      const speed = Math.hypot(k.fx - a.fx, k.fy - a.fy) * Math.sqrt(s * Math.min(a.s, k.s)) / (dur * 30) * (1.5 * Math.sin(Math.PI * u));
      return { fx: L(a.fx, k.fx, w), fy: L(a.fy, k.fy, w), fz: L(a.fz, k.fz ?? 0, e), s, rx: L(a.rx, k.rx, e), rz: L(a.rz, k.rz, e), blur: clamp(speed / 60) };
    }
    cur = k;
  }
  return drifted(cur, T - cur.t);
}
type Ev = { t: number; name: string; to: number; dur?: number };
const evAt = (T: number, ev: Ev[], name: string, def = 0) => {
  let v = def;
  for (const e of ev) {
    if (e.name !== name) continue;
    if (T < e.t) break;
    v = v + (e.to - v) * ease(clamp((T - e.t) / (e.dur ?? 0.5)));
  }
  return v;
};

// ------------------------------------------------------------------------------------------------ the walnut desk
// refs.md "walnut desk": long straight grain along x, darker flecks, a soft key-light pool, a satin sheen
const DeskArt: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => {
  const lines: React.ReactNode[] = [];
  for (let k = 0; k < 120; k++) {
    const yy = y + ((k * 37) % h) + rnd(k) * 9, a = 0.05 + rnd(k + 3) * 0.12;
    const d = `M ${x} ${yy} C ${x + w * 0.3} ${yy + 6 * Math.sin(k)} ${x + w * 0.6} ${yy - 8 * Math.cos(k * 1.7)} ${x + w} ${yy + 4 * Math.sin(k * 0.6)}`;
    lines.push(<path key={k} d={d} stroke={k % 3 ? "#2A170C" : "#6B4128"} strokeWidth={1 + rnd(k + 7) * 3.5} opacity={a} fill="none" />);
  }
  return (
    <svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id="wd-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B2416" /><stop offset="50%" stopColor="#4A2D1B" /><stop offset="100%" stopColor="#2E1B10" /></linearGradient>
        <radialGradient id="wd-key" cx="0.5" cy="0.45" r="0.55"><stop offset="0%" stopColor="#FFE3C2" stopOpacity={0.22} /><stop offset="100%" stopColor="#000" stopOpacity={0} /></radialGradient>
        <filter id="wd-n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0035 0.09" numOctaves={3} seed={4} /><feColorMatrix values="0 0 0 0 0.16  0 0 0 0 0.08  0 0 0 0 0.03  0 0 0 0.55 0" /></filter>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill="url(#wd-b)" />
      <rect x={x} y={y} width={w} height={h} filter="url(#wd-n)" />
      {lines}
      <rect x={x} y={y} width={w} height={h} fill="url(#wd-key)" />
    </svg>
  );
};

// ------------------------------------------------------------------------------------------------ the side panel
// refs.md "laptop side ports": bead-blasted aluminium, a polished chamfer along the top edge, darker lower curve, port
// cut-outs with a bright machined rim; HDMI, USB-A (black insert = USB 2.0), USB-A (blue insert = USB 3.0), USB-C,
// 3.5 mm jack, vent slots, two charging ports (yellow, red) with a battery-bolt icon, a sleep LED with a moon icon
const PW = 1400, NS = 28;
const PortA: React.FC<{ x: number; insert: string; glow: number; contacts: number; t: number; id: string }> = ({ x, insert, glow, contacts, t, id }) => {
  const w = 84, h = 40, y = PORT_Z + 0, top = 108 - y - h / 2;
  return (
    <g transform={`translate(${x - w / 2} ${top})`}>
      <rect x={-3} y={-3} width={w + 6} height={h + 6} rx={5} fill="#E9ECF0" opacity={0.8} />
      <rect x={0} y={0} width={w} height={h} rx={3.5} fill="#07080A" />
      {/* steel shell inner walls with two retention dimples */}
      <rect x={2} y={2} width={w - 4} height={h - 4} rx={2.5} fill="none" stroke="#9AA2AC" strokeWidth={1.6} />
      {[0.28, 0.72].map((u, k) => <rect key={k} x={w * u - 5} y={3} width={10} height={3} rx={1.5} fill="#C9CED6" />)}
      {[0.28, 0.72].map((u, k) => <rect key={`b${k}`} x={w * u - 5} y={h - 6} width={10} height={3} rx={1.5} fill="#C9CED6" />)}
      {/* the tongue (upper half) and its front face */}
      <rect x={7} y={7} width={w - 14} height={15} rx={1.5} fill={insert} />
      <rect x={7} y={7} width={w - 14} height={4} rx={1.5} fill="#fff" opacity={0.18} />
      {glow > 0.01 && <rect x={1} y={1} width={w - 2} height={h - 2} rx={3} fill={insert} opacity={0.55 * glow} filter={`url(#${id}g)`} />}
      {[...Array(contacts)].map((_, k) => <rect key={k} x={w / 2 - ((contacts - 1) / 2) * 13 + k * 13 - 3} y={22} width={6} height={2.4} fill="#D8B35A" />)}
    </g>
  );
};
const PanelArt: React.FC<{ t: number; glow: number; yellow: number; led: number; id: string }> = ({ t, glow, yellow, led, id }) => {
  const [s0, s1, s2] = sweepStops(t, 210, 0.16);
  return (
    <>
      <defs>
        <linearGradient id={`${id}al`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F2F4F7" /><stop offset="6%" stopColor="#BFC5CD" /><stop offset="45%" stopColor="#9EA5AE" /><stop offset="80%" stopColor="#7C838C" /><stop offset="100%" stopColor="#3D4248" /></linearGradient>
        <linearGradient id={`${id}sw`} x1="0" y1="0" x2="1" y2="0.2"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.22} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        <filter id={`${id}g`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={7} /></filter>
        <filter id={`${id}n`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves={2} seed={3} /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.12 0" /></filter>
      </defs>
      <rect x={0} y={0} width={PW} height={108} rx={10} fill={`url(#${id}al)`} />
      <rect x={0} y={0} width={PW} height={108} rx={10} filter={`url(#${id}n)`} />
      <rect x={6} y={2} width={PW - 12} height={2.2} rx={1} fill="#fff" opacity={0.85} />
      <rect x={0} y={0} width={PW} height={108} rx={10} fill={`url(#${id}sw)`} />
      {/* the deck seam (top case / bottom case) */}
      <rect x={10} y={62} width={PW - 20} height={1.2} fill="#596069" opacity={0.7} />
      {/* HDMI: a tapered opening with its 19-pin tongue */}
      <g transform={`translate(${PORTS.hdmi - 45} 60)`}>
        <path d="M -3 -3 L 93 -3 L 93 20 L 84 30 L 6 30 L -3 20 Z" fill="#E9ECF0" opacity={0.8} />
        <path d="M 0 0 L 90 0 L 90 18 L 82 27 L 8 27 L 0 18 Z" fill="#07080A" />
        <rect x={12} y={8} width={66} height={7} fill="#1B1D21" />
        {[...Array(10)].map((_, k) => <rect key={k} x={15 + k * 6.4} y={9} width={3} height={2} fill="#C9A24E" />)}
        <text x={45} y={-10} textAnchor="middle" fontFamily={sans} fontSize={11} fontWeight={700} fill="#5B626B" letterSpacing="0.1em">HDMI</text>
      </g>
      <PortA x={PORTS.usb2} insert="#16181C" glow={0} contacts={4} t={t} id={id} />
      <PortA x={PORTS.usb3} insert={HL.blue} glow={glow} contacts={5} t={t} id={id} />
      {/* USB-C: a pill with its mid-plate */}
      <g transform={`translate(${PORTS.usbc - 27} 64)`}>
        <rect x={-3} y={-3} width={60} height={26} rx={13} fill="#E9ECF0" opacity={0.8} />
        <rect x={0} y={0} width={54} height={20} rx={10} fill="#07080A" />
        <rect x={9} y={8} width={36} height={4.5} rx={1.5} fill="#2A2D33" />
        {[...Array(12)].map((_, k) => <rect key={k} x={11 + k * 2.8} y={8.8} width={1.4} height={3} fill="#C9A24E" />)}
      </g>
      {/* 3.5 mm jack with a headset icon */}
      <g transform={`translate(${PORTS.jack} 74)`}>
        <circle r={14} fill="#E9ECF0" opacity={0.8} /><circle r={11.5} fill="#07080A" /><circle r={7} fill="#15171A" />
        <path d="M -9 -28 a 9 9 0 0 1 18 0" fill="none" stroke="#596069" strokeWidth={2} /><rect x={-11} y={-28} width={4} height={6} rx={1} fill="#596069" /><rect x={7} y={-28} width={4} height={6} rx={1} fill="#596069" />
      </g>
      {/* vent slots */}
      {[...Array(9)].map((_, k) => <rect key={k} x={890 + k * 14} y={34} width={7} height={46} rx={3.5} fill="#1A1C20" />)}
      {/* charging ports: yellow and red inserts (a maker's convention), battery-bolt icons */}
      <PortA x={PORTS.yellow} insert="#F2C230" glow={yellow} contacts={4} t={t} id={id} />
      <PortA x={PORTS.red} insert="#D8323C" glow={yellow} contacts={5} t={t} id={id} />
      {[PORTS.yellow, PORTS.red].map((x, k) => <g key={k} transform={`translate(${x + 54} 38)`}>
        <rect x={0} y={4} width={14} height={22} rx={2} fill="none" stroke="#596069" strokeWidth={1.8} /><rect x={4} y={1} width={6} height={3} fill="#596069" />
        <path d="M 8 8 L 4 16 L 8 16 L 6 23 L 11 13 L 7 13 Z" fill="#596069" /></g>)}
      {/* sleep LED and moon */}
      <circle cx={PORTS.led} cy={56} r={4} fill="#FFE8B0" opacity={0.25 + 0.75 * led} />
      {led > 0.02 && <circle cx={PORTS.led} cy={56} r={11} fill="#FFE8B0" opacity={0.5 * led} filter={`url(#${id}g)`} />}
      <path d={`M ${PORTS.led - 4} 30 a 7 7 0 1 0 8 9 a 5.5 5.5 0 1 1 -8 -9 Z`} fill="#596069" />
      {/* a rubber foot below the corner */}
      <rect x={60} y={100} width={90} height={8} rx={4} fill="#111" /><rect x={PW - 150} y={100} width={90} height={8} rx={4} fill="#111" />
    </>
  );
};

// ------------------------------------------------------------------------------------------------ the port, face on (macro)
// the receptacle's mouth seen from just below the tongue (refs.md "USB 3.0 receptacle"): steel shell with retention
// tabs, the blue tongue, and on its underside the front row of five SuperSpeed blades and, deeper in, the four USB 2.0
// springs (USB 3.0 spec 5.3.1.1). lit*: 0..1 per pin.
const MouthArt: React.FC<{ lit: number[]; dataT: number; tx: number; rx: number; t: number; id: string }> = ({ lit, dataT, tx, rx, t, id }) => {
  const W = 120, H = 66;
  const bl = (p: number) => lit[p] ?? 0;
  const ssX = [9, 8, 7, 6, 5].map((p, k) => ({ p, x: 26 + k * 17 }));
  const usbX = [1, 2, 3, 4].map((p, k) => ({ p, x: 36 + k * 16 }));
  return (
    <>
      <defs>
        <linearGradient id={`${id}sh`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E8EBEF" /><stop offset="50%" stopColor="#8E959E" /><stop offset="100%" stopColor="#C6CBD2" /></linearGradient>
        <linearGradient id={`${id}cv`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#000" /><stop offset="100%" stopColor="#14171B" /></linearGradient>
        <linearGradient id={`${id}tg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2F86E8" /><stop offset="40%" stopColor={HL.blue} /><stop offset="100%" stopColor="#003E7E" /></linearGradient>
        <linearGradient id={`${id}ug`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#002E5E" /><stop offset="100%" stopColor="#004A96" /></linearGradient>
        <linearGradient id={`${id}au`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#8A6A26" /><stop offset="45%" stopColor="#F6D27A" /><stop offset="100%" stopColor="#9C7A30" /></linearGradient>
        <filter id={`${id}gl`} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={2.2} /></filter>
      </defs>
      {/* panel around the opening */}
      <rect x={6} y={8} width={W - 12} height={H - 16} rx={4} fill="#E9ECF0" opacity={0.85} />
      {/* shell */}
      <rect x={8} y={10} width={W - 16} height={H - 20} rx={3} fill={`url(#${id}sh)`} />
      <rect x={10.5} y={12.5} width={W - 21} height={H - 25} rx={2} fill={`url(#${id}cv)`} />
      {[0.25, 0.5, 0.75].map((u, k) => <path key={k} d={`M ${W * u - 6} 12.5 L ${W * u + 6} 12.5 L ${W * u + 4} 17 L ${W * u - 4} 17 Z`} fill="#B9BFC7" />)}
      {[0.3, 0.7].map((u, k) => <path key={`b${k}`} d={`M ${W * u - 6} ${H - 12.5} L ${W * u + 6} ${H - 12.5} L ${W * u + 4} ${H - 17} L ${W * u - 4} ${H - 17} Z`} fill="#B9BFC7" />)}
      {/* tongue front face */}
      <rect x={16} y={14} width={W - 32} height={9} rx={1.2} fill={`url(#${id}tg)`} />
      <rect x={16} y={14} width={W - 32} height={1.6} fill="#9CCBFF" opacity={0.6} />
      {/* underside, receding (drawn in perspective: the far edge is narrower) */}
      <path d={`M 16 23 L ${W - 16} 23 L ${W - 26} 38 L 26 38 Z`} fill={`url(#${id}ug)`} />
      {/* deep: the four USB 2.0 springs, bent down toward the plug */}
      {usbX.map(({ p, x }) => {
        const xx = 26 + (x - 26) * 0.86;
        return <g key={p}>
          <path d={`M ${xx - 2.2} 38 L ${xx + 2.2} 38 L ${xx + 2.6} 33 L ${xx - 2.6} 33 Z`} fill={`url(#${id}au)`} />
          <path d={`M ${xx - 1.8} 38 Q ${xx} 41.5 ${xx + 1.8} 38`} fill="#E6C46E" />
          {bl(p) > 0.01 && <circle cx={xx} cy={37} r={4} fill={p === 1 ? HL.vbus : p === 4 ? HL.gnd : p <= 3 ? HL.data : HL.usb2} opacity={bl(p)} filter={`url(#${id}gl)`} />}
        </g>;
      })}
      {/* front row: the five SuperSpeed blades near the mouth */}
      {ssX.map(({ p, x }) => {
        const c = p === 7 ? HL.drain : p >= 8 ? HL.tx : HL.rx;
        const lp = bl(p);
        return <g key={p}>
          <path d={`M ${x - 3.4} 23.5 L ${x + 3.4} 23.5 L ${x + 2.9} 30 L ${x - 2.9} 30 Z`} fill={`url(#${id}au)`} />
          <rect x={x - 3} y={23.6} width={6} height={1} fill="#FFF3C8" />
          {lp > 0.01 && <><path d={`M ${x - 3.4} 23.5 L ${x + 3.4} 23.5 L ${x + 2.9} 30 L ${x - 2.9} 30 Z`} fill={(tx > 0 || rx > 0) && p !== 7 ? c : "#EAF4FF"} opacity={0.85 * lp} />
            <circle cx={x} cy={27} r={5} fill={(tx > 0 || rx > 0) && p !== 7 ? c : HL.ss} opacity={0.9 * lp} filter={`url(#${id}gl)`} /></>}
        </g>;
      })}
      {/* data dashes on the blades: transmit runs out toward the mouth, receive runs in */}
      {[8, 9].map((p) => tx > 0.01 && [0, 1].map((k) => { const x = ssX.find((s) => s.p === p)!.x, u = ((dataT * 1.6 + k * 0.5) % 1); return <rect key={`t${p}${k}`} x={x - 1} y={30 - u * 7} width={2} height={2.4} fill="#FFF" opacity={tx} />; }))}
      {[5, 6].map((p) => rx > 0.01 && [0, 1].map((k) => { const x = ssX.find((s) => s.p === p)!.x, u = ((dataT * 1.6 + k * 0.5) % 1); return <rect key={`r${p}${k}`} x={x - 1} y={23 + u * 7} width={2} height={2.4} fill="#FFF" opacity={rx} />; }))}
      {/* cavity floor (the plug goes here) */}
      <rect x={14} y={41} width={W - 28} height={H - 55} fill="#0C0E11" />
      <rect x={14} y={41} width={W - 28} height={1} fill="#3A4048" />
    </>
  );
};

// ------------------------------------------------------------------------------------------------ the board (top view)
// refs.md "PCB with silkscreen": green solder mask over copper (traces a shade lighter), white silkscreen with reference
// designators, gold ENIG pads, tented vias, 0402 passives with metal end caps, a QFN controller with an exposed pad,
// a two-pin crystal, an ESD array, length-matched differential pairs with serpentines, stitching vias along the edge
const BX = { x: 260, y: 440, w: 620, h: 560 };
const U7 = { x: 700, y: 610, s: 96 };
type Trace = { pts: [number, number][]; w?: number; col?: string };
export const TR: Record<string, [number, number][]> = {
  vbus: [[PIN_X[1], 888], [PIN_X[1], 860], [420, 800], [420, 700], [380, 660]],
  gnd: [[PIN_X[4], 888], [PIN_X[4], 872], [560, 862]],
  dm: [[PIN_X[2], 888], [PIN_X[2], 820], [560, 760], [610, 700], [U7.x - U7.s / 2, U7.y + 4]],
  dp: [[PIN_X[3], 888], [PIN_X[3], 826], [566, 766], [616, 708], [U7.x - U7.s / 2, U7.y + 14]],
  txp: [[PIN_X[9], 1000 - 30], [PIN_X[9] - 30, 930], [PIN_X[9] - 40, 850], [450, 760], [450, 600], [520, 520], [U7.x - 20, 520], [U7.x - 20, U7.y - U7.s / 2]],
  txn: [[PIN_X[8], 1000 - 30], [PIN_X[8] - 34, 922], [PIN_X[8] - 44, 852], [462, 768], [462, 604], [526, 532], [U7.x - 8, 532], [U7.x - 8, U7.y - U7.s / 2]],
  rxp: [[PIN_X[6], 1000 - 30], [PIN_X[6] + 40, 930], [600, 900], [690, 820], [U7.x + 14, 760], [U7.x + 14, U7.y + U7.s / 2]],
  rxn: [[PIN_X[5], 1000 - 30], [PIN_X[5] + 36, 938], [612, 908], [700, 828], [U7.x + 26, 768], [U7.x + 26, U7.y + U7.s / 2]],
};
const path = (p: [number, number][]) => "M " + p.map(([x, y]) => `${x} ${y}`).join(" L ");
const Part0402: React.FC<{ x: number; y: number; rot?: number; body?: string; ref?: string; rx?: number; ry?: number }> = ({ x, y, rot = 0, body = "#2A2420", ref, rx = 0, ry = -9 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-6} y={-3.2} width={12} height={6.4} rx={0.8} fill={body} />
    <rect x={-6} y={-3.2} width={2.8} height={6.4} fill="#D7DADF" /><rect x={3.2} y={-3.2} width={2.8} height={6.4} fill="#D7DADF" />
    {ref && <text x={rx} y={ry} transform={`rotate(${-rot})`} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={6.4} fill="#F2F4F0">{ref}</text>}
  </g>
);
const BoardArt: React.FC<{ t: number; litTr: Record<string, number>; id: string }> = ({ t, litTr, id }) => {
  const vias: React.ReactNode[] = [];
  for (let k = 0; k < 46; k++) { const x = BX.x + 16 + k * 13.2; vias.push(<circle key={`e${k}`} cx={x} cy={BX.y + 14} r={2.6} fill="#2F6B3E" stroke="#C9B26A" strokeWidth={0.9} />); }
  for (let k = 0; k < 40; k++) { const y = BX.y + 30 + k * 13.2; vias.push(<circle key={`w${k}`} cx={BX.x + 14} cy={y} r={2.6} fill="#2F6B3E" stroke="#C9B26A" strokeWidth={0.9} />); }
  for (let k = 0; k < 70; k++) { const x = BX.x + 40 + rnd(k) * (BX.w - 80), y = BX.y + 40 + rnd(k + 50) * (BX.h - 200); if (Math.hypot(x - U7.x, y - U7.y) < 80 || (x > 430 && x < 640 && y > 740)) continue; vias.push(<circle key={`r${k}`} cx={x} cy={y} r={2.1} fill="#2B6439" stroke="#BFA75E" strokeWidth={0.8} />); }
  const tr = (name: string, col: string, w = 3.2) => {
    const L = litTr[name] ?? 0;
    return <g key={name}>
      <path d={path(TR[name])} fill="none" stroke="#3E8A50" strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(TR[name])} fill="none" stroke="#5FAF6E" strokeWidth={w * 0.35} strokeLinejoin="round" opacity={0.5} />
      {L > 0.01 && <><path d={path(TR[name])} fill="none" stroke={col} strokeWidth={w * 3.2} strokeLinejoin="round" opacity={0.35 * L} filter={`url(#${id}gl)`} />
        <path d={path(TR[name])} fill="none" stroke={col} strokeWidth={w * 0.9} strokeLinejoin="round" opacity={L} /></>}
    </g>;
  };
  // a QFN-48: 12 pins per side, exposed pad, laser marking
  const qfn: React.ReactNode[] = [];
  for (let k = 0; k < 12; k++) {
    const o = -U7.s / 2 + 10 + k * ((U7.s - 20) / 11);
    qfn.push(<rect key={`n${k}`} x={U7.x + o - 1.6} y={U7.y - U7.s / 2 - 4} width={3.2} height={6} fill="#D8DBE0" />);
    qfn.push(<rect key={`s${k}`} x={U7.x + o - 1.6} y={U7.y + U7.s / 2 - 2} width={3.2} height={6} fill="#D8DBE0" />);
    qfn.push(<rect key={`w${k}`} x={U7.x - U7.s / 2 - 4} y={U7.y + o - 1.6} width={6} height={3.2} fill="#D8DBE0" />);
    qfn.push(<rect key={`e${k}`} x={U7.x + U7.s / 2 - 2} y={U7.y + o - 1.6} width={6} height={3.2} fill="#D8DBE0" />);
  }
  return (
    <>
      <defs>
        <linearGradient id={`${id}mask`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#1F5A30" /><stop offset="55%" stopColor="#174A27" /><stop offset="100%" stopColor="#123B1F" /></linearGradient>
        <pattern id={`${id}hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#1B5230" /><rect width="2.2" height="8" fill="#2A6B3D" opacity={0.55} /></pattern>
        <linearGradient id={`${id}chip`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#3A3D44" /><stop offset="100%" stopColor="#15171B" /></linearGradient>
        <filter id={`${id}gl`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={4} /></filter>
      </defs>
      {/* board, its FR4 edge, the ground pour (hatched) */}
      <rect x={BX.x - 3} y={BX.y - 3} width={BX.w + 6} height={BX.h + 6} rx={10} fill="#C8B27A" />
      <rect x={BX.x} y={BX.y} width={BX.w} height={BX.h} rx={8} fill={`url(#${id}mask)`} />
      <path d={`M ${BX.x + 30} ${BX.y + 300} L ${BX.x + 150} ${BX.y + 300} L ${BX.x + 150} ${BX.y + 520} L ${BX.x + 30} ${BX.y + 520} Z`} fill={`url(#${id}hatch)`} opacity={0.9} />
      <path d={`M ${BX.x + 470} ${BX.y + 330} L ${BX.x + 590} ${BX.y + 330} L ${BX.x + 590} ${BX.y + 520} L ${BX.x + 470} ${BX.y + 520} Z`} fill={`url(#${id}hatch)`} opacity={0.9} />
      {vias}
      {/* mounting hole H1 with plated ring */}
      <circle cx={BX.x + 50} cy={BX.y + 60} r={17} fill="#C9B26A" /><circle cx={BX.x + 50} cy={BX.y + 60} r={10} fill="#0A0A0A" />
      <text x={BX.x + 76} y={BX.y + 64} fontFamily={sans} fontWeight={700} fontSize={11} fill="#F2F4F0">H1</text>
      {/* traces */}
      {tr("vbus", HL.vbus, 6)}{tr("gnd", HL.gnd, 6)}
      {tr("dm", HL.data)}{tr("dp", HL.data)}
      {tr("txp", HL.tx)}{tr("txn", HL.tx)}{tr("rxp", HL.rx)}{tr("rxn", HL.rx)}
      {/* a serpentine on D+ (length matching) */}
      <path d="M 592 724 q 4 -6 8 0 q 4 6 8 0 q 4 -6 8 0" fill="none" stroke="#3E8A50" strokeWidth={3} />
      {/* AC-coupling caps on the transmit pair (a real USB 3.0 design detail), ESD array on the SuperSpeed lines */}
      <Part0402 x={456} y={690} rot={90} body="#8C7A5C" ref="C21" rx={-14} ry={3} />
      <Part0402 x={468} y={690} rot={90} body="#8C7A5C" ref="C22" rx={14} ry={3} />
      <g transform="translate(612 872)"><rect x={-14} y={-8} width={28} height={16} rx={1.5} fill="#1C1E22" />{[-9, 0, 9].map((x, k) => <React.Fragment key={k}><rect x={x - 2} y={-11} width={4} height={4} fill="#D8DBE0" /><rect x={x - 2} y={7} width={4} height={4} fill="#D8DBE0" /></React.Fragment>)}
        <circle cx={-10} cy={-4} r={1.4} fill="#777" /><text x={0} y={24} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={9} fill="#F2F4F0">D5</text></g>
      {/* VBUS: polyfuse F1 and ferrite FB1 */}
      <g transform="translate(420 780)"><rect x={-9} y={-15} width={18} height={30} rx={2} fill="#C79A2C" /><rect x={-9} y={-15} width={18} height={5} fill="#D9DCE0" /><rect x={-9} y={10} width={18} height={5} fill="#D9DCE0" /><text x={16} y={4} fontFamily={sans} fontWeight={700} fontSize={9} fill="#F2F4F0">F1</text></g>
      <Part0402 x={420} y={720} rot={90} body="#3A3A3A" ref="FB1" rx={16} ry={3} />
      <Part0402 x={360} y={650} body="#8C7A5C" ref="C14" /><Part0402 x={360} y={680} body="#8C7A5C" ref="C15" /><Part0402 x={330} y={650} body="#1E1E1E" ref="R9" />
      {/* the controller U7, its 24 MHz crystal Y1, decoupling caps around it */}
      <rect x={U7.x - U7.s / 2 - 6} y={U7.y - U7.s / 2 - 6} width={U7.s + 12} height={U7.s + 12} fill="none" stroke="#F2F4F0" strokeWidth={1.2} />
      {qfn}
      <rect x={U7.x - U7.s / 2} y={U7.y - U7.s / 2} width={U7.s} height={U7.s} rx={3} fill={`url(#${id}chip)`} />
      <circle cx={U7.x - U7.s / 2 + 10} cy={U7.y - U7.s / 2 + 10} r={3} fill="#0B0C0E" stroke="#555" strokeWidth={0.6} />
      <text x={U7.x} y={U7.y - 8} textAnchor="middle" fontFamily={mono} fontSize={10} fill="#9EA3AB">USB3 HOST</text>
      <text x={U7.x} y={U7.y + 8} textAnchor="middle" fontFamily={mono} fontSize={9} fill="#7F848C">2547 QFN48</text>
      <text x={U7.x} y={U7.y + 22} textAnchor="middle" fontFamily={mono} fontSize={9} fill="#7F848C">A1 TW</text>
      <text x={U7.x + U7.s / 2 + 10} y={U7.y - U7.s / 2 - 8} fontFamily={sans} fontWeight={700} fontSize={12} fill="#F2F4F0">U7</text>
      <g transform={`translate(${U7.x + 110} ${U7.y - 10})`}><rect x={-24} y={-11} width={48} height={22} rx={10} fill="#C6CBD2" /><rect x={-21} y={-8} width={42} height={16} rx={7} fill="#E4E7EB" />
        <text x={0} y={4} textAnchor="middle" fontFamily={mono} fontSize={7.5} fill="#555">24.000</text><text x={0} y={-16} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={10} fill="#F2F4F0">Y1</text></g>
      {[[U7.x - 30, U7.y - 74, "C31"], [U7.x + 10, U7.y - 74, "C32"], [U7.x + 74, U7.y + 40, "C33"], [U7.x + 74, U7.y + 64, "C34"], [U7.x - 74, U7.y + 64, "C35"]].map(([x, y, r], k) =>
        <Part0402 key={k} x={x as number} y={y as number} body="#8C7A5C" ref={r as string} />)}
      {/* test pads */}
      {[[380, 560, "TP1"], [560, 470, "TP2"], [820, 860, "TP3"]].map(([x, y, r], k) => <g key={k}><circle cx={x as number} cy={y as number} r={7} fill="#D9B864" /><text x={(x as number) + 11} y={(y as number) + 4} fontFamily={sans} fontWeight={700} fontSize={9} fill="#F2F4F0">{r}</text></g>)}
      {/* the receptacle's footprint: 4 shell legs, the USB 2.0 through-hole row, the SuperSpeed SMT row */}
      <rect x={J1.x - J1.w / 2 - 4} y={J1.y0 - 4} width={J1.w + 8} height={J1.y1 - J1.y0 + 4} fill="none" stroke="#F2F4F0" strokeWidth={1.4} strokeDasharray="5 3" />
      {[[J1.x - 50, 912], [J1.x + 50, 912], [J1.x - 50, 980], [J1.x + 50, 980]].map(([x, y], k) => <g key={k}><circle cx={x} cy={y} r={8} fill="#C9B26A" /><circle cx={x} cy={y} r={4.5} fill="#0A0A0A" /></g>)}
      {[1, 2, 3, 4].map((p) => <g key={p}><circle cx={PIN_X[p]} cy={888} r={4.2} fill="#D9B864" /><circle cx={PIN_X[p]} cy={888} r={1.8} fill="#111" /></g>)}
      <text x={J1.x - 62} y={884} fontFamily={sans} fontWeight={700} fontSize={9} fill="#F2F4F0">1</text>
      <text x={J1.x + 58} y={958} fontFamily={sans} fontWeight={700} fontSize={12} fill="#F2F4F0">J1</text>
      {/* silkscreen: board name and notes */}
      <text x={BX.x + 40} y={BX.y + BX.h - 30} fontFamily={sans} fontWeight={700} fontSize={13} fill="#F2F4F0" letterSpacing="0.08em">IO-BRD  REV B</text>
      <text x={BX.x + 40} y={BX.y + BX.h - 14} fontFamily={sans} fontSize={9} fill="#DDE2DA">94V-0  2547</text>
      <text x={J1.x} y={872} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={9} fill="#F2F4F0">USB3.0</text>
    </>
  );
};

// the receptacle from above, magnified (HiLeaf, crisp to ~12x): a glass shell (its top cut away), the blue tongue, the
// four USB 2.0 springs toward the back and the five SuperSpeed blades toward the front
const J1Art: React.FC<{ lit: number[]; id: string; t: number }> = ({ lit, id, t }) => {
  const W = J1.w + 20, H = J1.y1 - J1.y0 + 10;  // local box: x from J1.x - 55, y from J1.y0 - 5
  const ox = J1.x - 55, oy = J1.y0 - 5;
  const L = (x: number) => x - ox, Y = (y: number) => y - oy;
  const [s0, s1, s2] = sweepStops(t, 160, 0.14);
  return (
    <>
      <defs>
        <linearGradient id={`${id}au`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#9C7A2C" /><stop offset="50%" stopColor="#FFE08A" /><stop offset="100%" stopColor="#A9852F" /></linearGradient>
        <linearGradient id={`${id}tg`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#2C7FDB" /><stop offset="60%" stopColor={HL.blue} /><stop offset="100%" stopColor="#00427F" /></linearGradient>
        <linearGradient id={`${id}sw`} x1="0" y1="0" x2="1" y2="0.6"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.35} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        <filter id={`${id}gl`} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={2.4} /></filter>
      </defs>
      {/* glass shell walls (steel, shown see-through), shell legs */}
      <rect x={5} y={5} width={W - 10} height={H - 8} rx={2} fill="#B9D6F2" opacity={0.12} stroke="#DCE9F6" strokeWidth={1.2} />
      <rect x={5} y={5} width={W - 10} height={H - 8} rx={2} fill={`url(#${id}sw)`} />
      {[0.3, 0.7].map((u, k) => <rect key={k} x={W * u - 6} y={H - 12} width={12} height={4} rx={1} fill="#DCE3EA" opacity={0.7} />)}
      {/* the tongue */}
      <rect x={L(J1.x - 33)} y={Y(905)} width={66} height={Y(992) - Y(905)} rx={2} fill={`url(#${id}tg)`} opacity={0.92} />
      <rect x={L(J1.x - 33)} y={Y(905)} width={66} height={2} fill="#9CCBFF" opacity={0.5} />
      {/* the USB 2.0 springs: long, toward the back, with a curved contact bump */}
      {[1, 2, 3, 4].map((p) => {
        const x = L(PIN_X[p]), lp = lit[p] ?? 0, c = p === 1 ? HL.vbus : p === 4 ? HL.gnd : HL.data;
        return <g key={p}>
          <rect x={x - 2.4} y={Y(908)} width={4.8} height={44} rx={1.6} fill={`url(#${id}au)`} />
          <ellipse cx={x} cy={Y(940)} rx={2.6} ry={4} fill="#FFF0B8" />
          {lp > 0.01 && <><rect x={x - 2.4} y={Y(908)} width={4.8} height={44} rx={1.6} fill={c} opacity={0.75 * lp} /><rect x={x - 5} y={Y(904)} width={10} height={52} rx={4} fill={c} opacity={0.8 * lp} filter={`url(#${id}gl)`} /></>}
        </g>;
      })}
      {/* the SuperSpeed blades: short, flat, near the opening (pins 9 8 7 6 5 from the left) */}
      {[9, 8, 7, 6, 5].map((p) => {
        const x = L(PIN_X[p]), lp = lit[p] ?? 0, c = p === 7 ? HL.drain : p >= 8 ? HL.tx : HL.rx;
        const base = lit[10] ?? 0; // the row as a whole (ice blue) before the pairs get their own colours
        return <g key={p}>
          <rect x={x - 3.6} y={Y(968)} width={7.2} height={18} rx={1} fill={`url(#${id}au)`} />
          <rect x={x - 3.2} y={Y(968)} width={6.4} height={2} fill="#FFF6D0" />
          {base > 0.01 && <><rect x={x - 3.6} y={Y(968)} width={7.2} height={18} rx={1} fill={HL.ss} opacity={0.7 * base} /><rect x={x - 6} y={Y(964)} width={12} height={26} rx={4} fill={HL.ss} opacity={0.7 * base} filter={`url(#${id}gl)`} /></>}
          {lp > 0.01 && <><rect x={x - 3.6} y={Y(968)} width={7.2} height={18} rx={1} fill={c} opacity={0.85 * lp} /><rect x={x - 6} y={Y(964)} width={12} height={26} rx={4} fill={c} opacity={0.85 * lp} filter={`url(#${id}gl)`} /></>}
        </g>;
      })}
      {/* front edge of the shell (the panel line) */}
      <rect x={0} y={H - 4} width={W} height={2} fill="#E9ECF0" opacity={0.6} />
    </>
  );
};

// ------------------------------------------------------------------------------------------------ cable and cross-section
// USB 3.0 spec 5.4.1 / Table 5-7: UTP pair (white D-, green D+), two shielded differential pairs (blue/yellow SDP1 =
// SSRX at the host, purple/orange SDP2 = SSTX), each in foil with a bare drain wire, red power, black ground, filler,
// braid, jacket. Strands drawn per conductor.
const Cond: React.FC<{ x: number; y: number; r: number; col: string; n?: number; lit?: number; litCol?: string; id: string }> = ({ x, y, r, col, n = 7, lit = 0, litCol = "#fff", id }) => (
  <g transform={`translate(${x} ${y})`}>
    {lit > 0.01 && <circle r={r * 1.9} fill={litCol} opacity={0.6 * lit} filter={`url(#${id}gl)`} />}
    <circle r={r} fill={col} />
    <circle r={r} fill="url(#xs-ins)" />
    <circle r={r * 0.55} fill="#B8712F" />
    {[...Array(n)].map((_, k) => { const a = (k / n) * Math.PI * 2; const rr = k === 0 ? 0 : r * 0.33; return <circle key={k} cx={k === 0 ? 0 : Math.cos(a) * rr} cy={k === 0 ? 0 : Math.sin(a) * rr} r={r * 0.16} fill="#E7A35B" stroke="#8A5223" strokeWidth={0.6} />; })}
  </g>
);
const XSecArt: React.FC<{ drain: number; foil: number; tx: number; rx: number; utp: number; id: string }> = ({ drain, foil, tx, rx, utp, id }) => {
  const R = 150, c = 165;
  const braid: React.ReactNode[] = [];
  for (let k = 0; k < 120; k++) { const a = (k / 120) * Math.PI * 2; braid.push(<circle key={k} cx={c + Math.cos(a) * (R - 22)} cy={c + Math.sin(a) * (R - 22)} r={3.1} fill={k % 2 ? "#C9CDD3" : "#8E949C"} />); }
  const pair = (cx: number, cy: number, a: string, b: string, lit: number, litCol: string, dl: number) => (
    <g>
      <circle cx={cx} cy={cy} r={44} fill="#CBD3DC" /><circle cx={cx} cy={cy} r={44} fill="none" stroke="#F4F7FA" strokeWidth={3} />
      {foil > 0.01 && <circle cx={cx} cy={cy} r={46} fill="none" stroke="#EAF2FF" strokeWidth={5} opacity={foil} filter={`url(#${id}gl)`} />}
      <circle cx={cx} cy={cy} r={40} fill="#101215" />
      <Cond x={cx - 17} y={cy - 4} r={16} col={a} lit={lit} litCol={litCol} id={id} />
      <Cond x={cx + 17} y={cy - 4} r={16} col={b} lit={lit} litCol={litCol} id={id} />
      {/* the bare drain wire, against the foil */}
      {dl > 0.01 && <circle cx={cx} cy={cy + 26} r={13} fill={HL.drain} opacity={0.8 * dl} filter={`url(#${id}gl)`} />}
      {[...Array(7)].map((_, k) => { const ang = (k / 6) * Math.PI * 2; return <circle key={k} cx={cx + (k ? Math.cos(ang) * 4.4 : 0)} cy={cy + 26 + (k ? Math.sin(ang) * 4.4 : 0)} r={2.6} fill="#E3E6EA" stroke="#7D838B" strokeWidth={0.6} />; })}
    </g>
  );
  return (
    <>
      <defs>
        <radialGradient id="xs-ins" cx="0.35" cy="0.3" r="0.8"><stop offset="0%" stopColor="#fff" stopOpacity={0.45} /><stop offset="60%" stopColor="#fff" stopOpacity={0} /><stop offset="100%" stopColor="#000" stopOpacity={0.35} /></radialGradient>
        <radialGradient id={`${id}jk`} cx="0.4" cy="0.35" r="0.75"><stop offset="0%" stopColor="#3A3E45" /><stop offset="100%" stopColor="#121417" /></radialGradient>
        <filter id={`${id}gl`} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={6} /></filter>
      </defs>
      {/* magnifier ring */}
      <circle cx={c} cy={c} r={R + 12} fill="#0B0C0E" stroke="#E6EAF0" strokeWidth={3} />
      <circle cx={c} cy={c} r={R} fill={`url(#${id}jk)`} />
      <circle cx={c} cy={c} r={R - 10} fill="#2B2F35" />
      {braid}
      <circle cx={c} cy={c} r={R - 28} fill="#E8E2D2" />
      {/* filler threads */}
      {[...Array(40)].map((_, k) => <path key={k} d={`M ${c - 90 + rnd(k) * 180} ${c - 90 + rnd(k + 9) * 180} q ${8 - rnd(k + 2) * 16} ${8 - rnd(k + 4) * 16} ${14 - rnd(k + 5) * 28} ${6 - rnd(k + 6) * 12}`} stroke="#C9C0AA" strokeWidth={1.2} fill="none" opacity={0.7} />)}
      {pair(c - 52, c - 38, "#2F6BD8", "#F2C531", rx, HL.rx, drain)}
      {pair(c + 52, c - 38, "#8A4FD6", "#F28A2E", tx, HL.tx, drain)}
      <Cond x={c - 62} y={c + 62} r={18} col="#D93A3A" id={id} />
      <Cond x={c + 62} y={c + 62} r={18} col="#1E1F22" id={id} />
      <Cond x={c - 15} y={c + 72} r={14} col="#F1F2F4" lit={utp} litCol={HL.data} id={id} />
      <Cond x={c + 15} y={c + 72} r={14} col="#2FA65A" lit={utp} litCol={HL.data} id={id} />
      <circle cx={c} cy={c} r={R + 12} fill="none" stroke="#fff" strokeWidth={1} opacity={0.25} />
    </>
  );
};

// a USB 3.0 plug lying on the desk (top view), with its cable running toward the camera
const PlugTop: React.FC<{ id: string }> = ({ id }) => (
  <>
    <defs>
      <linearGradient id={`${id}st`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#7F868F" /><stop offset="45%" stopColor="#F3F5F8" /><stop offset="100%" stopColor="#868D96" /></linearGradient>
      <linearGradient id={`${id}om`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#0B0C0E" /><stop offset="45%" stopColor="#34383F" /><stop offset="100%" stopColor="#0B0C0E" /></linearGradient>
      <linearGradient id={`${id}cb`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#060708" /><stop offset="45%" stopColor="#3A3F47" /><stop offset="100%" stopColor="#060708" /></linearGradient>
    </defs>
    {/* metal shell with its two latch windows, the blue insert visible at the tip */}
    <rect x={-36} y={0} width={72} height={72} rx={3} fill={`url(#${id}st)`} />
    {[-14, 14].map((x, k) => <rect key={k} x={x - 6} y={16} width={12} height={10} rx={1} fill="#24272C" />)}
    <rect x={-30} y={0} width={60} height={5} fill={HL.blue} />
    <rect x={-36} y={68} width={72} height={4} fill="#5A6068" />
    {/* overmould with grip ribs */}
    <rect x={-42} y={72} width={84} height={150} rx={12} fill={`url(#${id}om)`} />
    {[...Array(8)].map((_, k) => <rect key={k} x={-40} y={150 + k * 7} width={80} height={2} fill="#000" opacity={0.6} />)}
    <rect x={-20} y={222} width={40} height={40} rx={8} fill={`url(#${id}om)`} />
    {/* the cable */}
    <rect x={-15} y={258} width={30} height={CABLE.y1 - CABLE.y0 - 258} fill={`url(#${id}cb)`} />
  </>
);

// the cutaway card: a side section of the blue port with an old USB 2.0 plug sliding in. The plug's four blades reach
// the springs at the back; the front row of five blades is never touched (USB 3.0 spec 5.2.1.1, 5.3.1.1).
const CutArt: React.FC<{ ins: number; touch: number; id: string }> = ({ ins, touch, id }) => {
  const W = CUT.w, H = CUT.h, px = 120 + (1 - ins) * 260;
  return (
    <>
      <defs>
        <linearGradient id={`${id}st`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E6EAEE" /><stop offset="100%" stopColor="#8D949C" /></linearGradient>
        <filter id={`${id}gl`} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={6} /></filter>
      </defs>
      <rect x={0} y={0} width={W} height={H} rx={18} fill="#0D0F12" opacity={0.92} />
      <rect x={0} y={0} width={W} height={H} rx={18} fill="none" stroke="#3A4048" strokeWidth={2} />
      <text x={28} y={44} fontFamily={sans} fontWeight={700} fontSize={22} letterSpacing="0.18em" fill="#AEB5BF">CUTAWAY · SIDE VIEW</text>
      {/* the laptop wall and the receptacle shell (section hatching) */}
      <rect x={560} y={70} width={40} height={250} fill="#8D949C" />
      <rect x={150} y={110} width={430} height={14} fill={`url(#${id}st)`} /><rect x={150} y={250} width={430} height={14} fill={`url(#${id}st)`} />
      {/* the blue tongue, attached at the back (x 150) */}
      <rect x={150} y={124} width={390} height={52} fill={HL.blue} />
      <rect x={150} y={124} width={390} height={5} fill="#5FA3EE" />
      {/* contacts on the underside: springs at the back (bent down), blades near the opening */}
      {[0].map((k) => <path key={k} d="M 200 176 L 300 176 Q 318 196 336 176" fill="none" stroke="#E7C063" strokeWidth={6} />)}
      <rect x={430} y={176} width={92} height={7} fill={touch > 0.5 ? "#6E737A" : "#E7C063"} />
      <text x={476} y={160} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={26} fill={HL.ss}>pins 5-9</text>
      <text x={262} y={100} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={26} fill="#FFE2A6">pins 1-4</text>
      {/* the old plug: black insert, four blades at its tip, steel shell */}
      <g transform={`translate(${px} 0)`}>
        <rect x={0} y={184} width={300} height={64} fill="#16181C" />
        <rect x={0} y={184} width={300} height={6} fill="#E3E6EA" />
        <rect x={0} y={243} width={300} height={6} fill="#E3E6EA" />
        <rect x={20} y={190} width={110} height={6} fill="#E7C063" />
        <rect x={300} y={170} width={260} height={92} rx={8} fill="#232529" />
        <text x={430} y={224} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={26} fill="#AEB5BF">USB 2.0 plug</text>
      </g>
      {/* the contact: spring meets blade (lit), the front row untouched (grey, a gap marker) */}
      {touch > 0.01 && <><circle cx={322} cy={184} r={18} fill="#FFE2A6" opacity={0.8 * touch} filter={`url(#${id}gl)`} />
        <circle cx={322} cy={184} r={6} fill="#FFF6DC" opacity={touch} />
        <g opacity={touch}><line x1={476} y1={186} x2={476} y2={196} stroke="#FF6B6B" strokeWidth={2} /><text x={476} y={300} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={26} fill="#FF8A8A">no contact</text>
          <line x1={476} y1={186} x2={476} y2={282} stroke="#FF8A8A" strokeWidth={1.4} strokeDasharray="4 4" /></g></>}
      <text x={W - 28} y={H - 22} textAnchor="end" fontFamily={sans} fontSize={20} fill="#6F7680">Not to scale</text>
    </>
  );
};

// the compliance page (our own typeset of USB-IF update 78; the text is quoted from compliance.usb.org)
const PageArt: React.FC<{ hi: number; info: number }> = ({ hi, info }) => {
  const lines = ["Section 5.3.1.3 of the USB 3.0 Specification", "defines Blue (Pantone 300C) as a", "recommended color for USB 3.0 A-connectors."];
  return (
    <>
      <rect x={0} y={0} width={440} height={300} rx={4} fill="#F4F1EA" />
      <rect x={0} y={0} width={440} height={300} rx={4} fill="none" stroke="#C9C3B6" />
      <text x={22} y={30} fontFamily="'Source Serif 4', Georgia, serif" fontSize={13} fill="#6A6458">compliance.usb.org · Update 78</text>
      <text x={22} y={66} fontFamily="'Source Serif 4', Georgia, serif" fontWeight={700} fontSize={18.5} fill="#7A1F1F">Blue Pantone (color) in USB 3.0 Connectors</text>
      {info > 0.01 && <rect x={18} y={82} width={206} height={24} rx={3} fill="#FFE36B" opacity={0.75 * info} />}
      <text x={22} y={100} fontFamily="'Source Serif 4', Georgia, serif" fontSize={16} fill="#222"><tspan fontWeight={700}>Mandate:</tspan> Informational</text>
      <text x={22} y={124} fontFamily="'Source Serif 4', Georgia, serif" fontSize={16} fill="#222"><tspan fontWeight={700}>Effective Date:</tspan> June, 2011</text>
      {hi > 0.01 && <rect x={18} y={196} width={98 * hi} height={22} rx={3} fill="#FFE36B" opacity={0.8} />}
      {lines.map((l, k) => <text key={k} x={22} y={164 + k * 24} fontFamily="'Source Serif 4', Georgia, serif" fontSize={16} fill="#222">{l}</text>)}
      {[0, 1, 2].map((k) => <rect key={k} x={22} y={240 + k * 16} width={[380, 360, 240][k]} height={6} rx={3} fill="#B9B3A6" />)}
    </>
  );
};
const SwatchArt: React.FC<{ id: string }> = ({ id }) => (
  <>
    <rect x={0} y={0} width={150} height={240} rx={6} fill="#FAFAF7" />
    <rect x={0} y={0} width={150} height={168} rx={6} fill={HL.blue} />
    <rect x={0} y={150} width={150} height={18} fill={HL.blue} />
    <text x={14} y={196} fontFamily={sans} fontWeight={800} fontSize={22} fill="#111">300 C</text>
    <text x={14} y={220} fontFamily={mono} fontSize={13} fill="#555">#005EB8</text>
  </>
);
// a phone lying face up (our own generic lock screen): the time, a charging line and battery, a cable to the laptop
const PhoneArt: React.FC<{ pct: number; on: number; t: number }> = ({ pct, on, t }) => (
  <>
    <rect x={0} y={0} width={PHONE.w} height={PHONE.h} rx={40} fill="#1A1C20" />
    <rect x={3} y={3} width={PHONE.w - 6} height={PHONE.h - 6} rx={37} fill="none" stroke="#5B616B" strokeWidth={2} />
    <rect x={12} y={12} width={PHONE.w - 24} height={PHONE.h - 24} rx={30} fill="#06070A" />
    <rect x={12} y={12} width={PHONE.w - 24} height={PHONE.h - 24} rx={30} fill="#1B2A4A" opacity={0.6 * on} />
    <rect x={PHONE.w / 2 - 34} y={24} width={68} height={18} rx={9} fill="#000" />
    <g opacity={on}>
      <text x={PHONE.w / 2} y={150} textAnchor="middle" fontFamily={sans} fontWeight={300} fontSize={64} fill="#EEF1F6">7:42</text>
      <text x={PHONE.w / 2} y={180} textAnchor="middle" fontFamily={sans} fontSize={15} fill="#AAB3C6">Sunday 13 December</text>
      <rect x={PHONE.w / 2 - 34} y={340} width={60} height={28} rx={5} fill="none" stroke="#EEF1F6" strokeWidth={2.5} />
      <rect x={PHONE.w / 2 + 27} y={348} width={5} height={12} rx={2} fill="#EEF1F6" />
      <rect x={PHONE.w / 2 - 30} y={344} width={52 * pct / 100} height={20} rx={3} fill="#5BE08A" />
      <path d="M 135 344 L 128 356 L 134 356 L 131 366 L 140 352 L 134 352 Z" fill="#fff" />
      <text x={PHONE.w / 2} y={400} textAnchor="middle" fontFamily={sans} fontWeight={600} fontSize={17} fill="#EEF1F6">{`Charging · ${Math.round(pct)}%`}</text>
    </g>
    <rect x={PHONE.w / 2 - 18} y={PHONE.h - 6} width={36} height={10} rx={3} fill="#2A2D33" />
  </>
);

// ------------------------------------------------------------------------------------------------ the journey
export const UsbJourney: React.FC<{ P: any; T: number; f: number; style: any }> = ({ P, T, f }) => {
  const J = P.usb;
  const pose = usbCam(T, J.keys);
  const q = (n: string, d = 0) => evAt(T, J.ev, n, d);
  const deckOp = q("deck", 1), panelOp = q("panel", 1), boardOp = q("board", 0), j1 = q("j1", 0), mouth = q("mouth", 0);
  const cable = q("cable", 1), xsec = q("xsec", 0), cut = q("cut", 0), cutIn = q("cutIn", 0), touch = q("touch", 0);
  const swatch = q("swatch", 0), page = q("page", 0), phone = q("phone", 0), led = q("led", 0), yel = q("yellow", 0), glow = q("glow", 0);
  // pin lights (0..1): l1..l9, l10 = the whole SuperSpeed row
  const lit: number[] = []; for (let p = 1; p <= 10; p++) lit[p] = q(`l${p}`);
  const litTr: Record<string, number> = {}; for (const n of Object.keys(TR)) litTr[n] = q(`tr_${n}`);

  // perspective: keep the eye in front of everything drawn (journey.tsx rule)
  const sx = Math.sin((pose.rx * Math.PI) / 180), cxz = Math.cos((pose.rx * Math.PI) / 180);
  const a = (pose.rz * Math.PI) / 180, nx = Math.sin(a), ny = Math.cos(a);
  const DK = { x0: Math.max(-1400, pose.fx - 2600 / pose.s), x1: Math.min(2600, pose.fx + 2600 / pose.s), y0: Math.max(-600, pose.fy - 2400 / pose.s), y1: Math.min(2600, pose.fy + 1400 / pose.s) };
  const pts: [number, number, number][] = [[DK.x0, DK.y1, 0], [DK.x1, DK.y1, 0], [LAP.x0, SIDE_Y, LAP.TB], [LAP.x1, SIDE_Y, LAP.TB], [CUT.x, CUT.y, CUT.z + CUT.h], [XSEC.x, XSEC.y, XSEC.z + XSEC.d], [PHONE.x, PHONE.y + PHONE.h / 2, 10]];
  let reach = 0;
  for (const [x, y, z] of pts) reach = Math.max(reach, ((x - pose.fx) * nx + (y - pose.fy) * ny) * sx + (z - pose.fz) * cxz);
  const persp = Math.max(1800, pose.s * reach * 1.3 + 300);
  const cam: Cam = { fx: pose.fx, fy: pose.fy, s: pose.s, rx: pose.rx, rz: pose.rz, cx: 540, cy: P.cy ?? 860, persp };
  const pr = (x: number, y: number, z: number) => project(cam, x, y, z - pose.fz);
  const sweep = f;

  // data packets along board traces / cable (screen space)
  const flows: React.ReactNode[] = [];
  (J.flows || []).forEach((fl: any, i: number) => {
    if (T < fl.t0 || T > fl.t1 + 0.3) return;
    const op = clamp((T - fl.t0) / 0.2) * (1 - clamp((T - fl.t1) / 0.3));
    const P0: [number, number][] = TR[fl.path];
    const z = BZ + 1;
    const segs = P0.map(([x, y]) => pr(x, y, z));
    const lens = segs.slice(1).map((p, k) => Math.hypot(p[0] - segs[k][0], p[1] - segs[k][1]));
    const total = lens.reduce((s, v) => s + v, 0) || 1;
    const n = fl.n ?? 4;
    for (let k = 0; k < n; k++) {
      // dir: +1 port -> controller, -1 controller -> port; "turns": alternates direction every `flip` seconds
      let dir = fl.dir ?? 1;
      if (fl.flip) dir = Math.floor((T - fl.t0) / fl.flip) % 2 === 0 ? 1 : -1;
      let u = (((T - fl.t0) * (fl.speed ?? 0.9) + k / n) % 1);
      if (dir < 0) u = 1 - u;
      let d = u * total, s = 0;
      while (s < lens.length - 1 && d > lens[s]) { d -= lens[s]; s++; }
      const e = lens[s] ? d / lens[s] : 0;
      const x = segs[s][0] + (segs[s + 1][0] - segs[s][0]) * e, y = segs[s][1] + (segs[s + 1][1] - segs[s][1]) * e;
      const r = (fl.r ?? 6) * Math.min(2.2, Math.max(0.7, pose.s / 3));
      flows.push(<g key={`${i}-${k}`} opacity={op}><circle cx={x} cy={y} r={r * 2.4} fill={fl.col} opacity={0.3} /><circle cx={x} cy={y} r={r} fill="#fff" /><circle cx={x} cy={y} r={r * 0.7} fill={fl.col} /></g>);
    }
  });

  return (
    <>
      <Stage3D cam={cam}>
        <div style={{ ...P3, left: 0, top: 0, transform: `translateZ(${-pose.fz}px)` }}>
          {/* the walnut desk, cut to the camera's neighbourhood */}
          <div style={{ position: "absolute", left: DK.x0, top: DK.y0, width: DK.x1 - DK.x0, height: DK.y1 - DK.y0, transform: "translateZ(-0.5px)" }}>
            <DeskArt x={DK.x0} y={DK.y0} w={DK.x1 - DK.x0} h={DK.y1 - DK.y0} />
          </div>
          {/* contact shadow under the laptop */}
          <div style={{ position: "absolute", left: LAP.x0 - 30, top: SIDE_Y - 30, width: LAP.x1 - LAP.x0 + 60, height: 90, background: "#000", opacity: 0.75, filter: "blur(22px)", transform: "translateZ(0.3px)" }} />
          {/* the board inside the base (seen through the glass deck) */}
          {boardOp > 0.01 && <HiLeaf x={BX.x} y={BX.y} w={BX.w} h={BX.h + 10} K={4} pre={`translateZ(${BZ}px)`} op={boardOp}>
            <g transform={`translate(${-BX.x} ${-BX.y})`}><BoardArt t={sweep} litTr={litTr} id="ub" /></g></HiLeaf>}
          {j1 > 0.01 && <HiLeaf x={J1.x - 55} y={J1.y0 - 5} w={J1.w + 20} h={J1.y1 - J1.y0 + 10} K={14} pre={`translateZ(${BZ + 6}px)`} op={j1}>
            <J1Art lit={lit} id="uj" t={sweep} /></HiLeaf>}
          {/* the laptop base: graphite bottom, aluminium deck with the keyboard (fades to glass for the x-ray) */}
          <Box3D x={LAP.x0} y={LAP.y0} w={LAP.x1 - LAP.x0} d={SIDE_Y - LAP.y0} h={LAP.TB} op={deckOp} topBg="linear-gradient(170deg, #C9CED5, #A3AAB3 60%, #8E959E)"
            top={<div style={{ position: "absolute", left: 260, top: 120, width: 1260, height: 520, borderRadius: 14, background: "#24272C",
              backgroundImage: "repeating-linear-gradient(90deg, transparent 0 6px, #24272C 6px 8px), repeating-linear-gradient(0deg, #3A3E45 0 72px, #24272C 72px 84px)" }} />}
            sides={{ s: "linear-gradient(#B9C0C8, #6A7079)", w: "#6A7079", e: "#6A7079", n: "#5A6068" }}
            />
          {/* the side panel in narrow strips, only those near the focus (level of detail): one big upright layer, or
              strips far off to the side, were dropped in places by the render browser */}
          {[0, 1].map((L) => [...Array(NS + L)].map((_, k) => {
            // two staggered sets (the second shifted half a strip, just behind): the render browser sometimes leaves a
            // slit in one upright layer; the other set fills it
            const sw = PW / NS, x0 = Math.max(0, k * sw - L * sw / 2), x1 = Math.min(PW, k * sw - L * sw / 2 + sw), near = 620 / pose.s + 120;
            if (x1 <= x0 || x1 < pose.fx - near || x0 > pose.fx + near) return null;
            return <Upright key={`${L}-${k}`} x={(x0 + x1) / 2} y={SIDE_Y + 0.8 - L * 0.4} w={x1 - x0 + 1} h={LAP.TB} K={4} vx={x0 || 0.001} op={panelOp}>
              <PanelArt t={sweep} glow={glow} yellow={yel} led={led} id={`up${L}${k}`} /></Upright>;
          }))}
          {/* the port mouth, magnified art in its own layer (crisp at macro) */}
          {mouth > 0.01 && <Upright x={PORTS.usb3} y={SIDE_Y + 1.6} z={PORT_Z - 27.5} w={100} h={55} K={16} op={mouth}>
            <g transform="scale(0.8333)"><MouthArt lit={lit} dataT={T} tx={q("mtx")} rx={q("mrx")} t={sweep} id="um" /></g></Upright>}
          {/* the cable on the desk, the plug toward the laptop */}
          {cable > 0.01 && <HiLeaf x={CABLE.x - 50} y={CABLE.y0} w={100} h={CABLE.y1 - CABLE.y0 + 10} K={3} pre="translateZ(1px)" op={cable}>
            <g transform="translate(50 0)"><PlugTop id="upl" /></g></HiLeaf>}
          {cable > 0.01 && <div style={{ position: "absolute", left: CABLE.x - 70, top: CABLE.y0 + 40, width: 140, height: CABLE.y1 - CABLE.y0, background: "#000", opacity: 0.55 * cable, filter: "blur(14px)", transform: "translateZ(0.4px)" }} />}
          {xsec > 0.01 && <Upright x={XSEC.x} y={XSEC.y} z={XSEC.z} w={XSEC.d} h={XSEC.d} K={3} op={xsec}>
            <XSecArt drain={q("drain")} foil={q("foil")} tx={q("xtx")} rx={q("xrx")} utp={q("xutp")} id="ux" /></Upright>}
          {/* the phone on the desk with its cable to the yellow port */}
          {phone > 0.01 && <>
            <div style={{ position: "absolute", left: PHONE.x - PHONE.w / 2 - 10, top: PHONE.y - PHONE.h / 2, width: PHONE.w + 20, height: PHONE.h + 20, borderRadius: 50, background: "#000", opacity: 0.7 * phone, filter: "blur(16px)", transform: "translateZ(0.4px)" }} />
            <HiLeaf x={PHONE.x - PHONE.w / 2} y={PHONE.y - PHONE.h / 2} w={PHONE.w} h={PHONE.h + 10} K={3} pre="translateZ(5px)" op={phone}><PhoneArt pct={q("pct", 41)} on={q("screen")} t={sweep} /></HiLeaf>
            <svg width={10} height={10} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: "translateZ(1.2px)", opacity: phone }}>
              <path d={`M ${PORTS.yellow} ${SIDE_Y + 30} C ${PORTS.yellow} ${SIDE_Y + 140} ${PHONE.x - 40} ${SIDE_Y + 60} ${PHONE.x} ${PHONE.y + PHONE.h / 2 + 4}`} stroke="#111" strokeWidth={18} fill="none" strokeLinecap="round" />
              <path d={`M ${PORTS.yellow} ${SIDE_Y + 30} C ${PORTS.yellow} ${SIDE_Y + 140} ${PHONE.x - 40} ${SIDE_Y + 60} ${PHONE.x} ${PHONE.y + PHONE.h / 2 + 4}`} stroke="#3A3F47" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.7} />
            </svg>
            <Box3D x={PORTS.yellow - 24} y={SIDE_Y} w={48} d={60} h={30} z={PORT_Z - 15} side="#111" topBg="#25282E" />
          </>}
          {/* the swatch card and the compliance page, standing on the desk by the port */}
          {swatch > 0.01 && <Upright x={PORTS.usb3 + 150} y={SIDE_Y + 120} z={(1 - swatch) * -240} w={150} h={240} K={3} op={Math.min(1, swatch * 2)}><SwatchArt id="usw" /></Upright>}
          {page > 0.01 && <Upright x={PORTS.usb3 - 140} y={SIDE_Y + 190} z={20 + (1 - page) * -300} w={440} h={300} K={3} op={Math.min(1, page * 2)}><PageArt hi={q("hiRec")} info={q("hiInfo")} /></Upright>}
          {/* the cutaway card */}
          {cut > 0.01 && <Upright x={CUT.x} y={CUT.y} z={CUT.z} w={CUT.w} h={CUT.h} K={2.5} op={cut}><CutArt ins={cutIn} touch={touch} id="uc" /></Upright>}
        </div>
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>{flows}</svg>
      {/* small pin tags: NAME + number (the number dimmer), a short leader to the pin */}
      {(J.pins || []).map((pt: any, i: number) => {
        if (T < pt.t0 - 0.05 || T > pt.t1 + 0.3) return null;
        const o = clamp((T - pt.t0) / 0.2) * (1 - clamp((T - pt.t1) / 0.3));
        const w0 = pt.at || pinAt(pt.pin);
        const [x, y] = pr(w0[0], w0[1], w0[2]);
        const dx = pt.dx ?? 0, dy = pt.dy ?? -70;
        const col = pt.col || "#fff";
        return <div key={i} style={{ position: "absolute", left: 0, top: 0, opacity: o }}>
          <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={x} y1={y} x2={x + dx} y2={y + dy} stroke="rgba(255,255,255,0.75)" strokeWidth={1.5} />
            <circle cx={x} cy={y} r={5} fill="none" stroke={col} strokeWidth={2} />
          </svg>
          <div style={{ position: "absolute", left: x + dx - 120, top: y + dy - (dy < 0 ? 34 : -4), width: 240, textAlign: "center", fontFamily: sans, fontSize: 25, fontWeight: 700, color: "#F4F6F8", whiteSpace: "nowrap", textShadow: "0 2px 8px #000, 0 0 3px #000" }}>
            <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 5, background: col, marginRight: 8, verticalAlign: "middle", boxShadow: `0 0 10px ${col}` }} />
            {pt.name || PIN_NAME[pt.pin]}<span style={{ color: "#8D949E", fontWeight: 500, marginLeft: 7 }}>{pt.num ?? pt.pin}</span></div>
        </div>;
      })}
      {/* camera look: motion blur on whips, vignette, top fade, edge blur on macro */}
      {pose.blur > 0.05 && <div style={{ position: "absolute", inset: 0, backdropFilter: `blur(${(pose.blur * 6).toFixed(1)}px)` }} />}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 75% 50% at 50% 47%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 640, background: "linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.75) 45%, rgba(0,0,0,0) 100%)" }} />
      {pose.s > 4 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, backdropFilter: `blur(${(5 * clamp((pose.s - 4) / 6)).toFixed(1)}px)`,
        WebkitMaskImage: "radial-gradient(ellipse 62% 34% at 50% 52%, transparent 62%, #000 100%)", maskImage: "radial-gradient(ellipse 62% 34% at 50% 52%, transparent 62%, #000 100%)" }} />}
      <PartLabels labels={(J.labels || []).map((l: any) => ({ ...l, at: [l.at[0], l.at[1], l.at[2] - pose.fz] }))} T={T} cam={cam} />
      {/* readouts: big white number, small unit, counting with ease-out (decimals for Gb/s) */}
      {(J.readouts || []).map((r: any, i: number) => {
        if (T < r.t0 - 0.1 || T > r.t1 + 0.3) return null;
        const o = clamp((T - r.t0) / 0.2) * (1 - clamp((T - r.t1) / 0.3));
        const u = 1 - Math.pow(1 - clamp((T - r.t0) / (r.run ?? 0.6)), 3);
        const v = (r.from ?? 0) + (r.to - (r.from ?? 0)) * u;
        const txt = u >= 1 && r.final ? r.final : v.toFixed(r.dec ?? 0);
        return <div key={i} style={{ position: "absolute", left: r.x, top: r.y, opacity: o, fontFamily: sans, textShadow: "0 2px 14px rgba(0,0,0,0.95)", textAlign: r.align || "left", width: r.w ?? 360 }}>
          {r.label && <div style={{ fontSize: 22, letterSpacing: "0.18em", fontWeight: 600, color: r.lcol || "#A9B3C2" }}>{r.label}</div>}
          <div style={{ fontSize: r.size ?? 96, fontWeight: 800, color: r.col || "#FFFFFF", fontVariantNumeric: "tabular-nums", lineHeight: 1.0 }}>{txt}<span style={{ fontSize: (r.size ?? 96) * 0.36, fontWeight: 700, color: "#C9CED6", marginLeft: 10 }}>{r.unit}</span></div>
          {r.sub && <div style={{ fontSize: 21, color: "#8F98A6", marginTop: 6 }}>{r.sub}</div>}
          {r.bar && <div style={{ marginTop: 10, height: 12, width: 340, background: "#23262B", borderRadius: 6 }}><div style={{ height: 12, width: 340 * r.bar * u, background: r.col || "#fff", borderRadius: 6, boxShadow: `0 0 14px ${r.col || "#fff"}` }} /></div>}
        </div>;
      })}
      {/* tiny honesty tags (owner reference #8 lesson): "Cutaway", "Not to scale", "Data shown in cyan" */}
      {(J.tags || []).map((g: any, i: number) => {
        if (T < g.t0 || T > g.t1 + 0.2) return null;
        const o = clamp((T - g.t0) / 0.2) * (1 - clamp((T - g.t1) / 0.2));
        return <div key={i} style={{ position: "absolute", left: g.x ?? 520, top: g.y ?? 1336, opacity: o * 0.9, fontFamily: sans, fontSize: 21, color: "#8E959F", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{g.text}</div>;
      })}
    </>
  );
};
