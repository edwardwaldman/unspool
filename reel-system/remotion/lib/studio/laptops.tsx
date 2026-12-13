import React from "react";
import { Img, staticFile } from "remotion";
import { prog, easeOut } from "../anim";
import { Quad, quadMatrix, bil, quadPath, sub, AppleLogo, NvidiaWordmark, C } from "./common";

// Two real laptops on a black studio floor, same camera angle (slightly above, straight on):
//  - "mac": the photograph assets/macbook-pro-14.png (Wikimedia Commons, "A 2021 14-inch Silver MacBook Pro.jpg",
//    Oops4321, CC BY-SA 4.0; cut out on black). The 14-inch M5 MacBook Pro keeps this 2021 body.
//  - "pc": a 16-inch PC gaming laptop drawn photoreal in code after the references in refs.md ("PC laptop": Lenovo
//    Legion Y7000P, CC0; Lenovo Legion top, CC BY-SA 4.0; MSI gaming laptop, CC0): Eclipse-grey aluminium, thick
//    hinge bar, full keyboard with a number pad, and the GeForce RTX sticker such laptops carry (NVIDIA wordmark from
//    Commons, the real brand of its graphics chip). No PC maker's logo is drawn.
// Both share one 1145 x 1112 box so they sit on the same floor at the same angle.
export const BOX = { w: 1145, h: 1112 };
const MAC_SCREEN: Quad = [[188, 51], [1046, 55], [1005, 556], [245, 555]];
const PC_LID: Quad = [[118, 26], [1098, 30], [1058, 594], [176, 592]];
const PC_SCREEN: Quad = [[142, 52], [1074, 56], [1036, 542], [196, 540]];
const PC_DECK: Quad = [[168, 600], [1068, 602], [1145, 1068], [0, 1066]];
export const SCREEN: Record<string, Quad> = { mac: MAC_SCREEN, pc: PC_SCREEN };

const PcLaptop: React.FC<{ id: string }> = ({ id }) => {
  const keys: React.ReactNode[] = [];
  const kb: Quad = sub(PC_DECK, 0.085, 0.09, 0.915, 0.5);
  const rows = 6, cols = 19;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c === 15) continue; // gap before the number pad
      let u0 = c / cols, u1 = (c + 1) / cols;
      if (r === 5 && c >= 4 && c <= 9) { if (c > 4) continue; u1 = 10 / cols; } // space bar
      const v0 = r / rows, v1 = (r + 1) / rows;
      const q = sub(kb, u0 + 0.006, v0 + 0.03, u1 - 0.006, v1 - 0.03);
      const top = sub(q, 0.08, 0.06, 0.92, 0.7);
      keys.push(<g key={`${r}-${c}`}>
        <path d={quadPath(q)} fill="#0E1014" />
        <path d={quadPath(top)} fill={`url(#${id}-key)`} />
      </g>);
    }
  }
  const pad = sub(PC_DECK, 0.33, 0.6, 0.66, 0.93);
  const sticker = sub(PC_DECK, 0.8, 0.62, 0.9, 0.72);
  const [sx, sy] = bil(sticker, 0.5, 0.5);
  return (
    <svg width={BOX.w} height={BOX.h} viewBox={`0 0 ${BOX.w} ${BOX.h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <linearGradient id={`${id}-lid`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#4A4F58" /><stop offset="50%" stopColor="#2A2E35" /><stop offset="100%" stopColor="#1C1F24" /></linearGradient>
        <linearGradient id={`${id}-deck`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3E434B" /><stop offset="55%" stopColor="#4C525B" /><stop offset="100%" stopColor="#3A3F47" /></linearGradient>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8E949E" /><stop offset="30%" stopColor="#3B3F46" /><stop offset="100%" stopColor="#15171B" /></linearGradient>
        <linearGradient id={`${id}-key`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#24272D" /><stop offset="100%" stopColor="#17191D" /></linearGradient>
        <radialGradient id={`${id}-sheen`} cx="0.3" cy="0.2" r="0.9"><stop offset="0%" stopColor="#fff" stopOpacity={0.16} /><stop offset="100%" stopColor="#fff" stopOpacity={0} /></radialGradient>
        <linearGradient id={`${id}-pad`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#50565F" /><stop offset="100%" stopColor="#3E434B" /></linearGradient>
      </defs>
      {/* lid: aluminium frame, then the glass */}
      <path d={quadPath(PC_LID)} fill={`url(#${id}-lid)`} stroke="#0C0D10" strokeWidth={3} strokeLinejoin="round" />
      <path d={quadPath(sub(PC_LID, 0.004, 0.006, 0.996, 0.994))} fill="none" stroke="#6E747E" strokeWidth={2} opacity={0.7} />
      <path d={quadPath(PC_SCREEN)} fill="#05070A" />
      <circle cx={608} cy={40} r={4.5} fill="#0A0B0D" stroke="#3A3E45" strokeWidth={1.5} />
      {/* hinge bar (the thick rear bar of a gaming laptop) */}
      <path d={quadPath([[176, 592], [1058, 594], [1062, 612], [172, 610]])} fill="#1A1C20" />
      <path d={quadPath([[300, 596], [930, 598], [932, 606], [298, 604]])} fill="#5A6069" opacity={0.6} />
      {/* deck */}
      <path d={quadPath(PC_DECK)} fill={`url(#${id}-deck)`} stroke="#121317" strokeWidth={3} strokeLinejoin="round" />
      <path d={quadPath(PC_DECK)} fill={`url(#${id}-sheen)`} />
      <path d={quadPath(sub(PC_DECK, 0.075, 0.075, 0.925, 0.515))} fill="#15171B" />
      {keys}
      {/* key legends hint: a faint white glyph line on the home row */}
      <path d={quadPath(pad)} fill={`url(#${id}-pad)`} stroke="#2A2E34" strokeWidth={2} />
      <path d={quadPath(sub(pad, 0, 0, 1, 0.04))} fill="#9AA0AA" opacity={0.5} />
      {/* GeForce RTX sticker: black with the green stripe, NVIDIA wordmark */}
      <path d={quadPath(sticker)} fill="#0B0C0E" stroke="#2D3036" strokeWidth={1} />
      <path d={quadPath(sub(sticker, 0, 0, 0.18, 1))} fill="#76B900" />
      <g transform={`translate(${sx + 6} ${sy}) scale(0.11)`}><g transform="translate(-631 -93)"><path fill="#fff" d="M578.2 34v118h33.3V34h-33.3zm-262-.2v118.1h33.6V60.2l26.2.1c8.6 0 14.6 2.1 18.7 6.5 5.3 5.6 7.4 14.7 7.4 31.2v53.9h32.6V86.7c0-46.6-29.7-52.9-58.7-52.9h-59.8zm315.7.2v118h54c28.8 0 38.2-4.8 48.3-15.5 7.2-7.5 11.8-24.1 11.8-42.2 0-16.6-3.9-31.4-10.8-40.6C723 37.2 705.2 34 678.6 34h-46.7zm33 25.6h14.3c20.8 0 34.2 9.3 34.2 33.5s-13.4 33.6-34.2 33.6h-14.3V59.6zM530.2 34l-27.8 93.5L475.8 34h-36l38 118h48l38.4-118h-34zm231.4 118h33.3V34h-33.3v118zM855 34l-46.5 117.9h32.8l7.4-20.9h55l7 20.8h35.7L899.5 34H855zm21.6 21.5l20.2 55.2h-41l20.8-55.2z" /></g></g>
      {/* front edge (the slab's thickness) with a bright chamfer */}
      <path d={quadPath([[0, 1066], [1145, 1068], [1132, 1100], [12, 1098]])} fill={`url(#${id}-front)`} />
      <path d={quadPath([[4, 1066], [1141, 1068], [1141, 1071], [4, 1069]])} fill="#B9BEC6" opacity={0.7} />
      {/* rear vents on the deck edge */}
      {[...Array(14)].map((_, k) => <path key={k} d={quadPath(sub(PC_DECK, 0.12 + k * 0.055, 0.015, 0.15 + k * 0.055, 0.045))} fill="#0D0E11" opacity={0.85} />)}
    </svg>
  );
};

// The flat app window put onto the photographed / drawn screen (1280 x 800 before the perspective map).
const ScreenUI: React.FC<{ kind: string; mode: string; L: any; p: number; col: string; f: number }> = ({ kind, mode, L, p, col, f }) => {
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
  const body = kind === "mac"
    ? <Img src={staticFile("macbook-pro-14.png")} style={{ position: "absolute", left: 0, top: 0, width: BOX.w, height: BOX.h }} />
    : <PcLaptop id={`pc-${L.label}`} />;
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
      <div style={{ position: "absolute", left: 0, top: BOX.h - 6, width: BOX.w, height: BOX.h, transform: "scaleY(-1)", transformOrigin: "50% 0", opacity: 0.16,
        WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 30%)", maskImage: "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 30%)" }}>
        <div style={{ position: "absolute", inset: 0 }}>{body}</div>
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
      <div style={{ position: "absolute", left: x - 200, top: y - 52, width: 400, height: 104, borderRadius: 24, transform: `scale(${0.9 + 0.1 * inP})`,
        background: "linear-gradient(145deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 45%, rgba(255,255,255,0.03) 100%)",
        border: "1.5px solid rgba(255,255,255,0.3)", boxShadow: `0 18px 40px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.4), 0 0 34px ${L.chipColor || "#4C8DFF"}55`,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 16, fontFamily: "Inter, sans-serif", color: "#fff" }}>
        {L.chipLogo === "apple" && <AppleLogo size={54} />}
        {L.chipLogo === "nvidia" && <div style={{ background: "#76B900", borderRadius: 10, padding: "8px 10px" }}><NvidiaWordmark height={20} color="#000" /></div>}
        <div style={{ lineHeight: 1.08 }}>
          <div style={{ fontSize: 38, fontWeight: 800, whiteSpace: "nowrap" }}>{L.chip}</div>
          {L.chipSub && <div style={{ fontSize: 21, fontWeight: 600, color: "#AEB6C6", whiteSpace: "nowrap" }}>{L.chipSub}</div>}
        </div>
      </div>
    </div>
  );
};
