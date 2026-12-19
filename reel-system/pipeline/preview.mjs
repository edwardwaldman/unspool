#!/usr/bin/env node
// Quick look while drawing: render a few stills of a video straight from shots.json (no full render, no audio).
//   node pipeline/preview.mjs output/<slug> 0 2.5 7.9 ...      seconds (or "f123" for a frame) -> output/<slug>/render/preview/
// Bundles once, then renders each still. Same props as the render stage (resolveShots + the video's style).
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { ROOT, readJson, ensureDir, loadStyle } from "./lib/paths.mjs";
import { resolveShots, FPS } from "./lib/timeline.mjs";

const [dirArg, ...times] = process.argv.slice(2);
if (!dirArg || !times.length) { console.log("usage: node pipeline/preview.mjs output/<slug> <seconds|fN>..."); process.exit(2); }
const dir = path.resolve(dirArg);
const words = readJson(path.join(dir, "words.json"));
const file = readJson(path.join(dir, "shots.json"));
const style = loadStyle(null, file);
const { shots, problems } = resolveShots(file, words, FPS);
if (problems.length) console.log("  problems:\n - " + problems.join("\n - "));
const durationInFrames = shots.duration_frames;
const inputProps = { shots, words, style, durationInFrames };
const out = path.join(dir, "render", "preview");
ensureDir(out);
const guess = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const browserExecutable = process.env.BROWSER_EXECUTABLE || (fs.existsSync(guess) ? guess : null);
const chromiumOptions = { gl: "swangle" };
// a video's own licensed photos and logo files (output/<slug>/assets, see its LICENSES.md) are served as Remotion's public dir
const assets = path.join(dir, "assets");
// a pre-rendered 3D layer (pipeline/render3d.mjs) lives in render/public/3d; the assets are copied beside it
const pub3d = path.join(dir, "render", "public");
if (fs.existsSync(pub3d) && fs.existsSync(assets)) fs.cpSync(assets, pub3d, { recursive: true });
const publicDir = fs.existsSync(pub3d) ? pub3d : fs.existsSync(assets) ? assets : null;
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "remotion", "index.ts"), onProgress: () => {}, ...(publicDir ? { publicDir } : {}) });
const composition = await selectComposition({ serveUrl, id: "Reel", inputProps, browserExecutable, chromiumOptions, logLevel: "error" });
for (const t of times) {
  const frame = Math.min(durationInFrames - 1, t.startsWith("f") ? Number(t.slice(1)) : Math.round(Number(t) * FPS));
  const output = path.join(out, `f${String(frame).padStart(4, "0")}.png`);
  await renderStill({ composition: { ...composition, durationInFrames }, serveUrl, frame, output, inputProps, browserExecutable, chromiumOptions, logLevel: "error" });
  console.log(output);
}
