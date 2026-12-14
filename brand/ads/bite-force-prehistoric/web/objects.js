// Everyday objects the animals bite, drawn in code, centred on (0,0), about 100 px across and `h` px tall.
// obj(id, crack) : crack 0..1 draws the crack lines that open up when the bite lands.
import { OL } from "./heads.js";
const S = (d, fill, sw = 5) => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#hl)"/><path d="${d}" fill="none" stroke="${OL}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const G = `<defs>${[["oTen", "#e8f55a", "#a9c21c"], ["oCar", "#ff9a3c", "#d4600f"], ["oApp", "#f2504a", "#a51d1f"], ["oCoc", "#8a5a33", "#4a2b14"],
  ["oBri", "#d4643f", "#8f3519"], ["oBow", "#5b4bd1", "#1f1866"], ["oTir", "#3a3d40", "#121314"], ["oRim", "#e9eef1", "#8d989f"],
  ["oBar", "#4f8fd6", "#1e4e8c"], ["oBea", "#b9c7d2", "#5b6d7c"], ["oCon", "#2f9e8f", "#14574e"], ["oLea", "#6cc04a", "#2f7a1f"],
  ["oPin", "#f7c843", "#c98317"], ["oMel", "#5fb548", "#22641c"], ["oLck", "#f0c24a", "#a8781a"], ["oShk", "#e4e9ec", "#8c979e"],
  ["oSaf", "#7d8a93", "#343c42"], ["oCne", "#ff8a3a", "#d0480f"], ["oAnv", "#5a6066", "#1f2225"], ["oWre", "#454b52", "#15181b"], ["oBus", "#ffd23a", "#d99a0b"]]
  .map(([id, a, b]) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}</defs>`;
export const OBJ_DEFS = G;
const rect = (w, h, r = 6) => `M${-w / 2 + r},${-h / 2} H${w / 2 - r} Q${w / 2},${-h / 2} ${w / 2},${-h / 2 + r} V${h / 2 - r} Q${w / 2},${h / 2} ${w / 2 - r},${h / 2} H${-w / 2 + r} Q${-w / 2},${h / 2} ${-w / 2},${h / 2 - r} V${-h / 2 + r} Q${-w / 2},${-h / 2} ${-w / 2 + r},${-h / 2} Z`;
const circ = (r) => `M${-r},0 A${r},${r} 0 1 0 ${r},0 A${r},${r} 0 1 0 ${-r},0 Z`;
export const OBJECTS = {
  tennis: { h: 84, svg: () => S(circ(42), "url(#oTen)") + `<path d="M-30,-30 C-8,-12 -8,12 -30,30 M30,-30 C8,-12 8,12 30,30" fill="none" stroke="#fff" stroke-width="5" opacity=".9"/>` },
  carrot: { h: 56, svg: () => `<g transform="rotate(-6)">` + S("M-58,-26 C-20,-30 40,-14 66,0 C40,14 -20,30 -58,26 C-66,10 -66,-10 -58,-26 Z", "url(#oCar)") +
    `<path d="M-30,-14 L-18,-12 M-6,8 L8,9 M20,-6 L30,-5" stroke="#b54a0a" stroke-width="4" stroke-linecap="round"/>` +
    S("M-58,-12 C-80,-40 -92,-30 -96,-24 C-84,-18 -74,-10 -60,-4 Z", "url(#oLea)", 4) + S("M-58,10 C-84,30 -96,22 -98,14 C-86,10 -74,6 -60,2 Z", "url(#oLea)", 4) + `</g>` },
  apple: { h: 92, svg: () => S("M0,-30 C22,-48 52,-38 50,-2 C48,30 24,48 4,40 C-2,38 -6,38 -12,40 C-32,48 -54,28 -52,-4 C-50,-40 -22,-48 0,-30 Z", "url(#oApp)") +
    `<path d="M0,-30 C2,-42 6,-50 12,-56" fill="none" stroke="#5a3418" stroke-width="5" stroke-linecap="round"/>` + S("M10,-48 C24,-62 40,-58 44,-52 C34,-42 22,-42 10,-48 Z", "url(#oLea)", 3.5) },
  coconut: { h: 92, svg: () => S(circ(46), "url(#oCoc)") + [...Array(14)].map((_, i) => { const a = i * 0.45, r = 20 + (i * 7) % 20; return `<path d="M${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)} l${(Math.cos(a + 1) * 9).toFixed(1)},${(Math.sin(a + 1) * 9).toFixed(1)}" stroke="#3a210e" stroke-width="3" stroke-linecap="round" opacity=".7"/>`; }).join("") +
    `<circle cx="22" cy="-18" r="5" fill="#2a170a"/><circle cx="32" cy="-6" r="5" fill="#2a170a"/><circle cx="20" cy="-2" r="5" fill="#2a170a"/>` },
  brick: { h: 60, svg: () => S(rect(118, 60, 4), "url(#oBri)") + `<path d="M-50,-10 H50 M-50,12 H50" stroke="#7a2b12" stroke-width="2" opacity=".4"/>` +
    [-34, 0, 34].map((x) => `<rect x="${x - 9}" y="-9" width="18" height="18" rx="3" fill="#6a2410" opacity=".55"/>`).join("") },
  bowling: { h: 96, svg: () => S(circ(48), "url(#oBow)") + `<circle cx="10" cy="-20" r="7" fill="#0d0a2e"/><circle cx="26" cy="-10" r="7" fill="#0d0a2e"/><circle cx="16" cy="6" r="8" fill="#0d0a2e"/>` +
    `<ellipse cx="-18" cy="-24" rx="14" ry="8" fill="#fff" opacity=".35" transform="rotate(-30 -18 -24)"/>` },
  tire: { h: 104, svg: () => S(circ(52), "url(#oTir)") + [...Array(20)].map((_, i) => { const a = (i / 20) * Math.PI * 2; return `<path d="M${(Math.cos(a) * 44).toFixed(1)},${(Math.sin(a) * 44).toFixed(1)} L${(Math.cos(a) * 52).toFixed(1)},${(Math.sin(a) * 52).toFixed(1)}" stroke="#000" stroke-width="5"/>`; }).join("") +
    S(circ(26), "url(#oRim)", 4) + [...Array(5)].map((_, i) => { const a = (i / 5) * Math.PI * 2; return `<circle cx="${(Math.cos(a) * 14).toFixed(1)}" cy="${(Math.sin(a) * 14).toFixed(1)}" r="3.5" fill="#5d666c"/>`; }).join("") + `<circle r="6" fill="#5d666c"/>` },
  barrel: { h: 112, svg: () => S("M-42,-56 H42 Q50,0 42,56 H-42 Q-50,0 -42,-56 Z", "url(#oBar)") + [-30, 0, 30].map((y) => `<path d="M-46,${y} Q0,${y + 6} 46,${y}" fill="none" stroke="#163c6c" stroke-width="5"/>`).join("") +
    `<rect x="-38" y="-62" width="76" height="10" rx="3" fill="#2a5d9e" stroke="${OL}" stroke-width="4"/>` },
  beam: { h: 70, svg: () => S("M-80,-35 H80 V-23 H10 V23 H80 V35 H-80 V23 H-10 V-23 H-80 Z", "url(#oBea)") +
    [-64, -40, 40, 64].map((x) => `<circle cx="${x}" cy="-29" r="3" fill="#2f3b45"/><circle cx="${x}" cy="29" r="3" fill="#2f3b45"/>`).join("") },
  container: { h: 86, svg: () => S(rect(176, 86, 3), "url(#oCon)") + [...Array(15)].map((_, i) => `<rect x="${-80 + i * 11}" y="-36" width="5" height="72" fill="#0d3f38" opacity=".45"/>`).join("") +
    `<rect x="-88" y="-43" width="176" height="9" fill="#14574e" stroke="${OL}" stroke-width="3"/><rect x="-88" y="34" width="176" height="9" fill="#14574e" stroke="${OL}" stroke-width="3"/>` },
  // prehistoric set
  pineapple: { h: 66, svg: () => S("M-52,-6 C-52,-30 -20,-34 10,-34 C40,-34 56,-20 56,0 C56,20 40,34 10,34 C-20,34 -52,24 -52,-6 Z", "url(#oPin)") +
    `<path d="M-40,-24 L30,30 M-20,-32 L48,20 M0,-34 L54,0 M-48,0 L8,34 M-44,22 L-28,32 M40,-30 L-34,30 M18,-34 L-48,14 M50,-12 L-6,34 M-8,-34 L-50,-6" stroke="#a8650e" stroke-width="2.5" opacity=".55"/>` +
    S("M-50,-8 C-74,-40 -90,-34 -96,-28 C-82,-20 -72,-12 -54,-4 Z", "url(#oLea)", 4) + S("M-50,2 C-80,-4 -100,4 -102,12 C-86,14 -72,12 -52,8 Z", "url(#oLea)", 4) + S("M-50,10 C-72,34 -88,32 -94,26 C-80,20 -70,14 -54,12 Z", "url(#oLea)", 4) },
  watermelon: { h: 84, svg: () => S("M-62,0 C-62,-26 -34,-42 0,-42 C34,-42 62,-26 62,0 C62,26 34,42 0,42 C-34,42 -62,26 -62,0 Z", "url(#oMel)") +
    [-30, -10, 10, 30].map((y) => `<path d="M-54,${y * 0.6} C-30,${y - 6} 0,${y + 6} 30,${y - 4} S50,${y * 0.6} 54,${y * 0.6}" fill="none" stroke="#1d4f17" stroke-width="7" stroke-linecap="round" opacity=".7"/>`).join("") },
  padlock: { h: 100, svg: () => `<path d="M-26,-6 V-28 A26,26 0 0 1 26,-28 V-6" fill="none" stroke="${OL}" stroke-width="20"/><path d="M-26,-6 V-28 A26,26 0 0 1 26,-28 V-6" fill="none" stroke="url(#oShk)" stroke-width="11"/>` +
    `<g transform="translate(0,18)">` + S(rect(92, 62, 8), "url(#oLck)") + `</g>` +
    `<circle cx="0" cy="14" r="8" fill="#3a2a0c"/><rect x="-3" y="16" width="6" height="16" rx="2" fill="#3a2a0c"/>` },
  safe: { h: 96, svg: () => S(rect(112, 96, 8), "url(#oSaf)") + `<rect x="-44" y="-38" width="88" height="76" rx="5" fill="none" stroke="#1f2428" stroke-width="3" opacity=".6"/>` +
    `<circle cx="-6" cy="0" r="20" fill="#c3ccd2" stroke="${OL}" stroke-width="4"/><circle cx="-6" cy="0" r="6" fill="#343c42"/>` +
    [...Array(8)].map((_, i) => { const a = (i / 8) * Math.PI * 2; return `<path d="M${(-6 + Math.cos(a) * 14).toFixed(1)},${(Math.sin(a) * 14).toFixed(1)} L${(-6 + Math.cos(a) * 18).toFixed(1)},${(Math.sin(a) * 18).toFixed(1)}" stroke="#343c42" stroke-width="2.5"/>`; }).join("") +
    `<rect x="26" y="-14" width="9" height="28" rx="3" fill="#c3ccd2" stroke="${OL}" stroke-width="3"/>` },
  cone: { h: 72, svg: () => S("M-56,-36 L52,-10 Q62,0 52,10 L-56,36 Z", "url(#oCne)") + `<path d="M-20,-27 L-20,27 M18,-18 L18,18" stroke="#fff" stroke-width="12" opacity=".95"/>` +
    `<rect x="-70" y="-44" width="16" height="88" rx="4" fill="#3a3d40" stroke="${OL}" stroke-width="4"/>` },
  anvil: { h: 64, svg: () => S("M-80,-30 H44 Q70,-30 78,-20 C60,-14 46,-10 34,-8 V8 H54 V32 H-46 V8 H-26 V-8 C-52,-10 -72,-18 -80,-30 Z", "url(#oAnv)") +
    `<path d="M-74,-27 H44" stroke="#9aa3aa" stroke-width="3" opacity=".7"/>` },
  wreckingball: { h: 100, svg: () => `<path d="M0,-44 V-62" stroke="${OL}" stroke-width="12"/><rect x="-8" y="-72" width="16" height="14" rx="4" fill="#8c979e" stroke="${OL}" stroke-width="4"/>` +
    S(circ(46), "url(#oWre)") + `<ellipse cx="-16" cy="-20" rx="14" ry="8" fill="#fff" opacity=".25" transform="rotate(-30 -16 -20)"/>` },
  bus: { h: 78, svg: () => S("M-96,-34 H82 Q96,-34 96,-20 V26 H-96 Z", "url(#oBus)") + `<rect x="-96" y="6" width="192" height="8" fill="#1c2124"/>` +
    [...Array(6)].map((_, i) => `<rect x="${-86 + i * 27}" y="-26" width="21" height="20" rx="3" fill="#bfe3f2" stroke="${OL}" stroke-width="3"/>`).join("") +
    `<rect x="78" y="-26" width="12" height="28" rx="2" fill="#bfe3f2" stroke="${OL}" stroke-width="3"/>` +
    [-62, 58].map((x) => `<circle cx="${x}" cy="28" r="13" fill="#2a2d30" stroke="${OL}" stroke-width="4"/><circle cx="${x}" cy="28" r="5" fill="#9aa3aa"/>`).join("") },
};
// crack lines from where the teeth went in (top and bottom), growing with k
export function cracks(h, k, seed = 1) {
  if (k <= 0) return "";
  const r = (i) => Math.sin(seed * 12.9898 + i * 78.233) * 0.5 + 0.5;
  let s = "";
  [[-1, -h / 2], [1, h / 2]].forEach(([dir, y0], j) => {
    for (let b = 0; b < 2; b++) {
      let x = -14 + b * 26 + r(j * 9 + b) * 8, y = y0, d = `M${x.toFixed(1)},${y.toFixed(1)}`;
      for (let n = 1; n <= 4; n++) { x += (r(j * 31 + b * 7 + n) - 0.5) * 22; y -= dir * (h * 0.16) * Math.min(1, k * 1.4); d += ` L${x.toFixed(1)},${y.toFixed(1)}`; }
      s += `<path d="${d}" fill="none" stroke="#0e0e0e" stroke-width="${3.5}" stroke-linejoin="round" stroke-linecap="round" opacity="${Math.min(1, k * 2)}"/>`;
    }
  });
  return s;
}
