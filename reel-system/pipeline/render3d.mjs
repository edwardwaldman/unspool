#!/usr/bin/env node
// Real 3D layer of a reel (rules/visuals.md "Real 3D for objects", 2026-12-13): renders the video's three.js world
// (remotion/lib/3d/page.html + a scene module from remotion/lib/3d/scenes/) frame by frame in headless Chromium with
// SwiftShader WebGL, one browser per worker (pages sharing one browser share one software GPU and render one at a time).
//   node pipeline/render3d.mjs output/<slug> [--workers 4] [--from s] [--to s]          all frames -> render/public/3d/f00000.jpg
//   node pipeline/render3d.mjs output/<slug> --stills 0 2.5 7.9 ...                       stills -> render/preview3d/t<sec>.png
// The scene module and its data come from output/<slug>/world3d.json ({ scene, size: [w, h], dur, ... }).
// Remotion then shows the frame of the reel's own frame number under the captions, callouts and Spool (lib/3d/Layer3D.tsx);
// label anchors are projected with the same camera code (lib/3d/rig.js), so 2D labels sit on the 3D parts.
// Re-running skips frames that already exist (delete render/public/3d to redo).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const req = createRequire(import.meta.url);
let chromium;
for (const p of ["playwright", "/opt/node-tools/node_modules/playwright"]) { try { ({ chromium } = req(p)); break; } catch {} }
if (!chromium) throw new Error("Playwright not found (npm i -g playwright)");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");                     // serves reel-system/ and node_modules/three only
const args = process.argv.slice(2);
const dir = path.resolve(args[0] || "");
if (!args[0] || !fs.existsSync(path.join(dir, "world3d.json"))) { console.log("usage: node pipeline/render3d.mjs output/<slug> [--workers n] [--from s --to s] [--stills t...]"); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : d; };
const stillsAt = args.includes("--stills") ? args.slice(args.indexOf("--stills") + 1).filter((a) => !a.startsWith("--")).map(Number) : null;
const workers = Number(opt("--workers", 4));
const W = JSON.parse(fs.readFileSync(path.join(dir, "world3d.json"), "utf8"));
const [VW, VH] = W.size || [1080, 1500];
const FPS = W.fps || 30;

const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".ttf": "font/ttf", ".woff2": "font/woff2" };
const allowed = [path.join(REPO, "reel-system"), path.join(REPO, "node_modules", "three"), path.join(REPO, "node_modules", "@fontsource")];
const server = http.createServer((rq, res) => {
  const f = path.join(REPO, decodeURIComponent(rq.url.split("?")[0]));
  if (!allowed.some((a) => f.startsWith(a)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const rel = path.relative(REPO, path.join(dir, "world3d.json")).split(path.sep).join("/");
const url = `http://127.0.0.1:${server.address().port}/reel-system/remotion/lib/3d/page.html?world=/${rel}${opt("--q", "") ? "&" + opt("--q", "") : ""}`;
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

async function openPage(b) {
  const p = await b.newPage({ viewport: { width: VW, height: VH } });
  p.on("pageerror", (e) => console.log("  page error:", e.message));
  p.on("console", (m) => { if (m.type() === "error" || m.text().startsWith("[3d]")) console.log("  console:", m.text()); });
  await p.goto(url);
  await p.waitForFunction(() => window.ready || window.failed, null, { timeout: 300000 });
  const failed = await p.evaluate(() => window.failed);
  if (failed) throw new Error("3D page failed: " + failed);
  return p;
}

const t0 = Date.now();
if (stillsAt) {
  const out = path.join(dir, "render", "preview3d"); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: GL });
  const p = await openPage(b);
  for (const t of stillsAt) {
    const s = Date.now();
    await p.evaluate((x) => window.renderAt(x), t);
    const file = path.join(out, `t${t.toFixed(2)}.png`);
    await p.screenshot({ path: file, type: "png", timeout: 300000 });
    console.log(file, `${((Date.now() - s) / 1000).toFixed(2)} s`);
  }
  await b.close();
} else {
  const out = path.join(dir, "render", "public", "3d"); fs.mkdirSync(out, { recursive: true });
  const n = Math.ceil(W.dur * FPS);
  const from = Math.max(0, Math.floor(Number(opt("--from", 0)) * FPS)), to = Math.min(n, Math.ceil(Number(opt("--to", W.dur)) * FPS));
  const todo = [];
  for (let f = from; f < to; f++) if (!fs.existsSync(path.join(out, `f${String(f).padStart(5, "0")}.jpg`))) todo.push(f);
  console.log(`  3D: ${todo.length} of ${to - from} frames to render at ${VW}x${VH}, ${workers} workers`);
  let next = 0, done = 0;
  const times = [];
  await Promise.all(Array.from({ length: workers }, async (_, wi) => {
    // interleaved chunks so every worker warms up on nearby frames (shader programs differ by shot)
    const b = await chromium.launch({ args: GL });
    const p = await openPage(b);
    while (next < todo.length) {
      const f = todo[next++];
      const file = path.join(out, `f${String(f).padStart(5, "0")}.jpg`), tmp = file + ".part.jpg";
      const s = Date.now();
      await p.evaluate((x) => window.renderAt(x), f / FPS);
      await p.screenshot({ path: tmp, type: "jpeg", quality: 94, timeout: 300000 });
      fs.renameSync(tmp, file);
      times.push((Date.now() - s) / 1000);
      if (++done % 30 === 0) console.log(`  ${done}/${todo.length}  (${(times.reduce((a, v) => a + v, 0) / times.length).toFixed(2)} s/frame/worker)`);
    }
    await b.close();
  }));
  const avg = times.length ? times.reduce((a, v) => a + v, 0) / times.length : 0;
  fs.writeFileSync(path.join(dir, "render", "render3d-stats.json"), JSON.stringify({ frames: times.length, workers, size: [VW, VH], avgSecondsPerFrameWorker: +avg.toFixed(3), wallSeconds: (Date.now() - t0) / 1000 }, null, 1));
  console.log(`  done: ${times.length} frames, ${avg.toFixed(2)} s per frame per worker, ${((Date.now() - t0) / 1000).toFixed(0)} s wall`);
}
server.close();
