import React from "react";
import { prog, easeOut } from "../anim";
import { Quad, quadMatrix, bil, quadPath, sub, AppleLogo, NvidiaWordmark, NvidiaEye, NvidiaWord, sweepStops, C } from "./common";

// Two laptops on a black studio floor, same camera angle (slightly above, straight on), both drawn in code as
// extremely realistic animated art (owner 2026-12-13: "extremely realistic animated not photos"); the photos in refs.md
// are references only, never in frames:
//  - "mac": a 14-inch MacBook Pro (refs.md "MacBook Pro 14"): silver brushed aluminium with a moving anisotropic
//    highlight, black glass display with a notch and thin bezel, black keyboard well with white legends, speaker
//    grilles either side, a wide glass trackpad, the front finger scoop.
//  - "pc": a 16-inch gaming laptop (refs.md "Gaming laptop"): Eclipse-grey aluminium as bright as the Mac, a thicker
//    lid and chin, a vented hinge bar, a full keyboard with number pad and a white backlight glowing round the caps,
//    a large trackpad. No maker's logo or sticker (its chip badge carries the NVIDIA mark).
// Both share one 1145 x 1112 box and one geometry, so they sit on the same floor at the same angle.
export const BOX = { w: 1145, h: 1112 };
const LID: Quad = [[132, 20], [1013, 20], [972, 588], [173, 588]];
const DECK: Quad = [[173, 600], [972, 600], [1135, 1066], [10, 1066]];
const MAC_SCREEN: Quad = sub(LID, 0.016, 0.03, 0.984, 0.968);
const PC_SCREEN: Quad = sub(LID, 0.03, 0.05, 0.97, 0.905);
export const SCREEN: Record<string, Quad> = { mac: MAC_SCREEN, pc: PC_SCREEN };

// keyboard rows: [height share, [width units...], [legends...]]
export const ROWS_MAC: [number, number[], string[]][] = [
  [0.62, [1.5, ...Array(12).fill(1), 1.5], ["esc", "☼", "☀", "▦", "⌕", "♪", "☾", "⏪", "⏯", "⏩", "◁", "◁)", "◁))", ""]],
  [1, [...Array(13).fill(1), 2], ["~", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "delete"]],
  [1, [1.5, ...Array(12).fill(1), 1.5], ["tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"]],
  [1, [1.75, ...Array(11).fill(1), 2.25], ["caps lock", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "return"]],
  [1, [2.25, ...Array(10).fill(1), 2.75], ["shift", "Z", "X", "C", "V", "B", "N", "M", "<", ">", "?", "shift"]],
  [1, [1, 1, 1.25, 1.5, 4.5, 1.5, 1.25, 1, 1, 1], ["fn", "control", "option", "command", "", "command", "option", "◀", "▲▼", "▶"]],
];
export const ROWS_PC: [number, number[], string[]][] = [
  [0.62, [1, ...Array(12).fill(1), 1, 1, 1, 1, 1, 1], ["Esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "PrtSc", "Ins", "Del", "Home", "End", "PgUp"]],
  [1, [...Array(13).fill(1), 2, 1, 1, 1, 1], ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "Back", "Num", "/", "*", "-"]],
  [1, [1.5, ...Array(12).fill(1), 1.5, 1, 1, 1, 1], ["Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\", "7", "8", "9", "+"]],
  [1, [1.75, ...Array(11).fill(1), 2.25, 1, 1, 1, 1], ["Caps", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "Enter", "4", "5", "6", "+"]],
  [1, [2.25, ...Array(10).fill(1), 2.75, 1, 1, 1, 1], ["Shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "Shift", "1", "2", "3", "↵"]],
  [1, [1.25, 1, 1, 1.25, 5, 1.25, 1.25, 1, 1, 1, 2, 1, 1], ["Ctrl", "Fn", "⊞", "Alt", "", "Alt", "Ctrl", "◀", "▲▼", "▶", "0", ".", "↵"]],
];

export const Keyboard: React.FC<{ q: Quad; rows: [number, number[], string[]][]; total: number; cap: string; legend: string; glow?: string; id: string }> = ({ q, rows, total, cap, legend, glow, id }) => {
  const hs = rows.reduce((a, r) => a + r[0], 0);
  const out: React.ReactNode[] = [];
  let v = 0;
  rows.forEach(([h, ws, ls], r) => {
    const v0 = v / hs, v1 = (v + h) / hs; v += h;
    const scale = ws.reduce((a, b) => a + b, 0) / total;
    let u = 0;
    ws.forEach((w, c) => {
      const u0 = (u / total) / scale * (scale), u1 = ((u + w) / total); u += w;
      const k = sub(q, u0 + 0.0035, v0 + 0.05, u1 - 0.0035, v1 - 0.05);
      const top = sub(k, 0.05, 0.02, 0.95, 0.8);
      const [cx, cy] = bil(top, 0.5, 0.5);
      const kh = Math.abs(bil(top, 0.5, 1)[1] - bil(top, 0.5, 0)[1]);
      const kw = Math.abs(bil(top, 1, 0.5)[0] - bil(top, 0, 0.5)[0]);
      const label = ls[c] ?? "";
      const fs = Math.min(kh * (label.length > 2 ? 0.34 : 0.5), (kw * 1.6) / Math.max(1, label.length));
      out.push(<g key={`${r}-${c}`}>
        {glow && <path d={quadPath(k)} fill={glow} opacity={0.55} filter={`url(#${id}-kglow)`} />}
        <path d={quadPath(k)} fill="#050506" />
        <path d={quadPath(top)} fill={cap} />
        <path d={quadPath(sub(top, 0, 0, 1, 0.12))} fill="#fff" opacity={0.08} />
        {label && <text x={cx} y={cy + fs * 0.35} fontSize={fs} fill={legend} textAnchor="middle" fontFamily="Inter, Helvetica, Arial, sans-serif" fontWeight={500}
          style={glow ? { filter: `drop-shadow(0 0 2px ${glow})` } : undefined}>{label}</text>}
      </g>);
    });
  });
  return <>{out}</>;
};

// dotted speaker grille inside a quad
export const Grille: React.FC<{ q: Quad; cols: number; rows: number; fill: string }> = ({ q, cols, rows, fill }) => {
  const d: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const [x, y] = bil(q, (c + 0.5) / cols, (r + 0.5) / rows); d.push(<circle key={`${r}-${c}`} cx={x} cy={y} r={1.6} fill={fill} />); }
  return <>{d}</>;
};

export const LaptopBody: React.FC<{ kind: string; id: string; t: number }> = ({ kind, id, t }) => {
  const mac = kind === "mac";
  const [s0, s1, s2] = sweepStops(t + (mac ? 0 : 60), 170, 0.13);
  const metal = mac
    ? { hi: "#F4F5F7", mid: "#D3D6DB", lo: "#A9AEB6", edge: "#8E939B", deck0: "#E3E5E9", deck1: "#C9CCD2" }
    : { hi: "#A9AFB9", mid: "#7C838E", lo: "#565C66", edge: "#3E434B", deck0: "#8A919B", deck1: "#6C727C" };
  const lidIn = sub(LID, 0.006, 0.008, 0.994, 0.996);
  const screen = SCREEN[kind];
  const well = mac ? sub(DECK, 0.085, 0.045, 0.915, 0.47) : sub(DECK, 0.05, 0.045, 0.95, 0.5);
  const pad = mac ? sub(DECK, 0.29, 0.535, 0.71, 0.965) : sub(DECK, 0.27, 0.57, 0.63, 0.955);
  return (
    <svg width={BOX.w} height={BOX.h} viewBox={`0 0 ${BOX.w} ${BOX.h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <linearGradient id={`${id}-deck`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={metal.deck1} /><stop offset="35%" stopColor={metal.deck0} /><stop offset="100%" stopColor={metal.mid} /></linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={metal.lo} /><stop offset="50%" stopColor={metal.hi} /><stop offset="100%" stopColor={metal.lo} /></linearGradient>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={metal.hi} /><stop offset="22%" stopColor={metal.mid} /><stop offset="100%" stopColor={mac ? "#5E636B" : "#25282D"} /></linearGradient>
        <linearGradient id={`${id}-sweep`} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset={s0} stopColor="#fff" stopOpacity={0} /><stop offset={s1} stopColor="#fff" stopOpacity={mac ? 0.32 : 0.22} /><stop offset={s2} stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#1A1D22" /><stop offset="100%" stopColor="#050608" /></linearGradient>
        <linearGradient id={`${id}-pad`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={mac ? "#D8DBE0" : "#5F6670"} /><stop offset="100%" stopColor={mac ? "#C3C7CD" : "#4E545D"} /></linearGradient>
        <linearGradient id={`${id}-cap`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={mac ? "#1C1D20" : "#2B2F36"} /><stop offset="100%" stopColor={mac ? "#0E0F11" : "#1D2026"} /></linearGradient>
        <filter id={`${id}-brush`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.006" numOctaves={2} seed={7} /><feColorMatrix type="saturate" values="0" /></filter>
        <filter id={`${id}-kglow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={3.5} /></filter>
        <clipPath id={`${id}-deckclip`}><path d={quadPath(DECK)} /></clipPath>
      </defs>
      {/* ---- display assembly: aluminium rim, black glass, the bezel and camera ---- */}
      <path d={quadPath(LID)} fill={`url(#${id}-rim)`} stroke="#0B0C0E" strokeWidth={2} strokeLinejoin="round" />
      <path d={quadPath(lidIn)} fill={`url(#${id}-glass)`} />
      <path d={quadPath(screen)} fill="#030405" />
      {mac
        ? <path d={`M ${572.5 - 46} ${bil(lidIn, 0.5, 0)[1]} L ${572.5 + 46} ${bil(lidIn, 0.5, 0)[1]} L ${572.5 + 42} ${screen[0][1] + 10} Q ${572.5 + 40} ${screen[0][1] + 14} ${572.5 + 34} ${screen[0][1] + 14} L ${572.5 - 34} ${screen[0][1] + 14} Q ${572.5 - 40} ${screen[0][1] + 14} ${572.5 - 42} ${screen[0][1] + 10} Z`} fill="#030405" />
        : <text x={572.5} y={bil(lidIn, 0.5, 0.965)[1]} fontSize={13} fill="#6A707A" textAnchor="middle" fontFamily="Inter, sans-serif" letterSpacing={6}>· · ·</text>}
      <circle cx={572.5} cy={bil(lidIn, 0.5, 0)[1] + (mac ? 9 : 16)} r={4} fill="#11161E" stroke="#2A3444" strokeWidth={1.2} />
      <circle cx={571} cy={bil(lidIn, 0.5, 0)[1] + (mac ? 8 : 15)} r={1.2} fill="#5B7BA6" opacity={0.8} />
      {!mac && <path d={quadPath(sub(LID, 0.03, 0.915, 0.97, 0.985))} fill="#0A0B0D" />}
      {/* hinge: the Mac's black hinge cover; the gaming laptop's vented bar */}
      <path d={quadPath([[173, 586], [972, 586], [976, 604], [169, 604]])} fill={mac ? "#1A1B1E" : "#202328"} />
      {!mac && [...Array(36)].map((_, k) => <rect key={k} x={250 + k * 18} y={590} width={9} height={11} rx={2} fill="#08090B" />)}
      <path d={quadPath([[180, 586], [965, 586], [965, 588], [180, 588]])} fill={metal.hi} opacity={0.5} />
      {/* ---- the deck: brushed aluminium with a moving highlight ---- */}
      <path d={quadPath(DECK)} fill={`url(#${id}-deck)`} />
      <g clipPath={`url(#${id}-deckclip)`}>
        <rect x={0} y={590} width={BOX.w} height={490} filter={`url(#${id}-brush)`} opacity={mac ? 0.07 : 0.09} style={{ mixBlendMode: "overlay" }} />
        <rect x={0} y={590} width={BOX.w} height={490} fill={`url(#${id}-sweep)`} />
      </g>
      <path d={quadPath(DECK)} fill="none" stroke={metal.hi} strokeWidth={1.5} opacity={0.65} />
      {/* keyboard well and keys */}
      <path d={quadPath(well)} fill="#060607" stroke={mac ? "#8C9097" : "#3A3F46"} strokeWidth={1.4} />
      {mac
        ? <Keyboard q={sub(well, 0.012, 0.03, 0.988, 0.975)} rows={ROWS_MAC} total={15} cap={`url(#${id}-cap)`} legend="#E9EBEF" id={id} />
        : <Keyboard q={sub(well, 0.01, 0.03, 0.99, 0.975)} rows={ROWS_PC} total={19} cap={`url(#${id}-cap)`} legend="#EAF4FF" glow="#BFDFFF" id={id} />}
      {/* speaker grilles (Mac) */}
      {mac && <><Grille q={sub(DECK, 0.032, 0.05, 0.07, 0.465)} cols={5} rows={34} fill="#6E737B" /><Grille q={sub(DECK, 0.93, 0.05, 0.968, 0.465)} cols={5} rows={34} fill="#6E737B" /></>}
      {/* trackpad: glass with a fine bevel */}
      <path d={quadPath(pad)} fill={`url(#${id}-pad)`} stroke={mac ? "#A3A8B0" : "#3C424A"} strokeWidth={1.6} />
      <path d={quadPath(sub(pad, 0.01, 0.02, 0.99, 0.1))} fill="#fff" opacity={mac ? 0.25 : 0.12} />
      {/* front edge: the slab's thickness, a bright chamfer, the finger scoop (Mac) or a status light strip (PC) */}
      <path d={quadPath([[10, 1066], [1135, 1066], [1124, 1098], [21, 1098]])} fill={`url(#${id}-front)`} />
      <path d={quadPath([[12, 1066], [1133, 1066], [1133, 1069.5], [12, 1069.5]])} fill="#fff" opacity={0.75} />
      {mac && <path d="M 512 1067 Q 572.5 1080 633 1067 Z" fill="#7C8188" />}
      {!mac && [0, 1, 2].map((k) => <rect key={k} x={540 + k * 22} y={1078} width={12} height={4} rx={2} fill="#E9F3FF" opacity={0.85} />)}
      {/* aluminium sheen sweeping the lid rim */}
      <path d={quadPath(LID)} fill={`url(#${id}-sweep)`} opacity={0.6} />
    </svg>
  );
};

// The flat app window put onto the photographed / drawn screen (1280 x 800 before the perspective map).
export const ScreenUI: React.FC<{ kind: string; mode: string; L: any; p: number; col: string; f: number }> = ({ kind, mode, L, p, col, f }) => {
  const W = 1280, H = 800;
  const chrome = kind === "mac"
    ? <div style={{ position: "absolute", left: 28, top: 22, display: "flex", gap: 14 }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 22, height: 22, borderRadius: 11, background: c }} />)}</div>
    : <div style={{ position: "absolute", right: 0, top: 0, display: "flex" }}>{["—", "☐", "✕"].map((c) => <div key={c} style={{ width: 70, height: 56, color: "#C9CED6", fontSize: 26, textAlign: "center", lineHeight: "56px" }}>{c}</div>)}</div>;
  const title = mode === "bars" ? "Memory bandwidth" : "Video editor";
  const font = "Inter, sans-serif";
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: "radial-gradient(ellipse 90% 80% at 50% 40%, #121826 0%, #070A10 100%)", fontFamily: font, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 66, background: "rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.06)" }} />
      {chrome}
      <div style={{ position: "absolute", left: kind === "mac" ? 130 : 40, top: 16, color: "#AEB6C6", fontSize: 30, fontWeight: 600 }}>{title}</div>
      {mode === "bars" ? (<>
        <div style={{ position: "absolute", left: 0, width: W, top: 150, textAlign: "center", color: col, fontWeight: 800, fontSize: 290, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
          {Math.round((L.value ?? 0) * prog(f, 4, 18, easeOut))}<span style={{ fontSize: 110, marginLeft: 16 }}>GB/s</span>
        </div>
        <div style={{ position: "absolute", left: 90, top: 520, width: W - 180, height: 48, borderRadius: 24, background: "#1C2333" }} />
        <div style={{ position: "absolute", left: 90, top: 520, width: (W - 180) * ((L.value ?? 0) / (L.max ?? 400)) * prog(f, 4, 18, easeOut), height: 48, borderRadius: 24, background: col, boxShadow: `0 0 40px ${col}` }} />
        <div style={{ position: "absolute", left: 0, width: W, top: 610, textAlign: "center", color: "#C9D1E0", fontSize: 52, fontWeight: 700 }}>{L.screenSub}</div>
      </>) : (<>
        {/* a real-looking app: a sidebar of files, a document with readable text, an export card with the progress */}
        <div style={{ position: "absolute", left: 0, top: 66, width: 300, height: H - 66, background: "rgba(255,255,255,0.035)", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
          {["Notes", "Chapter 3 · Memory", "Lecture 9 slides", "Reel drafts", "Exports"].map((x, i) => (
            <div key={x} style={{ margin: "18px 20px 0", padding: "10px 14px", borderRadius: 10, fontSize: 24, fontWeight: 600, color: i === 4 ? "#fff" : "#8D96A8", background: i === 4 ? "rgba(255,255,255,0.08)" : "none" }}>{x}</div>
          ))}
        </div>
        <div style={{ position: "absolute", left: 340, top: 96, width: 900, color: "#E7EBF3", fontSize: 34, fontWeight: 800 }}>Scene_04.mov</div>
        {["4K export · 2,880 frames · 8 GB of textures", "Copying textures to graphics memory...", "Rendering frames on the graphics chip"].map((x, i) => (
          <div key={x} style={{ position: "absolute", left: 340, top: 150 + i * 40, width: 900, color: "#7F889B", fontSize: 24, fontWeight: 500 }}>{x}</div>
        ))}
        <div style={{ position: "absolute", left: 300, width: W - 300, top: 270, textAlign: "center", color: col, fontWeight: 800, fontSize: 250, lineHeight: 1, fontVariantNumeric: "tabular-nums", textShadow: `0 0 60px ${col}55` }}>
          {Math.floor(p * 100)}<span style={{ fontSize: 110, marginLeft: 10 }}>%</span>
        </div>
        <div style={{ position: "absolute", left: 360, top: 600, width: 860, height: 150, borderRadius: 18, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ position: "absolute", left: 30, top: 22, color: "#C9D1E0", fontSize: 26, fontWeight: 700 }}>Exporting</div>
          <div style={{ position: "absolute", right: 30, top: 22, color: "#8D96A8", fontSize: 26, fontWeight: 600 }}>{p >= 1 ? "Done" : "Working..."}</div>
          <div style={{ position: "absolute", left: 30, top: 84, width: 800, height: 30, borderRadius: 15, background: "#1C2333" }} />
          <div style={{ position: "absolute", left: 30, top: 84, width: 800 * p, height: 30, borderRadius: 15, background: col, boxShadow: `0 0 30px ${col}` }} />
        </div>
      </>)}
      {/* glass: a soft diagonal reflection of the studio light */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 28%, rgba(255,255,255,0) 42%)" }} />
    </div>
  );
};

export const StudioLaptop: React.FC<{ L: any; mode: string; f: number; t0: number; winAt: number; scale: number }> = ({ L, mode, f, t0, winAt, scale }) => {
  const kind = L.kind || "mac";
  const run = mode === "idle" ? 0 : Math.max(0, f - t0);
  const p = mode === "race" ? Math.min(1, run / Math.max(1, L.finish ?? 60)) : 0;
  const col = mode === "bars" ? (L.win ? C.green : "#E6EAF2") : L.win ? C.green : C.red;
  const glow = L.win && mode === "race" ? prog(f, winAt, 10, easeOut) : 0;
  const pop = L.win && mode === "race" ? 1 + 0.035 * Math.sin(Math.min(1, Math.max(0, (f - winAt) / 10)) * Math.PI) : 1;
  const q = SCREEN[kind];
  const body = <LaptopBody kind={kind} id={`lt-${kind}-${String(L.label).replace(/\W/g, "")}`} t={f} />;
  const screen = (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1280, height: 800, transformOrigin: "0 0", transform: quadMatrix(1280, 800, q) }}>
      <ScreenUI kind={kind} mode={mode} L={L} p={p} col={col} f={f} />
    </div>
  );
  return (
    <div style={{ position: "absolute", left: L.x - BOX.w / 2, top: L.y - BOX.h, width: BOX.w, height: BOX.h, transformOrigin: "50% 100%", transform: `scale(${scale * pop})` }}>
      {/* winner halo + screen light on the floor */}
      <div style={{ position: "absolute", left: 120, top: 80, width: 900, height: 700, borderRadius: "50%", background: col, opacity: 0.10 + 0.2 * glow, filter: "blur(120px)" }} />
      {/* contact shadow */}
      <div style={{ position: "absolute", left: 40, top: 1050, width: 1060, height: 90, borderRadius: "50%", background: "#000", opacity: 0.9, filter: "blur(28px)" }} />
      {/* floor reflection */}
      <div style={{ position: "absolute", left: 0, top: BOX.h - 6, width: BOX.w, height: BOX.h, transform: "scaleY(-1)", transformOrigin: "50% 50%", opacity: 0.16,
        WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 30%)", maskImage: "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 30%)" }}>
        <div style={{ position: "absolute", inset: 0 }}><LaptopBody kind={kind} id={`rf-${kind}-${String(L.label).replace(/\W/g, "")}`} t={f} /></div>
      </div>
      {body}
      {screen}
      {/* screen light spilling onto the keyboard deck */}
      <div style={{ position: "absolute", left: 260, top: 560, width: 620, height: 120, borderRadius: "50%", background: col, opacity: 0.12, filter: "blur(40px)" }} />
    </div>
  );
};

// The line under each laptop: the brand mark (only on the real brand's product) and one short label.
export const LaptopLabel: React.FC<{ L: any; mode: string; x: number; y: number; f: number }> = ({ L, mode, x, y, f }) => {
  const inP = prog(f, 2, 10, easeOut);
  const text = mode === "bars" ? L.barLabel : L.label;
  const mark = mode === "bars" ? L.barLogo : L.logo;
  return (
    <div style={{ position: "absolute", left: x - 300, top: y, width: 600, textAlign: "center", opacity: inP, fontFamily: "Inter, sans-serif", fontWeight: 800,
      fontSize: mode === "bars" ? 40 : 66, color: mode === "bars" || L.win ? "#fff" : "#8A93A6", whiteSpace: "nowrap", textShadow: "0 4px 18px rgba(0,0,0,0.8)" }}>
      {mark === "apple" && <span style={{ marginRight: 16 }}><AppleLogo size={mode === "bars" ? 40 : 54} /></span>}
      {mark === "nvidia" && <span style={{ marginRight: 16 }}><NvidiaWordmark height={mode === "bars" ? 28 : 36} /></span>}
      <span style={{ verticalAlign: "middle" }}>{text}</span>
    </div>
  );
};

// A chip badge above each laptop (a glossy glass tile with the real chip's name; a brand's mark only on that brand's
// chip, from the Commons files in assets/), on a thin leader line down to the laptop.
export const ChipBadge: React.FC<{ L: any; x: number; y: number; toY: number; f: number }> = ({ L, x, y, toY, f }) => {
  if (!L.chip) return null;
  const inP = prog(f, 4, 12, easeOut);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, opacity: inP }}>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={x} y1={y + 52} x2={x} y2={y + 52 + (toY - y - 52) * inP} stroke="rgba(255,255,255,0.55)" strokeWidth={2} />
        <circle cx={x} cy={toY} r={5} fill="#fff" />
      </svg>
      <div style={{ position: "absolute", left: x, top: y - 56, height: 112, padding: "0 28px", boxSizing: "border-box", borderRadius: 24, transform: `translateX(-50%) scale(${0.9 + 0.1 * inP})`,
        background: "linear-gradient(145deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 45%, rgba(255,255,255,0.03) 100%)",
        border: "1.5px solid rgba(255,255,255,0.3)", boxShadow: `0 18px 40px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.4), 0 0 34px ${L.chipColor || "#4C8DFF"}55`,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 18, fontFamily: "Inter, sans-serif", color: "#fff" }}>
        {L.chipLogo === "apple" && <AppleLogo size={54} />}
        {L.chipLogo === "nvidia" && <NvidiaEye height={52} />}
        <div style={{ lineHeight: 1.08 }}>
          {L.chipLogo === "nvidia" && <div style={{ marginBottom: 5 }}><NvidiaWord height={17} /></div>}
          <div style={{ fontSize: L.chipLogo === "nvidia" ? 34 : 38, fontWeight: 800, whiteSpace: "nowrap" }}>{L.chip}</div>
          {L.chipSub && <div style={{ fontSize: 21, fontWeight: 600, color: "#AEB6C6", whiteSpace: "nowrap" }}>{L.chipSub}</div>}
        </div>
      </div>
    </div>
  );
};
