#!/usr/bin/env node
// January 2027 exam-season reels for Unspool, made with ffmpeg only (no paid APIs, no AI voice, no AI images).
//
//   node scripts/social/exam-season.mjs [--only slug,slug] [--out DIR] [--frames DIR] [--no-qa]
//
// 20 reels in four formats, five each, across four themes (UK January mocks, GCSE/A-level revision, US midterms
// and finals, AP prep starting):
//   bar   "Stop the bar on green before ..." timing game (the format of scripts/social/stop-bar.mjs, re-timed to 14 s)
//   snap  the product moment: a phone camera on a page of notes, the shutter flash, "first reel in about 13 seconds",
//         a feed of reels, then the reel's quiz
//   tip   one evidence-based study tip (retrieval practice, spacing), sources in social/exam-season/POSTS.md
//   quiz  three timed questions with checked answers (retrieval practice as a game)
// Every reel ends on the same end card: "Snap a page. Get study reels in a feed, with a quiz. First reel in about
// 13 seconds. unspool.cc", with Maya, the recurring student (brand/ads/shared/maya-*.png, rendered 3D toy).
//
// Output: social/exam-season/<slug>.mp4 (1080x1920, 30 fps, H.264 yuv420p + AAC, 14 s, under 1 MB) and
// social/exam-season/<slug>.json (hook, on-screen text, alt text; status "not_queued"). QA (on by default) writes
// social/exam-season/qa.json:
//   - ffprobe: size, fps, codecs, pixel format, duration 12..15 s, audio stream, file under 1,000,000 bytes
//   - audio level (volumedetect): the synthesized track is not silent and does not clip
//   - text safe area: the graph is rendered again with only the text (white on black) and bbox measures every
//     frame: all text inside x 100..970, y 250..1480 (clear of the top bar, the right-hand buttons and the caption)
//   - nothing outside the safe area: on the real file, with x 90..990, y 240..1490 painted over, the brightest
//     pixel of every frame must stay at the background level
//   - no blank frames: every frame's brightest pixel is far above the background
//   - --frames DIR writes 3 PNGs per reel (hook, key beat, end card) plus a contact sheet for a visual check
// A file that fails QA is rendered once more at a higher CRF; if it fails again it is deleted and reported.
//
// Deterministic: fixed noise seed, fixed x264 threads and bit-exact flags, no metadata (so no C2PA/AI marks).

import { existsSync, mkdirSync, copyFileSync, writeFileSync, rmSync, statSync, mkdtempSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FFMPEG = process.env.FFMPEG || (existsSync("/usr/bin/ffmpeg") ? "/usr/bin/ffmpeg" : "ffmpeg");
const FFPROBE = process.env.FFPROBE || (existsSync("/usr/bin/ffprobe") ? "/usr/bin/ffprobe" : "ffprobe");

// ---------- args ----------
const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) continue;
  args[a.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
}
const OUT = path.resolve(ROOT, typeof args.out === "string" ? args.out : "social/exam-season");
const FRAMES = typeof args.frames === "string" ? path.resolve(args.frames) : null;
const RUN_QA = !args["no-qa"];

// ---------- look ----------
const C = {
  bg: "0x0f1d18", surf: "0x152820", line: "0x24402f", ink: "0xe9f0e4", muted: "0x8ea595",
  lime: "0xd3f05a", sage: "0x7fd3a6", coral: "0xff8b6c", butter: "0xf2d36b",
  dark: "0x0b1612", card2: "0x1b3328", card3: "0x203a2d", pageLine: "0xb3c0b0",
};
const FONTS = {
  head: "brand/fonts/Unbounded-700.ttf", // headlines (also has the ✔ glyph)
  body: "brand/fonts/InstrumentSans-600.ttf", // labels, questions, URL
  mark: "brand/fonts/Syne-800.ttf", // lowercase wordmark only
};
const MAYA = { cheer: "brand/ads/shared/maya-cheer.png", lookup: "brand/ads/shared/maya-lookup.png" };
const W = 1080, H = 1920, FPS = 30, DUR = 14;
const SAFE_TEXT = { x1: 100, x2: 970, y1: 250, y2: 1480 };
const SAFE_ALL = { x1: 90, x2: 990, y1: 240, y2: 1490 };
const MAX_TEXT_W = 840;
const MAX_BYTES = 1_000_000;

// ---------- the 20 reels ----------
// hook: [text, colour] lines. Every fact on screen is sourced in social/exam-season/POSTS.md.
const REELS = [
  // UK January mocks
  { slug: "mocks-bar", theme: "UK January mocks", format: "bar",
    clause: ["before your", "mocks start"], label: "MOCKS START IN", green: [627, 98], miss: "short", v1: 640, v2: 900, timing: [4.2, 8.6] },
  { slug: "mocks-snap-biology", theme: "UK January mocks", format: "snap",
    hook: [["Biology mock", "ink"], ["on Monday.", "ink"], ["My notes: chaos.", "lime"]],
    page: "Osmosis",
    cards: [["What osmosis is", "water only"], ["Dilute to", "concentrated", "across a membrane"], ["The potato", "practical", "mass up or down"]],
    quiz: { q: ["Osmosis is the", "diffusion of..."], o: ["glucose", "water", "salt"], a: 1 } },
  { slug: "mocks-tip-blurting", theme: "UK January mocks", format: "tip", kind: "steps",
    hook: [["Mocks soon?", "ink"], ["Try blurting,", "lime"], ["done properly.", "ink"]],
    title: "The blurting method", sub: "(it's retrieval practice)",
    steps: [["Read one page", "of your notes."], ["Close it. Write down", "all you remember."], ["Check it. Add what you", "missed in a new colour."], ["Do it again", "a few days later."]],
    footer: ["Recall first.", "Then check."] },
  { slug: "mocks-quiz-chemistry", theme: "UK January mocks", format: "quiz",
    hook: [["Chemistry mock", "ink"], ["warm-up:", "ink"], ["can you get 3/3?", "lime"]],
    qs: [
      { q: ["What is the pH of a", "neutral solution?"], o: ["1", "7", "14"], a: 1 },
      { q: ["Which gas burns with", "a squeaky pop?"], o: ["Oxygen", "Carbon dioxide", "Hydrogen"], a: 2 },
      { q: ["What is the chemical", "symbol for sodium?"], o: ["Na", "So", "S"], a: 0 },
    ] },
  { slug: "mocks-snap-macbeth", theme: "UK January mocks", format: "snap",
    hook: [["English Lit mock.", "ink"], ["Quotes just", "ink"], ["won't stick.", "lime"]],
    page: "Macbeth quotes",
    cards: [["Vaulting", "ambition", "Act 1, Scene 7"], ["Out, damned", "spot!", "Act 5, Scene 1"], ["Guilt and", "blood", "a motif"]],
    quiz: { q: ["Who says", "\"Out, damned spot!\"?"], o: ["Macbeth", "Banquo", "Lady Macbeth"], a: 2 } },
  // GCSE / A-level revision
  { slug: "gcse-bar-pens-down", theme: "GCSE/A-level revision", format: "bar",
    clause: ["before the invigilator", "says pens down"], label: "PENS DOWN IN", green: [527, 96], miss: "past", v1: 680, v2: 940, timing: [3.9, 8.3] },
  { slug: "alevel-snap-psychology", theme: "GCSE/A-level revision", format: "snap",
    hook: [["A-level Psych:", "ink"], ["so many studies,", "ink"], ["so little time.", "lime"]],
    page: "Memory models",
    cards: [["Multi-store", "model", "sensory, STM, LTM"], ["Working", "memory", "Baddeley & Hitch"], ["Eyewitness", "testimony", "Loftus & Palmer"]],
    quiz: { q: ["Who proposed the", "multi-store model?"], o: ["Baddeley & Hitch", "Atkinson & Shiffrin", "Loftus & Palmer"], a: 1 } },
  { slug: "gcse-tip-may-10", theme: "GCSE/A-level revision", format: "tip", kind: "calendar",
    hook: [["GCSE and A-level", "ink"], ["exams start", "ink"], ["10 May 2027.", "lime"]],
    title: ["Revisit each topic", "on different days"],
    footer: ["Same hours,", "more remembered."] },
  { slug: "gcse-quiz-biology", theme: "GCSE/A-level revision", format: "quiz",
    hook: [["GCSE Biology:", "ink"], ["can you get 3/3", "lime"], ["before the timer?", "ink"]],
    qs: [
      { q: ["Where does aerobic", "respiration mostly", "happen?"], o: ["Ribosomes", "Mitochondria", "Nucleus"], a: 1 },
      { q: ["Which organelle", "does photosynthesis?"], o: ["Chloroplast", "Vacuole", "Cell wall"], a: 0 },
      { q: ["What do red blood", "cells carry?"], o: ["Antibodies", "Hormones", "Oxygen"], a: 2 },
    ] },
  { slug: "gcse-tip-highlighting", theme: "GCSE/A-level revision", format: "tip", kind: "ratings",
    hook: [["Highlighting", "ink"], ["feels like revising.", "ink"], ["Is it?", "lime"]],
    title: ["A 2013 review rated", "10 study techniques:"],
    high: ["Practice testing", "Spacing it out"], low: ["Highlighting", "Rereading"],
    footer: ["Swap the highlighter", "for a quiz."] },
  // US midterms and finals
  { slug: "midterm-bar", theme: "US midterms and finals", format: "bar",
    clause: ["before your", "midterm starts"], label: "MIDTERM STARTS IN", green: [707, 92], miss: "short", v1: 700, v2: 960, timing: [4.5, 8.7] },
  { slug: "midterm-snap-history", theme: "US midterms and finals", format: "snap",
    hook: [["History midterm", "ink"], ["on Friday.", "ink"], ["Chapter: unopened.", "lime"]],
    page: "The New Deal",
    cards: [["Why the", "New Deal", "the Great Depression"], ["Relief, recovery,", "reform", "the 3 Rs"], ["Social", "Security", "signed in 1935"]],
    quiz: { q: ["Which president", "launched the New Deal?"], o: ["Herbert Hoover", "Franklin D. Roosevelt", "Harry Truman"], a: 1 } },
  { slug: "midterm-tip-reread", theme: "US midterms and finals", format: "tip", kind: "bars",
    hook: [["Rereading", "ink"], ["your notes again?", "ink"], ["Watch this.", "lime"]],
    title: ["One classic study:", "how much of a passage", "students recalled a week later"],
    bars: [{ label: ["4 study", "sessions"], value: 40, color: "coral" }, { label: ["1 study session", "+ 3 recall tests"], value: 61, color: "lime" }],
    footer: ["Testing yourself", "beats rereading."] },
  { slug: "midterm-quiz-psych", theme: "US midterms and finals", format: "quiz",
    hook: [["Psych midterm", "ink"], ["warm-up:", "ink"], ["can you get 3/3?", "lime"]],
    qs: [
      { q: ["Which lobe mainly", "processes vision?"], o: ["Frontal", "Occipital", "Temporal"], a: 1 },
      { q: ["Pavlov's dogs show", "which kind of learning?"], o: ["Classical conditioning", "Operant conditioning", "Observational learning"], a: 0 },
      { q: ["Who ran the 1960s", "obedience studies?"], o: ["Asch", "Zimbardo", "Milgram"], a: 2 },
    ] },
  { slug: "finals-bar-study-guide", theme: "US midterms and finals", format: "bar",
    clause: ["before the study", "guide is due"], label: "STUDY GUIDE DUE IN", green: [447, 96], miss: "past", v1: 660, v2: 920, timing: [4.0, 8.5] },
  // AP prep starting
  { slug: "ap-bar-season", theme: "AP prep starting", format: "bar",
    clause: ["before AP", "season starts"], label: "AP EXAMS IN", green: [587, 90], miss: "short", v1: 720, v2: 980, timing: [4.4, 8.2] },
  { slug: "ap-snap-calculus", theme: "AP prep starting", format: "snap",
    hook: [["AP exams start", "ink"], ["May 3.", "lime"], ["Start the habit now.", "ink"]],
    page: "Derivatives",
    cards: [["The power", "rule", "x^3 becomes 3x^2"], ["The chain", "rule", "outside, then inside"], ["The product", "rule", "f'g + fg'"]],
    quiz: { q: ["The derivative", "of sin x is..."], o: ["cos x", "-cos x", "tan x"], a: 0 } },
  { slug: "ap-tip-spacing", theme: "AP prep starting", format: "tip", kind: "spacing",
    hook: [["Cramming for APs", "ink"], ["in April?", "coral"], ["Try this instead.", "lime"]],
    title: ["Same 3 hours,", "two ways:"],
    footer: ["Spread out, you", "remember more later."], note: "AP exams: May 3-14, 2027" },
  { slug: "ap-quiz-biology", theme: "AP prep starting", format: "quiz",
    hook: [["AP Bio is in May.", "ink"], ["Warm up now:", "ink"], ["can you get 3/3?", "lime"]],
    qs: [
      { q: ["Where is the Krebs", "cycle in eukaryotes?"], o: ["Cytoplasm", "Mitochondrial matrix", "Thylakoid"], a: 1 },
      { q: ["What holds the two", "DNA strands together?"], o: ["Hydrogen bonds", "Peptide bonds", "Ionic bonds"], a: 0 },
      { q: ["Which enzyme builds", "new DNA strands?"], o: ["Helicase", "RNA polymerase", "DNA polymerase"], a: 2 },
    ] },
  { slug: "ap-quiz-us-history", theme: "AP prep starting", format: "quiz",
    hook: [["APUSH warm-up:", "ink"], ["3 questions.", "ink"], ["Beat the timer.", "lime"]],
    qs: [
      { q: ["Who sold the US the", "Louisiana Territory?"], o: ["Spain", "France", "Britain"], a: 1 },
      { q: ["Which amendment", "abolished slavery?"], o: ["13th", "14th", "15th"], a: 0 },
      { q: ["Who wrote most of the", "Declaration of", "Independence?"], o: ["John Adams", "Benjamin Franklin", "Thomas Jefferson"], a: 2 },
    ] },
];

// ---------- helpers ----------
function run(bin, argList, opts = {}) {
  const r = spawnSync(bin, argList, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  return r;
}
function ff(argList, cwd) {
  const r = run(FFMPEG, ["-hide_banner", "-nostdin", ...argList], { cwd });
  if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status}):\n${(r.stderr || "").slice(-3000)}`);
  return r;
}
const num = (n) => (Math.round(n * 1000) / 1000).toString();
const en = (on) => (typeof on === "string" ? on : `between(t,${num(on[0])},${num(on[1] - 0.001)})`);
const col = (c) => {
  const [name, alpha] = String(c).split("@");
  return (C[name] || name) + (alpha ? `@${alpha}` : "");
};

// The work dir holds the fonts, the pictures and one text file per string, so the filtergraph only ever names
// plain relative files (no quoting of apostrophes, quotes or colons in the copy).
function makeWork() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "exam-season-"));
  for (const [k, f] of Object.entries(FONTS)) copyFileSync(path.join(ROOT, f), path.join(dir, `${k}.ttf`));
  for (const [k, f] of Object.entries(MAYA)) copyFileSync(path.join(ROOT, f), path.join(dir, `maya-${k}.png`));
  return { dir, n: 0, texts: new Map() };
}
function textFile(work, text) {
  if (work.texts.has(text)) return work.texts.get(text);
  const name = `t${work.n++}.txt`;
  writeFileSync(path.join(work.dir, name), text);
  work.texts.set(text, name);
  return name;
}
// Ink size of a string: draw it once, white on black, and read the bbox filter's measurement.
const measureCache = new Map();
function measure(work, font, size, text) {
  const key = `${font}|${size}|${text}`;
  if (measureCache.has(key)) return measureCache.get(key);
  const tf = textFile(work, text);
  const r = ff(["-f", "lavfi", "-i", "color=c=black:s=2600x400:d=0.04:r=25", "-vf",
    `drawtext=fontfile=${font}.ttf:textfile=${tf}:expansion=none:fontsize=${size}:fontcolor=white:x=100:y=100,bbox=min_val=16`,
    "-frames:v", "1", "-f", "null", "-"], work.dir);
  const m = r.stderr.match(/x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)/);
  if (!m) throw new Error(`could not measure "${text}"`);
  const out = { w: Number(m[2]) - Number(m[1]) + 1, h: Number(m[4]) - Number(m[3]) + 1 };
  measureCache.set(key, out);
  return out;
}
// Largest size <= want at which every line fits in maxW.
function fit(work, font, want, lines, maxW = MAX_TEXT_W) {
  let size = want;
  for (let i = 0; i < 10; i++) {
    const widest = Math.max(...lines.map((l) => measure(work, font, size, l).w));
    if (widest <= maxW) return size;
    size = Math.floor(size * (maxW / widest) * 0.98);
  }
  throw new Error(`text does not fit: ${lines.join(" / ")}`);
}

// ---------- canvases ----------
// A canvas is a colour source plus drawbox / drawtext filters, with sub-canvases (the phone screen), moving colour
// sources and pictures overlaid in order. Sub-canvases clip whatever moves inside them.
class Canvas {
  constructor(name, w, h, bg) { Object.assign(this, { name, w, h, bg, items: [] }); }
  box(x, y, w, h, color, on, thick = "fill") { this.items.push({ k: "box", x, y, w, h, color, on, thick }); }
  text(o) { this.items.push({ k: "text", ...o }); }
  sub(canvas, x, y, on) { this.items.push({ k: "sub", canvas, x, y, on }); }
  src(w, h, color, x, y, on) { this.items.push({ k: "src", w, h, color, x, y, on }); }
  img(name, w, h, x, y, on) { this.items.push({ k: "img", name, w, h, x, y, on }); }
}
function compile(cv, ctx, work, mask) {
  const L = ctx.lines;
  let cur = ctx.label(cv.name);
  L.push(`color=c=${mask ? "black" : col(cv.bg)}:s=${cv.w}x${cv.h}:r=${FPS}:d=${DUR}[${cur}]`);
  let chain = [];
  const flush = () => {
    if (!chain.length) return;
    const nx = ctx.label(cv.name);
    L.push(`[${cur}]${chain.join(",")}[${nx}]`);
    cur = nx; chain = [];
  };
  const over = (src, x, y, on) => {
    flush();
    const nx = ctx.label(cv.name);
    L.push(`[${cur}][${src}]overlay=x='${x}':y='${y}':enable='${en(on)}'[${nx}]`);
    cur = nx;
  };
  for (const it of cv.items) {
    if (it.k === "box") {
      if (!mask) chain.push(`drawbox=x=${it.x}:y=${it.y}:w=${it.w}:h=${it.h}:color=${col(it.color)}:t=${it.thick}:enable='${en(it.on)}'`);
    } else if (it.k === "text") {
      const x = it.x === undefined ? "(w-text_w)/2" : it.x;
      chain.push(`drawtext=fontfile=${it.font}.ttf:textfile=${textFile(work, it.text)}:expansion=none:fontsize=${it.size}` +
        `:fontcolor=${mask ? "white" : col(it.color)}:x='${x}':y='${it.y}'` + (it.ya ? `:y_align=${it.ya}` : "") +
        (it.alpha ? `:alpha='${it.alpha}'` : "") + `:enable='${en(it.on)}'`);
    } else if (it.k === "sub") {
      flush();
      over(compile(it.canvas, ctx, work, mask), it.x, it.y, it.on);
    } else if (it.k === "src" && !mask) {
      const s = ctx.label("src");
      L.push(`color=c=${col(it.color)}:s=${it.w}x${it.h}:r=${FPS}:d=${DUR}[${s}]`);
      over(s, it.x, it.y, it.on);
    } else if (it.k === "img" && !mask) {
      const s = ctx.label("img");
      L.push(`movie=maya-${it.name}.png,loop=loop=-1:size=1:start=0,setpts=N/(${FPS}*TB),fps=${FPS},scale=${it.w}:${it.h},format=rgba[${s}]`);
      over(s, it.x, it.y, it.on);
    }
  }
  flush();
  return cur;
}

// ---------- shared pieces ----------
const fadeIn = (t0, d = 0.25) => `min(1,max(0,(t-${num(t0)})/${d}))`;
// Multi-line headlines sit on one baseline grid (y_align=font): with drawtext's default, each line's top is its own
// tallest glyph, so a line with no capitals or ascenders ("warm-up:") rides up and the spacing looks uneven.
// The font's ascent puts the ink a little lower than the old default, so y starts ASCENT_PAD higher.
const ASCENT_PAD = 0.23; // Unbounded 700: a capital's top sits 0.23 x size below y with y_align=font (measured with bbox)
function headLines(main, work, lines, { y = 290, want = 84, on, maxW = MAX_TEXT_W, font = "head", pitchK = 1.22 }) {
  const size = fit(work, font, want, lines.map((l) => l[0]), maxW);
  const pitch = Math.round(size * pitchK);
  const top = y - Math.round(size * ASCENT_PAD);
  lines.forEach(([text, color], i) => main.text({ font, size, color, text, y: top + i * pitch, ya: "font", on }));
  return { size, bottom: y + lines.length * pitch };
}
function wordmark(main) {
  main.text({ font: "mark", size: 44, color: "muted", text: "unspool", y: 1425, on: [0, DUR] });
}
// The same end card on every reel: the real product in one line, the URL, and Maya.
function endCard(main, work, t0, lead) {
  const on = [t0, DUR];
  if (lead) main.text({ font: "body", size: fit(work, "body", 44, [lead]), color: "muted", text: lead, y: 300, alpha: fadeIn(t0), on });
  const big = fit(work, "head", 84, ["Snap a page.", "Get study reels"]);
  main.text({ font: "head", size: big, color: "ink", text: "Snap a page.", y: 380, alpha: fadeIn(t0 + 0.1), on });
  main.text({ font: "head", size: big, color: "lime", text: "Get study reels", y: 380 + Math.round(big * 1.25), alpha: fadeIn(t0 + 0.25), on });
  main.text({ font: "body", size: 52, color: "ink", text: "in a feed, with a quiz.", y: 620, alpha: fadeIn(t0 + 0.4), on });
  main.text({ font: "body", size: 42, color: "muted", text: "First reel in about 13 seconds.", y: 695, alpha: fadeIn(t0 + 0.55), on });
  const url = { x: 270, y: 785, w: 540, h: 140 };
  const urlOn = [t0 + 0.6, DUR];
  main.box(url.x, url.y, url.w, url.h, "surf", urlOn);
  main.box(url.x, url.y, url.w, url.h, "lime", urlOn, 4);
  const urlSize = fit(work, "body", 92, ["unspool.cc"], 460);
  const urlH = measure(work, "body", urlSize, "unspool.cc").h;
  main.text({ font: "body", size: urlSize, color: "ink", text: "unspool.cc", y: Math.round(url.y + (url.h - urlH) / 2) - 6, on: urlOn });
  main.img("cheer", 300, 450, 390, 955, [t0 + 0.3, DUR]);
}

// ---------- format: bar (after scripts/social/stop-bar.mjs, re-timed to 14 s) ----------
const T_BASE = { barIn: 0.3, move1: 0.8, stop1: 4.2, move2: 5.4, stop2: 8.6, payoff: 10.0 };
// Each reel gets its own variations, so no two files share one timeline or one sound bed (YouTube's spam policy names
// identical background music across many videos as a mass-production signal): every reel has its own tempo (106 to
// 125 bpm) and its own pulse, hi-hat, tick and ding pitches, and each bar reel has its own stop times (reel.timing).
// Times stay on 0.1 s steps, i.e. on 30 fps frame boundaries.
const DINGS = [[1318.5, 1760], [1174.66, 1567.98], [1396.91, 1864.66], [1046.5, 1396.91], [1567.98, 2093]];
function variant(reel) {
  const i = REELS.indexOf(reel);
  if (i < 0) throw new Error(`unknown reel ${reel.slug}`);
  const [stop1, stop2] = reel.timing || [T_BASE.stop1, T_BASE.stop2];
  const T = { ...T_BASE, stop1, move2: Math.round((stop1 + 1.2) * 10) / 10, stop2 };
  return { T, bpm: 106 + i, kick: 48 + (i * 7) % 19, hat: 2500 + ((i * 3) % 11) * 100, tick: 1400 + ((i * 3) % 8) * 100, ding: DINGS[i % DINGS.length] };
}
const spare = (T) => COUNT_FROM - Math.floor(T.stop2 - T.move1);
const BAR = { x: 120, y: 880, w: 840, h: 110 };
const MARK = { w: 16, h: 180, pad: 5 };
const BTN = { x: 330, y: 1190, w: 420, h: 150, drop: 10 };
const COUNT_FROM = 10;
function barMotion(reel) {
  const T = variant(reel).T;
  const L = BAR.x, D = BAR.w - MARK.w;
  const [gx, gw] = reel.green;
  const missX = reel.miss === "short" ? gx - MARK.w - 16 : gx + gw + 16;
  const hitX = Math.round(gx + gw / 2 - MARK.w / 2);
  const sMiss = missX - L;
  const s0 = sMiss - reel.v1 * (T.stop1 - T.move1);
  const dur2 = T.stop2 - T.move2;
  let best = null;
  for (let k = 0; k < 12; k++) {
    for (const sHit of [hitX - L + 2 * D * k, 2 * D - (hitX - L) + 2 * D * k]) {
      const v = (sHit - sMiss) / dur2;
      if (v <= 0) continue;
      if (!best || Math.abs(v - reel.v2) < Math.abs(best.v - reel.v2)) best = { v, sHit };
    }
  }
  const pos = (s) => `(${L}+${D}-abs(mod(${s},${2 * D})-${D}))`;
  const expr =
    `if(lt(t,${T.move1}),${pos(num(s0))},` +
    `if(lt(t,${T.stop1}),${pos(`${num(s0)}+${num(reel.v1)}*(t-${T.move1})`)},` +
    `if(lt(t,${T.move2}),${missX},` +
    `if(lt(t,${T.stop2}),${pos(`${num(sMiss)}+${num(best.v)}*(t-${T.move2})`)},${hitX}))))`;
  return { expr, missX, hitX, v2: best.v };
}
function buildBar(main, work, reel) {
  const T = variant(reel).T;
  const hookOn = [0, T.payoff];
  headLines(main, work, [["Stop the bar", "lime"], ["on green", "lime"], ...reel.clause.map((l) => [l, "ink"])], { y: 270, want: 84, on: hookOn });
  const labelSize = fit(work, "body", 46, [`${reel.label} 0:10`]);
  const left = spare(T);
  for (let n = COUNT_FROM; n >= left; n--) {
    const from = n === COUNT_FROM ? T.barIn : T.move1 + (COUNT_FROM - n);
    const to = n === left ? T.stop2 : T.move1 + (COUNT_FROM - n) + 1;
    main.text({ font: "body", size: labelSize, color: n <= 3 ? "coral" : "muted", text: `${reel.label} 0:${String(n).padStart(2, "0")}`, y: 780, on: [from, to] });
  }
  main.text({ font: "body", size: labelSize, color: "lime", text: `0:${String(left).padStart(2, "0")} TO SPARE`, y: 780, on: [T.stop2, T.payoff] });
  main.text({ font: "head", size: 62, color: "coral", text: "SO CLOSE", y: 1060, on: [T.stop1, T.move2] });
  main.text({ font: "head", size: 62, color: "lime", text: "NAILED IT", y: 1060, on: [T.stop2, T.payoff] });
  const barOn = [T.barIn, T.payoff];
  main.box(BAR.x - 8, BAR.y - 8, BAR.w + 16, BAR.h + 16, "line", barOn);
  main.box(BAR.x, BAR.y, BAR.w, BAR.h, "coral", barOn);
  main.box(reel.green[0], BAR.y, reel.green[1], BAR.h, "lime", barOn);
  for (let i = 0; i <= 10; i++) main.box(BAR.x + Math.round((BAR.w - 4) * i / 10), BAR.y + BAR.h + 22, 4, i % 5 === 0 ? 26 : 16, "line", barOn);
  main.box(BAR.x - 26, BAR.y - 26, BAR.w + 52, BAR.h + 52, "coral", [T.stop1, T.stop1 + 0.4], 8);
  main.box(BAR.x - 26, BAR.y - 26, BAR.w + 52, BAR.h + 52, "lime",
    `between(t,${T.stop2},${num(T.stop2 + 0.2)})+between(t,${num(T.stop2 + 0.4)},${num(T.stop2 + 0.6)})+between(t,${num(T.stop2 + 0.8)},${num(T.payoff - 0.001)})`, 8);
  const pressed = `between(t,${T.stop1},${num(T.stop1 + 0.3)})+between(t,${T.stop2},${num(T.stop2 + 0.3)})`;
  const btnOn = en(barOn);
  main.box(BTN.x, BTN.y + BTN.drop, BTN.w, BTN.h, "line", barOn);
  main.box(BTN.x, BTN.y, BTN.w, BTN.h, "coral", `${btnOn}*not(${pressed})`);
  main.box(BTN.x, BTN.y + BTN.drop, BTN.w, BTN.h, "lime", `${btnOn}*(${pressed})`);
  const stopH = measure(work, "head", 76, "STOP").h;
  const stopY = Math.round(BTN.y + (BTN.h - stopH) / 2) - 4;
  main.text({ font: "head", size: 76, color: "bg", text: "STOP", y: stopY, on: `${btnOn}*not(${pressed})` });
  main.text({ font: "head", size: 76, color: "bg", text: "STOP", y: stopY + BTN.drop, on: `${btnOn}*(${pressed})` });
  const mo = barMotion(reel);
  const markY = BAR.y + BAR.h / 2 - MARK.h / 2;
  main.src(MARK.w + 2 * MARK.pad, MARK.h + 2 * MARK.pad, "bg", `${mo.expr}-${MARK.pad}`, markY - MARK.pad, barOn);
  main.src(MARK.w, MARK.h, "ink", mo.expr, markY, barOn);
  endCard(main, work, T.payoff, "Next time, skip the panic:");
  return { motion: { near_miss_x: mo.missX, hit_x: mo.hitX, green: reel.green, second_try_px_per_s: Math.round(mo.v2), timeline: T } };
}
function barAudio(v) {
  const T = v.T;
  const w = (a, b) => `between(t,${num(a)},${num(b)})`;
  return [
    `0.28*sin(2*PI*${v.tick}*t)*exp(-80*mod(t-${T.move1},0.25))*${w(T.move1, T.stop1)}`,
    `0.28*sin(2*PI*${v.tick + 200}*t)*exp(-80*mod(t-${T.move2},0.18))*${w(T.move2, T.stop2)}`,
    `0.30*sin(2*PI*55*t)*exp(-10*mod(t-${T.move1},0.5))*(${w(T.move1, T.stop1)}+${w(T.move2, T.stop2)})`,
    `0.65*sin(2*PI*80*(t-${T.stop1}))*exp(-18*(t-${T.stop1}))*${w(T.stop1, T.stop1 + 0.4)}`,
    `0.65*sin(2*PI*80*(t-${T.stop2}))*exp(-18*(t-${T.stop2}))*${w(T.stop2, T.stop2 + 0.4)}`,
    `0.14*(sgn(sin(2*PI*130*(t-${T.stop1})))+sgn(sin(2*PI*137*(t-${T.stop1}))))*exp(-3*(t-${T.stop1}))*${w(T.stop1 + 0.02, T.stop1 + 0.6)}`,
    ...ding(T.stop2, 0.3, v.ding), ...chime(T.payoff),
  ];
}

// ---------- format: snap (the product moment) ----------
const PH = { x: 315, y: 600, w: 450, h: 800 };
const SCR = { x: PH.x + 14, y: PH.y + 14, w: PH.w - 28, h: PH.h - 28 }; // 422 x 772
const SN = { hook: 2.2, flash: 3.0, making: 3.25, ready: 5.0, feed: 5.4, swipe1: 6.5, swipe2: 7.6, quiz: 8.6, reveal: 10.0, end: 11.0 };
function buildSnap(main, work, reel) {
  headLines(main, work, reel.hook, { y: 280, want: 76, on: [0, SN.hook] });
  const two = (a, b, on, bSize = "head") => {
    const s = fit(work, "head", 70, bSize === "head" ? [a, b] : [a]);
    main.text({ font: "head", size: s, color: "ink", text: a, y: 300, on });
    if (bSize === "head") main.text({ font: "head", size: s, color: "lime", text: b, y: 300 + Math.round(s * 1.25), on });
    else main.text({ font: "body", size: 50, color: "muted", text: b, y: 300 + Math.round(s * 1.35), on });
  };
  {
    const s = fit(work, "head", 76, ["Snap a page"]);
    main.text({ font: "head", size: s, color: "lime", text: "Snap a page", y: 300, on: [SN.hook, SN.making] });
    main.text({ font: "body", size: 52, color: "ink", text: "of your notes", y: 300 + Math.round(s * 1.35), on: [SN.hook, SN.making] });
  }
  two("First reel in", "about 13 seconds", [SN.making, SN.feed]);
  two("Swipe your reels", "in a feed", [SN.feed, SN.quiz]);
  two("Then a quick quiz", "to check you got it", [SN.quiz, SN.end], "body");
  // phone body
  main.box(PH.x, PH.y, PH.w, PH.h, "line", [0, SN.end]);
  main.box(PH.x + PH.w / 2 - 40, PH.y + 4, 80, 6, "bg", [0, SN.end]);
  // 1. camera on a page of notes, shutter, flash
  const cam = new Canvas("cam", SCR.w, SCR.h, "dark");
  const pg = { x: 56, y: 96, w: 310, h: 430 };
  cam.box(pg.x, pg.y, pg.w, pg.h, "ink", [0, DUR]);
  const pageSize = fit(work, "body", 34, [reel.page], pg.w - 50);
  cam.text({ font: "body", size: pageSize, color: "bg", text: reel.page, x: pg.x + 24, y: pg.y + 26, on: [0, DUR] });
  const widths = [250, 220, 262, 190, 240, 205, 258, 170, 230];
  widths.forEach((lw, i) => cam.box(pg.x + 24, pg.y + 96 + i * 36, lw, 7, "pageLine", [0, DUR]));
  const vf = { x: pg.x - 18, y: pg.y - 18, w: pg.w + 36, h: pg.h + 36, len: 46, th: 6 };
  for (const [cx, cy, sx, sy] of [[vf.x, vf.y, 1, 1], [vf.x + vf.w, vf.y, -1, 1], [vf.x, vf.y + vf.h, 1, -1], [vf.x + vf.w, vf.y + vf.h, -1, -1]]) {
    cam.box(sx > 0 ? cx : cx - vf.len, sy > 0 ? cy : cy - vf.th, vf.len, vf.th, "lime", [0, DUR]);
    cam.box(sx > 0 ? cx : cx - vf.th, sy > 0 ? cy : cy - vf.len, vf.th, vf.len, "lime", [0, DUR]);
  }
  const sh = { x: SCR.w / 2 - 46, y: 620, s: 92 };
  cam.box(sh.x, sh.y, sh.s, sh.s, "ink", [0, DUR], 6);
  cam.box(sh.x + 14, sh.y + 14, sh.s - 28, sh.s - 28, "ink", `not(between(t,${num(SN.flash - 0.15)},${num(SN.flash + 0.2)}))`);
  cam.box(sh.x + 14, sh.y + 14, sh.s - 28, sh.s - 28, "lime", [SN.flash - 0.15, SN.flash + 0.2]);
  cam.text({ font: "body", size: 24, color: "muted", text: "PHOTO", y: sh.y + sh.s + 18, on: [0, DUR] });
  cam.box(0, 0, SCR.w, SCR.h, "white@0.85", [SN.flash, SN.flash + 0.08]);
  cam.box(0, 0, SCR.w, SCR.h, "white@0.5", [SN.flash + 0.08, SN.flash + 0.16]);
  cam.box(0, 0, SCR.w, SCR.h, "white@0.2", [SN.flash + 0.16, SN.flash + 0.25]);
  main.sub(cam, SCR.x, SCR.y, [0, SN.making]);
  // 2. making the reels
  const mk = new Canvas("mk", SCR.w, SCR.h, "surf");
  mk.box(SCR.w / 2 - 60, 120, 120, 160, "ink", [0, DUR]);
  [80, 64, 86, 58].forEach((lw, i) => mk.box(SCR.w / 2 - 44, 168 + i * 24, lw, 6, "pageLine", [0, DUR]));
  mk.text({ font: "body", size: 36, color: "ink", text: "Making your reels", y: 340, on: [0, DUR] });
  const pb = { x: 51, y: 420, w: 320, h: 26 };
  mk.box(pb.x - 4, pb.y - 4, pb.w + 8, pb.h + 8, "line", [0, DUR], 4);
  for (let i = 0; i < 10; i++) mk.box(pb.x + i * 32, pb.y, 30, pb.h, "lime", [SN.making + 0.1 + i * 0.17, DUR]);
  mk.text({ font: "body", size: 28, color: "muted", text: "first reel in about 13 s", y: 480, on: [0, SN.ready] });
  mk.text({ font: "body", size: 32, color: "lime", text: "Reel 1 is ready", y: 480, on: [SN.ready, DUR] });
  main.sub(mk, SCR.x, SCR.y, [SN.making, SN.feed]);
  // 3. the feed: three reels, swiped up twice
  const fd = new Canvas("fd", SCR.w, SCR.h, "bg");
  const sm = (t0) => `(pow(clip((t-${t0})/0.35,0,1),2)*(3-2*clip((t-${t0})/0.35,0,1)))`;
  const off = `${SCR.h}*(${sm(SN.swipe1)}+${sm(SN.swipe2)})`;
  const cardCols = ["surf", "card2", "card3"];
  reel.cards.forEach((card, k) => {
    const top = `${k * SCR.h}-${off}`;
    fd.src(SCR.w, SCR.h, cardCols[k], 0, top, [0, DUR]);
    const titleLines = card.slice(0, -1);
    const ts = fit(work, "head", 44, titleLines, SCR.w - 70);
    fd.text({ font: "body", size: 26, color: "lime", text: `REEL ${k + 1}`, x: 32, y: `${top}+40`, on: [0, DUR] });
    titleLines.forEach((tl, i) => fd.text({ font: "head", size: ts, color: "ink", text: tl, x: 32, y: `${top}+${250 + i * Math.round(ts * 1.25)}`, on: [0, DUR] }));
    const chip = card[card.length - 1];
    const cs = fit(work, "body", 30, [chip], SCR.w - 110);
    const cw = Math.min(SCR.w - 64, measure(work, "body", cs, chip).w + 48);
    fd.src(cw, 64, "bg", 32, `${top}+520`, [0, DUR]);
    fd.text({ font: "body", size: cs, color: "lime", text: chip, x: 56, y: `${top}+538`, on: [0, DUR] });
    fd.src(SCR.w, 8, "line", 0, `${top}+${SCR.h - 8}`, [0, DUR]);
  });
  main.sub(fd, SCR.x, SCR.y, [SN.feed, SN.quiz]);
  // 4. the reel's quiz
  const qz = new Canvas("qz", SCR.w, SCR.h, "surf");
  qz.text({ font: "body", size: 26, color: "lime", text: "QUICK CHECK", x: 32, y: 60, on: [0, DUR] });
  const qs = fit(work, "body", 36, reel.quiz.q, SCR.w - 64);
  reel.quiz.q.forEach((l, i) => qz.text({ font: "body", size: qs, color: "ink", text: l, x: 32, y: 120 + i * Math.round(qs * 1.3), on: [0, DUR] }));
  const os_ = fit(work, "body", 32, reel.quiz.o, SCR.w - 160); // leaves room for the tick at the right
  reel.quiz.o.forEach((o, i) => {
    const y = 330 + i * 118;
    const right = i === reel.quiz.a;
    qz.box(26, y, SCR.w - 52, 96, "line", [0, DUR], 4);
    if (right) qz.box(26, y, SCR.w - 52, 96, "lime", [SN.reveal, DUR]);
    const oh = measure(work, "body", os_, "Ag").h;
    const ty = Math.round(y + (96 - oh) / 2) - 4;
    qz.text({ font: "body", size: os_, color: "ink", text: o, x: 52, y: ty, on: right ? [0, SN.reveal] : [0, DUR] });
    if (right) {
      qz.text({ font: "body", size: os_, color: "bg", text: o, x: 52, y: ty, on: [SN.reveal, DUR] });
      qz.text({ font: "head", size: 36, color: "bg", text: "✔", x: SCR.w - 76, y: y + 26, on: [SN.reveal, DUR] });
    } else {
      qz.box(26, y, SCR.w - 52, 96, "surf@0.55", [SN.reveal, DUR]);
    }
  });
  main.sub(qz, SCR.x, SCR.y, [SN.quiz, SN.end]);
  endCard(main, work, SN.end, "Try it on your own notes:");
}
function snapAudio(v) {
  return [
    ...pops([SN.hook, SN.making, SN.feed, SN.quiz]),
    `0.35*sin(2*PI*2400*(t-${SN.flash}))*exp(-60*(t-${SN.flash}))*between(t,${SN.flash},${num(SN.flash + 0.15)})`,
    ...Array.from({ length: 10 }, (_, i) => tick(SN.making + 0.1 + i * 0.17, v.tick, 0.12)),
    ...ding(SN.ready, 0.18, v.ding), ...ding(SN.reveal, 0.3, v.ding), ...chime(SN.end),
  ];
}
const snapNoise = () => [hump(SN.flash - 0.02, 0.22, 1.2), hump(SN.swipe1 - 0.05, 0.4, 0.7), hump(SN.swipe2 - 0.05, 0.4, 0.7), hump(SN.end - 0.15, 0.5, 0.6)];

// ---------- format: tip ----------
const TP = { hook: 2.6, end: 10.6 };
function buildTip(main, work, reel) {
  headLines(main, work, reel.hook, { y: 300, want: 84, on: [0, TP.hook] });
  main.img("lookup", 300, 450, 390, 790, [0, TP.hook]);
  const body = [TP.hook, TP.end];
  const t0 = TP.hook;
  if (reel.kind === "steps") {
    const ts = fit(work, "head", 64, [reel.title]);
    main.text({ font: "head", size: ts, color: "lime", text: reel.title, y: 290, on: body });
    main.text({ font: "body", size: 42, color: "muted", text: reel.sub, y: 290 + Math.round(ts * 1.45), on: body });
    const ss = fit(work, "body", 44, reel.steps.flat(), 690);
    reel.steps.forEach((lines, i) => {
      const y = 500 + i * 185;
      const on = [t0 + 0.3 + i * 1.5, TP.end];
      main.box(130, y, 90, 90, "lime", on);
      const nh = measure(work, "head", 50, String(i + 1)).h;
      main.text({ font: "head", size: 50, color: "bg", text: String(i + 1), x: `175-text_w/2`, y: Math.round(y + (90 - nh) / 2) - 2, on });
      lines.forEach((l, j) => main.text({ font: "body", size: ss, color: "ink", text: l, x: 250, y: y + 2 + j * Math.round(ss * 1.2), on }));
    });
    footer(main, work, reel.footer, 1255, [t0 + 6.6, TP.end]);
  } else if (reel.kind === "calendar") {
    headLines(main, work, [[reel.title[0], "ink"], [reel.title[1], "lime"]], { y: 290, want: 60, on: body });
    const months = ["JAN", "FEB", "MAR", "APR"];
    const lit = [[1, 0, 1, 0], [0, 1, 0, 1], [1, 0, 1, 0], [0, 1, 1, 0]];
    months.forEach((m, i) => {
      const y = 520 + i * 118;
      main.text({ font: "body", size: 40, color: "muted", text: m, x: 150, y: y + 18, on: body });
      for (let j = 0; j < 4; j++) {
        const x = 330 + j * 120;
        main.box(x, y, 84, 84, "line", body, 4);
        if (lit[i][j]) main.box(x + 10, y + 10, 64, 64, "lime", [t0 + 0.5 + (i * 4 + j) * 0.18, TP.end]);
      }
    });
    const may = 520 + 4 * 118;
    main.text({ font: "body", size: 40, color: "coral", text: "MAY", x: 150, y: may + 18, on: body });
    main.box(330, may, 84, 84, "coral", [t0 + 3.6, TP.end]);
    main.text({ font: "head", size: 34, color: "bg", text: "10", x: `372-text_w/2`, y: may + 24, on: [t0 + 3.6, TP.end] });
    main.text({ font: "body", size: 40, color: "ink", text: "exams start", x: 450, y: may + 18, on: [t0 + 3.6, TP.end] });
    footer(main, work, reel.footer, 1180, [t0 + 4.6, TP.end]);
  } else if (reel.kind === "ratings") {
    reel.title.forEach((l, i) => main.text({ font: "body", size: 46, color: "muted", text: l, y: 290 + i * 60, on: body }));
    const panel = (y, label, color, items, on) => {
      main.box(120, y, 840, 290, "surf", on);
      main.box(120, y, 840, 10, color, on);
      main.text({ font: "body", size: 36, color, text: label, x: 160, y: y + 40, on });
      const is = fit(work, "head", 52, items, 760);
      items.forEach((it, i) => main.text({ font: "head", size: is, color: "ink", text: it, x: 160, y: y + 110 + i * Math.round(is * 1.4), on }));
    };
    panel(470, "HIGH UTILITY", "lime", reel.high, [t0 + 0.6, TP.end]);
    panel(810, "LOW UTILITY", "coral", reel.low, [t0 + 2.0, TP.end]);
    footer(main, work, reel.footer, 1185, [t0 + 4.4, TP.end]);
  } else if (reel.kind === "bars") {
    const swap = t0 + 4.4;
    reel.title.forEach((l, i) => main.text({ font: "body", size: fit(work, "body", 44, reel.title), color: i ? "muted" : "ink", text: l, y: 290 + i * 58, on: [t0, swap] }));
    headLines(main, work, [[reel.footer[0], "ink"], [reel.footer[1], "lime"]], { y: 300, want: 64, on: [swap, TP.end] });
    const base = 1180, full = 640, bw = 220;
    reel.bars.forEach((b, i) => {
      const x = i === 0 ? 230 : 630;
      const hgt = Math.round(full * b.value / 100);
      const g0 = t0 + 0.6 + i * 0.5;
      for (let s = 1; s <= 15; s++) {
        const hs = Math.round(hgt * s / 15);
        main.box(x, base - hs, bw, hs, b.color, s === 15 ? [g0 + 14 / 30, TP.end] : [g0 + (s - 1) / 30, g0 + s / 30]);
      }
      main.text({ font: "head", size: 64, color: b.color, text: `${b.value}%`, x: `${x + bw / 2}-text_w/2`, y: base - hgt - 90, on: [g0 + 0.6, TP.end] });
      const ls = fit(work, "body", 36, reel.bars.flatMap((bb) => bb.label), 380);
      b.label.forEach((l, j) => main.text({ font: "body", size: ls, color: "ink", text: l, x: `${x + bw / 2}-text_w/2`, y: base + 24 + j * Math.round(ls * 1.25), on: [t0, TP.end] }));
    });
    main.box(150, base, 780, 6, "line", [t0, TP.end]);
  } else if (reel.kind === "spacing") {
    headLines(main, work, [[reel.title[0], "ink"], [reel.title[1], "lime"]], { y: 290, want: 62, on: body });
    const days = ["M", "T", "W", "T", "F", "S", "S"];
    const row = (y, label, color, cells, on0) => {
      main.text({ font: "body", size: 40, color, text: label, x: 150, y, on: body });
      days.forEach((d, j) => {
        const x = 150 + j * 108;
        main.text({ font: "body", size: 28, color: "muted", text: d, x: `${x + 45}-text_w/2`, y: y + 64, on: body });
        main.box(x, y + 110, 90, 90, "line", body, 4);
      });
      cells.forEach(([j, txt], n) => {
        const x = 150 + j * 108;
        const on = [on0 + n * 0.45, TP.end];
        main.box(x, y + 110, 90, 90, color, on);
        main.text({ font: "head", size: 28, color: "bg", text: txt, x: `${x + 45}-text_w/2`, y: y + 141, on });
      });
    };
    row(500, "CRAM", "coral", [[6, "3 h"]], t0 + 0.6);
    row(800, "SPACED", "lime", [[0, "1 h"], [2, "1 h"], [4, "1 h"]], t0 + 1.6);
    footer(main, work, reel.footer, 1110, [t0 + 4.0, TP.end]);
    main.text({ font: "body", size: 36, color: "muted", text: reel.note, y: 1290, on: [t0 + 4.4, TP.end] });
  }
  endCard(main, work, TP.end, "Let Unspool write the quiz:");
}
function footer(main, work, lines, y, on) {
  headLines(main, work, [[lines[0], "ink"], [lines[1], "lime"]], { y, want: 60, on });
}
function tipAudio(reel, v) {
  const t0 = TP.hook;
  const steps = reel.kind === "steps" ? [0, 1, 2, 3].map((i) => t0 + 0.3 + i * 1.5) : [t0 + 0.6, t0 + 2.0];
  return [...pops([TP.hook, ...steps]), ...ding(reel.kind === "steps" ? t0 + 6.6 : t0 + 4.4, 0.2, v.ding), ...chime(TP.end)];
}
const tipNoise = () => [hump(TP.hook - 0.15, 0.45, 0.8), hump(TP.end - 0.15, 0.5, 0.6)];

// ---------- format: quiz ----------
const QZ = { hook: 2.0, per: 3.0, think: 2.3, end: 11.0 };
function buildQuiz(main, work, reel) {
  headLines(main, work, reel.hook, { y: 300, want: 84, on: [0, QZ.hook] });
  main.img("lookup", 300, 450, 390, 790, [0, QZ.hook]);
  const qSize = fit(work, "body", 60, reel.qs.flatMap((q) => q.q));
  const oSize = fit(work, "body", 50, reel.qs.flatMap((q) => q.o), 640);
  const oh = measure(work, "body", oSize, "Ag").h;
  reel.qs.forEach((q, k) => {
    const q0 = QZ.hook + k * QZ.per, q1 = q0 + QZ.per, rv = q0 + QZ.think;
    const on = [q0, q1];
    main.text({ font: "body", size: 38, color: "lime", text: `QUESTION ${k + 1} OF 3`, y: 290, on });
    q.q.forEach((l, i) => main.text({ font: "body", size: qSize, color: "ink", text: l, y: 360 + i * Math.round(qSize * 1.25), on }));
    q.o.forEach((o, i) => {
      const y = 680 + i * 160;
      const right = i === q.a;
      main.box(140, y, 800, 128, "surf", on);
      main.box(140, y, 800, 128, "line", on, 4);
      if (right) main.box(140, y, 800, 128, "lime", [rv, q1]);
      const ty = Math.round(y + (128 - oh) / 2) - 6;
      main.text({ font: "body", size: oSize, color: "ink", text: o, x: 190, y: ty, on: right ? [q0, rv] : on });
      if (right) {
        main.text({ font: "body", size: oSize, color: "bg", text: o, x: 190, y: ty, on: [rv, q1] });
        main.text({ font: "head", size: 56, color: "bg", text: "✔", x: 850, y: y + 32, on: [rv, q1] });
      } else {
        main.box(140, y, 800, 128, "bg@0.6", [rv, q1]);
      }
    });
    for (let s = 0; s < 3; s++) main.box(405 + s * 100, 1200, 70, 70, "lime", [q0, q0 + (s + 1) * (QZ.think / 3)]);
  });
  endCard(main, work, QZ.end, "Get a quiz from your own notes:");
}
function quizAudio(v) {
  const parts = [...pops([QZ.hook]), ...chime(QZ.end)];
  for (let k = 0; k < 3; k++) {
    const q0 = QZ.hook + k * QZ.per;
    for (let s = 0; s < 3; s++) parts.push(tick(q0 + s * (QZ.think / 3), v.tick, 0.22));
    parts.push(...ding(q0 + QZ.think, 0.3, v.ding));
  }
  return parts;
}
const quizNoise = () => [hump(QZ.hook - 0.15, 0.4, 0.7), hump(QZ.hook + QZ.per - 0.15, 0.35, 0.5), hump(QZ.hook + 2 * QZ.per - 0.15, 0.35, 0.5), hump(QZ.end - 0.15, 0.5, 0.6)];

// ---------- sound (synthesized: sines and seeded pink noise, no samples, no AI) ----------
function tick(t0, f, a) {
  return `${a}*sin(2*PI*${f}*(t-${num(t0)}))*exp(-70*(t-${num(t0)}))*between(t,${num(t0)},${num(t0 + 0.12)})`;
}
function pops(ts) {
  return ts.map((t0) => `0.22*sin(2*PI*660*(t-${num(t0)}))*exp(-25*(t-${num(t0)}))*between(t,${num(t0)},${num(t0 + 0.3)})`);
}
function ding(t0, a, [f1, f2]) {
  return [
    `${a}*(sin(2*PI*${f1}*(t-${num(t0)}))+0.5*sin(2*PI*${num(2 * f1)}*(t-${num(t0)})))*exp(-3.5*(t-${num(t0)}))*between(t,${num(t0 + 0.02)},${num(t0 + 1.5)})`,
    `${a}*(sin(2*PI*${f2}*(t-${num(t0 + 0.16)}))+0.5*sin(2*PI*${num(2 * f2)}*(t-${num(t0 + 0.16)})))*exp(-3*(t-${num(t0 + 0.16)}))*between(t,${num(t0 + 0.16)},${num(t0 + 1.8)})`,
  ];
}
function chime(t0) {
  return [
    `0.18*sin(2*PI*659.25*(t-${num(t0)}))*exp(-1.6*(t-${num(t0)}))*between(t,${num(t0)},${DUR})`,
    `0.15*sin(2*PI*987.77*(t-${num(t0 + 0.15)}))*exp(-1.6*(t-${num(t0 + 0.15)}))*between(t,${num(t0 + 0.15)},${DUR})`,
    `0.12*sin(2*PI*1318.5*(t-${num(t0 + 0.3)}))*exp(-1.6*(t-${num(t0 + 0.3)}))*between(t,${num(t0 + 0.3)},${DUR})`,
  ];
}
const hump = (a, len, g) => `${g}*between(t,${num(a)},${num(a + len)})*sin(PI*(t-${num(a)})/${num(len)})`;
// A soft pulse under everything (its own tempo and pitches per reel), so no stretch of the reel is silent.
function bed(v) {
  const p = 60 / v.bpm;
  return [`0.16*sin(2*PI*${v.kick}*t)*exp(-14*mod(t,${num(p)}))`, `0.05*sin(2*PI*${v.hat}*t)*exp(-90*mod(t-${num(p / 2)},${num(p)}))`];
}
function audioLines(reel) {
  const v = variant(reel), T = v.T;
  const parts = reel.format === "bar" ? barAudio(v) : [...bed(v), ...(reel.format === "snap" ? snapAudio(v) : reel.format === "tip" ? tipAudio(reel, v) : quizAudio(v))];
  const noise = reel.format === "bar" ? [hump(0, 0.45, 0.9), hump(T.move2 - 0.15, 0.4, 0.6), hump(T.payoff - 0.15, 0.55, 0.9)]
    : reel.format === "snap" ? snapNoise() : reel.format === "tip" ? tipNoise() : quizNoise();
  return [
    `aevalsrc=exprs='${parts.join("+")}':s=44100:d=${DUR}:c=mono,lowpass=f=9000[tones]`,
    `anoisesrc=d=${DUR}:c=pink:r=44100:a=0.5:seed=20270102:n=256,highpass=f=500,lowpass=f=4000,volume='${noise.join("+")}':eval=frame[nz]`,
    `[tones][nz]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.9:level=0,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[a]`,
  ];
}

// ---------- graph ----------
function buildGraph(work, reel, { mask = false } = {}) {
  const main = new Canvas("m", W, H, "bg");
  let info = {};
  if (reel.format === "bar") info = buildBar(main, work, reel);
  else if (reel.format === "snap") buildSnap(main, work, reel);
  else if (reel.format === "tip") buildTip(main, work, reel);
  else if (reel.format === "quiz") buildQuiz(main, work, reel);
  else throw new Error(`unknown format ${reel.format}`);
  wordmark(main);
  let n = 0;
  const ctx = { lines: [], label: (p) => `${p}${n++}` };
  const out = compile(main, ctx, work, mask);
  if (mask) ctx.lines.push(`[${out}]format=gray,bbox=min_val=16[v]`);
  else {
    ctx.lines.push(`[${out}]format=yuv420p[v]`);
    ctx.lines.push(...audioLines(reel));
  }
  return { graph: ctx.lines.join(";\n"), info };
}

// ---------- render ----------
function render(reel, file, crf) {
  const work = makeWork();
  try {
    const { graph, info } = buildGraph(work, reel);
    writeFileSync(path.join(work.dir, "graph.txt"), graph);
    const tmp = path.join(work.dir, "out.mp4");
    ff(["-y", "-filter_complex_script", "graph.txt", "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "medium", "-crf", String(crf), "-pix_fmt", "yuv420p", "-profile:v", "high", "-level:v", "4.1",
      "-r", String(FPS), "-g", "60", "-maxrate", "2M", "-bufsize", "4M", "-threads", "4", "-x264-params", "threads=4",
      "-c:a", "aac", "-b:a", "96k", "-ar", "44100", "-ac", "2",
      "-t", String(DUR), "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
      "-movflags", "+faststart", tmp], work.dir);
    copyFileSync(tmp, file);
    return info;
  } finally {
    rmSync(work.dir, { recursive: true, force: true });
  }
}

// ---------- QA ----------
function probe(file) {
  const r = run(FFPROBE, ["-v", "error", "-show_entries",
    "stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,sample_rate,channels:format=duration,size",
    "-of", "json", file]);
  if (r.status !== 0) throw new Error(`ffprobe failed: ${r.stderr}`);
  return JSON.parse(r.stdout);
}
function textSafeArea(reel) {
  const work = makeWork();
  try {
    const { graph } = buildGraph(work, reel, { mask: true });
    writeFileSync(path.join(work.dir, "mask.txt"), graph);
    const r = ff(["-filter_complex_script", "mask.txt", "-map", "[v]", "-f", "null", "-"], work.dir);
    const frameLines = r.stderr.split("\n").filter((l) => /Parsed_bbox.*\bn:\d+/.test(l));
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity, empty = 0;
    for (const l of frameLines) {
      const m = l.match(/x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)/);
      if (!m) { empty++; continue; }
      x1 = Math.min(x1, +m[1]); x2 = Math.max(x2, +m[2]); y1 = Math.min(y1, +m[3]); y2 = Math.max(y2, +m[4]);
    }
    const inside = x1 >= SAFE_TEXT.x1 && x2 <= SAFE_TEXT.x2 && y1 >= SAFE_TEXT.y1 && y2 <= SAFE_TEXT.y2;
    return { frames: frameLines.length, frames_without_text: empty, union: { x1, x2, y1, y2 }, inside_safe_area: inside };
  } finally {
    rmSync(work.dir, { recursive: true, force: true });
  }
}
function lumaStats(file, pre = "") {
  const r = ff(["-i", file, "-vf", `${pre}signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-`, "-an", "-f", "null", "-"]);
  const vals = [...r.stdout.matchAll(/lavfi\.signalstats\.YMAX=(\d+)/g)].map((m) => Number(m[1]));
  return vals;
}
function loudness(file) {
  const r = ff(["-i", file, "-vn", "-af", "volumedetect", "-f", "null", "-"]);
  return { mean_db: Number((r.stderr.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]), max_db: Number((r.stderr.match(/max_volume: (-?[\d.]+) dB/) || [])[1]) };
}
const SHOTS = { bar: [0.6, 8.9, 12.6], snap: [0.6, 10.4, 12.6], tip: [0.6, 8.0, 12.6], quiz: [0.6, 4.6, 12.6] };
function frames(file, reel) {
  if (!FRAMES) return null;
  mkdirSync(FRAMES, { recursive: true });
  const out = [];
  for (const t of SHOTS[reel.format]) {
    const png = path.join(FRAMES, `${reel.slug}-${num(t)}s.png`);
    ff(["-y", "-ss", num(t), "-i", file, "-frames:v", "1", png]);
    out.push(png);
  }
  const sheet = path.join(FRAMES, `${reel.slug}-sheet.png`);
  ff(["-y", ...out.flatMap((p) => ["-i", p]), "-filter_complex",
    `${out.map((_, i) => `[${i}]scale=540:960[s${i}]`).join(";")};${out.map((_, i) => `[s${i}]`).join("")}hstack=inputs=${out.length}`, sheet]);
  return [...out, sheet].map((p) => path.basename(p));
}
function qa(file, reel) {
  const p = probe(file);
  const v = p.streams.find((s) => s.codec_type === "video");
  const a = p.streams.find((s) => s.codec_type === "audio");
  const duration = Number(p.format.duration);
  const bytes = Number(p.format.size);
  const all = lumaStats(file);
  const outside = lumaStats(file, `drawbox=x=${SAFE_ALL.x1}:y=${SAFE_ALL.y1}:w=${SAFE_ALL.x2 - SAFE_ALL.x1}:h=${SAFE_ALL.y2 - SAFE_ALL.y1}:color=${C.bg}:t=fill,`);
  const res = {
    probe: { width: v?.width, height: v?.height, fps: v?.r_frame_rate, video_codec: v?.codec_name, profile: v?.profile, pix_fmt: v?.pix_fmt,
      audio_codec: a?.codec_name ?? null, sample_rate: a?.sample_rate ?? null, channels: a?.channels ?? null, duration_s: duration, bytes },
    audio: a ? loudness(file) : null,
    text: textSafeArea(reel),
    blank: { frames: all.length, min_ymax: Math.min(...all), blank_frames: all.filter((x) => x < 100).length },
    outside_safe_area: { frames: outside.length, max_ymax: Math.max(...outside), frames_with_pixels_outside: outside.filter((x) => x > 50).length },
  };
  res.frames = frames(file, reel);
  const problems = [];
  if (v?.width !== W || v?.height !== H) problems.push(`not ${W}x${H}`);
  if (v?.r_frame_rate !== "30/1") problems.push(`fps ${v?.r_frame_rate}`);
  if (v?.codec_name !== "h264" || v?.pix_fmt !== "yuv420p") problems.push("not h264 yuv420p");
  if (a?.codec_name !== "aac") problems.push("no AAC audio");
  if (!(duration >= 12 && duration <= 15)) problems.push(`duration ${duration}`);
  if (bytes >= MAX_BYTES) problems.push(`size ${bytes} >= ${MAX_BYTES}`);
  if (res.audio && !(res.audio.max_db > -20 && res.audio.max_db < -0.5 && res.audio.mean_db > -45)) problems.push(`audio level ${JSON.stringify(res.audio)}`);
  if (!res.text.inside_safe_area) problems.push(`text outside safe area ${JSON.stringify(res.text.union)}`);
  if (res.text.frames_without_text > 0) problems.push(`${res.text.frames_without_text} frames without text`);
  if (res.blank.blank_frames > 0) problems.push(`${res.blank.blank_frames} blank frames`);
  if (res.outside_safe_area.frames_with_pixels_outside > 0) problems.push(`${res.outside_safe_area.frames_with_pixels_outside} frames draw outside the safe area`);
  const want = DUR * FPS;
  if (res.text.frames !== want) problems.push(`text check measured ${res.text.frames} of ${want} frames`);
  if (res.blank.frames !== want) problems.push(`blank check measured ${res.blank.frames} of ${want} frames`);
  if (res.outside_safe_area.frames !== want) problems.push(`outside check measured ${res.outside_safe_area.frames} of ${want} frames`);
  res.problems = problems;
  res.pass = problems.length === 0;
  return res;
}

// ---------- post info (nothing is queued) ----------
function onScreen(reel) {
  const end = ["Snap a page.", "Get study reels", "in a feed, with a quiz.", "First reel in about 13 seconds.", "unspool.cc"];
  if (reel.format === "bar") {
    const left = `0:${String(spare(variant(reel).T)).padStart(2, "0")}`;
    return [["Stop the bar", "on green", ...reel.clause].join(" "), `${reel.label} 0:10 ... ${left}`, "SO CLOSE", "NAILED IT", `${left} TO SPARE`, "STOP", "Next time, skip the panic:", ...end];
  }
  if (reel.format === "snap") return [reel.hook.map((h) => h[0]).join(" "), "Snap a page of your notes", "First reel in about 13 seconds", "Swipe your reels in a feed", "Then a quick quiz to check you got it",
    `Photo of a page titled "${reel.page}"`, ...reel.cards.map((c, i) => `REEL ${i + 1}: ${c.slice(0, -1).join(" ")} (${c[c.length - 1]})`), `QUICK CHECK: ${reel.quiz.q.join(" ")} [${reel.quiz.o.join(" / ")}] answer: ${reel.quiz.o[reel.quiz.a]}`, "Try it on your own notes:", ...end];
  if (reel.format === "quiz") return [reel.hook.map((h) => h[0]).join(" "), ...reel.qs.map((q, k) => `QUESTION ${k + 1} OF 3: ${q.q.join(" ")} [${q.o.join(" / ")}] answer: ${q.o[q.a]}`), "Get a quiz from your own notes:", ...end];
  const body = reel.kind === "steps" ? [reel.title, reel.sub, ...reel.steps.map((s, i) => `${i + 1}. ${s.join(" ")}`), reel.footer.join(" ")]
    : reel.kind === "calendar" ? [reel.title.join(" "), "JAN FEB MAR APR: week squares lit on different weeks", "MAY: 10, exams start", reel.footer.join(" ")]
      : reel.kind === "ratings" ? [reel.title.join(" "), `HIGH UTILITY: ${reel.high.join(", ")}`, `LOW UTILITY: ${reel.low.join(", ")}`, reel.footer.join(" ")]
        : reel.kind === "bars" ? [reel.title.join(" "), ...reel.bars.map((b) => `${b.label.join(" ")}: ${b.value}%`), reel.footer.join(" ")]
          : [reel.title.join(" "), "CRAM: one 3 h block on Sunday", "SPACED: 1 h on Monday, Wednesday and Friday", reel.footer.join(" "), reel.note];
  return [reel.hook.map((h) => h[0]).join(" "), ...body, "Let Unspool write the quiz:", ...end];
}
function postInfo(reel, file, duration) {
  return {
    id: `exam-${reel.slug}`,
    status: "not_queued",
    activation: "Not queued anywhere. Only the owner, or the posting session acting on the owner's own words, can queue it. See POSTS.md.",
    file: path.relative(ROOT, file),
    family: `exam-${reel.format}`,
    theme: reel.theme,
    format: reel.format,
    duration_s: duration,
    size: `${W}x${H}`,
    on_screen_text: onScreen(reel),
    made_with: "scripts/social/exam-season.mjs (ffmpeg only: flat brand shapes, brand fonts, the brand's Maya cut-outs, synthesized audio; no voice, no AI images or audio)",
  };
}
const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

// ---------- main ----------
const only = typeof args.only === "string" ? new Set(args.only.split(",")) : null;
mkdirSync(OUT, { recursive: true });
const report = { generator: "scripts/social/exam-season.mjs", ffmpeg: run(FFMPEG, ["-version"]).stdout.split("\n")[0],
  spec: { size: `${W}x${H}`, fps: FPS, duration_s: DUR, max_bytes: MAX_BYTES, text_safe_area: SAFE_TEXT, drawing_safe_area: SAFE_ALL }, reels: [], dropped: [] };
for (const reel of REELS) {
  if (only && !only.has(reel.slug)) continue;
  const file = path.join(OUT, `${reel.slug}.mp4`);
  let result = null;
  for (const [attempt, crf] of [[1, 27], [2, 31]]) {
    const t0 = Date.now();
    let info;
    try {
      info = render(reel, file, crf);
    } catch (e) {
      result = { pass: false, problems: [`render failed: ${String(e.message).slice(0, 600)}`] };
      console.error(`[${reel.slug}] attempt ${attempt}: render failed\n${String(e.message).slice(0, 1500)}`);
      continue;
    }
    result = RUN_QA ? qa(file, reel) : { pass: true, problems: [], qa: "skipped" };
    Object.assign(result, { attempt, crf, render_s: Math.round((Date.now() - t0) / 100) / 10 }, info);
    console.log(`[${reel.slug}] attempt ${attempt} (crf ${crf}): ${result.pass ? "PASS" : "FAIL " + result.problems.join("; ")} ${statSync(file).size} bytes`);
    if (result.pass) break;
  }
  if (!result.pass) {
    rmSync(file, { force: true });
    report.dropped.push({ slug: reel.slug, problems: result.problems });
    continue;
  }
  report.reels.push({ slug: reel.slug, file: path.relative(ROOT, file), bytes: statSync(file).size, sha256: sha256(file), ...result });
  writeFileSync(file.replace(/\.mp4$/, ".json"), JSON.stringify(postInfo(reel, file, Number(result.probe?.duration_s ?? DUR)), null, 1) + "\n");
}
if (RUN_QA) {
  // --only re-renders merge into the existing qa.json, so it always describes every reel in the folder.
  const qaFile = path.join(OUT, "qa.json");
  if (only && existsSync(qaFile)) {
    const prev = JSON.parse(readFileSync(qaFile, "utf8"));
    const keep = (list) => (list || []).filter((r) => !only.has(r.slug));
    const order = (r) => REELS.findIndex((x) => x.slug === r.slug);
    report.reels = [...keep(prev.reels), ...report.reels].sort((a, b) => order(a) - order(b));
    report.dropped = [...keep(prev.dropped), ...report.dropped];
  }
  writeFileSync(qaFile, JSON.stringify(report, null, 1) + "\n");
}
console.log(`${report.reels.length} made, ${report.dropped.length} dropped`);
