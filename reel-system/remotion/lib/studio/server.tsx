import React from "react";
import { clamp } from "../anim";
import { sweepStops } from "./common";
import { Stage3D, Box3D, Cam } from "./three";
import { camAt, evAt, project } from "./journey";
import { HiLeaf } from "./iso";
import { Verdict } from "../Overlays";
import { PartLabels } from "./touch";
import { LAND, CITIES, SPECKS } from "./earth-data";

// The server journey (what-happens-to-a-new-server, owner reference #7: "Recreate this"; the reference sets the bar,
// the shot types and the pacing only; everything here is our own design, drawn in code from the refs.md references).
// ONE world and ONE continuous camera (as journey.tsx / touch.tsx): a plain, unbranded 2U rack server stands on a dark
// studio floor. A stopwatch stands beside it (the hook). Behind it an auth-log terminal scrolls failed logins. The floor
// itself is the IPv4 address map (64 x 64 blocks in Hilbert order, the server on one block); the camera pulls far out
// and a scan sweeps every block. Left of the server stands the certificate-transparency log; a new certificate is
// appended and a bot travels from it to the server. In front, a web folder holds the .env file; a shipping container
// lifts off the lid (an open Docker API) and coins pop out of it; a brick firewall rises in front of the ports, packets
// bounce off it, while a "nat" pipe carries port 8080 around it; then the fixes: a key into port 22, default deny,
// ports closed, the .env moved to a private folder. Values on screen are from research.md; IPs are RFC 5737 ranges.
//
// props.server: { keys (camAt), ev [{t, name, to, dur}], labels (PartLabels), marks [{t0, t1, kind, at}], term [{t, text,
//   col?}] (auth-log lines, appended at t), clock [{t, v}] (stopwatch seconds, eased between), scan {t0, t1},
//   flights [{t0, t1, from: [x,y,z], to: [x,y,z], col, n?, arc?}] (packets in screen space), bounce {t0, t1}, ... }
// World units: px on the floor plane; z up.

export const SV = { x: 230, y: 560, w: 620, d: 600, h: 120 }; // the server box
export const FRONT_Y = SV.y + SV.d;                               // its front (south) face
export const PORTS = [{ n: "22", s: "SSH" }, { n: "80", s: "HTTP" }, { n: "443", s: "HTTPS" }, { n: "2375", s: "DOCKER API" }, { n: "8080", s: "APP" }];
export const portAt = (i: number): [number, number, number] => [SV.x + 300 + i * 62 + 22, FRONT_Y + 1, 48];
export const HL = { watch: "#FFB238", ssh: "#FF6B6B", map: "#3FE0C8", log: "#8FD3FF", env: "#FF9F43", docker: "#4C8DFF", coin: "#F5C542", wall: "#FF7A3D", key: "#34D399" };
export const MAP = { n: 64, c: 60, x0: 540 - 31.5 * 60, y0: 900 - 31.5 * 60, home: [31, 31] as [number, number] };
export const LOG = { x: -620, y: 980, w: 560, h: 600 };          // the CT log board (standing, bottom-centre at x,y)
export const WEB = { x: 170, y: 1330 };                           // the web folder card (standing)
export const HOME = { x: 910, y: 1330 };                          // the private folder card (standing)
export const WATCH = { x: 1010, y: 1240 };                        // the stopwatch (standing)
export const WALL = { x: 150, y: 1290, w: 780, h: 230 };          // the firewall (standing, south of the ports)

const P3: React.CSSProperties = { position: "absolute", transformStyle: "preserve-3d" };
const mono = "'DejaVu Sans Mono', monospace";
const sans = "Inter, 'DejaVu Sans', sans-serif";

// an upright card standing on the floor at (x, y), bottom edge on the floor (or at height z), facing the camera (+y);
// its art is drawn K times large and scaled down in its own transform, so it stays crisp when the camera pushes in
export const Upright: React.FC<{ x: number; y: number; z?: number; w: number; h: number; K?: number; op?: number; rot?: number; vx?: number; children: React.ReactNode }> = ({ x, y, z = 0, w, h, K = 3, op = 1, rot = 0, vx = 0, children }) => (
  <div style={{ ...P3, left: x, top: y, width: 0, height: 0, transform: `translateZ(${z}px) rotateZ(${rot}deg)` }}>
    <div style={{ position: "absolute", left: (-w * K) / 2, top: -h * K, width: w * K, height: h * K, transformOrigin: "50% 100%", transform: `rotateX(-90deg) scale(${1 / K})`, opacity: op }}>
      <svg width={w * K} height={h * K} viewBox={`${vx} 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, overflow: vx ? "hidden" : "visible" }}>{children}</svg>
    </div>
  </div>
);

// ------------------------------------------------------------------------------------------------ Hilbert order
function d2xy(n: number, d: number): [number, number] {
  let x = 0, y = 0, t = d;
  for (let s = 1; s < n; s *= 2) {
    const rx = 1 & (t / 2), ry = 1 & (t ^ rx);
    if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } const tmp = x; x = y; y = tmp; }
    x += s * rx; y += s * ry; t = Math.floor(t / 4);
  }
  return [x, y];
}
const HILBERT: [number, number][] = [...Array(64 * 64)].map((_, d) => d2xy(64, d));
const ORDER: number[] = (() => { const o = new Array(64 * 64); HILBERT.forEach(([x, y], d) => { o[y * 64 + x] = d; }); return o; })();

// ------------------------------------------------------------------------------------------------ the server
// lid (refs.md "rack server"): brushed steel with a moving sheen, two vent fields, a service label, the rail ears
const Lid: React.FC<{ t: number }> = ({ t }) => {
  const { w, d } = SV;
  const [s0, s1, s2] = sweepStops(t, 180, 0.14);
  return (
    <svg width={w} height={d} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id="sv-lid" x1="0" y1="0" x2="1" y2="0.2"><stop offset="0%" stopColor="#5E646D" /><stop offset="45%" stopColor="#8A919B" /><stop offset="100%" stopColor="#4D525A" /></linearGradient>
        <linearGradient id="sv-sh" x1="0" y1="0" x2="1" y2="0.7"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.22} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
        <pattern id="sv-brush" width="300" height="3" patternUnits="userSpaceOnUse"><rect width="300" height="1" fill="#fff" opacity="0.05" /><rect y="2" width="180" height="1" fill="#000" opacity="0.06" /></pattern>
        <pattern id="sv-vent" width="14" height="10" patternUnits="userSpaceOnUse"><rect x="2" y="2" width="9" height="5" rx="2" fill="#15171B" /></pattern>
      </defs>
      <rect width={w} height={d} rx={6} fill="url(#sv-lid)" />
      <rect width={w} height={d} fill="url(#sv-brush)" />
      <rect x={30} y={d - 150} width={w - 60} height={110} rx={4} fill="url(#sv-vent)" />
      <rect x={30} y={40} width={210} height={180} rx={4} fill="url(#sv-vent)" />
      {[0, 1, 2].map((k) => <line key={k} x1={0} x2={w} y1={240 + k * 90} y2={240 + k * 90} stroke="#3B4047" strokeWidth={2} opacity={0.6} />)}
      <rect x={300} y={60} width={250} height={92} rx={6} fill="#ECEFF3" />
      <text x={316} y={92} fontFamily={mono} fontWeight={700} fontSize={22} fill="#1B1F26">srv-01</text>
      <text x={316} y={124} fontFamily={mono} fontSize={19} fill="#3A4150">192.0.2.74</text>
      <rect x={480} y={74} width={56} height={56} fill="#1B1F26" opacity={0.85} />
      {[...Array(25)].map((_, k) => (k * 7) % 3 === 0 ? <rect key={k} x={484 + (k % 5) * 10} y={78 + Math.floor(k / 5) * 10} width={8} height={8} fill="#ECEFF3" /> : null)}
      <rect width={w} height={d} rx={6} fill="url(#sv-sh)" />
      <rect x={1} y={1} width={w - 2} height={d - 2} rx={6} fill="none" stroke="#C9CED6" strokeOpacity={0.35} strokeWidth={2} />
    </svg>
  );
};
// the front panel (2U): eight drive caddies with activity lights, a power button, and the port block. Each port is a
// socket with its number and service under it; port state colours: 0 off, 1 green (open, wanted), 2 red (attacked),
// 3 grey cap (closed), 4 blue (published by Docker)
const FrontArt: React.FC<{ t: number; st: number[]; hit: number[] }> = ({ t, st, hit }) => {
  const { w, h } = SV;
  const col = (s: number) => (s === 1 ? "#34D399" : s === 2 ? "#FF4D4D" : s === 4 ? "#4C8DFF" : s === 5 ? "#FFB238" : "#3A4048");
  return (<>
    <defs>
      <linearGradient id="sv-fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2E333B" /><stop offset="100%" stopColor="#15181D" /></linearGradient>
      <linearGradient id="sv-cad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4A5059" /><stop offset="100%" stopColor="#262A31" /></linearGradient>
      <pattern id="sv-hex" width="8" height="7" patternUnits="userSpaceOnUse"><circle cx="4" cy="3.5" r="2.2" fill="#0A0B0D" /></pattern>
    </defs>
    <rect width={w} height={h} rx={4} fill="url(#sv-fr)" />
    <rect x={0} y={0} width={w} height={3} fill="#9AA1AB" opacity={0.6} />
    {/* rail ears */}
    <rect x={0} y={0} width={18} height={h} fill="#3C424B" /><rect x={w - 18} y={0} width={18} height={h} fill="#3C424B" />
    {/* drive caddies */}
    {[...Array(8)].map((_, k) => {
      const x = 28 + (k % 4) * 64, y = 12 + Math.floor(k / 4) * 52;
      const blink = 0.4 + 0.6 * Math.max(0, Math.sin(t / (3 + k) + k * 1.7));
      return <g key={k}><rect x={x} y={y} width={58} height={46} rx={3} fill="url(#sv-cad)" stroke="#111" strokeWidth={1} />
        <rect x={x + 6} y={y + 8} width={40} height={20} fill="url(#sv-hex)" opacity={0.9} />
        <circle cx={x + 50} cy={y + 38} r={2.6} fill="#34D399" opacity={blink} /></g>;
    })}
    {/* power */}
    <circle cx={292} cy={30} r={9} fill="#1A1D22" stroke="#59606B" strokeWidth={2} /><circle cx={292} cy={30} r={3} fill="#4C8DFF" />
    {/* the port block */}
    <rect x={300} y={8} width={w - 318} height={h - 16} rx={4} fill="#0E1013" stroke="#3A4048" strokeWidth={1.5} />
    {PORTS.map((p, i) => {
      const x = 310 + i * 62, s = st[i] ?? 0, c = col(s), hk = hit[i] ?? 0;
      return <g key={i}>
        <rect x={x - 3} y={22} width={50} height={46} rx={4} fill={c} opacity={s ? 0.18 + 0.5 * hk : 0} />
        {/* RJ45-style socket: an opening with a latch notch and gold contacts */}
        <path d={`M ${x} 26 h 44 v 30 h -12 v 8 h -20 v -8 h -12 Z`} fill="#050607" stroke={s ? c : "#59606B"} strokeWidth={2.2} />
        {[...Array(8)].map((_, k) => <rect key={k} x={x + 6 + k * 4.4} y={29} width={2.2} height={9} fill="#C9A24A" />)}
        {s === 3 && <rect x={x + 1} y={27} width={42} height={36} rx={3} fill="#4A5059" stroke="#6B727D" strokeWidth={1.5} />}
        <circle cx={x + 6} cy={16} r={3.2} fill={c} opacity={s ? 0.6 + 0.4 * hk : 0.5} />
        <text x={x + 22} y={86} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={15} fill="#F2F4F7">{p.n}</text>
        <text x={x + 22} y={100} textAnchor="middle" fontFamily={sans} fontWeight={600} fontSize={7.5} letterSpacing="0.08em" fill="#9AA3B0">{p.s}</text>
      </g>;
    })}
  </>);
};

// ------------------------------------------------------------------------------------------------ props
// a chrome stopwatch (refs.md "stopwatch"): crown and pusher, a white dial with a 60 s scale, a red sweep hand, a
// small digital window; `sec` is the time shown, `red` turns the hand and window red when it stops
const Stopwatch: React.FC<{ sec: number; red: number; t: number }> = ({ sec, red, t }) => {
  const W = 300, H = 380, cx = 150, cy = 222, R = 128;
  const a = ((sec % 60) / 60) * 2 * Math.PI;
  const [s0, s1, s2] = sweepStops(t + 40, 160, 0.16);
  const m = Math.floor(sec / 60), s = sec - m * 60;
  const txt = `${m}:${String(Math.floor(s)).padStart(2, "0")}.${Math.floor((s % 1) * 10)}`;
  const hand = red > 0.5 ? "#E5484D" : "#D33A2C";
  return (<>
    <defs>
      <radialGradient id="sw-case" cx="0.35" cy="0.3" r="0.8"><stop offset="0%" stopColor="#F4F6F8" /><stop offset="45%" stopColor="#A9B0BA" /><stop offset="80%" stopColor="#5D646E" /><stop offset="100%" stopColor="#2C3036" /></radialGradient>
      <radialGradient id="sw-dial" cx="0.45" cy="0.4" r="0.7"><stop offset="0%" stopColor="#FFFFFF" /><stop offset="100%" stopColor="#DCE0E6" /></radialGradient>
      <linearGradient id="sw-sh" x1="0" y1="0" x2="1" y2="1"><stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={0.35} /><stop offset={s2} stopColor="#fff" stopOpacity={0} /></linearGradient>
    </defs>
    {/* bow, crown, pusher */}
    <path d={`M ${cx - 30} 30 a 30 26 0 0 1 60 0`} fill="none" stroke="url(#sw-case)" strokeWidth={10} />
    <rect x={cx - 18} y={40} width={36} height={40} rx={6} fill="url(#sw-case)" />
    <rect x={cx - 12} y={36} width={24} height={10} rx={3} fill="#E8EBEF" />
    <rect x={cx + 82} y={78} width={26} height={30} rx={5} fill="url(#sw-case)" transform={`rotate(38 ${cx + 95} 93)`} />
    <circle cx={cx} cy={cy} r={R + 16} fill="url(#sw-case)" />
    <circle cx={cx} cy={cy} r={R + 4} fill="#22262C" />
    <circle cx={cx} cy={cy} r={R} fill="url(#sw-dial)" />
    {[...Array(60)].map((_, k) => {
      const an = (k / 60) * 2 * Math.PI, big = k % 5 === 0;
      const r0 = R - (big ? 18 : 9);
      return <line key={k} x1={cx + Math.sin(an) * r0} y1={cy - Math.cos(an) * r0} x2={cx + Math.sin(an) * (R - 3)} y2={cy - Math.cos(an) * (R - 3)} stroke="#1B1F26" strokeWidth={big ? 3 : 1.4} />;
    })}
    {[0, 10, 20, 30, 40, 50].map((k) => {
      const an = (k / 60) * 2 * Math.PI;
      return <text key={k} x={cx + Math.sin(an) * (R - 36)} y={cy - Math.cos(an) * (R - 36) + 7} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={19} fill="#1B1F26">{k === 0 ? 60 : k}</text>;
    })}
    {/* the digital window */}
    <rect x={cx - 52} y={cy + 30} width={104} height={36} rx={6} fill="#0F1A12" stroke="#59606B" strokeWidth={1.5} />
    <text x={cx} y={cy + 56} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={23} fill={red > 0.5 ? "#FF6B6B" : "#B8F5C8"}>{txt}</text>
    {/* sweep hand */}
    <line x1={cx - Math.sin(a) * 26} y1={cy + Math.cos(a) * 26} x2={cx + Math.sin(a) * (R - 10)} y2={cy - Math.cos(a) * (R - 10)} stroke={hand} strokeWidth={4} strokeLinecap="round" />
    <circle cx={cx} cy={cy} r={8} fill={hand} /><circle cx={cx} cy={cy} r={3} fill="#F4F6F8" />
    <circle cx={cx} cy={cy} r={R + 16} fill="url(#sw-sh)" />
    <ellipse cx={cx - 40} cy={cy - 70} rx={60} ry={30} fill="#fff" opacity={0.25} transform={`rotate(-30 ${cx - 40} ${cy - 70})`} />
  </>);
};

// a terminal window (refs.md "terminal window"): our own generic chrome (no OS look-alike): a dark slab, a title bar
// with three plain dots, monospace lines that scroll up as new ones arrive
type Line = { t: number; text: string; col?: string };
const Terminal: React.FC<{ w: number; h: number; title: string; lines: Line[]; T: number; rows?: number }> = ({ w, h, title, lines, T, rows = 10 }) => {
  const shown = lines.filter((l) => T >= l.t);
  const last = shown.slice(-rows);
  const k = shown.length ? clamp((T - shown[shown.length - 1].t) / 0.18) : 1;
  const lh = (h - 64) / rows;
  return (<>
    <defs><linearGradient id={`tm-${title.length}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#151922" /><stop offset="100%" stopColor="#0B0D12" /></linearGradient>
      <clipPath id={`tc-${title.length}`}><rect x={10} y={46} width={w - 20} height={h - 54} /></clipPath></defs>
    <rect width={w} height={h} rx={14} fill={`url(#tm-${title.length})`} stroke="#3A4150" strokeWidth={2} />
    <rect width={w} height={38} rx={14} fill="#232936" /><rect y={24} width={w} height={14} fill="#232936" />
    {[0, 1, 2].map((i) => <circle key={i} cx={22 + i * 20} cy={19} r={6} fill="#4A5262" />)}
    <text x={w / 2} y={25} textAnchor="middle" fontFamily={mono} fontSize={14} fill="#9AA3B0">{title}</text>
    <g clipPath={`url(#tc-${title.length})`}>
      {last.map((l, i) => {
        const y = 70 + (i + (last.length >= rows ? 1 - k : 0)) * lh - (last.length >= rows ? lh * (1 - k) * 0 : 0);
        const fresh = i === last.length - 1;
        return <text key={`${l.t}-${i}`} x={18} y={y} fontFamily={mono} fontSize={Math.min(16, lh * 0.62)} fill={l.col || "#C9D1DC"} opacity={fresh ? k : 0.92}>{l.text}</text>;
      })}
    </g>
  </>);
};

// the CT log board (refs.md "certificate transparency log"): an append-only ledger of entries, the new one highlighted
const LogBoard: React.FC<{ T: number; add: number; read: number; rows: string[] }> = ({ T, add, read, rows }) => {
  const { w, h } = LOG;
  const rh = 46;
  return (<>
    <defs><linearGradient id="lg-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#141B26" /><stop offset="100%" stopColor="#0A0E15" /></linearGradient></defs>
    <rect width={w} height={h} rx={16} fill="url(#lg-bg)" stroke={HL.log} strokeOpacity={0.5} strokeWidth={2} />
    <text x={24} y={44} fontFamily={sans} fontWeight={700} fontSize={22} letterSpacing="0.12em" fill="#EAF4FF">CERTIFICATE LOG</text>
    <text x={24} y={72} fontFamily={sans} fontWeight={500} fontSize={16} fill="#8FA3BD">public · append-only · anyone can search</text>
    <line x1={20} x2={w - 20} y1={90} y2={90} stroke="#2A3445" strokeWidth={2} />
    {rows.map((r, i) => {
      const y = 126 + i * rh;
      return <g key={i} opacity={0.75}><text x={24} y={y} fontFamily={mono} fontSize={17} fill="#5F6E85">{(412903870 + i).toLocaleString("en-US")}</text>
        <text x={190} y={y} fontFamily={mono} fontSize={17} fill="#A9B8CC">{r}</text></g>;
    })}
    {/* the new entry slides in at the bottom */}
    {add > 0.01 && <g opacity={add} transform={`translate(0 ${(1 - add) * 30})`}>
      <rect x={12} y={126 + rows.length * rh - 30} width={w - 24} height={42} rx={8} fill={HL.log} opacity={0.18 + 0.15 * read} stroke={HL.log} strokeWidth={2} />
      <text x={24} y={126 + rows.length * rh} fontFamily={mono} fontWeight={700} fontSize={17} fill="#DDF0FF">{(412903870 + rows.length).toLocaleString("en-US")}</text>
      <text x={190} y={126 + rows.length * rh} fontFamily={mono} fontWeight={700} fontSize={18} fill="#FFFFFF">example.com</text>
      <text x={w - 26} y={126 + rows.length * rh} textAnchor="end" fontFamily={sans} fontWeight={700} fontSize={14} fill={HL.log}>NEW</text>
    </g>}
    {/* bots reading the log: thin scan lines sweeping the new row */}
    {read > 0.01 && [0, 1, 2].map((k) => {
      const y = 126 + rows.length * rh - 30 + ((T * 70 + k * 15) % 42);
      return <line key={k} x1={14} x2={w - 14} y1={y} y2={y} stroke="#FF6B6B" strokeWidth={1.5} opacity={0.6 * read} />;
    })}
  </>);
};

// a certificate card (refs.md "TLS certificate padlock"): a padlock and the subject
const CertCard: React.FC = () => (<>
  <rect width={260} height={150} rx={12} fill="#F4F7FB" stroke="#B9C6D8" strokeWidth={2} />
  <rect width={260} height={34} rx={12} fill="#DDE6F2" /><rect y={22} width={260} height={12} fill="#DDE6F2" />
  <text x={16} y={23} fontFamily={sans} fontWeight={700} fontSize={14} letterSpacing="0.1em" fill="#3A4A62">TLS CERTIFICATE</text>
  <path d="M 40 72 v -10 a 16 16 0 0 1 32 0 v 10" fill="none" stroke="#2F6F4E" strokeWidth={5} />
  <rect x={30} y={70} width={52} height={42} rx={6} fill="#3FA36B" /><circle cx={56} cy={88} r={5} fill="#0E3B23" /><rect x={54} y={90} width={4} height={10} fill="#0E3B23" />
  <text x={100} y={76} fontFamily={mono} fontSize={14} fill="#4A5A72">Subject</text>
  <text x={100} y={98} fontFamily={mono} fontWeight={700} fontSize={18} fill="#14202F">example.com</text>
  <text x={100} y={124} fontFamily={mono} fontSize={13} fill="#4A5A72">valid 90 days</text>
</>);

// a folder card (refs.md "file folder"): a manila tab with a path, the files inside
const Folder: React.FC<{ path: string; tag: string; tagCol: string; files: string[]; envIn: number; envHot: number; envRow: number }> = ({ path, tag, tagCol, files, envIn, envHot, envRow }) => (<>
  <path d="M 0 30 q 0 -14 14 -14 h 120 l 18 16 h 238 q 14 0 14 14 v 214 q 0 14 -14 14 h -376 q -14 0 -14 -14 Z" fill="#1B2029" stroke="#3B4454" strokeWidth={2} />
  <path d="M 0 30 q 0 -14 14 -14 h 120 l 18 16" fill="none" stroke="#C9A24A" strokeWidth={3} />
  <text x={18} y={64} fontFamily={mono} fontWeight={700} fontSize={19} fill="#EEF1F5">{path}</text>
  <rect x={250} y={44} width={128} height={28} rx={14} fill={tagCol} opacity={0.2} stroke={tagCol} strokeWidth={1.5} />
  <text x={314} y={63} textAnchor="middle" fontFamily={sans} fontWeight={700} fontSize={14} letterSpacing="0.08em" fill={tagCol}>{tag}</text>
  {files.map((f, i) => <g key={f}><rect x={22} y={88 + i * 36} width={16} height={20} rx={2} fill="#59606B" /><text x={48} y={104 + i * 36} fontFamily={mono} fontSize={17} fill="#B8C1CE">{f}</text></g>)}
  {envIn > 0.01 && <g opacity={envIn}>
    <rect x={14} y={80 + envRow * 36} width={376} height={32} rx={6} fill={HL.env} opacity={0.12 + 0.25 * envHot} stroke={HL.env} strokeWidth={envHot > 0.1 ? 2 : 0} />
    <rect x={22} y={86 + envRow * 36} width={16} height={20} rx={2} fill={HL.env} />
    <text x={48} y={104 + envRow * 36} fontFamily={mono} fontWeight={700} fontSize={18} fill="#FFE3C7">.env</text>
  </g>}
</>);
// the .env file opened (redacted: no real key format)
const EnvCard: React.FC<{ hiP: number; hiK: number }> = ({ hiP, hiK }) => (<>
  <rect width={420} height={210} rx={14} fill="#120E0B" stroke={HL.env} strokeWidth={2.5} />
  <text x={20} y={38} fontFamily={mono} fontWeight={700} fontSize={22} fill="#FFE3C7">.env</text>
  {[["DB_HOST", "localhost", 0], ["DB_PASSWORD", "•••••••••", hiP], ["API_KEY", "••••••••••••", hiK], ["MAIL_PASS", "•••••••", hiP]].map(([k, v, h], i) => (
    <g key={i}>
      {(h as number) > 0.01 && <rect x={10} y={56 + i * 36} width={400} height={32} rx={5} fill={HL.env} opacity={0.25 * (h as number)} />}
      <text x={20} y={79 + i * 36} fontFamily={mono} fontSize={18} fill="#FF9F43">{k}</text>
      <text x={20 + (k as string).length * 11 + 4} y={79 + i * 36} fontFamily={mono} fontSize={18} fill="#E8D6C4">={v}</text>
    </g>))}
</>);

// a generic gold coin with a pickaxe engraved (refs.md "gold coin"; no currency logo)
const Coin: React.FC = () => (<>
  <defs><radialGradient id="cn-g" cx="0.38" cy="0.32" r="0.75"><stop offset="0%" stopColor="#FFF1B8" /><stop offset="45%" stopColor="#F2C23A" /><stop offset="100%" stopColor="#9A6A12" /></radialGradient></defs>
  <circle cx={60} cy={60} r={58} fill="#7A520C" />
  <circle cx={60} cy={58} r={56} fill="url(#cn-g)" />
  <circle cx={60} cy={58} r={44} fill="none" stroke="#B8861E" strokeWidth={3} />
  <path d="M 36 48 q 24 -22 48 0" fill="none" stroke="#7A520C" strokeWidth={7} strokeLinecap="round" />
  <line x1={60} y1={36} x2={60} y2={84} stroke="#7A520C" strokeWidth={6} strokeLinecap="round" />
  <ellipse cx={44} cy={36} rx={14} ry={7} fill="#fff" opacity={0.45} transform="rotate(-30 44 36)" />
</>);

// an SSH key (refs.md "key"): a steel key with a tag
const KeyArt: React.FC = () => (<>
  <defs><linearGradient id="ky-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E9EDF2" /><stop offset="50%" stopColor="#A7AFBA" /><stop offset="100%" stopColor="#5D646E" /></linearGradient></defs>
  <circle cx={46} cy={46} r={40} fill="url(#ky-g)" /><circle cx={46} cy={46} r={14} fill="#0B0D10" />
  <rect x={80} y={38} width={170} height={18} rx={4} fill="url(#ky-g)" />
  <path d="M 200 56 v 18 h 10 v -10 h 10 v 14 h 10 v -22 Z" fill="url(#ky-g)" />
  <rect x={0} y={96} width={160} height={34} rx={8} fill="#0F2A1E" stroke={HL.key} strokeWidth={2} />
  <text x={80} y={119} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={16} fill="#BFF5D8">id_ed25519</text>
</>);

// the firewall: a translucent brick wall, mortar lines glowing; `solid` makes it opaque (default deny), `hit` flashes
const WallArt: React.FC<{ solid: number; hit: number; t: number }> = ({ solid, hit, t }) => {
  const { w, h } = WALL, bw = 60, bh = 28;
  const bricks: React.ReactNode[] = [];
  for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), y = h - (r + 1) * bh;
    const n = ((r * 13 + c * 7) % 5) / 5;
    bricks.push(<rect key={`${r}-${c}`} x={x + 2} y={y + 2} width={bw - 4} height={bh - 4} rx={3} fill={`rgb(${150 + n * 30},${60 + n * 18},${40 + n * 10})`} opacity={0.18 + 0.62 * solid} />);
  }
  return (<>
    <defs><clipPath id="wl-c"><rect width={w} height={h} /></clipPath>
      <linearGradient id="wl-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={HL.wall} stopOpacity={0.05} /><stop offset="100%" stopColor={HL.wall} stopOpacity={0.35} /></linearGradient></defs>
    <rect width={w} height={h} fill="url(#wl-g)" />
    <g clipPath="url(#wl-c)">{bricks}</g>
    <rect width={w} height={h} fill="none" stroke={HL.wall} strokeWidth={3} opacity={0.6 + 0.4 * hit} />
    <rect y={-4} width={w} height={6} fill={HL.wall} opacity={0.5 + 0.3 * Math.sin(t / 6)} />
  </>);
};

// a shipping container (refs.md "shipping container"): corrugated sides in blue, corner castings
const ribs = (c: string, d = "#123A80") => `repeating-linear-gradient(90deg, ${c} 0px, ${c} 10px, ${d} 12px, ${c} 14px)`;

// ------------------------------------------------------------------------------------------------ the world

// ---------------------------------------------------------------------------------------------- the globe
// The pull-out to Earth (owner: "Add the globe part"): a night-side globe drawn in screen space, its radius tied to the
// journey camera's scale (R = GLOBE_K * s), so pulling the camera out shrinks the floor into a pin on one city and the
// globe grows into view around it with no cut. Land outlines and city lights come from Natural Earth 1:110m (public
// domain, earth-data.ts). Arcs are great circles from scattered points to the pin, raised in the middle, with bloom:
// illustrative only (an "Illustration" note shows), not real attack origins or counts.
export const GLOBE_K = 11000;
type GArc = { t: number; lat: number; lon: number; dur?: number };
const D2R = Math.PI / 180;
const vec = (lat: number, lon: number): [number, number, number] => [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)];
export const Globe: React.FC<{ T: number; f: number; op: number; R: number; P: [number, number]; pin: { lat: number; lon: number; label: string; sub: string };
  arcs: GArc[]; spin: number; tilt: number }> = ({ T, f, op, R, P, pin, arcs, spin, tilt }) => {
  // view: centre longitude drifts slowly (rotation), the pin sits up and left of the disc centre
  const lon0 = pin.lon + spin - 3 * T, lat0 = pin.lat - tilt;
  const sl0 = Math.sin(lat0 * D2R), cl0 = Math.cos(lat0 * D2R);
  // a unit vector (x right, y up, z toward the eye) in the view frame
  const view = (v: [number, number, number]): [number, number, number] => {
    // rotate longitude by -lon0 about the polar axis, then tilt by lat0
    const c = Math.cos(-lon0 * D2R), sn = Math.sin(-lon0 * D2R);
    const x1 = v[0] * c - v[1] * sn, y1 = v[0] * sn + v[1] * c, z1 = v[2];
    // now x1 points at lon0 on the equator; orthographic: screen x = y1, screen y = z1 cos - x1 sin, depth = x1 cos + z1 sin
    return [y1, z1 * cl0 - x1 * sl0, x1 * cl0 + z1 * sl0];
  };
  const pv = view(vec(pin.lat, pin.lon));
  const cx = P[0] - R * pv[0], cy = P[1] + R * pv[1];
  const sx = (v: [number, number, number]) => [cx + R * v[0], cy - R * v[1]] as [number, number];
  if (op < 0.01 || R < 5) return null;
  // land outlines: visible runs only (a run breaks where it turns to the far side)
  let land = "";
  if (R < 6000) for (const ring of LAND) {
    let pen = false;
    for (const [lon, lat] of ring) {
      const v = view(vec(lat, lon));
      if (v[2] <= 0.02) { pen = false; continue; }
      const [x, y] = sx(v);
      land += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      pen = true;
    }
  }
  const dots: React.ReactNode[] = [];
  const dr = Math.max(0.8, R / 330);
  if (R < 6000) {
    SPECKS.forEach(([lon, lat], i) => {
      const v = view(vec(lat, lon)); if (v[2] <= 0.05) return;
      const [x, y] = sx(v); const tw = 0.55 + 0.45 * Math.sin(f * 0.07 + i * 1.7);
      dots.push(<circle key={`s${i}`} cx={x} cy={y} r={dr * 0.8} fill="#FFC870" opacity={0.6 * tw * v[2]} />);
    });
    CITIES.forEach(([lon, lat], i) => {
      const v = view(vec(lat, lon)); if (v[2] <= 0.05) return;
      const [x, y] = sx(v);
      dots.push(<circle key={`c${i}`} cx={x} cy={y} r={dr * 2.6} fill="#FFB14A" opacity={0.12 * v[2]} />, <circle key={`cc${i}`} cx={x} cy={y} r={dr * 1.1} fill="#FFE2A8" opacity={0.8 * v[2]} />);
    });
  }
  // arcs: great circles raised in the middle; the head runs to the pin, the trail fades behind it
  const pinV = vec(pin.lat, pin.lon);
  let hits = 0;
  const arcEls: React.ReactNode[] = [];
  arcs.forEach((a, i) => {
    const dur = a.dur ?? 0.9, u = (T - a.t) / dur;
    if (u <= 0 || u > 1.6) return;
    const o = vec(a.lat, a.lon);
    const dot = Math.max(-1, Math.min(1, o[0] * pinV[0] + o[1] * pinV[1] + o[2] * pinV[2])), om = Math.acos(dot);
    if (om < 0.05) return;
    const lift = 0.08 + 0.22 * (om / Math.PI);
    const head = Math.min(1, u), tail = Math.max(0, head - 0.45);
    const fade = u > 1 ? 1 - (u - 1) / 0.6 : 1;
    let d = "", pen = false;
    const N = 28;
    for (let k = 0; k <= N; k++) {
      const w = tail + (head - tail) * (k / N);
      const s1 = Math.sin((1 - w) * om) / Math.sin(om), s2 = Math.sin(w * om) / Math.sin(om), h = 1 + lift * Math.sin(Math.PI * w);
      const v = view([(o[0] * s1 + pinV[0] * s2) * h, (o[1] * s1 + pinV[1] * s2) * h, (o[2] * s1 + pinV[2] * s2) * h]);
      const vis = v[2] > 0 || v[0] * v[0] + v[1] * v[1] > 1;
      if (!vis) { pen = false; continue; }
      const [x, y] = sx(v);
      d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; pen = true;
    }
    if (u >= 1 && u < 1.25) hits = Math.max(hits, 1 - (u - 1) / 0.25);
    if (d) arcEls.push(<path key={i} d={d} fill="none" stroke={HL.ssh} strokeWidth={Math.max(1.2, R / 260)} strokeLinecap="round" opacity={0.85 * fade} />);
  });
  const [px, py] = sx(pv);
  const atm = R * 1.08;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: op }}>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="gl-ocean" cx="42%" cy="38%" r="70%"><stop offset="0%" stopColor="#0E1A2C" /><stop offset="70%" stopColor="#070D18" /><stop offset="100%" stopColor="#03060B" /></radialGradient>
          <radialGradient id="gl-atm" cx="50%" cy="50%" r="50%"><stop offset="86%" stopColor="#3C8CFF" stopOpacity={0} /><stop offset="93%" stopColor="#4F9BFF" stopOpacity={0.35} /><stop offset="100%" stopColor="#4F9BFF" stopOpacity={0} /></radialGradient>
          <filter id="gl-bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={Math.max(2, R / 90)} /></filter>
          <clipPath id="gl-disc"><circle cx={cx} cy={cy} r={R} /></clipPath>
        </defs>
        <circle cx={cx} cy={cy} r={atm} fill="url(#gl-atm)" />
        <circle cx={cx} cy={cy} r={R} fill="url(#gl-ocean)" />
        <g clipPath="url(#gl-disc)">
          <path d={land} fill="none" stroke="#8FB6E6" strokeOpacity={0.6} strokeWidth={Math.max(0.8, R / 420)} strokeLinejoin="round" />
          {dots}
        </g>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#6FB0FF" strokeOpacity={0.55} strokeWidth={Math.max(1, R / 200)} />
        <g filter="url(#gl-bloom)" opacity={0.9}>{arcEls}</g>
        <g>{arcEls}</g>
        {/* the pin: our server */}
        <circle cx={px} cy={py} r={18 + 26 * hits} fill={HL.ssh} opacity={0.25 + 0.35 * hits} filter="url(#gl-bloom)" />
        <circle cx={px} cy={py} r={7} fill="#FFFFFF" />
        <circle cx={px} cy={py} r={12 + 3 * Math.sin(f * 0.25)} fill="none" stroke={hits > 0.05 ? HL.ssh : "#9FD3FF"} strokeWidth={2.5} />
      </svg>
      <div style={{ position: "absolute", left: px - 300, top: py - 86, width: 270, textAlign: "right", fontFamily: mono, textShadow: "0 2px 10px rgba(0,0,0,0.95)" }}>
        <div style={{ fontSize: 24, fontWeight: 700, color: "#EAF4FF" }}>{pin.label}</div>
        <div style={{ fontSize: 20, color: "#8FA3BD" }}>{pin.sub}</div>
      </div>
      <div style={{ position: "absolute", left: 0, width: 1080, top: Math.min(1360, cy + R + 34), textAlign: "center", fontFamily: sans, fontSize: 20, letterSpacing: "0.14em", color: "#6E7787" }}>ILLUSTRATION</div>
    </div>
  );
};

export const ServerJourney: React.FC<{ P: any; T: number; f: number; style: any }> = ({ P, T, f, style }) => {
  const J = P.server;
  const pose = camAt(T, J.keys);
  const q = (name: string, def = 0) => evAt(T, J.ev, name, def);

  // stopwatch time: eased between clock keys
  // clock keys [{t, v, dur?, run?}]: from k.t on the watch shows k.v (+ elapsed time if run); in the dur before k.t it
  // eases from the previous value to k.v (a fast-forward)
  const clockAt = (T: number): number => {
    const ks: { t: number; v: number; dur?: number; run?: boolean }[] = J.clock || [{ t: 0, v: 0, run: true }];
    const held = (k: any, t: number) => k.v + (k.run ? Math.max(0, t - k.t) : 0);
    let i = -1;
    for (let j = 0; j < ks.length; j++) if (T >= ks[j].t - (ks[j].dur ?? 0)) i = j;
    if (i < 0) return ks[0].v;
    const k = ks[i];
    if (T >= k.t || i === 0) return held(k, T);
    const t0 = k.t - (k.dur ?? 0), from = held(ks[i - 1], t0), e = clamp((T - t0) / (k.dur || 1));
    return from + (k.v - from) * (e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2);
  };
  const clock = clockAt(T);

  const watchOp = q("watch", 1), wred = q("wred");
  const termOp = q("term", 0), mapOp = q("map"), scan = q("scan"), logOp = q("log"), add = q("add"), read = q("read");
  const cert = q("cert"), webOp = q("web"), envIn = q("envIn"), envHot = q("envHot"), envOpen = q("envOpen"), hiP = q("hiP"), hiK = q("hiK");
  const box = q("box"), boxLift = q("boxLift"), coins = q("coins");
  const wall = q("wall"), solid = q("solid"), pipe = q("pipe"), keyIn = q("key"), moveEnv = q("moveEnv"), homeOp = q("home");
  const dim = q("dim");

  // port states over time: J.ports [{t, i, s}] (the latest at or before T wins); hits flash on attack flights
  const st = [0, 0, 0, 0, 0];
  for (const p of J.ports || []) if (T >= p.t) st[p.i] = p.s;
  const hit = [0, 0, 0, 0, 0];
  for (const fl of J.flights || []) {
    if (fl.port === undefined) continue;
    const n = fl.n ?? 1;
    for (let k = 0; k < n; k++) {
      const t1 = fl.t0 + ((fl.t1 - fl.t0) * (k + 1)) / n;
      const dt = T - t1;
      if (dt > 0 && dt < 0.35) hit[fl.port] = Math.max(hit[fl.port], 1 - dt / 0.35);
    }
  }

  // perspective: the eye stays in front of everything drawn (a point behind it blanks the frame in the render browser)
  const sx = Math.sin((pose.rx * Math.PI) / 180), cxz = Math.cos((pose.rx * Math.PI) / 180);
  const a = (pose.rz * Math.PI) / 180, nx = Math.sin(a), ny = Math.cos(a);
  const pts: [number, number, number][] = [[SV.x, SV.y, 0], [SV.x + SV.w, FRONT_Y, 0], [SV.x, FRONT_Y, 260], [SV.x + SV.w, FRONT_Y, 260],
    [WATCH.x, WATCH.y, 400], [WEB.x - 220, WEB.y, 300], [HOME.x + 220, HOME.y, 300], [WALL.x, WALL.y, WALL.h], [WALL.x + WALL.w, WALL.y, WALL.h],
    [LOG.x - LOG.w / 2, LOG.y, LOG.h], [LOG.x + LOG.w / 2, LOG.y, LOG.h], [540, 560, 520], [1100, 2000, 60]];
  if (mapOp > 0.01) {
    const s = MAP.n * MAP.c;
    pts.push([MAP.x0, MAP.y0, 0], [MAP.x0 + s, MAP.y0, 0], [MAP.x0, MAP.y0 + s, 0], [MAP.x0 + s, MAP.y0 + s, 0]);
  }
  // the floor is cut to the camera's neighbourhood so its near edge never reaches behind the eye on a deep push-in
  const FL = { x0: Math.max(-1600, pose.fx - 2400 / pose.s), x1: Math.min(2700, pose.fx + 2400 / pose.s), y0: -1300, y1: Math.min(3100, pose.fy + 1250 / pose.s) };
  pts.push([FL.x0, FL.y1, 0], [FL.x1, FL.y1, 0]);
  let reach = 0;
  for (const [x, y, z] of pts) reach = Math.max(reach, ((x - pose.fx) * nx + (y - pose.fy) * ny) * sx + z * cxz);
  const persp = Math.max(1800, pose.s * reach * 1.3 + 300);
  const cam: Cam = { fx: pose.fx, fy: pose.fy, s: pose.s, rx: pose.rx, rz: pose.rz, ry: pose.ry, cx: P.cx ?? 540, cy: (P.cy ?? 900) + q("camDy"), persp };

  // the IPv4 map: blocks in Hilbert order; scanned blocks glow amber on the scan front, then settle dim red
  const mapArt = mapOp > 0.01 ? (() => {
    const N = MAP.n, c = MAP.c, front = scan * N * N;
    const cells: React.ReactNode[] = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = ORDER[y * N + x];
      const home = x === MAP.home[0] && y === MAP.home[1];
      const lit = clamp(q("mapLit") * 70 - Math.hypot(x - 31.5, y - 31.5) * 1.0);
      let fill = "#1C2B33", op = 0.25 + 0.5 * lit;
      if (front > d) { const age = (front - d) / (N * N); fill = age < 0.04 ? "#FFB238" : "#B23A3A"; op = age < 0.04 ? 0.95 : 0.55; }
      if (home) { fill = "#C6F135"; op = 1; }
      cells.push(<rect key={d} x={x * c + 4} y={y * c + 4} width={c - 8} height={c - 8} rx={4} fill={fill} opacity={op} />);
    }
    return cells;
  })() : null;

  // screen-space packets (flights): dots travelling from a world point to another, with an optional arc and bounce
  const flights: React.ReactNode[] = [];
  (J.flights || []).forEach((fl: any, i: number) => {
    const n = fl.n ?? 1;
    for (let k = 0; k < n; k++) {
      const t0 = fl.t0 + ((fl.t1 - fl.t0) * k) / n, dur = fl.dur ?? 0.7;
      const u = (T - t0) / dur;
      if (u < 0 || u > (fl.bounce ? 1.5 : 1)) continue;
      const jit = ((k * 37 + i * 11) % 9) - 4;
      const from = [fl.from[0] + jit * (fl.spread ?? 0), fl.from[1], fl.from[2]], to = [fl.to[0] + jit * (fl.spread ?? 0) * 0.6, fl.to[1], fl.to[2]];
      let uu = Math.min(1, u);
      if (fl.bounce && u > 1) uu = 1 - (u - 1) * 0.6;
      const L = (j: number) => from[j] + (to[j] - from[j]) * uu + (j === 2 ? (fl.arc ?? 0) * Math.sin(Math.PI * uu) : 0);
      const [x, y] = project(cam, L(0), L(1), L(2));
      const col = fl.bounce && u > 1 ? "#FF4D4D" : fl.col || "#FF6B6B";
      const op = fl.bounce && u > 1 ? 1 - (u - 1) * 2 : u > 0.9 && !fl.bounce ? (1 - u) * 10 : 1;
      flights.push(<g key={`${i}-${k}`} opacity={op}>
        <circle cx={x} cy={y} r={(fl.r ?? 7) * 2.2} fill={col} opacity={0.25} />
        <circle cx={x} cy={y} r={fl.r ?? 7} fill={col} />
        {fl.label && <text x={x + 14} y={y - 10} fontFamily={mono} fontSize={18} fontWeight={700} fill="#fff" opacity={0.9}>{fl.label}</text>}
      </g>);
    }
  });

  // the nat pipe (Docker's published port, around the firewall): a lit tube on the floor, drawn in screen space
  const pipePts: [number, number, number][] = [[1240, 2000, 10], [1150, 1500, 10], [1000, 1360, 10], [960, 1240, 10], [770, 1190, 30], [portAt(4)[0], FRONT_Y + 2, 40]];
  const pipePath = pipePts.map(([x, y, z], i) => { const [px, py] = project(cam, x, y, z); return `${i ? "L" : "M"} ${px.toFixed(1)} ${py.toFixed(1)}`; }).join(" ");
  const pipeDots: React.ReactNode[] = [];
  if (pipe > 0.01) for (let k = 0; k < 6; k++) {
    const u = ((T * 0.45 + k / 6) % 1) * (pipePts.length - 1);
    const i = Math.floor(u), e = u - i;
    const A = pipePts[i], B = pipePts[Math.min(i + 1, pipePts.length - 1)];
    const [px, py] = project(cam, A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, A[2] + (B[2] - A[2]) * e);
    pipeDots.push(<circle key={k} cx={px} cy={py} r={7} fill="#BFD4FF" opacity={pipe} />);
  }

  const termLines: Line[] = J.term || [];
  const envLines: Line[] = J.env || [];
  const sweep = sweepStops(f, 200, 0.2);

  return (
    <>
      <Stage3D cam={cam}>
        {/* floor: a big soft pool of light under the server, a faint grid */}
        <div style={{ position: "absolute", left: FL.x0, top: FL.y0, width: FL.x1 - FL.x0, height: FL.y1 - FL.y0, transform: "translateZ(-0.5px)",
          background: `radial-gradient(ellipse 1290px 1144px at ${540 - FL.x0}px ${900 - FL.y0}px, #1E242D 0%, #10141A 45%, rgba(6,8,11,0.85) 72%, rgba(6,8,11,0) 100%)` }} />
        {mapOp > 0.01 && <HiLeaf x={MAP.x0} y={MAP.y0} w={MAP.n * MAP.c} h={MAP.n * MAP.c} K={1} pre="translateZ(0.2px)" op={mapOp}>{mapArt}</HiLeaf>}
        {/* contact shadow under the server */}
        <div style={{ position: "absolute", left: SV.x - 40, top: SV.y - 20, width: SV.w + 80, height: SV.d + 70, borderRadius: 40, background: "#000", opacity: 0.85, filter: "blur(26px)", transform: "translateZ(0.4px)" }} />
        {/* the server */}
        <Box3D x={SV.x} y={SV.y} w={SV.w} d={SV.d} h={SV.h} topBg="#6A717B" top={<Lid t={f} />}
          sides={{ s: "linear-gradient(#2E333B, #15181D)", e: "linear-gradient(to right, #6B727C, #2A2E35)", w: "linear-gradient(to right, #2A2E35, #6B727C)", n: "#2A2E35" }} />
        {/* the front panel in three strips: one big 3D layer gets culled in part by the render browser on deep push-ins */}
        {[0, 1, 2].map((k) => <Upright key={k} x={SV.x + (k + 0.5) * SV.w / 3} y={FRONT_Y + 0.8} w={SV.w / 3} h={SV.h} K={4} vx={k * SV.w / 3 || 0.001}><FrontArt t={f} st={st} hit={hit} /></Upright>)}
        {/* floor reflection of the front panel */}
        <div style={{ position: "absolute", left: SV.x, top: FRONT_Y + 2, width: SV.w, height: 90, transform: "translateZ(0.3px)", background: "linear-gradient(rgba(120,140,170,0.16), rgba(0,0,0,0))" }} />
        {/* the shipping container (open Docker API) on the lid */}
        {box > 0.01 && <Box3D x={SV.x + 300} y={SV.y + 220} w={260} d={140} h={110} z={SV.h + 1 + boxLift * 70} op={box} topBg="#1F4FA8"
          top={<div style={{ position: "absolute", inset: 0, background: ribs("#2A62C9", "#1A3F8A"), opacity: 0.9 }} />}
          sides={{ s: ribs("#2B66D1"), e: ribs("#1E4EA6"), w: ribs("#1E4EA6"), n: "#163A7A" }}
          front={<div style={{ position: "absolute", left: 8, top: 10, color: "#EAF1FF", fontFamily: mono, fontWeight: 700, fontSize: 18 }}>:2375</div>} />}
        {/* coins popping out of the container */}
        {coins > 0.01 && [0, 1, 2].map((k) => {
          const p = clamp(coins * 3 - k), bob = Math.sin(f / 9 + k) * 6;
          return p > 0.01 && <Upright key={k} x={SV.x + 560 + k * 80} y={SV.y + 300} z={SV.h + 70 + boxLift * 45 + p * 45 + bob + k * 14} w={120} h={120} K={3} op={Math.min(1, p * 1.5)}><Coin /></Upright>;
        })}
        {/* the auth-log terminal behind the server */}
        {termOp > 0.01 && <Upright x={540} y={SV.y - 40} z={170} w={700} h={400} K={3} op={termOp}>
          <Terminal w={700} h={400} title="srv-01 · /var/log/auth.log" lines={termLines} T={T} rows={11} /></Upright>}
        {/* the CT log board, left */}
        {logOp > 0.01 && <Upright x={LOG.x} y={LOG.y} w={LOG.w} h={LOG.h} K={2.5} op={logOp}>
          <LogBoard T={T} add={add} read={read} rows={["api.example.net", "mail.example.org", "shop.example.net", "cdn.example.org", "app.example.net", "vpn.example.org", "dev.example.net", "blog.example.org", "img.example.net"]} /></Upright>}
        {cert > 0.01 && cert < 0.999 && <Upright x={LOG.x + 40 - (1 - cert) * 260} y={LOG.y + 10} z={(1 - cert) * 320 + 70} w={260} h={150} K={3} op={Math.min(1, (1 - cert) * 6) * clamp(cert * 5)}><CertCard /></Upright>}
        {/* the web folder (with the .env inside) and the private folder */}
        {webOp > 0.01 && <Upright x={WEB.x} y={WEB.y} w={404} h={270} K={3} op={webOp}>
          <Folder path="/var/www/html" tag="SERVED" tagCol="#FF6B6B" files={["index.html", "app.js"]} envIn={envIn * (1 - moveEnv)} envHot={envHot} envRow={2} /></Upright>}
        {homeOp > 0.01 && <Upright x={HOME.x} y={HOME.y} w={404} h={270} K={3} op={homeOp}>
          <Folder path="/home/app" tag="PRIVATE" tagCol={HL.key} files={["config/"]} envIn={moveEnv} envHot={0} envRow={1} /></Upright>}
        {envOpen > 0.01 && <Upright x={WEB.x + 120} y={WEB.y + 160} z={60 + (1 - envOpen) * 40} w={420} h={210} K={3} op={envOpen}><EnvCard hiP={hiP} hiK={hiK} /></Upright>}
        {/* the request terminal in front of the folder */}
        {q("req") > 0.01 && <Upright x={WEB.x + 40} y={WEB.y + 40} z={0} w={560} h={130} K={3} op={q("req")}>
          <Terminal w={560} h={130} title="access.log" lines={envLines} T={T} rows={2} /></Upright>}
        {/* the stopwatch */}
        {watchOp > 0.01 && <>
          <div style={{ position: "absolute", left: WATCH.x - 130, top: WATCH.y - 40, width: 260, height: 90, borderRadius: 60, background: "#000", opacity: 0.7 * watchOp, filter: "blur(16px)", transform: "translateZ(0.5px)" }} />
          <Upright x={WATCH.x} y={WATCH.y} w={300} h={380} K={3} op={watchOp}><Stopwatch sec={clock} red={wred} t={f} /></Upright></>}
        {/* the firewall */}
        {wall > 0.01 && <Upright x={WALL.x + WALL.w / 2} y={WALL.y} z={-(1 - wall) * WALL.h} w={WALL.w} h={WALL.h} K={2} op={Math.min(1, wall * 3)}><WallArt solid={solid} hit={hit[0]} t={f} /></Upright>}
        {/* the SSH key into port 22 */}
        {keyIn > 0.01 && (() => {
          const [px, , pz] = portAt(0);
          return <Upright x={px + 90 + (1 - keyIn) * 260} y={FRONT_Y + 40 + (1 - keyIn) * 200} z={pz - 50 + (1 - keyIn) * 160} w={260} h={140} K={3} op={Math.min(1, keyIn * 2)}><KeyArt /></Upright>;
        })()}
      </Stage3D>
      {/* packets, the nat pipe and the bots, in screen space over the stage */}
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        {pipe > 0.01 && <>
          <path d={pipePath} fill="none" stroke="#0B1A33" strokeWidth={30} strokeLinejoin="round" strokeLinecap="round" opacity={pipe} />
          <path d={pipePath} fill="none" stroke={HL.docker} strokeWidth={20} strokeLinejoin="round" strokeLinecap="round" opacity={0.75 * pipe} />
          <path d={pipePath} fill="none" stroke="#BFD4FF" strokeWidth={4} strokeLinejoin="round" opacity={0.6 * pipe} />
          {pipeDots}
          {(() => { const [x, y] = project(cam, 1000, 1360, 30); return <g opacity={pipe}><rect x={x + 18} y={y - 22} width={126} height={36} rx={18} fill="#0B1A33" stroke={HL.docker} strokeWidth={2} />
            <text x={x + 81} y={y + 3} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={19} fill="#DCE8FF">nat 8080</text></g>; })()}
        </>}
        {flights}
      </svg>
      {/* verdicts pinned to world points */}
      {(J.marks || []).map((m: any, i: number) => {
        if (T < m.t0 || T > m.t1 + 0.3) return null;
        const [x, y] = project(cam, m.at[0], m.at[1], m.at[2]);
        return <Verdict key={i} f={f} at={Math.round(m.t0 * 30)} kind={m.kind} x={x} y={y} style={style} size={m.size ?? 96} hideAt={Math.round(m.t1 * 30)} />;
      })}
      {/* the globe: the camera pulled out past the floor; the server is the pin */}
      {(() => {
        const g = q("globe"), G = J.globe;
        if (!G || g < 0.01) return null;
        const [px, py] = project(cam, SV.x + SV.w / 2, SV.y + SV.d / 2, SV.h);
        return <>
          <div style={{ position: "absolute", inset: 0, background: "#000", opacity: g }} />
          <Globe T={T} f={f} op={g} R={GLOBE_K * pose.s} P={[px, py]} pin={G.pin} arcs={G.arcs || []} spin={G.spin ?? 22} tilt={G.tilt ?? 16} />
        </>;
      })()}
      {/* camera look: vignette, dim, top fade for captions and labels, edge blur on macro shots */}
      {dim > 0.01 && <div style={{ position: "absolute", inset: 0, background: "#000", opacity: dim }} />}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: "radial-gradient(ellipse 75% 50% at 50% 47%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 700, background: "linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.78) 38%, rgba(0,0,0,0.4) 70%, rgba(0,0,0,0) 100%)" }} />
      {pose.s > 3 && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, backdropFilter: `blur(${(6 * clamp((pose.s - 3) / 4)).toFixed(1)}px)`,
        WebkitMaskImage: "radial-gradient(ellipse 62% 32% at 50% 50%, transparent 55%, #000 100%)", maskImage: "radial-gradient(ellipse 62% 32% at 50% 50%, transparent 55%, #000 100%)" }} />}
      <PartLabels labels={J.labels || []} T={T} cam={cam} />
      {/* readouts pinned in screen space (scan clock), drawn by the shot list */}
      {(J.readouts || []).map((r: any, i: number) => {
        if (T < r.t0 - 0.1 || T > r.t1 + 0.3) return null;
        const a2 = clamp((T - r.t0) / 0.25) * (1 - clamp((T - r.t1) / 0.3));
        const u = clamp((T - r.t0) / (r.run ?? 1));
        const val = r.kind === "clock" ? (() => { const s = Math.round(u * r.to); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; })()
          : r.kind === "count" ? Math.round(u * r.to).toLocaleString("en-US") : r.text;
        return <div key={i} style={{ position: "absolute", left: r.x, top: r.y, opacity: a2, fontFamily: sans, textShadow: "0 2px 12px rgba(0,0,0,0.95)" }}>
          <div style={{ fontSize: 22, letterSpacing: "0.18em", fontWeight: 600, color: "#A9B3C2" }}>{r.label}</div>
          <div style={{ fontSize: r.size ?? 64, fontWeight: 800, color: r.col || "#F5B942", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{val}</div>
          {r.sub && <div style={{ fontSize: 22, color: "#8F98A6", marginTop: 2 }}>{r.sub}</div>}
        </div>;
      })}
    </>
  );
};
