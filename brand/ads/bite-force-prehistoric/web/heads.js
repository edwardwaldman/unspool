// Our own cartoon animal heads for the bite-force ranking: bold outlined, shaded vector art drawn in code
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
   ["wlfF", "#b9c0c7", "#626b74"], ["wlfM", "#efeae0", "#c2baa9"], ["wlfE", "#8e969e", "#4a5159"],
   ["sabF", "#e9bf7c", "#a8743a"], ["sabJ", "#f8e6c2", "#d9b27a"],
   ["thyF", "#c59a6c", "#6e4b2c"], ["thyJ", "#efd9b4", "#c4a377"],
   ["dunF", "#93a4b0", "#3a4651"], ["dunP", "#c3ccd2", "#6d7a84"], ["dunJ", "#a9b6be", "#4f5b64"],
   ["allF", "#d08a55", "#7a3f1d"], ["allJ", "#f1d9ae", "#c19a68"],
   ["purF", "#8f8150", "#3d3318"], ["purJ", "#efe3b8", "#b4a372"],
   ["dnoF", "#56645a", "#1c241f"], ["dnoJ", "#e9e2c0", "#a59d74"],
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

// --- prehistoric set (bite-force-prehistoric): same style, new animals
H.wolf = {   // dire wolf: grey, long muzzle, upright pointed ears, cheek ruff
  hinge: [300, 250], front: [548, 250], obj: [494, 250], mouth: "url(#mouthIn)",
  back: S("M206,160 L222,46 L284,128 Z", "wlfE", 5) + P("M222,140 L230,84 L262,128 Z", "#3b3f44"),
  upper: S("M140,480 C100,390 92,262 136,184 C176,114 262,102 334,130 C372,146 400,164 440,174 C488,186 532,190 554,206 C568,218 564,240 546,248 C524,254 470,252 300,252 C292,300 286,380 290,480 Z", "wlfF") +
    S("M250,144 L282,44 L330,136 Z", "wlfE", 5) + P("M270,130 L284,76 L310,128 Z", "#3b3f44") +
    P("M406,180 C456,188 514,190 546,206 C560,216 560,238 542,246 L414,250 C398,232 396,204 406,180 Z", "url(#wlfM)") +
    `<path d="M406,180 C456,188 514,190 546,206 C560,216 560,238 542,246 L300,252" fill="none" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
    P("M532,196 C554,190 572,202 572,216 C572,230 556,236 542,232 C526,228 518,206 532,196 Z", "#1d1d1d", `stroke="${OL}" stroke-width="4"`) + `<ellipse cx="550" cy="204" rx="7" ry="4" fill="#fff" opacity=".55"/>` +
    `<path d="M262,262 L244,300 L268,294 L252,336 L280,322 L270,362 L294,340" fill="none" stroke="#4e565e" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/>` +
    [[180, 220], [160, 270], [200, 300]].map(([x, y]) => `<path d="M${x},${y} l26,-10" stroke="#4e565e" stroke-width="5" stroke-linecap="round" opacity=".6"/>`).join("") +
    eye(380, 164, 13, "#d9a21b") + `<path d="M352,150 L404,140" fill="none" stroke="#3b3f44" stroke-width="8" stroke-linecap="round"/>` +
    fang(474, 250, 38, 1, 10) + teeth(496, 538, 250, 3, 13, 1),
  lower: S("M296,246 L526,250 C538,252 540,270 526,278 C476,300 382,304 320,292 C300,288 292,268 296,246 Z", "wlfM") +
    P("M318,256 C380,254 450,256 504,258 C492,272 420,280 340,274 Z", "#e2667a", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: fang(460, 252, 32, -1, 10) + teeth(486, 524, 252, 3, 12, -1),
};
H.saber = {   // Smilodon: no mane, short face, two long sabers, chin flange
  hinge: [300, 252], front: [532, 252], obj: [494, 250], mouth: "url(#mouthIn)",
  back: S("M226,150 C214,100 258,84 290,116 Z", "sabF", 5) + P("M240,136 C236,112 256,104 274,120 Z", "#7d4f22"),
  upper: S("M150,480 C118,400 108,300 148,220 C184,150 258,116 330,128 C372,136 402,150 442,166 C486,182 524,192 540,212 C552,230 548,246 530,252 L300,254 C292,310 290,390 296,480 Z", "sabF") +
    [[200, 250], [176, 300], [222, 330], [190, 380], [240, 400], [160, 430]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="6" fill="#9a6631" opacity=".45"/>`).join("") +
    P("M420,172 C470,184 522,194 538,214 C548,230 544,246 528,250 L424,252 C410,226 408,196 420,172 Z", "url(#sabJ)") +
    `<path d="M420,172 C470,184 522,194 538,214 C548,230 544,246 528,250" fill="none" stroke="${OL}" stroke-width="6"/>` +
    P("M512,198 C530,196 546,204 546,216 C546,226 534,230 522,228 C508,224 502,204 512,198 Z", "#5a3324", `stroke="${OL}" stroke-width="4"`) +
    [[470, 216], [486, 224], [456, 226], [472, 234]].map(([x, y]) => C(x, y, 3, "#9a6a2f")).join("") +
    eye(378, 166, 13, "#c98a1c") + `<path d="M352,152 L402,146" fill="none" stroke="#6e431c" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M448,250 Q452,330 474,372 Q478,330 482,250 Z" fill="#fffaf0" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M458,262 Q462,318 472,350" fill="none" stroke="#d8cfb8" stroke-width="4"/>` + teeth(492, 528, 252, 3, 10, 1),
  lower: S("M296,248 L524,252 C536,254 540,272 528,284 C520,318 494,336 470,330 C430,318 362,312 318,298 C298,292 290,270 296,248 Z", "sabJ") +
    P("M318,258 C380,256 450,258 500,260 C488,274 420,282 340,276 Z", "#d8646f", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: teeth(486, 522, 254, 3, 12, -1),
};
H.thyla = {   // Thylacoleo, the marsupial lion: deep short skull, stripes, round ear, big front incisors and a blade tooth
  hinge: [300, 252], front: [534, 252], obj: [480, 252], mouth: "url(#mouthIn)",
  back: S("M224,152 C200,96 250,70 286,108 C292,124 280,146 258,150 Z", "thyF", 5) + P("M238,136 C230,106 256,94 274,114 Z", "#e7c9a1"),
  upper: S("M150,480 C116,400 104,300 144,222 C180,152 254,118 330,126 C380,132 420,150 460,170 C500,188 530,198 544,218 C552,234 546,248 530,252 L300,254 C292,310 290,390 296,480 Z", "thyF") +
    [[176, 236, 200, 300], [146, 300, 176, 356], [146, 372, 182, 420], [214, 226, 236, 282]].map(([a, b, c, d]) => `<path d="M${a},${b} Q${(a + c) / 2 + 18},${(b + d) / 2} ${c},${d}" fill="none" stroke="#4a2f17" stroke-width="12" stroke-linecap="round" opacity=".55"/>`).join("") +
    P("M430,170 C478,186 526,198 542,218 C550,234 546,248 530,250 L432,252 C418,226 418,196 430,170 Z", "url(#thyJ)") +
    `<path d="M430,170 C478,186 526,198 542,218 C550,234 546,248 530,250" fill="none" stroke="${OL}" stroke-width="6"/>` +
    P("M516,200 C534,198 550,206 550,218 C550,228 538,232 526,230 C512,226 506,206 516,200 Z", "#2a1c14", `stroke="${OL}" stroke-width="4"`) +
    eye(382, 164, 13, "#6b3d12") + `<path d="M356,148 L406,144" fill="none" stroke="#4a2f17" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M440,252 L446,266 L494,266 L500,252 Z" fill="#fffaf0" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/>` + fang(516, 252, 30, 1, 11),
  lower: S("M296,248 L526,252 C538,254 540,272 526,282 C476,306 380,310 318,296 C298,290 290,270 296,248 Z", "thyJ") +
    P("M318,258 C380,256 450,258 500,260 C488,274 420,282 340,276 Z", "#d8646f", `stroke="${OL}" stroke-width="3"`),
  lowerTeeth: `<path d="M436,254 L442,240 L490,240 L496,254 Z" fill="#fffaf0" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/>` + fang(508, 254, 28, -1, 10),
};
H.dunk = {   // Dunkleosteus: armoured fish, bony head plates, self-sharpening bony blades for jaws (no real teeth)
  hinge: [330, 262], front: [528, 254], obj: [466, 256], mouth: "#3a1a22",
  back: S("M50,230 C10,180 -20,180 -30,196 L-30,340 C-12,356 14,350 50,320 Z", "dunF", 5) + S("M200,380 C190,430 210,470 250,462 C270,430 268,400 256,372 Z", "dunF", 5),
  upper: S("M40,190 C110,108 260,78 392,104 C462,120 510,160 530,212 C536,232 530,248 512,252 L330,262 C334,320 306,368 240,392 C150,418 70,382 36,312 C22,268 24,222 40,190 Z", "dunF") +
    P("M120,150 C200,104 300,94 380,110 C420,120 440,140 440,166 C380,176 260,176 150,196 C120,190 108,170 120,150 Z", "url(#dunP)", `stroke="${OL}" stroke-width="4" stroke-linejoin="round"`) +
    `<path d="M250,104 L262,176 M330,98 L336,172 M160,196 C190,260 240,300 300,320 M100,240 C150,300 210,340 270,360" fill="none" stroke="${OL}" stroke-width="4" opacity=".55"/>` +
    [[180, 150], [300, 140], [400, 140], [130, 300], [220, 330]].map(([x, y]) => C(x, y, 5, "#2b343c", `opacity=".45"`)).join("") +
    `${C(402, 196, 26, "#c3ccd2", `stroke="${OL}" stroke-width="5"`)}${C(406, 196, 16, "#e8c13a")}${C(408, 196, 9, "#0b0b0b")}${C(412, 190, 4, "#fff")}` +
    `<path d="M360,246 L500,236 L524,250 L512,262 L486,256 L360,262 Z" fill="#e9e4d2" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>`,
  lower: S("M326,256 L520,252 C534,252 538,266 526,278 C480,310 404,322 344,314 C322,302 318,272 326,256 Z", "dunJ") +
    `<path d="M380,286 C430,284 480,278 516,266" fill="none" stroke="${OL}" stroke-width="3" opacity=".5"/>`,
  lowerTeeth: `<path d="M370,256 L486,252 L522,236 L530,252 L516,262 L370,264 Z" fill="#e9e4d2" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>`,
};
H.allo = {   // Allosaurus: lower, longer snout than T. rex, horn crest over the eye, many blade teeth
  hinge: [262, 262], front: [552, 258], obj: [474, 258], mouth: "url(#mouthIn)",
  back: "",
  upper: S("M60,480 C58,392 76,312 120,252 C160,202 214,168 290,158 C370,150 452,162 522,182 C558,194 574,212 568,232 C562,248 548,254 526,258 L262,262 C256,330 250,400 256,480 Z", "allF") +
    [[110, 300, 146, 270], [96, 360, 134, 336], [96, 420, 132, 404], [190, 200, 220, 186], [250, 180, 280, 172]].map(([a, b, c, d]) => `<path d="M${a},${b} Q${(a + c) / 2 + 20},${(b + d) / 2} ${c + 30},${d - 10}" fill="none" stroke="#5a2a10" stroke-width="10" stroke-linecap="round" opacity=".45"/>`).join("") +
    S("M316,166 L338,120 L368,160 Z", "allF", 5) + `<path d="M380,170 C440,170 500,184 540,204" fill="none" stroke="#5a2a10" stroke-width="5" opacity=".4"/>` +
    eye(346, 182, 10, "#e0a21a") + `<path d="M328,170 L366,170" stroke="#0b0b0b" stroke-width="3"/>` +
    P("M534,190 C546,186 554,194 548,202 C542,206 532,200 534,190 Z", "#1d1d1d") +
    teeth(300, 548, 258, 11, 26, 1, 8),
  lower: S("M258,256 L536,260 C554,262 558,278 538,290 C462,316 332,322 272,306 Z", "allJ"),
  lowerTeeth: teeth(304, 534, 262, 10, 20, -1, 8),
};
const croc2 = ({ F, J, bulb, scute = 1, teethLen = 16, iris = "#a8a022", brow = false }) => ({
  hinge: [250, 252], front: [560, 252], obj: [438, 252], mouth: "#c9a46a",
  back: [80, 110, 140, 170].map((x, i) => S(`M${x - 18 * scute},${232 - i * 8} L${x},${206 - i * 10 - 10 * (scute - 1)} L${x + 18 * scute},${232 - i * 8} Z`, F, 4)).join(""),
  upper: S("M60,480 C40,380 50,262 110,206 C150,172 210,162 262,172 L300,180 C380,190 470,194 534,200 C570,204 580,228 568,242 C560,252 536,252 512,252 L250,254 C246,322 242,400 246,480 Z", F) +
    S("M218,178 C214,136 266,124 290,164 Z", F, 5) + eye(256, 160, 12, iris) + `<path d="M240,150 L276,150" stroke="#0b0b0b" stroke-width="3"/>` +
    (brow ? `<path d="M224,140 Q256,118 292,146" fill="none" stroke="${OL}" stroke-width="7" stroke-linecap="round"/>` : "") +
    (bulb ? S("M500,196 C510,168 562,166 574,198 C578,214 566,224 548,222 C530,220 508,214 500,196 Z", F, 5) + C(548, 190, 6, "#0d0d0d") : S("M526,196 C536,184 556,188 556,202 Z", F, 4)) +
    [...Array(18)].map((_, i) => { const x = 90 + (i % 6) * 28 + (Math.floor(i / 6) % 2) * 14, y = 250 + Math.floor(i / 6) * 34; return `<rect x="${x}" y="${y}" width="22" height="26" rx="6" fill="#000" opacity=".16"/>`; }).join("") +
    [...Array(6)].map((_, i) => `<rect x="${300 + i * 34}" y="198" width="24" height="9" rx="4" fill="#000" opacity=".14"/>`).join("") +
    teeth(300, 556, 252, 11, teethLen, 1, 8),
  lower: S("M246,248 L548,252 C564,254 566,268 552,278 C462,300 332,304 262,294 C244,290 240,262 246,248 Z", J) +
    `<path d="M300,276 L520,268" stroke="#000" opacity=".12" stroke-width="10" stroke-linecap="round"/>`,
  lowerTeeth: teeth(304, 548, 252, 11, teethLen * 0.85, -1, 8),
});
H.puru = croc2({ F: "purF", J: "purJ", bulb: false, scute: 1, teethLen: 18, iris: "#c47f1a", brow: true });
H.deino = croc2({ F: "dnoF", J: "dnoJ", bulb: true, scute: 1.4, teethLen: 24, iris: "#c9b227" });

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
