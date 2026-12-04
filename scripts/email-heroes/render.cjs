/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, run as CommonJS so the preinstalled Playwright resolves */
// Renders the email banners in heroes.html into looping GIFs in public/email/.
//   node scripts/email-heroes/render.cjs            all of them
//   node scripts/email-heroes/render.cjs ready plus  just these
// Needs Playwright's Chromium and ffmpeg. Each GIF is 1120x560 (shown at 560x280, sharp on phone screens).
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const FPS = 20;
const FRAMES = 60; // a 3-second loop
const OUT_W = 1120;
const root = path.resolve(__dirname, "../..");
const outDir = path.join(root, "public/email");

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 300 }, deviceScaleFactor: OUT_W / 600 });
  await page.goto("file://" + path.join(__dirname, "heroes.html"));
  await page.evaluate(() => window.ready);
  const all = await page.evaluate(() => window.SCENE_NAMES);
  const wanted = process.argv.slice(2).length ? process.argv.slice(2) : all;
  for (const name of wanted) {
    if (!all.includes(name)) throw new Error(`no scene called ${name}`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `hero-${name}-`));
    for (let i = 0; i < FRAMES; i++) {
      await page.evaluate(([n, t]) => window.frame(n, t), [name, i / FRAMES]);
      await page.locator("#stage").screenshot({ path: path.join(tmp, `f${String(i).padStart(3, "0")}.png`) });
    }
    const gif = path.join(outDir, `${name}.gif`);
    // One palette for the whole loop (flat colors need few), no dithering so flat areas stay flat, and only the
    // changed rectangle stored per frame.
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(tmp, "f%03d.png"),
      "-vf", "split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
      "-loop", "0", gif]);
    // HERO_PREVIEW=<dir> keeps the first and middle frames there, to look at without opening the GIF.
    if (process.env.HERO_PREVIEW) for (const f of ["f000", "f030"]) fs.copyFileSync(path.join(tmp, `${f}.png`), path.join(process.env.HERO_PREVIEW, `${name}-${f}.png`));
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`${name}.gif ${(fs.statSync(gif).size / 1024).toFixed(0)} KB`);
  }
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
