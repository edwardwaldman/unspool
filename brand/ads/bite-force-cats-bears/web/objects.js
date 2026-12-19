// Everyday objects the animals bite, drawn in code, centred on (0,0), about 100 px across and `h` px tall.
// obj(id, crack) : crack 0..1 draws the crack lines that open up when the bite lands.
import { OL } from "./heads.js";
const S = (d, fill, sw = 5) => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#hl)"/><path d="${d}" fill="none" stroke="${OL}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const G = `<defs>${[["oTen", "#e8f55a", "#a9c21c"], ["oCar", "#ff9a3c", "#d4600f"], ["oApp", "#f2504a", "#a51d1f"], ["oCoc", "#8a5a33", "#4a2b14"],
  ["oBri", "#d4643f", "#8f3519"], ["oBow", "#5b4bd1", "#1f1866"], ["oTir", "#3a3d40", "#121314"], ["oRim", "#e9eef1", "#8d989f"],
  ["oBar", "#4f8fd6", "#1e4e8c"], ["oBea", "#b9c7d2", "#5b6d7c"], ["oCon", "#2f9e8f", "#14574e"], ["oLea", "#6cc04a", "#2f7a1f"],
  ["oWal", "#d29a5c", "#86552a"], ["oPin", "#f2c23a", "#b87c14"], ["oMel", "#4fb04a", "#1f6a22"], ["oPuk", "#3b3e44", "#0f1012"],
  ["oHon", "#f6b52e", "#c27410"], ["oLid", "#e4e8ea", "#8f989e"], ["oHel", "#ff6f5a", "#c23a2c"], ["oBas", "#f08a2c", "#b3500f"], ["oHyd", "#ef4a3c", "#9d1c16"]]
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
  // bite-force-cats-bears objects
  walnut: { h: 70, svg: () => S("M-46,0 C-48,-26 -26,-36 0,-35 C26,-36 48,-26 46,0 C48,26 26,36 0,35 C-26,36 -48,26 -46,0 Z", "url(#oWal)") +
    `<path d="M-44,0 C-20,-4 20,4 44,0" fill="none" stroke="#6a3f18" stroke-width="4"/>` +
    [[-30, -16], [-10, -22], [12, -18], [30, -12], [-28, 16], [-6, 22], [16, 18], [32, 12]].map(([x, y]) => `<path d="M${x - 6},${y} q6,-6 12,0" fill="none" stroke="#6a3f18" stroke-width="3" stroke-linecap="round" opacity=".7"/>`).join("") },
  pineapple: { h: 96, svg: () => S("M0,-56 C-10,-76 -16,-82 -26,-84 C-14,-70 -10,-62 -8,-50 Z", "url(#oLea)", 3.5) + S("M0,-56 C6,-80 14,-88 26,-90 C16,-74 10,-62 8,-50 Z", "url(#oLea)", 3.5) + S("M0,-58 C0,-80 2,-92 4,-98 C10,-84 10,-70 6,-52 Z", "url(#oLea)", 3.5) +
    S("M0,-50 C26,-50 40,-24 40,4 C40,32 24,48 0,48 C-24,48 -40,32 -40,4 C-40,-24 -26,-50 0,-50 Z", "url(#oPin)") +
    `<path d="M-34,-24 L20,44 M-40,4 L-4,48 M-22,-44 L36,26 M2,-50 L40,-4 M34,-24 L-20,44 M40,4 L4,48 M22,-44 L-36,26 M-2,-50 L-40,-4" stroke="#8a5a0e" stroke-width="3" opacity=".6"/>` },
  watermelon: { h: 88, svg: () => S("M-62,0 C-62,-28 -34,-44 0,-44 C34,-44 62,-28 62,0 C62,28 34,44 0,44 C-34,44 -62,28 -62,0 Z", "url(#oMel)") +
    [-36, -12, 12, 36].map((x) => `<path d="M${x},-42 C${x + 10},-14 ${x + 10},14 ${x},42" fill="none" stroke="#14501a" stroke-width="8" stroke-linecap="round" opacity=".75"/>`).join("") },
  puck: { h: 44, svg: () => S("M-50,-12 C-50,-24 50,-24 50,-12 V12 C50,24 -50,24 -50,12 Z", "url(#oPuk)") + `<ellipse cx="0" cy="-12" rx="50" ry="10" fill="#55595f" stroke="${OL}" stroke-width="4"/>` +
    `<path d="M-46,4 H46" stroke="#000" stroke-width="3" opacity=".5"/>` },
  honey: { h: 100, svg: () => S("M-40,-38 C-46,-30 -46,30 -40,42 C-30,50 30,50 40,42 C46,30 46,-30 40,-38 Z", "url(#oHon)") + S("M-42,-56 H42 V-38 H-42 Z", "url(#oLid)", 4) +
    `<rect x="-30" y="-12" width="60" height="30" rx="4" fill="#fdf3d8" stroke="${OL}" stroke-width="3"/><text x="0" y="9" text-anchor="middle" font-family="Unb" font-size="13" fill="#7a4a10">HONEY</text>` +
    `<path d="M-30,-34 C-30,-28 -26,-22 -22,-30" fill="#f6b52e" stroke="${OL}" stroke-width="3"/>` },
  helmet: { h: 76, svg: () => S("M-62,22 C-64,-18 -30,-40 6,-40 C42,-40 64,-14 62,22 Z", "url(#oHel)") + `<rect x="-66" y="18" width="132" height="12" rx="5" fill="#2b2f33" stroke="${OL}" stroke-width="4"/>` +
    [[-34, -14], [-6, -24], [22, -22], [44, -6]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="6" fill="#2b2f33" opacity=".85"/>`).join("") + `<path d="M-40,30 Q0,52 40,30" fill="none" stroke="#2b2f33" stroke-width="4"/>` },
  basketball: { h: 96, svg: () => S(circ(48), "url(#oBas)") + `<path d="M-48,0 H48 M0,-48 V48 M-34,-34 C-14,-14 -14,14 -34,34 M34,-34 C14,-14 14,14 34,34" fill="none" stroke="#2a1608" stroke-width="4"/>` },
  hydrant: { h: 112, svg: () => S("M-26,-40 C-26,-58 26,-58 26,-40 V44 H-26 Z", "url(#oHyd)") + S("M-36,44 H36 V56 H-36 Z", "url(#oHyd)", 4) + S("M-32,-46 H32 V-36 H-32 Z", "url(#oHyd)", 4) +
    S("M-44,-4 H-26 V14 H-44 Z", "url(#oHyd)", 4) + S("M26,-4 H44 V14 H26 Z", "url(#oHyd)", 4) + `<circle cx="0" cy="6" r="10" fill="#9d1c16" stroke="${OL}" stroke-width="4"/>` + `<rect x="-6" y="-66" width="12" height="12" rx="2" fill="#9d1c16" stroke="${OL}" stroke-width="4"/>` },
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
