// Stage 5: render the picture with Remotion (React), driven by shots.json + words.json + the style file.
// Output: render/video.mp4 (H.264, silent). Audio is mixed and muxed by mix.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { ROOT, readJson, ensureDir, loadStyle } from "../lib/paths.mjs";
import { setting } from "../lib/env.mjs";
import { resolveShots, FPS } from "../lib/timeline.mjs";

// A preinstalled Chromium can be used instead of Remotion's download (BROWSER_EXECUTABLE in .env or env).
function browser() {
  const env = setting("BROWSER_EXECUTABLE", null);
  if (env) return env;
  const guess = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
  return fs.existsSync(guess) ? guess : null; // null -> Remotion downloads its own headless shell
}

export async function render(P, { stylePath } = {}) {
  const words = readJson(P.words);
  const file = readJson(P.shots);
  const style = loadStyle(stylePath, file);
  const { shots, problems } = resolveShots(file, words, FPS);
  if (problems.length) throw new Error("shots.json does not match words.json:\n - " + problems.join("\n - "));
  const durationInFrames = shots.duration_frames;
  const inputProps = { shots, words, style, durationInFrames };
  ensureDir(P.render);
  console.log(`  bundling Remotion project...`);
  // a video's own licensed photos and logo files (output/<slug>/assets, listed in its LICENSES.md) are the public dir
  const assets = path.join(P.dir, "assets");
  // a pre-rendered 3D layer (pipeline/render3d.mjs) lives in render/public/3d; the assets are copied beside it
  const pub3d = path.join(P.dir, "render", "public");
  if (fs.existsSync(pub3d) && fs.existsSync(assets)) fs.cpSync(assets, pub3d, { recursive: true });
  const publicDir = fs.existsSync(pub3d) ? pub3d : fs.existsSync(assets) ? assets : null;
  const serveUrl = await bundle({ entryPoint: path.join(ROOT, "remotion", "index.ts"), onProgress: () => {}, ...(publicDir ? { publicDir } : {}) });
  const browserExecutable = browser();
  const chromiumOptions = { gl: "swangle", disableWebSecurity: false };
  const composition = await selectComposition({ serveUrl, id: "Reel", inputProps, browserExecutable, chromiumOptions, logLevel: "error" });
  console.log(`  rendering ${durationInFrames} frames (${(durationInFrames / FPS).toFixed(2)} s) at ${composition.width}x${composition.height}...`);
  let last = -10;
  await renderMedia({
    composition: { ...composition, durationInFrames },
    serveUrl, codec: "h264", crf: 17, pixelFormat: "yuv420p", imageFormat: "png", colorSpace: "bt709", muted: true, enforceAudioTrack: false, logLevel: "error",
    outputLocation: P.video, inputProps, browserExecutable, chromiumOptions,
    concurrency: Math.max(1, Math.min(8, os.cpus().length)),
    onProgress: ({ progress }) => { const p = Math.floor(progress * 100); if (p >= last + 10) { last = p; process.stdout.write(`  ${p}%`); } },
  });
  process.stdout.write("\n");
  return P.video;
}
