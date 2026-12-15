// Films Unspool's real reel player (the built-in sample spool, /dev/reel-lab?sample=N, AP Stats) at iPhone size and
// keeps one screenshot every 0.8 s: the "every reel is your class" cuts of the bee-sting ad use these real screens.
//   REEL_LAB=1 npx next dev -p 3123 &   then   node brand/ads/bee-sting/shoot-reels.mjs [base=http://localhost:3123]
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] ?? "http://localhost:3123";
const out = path.join(path.dirname(new URL(import.meta.url).pathname), "web/reels"); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const n of [1, 2, 3]) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.goto(`${base}/dev/reel-lab?sample=${n}`, { waitUntil: "networkidle", timeout: 300000 });
  await p.waitForTimeout(1500);
  await p.mouse.click(195, 420);
  for (let i = 0; i < 4; i++) {
    await p.waitForTimeout(700);
    const paused = await p.locator('[data-testid="paused"]').isVisible().catch(() => false);
    if (!paused && !(await p.getByText(/tap to play/i).isVisible().catch(() => false))) break;
    await p.mouse.click(195, 420);
  }
  for (let i = 0; i < 34; i++) {
    await p.waitForTimeout(800);
    if (i < 5 && (await p.locator('[data-testid="paused"]').isVisible().catch(() => false))) { await p.mouse.click(195, 420); await p.waitForTimeout(400); }
    await p.screenshot({ path: `${out}/s${n}-${String(i).padStart(2, "0")}.jpg`, type: "jpeg", quality: 90 });
    if (await p.getByText(/quick check/i).count()) { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/s${n}-quiz.jpg`, type: "jpeg", quality: 90 }); break; }
  }
  await p.close();
}
await b.close(); console.log(fs.readdirSync(out).length, "screens in", out);
