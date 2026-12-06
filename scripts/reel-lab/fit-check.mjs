// Reel lab: big type always fits the frame. Plays a reel made only of hard cases (long figures, long words, long
// titles) in the real player at phone widths and checks every few frames that no letter of the motion graphic is
// clipped or comes closer than PAD px to the frame's sides. Run with the dev server up:
//   node scripts/reel-lab/fit-check.mjs [baseUrl=http://localhost:3000]
// Exits 1 (and lists each overflow) when any text box leaves the frame or is cut off by its own box.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const base = process.argv[2] ?? "http://localhost:3000";
const PAD = 12;
const SIZES = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 360, height: 640 },
];

const STATS = ["100%", "1,000,000", "$2.49", "12.5x", "99.99%", "$1,000,000,000", "−273.15 °C", "300 million tonnes", "8,848.86 m", "1,000,000 km²", "Supercalifragilistic", "WWWWWWWW"];
const say = "Here is the number.";
const script = {
  index: 1,
  title: "FIT CHECK",
  headline: "Every big number fits the frame.",
  summary: "Hard cases for the big type.",
  stats: [],
  beats: [
    { say: "Every big number fits the frame.", visual: { type: "hook", icon: "target", tag: "INCOMPREHENSIBILITIES", color: "primary" } },
    ...STATS.map((value, i) => ({ say, visual: { type: "stat", value, label: i % 2 ? "A LONG LABEL UNDER THE FIGURE THAT WRAPS" : "SHARE", color: "primary" } })),
    { say, visual: { type: "bigword", word: "ELECTROENCEPHALOGRAPHY", sub: "a very long word", color: "primary" } },
    { say, visual: { type: "bigword", word: "WWWWWWWWWW", sub: "", color: "yellow" } },
    { say, visual: { type: "bigword", word: "THERMODYNAMICS · ELECTROMAGNETISM", sub: "heat · fields", color: "cyan" } },
    { say, visual: { type: "split", mode: "vs", left: { icon: "school", title: "$1,000,000", sub: "before" }, right: { icon: "clipboard", title: "$2,500,000,000", sub: "after" } } },
    { say, visual: { type: "split", mode: "to", left: { icon: "layers", title: "ELECTROENCEPHALOGRAM", sub: "one" }, right: { icon: "house", title: "MAGNETOENCEPHALOGRAPHY", sub: "two" } } },
    { say, visual: { type: "crowd", total_label: "EVERYONE IN THE COUNTRY", highlight_label: "EVERYONE", ratio: 1 } },
  ],
  quiz: { question: "Which fits?", options: ["All of them", "Some", "None"], answer: 0, explain: "*All of them.*" },
  outro: { next_title: "ELECTROENCEPHALOGRAPHY FUNDAMENTALS", say: "Next: more. Keep scrolling." },
};
const file = "fit-check/reel-1.json";
fs.mkdirSync(path.join("scripts/reel-lab/out", path.dirname(file)), { recursive: true });
fs.writeFileSync(path.join("scripts/reel-lab/out", file), JSON.stringify(script, null, 2));

// In the page: every visible text run under the stage, as drawn (transforms included), against the frame and against
// the nearest box that clips it.
function scan(pad) {
  const frame = document.querySelector("[data-testid=reel-view]");
  const stage = frame?.querySelector("[data-testid=reel-stage]");
  if (!frame || !stage) return { missing: true, bad: [] };
  const fr = frame.getBoundingClientRect();
  const bad = [];
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent.trim();
    const el = n.parentElement;
    if (!text || !el || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    let clip = null;
    for (let a = el.parentElement; a && a !== frame; a = a.parentElement) {
      const o = getComputedStyle(a);
      if (o.overflowX !== "visible" || o.overflow === "hidden" || o.overflow === "clip") { clip = a; break; }
    }
    const cr = clip?.getBoundingClientRect();
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      const off = [];
      if (r.left < fr.left + pad) off.push(`left ${(r.left - fr.left).toFixed(1)}px from the frame`);
      if (r.right > fr.right - pad) off.push(`right ${(fr.right - r.right).toFixed(1)}px from the frame`);
      if (cr && (r.left < cr.left - 0.5 || r.right > cr.right + 0.5)) off.push(`cut by its box (${r.left.toFixed(0)}-${r.right.toFixed(0)} vs ${cr.left.toFixed(0)}-${cr.right.toFixed(0)})`);
      if (off.length) bad.push({ text, size: getComputedStyle(el).fontSize, off: off.join(", ") });
    }
  }
  return { seg: frame.getAttribute("data-seg"), bad };
}

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failures = 0;
for (const size of SIZES) {
  const p = await b.newPage({ viewport: size, isMobile: true, hasTouch: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${base}/dev/reel-lab?file=${encodeURIComponent(file)}&raw=1`, { waitUntil: "networkidle" });
  await p.waitForSelector("[data-testid=reel-view]", { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.mouse.click(size.width / 2, size.height / 2);
  for (let i = 0; i < 4; i++) {
    await p.waitForTimeout(600);
    const paused = await p.locator('[data-testid="paused"]').isVisible().catch(() => false);
    if (!paused && !(await p.getByText(/tap to play/i).isVisible().catch(() => false))) break;
    await p.mouse.click(size.width / 2, size.height / 2);
  }
  const seen = new Map();
  const segs = new Set();
  let samples = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const r = await p.evaluate(scan, PAD);
    samples++;
    if (r.seg) segs.add(r.seg);
    for (const x of r.bad) {
      const k = `${r.seg} | ${x.text}`;
      if (!seen.has(k)) seen.set(k, x);
    }
    if (r.seg === "quiz_q") break;
    await p.waitForTimeout(90);
  }
  // The outro, after the quiz: answer it and give the reveal and the outro time.
  await p.getByRole("button", { name: /All of them/ }).click({ timeout: 8000 }).catch(() => {});
  const t1 = Date.now();
  while (Date.now() - t1 < 20000) {
    const r = await p.evaluate(scan, PAD);
    samples++;
    if (r.seg) segs.add(r.seg);
    for (const x of r.bad) {
      const k = `${r.seg} | ${x.text}`;
      if (!seen.has(k)) seen.set(k, x);
    }
    await p.waitForTimeout(120);
  }
  const beats = [...segs].filter((s) => /^b\d+$/.test(s)).length;
  console.log(`${size.width}x${size.height}: ${samples} samples over ${beats}/${script.beats.length} beats${segs.has("outro") ? " + outro" : ""}, ${seen.size} overflow(s)${errors.length ? `, page errors: ${errors.join(" | ")}` : ""}`);
  for (const [k, x] of seen) console.log(`  ${k} @ ${x.size}: ${x.off}`);
  if (beats < script.beats.length) console.log(`  (only reached ${beats} of ${script.beats.length} beats)`);
  failures += seen.size + (beats < script.beats.length ? 1 : 0);
  await p.close();
}
await b.close();
process.exit(failures ? 1 : 0);
