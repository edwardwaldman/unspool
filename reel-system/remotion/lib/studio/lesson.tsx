import React from "react";
import { Img, random, staticFile } from "remotion";

// Product ad "notes-to-lesson-in-minutes" (owner reference #8, 2026-12-13): the reference ad's cut times, camera moves
// and graphic density rebuilt for Unspool with our own UI, characters, papers, numbers and comments. Every beat runs on
// the reel's absolute clock T (seconds); the beat times come from r8/beats.md (frame-by-frame read of the reference).
// Nothing here is traced from the reference: the app is Unspool's own look (src/app/theme.css: forest #0f1d18, lime
// #d3f05a, sage, coral, butter), the characters are Maya (brand/ads/shared) and the Unspool logo (public/icon.svg).
// The important action stays inside the centred square (y 420-1500) so the video also crops to 1:1.

const INK = "#0f1d18", SURF = "#152820", BORDER = "#24402f", CREAM = "#e9f0e4", MUTED = "#8ea595";
const LIME = "#d3f05a", SAGE = "#7fd3a6", CORAL = "#ff8b6c", BUTTER = "#f2d36b", RED = "#e0352b";
const UI = "Inter, system-ui, sans-serif", HAND = "Caveat, cursive", SERIF = "'Source Serif 4', Georgia, serif";
const CX = 540, CY = 1000;

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (T: number, a: number, d: number) => cl((T - a) / d);
const eo = (x: number) => 1 - Math.pow(1 - cl(x), 3);
const eio = (x: number) => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const ob = (x: number, k = 1.9) => { x = cl(x); return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); };
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
const between = (T: number, a: number, b: number) => T >= a && T < b;
// a value through keyframes [[t, v], ...] with ease in-out between them
const keys = (T: number, k: [number, number][]) => {
  if (T <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (T <= k[i][0]) return mix(k[i - 1][1], k[i][1], eio((T - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
};
// a whip's motion blur: rises and falls over [a, b]
const whip = (T: number, a: number, b: number, max: number) => (T < a || T > b ? 0 : max * Math.sin(Math.PI * (T - a) / (b - a)));

// directional motion blur: one SVG filter per id, stdDeviation set per frame
const MB: React.FC<{ id: string; x: number; y: number }> = ({ id, x, y }) => (
  <filter id={id} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={`${x.toFixed(2)} ${y.toFixed(2)}`} /></filter>
);
const mbStyle = (id: string, x: number, y: number): React.CSSProperties => (x + y > 0.3 ? { filter: `url(#${id})` } : {});

const abs = (x: number, y: number, w: number, h: number, extra: React.CSSProperties = {}): React.CSSProperties =>
  ({ position: "absolute", left: x, top: y, width: w, height: h, ...extra });

// ---------------------------------------------------------------- shared pieces

// The Unspool mark (public/icon.svg shapes): spool, thread, reel with a play button.
export const Logo: React.FC<{ size: number; glow?: number }> = ({ size, glow = 0 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{ display: "block", filter: glow ? `drop-shadow(0 0 ${glow}px ${LIME})` : undefined }}>
    <rect width="64" height="64" rx="12" fill={INK} />
    <rect x="8" y="10" width="26" height="5" fill={CREAM} /><rect x="8" y="49" width="26" height="5" fill={CREAM} />
    <rect x="12" y="15" width="18" height="34" fill={LIME} />
    {[23, 31, 39].map((y) => <rect key={y} x="12" y={y} width="18" height="2" fill={INK} />)}
    <path d="M30 19 H46 V24" fill="none" stroke={LIME} strokeWidth="3" />
    <rect x="38" y="24" width="18" height="30" fill={CREAM} />
    <path d="M44 32 L52 39 L44 46 Z" fill={INK} />
  </svg>
);

const Cursor: React.FC<{ x: number; y: number; T: number; clicks?: number[]; op?: number }> = ({ x, y, T, clicks = [], op = 1 }) => {
  const c = clicks.map((t0) => T - t0).filter((d) => d >= 0 && d < 0.45)[0];
  const press = c !== undefined && c < 0.12 ? 0.86 : 1;
  return (
    <>
      {c !== undefined && (
        <div style={abs(x - 70 * eo(c / 0.45), y - 70 * eo(c / 0.45), 140 * eo(c / 0.45), 140 * eo(c / 0.45), {
          borderRadius: "50%", border: `4px solid ${LIME}`, opacity: (1 - c / 0.45) * op, boxShadow: `0 0 30px ${LIME}` })} />
      )}
      <svg width={54} height={60} viewBox="0 0 18 20" style={{ position: "absolute", left: x - 6, top: y - 4, opacity: op, transform: `scale(${press})`, transformOrigin: "6px 4px",
        filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.55))" }}>
        <path d="M2 1 L2 16 L6 12.5 L8.8 18.5 L11.4 17.3 L8.7 11.5 L14 11.5 Z" fill="#fff" stroke="#0b0f0d" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    </>
  );
};

// sparks: n particles flying out from (x, y) between t0 and t0 + life
const Sparks: React.FC<{ T: number; t0: number; x: number; y: number; n: number; life: number; dist: number; seed: string; col?: string; size?: number; star?: boolean }> =
  ({ T, t0, x, y, n, life, dist, seed, col = LIME, size = 10, star = false }) => {
    const k = T - t0;
    if (k < 0 || k > life + 0.6) return null;
    return (
      <>
        {Array.from({ length: n }).map((_, i) => {
          const r0 = random(`${seed}a${i}`), r1 = random(`${seed}b${i}`), r2 = random(`${seed}c${i}`);
          const dl = r2 * 0.25, kk = (k - dl) / (life * (0.6 + 0.6 * r1));
          if (kk < 0 || kk > 1) return null;
          const a = r0 * Math.PI * 2, d = dist * (0.35 + 0.65 * r1) * eo(kk);
          const s = size * (0.5 + r2) * (1 - kk * 0.6);
          const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
          const op = Math.sin(Math.PI * cl(kk)) * (0.6 + 0.4 * r1);
          if (star) return (
            <svg key={i} width={s * 3} height={s * 3} viewBox="-10 -10 20 20" style={{ position: "absolute", left: px - s * 1.5, top: py - s * 1.5, opacity: op, transform: `rotate(${r0 * 90 + kk * 60}deg)` }}>
              <path d="M0 -10 L2 -2 L10 0 L2 2 L0 10 L-2 2 L-10 0 L-2 -2 Z" fill={col} style={{ filter: `drop-shadow(0 0 4px ${col})` }} />
            </svg>);
          return <div key={i} style={abs(px - s / 2, py - s / 2, s, s, { borderRadius: "50%", background: col, opacity: op, boxShadow: `0 0 ${s * 1.6}px ${col}` })} />;
        })}
      </>
    );
  };

// The background behind every beat: near-black forest, blurred dark slabs drifting (parallax), lime dust, vignette.
const Backdrop: React.FC<{ T: number; px: number; py: number }> = ({ T, px, py }) => (
  <div style={abs(0, 0, 1080, 1920, { background: "radial-gradient(ellipse 70% 45% at 50% 52%, #10231c 0%, #08110e 55%, #030605 100%)", overflow: "hidden" })}>
    {Array.from({ length: 14 }).map((_, i) => {
      const r = (s: string) => random(`slab${s}${i}`);
      const depth = 0.3 + r("d") * 0.7;
      const x = ((r("x") * 1500 - 210 + px * depth + T * 14 * (r("v") - 0.5)) % 1500 + 1500) % 1500 - 210;
      const y = ((r("y") * 2300 - 190 + py * depth - T * 22 * depth) % 2300 + 2300) % 2300 - 190;
      const w = 160 + r("w") * 220, h = w * (0.6 + r("h") * 0.7);
      return <div key={i} style={abs(x, y, w, h, { borderRadius: 18, background: "rgba(36,64,47,0.20)", border: "1px solid rgba(211,240,90,0.06)",
        transform: `rotate(${(r("r") - 0.5) * 24}deg)`, filter: `blur(${(1 - depth) * 6 + 1}px)`, opacity: 0.5 + depth * 0.5 })} />;
    })}
    {Array.from({ length: 46 }).map((_, i) => {
      const r = (s: string) => random(`dust${s}${i}`);
      const x = ((r("x") * 1080 + px * 0.5 + Math.sin(T * 0.7 + i) * 18) % 1080 + 1080) % 1080;
      const y = ((r("y") * 1920 - T * (20 + r("v") * 40) + py * 0.5) % 1920 + 1920) % 1920;
      const s = 2 + r("s") * 4;
      return <div key={`d${i}`} style={abs(x, y, s, s, { borderRadius: "50%", background: LIME, opacity: 0.12 + 0.35 * r("o") * (0.6 + 0.4 * Math.sin(T * 3 + i)), boxShadow: `0 0 ${s * 3}px ${LIME}` })} />;
    })}
    <div style={abs(0, 0, 1080, 1920, { background: "radial-gradient(ellipse 85% 60% at 50% 52%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.75) 100%)" })} />
  </div>
);

// ---------------------------------------------------------------- the reel inside the player (our own reel look)
// Design box 540 x 960, scaled to fit w. eq / maya / graph / dim: 0-1 build states; cap: the reel's own caption.
type ReelState = { eq: number; maya: number; graph: number; dim?: number; cap?: string; capKey?: string; hl?: number; pose?: string; T: number };
const EQ = ["6CO₂", "+", "6H₂O", "→", "C₆H₁₂O₆", "+", "6O₂"];
const CURVE = (u: number) => 1 - Math.exp(-3.2 * u); // rate vs light: rises, then levels off (light saturation)
const ReelFrame: React.FC<{ w: number; s: ReelState }> = ({ w, s }) => {
  const k = w / 540;
  const gx = 46, gy = 300, gw = 448, gh = 300;
  const pts = Array.from({ length: 41 }).map((_, i) => { const u = i / 40; return [gx + 20 + u * (gw - 40), gy + gh - 24 - CURVE(u) * (gh - 70)]; });
  const path = "M " + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ");
  const len = 640;
  return (
    <div style={{ position: "relative", width: 540, height: 960, transform: `scale(${k})`, transformOrigin: "0 0", overflow: "hidden", borderRadius: 34,
      background: "radial-gradient(ellipse 90% 60% at 50% 30%, #1a2e14 0%, #0b1310 60%, #070c0a 100%)", fontFamily: UI }}>
      {/* progress segments + chip */}
      {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} style={abs(22 + i * 84, 18, 78, 5, { borderRadius: 3, background: i === 0 ? LIME : "rgba(255,255,255,0.2)" })} />)}
      <div style={abs(22, 40, 300, 46, { borderRadius: 23, background: "rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.14)", color: CREAM, fontSize: 19, fontWeight: 700,
        display: "flex", alignItems: "center", gap: 10, padding: "0 16px", boxSizing: "border-box" })}><Logo size={24} />Photosynthesis · 1/6</div>
      {/* equation header, written in left to right */}
      <div style={abs(0, 132, 540, 70, { display: "flex", justifyContent: "center", alignItems: "center", gap: 2, color: "#fff", fontSize: 31, fontWeight: 800, letterSpacing: "-0.02em",
        clipPath: `inset(0 ${(1 - s.eq) * 100}% 0 0)` })}>
        {EQ.map((e, i) => <span key={i} style={{ padding: "2px 6px", borderRadius: 6, border: s.hl && Math.floor(s.hl) === i + 1 ? `3px solid ${LIME}` : "3px solid transparent",
          background: s.hl && Math.floor(s.hl) === i + 1 ? "rgba(211,240,90,0.18)" : "transparent", color: e === "+" || e === "→" ? MUTED : "#fff" }}>{e}</span>)}
      </div>
      <div style={abs(60, 212, 420, 3, { background: LIME, transformOrigin: "0 50%", transform: `scaleX(${s.eq})`, boxShadow: `0 0 12px ${LIME}` })} />
      {/* graph panel on a dark grid */}
      <div style={abs(gx, gy, gw, gh, { borderRadius: 18, background: "rgba(4,10,8,0.85)", border: "1px solid rgba(211,240,90,0.18)",
        backgroundImage: "linear-gradient(rgba(211,240,90,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(211,240,90,0.07) 1px, transparent 1px)", backgroundSize: "28px 28px",
        opacity: cl(s.graph * 4) })} />
      <svg width={540} height={960} style={{ position: "absolute", left: 0, top: 0 }}>
        <g opacity={cl(s.graph * 4)}>
          <line x1={gx + 20} y1={gy + gh - 24} x2={gx + gw - 14} y2={gy + gh - 24} stroke={MUTED} strokeWidth={2.5} />
          <line x1={gx + 20} y1={gy + gh - 24} x2={gx + 20} y2={gy + 18} stroke={MUTED} strokeWidth={2.5} />
          <text x={gx + gw - 16} y={gy + gh - 4} fill={MUTED} fontSize={17} fontWeight={600} textAnchor="end">light →</text>
          <text x={gx + 30} y={gy + 36} fill={MUTED} fontSize={17} fontWeight={600}>rate</text>
        </g>
        <path d={path} fill="none" stroke={LIME} strokeWidth={6} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - cl(s.graph))}
          style={{ filter: `drop-shadow(0 0 8px ${LIME})` }} />
      </svg>
      {/* Maya, our recurring student */}
      <div style={abs(-6, 560, 260, 390, { transformOrigin: "50% 100%", transform: `scale(${ob(s.maya)})`, opacity: cl(s.maya * 3) })}>
        <Img src={staticFile(s.pose || "maya-lookup.png")} style={{ width: 260, height: 390, objectFit: "contain" }} />
      </div>
      {/* action rail */}
      {["♥", "↗", "⋯"].map((g, i) => <div key={g} style={abs(466, 640 + i * 78, 56, 56, { borderRadius: 28, background: "rgba(255,255,255,0.12)", color: "#fff", fontSize: 26,
        display: "flex", alignItems: "center", justifyContent: "center" })}>{g}</div>)}
      {/* the reel's own caption */}
      {s.cap && <div style={abs(200, 830, 260, 100, { color: "#fff", fontSize: 32, fontWeight: 800, lineHeight: 1.1, textShadow: "0 3px 12px rgba(0,0,0,0.8)" })}>
        {s.cap.split(" ").map((wd, i) => <span key={i} style={{ color: wd === s.capKey ? LIME : "#fff", marginRight: 8 }}>{wd}</span>)}</div>}
      {s.dim ? <div style={abs(0, 0, 540, 960, { background: "rgba(0,0,0,0.55)", opacity: s.dim })} /> : null}
    </div>
  );
};

// The Unspool app around a playing reel (desktop layout: icon rail, player, "Up next").
const AppShell: React.FC<{ T: number; s: ReelState; pops?: number[]; children?: React.ReactNode }> = ({ T, s, pops = [], children }) => {
  const W = 960, H = 820;
  return (
    <div style={{ position: "relative", width: W, height: H, borderRadius: 30, background: INK, border: `2px solid ${BORDER}`, overflow: "hidden", fontFamily: UI,
      boxShadow: "0 40px 120px rgba(0,0,0,0.7), 0 0 0 1px rgba(211,240,90,0.08), 0 0 80px rgba(211,240,90,0.10)" }}>
      <div style={abs(0, 0, W, 70, { borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 14, padding: "0 26px", boxSizing: "border-box" })}>
        <Logo size={34} /><span style={{ color: CREAM, fontWeight: 800, fontSize: 28, letterSpacing: "-0.03em" }}>unspool</span>
        <span style={{ marginLeft: "auto", color: MUTED, fontSize: 18, fontWeight: 600 }}>Photosynthesis · 6 reels</span>
      </div>
      <div style={abs(0, 70, 74, H - 70, { borderRight: `1px solid ${BORDER}` })}>
        {[0, 1, 2, 3].map((i) => <div key={i} style={abs(20, 28 + i * 66, 34, 34, { borderRadius: 9, background: i === 1 ? LIME : SURF, border: `1px solid ${BORDER}` })} />)}
      </div>
      <div style={abs(100, 92, 400, 711, { borderRadius: 26, overflow: "hidden", boxShadow: "0 0 0 2px rgba(211,240,90,0.25)" })}><ReelFrame w={400} s={s} /></div>
      <div style={abs(530, 96, 400, 40, { color: MUTED, fontSize: 17, fontWeight: 700, letterSpacing: "0.12em" })}>UP NEXT</div>
      {[["Light reactions", "0:52"], ["The Calvin cycle", "0:58"], ["Rate vs light", "0:47"]].map(([t, d], i) => {
        const p = pops.length ? ob((T - pops[i]) / 0.35) : 1;
        return (
          <div key={t} style={abs(530, 136 + i * 120, 400, 104, { borderRadius: 18, background: SURF, border: `1px solid ${BORDER}`, transform: `scale(${p})`, opacity: cl(p * 2),
            display: "flex", alignItems: "center", gap: 16, padding: "0 16px", boxSizing: "border-box" })}>
            <div style={{ width: 50, height: 76, borderRadius: 10, background: "linear-gradient(160deg,#20371d,#0b1310)", border: `1px solid ${BORDER}`, position: "relative" }}>
              <div style={{ position: "absolute", left: 18, top: 28, width: 0, height: 0, borderLeft: `14px solid ${LIME}`, borderTop: "10px solid transparent", borderBottom: "10px solid transparent" }} /></div>
            <div><div style={{ color: CREAM, fontSize: 22, fontWeight: 700 }}>{t}</div><div style={{ color: MUTED, fontSize: 16, marginTop: 4 }}>Reel {i + 2} · {d}</div></div>
          </div>);
      })}
      <div style={abs(530, 520, 400, 120, { borderRadius: 18, border: `1px dashed ${BORDER}`, color: MUTED, fontSize: 18, padding: 18, boxSizing: "border-box", lineHeight: 1.4 })}>
        <span style={{ display: "inline-block", background: LIME, color: INK, fontWeight: 900, fontSize: 13, letterSpacing: "0.08em", padding: "4px 10px", borderRadius: 20 }}>⚡ QUICK CHECK</span>
        <div style={{ marginTop: 8 }}>after every reel</div>
      </div>
      {children}
    </div>
  );
};

// ---------------------------------------------------------------- paper props (our own, written for this ad)

const Desk: React.FC = () => (
  <div style={abs(-400, -300, 1880, 2500, { background: "radial-gradient(ellipse 50% 40% at 50% 45%, #2a2723 0%, #161412 60%, #0a0908 100%)" })}>
    {/* calculator */}
    <div style={abs(80, 760, 300, 480, { borderRadius: 26, background: "#1d1f22", border: "2px solid #33363b", transform: "rotate(-14deg)", boxShadow: "0 30px 60px rgba(0,0,0,0.6)" })}>
      <div style={abs(30, 34, 240, 90, { borderRadius: 8, background: "#7f8f6b" })} />
      {Array.from({ length: 16 }).map((_, i) => <div key={i} style={abs(30 + (i % 4) * 62, 150 + Math.floor(i / 4) * 74, 50, 54, { borderRadius: 10, background: i % 4 === 3 ? "#c9662f" : "#34373d" })} />)}
    </div>
    {/* loose sheets */}
    {[[1180, 640, 9], [1080, 1460, -6], [420, 1500, 12]].map(([x, y, r], i) => (
      <div key={i} style={abs(x, y, 560, 740, { background: "#e9e5dc", transform: `rotate(${r}deg)`, boxShadow: "0 20px 40px rgba(0,0,0,0.5)", borderRadius: 4, opacity: 0.85 })}>
        {Array.from({ length: 12 }).map((_, j) => <div key={j} style={abs(50, 80 + j * 50, j % 3 === 2 ? 260 : 440, 8, { background: "#b8b2a6", borderRadius: 4 })} />)}
      </div>))}
  </div>
);

const QS = [
  ["1.", "Where in the cell does photosynthesis happen?", "the mitochondria", 10],
  ["2.", "Name the two things a plant takes in to make glucose.", "sunlight and soil", 10],
  ["3.", "What gas do plants give off in the light?", "carbon dioxide", 10],
  ["4.", "Why does the rate stop rising in bright light?", "it runs out of light", 10],
] as const;
// The failed test: written for this ad (story prop, not a statistic). score: shown number, marks: 0-4 X marks shown
const TestPaper: React.FC<{ score: number; marks: number; circle: number }> = ({ score, marks, circle }) => (
  <div style={{ position: "relative", width: 860, height: 1120, background: "#f6f3ec", borderRadius: 6, boxShadow: "0 50px 90px rgba(0,0,0,0.65)", fontFamily: SERIF, overflow: "hidden" }}>
    <div style={abs(0, 0, 860, 16, { background: "#2f6f5e" })} />
    <div style={abs(56, 52, 500, 30, { fontFamily: UI, fontSize: 19, fontWeight: 700, letterSpacing: "0.14em", color: "#5b6b64" })}>BIOLOGY · UNIT 4 TEST</div>
    <div style={abs(56, 88, 520, 60, { fontSize: 50, fontWeight: 700, color: "#1d2420" })}>Cell energy</div>
    <div style={abs(56, 160, 600, 40, { fontFamily: UI, fontSize: 20, color: "#5b6b64" })}>Name: <span style={{ fontFamily: HAND, fontSize: 36, color: "#24408f" }}>Maya</span>   ·   40 minutes</div>
    <div style={abs(56, 206, 748, 2, { background: "#c9c2b4" })} />
    <div style={abs(560, 50, 270, 120, { fontFamily: HAND, fontWeight: 700, color: RED, fontSize: 104, lineHeight: 1, textAlign: "right", transform: "rotate(-6deg)" })}>
      {Math.round(score)}<span style={{ fontSize: 54 }}>/100</span></div>
    <svg width={860} height={1120} style={{ position: "absolute", left: 0, top: 0 }}>
      <ellipse cx={720} cy={108} rx={140} ry={74} fill="none" stroke={RED} strokeWidth={6} strokeDasharray={760} strokeDashoffset={760 * (1 - circle)} transform="rotate(-8 720 108)" />
    </svg>
    {QS.map(([n, q, a], i) => (
      <div key={i} style={abs(56, 250 + i * 210, 760, 200)}>
        <div style={{ fontSize: 27, color: "#1d2420", lineHeight: 1.3 }}><b>{n}</b> {q} <span style={{ fontFamily: UI, fontSize: 18, color: "#7a857f" }}>(10 pts)</span></div>
        <div style={{ fontFamily: HAND, fontSize: 46, color: "#24408f", marginTop: 14, marginLeft: 30 }}>{a}</div>
        {i < marks && <>
          <svg width={110} height={110} style={{ position: "absolute", left: 600, top: 62 }}><path d="M18 18 L92 92 M92 18 L18 92" stroke={RED} strokeWidth={9} strokeLinecap="round" /></svg>
          <div style={abs(470, 100, 120, 60, { fontFamily: HAND, fontWeight: 700, color: RED, fontSize: 48 })}>0/10</div>
        </>}
      </div>))}
  </div>
);

const RedPen: React.FC<{ x: number; y: number; rot: number }> = ({ x, y, rot }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 520, height: 34, transformOrigin: "0 50%", transform: `rotate(${rot}deg)`, filter: "drop-shadow(0 18px 14px rgba(0,0,0,0.45))" }}>
    <div style={abs(0, 10, 36, 14, { background: "#3a3a3a", clipPath: "polygon(0 50%, 100% 0, 100% 100%)" })} />
    <div style={abs(34, 4, 60, 26, { background: "linear-gradient(#e8e8e8,#9a9a9a)", borderRadius: 3 })} />
    <div style={abs(92, 0, 428, 34, { background: "linear-gradient(#ff5a4f,#c4231b 60%,#8e140f)", borderRadius: "4px 17px 17px 4px" })} />
    <div style={abs(380, -6, 120, 10, { background: "linear-gradient(#ddd,#888)", borderRadius: 4 })} />
  </div>
);

// Our notes / textbook page (text written for this ad)
const NotesPage: React.FC<{ hl: number }> = ({ hl }) => (
  <div style={{ position: "relative", width: 880, height: 1140, background: "#fbfaf6", borderRadius: 8, boxShadow: "0 50px 100px rgba(0,0,0,0.7)", fontFamily: SERIF, overflow: "hidden" }}>
    <div style={abs(0, 0, 880, 14, { background: "#3a8f7a" })} />
    <div style={abs(56, 46, 760, 28, { fontFamily: UI, fontSize: 18, fontWeight: 700, letterSpacing: "0.16em", color: "#3a8f7a" })}>BIOLOGY · CHAPTER 4 · CELL ENERGY</div>
    <div style={abs(56, 82, 780, 70, { fontSize: 54, fontWeight: 700, color: "#17211d" })}><span style={{ color: "#3a8f7a" }}>4.2</span> How cells make energy</div>
    <div style={abs(56, 176, 768, 214, { border: "2px solid #3a8f7a", borderRadius: 8, padding: "16px 22px", boxSizing: "border-box", fontSize: 24, color: "#2c3a34", lineHeight: 1.45 })}>
      <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 18, letterSpacing: "0.1em", color: "#3a8f7a" }}>LEARNING GOALS</div>
      4.2.1 Say where photosynthesis happens<br />4.2.2 Write the overall equation<br />4.2.3 Explain why light limits the rate
    </div>
    <div style={abs(56, 412, 768, 260, { fontSize: 26, color: "#2c3a34", lineHeight: 1.5 })}>
      Plants, algae and some bacteria capture light in their chloroplasts. The energy is stored in the bonds of glucose,
      which the cell later breaks down to power everything it does.
    </div>
    <div style={abs(56, 640, 768, 300, { background: "#eef6f2", borderLeft: "6px solid #3a8f7a", padding: "18px 24px", boxSizing: "border-box", fontSize: 26, color: "#17211d", lineHeight: 1.5 })}>
      <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 18, letterSpacing: "0.1em", color: "#3a8f7a" }}>DEFINITION</div>
      <span style={{ backgroundImage: `linear-gradient(${BUTTER}, ${BUTTER})`, backgroundRepeat: "no-repeat", backgroundSize: `${hl * 100}% 100%` }}>
        <b>Photosynthesis</b>: light energy turns carbon dioxide and water into glucose and oxygen.</span>
      <div style={{ fontWeight: 700, marginTop: 14, fontSize: 30 }}>6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂</div>
    </div>
    <div style={abs(56, 966, 768, 140, { fontSize: 24, color: "#55635c", lineHeight: 1.5 })}>
      In bright light the rate levels off: something else, such as carbon dioxide, becomes the limit.
    </div>
  </div>
);

// ---------------------------------------------------------------- beats (times: r8/beats.md)
const B = { burst: 0.17, deskIn: 2.40, exam: 2.93, up: 4.10, down: 6.53, page: 6.93, app: 8.07, arc: 10.73, reel: 11.47, eqz: 12.43, graph: 13.30,
  nudge: 14.43, share: 15.37, out: 16.57, quiz: 16.77, tilt: 18.63, why: 19.00, cmts: 20.90, end: 22.60 };
const VIEWS = 61653;

export const LessonAd: React.FC<{ T: number }> = ({ T }) => {
  const defs: React.ReactNode[] = [];
  const layers: React.ReactNode[] = [];
  let bgx = 0, bgy = 0;

  // ---- 0 + 1: burst, then the app with a reel playing (0 - 2.75)
  if (T < 2.75) {
    const rise = eo(lin(T, B.burst, 0.45));
    const out = eio(lin(T, B.deskIn, 0.32));
    const push = eio(lin(T, 0.6, 1.8));
    const by = whip(T, B.deskIn, 2.75, 38);
    defs.push(<MB key="m1" id="lb-m1" x={0} y={by} />);
    const rs: ReelState = { T, eq: lin(T, 0.55, 0.75), maya: lin(T, 1.3, 0.4), graph: lin(T, 1.9, 0.6), cap: "Light is the fuel.", capKey: "fuel." };
    layers.push(
      <div key="app" style={{ position: "absolute", inset: 0, perspective: 1700, perspectiveOrigin: `${CX}px ${CY}px` }}>
        <div style={abs(CX - 480, CY - 410, 960, 820, {
          transform: `translateY(${mix(320, 0, rise) - out * 1500}px) rotateX(${mix(42, 6, rise) - 2 * push + out * 50}deg) rotateY(${mix(-8, 5, push)}deg) scale(${mix(0.72, 1, rise) * (1 + 0.1 * push)})`,
          opacity: cl(rise * 2), ...mbStyle("lb-m1", 0, by) })}>
          <AppShell T={T} s={rs} pops={[1.4, 1.55, 1.7]} />
        </div>
      </div>);
    // the burst: the Unspool mark exploding in lime, then shrinking into the reel's play area
    const k0 = lin(T, 0, 0.17), k1 = eio(lin(T, 0.17, 0.9));
    const bs = T < 0.17 ? mix(0.55, 1.15, eo(k0)) : mix(1.15, 0.18, k1);
    const bx = mix(CX, CX - 480 + 300, k1), byy = mix(CY - 40, CY - 410 + 92 + 355, k1);
    if (T < 1.1) layers.push(
      <div key="burst" style={{ position: "absolute", left: bx - 300, top: byy - 300, width: 600, height: 600, transform: `scale(${bs})`, opacity: 1 - lin(T, 0.85, 0.25) }}>
        <svg width={600} height={600} viewBox="-300 -300 600 600" style={{ position: "absolute", left: 0, top: 0, transform: `rotate(${T * 140}deg)` }}>
          {Array.from({ length: 16 }).map((_, i) => <path key={i} d="M -10 -60 L 0 -290 L 10 -60 Z" fill={LIME} opacity={0.35 + 0.4 * (i % 2)} transform={`rotate(${i * 22.5})`} style={{ filter: "blur(2px)" }} />)}
        </svg>
        <div style={abs(170, 170, 260, 260, { borderRadius: "50%", background: `radial-gradient(circle, ${LIME}aa 0%, ${LIME}33 45%, transparent 70%)` })} />
        <div style={abs(200, 200, 200, 200)}><Logo size={200} glow={30} /></div>
      </div>);
    layers.push(<Sparks key="bsp" T={T} t0={0} x={CX} y={CY - 40} n={40} life={0.9} dist={520} seed="burst" size={12} />);
    layers.push(<Sparks key="bsp2" T={T} t0={1.3} x={CX - 180} y={CY + 200} n={18} life={0.6} dist={240} seed="maya" size={9} star />);
    const ring = lin(T, B.burst, 0.4);
    if (ring > 0 && ring < 1) layers.push(<div key="ring" style={abs(CX - 520 * eo(ring), CY - 40 - 520 * eo(ring), 1040 * eo(ring), 1040 * eo(ring),
      { borderRadius: "50%", border: `6px solid ${LIME}`, opacity: 1 - ring, boxShadow: `0 0 40px ${LIME}` })} />);
    bgy = -out * 300;
  }

  // ---- 2: the desk, camera settles on the test (2.4 - 2.93)
  if (between(T, B.deskIn, B.exam)) {
    const k = eo(lin(T, B.deskIn, 0.4));
    const by = whip(T, B.deskIn, 2.62, 30);
    defs.push(<MB key="m2" id="lb-m2" x={0} y={by} />);
    layers.unshift(
      <div key="desk" style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: `${CX}px ${CY}px`, overflow: "hidden" }}>
        <div style={abs(0, 0, 1080, 1920, { transform: `translateY(${mix(900, 0, k)}px) rotateX(${mix(48, 34, k)}deg) rotateZ(${mix(-10, -4, k)}deg) scale(${mix(0.9, 1.02, k)})`,
          transformOrigin: `${CX}px ${CY}px`, ...mbStyle("lb-m2", 0, by) })}>
          <Desk />
          <div style={abs(CX - 430, CY - 560, 860, 1120, { transform: "rotate(-3deg) scale(0.84)" })}><TestPaper score={100} marks={0} circle={0} /></div>
          <RedPen x={CX + 120} y={CY + 430} rot={-24} />
        </div>
      </div>);
  }

  // ---- 3, 4, 5: the test close-up, whip up to the views counter, whip back down (2.93 - 7.4)
  if (between(T, B.exam, 7.45)) {
    const cutBlur = whip(T, B.exam - 0.02, B.exam + 0.16, 26);
    const up = eio(lin(T, B.up, 0.3)), dn = eio(lin(T, B.down, 0.3));
    const pan = up - dn; // 0: paper, 1: header
    const vb = whip(T, B.up, B.up + 0.3, 34) + whip(T, B.down, B.down + 0.3, 34) + cutBlur;
    defs.push(<MB key="m3" id="lb-m3" x={cutBlur * 0.3} y={vb} />);
    const score = mix(100, 38, eio(lin(T, 3.0, 0.85)));
    const marks = Math.floor(cl((T - 3.05) / 0.17, 0, 4));
    const circle = eo(lin(T, 3.86, 0.2));
    const zoom = mix(1.04, 1.0, eo(lin(T, B.exam, 0.2))) + 0.03 * lin(T, 3.0, 1.1);
    const dim = 0.62 * eo(lin(T, 4.55, 0.3)) * (1 - dn);
    // the pen visits each X as it is drawn
    const mi = cl((T - 3.05) / 0.17, 0, 4.6);
    const penX = CX + 210 + 40 * Math.sin(mi * 9), penY = CY - 310 + Math.min(mi, 4) * 210 - 40;
    const penIn = eo(lin(T, B.exam, 0.18)), penOut = eio(lin(T, 3.95, 0.3));
    const pageUp = eio(lin(T, B.page, 0.4));
    layers.push(
      <div key="exam" style={abs(0, 0, 1080, 1920, { transform: `translateY(${pan * 560}px) scale(${zoom})`, transformOrigin: `${CX}px ${CY}px`, ...mbStyle("lb-m3", cutBlur * 0.3, vb) })}>
        <div style={abs(-200, -200, 1480, 2320, { background: "radial-gradient(ellipse 50% 40% at 50% 50%, #2a2723 0%, #121110 70%)" })} />
        <div style={abs(CX - 430, CY - 560, 860, 1120, { transform: `rotate(-2.5deg) scale(${0.86 * (1 - 0.06 * pageUp)})`, opacity: 1 - 0.5 * pageUp })}>
          <TestPaper score={score} marks={marks} circle={circle} />
          <div style={abs(0, 0, 860, 1120, { background: "#000", opacity: dim })} />
        </div>
        {penOut < 1 && <RedPen x={mix(1300, penX, penIn) + penOut * 600} y={penY + penOut * 300} rot={-28 + 6 * Math.sin(mi * 7)} />}
      </div>);
    // the header above the paper: our reel's insights card
    if (pan > 0.001) {
      layers.push(
        <div key="hdr" style={abs(60, mix(-420, 470, pan), 960, 230, { borderRadius: 26, background: "#0b1210", border: `2px solid ${BORDER}`, fontFamily: UI,
          boxShadow: "0 30px 80px rgba(0,0,0,0.7)", ...mbStyle("lb-m3", 0, vb), padding: "26px 32px", boxSizing: "border-box" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Logo size={58} />
            <div><div style={{ color: CREAM, fontSize: 30, fontWeight: 800 }}>Locker Slam</div><div style={{ color: MUTED, fontSize: 20, marginTop: 2 }}>Reel by Unspool · Instagram · Insights</div></div>
            <div style={{ marginLeft: "auto", color: MUTED, fontSize: 20, fontWeight: 700 }}>13 Dec 2026</div>
          </div>
          <div style={{ display: "flex", gap: 34, marginTop: 26, color: MUTED, fontSize: 21, fontWeight: 600 }}>
            <span>♥ 795 likes</span><span>💬 30 comments</span><span>↗ 15 shares</span>
          </div>
        </div>);
      // the big counter
      const c0 = 4.67, slam = ob(lin(T, c0, 0.22)), roll = lin(T, 4.7, 1.0), lock = T >= 5.7;
      const shrink = eio(lin(T, 6.0, 0.48));
      const val = lock ? VIEWS : Math.floor(VIEWS * (1 - Math.pow(1 - roll, 2.2)));
      const digits = val.toLocaleString("en-US");
      const vblur = lock ? 0 : 10 * (1 - roll) + 2;
      defs.push(<MB key="m4" id="lb-m4" x={0} y={vblur} />);
      if (T >= c0 && T < B.down + 0.05) {
        const sc = slam * mix(1, 0.32, shrink), cx = mix(CX, 760, shrink), cy = mix(1010, 620, shrink);
        layers.push(
          <div key="cnt" style={{ position: "absolute", left: cx - 500, top: cy - 160, width: 1000, height: 320, transform: `scale(${sc})`, opacity: cl(slam * 2) * (1 - lin(T, B.down - 0.1, 0.12)),
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: UI }}>
            <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
              <svg width={110} height={110} viewBox="0 0 24 24" style={{ filter: `drop-shadow(0 0 16px ${LIME})` }}>
                <path d="M1.5 12 C4.5 6 8 4 12 4 C16 4 19.5 6 22.5 12 C19.5 18 16 20 12 20 C8 20 4.5 18 1.5 12 Z" fill="none" stroke={LIME} strokeWidth={2.2} />
                <circle cx={12} cy={12} r={4.2} fill={LIME} />
              </svg>
              <div style={{ fontSize: 196, fontWeight: 800, color: "#fff", letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", textShadow: `0 0 40px rgba(211,240,90,0.45), 0 8px 30px rgba(0,0,0,0.8)`,
                ...mbStyle("lb-m4", 0, vblur) }}>{digits}</div>
            </div>
            <div style={{ color: LIME, fontSize: 38, fontWeight: 800, marginTop: -6, opacity: cl((T - 5.5) * 5) }}>views on our Locker Slam reel</div>
          </div>);
        layers.push(<Sparks key="csp" T={T} t0={4.68} x={CX} y={1010} n={60} life={1.4} dist={620} seed="views" size={14} star col="#fff" />);
        layers.push(<Sparks key="csp2" T={T} t0={5.7} x={CX} y={1010} n={36} life={0.7} dist={520} seed="lock" size={12} />);
        const ring = lin(T, 5.7, 0.3);
        if (ring > 0 && ring < 1) layers.push(<div key="cring" style={abs(CX - 560 * eo(ring), 1010 - 300 * eo(ring), 1120 * eo(ring), 600 * eo(ring),
          { borderRadius: "50%", border: `5px solid ${LIME}`, opacity: 1 - ring, boxShadow: `0 0 50px ${LIME}` })} />);
      }
    }
    bgy = pan * 300;
  }

  // ---- 6: the notes page slides up over the test, the highlighter sweeps (6.93 - 8.4)
  if (between(T, B.page, 8.6)) {
    const k = eo(lin(T, B.page, 0.4));
    const vb = whip(T, B.page, B.page + 0.4, 24);
    defs.push(<MB key="m6" id="lb-m6" x={0} y={vb} />);
    // 8.07: the viewfinder closes on the page, the shutter fires at 8.2, the photo flies into the composer (8.25-8.55)
    const fly = eio(lin(T, 8.24, 0.32));
    const tx = mix(0, -205, fly), ty = mix(0, -112, fly), s = mix(0.85, 0.11, fly);
    layers.push(
      <div key="pageP" style={{ position: "absolute", inset: 0, zIndex: 5, perspective: 1600, perspectiveOrigin: `${CX}px ${CY}px` }}>
        <div style={abs(CX - 440, CY - 570, 880, 1140, { transform: `translate(${tx}px, ${mix(1500, 0, k) + ty}px) rotateX(${mix(38, 0, k)}deg) rotateZ(${mix(6, 1, k) * (1 - fly)}deg) scale(${s * (1 + 0.04 * lin(T, 7.3, 0.8))})`,
          ...mbStyle("lb-m6", 0, vb), opacity: 1 - lin(T, 8.5, 0.08) })}>
          <NotesPage hl={eio(lin(T, 7.45, 0.5))} />
        </div>
      </div>);
  }

  // ---- 7: snap -> Unspool studio -> Unspooling + clock -> reels peel into an arc (8.07 - 10.9)
  if (between(T, 8.05, 11.0)) {
    const appIn = eo(lin(T, 8.26, 0.3));
    const vf = eo(lin(T, B.app, 0.12)) * (1 - lin(T, 8.3, 0.1));
    const flash = T >= 8.2 ? Math.max(0, 1 - (T - 8.2) / 0.16) : 0;
    const launch = eio(lin(T, 9.24, 0.18));
    const peel = lin(T, 10.45, 0.32);
    // the studio composer
    if (T < 9.5) {
      const z = mix(0.9, 1, appIn) * (1 + 0.05 * lin(T, 8.3, 1.0));
      layers.push(
        <div key="studio" style={abs(CX - 480, CY - 410, 960, 820, { transform: `translateY(${mix(120, 0, appIn) - launch * 900}px) scale(${z}) rotateX(${launch * 20}deg)`, opacity: appIn * (1 - launch),
          borderRadius: 30, background: INK, border: `2px solid ${BORDER}`, fontFamily: UI, boxShadow: "0 40px 120px rgba(0,0,0,0.7), 0 0 80px rgba(211,240,90,0.10)", overflow: "hidden" })}>
          <div style={abs(0, 0, 960, 70, { borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 14, padding: "0 26px", boxSizing: "border-box" })}>
            <Logo size={34} /><span style={{ color: CREAM, fontWeight: 800, fontSize: 28, letterSpacing: "-0.03em" }}>unspool</span></div>
          <div style={abs(60, 110, 840, 60, { color: CREAM, fontSize: 46, fontWeight: 800, letterSpacing: "-0.03em" })}>Good evening</div>
          <div style={abs(60, 176, 840, 40, { color: MUTED, fontSize: 22 })}>Snap your notes, or upload a document.</div>
          <div style={abs(60, 250, 840, 300, { borderRadius: 24, background: SURF, border: `2px solid ${T > 8.5 ? LIME : BORDER}`, boxShadow: T > 8.5 ? `0 0 40px rgba(211,240,90,0.25)` : "none" })}>
            {T > 8.45 && <div style={abs(30, 30, 380, 92, { borderRadius: 16, background: INK, border: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 16, padding: "0 16px", boxSizing: "border-box",
              transform: `scale(${ob(lin(T, 8.45, 0.25))})` })}>
              <div style={{ width: 52, height: 66, background: "#fbfaf6", borderRadius: 4, borderTop: "5px solid #3a8f7a" }} />
              <div><div style={{ color: CREAM, fontSize: 21, fontWeight: 700 }}>notes-photo.jpg</div><div style={{ color: MUTED, fontSize: 16 }}>4.2 How cells make energy</div></div>
            </div>}
            <div style={abs(30, 220, 60, 60, { borderRadius: 30, border: `2px solid ${BORDER}`, color: CREAM, fontSize: 28, display: "flex", alignItems: "center", justifyContent: "center" })}>📷</div>
            <div style={abs(740, 216, 70, 70, { borderRadius: 35, background: LIME, color: INK, fontSize: 38, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center",
              transform: `scale(${T > 9.0 && T < 9.12 ? 0.88 : 1})`, boxShadow: `0 0 ${T > 8.9 ? 40 : 0}px ${LIME}` })}>↑</div>
          </div>
          {[0, 1, 2].map((i) => <div key={i} style={abs(60 + i * 286, 590, 268, 180, { borderRadius: 20, background: SURF, border: `1px solid ${BORDER}`, opacity: 0.7 })}>
            <div style={abs(20, 24, 160, 14, { borderRadius: 7, background: "#24402f" })} /><div style={abs(20, 52, 210, 10, { borderRadius: 5, background: "#1d3528" })} />
            <div style={abs(20, 72, 180, 10, { borderRadius: 5, background: "#1d3528" })} /></div>)}
          {T > 8.4 && <Cursor x={keys(T, [[8.4, 980], [8.95, 805]])} y={keys(T, [[8.4, 900], [8.95, 495]])} T={T} clicks={[9.0]} />}
        </div>);
      // floating layered cards around the studio (depth)
      [[-60, 470, -10, 0.8], [880, 560, 8, 0.7], [760, 1440, -6, 0.6]].forEach(([x, y, r, d], i) => layers.push(
        <div key={`fl${i}`} style={abs(x + Math.sin(T * 1.3 + i) * 14, y - T * 30 * d, 260, 170, { borderRadius: 20, background: SURF, border: `1px solid ${BORDER}`, transform: `rotate(${r}deg)`,
          opacity: appIn * 0.75 * (1 - launch), filter: `blur(${(1 - d) * 8}px)`, boxShadow: "0 20px 50px rgba(0,0,0,0.6)" })} />));
    }
    // viewfinder + shutter
    if (vf > 0.01) {
      const g = mix(220, 0, vf);
      layers.push(<div key="vf" style={abs(0, 0, 1080, 1920, { opacity: vf, zIndex: 6 })}>
        {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([sx, sy], i) => <div key={i} style={abs((sx ? 980 - 90 : 60) + (sx ? g : -g), (sy ? 1500 - 90 : 440) + (sy ? g : -g), 90, 90, {
          borderLeft: sx ? "none" : `8px solid ${CREAM}`, borderRight: sx ? `8px solid ${CREAM}` : "none", borderTop: sy ? "none" : `8px solid ${CREAM}`, borderBottom: sy ? `8px solid ${CREAM}` : "none" })} />)}
        <div style={abs(CX - 50, 1360, 100, 100, { borderRadius: "50%", border: `8px solid ${CREAM}`, boxSizing: "border-box", padding: 8 })}><div style={{ width: "100%", height: "100%", borderRadius: "50%", background: CREAM }} /></div>
      </div>);
    }
    if (flash > 0) layers.push(<div key="flash" style={abs(0, 0, 1080, 1920, { background: "#fff", opacity: flash * 0.9, zIndex: 7 })} />);
    // Unspooling: the app's real launch card (spinning ring + logo, the photo checklist) beside a time-lapse clock
    if (T >= 9.24) {
      const inn = eo(lin(T, 9.26, 0.2));
      const STEPS = ["Reading the text in your photo", "Marking key terms and definitions", "Checking numbers and dates", "Cutting it into short lessons", "Planning your reels"];
      const step = Math.floor(cl((T - 9.4) / 0.2, 0, 5));
      const REELS = ["Why cells need energy", "Light reactions", "The Calvin cycle", "Rate vs light", "Where the oxygen comes from", "Quick check"];
      const nReels = Math.floor(cl((T - 10.0) / 0.075, 0, 6));
      const cardOp = 1 - peel;
      layers.push(
        <div key="launch" style={{ position: "absolute", inset: 0, perspective: 1600, perspectiveOrigin: `${CX}px ${CY}px` }}>
          <div style={abs(CX - 480, CY - 430, 960, 860, { transform: `translateY(${mix(500, 0, inn)}px) scale(${mix(0.86, 1, inn) * (1 + 0.04 * lin(T, 9.4, 1.0))}) rotateX(${peel * 30}deg)`, opacity: inn * cardOp,
            borderRadius: 30, background: SURF, border: `2px solid ${BORDER}`, fontFamily: UI, boxShadow: "0 40px 120px rgba(0,0,0,0.7), 0 0 80px rgba(211,240,90,0.12)" })}>
            <div style={abs(40, 40, 96, 96)}>
              <svg width={96} height={96} style={{ position: "absolute", transform: `rotate(${T * 400}deg)` }}><circle cx={48} cy={48} r={42} fill="none" stroke="rgba(211,240,90,0.2)" strokeWidth={6} />
                <path d="M48 6 A42 42 0 0 1 90 48" fill="none" stroke={LIME} strokeWidth={6} strokeLinecap="round" /></svg>
              <div style={abs(26, 26, 44, 44)}><Logo size={44} /></div>
            </div>
            <div style={abs(160, 44, 600, 50, { color: CREAM, fontSize: 40, fontWeight: 800, letterSpacing: "-0.02em" })}>Unspooling</div>
            <div style={abs(160, 96, 600, 30, { color: MUTED, fontSize: 21 })}>notes-photo.jpg · 4.2 How cells make energy</div>
            {/* time-lapse clock */}
            <div style={abs(40, 190, 300, 300, { borderRadius: "50%", background: "radial-gradient(circle at 40% 35%, #1f3a2c, #0b1411)", border: `4px solid ${BORDER}`, boxShadow: "inset 0 0 40px rgba(0,0,0,0.6), 0 0 40px rgba(211,240,90,0.12)" })}>
              {Array.from({ length: 12 }).map((_, i) => <div key={i} style={abs(146, 14, 8, i % 3 ? 16 : 28, { background: i % 3 ? MUTED : CREAM, borderRadius: 4, transformOrigin: "4px 136px", transform: `rotate(${i * 30}deg)` })} />)}
              <div style={abs(144, 70, 12, 84, { background: CREAM, borderRadius: 6, transformOrigin: "6px 80px", transform: `rotate(${(T - 9.26) * 60}deg)` })} />
              <div style={abs(146, 30, 8, 124, { background: LIME, borderRadius: 4, transformOrigin: "4px 120px", transform: `rotate(${(T - 9.26) * 720}deg)`, boxShadow: `0 0 12px ${LIME}` })} />
              <div style={abs(138, 138, 24, 24, { borderRadius: 12, background: LIME })} />
            </div>
            <div style={abs(40, 506, 300, 40, { color: LIME, fontSize: 24, fontWeight: 800, textAlign: "center" })}>minutes, not hours</div>
            {STEPS.map((st, i) => {
              const done = i < step, now = i === step;
              return <div key={st} style={abs(380, 196 + i * 58, 560, 50, { display: "flex", alignItems: "center", gap: 14, color: done ? MUTED : now ? CREAM : "rgba(233,240,228,0.35)", fontSize: 22, fontWeight: now ? 700 : 500 })}>
                <div style={{ width: 30, height: 30, borderRadius: 15, background: done ? LIME : "transparent", border: done ? "none" : `3px solid ${now ? LIME : "rgba(255,255,255,0.15)"}`, color: INK, fontSize: 18, fontWeight: 900,
                  display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{done ? "✓" : ""}</div>{st}{now ? "…" : ""}</div>;
            })}
            <div style={abs(380, 500, 540, 30, { color: MUTED, fontSize: 17, fontWeight: 700, letterSpacing: "0.12em" })}>YOUR REELS</div>
            {REELS.map((r, i) => i < nReels && peel <= 0 ? <div key={r} style={abs(380 + (i % 2) * 280, 536 + Math.floor(i / 2) * 92, 264, 80, { borderRadius: 16, background: INK, border: `1px solid ${BORDER}`,
              display: "flex", alignItems: "center", gap: 12, padding: "0 14px", boxSizing: "border-box", transform: `scale(${ob(lin(T, 10.0 + i * 0.075, 0.2))})` })}>
              <div style={{ width: 34, height: 34, borderRadius: 17, background: LIME, color: INK, fontWeight: 900, fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
              <div style={{ color: CREAM, fontSize: 18, fontWeight: 700, lineHeight: 1.15 }}>{r}</div></div> : null)}
          </div>
        </div>);
    }
    bgy = -launch * 200 - peel * 200;
  }

  // ---- 7 end + 8: the reel cards peel into a 3D arc, the camera pushes into reel 1 (10.45 - 11.5)
  if (between(T, 10.45, B.reel)) {
    const p = eo(lin(T, 10.45, 0.3));
    const spin = keys(T, [[10.45, 50], [10.73, 24], [11.47, 0]]);
    const push = eio(lin(T, 10.95, 0.52));
    const titles = ["Why cells need energy", "Light reactions", "The Calvin cycle", "Rate vs light", "Where the oxygen comes from", "Quick check"];
    layers.push(
      <div key="arc" style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: `${CX}px ${CY}px` }}>
        <div style={abs(CX, CY, 0, 0, { transformStyle: "preserve-3d", transform: `translateZ(${mix(-120, 540, push)}px) rotateX(${mix(16, 0, push)}deg)` })}>
          {[...titles.slice(2), ...titles, ...titles.slice(0, 1)].map((t, i) => {
            const a = (i - 4) * 19 * p, R = mix(80, 1100, p), main = i === 4;
            return (
              <div key={i} style={abs(-170, -300, 340, 600, { transform: `translateZ(${-R}px) rotateY(${a + spin}deg) translateZ(${R}px)`, borderRadius: 26, overflow: "hidden",
                border: `2px solid ${main ? LIME : BORDER}`, boxShadow: main ? `0 0 60px rgba(211,240,90,0.35)` : "0 30px 60px rgba(0,0,0,0.6)", background: INK, backfaceVisibility: "hidden" })}>
                <ReelFrame w={340} s={{ T, eq: 1, maya: main ? 1 : 0, graph: i % 2 ? 0.6 : 1, cap: t, pose: ["maya-lookup.png", "maya-cheer.png", "maya-phone.png"][i % 3] }} />
              </div>);
          })}
        </div>
      </div>);
    const fl = T >= B.reel - 0.06 ? 1 : 0;
    if (fl) layers.push(<div key="fl2" style={abs(0, 0, 1080, 1920, { background: "#fff", opacity: 0.6 })} />);
  }

  // ---- 9, 10, 11: reel 1 playing big; zoom-whip into the equation; hard cut to the graph drawing itself (11.47 - 14.43)
  if (between(T, B.reel, B.nudge + 0.2)) {
    const flash = Math.max(0, 1 - (T - B.reel) / 0.15);
    const push = lin(T, B.reel, 0.96);
    const slide = eio(lin(T, 12.0, 0.4));
    const whipIn = eio(lin(T, B.eqz, 0.2));
    const vb = whip(T, B.eqz, B.eqz + 0.22, 30);
    defs.push(<MB key="m9" id="lb-m9" x={vb} y={vb * 0.4} />);
    const graphPhase = T >= B.graph;
    const W = 660, H = W * 16 / 9;
    // camera: s (scale about the reel point fx, fy in reel px)
    let s = 0.95 + 0.06 * push, fx = 270, fy = 480;
    if (!graphPhase) { s = mix(s, 1.5, slide); fy = mix(fy, 760, slide); s = mix(s, 2.1, whipIn); fy = mix(fy, 172, whipIn);
      fx = mix(fx, keys(T, [[12.5, 80], [12.62, 72], [12.8, 72], [12.86, 178], [13.0, 178], [13.06, 318], [13.2, 318], [13.26, 452]]), whipIn); }
    else { const gp = lin(T, B.graph, 1.2); s = mix(1.62, 1.74, gp); fy = 440; fx = 270; }
    const k = W / 540;
    const hl = !graphPhase && T > 12.62 ? 1 + [0, 2, 4, 6][Math.min(3, Math.floor((T - 12.62) / 0.2))] : 0; // terms step every 0.2 s, the camera follows
    const rs: ReelState = { T, eq: 1, maya: 1, graph: graphPhase ? eio(lin(T, 13.4, 0.85)) : 1, cap: "Light is the fuel.", capKey: "fuel.", hl, pose: "maya-lookup.png",
      dim: !graphPhase ? 0.0 : 0 };
    layers.push(
      <div key="reel" style={abs(0, 0, 1080, 1920, { ...mbStyle("lb-m9", vb, vb * 0.4) })}>
        <div style={abs(CX - fx * k * s, CY - fy * k * s, W, H, { transform: `scale(${s})`, transformOrigin: "0 0", borderRadius: 30, overflow: "hidden",
          boxShadow: "0 0 0 3px rgba(211,240,90,0.35), 0 50px 120px rgba(0,0,0,0.7)" })}>
          <ReelFrame w={W} s={rs} />
          {!graphPhase && T > 12.55 && <div style={abs(0, 0, W, H, { background: "rgba(0,0,0,0.0)" })} />}
        </div>
      </div>);
    // labels under the equation terms (our own), one per highlight
    if (!graphPhase && T > 12.62) {
      const labels = ["carbon dioxide", "water", "glucose", "oxygen"];
      const i = Math.min(3, Math.floor((T - 12.62) / 0.2));
      layers.push(<div key="eqlab" style={abs(140, 1170, 800, 90, { display: "flex", justifyContent: "center", alignItems: "center", fontFamily: UI })}>
        <span style={{ background: LIME, color: INK, fontWeight: 900, fontSize: 46, padding: "10px 26px", borderRadius: 14, transform: `scale(${ob(lin(T, 12.62 + i * 0.2, 0.15))})`,
          boxShadow: `0 0 40px rgba(211,240,90,0.5)` }}>{labels[i]}</span></div>);
    }
    if (graphPhase) {
      layers.push(<Sparks key="gsp" T={T} t0={13.9} x={CX + 260} y={CY - 120} n={22} life={0.6} dist={200} seed="sat" size={10} />);
      if (T > 14.05) layers.push(<div key="sat" style={abs(470, 560, 520, 70, { whiteSpace: "nowrap", fontFamily: UI, color: INK, background: LIME, fontWeight: 900, fontSize: 36, borderRadius: 14, display: "flex",
        alignItems: "center", justifyContent: "center", transform: `scale(${ob(lin(T, 14.05, 0.2))})`, boxShadow: "0 0 40px rgba(211,240,90,0.5)" })}>levels off: light-saturated</div>);
    }
    if (flash > 0) layers.push(<div key="fl3" style={abs(0, 0, 1080, 1920, { background: "#fff", opacity: flash * 0.5 })} />);
    if (T >= B.graph && T < B.graph + 0.05) layers.push(<div key="hc" style={abs(0, 0, 1080, 1920, { background: "#fff", opacity: 0.25 })} />);
    bgx = -fx * 0.2;
  }

  // ---- 12, 13: nudge card, cursor taps Share; the share sheet; whip out (14.43 - 16.77)
  if (between(T, B.nudge, B.quiz)) {
    const zin = eio(lin(T, B.nudge, 0.18));
    const out = eio(lin(T, B.out, 0.2));
    const vb = whip(T, B.nudge, B.nudge + 0.2, 26) + whip(T, B.out, B.out + 0.2, 34);
    defs.push(<MB key="m12" id="lb-m12" x={vb * 0.5} y={vb} />);
    const W = 640, H = W * 16 / 9;
    const sc = mix(1.5, 1, zin) * mix(1, 0.6, out);
    const sheet = eo(lin(T, B.share + 0.03, 0.2));
    const nudge = ob(lin(T, 14.62, 0.3)) * (1 - eio(lin(T, B.share, 0.12)));
    layers.push(
      <div key="nud" style={abs(CX - W / 2, CY - H / 2, W, H, { transform: `scale(${sc})`, opacity: 1 - out, ...mbStyle("lb-m12", vb * 0.5, vb), borderRadius: 30, overflow: "hidden",
        boxShadow: "0 0 0 3px rgba(211,240,90,0.35), 0 50px 120px rgba(0,0,0,0.7)" })}>
        <ReelFrame w={W} s={{ T, eq: 1, maya: 1, graph: 1, cap: "Light is the fuel.", capKey: "fuel.", dim: 0.35 + 0.3 * sheet, pose: "maya-cheer.png" }} />
        {nudge > 0.01 && <div style={abs(24, 520, W - 48, 150, { borderRadius: 24, background: "rgba(10,16,14,0.95)", border: `2px solid ${LIME}`, transform: `scale(${nudge})`, fontFamily: UI,
          display: "flex", alignItems: "center", gap: 16, padding: "0 22px", boxSizing: "border-box", boxShadow: "0 20px 60px rgba(0,0,0,0.6), 0 0 40px rgba(211,240,90,0.3)" })}>
          <div style={{ fontSize: 40 }}>👋</div>
          <div style={{ flex: 1, color: CREAM, fontSize: 26, fontWeight: 700, lineHeight: 1.2 }}>Know someone studying this?</div>
          <div style={{ background: LIME, color: INK, fontWeight: 900, fontSize: 24, padding: "14px 22px", borderRadius: 30, transform: `scale(${T > 15.27 && T < 15.37 ? 0.88 : 1})` }}>Share</div>
        </div>}
        {sheet > 0 && <div style={abs(0, H - 600 * sheet, W, 640, { borderRadius: "28px 28px 0 0", background: SURF, borderTop: `2px solid ${BORDER}`, fontFamily: UI, padding: "26px 28px", boxSizing: "border-box" })}>
          <div style={{ width: 70, height: 6, borderRadius: 3, background: BORDER, margin: "0 auto 22px" }} />
          <div style={{ color: CREAM, fontSize: 32, fontWeight: 800 }}>Share this reel</div>
          <div style={{ color: MUTED, fontSize: 20, marginTop: 6 }}>Photosynthesis · Why cells need energy</div>
          <div style={{ marginTop: 26, height: 76, borderRadius: 18, background: T > 16.0 ? "rgba(127,211,166,0.18)" : INK, border: `2px solid ${T > 16.0 ? SAGE : BORDER}`,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 12, color: T > 16.0 ? SAGE : CREAM, fontSize: 26, fontWeight: 800, transform: `scale(${T > 15.95 && T < 16.05 ? 0.95 : 1})` }}>
            {T > 16.0 ? "✓ Copied link" : "⧉ Copy link"}</div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 26 }}>
            {["Messages", "WhatsApp", "Email", "LinkedIn"].map((n, i) => <div key={n} style={{ textAlign: "center", width: 110, transform: `scale(${ob(lin(T, 15.55 + i * 0.07, 0.25))})` }}>
              <div style={{ width: 76, height: 76, borderRadius: 38, background: INK, border: `2px solid ${BORDER}`, margin: "0 auto", color: CREAM, fontSize: 30, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {["✉", "☏", "@", "in"][i]}</div>
              <div style={{ color: MUTED, fontSize: 17, marginTop: 8 }}>{n}</div></div>)}
          </div>
        </div>}
        {T > 14.9 && T < 16.3 && <Cursor x={keys(T, [[14.9, 640], [15.25, 470], [15.6, 470], [15.92, 290]])} y={keys(T, [[14.9, 860], [15.25, 597], [15.6, 597], [15.92, 712]])} T={T} clicks={[15.27, 15.97]} />}
      </div>);
    layers.push(<Sparks key="nsp" T={T} t0={B.nudge} x={CX} y={CY} n={34} life={0.5} dist={560} seed="nudge" size={12} col={CORAL} />);
    layers.push(<Sparks key="nsp2" T={T} t0={14.62} x={CX} y={CY - 10} n={20} life={0.5} dist={300} seed="nud2" size={10} star />);
    const fl = T >= 16.68 ? Math.max(0, 1 - (T - 16.68) / 0.12) : 0;
    if (fl) layers.push(<div key="fl4" style={abs(0, 0, 1080, 1920, { background: "#fff", opacity: fl * 0.85 })} />);
  }

  // ---- 15, 16, 17: the app, the quick check, a tap, Correct + the why, Up next (16.77 - 21.1)
  if (T >= B.quiz) {
    const zin = eo(lin(T, B.quiz, 0.22));
    const push = eio(lin(T, 16.9, 1.0));
    const zq = eio(lin(T, 18.0, 0.3));
    const tilt = Math.sin(Math.PI * lin(T, B.tilt, 0.3)) * 4;
    const pull = eio(lin(T, B.cmts, 0.2));
    const quizIn = eo(lin(T, 17.25, 0.3));
    const tapped = T >= 18.0, reveal = T >= 18.3;
    const whyType = lin(T, 18.7, 1.0);
    const upNext = eo(lin(T, 20.2, 0.3));
    // camera onto the player area of the shell (player box centre in shell px: 300, 447)
    const s = mix(mix(0.9, 1, zin) * (1 + 0.06 * push) * mix(1, 1.42, zq), 0.5, pull);
    const fx = mix(mix(480, 300, zq), 480, pull), fy = mix(mix(410, 447, zq), 410, pull);
    const why = "Light splits water, and that is where the oxygen comes from.";
    const QW = 360;
    layers.push(
      <div key="qz" style={{ position: "absolute", inset: 0, perspective: 1700, perspectiveOrigin: `${CX}px ${CY}px` }}>
        <div style={abs(CX - fx, mix(CY, 655, pull) - fy, 960, 820, { transform: `scale(${s}) rotateY(${tilt}deg) rotateX(${-tilt * 0.5}deg)`, transformOrigin: `${fx}px ${fy}px` })}>
          <AppShell T={T} s={{ T, eq: 1, maya: 1, graph: 1, cap: "Light is the fuel.", capKey: "fuel.", dim: quizIn * 0.8, pose: reveal ? "maya-cheer.png" : "maya-lookup.png" }}>
            {quizIn > 0 && <div style={abs(112, 200, QW + 16, 520, { transform: `translateY(${mix(60, 0, quizIn)}px) scale(${mix(0.9, 1, quizIn)}) rotate(${mix(-1.5, 0, quizIn)}deg)`, opacity: quizIn,
              borderRadius: 24, background: "rgba(10,16,14,0.96)", border: `2px solid ${reveal ? SAGE : "rgba(255,255,255,0.16)"}`, fontFamily: UI, padding: "20px 18px", boxSizing: "border-box",
              boxShadow: reveal ? `0 0 0 3px ${SAGE}, 0 0 50px rgba(127,211,166,0.4)` : "0 18px 50px rgba(0,0,0,0.45)" })}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ background: LIME, color: INK, fontWeight: 900, fontSize: 13, letterSpacing: "0.08em", padding: "5px 11px", borderRadius: 20, transform: "rotate(-4deg)", display: "inline-block" }}>⚡ QUICK CHECK</span>
                {reveal && <span style={{ color: SAGE, fontWeight: 900, fontSize: 19, transform: `scale(${ob(lin(T, 18.3, 0.25))})`, display: "inline-block" }}>🎉 Correct</span>}
              </div>
              <div style={{ color: "#fff", fontSize: 21, fontWeight: 700, lineHeight: 1.3, marginTop: 14 }}>In photosynthesis, where does the oxygen come from?</div>
              {["Carbon dioxide", "Water", "Glucose"].map((o, i) => {
                const right = i === 1, on = reveal && right, sel = tapped && right;
                return <div key={o} style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 12, borderRadius: 16, padding: "11px 12px", fontSize: 18, fontWeight: 600, color: "#fff",
                  border: `2px solid ${on ? SAGE : sel ? LIME : "rgba(255,255,255,0.16)"}`, background: on ? "rgba(127,211,166,0.22)" : "rgba(255,255,255,0.04)",
                  opacity: reveal && !right ? 0.4 : 1, transform: `scale(${on ? 1 + 0.05 * Math.sin(Math.PI * lin(T, 18.3, 0.35)) : 1})` }}>
                  <span style={{ width: 30, height: 30, borderRadius: 15, background: on ? SAGE : [LIME, "#8fd3ff", BUTTER][i], color: INK, fontWeight: 900, fontSize: 14,
                    display: "flex", alignItems: "center", justifyContent: "center" }}>{on ? "✓" : "ABC"[i]}</span>{o}</div>;
              })}
              <div style={{ marginTop: 14, color: "rgba(255,255,255,0.88)", fontSize: 16.5, lineHeight: 1.35, minHeight: 70 }}>
                {whyType > 0 && <><span style={{ color: SAGE, fontWeight: 900 }}>+1 🧠 </span>{why.slice(0, Math.round(why.length * whyType))}</>}
              </div>
            </div>}
            {upNext > 0 && <div style={abs(530, 660, 400, 130, { borderRadius: 20, background: SURF, border: `2px solid ${LIME}`, transform: `translateX(${mix(80, 0, upNext)}px)`, opacity: upNext,
              padding: "18px 20px", boxSizing: "border-box", fontFamily: UI, boxShadow: "0 0 40px rgba(211,240,90,0.25)" })}>
              <div style={{ color: MUTED, fontSize: 15, fontWeight: 800, letterSpacing: "0.12em" }}>UP NEXT</div>
              <div style={{ color: CREAM, fontSize: 26, fontWeight: 800, marginTop: 6 }}>Light reactions</div></div>}
            {T > 17.5 && T < 18.7 && <Cursor x={keys(T, [[17.5, 640], [17.95, 300]])} y={keys(T, [[17.5, 760], [17.95, 395]])} T={T} clicks={[18.0]} />}
          </AppShell>
        </div>
      </div>);
    layers.push(<Sparks key="cf" T={T} t0={18.3} x={CX} y={CY - 160} n={50} life={1.0} dist={520} seed="conf" size={14} col={SAGE} />);
    layers.push(<Sparks key="cf2" T={T} t0={18.32} x={CX} y={CY - 160} n={30} life={1.0} dist={460} seed="conf2" size={12} col={BUTTER} star />);
    bgy = pull * 200;
  }

  // ---- 18: the comments sheet (real comments from our Locker Slam reel, names anonymised, no photos) (20.9 - 23.12)
  if (T >= B.cmts) {
    const up = eo(lin(T, B.cmts, 0.18));
    const rows: [string, string, string, boolean][] = [
      ["unspool.cc", "try it free at unspool.cc 📚", "", true],
      ["user_1", "Ahh almost almost", "18", false],
      ["user_2", "I GOT IT OMG", "2", false],
      ["user_3", "Unspool is an adverb 🔥", "", false],
    ];
    const glow = Math.sin(Math.PI * lin(T, 21.9, 0.6));
    layers.push(
      <div key="cm" style={abs(40, mix(1960, 900, up), 1000, 620, { borderRadius: "34px 34px 26px 26px", background: "#101513", border: `2px solid ${BORDER}`, fontFamily: UI, padding: "20px 34px", boxSizing: "border-box",
        boxShadow: "0 -30px 80px rgba(0,0,0,0.7)" })}>
        <div style={{ width: 80, height: 7, borderRadius: 4, background: BORDER, margin: "0 auto 16px" }} />
        <div style={{ color: CREAM, fontSize: 30, fontWeight: 800, textAlign: "center", marginBottom: 14 }}>Comments</div>
        {rows.map(([u, c, likes, pin], i) => {
          const rp = eo(lin(T, B.cmts + 0.12 + i * 0.12, 0.25));
          return <div key={u} style={{ display: "flex", alignItems: "center", gap: 18, padding: "14px 14px", borderRadius: 18, opacity: rp, transform: `translateY(${(1 - rp) * 30}px)`,
            background: pin ? `rgba(211,240,90,${0.08 + 0.12 * glow})` : "transparent", border: pin ? `2px solid rgba(211,240,90,${0.3 + 0.5 * glow})` : "2px solid transparent", marginTop: 6 }}>
            {pin ? <Logo size={58} /> : <div style={{ width: 58, height: 58, borderRadius: 29, background: "#2b3330", color: MUTED, fontWeight: 800, fontSize: 22, display: "flex", alignItems: "center", justifyContent: "center" }}>U{i}</div>}
            <div style={{ flex: 1 }}>
              <div style={{ color: MUTED, fontSize: 19, fontWeight: 700 }}>{u}{pin ? " · pinned" : ""}</div>
              <div style={{ color: CREAM, fontSize: 28, fontWeight: 600, marginTop: 2 }}>{c}</div>
            </div>
            <div style={{ color: MUTED, fontSize: 20, textAlign: "center", width: 50 }}>♡<div style={{ fontSize: 16 }}>{likes}</div></div>
          </div>;
        })}
      </div>);
    // ---- 19: the end card drops in (22.6 - 23.12)
    const ec = ob(lin(T, B.end, 0.3), 1.6);
    if (T >= B.end) layers.push(
      <div key="end" style={abs(CX - 420, 560, 840, 260, { transform: `translateY(${mix(-500, 0, cl(ec))}px) scale(${mix(0.8, 1, ec)})`, borderRadius: 34, background: INK, border: `3px solid ${LIME}`,
        boxShadow: "0 30px 90px rgba(0,0,0,0.75), 0 0 70px rgba(211,240,90,0.35)", display: "flex", alignItems: "center", gap: 34, padding: "0 44px", boxSizing: "border-box", fontFamily: UI })}>
        <Logo size={150} glow={10} />
        <div><div style={{ color: CREAM, fontSize: 92, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>unspool<span style={{ color: LIME }}>.cc</span></div>
          <div style={{ color: MUTED, fontSize: 30, marginTop: 10, fontWeight: 600 }}>notes → reels → quick checks</div></div>
      </div>);
    if (T >= B.end) layers.push(<Sparks key="esp" T={T} t0={B.end + 0.1} x={CX} y={690} n={36} life={0.5} dist={520} seed="end" size={12} star />);
  }

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, overflow: "hidden", background: "#000" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}><defs>{defs}</defs></svg>
      <Backdrop T={T} px={bgx} py={bgy} />
      {layers}
      {/* below the centred square stays dark too (IG caption zone; the 1:1 crop ends at 1500) */}
      <div style={abs(0, 1440, 1080, 480, { zIndex: 19, background: "linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0.9) 80px, #000 130px)" })} />
      {/* the caption band stays dark (captions sit above the centred square) */}
      <div style={abs(0, 0, 1080, 440, { zIndex: 20, background: "linear-gradient(to bottom, rgba(0,0,0,0.92) 0px, rgba(0,0,0,0.85) 330px, rgba(0,0,0,0) 440px)" })} />
    </div>
  );
};
