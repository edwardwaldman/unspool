// Our own cartoon animal heads for the bite-force ranking (sharks edition adds six sharks, see sharkHead below): bold outlined, shaded vector art drawn in code
// (nothing traced or copied). Every head faces right in a 600x480 box; the lower jaw turns about `hinge`,
// the object sits between the jaws at `obj`. head(id, open, {sil}) returns SVG markup for that pose:
//   open = jaw angle in degrees (the upper head turns up by 40% of it, the lower jaw down by 60%).
export const OL = "#1c2124";
const P = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
// a shaded part: base gradient, a soft highlight / edge shade on top, then the bold outline
const S = (d, g, sw = 6) => `<path d="${d}" fill="url(#${g})"/><path d="${d}" fill="url(#hl)"/><path d="${d}" fill="none" stroke="${OL}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const C = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const eye = (x, y, r = 13, iris = "#3a2410", lid = "") =>
  `${C(x, y, r, "#fff", `stroke="${OL}" stroke-width="4"`)}${C(x + r * 0.15, y, r * 0.7, iris)}${C(x + r * 0.22, y, r * 0.38, "#0b0b0b")}${C(x + r * 0.38, y - r * 0.3, r * 0.2, "#fff")}${lid}`;
// a row of teeth along a line, pointing down (dir 1) or up (dir -1)
const teeth = (x0, x1, y, n, len, dir, w = null, fill = "#fffaf0", sw = 3, curve = 0) => {
  let s = ""; const step = (x1 - x0) / n, ww = w ?? step * 0.42;
  for (let i = 0; i < n; i++) {
    const cx = x0 + step * (i + 0.5), l = len * (0.75 + 0.25 * Math.sin(i * 2.1 + 1)), yy = y + curve * Math.pow((cx - x0) / (x1 - x0), 2);
    s += `<path d="M${cx - ww},${yy} Q${cx - ww * 0.3},${yy + dir * l * 0.6} ${cx + ww * 0.15},${yy + dir * l} Q${cx + ww * 0.45},${yy + dir * l * 0.5} ${cx + ww},${yy} Z" fill="${fill}" stroke="${OL}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  }
  return s;
};
// one big tooth (canine), tip at (x, y + dir*len)
const fang = (x, y, len, dir, w = 10) => `<path d="M${x - w},${y} Q${x - w * 0.2},${y + dir * len * 0.7} ${x + w * 0.35},${y + dir * len} Q${x + w * 0.7},${y + dir * len * 0.45} ${x + w},${y} Z" fill="#fffaf0" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/>`;
const mane = (cx, cy, r0, r1, n, rot = 0) => {
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 2, b = rot + ((i + 0.5) / n) * Math.PI * 2;
    const p = [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], q = [cx + Math.cos(b) * r1, cy + Math.sin(b) * r1];
    d += (i ? ` Q${q0[0].toFixed(1)},${q0[1].toFixed(1)} ` : "M") + `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    var q0 = q;
  }
  return d + "Z";
};

// gradients shared by every head (one <defs> in the page)
export const DEFS = `<defs>
<radialGradient id="hl" cx=".34" cy=".28" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>
${[["dogF", "#f0bd76", "#b8692e"], ["dogCol", "#ff8b6c", "#c4503a"], ["dogE", "#9a5a2b", "#5c3215"], ["dogM", "#fbe6c2", "#e2b67c"],
   ["pirB", "#c9d3d8", "#56636c"], ["pirR", "#ec6a4c", "#a3261f"], ["pirJ", "#e86f4d", "#a8321f"], ["pirF", "#8d9aa2", "#3e4950"],
   ["humS", "#f6cba6", "#cf946b"], ["humH", "#4a3326", "#1f140d"], ["humL", "#e9b08f", "#c98667"],
   ["lioF", "#f3c06c", "#c07a2c"], ["lioM", "#b25d2c", "#6a3214"], ["lioJ", "#fbe3b4", "#ddb173"],
   ["hyeF", "#d8b98a", "#94704a"], ["hyeD", "#4b3b2e", "#231a13"], ["hyeJ", "#cfb084", "#8a6a45"],
   ["gatF", "#5c6b45", "#232c19"], ["gatJ", "#e6dfb0", "#a99f6c"],
   ["crcF", "#a3ad66", "#56602e"], ["crcJ", "#efe6b8", "#b9ad74"],
   ["shkF", "#9fb1bf", "#4e6170"], ["shkW", "#ffffff", "#d4dbe0"], ["shkG", "#e0808c", "#a24353"],
   ["megF", "#5d6b78", "#20272e"], ["megW", "#dfe4e8", "#9aa5ad"],
   ["trxF", "#7e9a52", "#3a4f22"], ["trxJ", "#d8d39a", "#9c9660"],
   ["sdgF", "#93a1ad", "#4a5662"], ["sbnF", "#b9bba0", "#6b6e55"], ["shrF", "#b98d5e", "#6a4727"], ["shrR", "#d2a676", "#8a5f35"],
   ["sbtF", "#aaa796", "#5d5b4d"], ["sbuF", "#8f948a", "#40443d"], ["sbnC", "#dcdec6", "#a3a688"], ["shmF", "#93a6b0", "#45575f"],
   ["silF", "#1d2a24", "#0d1512"]]
  .map(([id, a, b]) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}
<filter id="silhouette"><feColorMatrix type="matrix" values="0 0 0 0 0.05  0 0 0 0 0.09  0 0 0 0 0.075  0 0 0 1 0"/></filter>
<radialGradient id="mouthIn" cx=".3" cy=".5" r=".8"><stop offset="0" stop-color="#3a1016"/><stop offset="1" stop-color="#7a2a33"/></radialGradient>
</defs>`;

// --- the heads. Each: back (behind everything), lower (jaw, turns), lowerTeeth (drawn over the object), upper.
const H = {};
H.dog = {
  hinge: [300, 250], front: [535, 250], obj: [492, 250], mouth: "url(#mouthIn)",
  back: "",
  upper: S("M150,480 C95,385 80,250 128,172 C172,104 262,88 330,128 C365,150 392,168 430,176 C478,186 520,188 545,204 C562,216 560,240 540,248 C520,254 470,252 300,252 C292,300 286,380 290,480 Z", "dogF") +
    P("M404,182 C452,188 510,188 540,204 C556,214 556,238 538,246 L414,250 C398,232 394,204 404,182 Z", "url(#dogM)") +
    `<path d="M404,182 C452,188 510,188 540,204 C556,214 556,238 538,246 L300,252" fill="none" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
    P("M528,194 C550,188 568,200 568,214 C568,228 552,234 538,230 C522,226 514,204 528,194 Z", "#1d1d1d", `stroke="${OL}" stroke-width="4"`) + `<ellipse cx="546" cy="202" rx="7" ry="4" fill="#fff" opacity=".55"/>` +
    [[468, 214], [484, 222], [454, 224], [470, 232]].map(([x, y]) => C(x, y, 3, "#7a4a22")).join("") +
    eye(376, 160, 14) + `<path d="M352,140 Q376,128 398,142" fill="none" stroke="#7a4420" stroke-width="7" stroke-linecap="round"/>` +
    fang(470, 250, 30, 1, 9) + teeth(492, 532, 250, 3, 12, 1) +
    S("M150,412 C200,428 250,430 296,418 L298,452 C250,466 196,464 146,448 Z", "dogCol", 5) + C(232, 470, 14, "#f2d36b", `stroke="${OL}" stroke-width="4"`) +
    S("M236,126 C196,128 168,170 166,236 C164,290 176,330 204,338 C232,344 252,316 258,276 C264,226 268,170 262,140 C258,128 248,124 236,126 Z", "dogE", 5),
  lower: S("M296,246 L522,250 C534,252 536,270 522,278 C472,300 382,304 320,292 C300,288 292,268 296,246 Z", "dogM") +
    P("M318,256 C380,254 450,256 500,258 C488,272 420,280 340,274 Z", "#e2667a", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: fang(458, 252, 26, -1, 9) + teeth(484, 522, 252, 3, 11, -1),
};
H.lion = {
  hinge: [300, 252], front: [532, 252], obj: [490, 252], mouth: "url(#mouthIn)",
  back: S(mane(225, 240, 182, 222, 22, 0.1), "lioM") + S(mane(225, 250, 140, 168, 18, 0.3), "lioM", 0),
  upper: S("M150,480 C118,400 108,300 148,220 C184,150 258,116 330,128 C372,136 402,150 442,166 C486,182 524,192 540,212 C552,230 548,246 530,252 L300,254 C292,310 290,390 296,480 Z", "lioF") +
    S("M244,140 C232,100 268,80 296,104 C304,120 292,138 270,142 Z", "lioM", 5) +
    P("M420,172 C470,184 522,194 538,214 C548,230 544,246 528,250 L424,252 C410,226 408,196 420,172 Z", "url(#lioJ)") +
    `<path d="M420,172 C470,184 522,194 538,214 C548,230 544,246 528,250" fill="none" stroke="${OL}" stroke-width="6"/>` +
    P("M512,198 C530,196 546,204 546,216 C546,226 534,230 522,228 C508,224 502,204 512,198 Z", "#7c3f33", `stroke="${OL}" stroke-width="4"`) +
    `<path d="M528,230 Q526,242 516,248" fill="none" stroke="${OL}" stroke-width="3"/>` +
    [[470, 216], [486, 224], [456, 226], [472, 234]].map(([x, y]) => C(x, y, 3, "#9a6a2f")).join("") +
    eye(380, 166, 13, "#b5781c") + `<path d="M354,148 Q380,136 404,150" fill="none" stroke="#8a4f1e" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M398,178 Q420,200 424,230" fill="none" stroke="#b77a33" stroke-width="4" opacity=".6"/>` +
    fang(466, 252, 38, 1, 11) + teeth(488, 528, 252, 3, 12, 1),
  lower: S("M296,248 L524,252 C536,254 538,272 524,282 C474,306 380,310 318,296 C298,290 290,270 296,248 Z", "lioJ") +
    P("M318,258 C380,256 450,258 500,260 C488,274 420,282 340,276 Z", "#d8646f", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: fang(452, 254, 34, -1, 10) + teeth(478, 520, 254, 3, 10, -1),
};
H.hyena = {
  hinge: [300, 252], front: [536, 252], obj: [492, 252], mouth: "url(#mouthIn)",
  back: S("M205,175 C188,112 210,58 246,58 C280,60 290,114 272,170 Z", "hyeF") + P("M222,160 C212,118 226,82 246,82 C264,84 268,118 258,158 Z", "#6f5236") ,
  upper: S("M140,480 C108,400 112,300 150,230 C185,170 250,140 320,145 C365,150 400,165 445,178 C490,190 528,196 545,214 C556,230 548,248 528,252 L300,254 C292,310 290,390 296,480 Z", "hyeF") +
    [[200, 300, 13], [236, 340, 11], [176, 362, 12], [214, 400, 10], [256, 290, 9], [160, 420, 11], [248, 438, 9], [150, 300, 8]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="#5a4129" opacity=".75"/>`).join("") +
    P("M436,176 C488,188 528,196 545,214 C556,230 548,248 528,252 L440,253 C428,228 426,198 436,176 Z", "url(#hyeD)") +
    `<path d="M436,176 C488,188 528,196 545,214 C556,230 548,248 528,252" fill="none" stroke="${OL}" stroke-width="6"/>` +
    P("M526,200 C544,196 558,206 558,218 C558,230 544,234 532,230 C518,226 514,206 526,200 Z", "#111", `stroke="${OL}" stroke-width="4"`) +
    eye(384, 170, 12, "#5a3a14") + `<path d="M360,154 Q384,144 406,158" fill="none" stroke="#3a2a1c" stroke-width="6" stroke-linecap="round"/>` +
    fang(470, 252, 32, 1, 10) + teeth(490, 532, 252, 3, 12, 1),
  lower: S("M296,248 L528,252 C540,254 542,272 528,282 C478,304 380,308 318,296 C298,290 290,270 296,248 Z", "hyeJ") +
    P("M318,258 C380,256 450,258 504,260 C492,274 420,282 340,276 Z", "#cf5f6b", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: fang(456, 254, 30, -1, 10) + teeth(480, 522, 254, 3, 11, -1),
};
H.human = {
  hinge: [310, 300], front: [440, 300], obj: [478, 300], mouth: "#5a1f27",
  back: "",
  upper: S("M120,480 C100,390 66,262 108,172 C148,94 262,68 342,94 C392,112 412,152 410,192 C410,212 422,228 450,248 C462,258 454,270 432,272 C434,280 446,288 442,300 L310,302 C312,360 296,420 288,480 Z", "humS") +
    S("M96,236 C72,150 136,78 240,70 C334,64 404,100 414,172 C384,140 334,128 284,138 C244,146 224,190 206,232 C172,222 130,226 96,236 Z", "humH") +
    S("M226,232 C210,214 184,222 184,252 C186,282 208,292 228,282 Z", "humL", 5) + `<path d="M214,240 Q200,252 212,272" fill="none" stroke="#a96a4c" stroke-width="4"/>` +
    eye(384, 208, 11, "#4a2c18") + `<path d="M362,184 Q386,174 408,186" fill="none" stroke="#2a1a12" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M410,244 Q424,262 436,268" fill="none" stroke="#b97a58" stroke-width="3" opacity=".7"/>` +
    P("M402,296 Q424,286 444,298 L440,304 L404,304 Z", "#c9706e", `stroke="${OL}" stroke-width="3"`) +
    `<rect x="414" y="300" width="12" height="11" rx="2" fill="#fffaf0" stroke="${OL}" stroke-width="2.5"/><rect x="426" y="300" width="11" height="10" rx="2" fill="#fffaf0" stroke="${OL}" stroke-width="2.5"/>`,
  lower: S("M306,296 L440,300 C448,308 442,318 434,322 C442,340 436,362 412,370 C372,380 332,362 304,342 Z", "humS") +
    P("M404,304 Q426,318 442,304 L440,300 L404,300 Z", "#c9706e", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: `<rect x="412" y="290" width="11" height="11" rx="2" fill="#fffaf0" stroke="${OL}" stroke-width="2.5"/><rect x="423" y="291" width="11" height="10" rx="2" fill="#fffaf0" stroke="${OL}" stroke-width="2.5"/>`,
};
H.piranha = {
  hinge: [330, 262], front: [520, 252], obj: [486, 256], mouth: "#5c1a22",
  back: S("M212,112 C236,52 300,46 336,118 Z", "pirF", 5) + S("M60,210 C10,150 -10,150 -20,170 L-20,330 C0,350 20,340 60,300 Z", "pirF", 5),
  upper: S("M60,200 C120,120 260,90 380,120 C450,138 500,176 520,214 C528,232 520,246 500,250 L330,262 C340,300 330,340 300,360 C220,392 120,362 60,302 C40,272 40,232 60,200 Z", "pirB") +
    P("M70,282 C120,350 230,384 300,354 C328,336 338,300 332,264 L240,268 C170,272 110,276 70,282 Z", "url(#pirR)", `opacity=".95"`) +
    `<path d="M60,200 C120,120 260,90 380,120 C450,138 500,176 520,214 C528,232 520,246 500,250 L330,262 C340,300 330,340 300,360 C220,392 120,362 60,302 C40,272 40,232 60,200 Z" fill="none" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
    [[120, 200], [150, 170], [180, 215], [210, 180], [240, 210], [270, 170], [300, 205], [160, 245], [200, 240], [260, 240]].map(([x, y]) => C(x, y, 4, "#3f4a52", `opacity=".55"`)).join("") +
    `<path d="M332,140 C364,190 366,240 340,268" fill="none" stroke="${OL}" stroke-width="5"/>` +
    S("M262,300 C232,334 220,364 242,372 C272,352 292,322 292,300 Z", "pirF", 4) +
    `${C(424, 178, 24, "#f0c43a", `stroke="${OL}" stroke-width="4"`)}${C(428, 178, 16, "#c8241c")}${C(430, 178, 9, "#111")}${C(434, 172, 4, "#fff")}` +
    teeth(392, 508, 250, 6, 18, 1, 9),
  lower: S("M326,256 L520,248 C534,250 536,266 522,276 C472,306 400,322 340,314 C320,302 318,272 326,256 Z", "pirJ"),
  lowerTeeth: teeth(398, 520, 250, 6, 20, -1, 9),
};
const croc = (gator) => ({
  hinge: [250, 252], front: [560, 252], obj: [438, 252], mouth: gator ? "#c9a46a" : "#d9b77a",
  back: [80, 110, 140, 170].map((x, i) => S(`M${x - 18},${232 - i * 8} L${x},${206 - i * 10} L${x + 18},${232 - i * 8} Z`, gator ? "gatF" : "crcF", 4)).join(""),
  upper: S(gator
      ? "M60,480 C40,380 50,262 110,206 C150,172 210,162 262,172 L300,180 C380,190 470,196 534,204 C566,208 576,228 566,242 C558,252 536,252 512,252 L250,254 C246,322 242,400 246,480 Z"
      : "M60,480 C40,380 50,262 110,206 C150,172 210,162 262,172 L300,182 C380,196 470,210 545,226 C566,230 570,244 556,250 C546,254 530,252 512,252 L250,254 C246,322 242,400 246,480 Z", gator ? "gatF" : "crcF") +
    S("M218,178 C214,136 266,124 290,164 Z", gator ? "gatF" : "crcF", 5) + eye(256, 160, 12, gator ? "#7a8a2a" : "#c9a227") + `<path d="M240,150 L276,150" stroke="#0b0b0b" stroke-width="3"/>` +
    S(gator ? "M526,198 C536,186 556,190 556,204 Z" : "M532,220 C540,208 558,212 556,226 Z", gator ? "gatF" : "crcF", 4) +
    [...Array(18)].map((_, i) => { const x = 90 + (i % 6) * 28 + (Math.floor(i / 6) % 2) * 14, y = 250 + Math.floor(i / 6) * 34; return `<rect x="${x}" y="${y}" width="22" height="26" rx="6" fill="#000" opacity=".16"/>`; }).join("") +
    [...Array(7)].map((_, i) => `<rect x="${300 + i * 34}" y="${gator ? 196 : 200 + i * 2.4}" width="24" height="9" rx="4" fill="#000" opacity=".14"/>`).join("") +
    teeth(300, gator ? 556 : 548, 252, gator ? 11 : 12, gator ? 14 : 20, 1, 7),
  lower: S(gator
      ? "M246,248 L546,252 C562,254 564,268 550,276 C462,298 332,302 262,292 C244,288 240,262 246,248 Z"
      : "M246,248 L540,252 C556,254 558,266 544,274 C460,294 332,298 262,290 C244,286 240,262 246,248 Z", gator ? "gatJ" : "crcJ") +
    `<path d="M300,276 L520,268" stroke="#000" opacity=".12" stroke-width="10" stroke-linecap="round"/>`,
  lowerTeeth: teeth(304, gator ? 548 : 540, 252, gator ? 11 : 12, gator ? 12 : 20, -1, 7) + (gator ? "" : fang(512, 254, 30, -1, 8)),
});
H.gator = croc(true); H.croc = croc(false);
const shark = (meg) => {
  const F = meg ? "megF" : "shkF", W = meg ? "megW" : "shkW";
  return {
    hinge: [300, 264], front: [482, 250], obj: [432, 254], mouth: "url(#shkG)",
    back: S("M110,150 C140,56 196,26 236,134 Z", F, 5) + S("M196,392 C170,444 152,480 204,478 C248,450 268,410 268,380 Z", F, 5),
    upper: S(meg ? "M20,190 C140,118 300,92 420,124 C492,144 540,176 556,206 C562,222 548,234 524,238 C496,242 468,246 440,250 L300,264 C300,322 270,382 230,420 C160,462 80,444 20,404 Z"
                 : "M20,184 C140,116 300,98 420,128 C490,146 548,178 566,204 C572,220 556,232 530,236 C500,240 470,246 440,250 L300,264 C300,322 270,382 230,420 C160,462 80,444 20,404 Z", F) +
      P("M20,338 C110,372 220,344 300,264 L300,300 C290,350 268,390 230,420 C160,462 80,444 20,404 Z", `url(#${W})`) +
      `<path d="M20,338 C110,372 220,344 300,264" fill="none" stroke="${OL}" stroke-width="3" opacity=".5"/>` +
      [0, 1, 2, 3].map((i) => `<path d="M${214 + i * 20},${236 - i * 4} C${230 + i * 20},${280} ${226 + i * 20},${320} ${206 + i * 20},${352 - i * 6}" fill="none" stroke="${OL}" stroke-width="4" opacity=".7"/>`).join("") +
      (meg ? `<path d="M330,150 L380,172 M350,140 L392,168" stroke="#9aa6b0" stroke-width="4" stroke-linecap="round" opacity=".7"/>` : "") +
      `${C(434, 172, 11, "#0b0b0b", `stroke="${OL}" stroke-width="3"`)}${C(438, 168, 3.5, "#fff")}` +
      `<path d="M300,262 C360,250 400,246 446,248" fill="none" stroke="#b55465" stroke-width="10" stroke-linecap="round"/>` +
      teeth(318, 470, 250, meg ? 6 : 8, meg ? 34 : 24, 1, meg ? 12 : 9, "#fbf7ea", 3, -10),
    lower: S("M296,260 L470,250 C490,250 498,264 486,276 C440,322 360,332 300,322 Z", W) +
      `<path d="M304,268 C360,262 420,256 470,256" fill="none" stroke="#b55465" stroke-width="10" stroke-linecap="round"/>`,
    lowerTeeth: teeth(320, 474, 256, meg ? 6 : 8, meg ? 30 : 22, -1, meg ? 12 : 9, "#fbf7ea", 3, -6),
  };
};
H.shark = shark(false); H.meg = shark(true);
H.trex = {
  hinge: [262, 260], front: [540, 254], obj: [474, 256], mouth: "url(#mouthIn)",
  back: "",
  upper: S("M60,480 C58,382 80,300 130,240 C170,190 222,150 300,140 C370,132 440,140 500,160 C540,174 562,196 558,222 C554,240 542,250 522,254 L262,262 C256,330 250,400 256,480 Z", "trxF") +
    [[120, 300, 150, 260], [104, 360, 140, 330], [100, 420, 136, 400], [190, 180, 214, 168]].map(([a, b, c, d]) => `<path d="M${a},${b} Q${(a + c) / 2 + 20},${(b + d) / 2} ${c + 30},${d - 10}" fill="none" stroke="#2c3b18" stroke-width="10" stroke-linecap="round" opacity=".45"/>`).join("") +
    `<path d="M380,190 C420,186 450,200 462,226" fill="none" stroke="#2c3b18" stroke-width="5" opacity=".35"/>` +
    S("M300,154 C314,118 362,112 384,146 C364,150 330,154 300,154 Z", "trxF", 5) +
    eye(344, 172, 10, "#d29a1a") + `<path d="M326,160 L364,160" stroke="#0b0b0b" stroke-width="3"/>` +
    P("M520,180 C532,176 540,184 534,192 C528,196 518,190 520,180 Z", "#1d1d1d") +
    teeth(300, 530, 254, 8, 34, 1, 11),
  lower: S("M258,254 L522,256 C542,258 546,278 526,290 C452,320 332,326 272,306 Z", "trxJ"),
  lowerTeeth: teeth(306, 520, 258, 7, 26, -1, 10),
};

// --- more sharks (bite-force-sharks): one shared jaw / throat, each species its own snout, colours, eye and markings.
// body = the outline from the back of the head over the snout to the front of the mouth (ends at the mouth line);
// the throat and lower jaw are the same as the great white's so every shark bites the same way.
const sharkHead = (o) => {
  const F = o.F, W = "shkW", body = `${o.snout} L300,264 C300,322 270,382 230,420 C160,462 80,444 20,404 Z`;
  return {
    hinge: [300, 264], front: o.front ?? [482, 250], obj: [432, 254], mouth: "url(#shkG)",
    back: o.back ?? "",
    upper: S(body, F) +
      P("M20,338 C110,372 220,344 300,264 L300,300 C290,350 268,390 230,420 C160,462 80,444 20,404 Z", `url(#${W})`) +
      `<path d="M20,338 C110,372 220,344 300,264" fill="none" stroke="${OL}" stroke-width="3" opacity=".5"/>` +
      [0, 1, 2, 3, 4].slice(0, o.gills ?? 4).map((i) => `<path d="M${214 + i * 20},${240 - i * 4} C${230 + i * 20},${280} ${226 + i * 20},${320} ${206 + i * 20},${352 - i * 6}" fill="none" stroke="${OL}" stroke-width="4" opacity=".7"/>`).join("") +
      (o.extra ?? "") +
      (o.eye ?? `${C(o.ex, o.ey, o.er ?? 11, "#0b0b0b", `stroke="${OL}" stroke-width="3"`)}${C(o.ex + 4, o.ey - 4, (o.er ?? 11) * 0.32, "#fff")}`) +
      (o.top ?? "") +
      `<path d="M300,262 C360,250 400,246 446,248" fill="none" stroke="#b55465" stroke-width="10" stroke-linecap="round"/>` +
      (o.upperTeeth ?? teeth(318, 470, 250, o.n ?? 8, o.len ?? 22, 1, o.tw ?? 9, "#fbf7ea", 3, -10)),
    lower: S("M296,260 L470,250 C490,250 498,264 486,276 C440,322 360,332 300,322 Z", W) +
      `<path d="M304,268 C360,262 420,256 470,256" fill="none" stroke="#b55465" stroke-width="10" stroke-linecap="round"/>`,
    lowerTeeth: o.lowerTeeth ?? teeth(320, 474, 256, o.n ?? 8, (o.len ?? 22) * 0.9, -1, o.tw ?? 9, "#fbf7ea", 3, -6),
  };
};
// molar-like nubs for the shell crushers (horn shark, bonnethead)
const nubs = (x0, x1, y, n, h, dir) => { let s = ""; const st = (x1 - x0) / n; for (let i = 0; i < n; i++) { const cx = x0 + st * (i + 0.5); s += `<rect x="${(cx - st * 0.42).toFixed(1)}" y="${(dir > 0 ? y : y - h).toFixed(1)}" width="${(st * 0.84).toFixed(1)}" height="${h}" rx="${(st * 0.3).toFixed(1)}" fill="#f3ead2" stroke="${OL}" stroke-width="3"/>`; } return s; };
const dorsal = (d, F, spine = false) => S(d, F, 5) + (spine ? `<path d="M118,176 L150,92" stroke="#e9e2cf" stroke-width="7" stroke-linecap="round"/><path d="M118,176 L150,92" stroke="${OL}" stroke-width="2" fill="none" opacity=".6"/>` : "");
const pect = (F, tip = "") => S("M196,392 C170,444 152,480 204,478 C248,450 268,410 268,380 Z", F, 5) + tip;
H.dogfish = sharkHead({
  F: "sdgF", ex: 452, ey: 190, er: 15,
  eye: `${C(452, 190, 16, "#7fbf5a", `stroke="${OL}" stroke-width="4"`)}${C(455, 190, 9, "#0b0b0b")}${C(459, 185, 4, "#fff")}`,
  snout: "M20,206 C140,158 300,146 420,160 C492,170 548,192 568,212 C574,224 560,234 534,238 C504,242 470,246 440,250",
  back: dorsal("M96,182 C120,104 162,84 204,170 Z", "sdgF", true) + pect("sdgF"),
  extra: [[90, 240], [130, 222], [170, 262], [120, 290], [190, 214], [70, 300], [240, 200], [290, 186], [330, 176], [158, 312]].map(([x, y]) => C(x, y, 6, "#f4f6f8", `opacity=".85"`)).join(""),
  n: 10, len: 11, tw: 6,
});
H.bonnet = sharkHead({
  F: "sbnF", ex: 512, ey: 176, er: 10,
  snout: "M20,198 C140,150 290,136 410,146 C480,152 540,168 558,196 C566,214 556,232 532,238 C504,244 470,248 440,252",
  // the rounded shovel head, seen a little from above: a flat lighter cap with the eye at its edge
  top: S("M332,160 C372,118 470,110 532,146 C552,160 548,180 520,182 C470,166 400,162 342,176 Z", "sbnC", 4) + `${C(512, 166, 10, "#0b0b0b", `stroke="${OL}" stroke-width="3"`)}${C(515, 162, 3.2, "#fff")}`,
  eye: "",
  back: dorsal("M100,170 C128,92 172,70 214,158 Z", "sbnF") + pect("sbnF"),
  upperTeeth: nubs(330, 466, 248, 9, 10, 1), lowerTeeth: nubs(332, 470, 256, 9, 9, -1),
});
H.horn = sharkHead({
  F: "shrF", ex: 432, ey: 172, er: 10,
  snout: "M20,180 C110,130 230,106 330,110 C400,114 456,132 494,158 C526,180 542,206 542,226 C542,240 530,246 514,248 C490,250 466,250 440,252",
  back: dorsal("M96,170 C116,96 160,70 206,156 Z", "shrF", true) + pect("shrF"),
  extra: [[80, 230, 9], [130, 200, 8], [170, 250, 10], [110, 290, 8], [220, 196, 7], [270, 170, 8], [320, 150, 7], [360, 200, 7], [60, 290, 7], [150, 330, 8]].map(([x, y, r]) => C(x, y, r, "#3a2614", `opacity=".7"`)).join(""),
  top: S("M384,152 C392,118 440,108 470,140 C446,138 414,142 390,160 Z", "shrR", 4) + `<path d="M394,186 C410,196 430,198 450,192" fill="none" stroke="#3a2614" stroke-width="4" opacity=".6"/>`,
  upperTeeth: teeth(430, 476, 250, 3, 10, 1, 6) + nubs(330, 428, 248, 6, 11, 1), lowerTeeth: teeth(432, 478, 256, 3, 9, -1, 6) + nubs(332, 430, 256, 6, 10, -1),
});
H.blacktip = sharkHead({
  F: "sbtF", ex: 452, ey: 176, er: 10,
  snout: "M20,192 C140,128 300,112 420,136 C494,152 552,184 574,208 C578,222 562,232 534,236 C504,240 470,246 440,250",
  // black tips on the dorsal and pectoral fins (clipped copies of the fins)
  back: S("M110,154 C140,62 196,32 236,138 Z", "sbtF", 5) + `<clipPath id="btTipD"><rect x="0" y="-40" width="400" height="142"/></clipPath><clipPath id="btTipP"><rect x="100" y="448" width="300" height="60"/></clipPath>` +
    `<path d="M110,154 C140,62 196,32 236,138 Z" fill="#1b1f22" clip-path="url(#btTipD)"/><path d="M110,154 C140,62 196,32 236,138 Z" fill="none" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    S("M196,392 C170,444 152,480 204,478 C248,450 268,410 268,380 Z", "sbtF", 5) + `<path d="M196,392 C170,444 152,480 204,478 C248,450 268,410 268,380 Z" fill="#1b1f22" clip-path="url(#btTipP)"/><path d="M196,392 C170,444 152,480 204,478 C248,450 268,410 268,380 Z" fill="none" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>`,
  extra: `<path d="M40,300 C120,286 220,262 300,250" fill="none" stroke="#ece6d0" stroke-width="8" opacity=".5" stroke-linecap="round"/>`,
  n: 9, len: 18, tw: 7,
});
H.bull = sharkHead({
  F: "sbuF", ex: 420, ey: 164, er: 8,
  // short, broad, rounded snout: the bull shark's blunt nose
  snout: "M20,170 C140,96 270,74 380,92 C452,104 502,132 526,170 C542,198 538,226 518,236 C498,244 470,248 440,252",
  back: S("M100,134 C124,50 178,24 222,118 Z", "sbuF", 5) + pect("sbuF"),
  extra: `<path d="M330,120 C380,108 430,114 468,134" fill="none" stroke="#2a2e28" stroke-width="6" opacity=".3" stroke-linecap="round"/><path d="M60,250 C140,230 220,220 290,214" fill="none" stroke="#2a2e28" stroke-width="10" opacity=".18" stroke-linecap="round"/>`,
  n: 8, len: 24, tw: 10,
});
H.hammer = sharkHead({
  F: "shmF", ex: 0, ey: 0, eye: "",
  snout: "M20,194 C140,140 280,126 390,138 C466,146 530,168 552,196 C562,214 554,232 530,238 C502,244 470,248 440,252",
  back: S("M90,160 C112,28 176,-10 234,140 C200,120 150,124 90,160 Z", "shmF", 5) + pect("shmF"),
  // the hammer (cephalofoil), cartoon style: a flat bar across the front of the head, an eye at its top end
  top: S("M492,232 C484,176 484,108 492,66 C496,44 538,42 542,66 C550,108 550,176 542,232 C534,244 500,244 492,232 Z", "shmF", 5) +
    `<path d="M504,224 C498,170 498,112 504,76" fill="none" stroke="#2c3b42" stroke-width="4" opacity=".3"/>` +
    `${C(518, 74, 11, "#0b0b0b", `stroke="${OL}" stroke-width="3"`)}${C(522, 70, 3.5, "#fff")}`,
  n: 9, len: 20, tw: 8,
});

export const HEADS = H;
export function head(id, open, { sil = false, lowerTeethOnly = false, objSvg = "" } = {}) {
  const h = H[id], [hx, hy] = h.hinge, up = -open * 0.4, dn = open * 0.6, [fx, fy] = h.front;
  const rot = (a, x, y) => { const r = (a * Math.PI) / 180, dx = x - hx, dy = y - hy; return [hx + dx * Math.cos(r) - dy * Math.sin(r), hy + dx * Math.sin(r) + dy * Math.cos(r)]; };
  const u = rot(up, fx, fy), l = rot(dn, fx, fy);
  const mouth = `<path d="M${hx - 10},${hy} L${u[0]},${u[1] + 4} Q${(u[0] + l[0]) / 2 + 6},${(u[1] + l[1]) / 2} ${l[0]},${l[1] - 4} Z" fill="${h.mouth}" stroke="${OL}" stroke-width="4"/>`;
  const g = (a, s) => `<g transform="rotate(${a.toFixed(2)} ${hx} ${hy})">${s}</g>`;
  const body = `${h.back}${mouth}${g(dn, h.lower)}${objSvg}${g(dn, h.lowerTeeth)}${g(up, h.upper)}`;
  return sil ? `<g filter="url(#silhouette)">${body}</g>` : body;
}
