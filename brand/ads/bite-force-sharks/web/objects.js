// Everyday objects the animals bite, drawn in code, centred on (0,0), about 100 px across and `h` px tall.
// obj(id, crack) : crack 0..1 draws the crack lines that open up when the bite lands.
import { OL } from "./heads.js";
const S = (d, fill, sw = 5) => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#hl)"/><path d="${d}" fill="none" stroke="${OL}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const G = `<defs>${[["oTen", "#e8f55a", "#a9c21c"], ["oCar", "#ff9a3c", "#d4600f"], ["oApp", "#f2504a", "#a51d1f"], ["oCoc", "#8a5a33", "#4a2b14"],
  ["oBri", "#d4643f", "#8f3519"], ["oBow", "#5b4bd1", "#1f1866"], ["oTir", "#3a3d40", "#121314"], ["oRim", "#e9eef1", "#8d989f"],
  ["oBar", "#4f8fd6", "#1e4e8c"], ["oBea", "#b9c7d2", "#5b6d7c"], ["oCon", "#2f9e8f", "#14574e"], ["oLea", "#6cc04a", "#2f7a1f"],
  ["oCoo", "#e2b16a", "#a8702e"], ["oWal", "#c99a62", "#7d5427"], ["oPin", "#f5c542", "#c9861a"], ["oMel", "#4fae4a", "#1f6a22"], ["oMeR", "#ff6f6a", "#d63a3f"],
  ["oCne", "#ff8a2a", "#d2520c"], ["oHyd", "#f2433a", "#a3171a"], ["oSaf", "#6f7c86", "#30383f"], ["oBus", "#ffcf2e", "#e09a00"]]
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
  // sharks edition
  cookie: { h: 72, svg: () => S(circ(36), "url(#oCoo)") + [[-14, -12], [10, -18], [16, 8], [-8, 14], [-20, 4], [2, -2]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="4" fill="#4a2a12"/>`).join("") },
  walnut: { h: 66, svg: () => S("M0,-33 C26,-33 40,-14 40,2 C40,22 24,33 0,33 C-24,33 -40,22 -40,2 C-40,-14 -26,-33 0,-33 Z", "url(#oWal)") +
    `<path d="M0,-33 C-6,-12 6,10 0,33" fill="none" stroke="#5a3814" stroke-width="4"/>` + `<path d="M-26,-14 C-18,-6 -24,6 -16,14 M22,-18 C16,-8 26,2 18,12 M-12,-24 C-10,-16 -14,-10 -10,-4 M12,16 C10,22 14,26 12,30" fill="none" stroke="#6e4618" stroke-width="3" opacity=".8"/>` },
  pineapple: { h: 96, svg: () => `<g transform="translate(0,10)">` + S("M-42,-14 C-42,-44 42,-44 42,-14 L42,22 C42,46 -42,46 -42,22 Z", "url(#oPin)") +
    [-30, -10, 10, 30].map((x) => `<path d="M${x - 14},-36 L${x + 14},40 M${x + 14},-36 L${x - 14},40" stroke="#a35f12" stroke-width="3" opacity=".55"/>`).join("") +
    S("M-6,-38 C-26,-56 -34,-66 -30,-74 C-14,-66 -6,-56 0,-46 C6,-58 4,-70 10,-80 C18,-68 14,-54 8,-40 C20,-54 32,-60 40,-60 C34,-48 20,-40 6,-36 Z", "url(#oLea)", 3.5) + `</g>` },
  watermelon: { h: 88, svg: () => S("M-64,0 C-64,-28 -34,-44 0,-44 C34,-44 64,-28 64,0 C64,28 34,44 0,44 C-34,44 -64,28 -64,0 Z", "url(#oMel)") +
    [-40, -16, 8, 32].map((x) => `<path d="M${x},-40 C${x + 10},-14 ${x + 10},14 ${x},40" fill="none" stroke="#14501a" stroke-width="6" opacity=".7"/>`).join("") },
  cone: { h: 100, svg: () => S("M-12,-50 L12,-50 L36,40 L-36,40 Z", "url(#oCne)") + `<path d="M-20,-10 L20,-10 L25,10 L-25,10 Z" fill="#fff" stroke="${OL}" stroke-width="3"/>` +
    S("M-52,40 H52 V50 H-52 Z", "url(#oCne)", 4) },
  hydrant: { h: 104, svg: () => S("M-24,-34 C-24,-50 24,-50 24,-34 L24,40 L-24,40 Z", "url(#oHyd)") + S("M-34,-30 H34 V-20 H-34 Z", "url(#oHyd)", 4) +
    S("M-44,-6 H-24 V12 H-44 Z", "url(#oHyd)", 4) + S("M24,-6 H44 V12 H24 Z", "url(#oHyd)", 4) + S("M-36,40 H36 V52 H-36 Z", "url(#oHyd)", 4) +
    `<circle cy="2" r="9" fill="#7a0f12" stroke="${OL}" stroke-width="3"/><rect x="-5" y="-60" width="10" height="12" rx="2" fill="#a3171a" stroke="${OL}" stroke-width="3"/>` },
  safe: { h: 100, svg: () => S(rect(110, 100, 6), "url(#oSaf)") + S(rect(88, 78, 4), "url(#oSaf)", 3) +
    `<circle cx="6" cy="0" r="18" fill="#c9d1d6" stroke="${OL}" stroke-width="4"/>` + [...Array(8)].map((_, i) => { const a = (i / 8) * Math.PI * 2; return `<path d="M${(6 + Math.cos(a) * 12).toFixed(1)},${(Math.sin(a) * 12).toFixed(1)} L${(6 + Math.cos(a) * 17).toFixed(1)},${(Math.sin(a) * 17).toFixed(1)}" stroke="${OL}" stroke-width="2"/>`; }).join("") +
    `<rect x="-34" y="-8" width="8" height="16" rx="2" fill="#c9d1d6" stroke="${OL}" stroke-width="3"/>` },
  bus: { h: 86, svg: () => S("M-90,-36 Q-90,-43 -83,-43 H80 Q90,-43 90,-30 V30 H-90 Z", "url(#oBus)") +
    [...Array(6)].map((_, i) => `<rect x="${-80 + i * 26}" y="-34" width="20" height="22" rx="3" fill="#bfe3f2" stroke="${OL}" stroke-width="3"/>`).join("") +
    `<rect x="-90" y="2" width="180" height="6" fill="#1c2124"/><rect x="74" y="-34" width="12" height="34" rx="2" fill="#bfe3f2" stroke="${OL}" stroke-width="3"/>` +
    [-56, 56].map((x) => `<circle cx="${x}" cy="32" r="13" fill="#2a2d30" stroke="${OL}" stroke-width="4"/><circle cx="${x}" cy="32" r="5" fill="#9aa3a8"/>`).join("") },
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
