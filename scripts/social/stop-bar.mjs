#!/usr/bin/env node
// Stop-the-bar study-panic reels for Unspool, made with ffmpeg only (no paid APIs, no AI voice).
//
//   node scripts/social/stop-bar.mjs [--only slug,slug] [--out DIR] [--frames DIR] [--no-qa]
//
// Each reel: a big hook at the top ("Stop the bar on green before ..."), a timing bar with a red zone and a
// small green zone, a marker sliding back and forth, a near miss, then a STOP that lands on green, then the payoff
// "Turn your notes into reels: unspool.cc". Flat brand colours (src/lib/email-layout.ts C), brand fonts
// (brand/fonts), and a synthesized tick / whoosh / buzz / ding bed from lavfi sources, so every file has AAC audio.
//
// Output: social/stop-bar/stop-bar-<slug>.mp4 (1080x1920, 30 fps, H.264 yuv420p + AAC, 15 s).
// QA (on by default) runs on every file and writes social/stop-bar/qa.json:
//   - ffprobe: size, fps, codecs, pixel format, duration, audio stream present
//   - audio level (volumedetect): the track is not silent
//   - text safe area: the same graph is rendered with only the text, white on black, and the bbox filter
//     measures every frame; all text must sit inside x 60..1020, y 220..1500, and every frame must have text
//   - no blank frames: the brightest pixel of every frame of the real file is far above the background
//   - --frames DIR also writes PNGs at 1 s, the middle and the end (plus a contact sheet) for a visual check
// A file that fails QA is rendered once more; if it fails again it is deleted and reported as dropped.
//
// Deterministic: fixed noise seed, fixed x264 thread count and bit-exact flags, so the same inputs give the
// same bytes. FFMPEG / FFPROBE env vars override the binaries (default /usr/bin/ffmpeg, else ffmpeg-static).

import { existsSync, mkdirSync, copyFileSync, writeFileSync, rmSync, statSync, mkdtempSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);

function pickFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  if (existsSync("/usr/bin/ffmpeg")) return "/usr/bin/ffmpeg";
  try { return require("ffmpeg-static"); } catch { return "ffmpeg"; }
}
const FFMPEG = pickFfmpeg();
const FFPROBE = process.env.FFPROBE || (existsSync("/usr/bin/ffprobe") ? "/usr/bin/ffprobe" : "ffprobe");

// ---------- args ----------
const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) continue;
  const k = a.slice(2);
  args[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
}
const OUT = path.resolve(ROOT, typeof args.out === "string" ? args.out : "social/stop-bar");
const FRAMES = typeof args.frames === "string" ? path.resolve(args.frames) : null;
const RUN_QA = !args["no-qa"];

// ---------- look ----------
const C = { bg: "0x0f1d18", surf: "0x152820", line: "0x24402f", ink: "0xe9f0e4", muted: "0x8ea595", lime: "0xd3f05a", coral: "0xff8b6c" };
const FONTS = {
  head: path.join(ROOT, "brand/fonts/Unbounded-700.ttf"), // headlines
  body: path.join(ROOT, "brand/fonts/InstrumentSans-600.ttf"), // labels, URL
  mark: path.join(ROOT, "brand/fonts/Syne-800.ttf"), // lowercase wordmark only
};
const W = 1080, H = 1920, FPS = 30, DUR = 15;
const SAFE = { x1: 60, x2: 1020, y1: 220, y2: 1500 }; // every text pixel must sit inside this box
const MAX_TEXT_W = 900; // layout target, leaves a margin inside the 960 px safe width

// timeline (seconds; all on frame boundaries at 30 fps)
const T = { barIn: 0.3, move1: 0.8, stop1: 4.6, move2: 6.0, stop2: 9.4, payoff: 11.0 };
const COUNT_FROM = 10; // countdown starts at 0:10 when the marker starts moving

// bar geometry
const BAR = { x: 120, y: 880, w: 840, h: 110 };
const MARK = { w: 16, h: 180, pad: 5 };
const BTN = { x: 330, y: 1190, w: 420, h: 150, drop: 10 };

// ---------- the 8 reels ----------
// hook: "Stop the bar / on green" (lime) + `clause` lines (ink). label: the countdown label. green: [left x, width]
// of the green zone. miss: where the near miss lands ("short" = just before green, "past" = just after it).
const REELS = [
  { slug: "exam-starts", clause: ["before the", "exam starts"], label: "EXAM STARTS IN", green: [627, 98], miss: "short", v1: 640, v2: 900,
    title: "Stop the Bar Before the Exam Starts ⏱️", short: "stop the bar on green before the exam starts ⏱️ how many tries did it take you?",
    ig: "stop the bar on green before the exam starts ⏱️ one try each. comment your score." },
  { slug: "essay-collected", clause: ["before the teacher", "collects the essay"], label: "ESSAYS COLLECTED IN", green: [527, 96], miss: "past", v1: 680, v2: 940,
    title: "Stop the Bar Before the Teacher Collects the Essay 😭", short: "stop the bar before the teacher collects the essay 😭 be honest, did you finish it?",
    ig: "stop the bar before the teacher collects the essay 😭 the last-minute conclusion speedrun." },
  { slug: "group-project", clause: ["before the group", "project is due"], label: "PROJECT DUE IN", green: [707, 92], miss: "short", v1: 700, v2: 960,
    title: "Stop the Bar Before the Group Project Is Due 😤", short: "stop the bar before the group project is due 😤 who's doing the slides?",
    ig: "stop the bar before the group project is due 😤 when you're the only one who opened the doc." },
  { slug: "quiz-bell", clause: ["before the quiz", "bell rings"], label: "BELL RINGS IN", green: [447, 96], miss: "past", v1: 660, v2: 920,
    title: "Stop the Bar Before the Quiz Bell Rings 🔔", short: "stop the bar before the quiz bell rings 🔔 first try or nah?",
    ig: "stop the bar before the quiz bell rings 🔔 pop quiz energy, but make it a game." },
  { slug: "200-page-reading", clause: ["before you open the", "200-page reading"], label: "READING STARTS IN", green: [587, 90], miss: "short", v1: 720, v2: 980,
    title: "Stop the Bar Before You Open the 200-Page Reading 📚", short: "stop the bar before you open the 200-page reading 📚 how many pages are you behind?",
    ig: "stop the bar before you open the 200-page reading 📚 skip the 200-page read, keep the point." },
  { slug: "mom-checks-grades", clause: ["before mom checks", "your grades"], label: "GRADE CHECK IN", green: [667, 94], miss: "past", v1: 690, v2: 950,
    title: "Stop the Bar Before Mom Checks Your Grades 😳", short: "stop the bar before mom checks your grades 😳 one try. go.",
    ig: "stop the bar before mom checks your grades 😳 the portal refresh at 9 pm." },
  { slug: "finals-week", clause: ["before finals", "week hits"], label: "FINALS START IN", green: [487, 92], miss: "short", v1: 710, v2: 970,
    title: "Stop the Bar Before Finals Week Hits 💀", short: "stop the bar before finals week hits 💀 what's your first final?",
    ig: "stop the bar before finals week hits 💀 everyone's study plan, day zero." },
  { slug: "all-nighter", clause: ["before the", "all-nighter starts"], label: "ALL-NIGHTER IN", green: [567, 96], miss: "past", v1: 670, v2: 930,
    title: "Stop the Bar Before the All-Nighter Starts ☕", short: "stop the bar before the all-nighter starts ☕ how late are you up tonight?",
    ig: "stop the bar before the all-nighter starts ☕ or study in reels and sleep." },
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

// The work dir holds the fonts and one text file per string, so the filtergraph only ever names plain relative
// files (no quoting of user text, apostrophes or colons).
function makeWork() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "stop-bar-"));
  copyFileSync(FONTS.head, path.join(dir, "head.ttf"));
  copyFileSync(FONTS.body, path.join(dir, "body.ttf"));
  copyFileSync(FONTS.mark, path.join(dir, "mark.ttf"));
  return { dir, n: 0, texts: new Map() };
}
function textFile(work, text) {
  if (work.texts.has(text)) return work.texts.get(text);
  const name = `t${work.n++}.txt`;
  writeFileSync(path.join(work.dir, name), text);
  work.texts.set(text, name);
  return name;
}

// Ink width of a string: draw it once, white on black, and read the bbox filter's measurement.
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
// Largest size <= want at which every line fits in MAX_TEXT_W.
function fitSize(work, font, want, lines) {
  let size = want;
  for (let i = 0; i < 8; i++) {
    const widest = Math.max(...lines.map((l) => measure(work, font, size, l).w));
    if (widest <= MAX_TEXT_W) return size;
    size = Math.floor(size * (MAX_TEXT_W / widest) * 0.98);
  }
  throw new Error(`text does not fit: ${lines.join(" / ")}`);
}

// ---------- marker motion ----------
// The marker's left edge bounces between BAR.x and BAR.x + BAR.w - MARK.w. With s the distance travelled,
// pos(s) = L + D - |mod(s, 2D) - D| (rising while mod(s,2D) < D). Speeds are solved so the marker is exactly at
// the near-miss spot at stop1 and exactly centred on green at stop2.
function motion(reel) {
  const L = BAR.x, D = BAR.w - MARK.w;
  const [gx, gw] = reel.green;
  const missX = reel.miss === "short" ? gx - MARK.w - 16 : gx + gw + 16; // a 16 px gap to the green zone
  const hitX = Math.round(gx + gw / 2 - MARK.w / 2);
  const sMiss = missX - L; // rising phase (moving right) at the near miss
  const v1 = reel.v1;
  const s0 = sMiss - v1 * (T.stop1 - T.move1);
  // attempt 2: pick the lap count that gives the speed closest to the wanted one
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
    `if(lt(t,${T.stop1}),${pos(`${num(s0)}+${num(v1)}*(t-${T.move1})`)},` +
    `if(lt(t,${T.move2}),${missX},` +
    `if(lt(t,${T.stop2}),${pos(`${num(sMiss)}+${num(best.v)}*(t-${T.move2})`)},${hitX}))))`;
  return { expr, missX, hitX, v2: best.v };
}

// ---------- the graph ----------
function buildGraph(work, reel, { maskOnly = false } = {}) {
  const texts = []; // { font, size, color, text, y, x?, enable, alpha }
  // hook
  const hookA = ["Stop the bar", "on green"];
  const hookLines = [...hookA, ...reel.clause];
  const hookSize = fitSize(work, "head", 84, hookLines);
  const pitch = Math.round(hookSize * 1.22);
  const dim = `if(gte(t,${T.payoff}),max(0.35,1-(t-${T.payoff})*2),1)`;
  hookLines.forEach((line, i) => {
    const t0 = 0.05 + i * 0.12;
    texts.push({ font: "head", size: hookSize, color: i < hookA.length ? C.lime : C.ink, text: line, y: 262 + i * pitch,
      alpha: `min(1,max(0,(t-${num(t0)})/0.25))*${dim}`, enable: `between(t,0,${DUR})` });
  });
  // countdown (one string per second), then "0:02 TO SPARE"
  const labelSize = fitSize(work, "body", 46, [`${reel.label} 0:10`]);
  const left = COUNT_FROM - Math.floor(T.stop2 - T.move1);
  for (let n = COUNT_FROM; n >= left; n--) {
    const from = n === COUNT_FROM ? T.barIn : T.move1 + (COUNT_FROM - n);
    const to = n === left ? T.stop2 : T.move1 + (COUNT_FROM - n) + 1;
    texts.push({ font: "body", size: labelSize, color: n <= 3 ? C.coral : C.muted, text: `${reel.label} 0:${String(n).padStart(2, "0")}`,
      y: 780, enable: `between(t,${num(from)},${num(to - 0.001)})` });
  }
  const spare = `0:${String(left).padStart(2, "0")} TO SPARE`;
  texts.push({ font: "body", size: labelSize, color: C.lime, text: spare, y: 780, enable: `between(t,${T.stop2},${num(T.payoff - 0.001)})` });
  // results
  texts.push({ font: "head", size: 62, color: C.coral, text: "SO CLOSE", y: 1060, enable: `between(t,${T.stop1},${num(T.move2 - 0.001)})` });
  texts.push({ font: "head", size: 62, color: C.lime, text: "NAILED IT", y: 1060, enable: `between(t,${T.stop2},${num(T.payoff - 0.001)})` });
  // STOP button label (normal / pressed)
  const pressed = `between(t,${T.stop1},${num(T.stop1 + 0.3)})+between(t,${T.stop2},${num(T.stop2 + 0.3)})`;
  const btnOn = `between(t,${T.barIn},${num(T.payoff - 0.001)})`;
  const stopSize = 76;
  const stopH = measure(work, "head", stopSize, "STOP").h;
  const stopY = Math.round(BTN.y + (BTN.h - stopH) / 2) - 4;
  texts.push({ font: "head", size: stopSize, color: C.bg, text: "STOP", y: stopY, enable: `${btnOn}*not(${pressed})` });
  texts.push({ font: "head", size: stopSize, color: C.bg, text: "STOP", y: stopY + BTN.drop, enable: `${btnOn}*(${pressed})` });
  // payoff
  const fade = (t0) => `min(1,max(0,(t-${num(t0)})/0.3))`;
  const payoffOn = `between(t,${T.payoff},${DUR})`;
  const payoffSize = fitSize(work, "head", 86, ["Turn your notes", "into reels:"]);
  texts.push({ font: "body", size: 48, color: C.muted, text: "Next time, skip the panic.", y: 800, alpha: fade(T.payoff), enable: payoffOn });
  texts.push({ font: "head", size: payoffSize, color: C.ink, text: "Turn your notes", y: 880, alpha: fade(T.payoff + 0.15), enable: payoffOn });
  texts.push({ font: "head", size: payoffSize, color: C.lime, text: "into reels:", y: 880 + Math.round(payoffSize * 1.22), alpha: fade(T.payoff + 0.3), enable: payoffOn });
  const urlSize = fitSize(work, "body", 104, ["unspool.cc"]);
  const urlBox = { x: 230, y: 1140, w: 620, h: 160 };
  const urlH = measure(work, "body", urlSize, "unspool.cc").h;
  texts.push({ font: "body", size: urlSize, color: C.ink, text: "unspool.cc", y: Math.round(urlBox.y + (urlBox.h - urlH) / 2) - 8,
    alpha: fade(T.payoff + 0.45), enable: `between(t,${num(T.payoff + 0.45)},${DUR})` });
  // wordmark
  texts.push({ font: "mark", size: 44, color: C.muted, text: "unspool", y: 1420, enable: `between(t,0,${DUR})` });

  const drawtext = (t) =>
    `drawtext=fontfile=${t.font}.ttf:textfile=${textFile(work, t.text)}:expansion=none:fontsize=${t.size}` +
    `:fontcolor=${maskOnly ? "white" : t.color}:x=(w-text_w)/2:y=${t.y}` +
    (t.alpha ? `:alpha='${t.alpha}'` : "") + `:enable='${t.enable}'`;

  const lines = [];
  if (maskOnly) {
    lines.push(`color=c=black:s=${W}x${H}:r=${FPS}:d=${DUR}[bg]`);
    lines.push(`[bg]${texts.map(drawtext).join(",")},format=gray,bbox=min_val=16[v]`);
    return { graph: lines.join(";\n"), texts };
  }
  const mo = motion(reel);
  const barOn = `between(t,${T.barIn},${num(T.payoff - 0.001)})`;
  const box = (x, y, w, h, color, enable, thick = "fill") => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${color}:t=${thick}:enable='${enable}'`;
  const boxes = [
    box(BAR.x - 8, BAR.y - 8, BAR.w + 16, BAR.h + 16, C.line, barOn), // frame
    box(BAR.x, BAR.y, BAR.w, BAR.h, C.coral, barOn), // red zone
    box(reel.green[0], BAR.y, reel.green[1], BAR.h, C.lime, barOn), // green zone
  ];
  for (let i = 0; i <= 10; i++) boxes.push(box(BAR.x + Math.round((BAR.w - 4) * i / 10), BAR.y + BAR.h + 22, 4, i % 5 === 0 ? 26 : 16, C.line, barOn));
  // flash around the bar at each stop: coral for the miss, lime (blinking) for the hit
  boxes.push(box(BAR.x - 26, BAR.y - 26, BAR.w + 52, BAR.h + 52, C.coral, `between(t,${T.stop1},${num(T.stop1 + 0.4)})`, 8));
  boxes.push(box(BAR.x - 26, BAR.y - 26, BAR.w + 52, BAR.h + 52, C.lime,
    `between(t,${T.stop2},${num(T.stop2 + 0.2)})+between(t,${num(T.stop2 + 0.4)},${num(T.stop2 + 0.6)})+between(t,${num(T.stop2 + 0.8)},${num(T.payoff - 0.001)})`, 8));
  // STOP button: drop shadow, normal face, pressed face (moved down onto the shadow, lit lime)
  boxes.push(box(BTN.x, BTN.y + BTN.drop, BTN.w, BTN.h, C.line, barOn));
  boxes.push(box(BTN.x, BTN.y, BTN.w, BTN.h, C.coral, `${barOn}*not(${pressed})`));
  boxes.push(box(BTN.x, BTN.y + BTN.drop, BTN.w, BTN.h, C.lime, `${barOn}*(${pressed})`));
  // payoff URL box
  boxes.push(box(230, 1140, 620, 160, C.surf, `between(t,${num(T.payoff + 0.45)},${DUR})`));
  boxes.push(box(230, 1140, 620, 160, C.lime, `between(t,${num(T.payoff + 0.45)},${DUR})`, 4));

  const markY = BAR.y + BAR.h / 2 - MARK.h / 2;
  lines.push(`color=c=${C.bg}:s=${W}x${H}:r=${FPS}:d=${DUR}[bg]`);
  lines.push(`color=c=${C.bg}:s=${MARK.w + 2 * MARK.pad}x${MARK.h + 2 * MARK.pad}:r=${FPS}:d=${DUR}[mo]`);
  lines.push(`color=c=${C.ink}:s=${MARK.w}x${MARK.h}:r=${FPS}:d=${DUR}[mk]`);
  lines.push(`[bg]${boxes.join(",")}[b1]`);
  lines.push(`[b1][mo]overlay=x='${mo.expr}-${MARK.pad}':y=${markY - MARK.pad}:enable='${barOn}'[b2]`);
  lines.push(`[b2][mk]overlay=x='${mo.expr}':y=${markY}:enable='${barOn}'[b3]`);
  lines.push(`[b3]${texts.map(drawtext).join(",")},format=yuv420p[v]`);
  lines.push(`aevalsrc=exprs='${audioExpr()}':s=44100:d=${DUR}:c=mono,lowpass=f=9000[tones]`);
  lines.push(`anoisesrc=d=${DUR}:c=pink:r=44100:a=0.5:seed=20261217:n=256,highpass=f=500,lowpass=f=4000,volume='${whooshEnv()}':eval=frame[nz]`);
  lines.push(`[tones][nz]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.9:level=0,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[a]`);
  return { graph: lines.join(";\n"), texts, motion: mo };
}

// ---------- sound ----------
function audioExpr() {
  const w = (a, b) => `between(t,${num(a)},${num(b)})`;
  const parts = [
    // ticks while the marker moves (faster on the second try)
    `0.28*sin(2*PI*1700*t)*exp(-80*mod(t-${T.move1},0.25))*${w(T.move1, T.stop1)}`,
    `0.28*sin(2*PI*1900*t)*exp(-80*mod(t-${T.move2},0.18))*${w(T.move2, T.stop2)}`,
    // low pulse under the ticks
    `0.30*sin(2*PI*55*t)*exp(-10*mod(t-${T.move1},0.5))*(${w(T.move1, T.stop1)}+${w(T.move2, T.stop2)})`,
    // STOP thumps
    `0.65*sin(2*PI*80*(t-${T.stop1}))*exp(-18*(t-${T.stop1}))*${w(T.stop1, T.stop1 + 0.4)}`,
    `0.65*sin(2*PI*80*(t-${T.stop2}))*exp(-18*(t-${T.stop2}))*${w(T.stop2, T.stop2 + 0.4)}`,
    // near-miss buzz
    `0.14*(sgn(sin(2*PI*130*(t-${T.stop1})))+sgn(sin(2*PI*137*(t-${T.stop1}))))*exp(-3*(t-${T.stop1}))*${w(T.stop1 + 0.02, T.stop1 + 0.6)}`,
    // success ding-ding
    `0.30*(sin(2*PI*1318.5*(t-${T.stop2}))+0.5*sin(2*PI*2637*(t-${T.stop2})))*exp(-3.5*(t-${T.stop2}))*${w(T.stop2 + 0.02, T.stop2 + 2)}`,
    `0.30*(sin(2*PI*1760*(t-${T.stop2 + 0.18}))+0.5*sin(2*PI*3520*(t-${T.stop2 + 0.18})))*exp(-3*(t-${T.stop2 + 0.18}))*${w(T.stop2 + 0.18, T.stop2 + 2.4)}`,
    // soft payoff chime
    `0.16*sin(2*PI*659.25*(t-${T.payoff}))*exp(-2*(t-${T.payoff}))*${w(T.payoff, DUR)}`,
    `0.13*sin(2*PI*987.77*(t-${T.payoff + 0.15}))*exp(-2*(t-${T.payoff + 0.15}))*${w(T.payoff + 0.15, DUR)}`,
  ];
  return parts.join("+");
}
function whooshEnv() {
  const hump = (a, len, g) => `${g}*between(t,${num(a)},${num(a + len)})*sin(PI*(t-${num(a)})/${num(len)})`;
  return [hump(0, 0.45, 0.9), hump(T.move2 - 0.15, 0.4, 0.6), hump(T.payoff - 0.15, 0.55, 0.9)].join("+");
}

// ---------- render ----------
function render(reel, file) {
  const work = makeWork();
  try {
    const { graph, motion: mo } = buildGraph(work, reel);
    writeFileSync(path.join(work.dir, "graph.txt"), graph);
    const tmp = path.join(work.dir, "out.mp4");
    ff(["-y", "-filter_complex_script", "graph.txt", "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "medium", "-crf", "26", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level:v", "4.1",
      "-r", String(FPS), "-g", "60", "-maxrate", "3M", "-bufsize", "6M", "-threads", "4", "-x264-params", "threads=4",
      "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
      "-t", String(DUR), "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
      "-movflags", "+faststart", tmp], work.dir);
    copyFileSync(tmp, file);
    return { motion: mo };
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
    const { graph } = buildGraph(work, reel, { maskOnly: true });
    writeFileSync(path.join(work.dir, "mask.txt"), graph);
    const r = ff(["-filter_complex_script", "mask.txt", "-map", "[v]", "-f", "null", "-"], work.dir);
    // bbox prints one line per frame; frames with text also carry x1/x2/y1/y2
    const frameLines = r.stderr.split("\n").filter((l) => /Parsed_bbox.*\bn:\d+/.test(l));
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity, empty = 0;
    for (const l of frameLines) {
      const m = l.match(/x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)/);
      if (!m) { empty++; continue; }
      x1 = Math.min(x1, +m[1]); x2 = Math.max(x2, +m[2]); y1 = Math.min(y1, +m[3]); y2 = Math.max(y2, +m[4]);
    }
    const inside = x1 >= SAFE.x1 && x2 <= SAFE.x2 && y1 >= SAFE.y1 && y2 <= SAFE.y2;
    return { frames: frameLines.length, frames_without_text: empty, union: { x1, x2, y1, y2 }, inside_safe_area: inside };
  } finally {
    rmSync(work.dir, { recursive: true, force: true });
  }
}
function brightness(file) {
  // brightest luma per frame: background alone is ~38, text and the bar are 150+
  const r = ff(["-i", file, "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-", "-an", "-f", "null", "-"]);
  const vals = [...r.stdout.matchAll(/lavfi\.signalstats\.YMAX=(\d+)/g)].map((m) => Number(m[1]));
  return { frames: vals.length, min_ymax: Math.min(...vals), blank_frames: vals.filter((v) => v < 100).length };
}
function loudness(file) {
  const r = ff(["-i", file, "-vn", "-af", "volumedetect", "-f", "null", "-"]);
  const mean = Number((r.stderr.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]);
  const max = Number((r.stderr.match(/max_volume: (-?[\d.]+) dB/) || [])[1]);
  return { mean_db: mean, max_db: max };
}
function frames(file, slug, duration) {
  if (!FRAMES) return null;
  mkdirSync(FRAMES, { recursive: true });
  const at = { "01s": 1.0, near_miss: 5.2, middle: duration / 2, hit: 10.0, end: duration - 0.1 };
  const out = {};
  for (const [k, t] of Object.entries(at)) {
    const png = path.join(FRAMES, `${slug}-${k}.png`);
    ff(["-y", "-ss", num(t), "-i", file, "-frames:v", "1", png]);
    out[k] = png;
  }
  const sheet = path.join(FRAMES, `${slug}-sheet.png`);
  const ins = Object.values(out).flatMap((p) => ["-i", p]);
  ff(["-y", ...ins, "-filter_complex", `${Object.keys(out).map((_, i) => `[${i}]scale=432:768[s${i}]`).join(";")};${Object.keys(out).map((_, i) => `[s${i}]`).join("")}hstack=inputs=${Object.keys(out).length}`, sheet]);
  out.sheet = sheet;
  return out;
}
function qa(file, reel) {
  const p = probe(file);
  const v = p.streams.find((s) => s.codec_type === "video");
  const a = p.streams.find((s) => s.codec_type === "audio");
  const duration = Number(p.format.duration);
  const bytes = Number(p.format.size);
  const res = {
    probe: { width: v?.width, height: v?.height, fps: v?.r_frame_rate, avg_fps: v?.avg_frame_rate, video_codec: v?.codec_name, profile: v?.profile,
      pix_fmt: v?.pix_fmt, audio_codec: a?.codec_name ?? null, sample_rate: a?.sample_rate ?? null, channels: a?.channels ?? null, duration_s: duration, bytes },
    audio: a ? loudness(file) : null,
    text: textSafeArea(reel),
    blank: brightness(file),
  };
  const shots = frames(file, reel.slug, duration);
  res.frames = shots ? Object.fromEntries(Object.entries(shots).map(([k, p]) => [k, path.basename(p)])) : null;
  const problems = [];
  if (v?.width !== 1080 || v?.height !== 1920) problems.push("not 1080x1920");
  if (v?.r_frame_rate !== "30/1") problems.push(`fps ${v?.r_frame_rate}`);
  if (v?.codec_name !== "h264" || v?.pix_fmt !== "yuv420p") problems.push("not h264 yuv420p");
  if (a?.codec_name !== "aac") problems.push("no AAC audio");
  if (!(duration >= 12 && duration <= 18)) problems.push(`duration ${duration}`);
  if (bytes >= 4 * 1024 * 1024) problems.push(`size ${bytes}`);
  if (res.audio && !(res.audio.max_db > -20 && res.audio.mean_db > -45)) problems.push("audio too quiet");
  if (!res.text.inside_safe_area) problems.push(`text outside safe area ${JSON.stringify(res.text.union)}`);
  if (res.text.frames_without_text > 0) problems.push(`${res.text.frames_without_text} frames without text`);
  if (res.blank.blank_frames > 0) problems.push(`${res.blank.blank_frames} blank frames`);
  // Both checks must have measured every frame: a parse miss (other ffmpeg log format) must fail, not pass.
  const want = Math.round(DUR * FPS);
  if (res.text.frames !== want) problems.push(`text check measured ${res.text.frames} of ${want} frames`);
  if (res.blank.frames !== want) problems.push(`blank check measured ${res.blank.frames} of ${want} frames`);
  res.problems = problems;
  res.pass = problems.length === 0;
  return res;
}

// ---------- main ----------
const only = typeof args.only === "string" ? new Set(args.only.split(",")) : null;
mkdirSync(OUT, { recursive: true });
const report = { generator: "scripts/social/stop-bar.mjs", ffmpeg: run(FFMPEG, ["-version"]).stdout.split("\n")[0], spec: { size: `${W}x${H}`, fps: FPS, duration_s: DUR, safe_area: SAFE }, reels: [], dropped: [] };
for (const reel of REELS) {
  if (only && !only.has(reel.slug)) continue;
  const file = path.join(OUT, `stop-bar-${reel.slug}.mp4`);
  let result = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const t0 = Date.now();
    let info;
    try {
      info = render(reel, file);
    } catch (e) {
      result = { pass: false, problems: [`render failed: ${String(e.message).slice(0, 400)}`] };
      console.error(`[${reel.slug}] attempt ${attempt}: render failed`);
      continue;
    }
    result = RUN_QA ? qa(file, reel) : { pass: true, problems: [], qa: "skipped" };
    result.attempt = attempt;
    result.render_s = Math.round((Date.now() - t0) / 100) / 10;
    result.marker = { near_miss_x: info.motion.missX, hit_x: info.motion.hitX, green: reel.green, second_try_px_per_s: Math.round(info.motion.v2) };
    console.log(`[${reel.slug}] attempt ${attempt}: ${result.pass ? "PASS" : "FAIL " + result.problems.join("; ")}`);
    if (result.pass) break;
  }
  if (!result.pass) {
    rmSync(file, { force: true });
    report.dropped.push({ slug: reel.slug, problems: result.problems });
    continue;
  }
  const bytes = statSync(file).size;
  report.reels.push({ slug: reel.slug, file: path.relative(ROOT, file), bytes, sha256: sha256(file), ...result });
  writeFileSync(file.replace(/\.mp4$/, ".json"), JSON.stringify(postInfo(reel, file, Number(result.probe?.duration_s ?? DUR)), null, 1) + "\n");
}
if (RUN_QA) writeFileSync(path.join(OUT, only ? `qa-${[...only].join("-")}.json` : "qa.json"), JSON.stringify(report, null, 1) + "\n");
console.log(`${report.reels.length} made, ${report.dropped.length} dropped`);

// Captions and hashtags, built the way scripts/social/autoposter.mjs builds a champion post (hook = caption,
// YouTube hook = title, standard length, 4 top tags from social/tag-bank.json, CTA line). Nothing is queued.
function postInfo(reel, file, duration) {
  const bank = JSON.parse(readFileSync(path.join(ROOT, "social/tag-bank.json"), "utf8"));
  const top = (source) => (bank.platforms?.[source]?.tags || []).filter((t) => t.use_in_posts !== false).map((t) => t.tag.replace(/^#/, "").toLowerCase()).slice(0, 4);
  const tags = { tiktok: top("tiktok"), instagram: top("instagram"), youtube: top("youtube"), facebook: top("instagram") };
  const hash = (p) => tags[p].map((t) => "#" + t).join(" ");
  const firstSentence = (s) => {
    const m = s.match(/^(.+?[.!?…](?:\s|$)|.+?(?:💀|😭|😤|😳|💔|🤯|😡|😶|📈|🧠|🪐|📚)(?:\s|$))/u);
    return (m ? m[1] : s).trim();
  };
  const site = "https://unspool.cc";
  return {
    id: `stop-bar-${reel.slug}`,
    status: "not_queued",
    activation: "Not queued anywhere. Only the owner, or the posting session acting on the owner's own words, can queue it. See QUEUE-PLAN.md.",
    file: path.relative(ROOT, file),
    family: "stop-bar",
    title: reel.title,
    on_screen_hook: ["Stop the bar on green", ...reel.clause].join(" "),
    duration_s: duration,
    size: `${W}x${H}`,
    caption_short_form: reel.short,
    caption_instagram: `${reel.ig} turn your notes into reels at unspool.cc (link in bio)`,
    platforms: ["tiktok", "instagram", "youtube", "facebook"],
    hashtags: tags,
    hashtag_source: `social/tag-bank.json (checked_on ${bank.checked_on}): the top 4 use_in_posts tags per platform, as the champion setting uses; Facebook uses the Instagram list`,
    posts: {
      tiktok: { text: `${reel.short} turn your notes into study reels at unspool.cc ${hash("tiktok")}` },
      instagram: { text: `${reel.ig} turn your notes into reels at unspool.cc (link in bio) ${hash("instagram")}` },
      youtube: { title: [...reel.title].slice(0, 95).join("").trim(), text: `${reel.short}\n\nTurn your notes into study reels: ${site}\n\n${hash("youtube")}` },
      facebook: { title: [...firstSentence(reel.short)].slice(0, 95).join("").trim(), text: `${reel.ig}\n\nTurn your notes into study reels: ${site}\n\n${hash("facebook")}` },
    },
    made_with: "scripts/social/stop-bar.mjs (ffmpeg only: flat brand shapes, brand fonts, synthesized audio; no voice)",
  };
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}
