// Render a three.js ad page into frames/fNNNNN.jpg, the same output as render-fresh.mjs (jpeg q93, 720x1280, the --gl flags), but each
// worker keeps ONE page and calls window.renderAt(t) per frame instead of reloading the page per frame: 20-40x faster. Checked
// pixel-identical against render-fresh.mjs on the-text-part-9 (frames 0-40). For 2D/SVG pages keep render-fresh.mjs (ghost text).
//   NODE_PATH=$(npm root -g) node brand/ads/tools/render-reuse.mjs <dir> [workers=3] [from] [to]
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [dir, workers = "3", from = "0", to = ""] = process.argv.slice(2);
const ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const web = path.resolve(dir, "web"), out = path.resolve(dir, "frames"); fs.mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => { const f = path.join(web, decodeURIComponent(req.url.split("?")[0])); if (!f.startsWith(web) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, r)); const url = `http://localhost:${server.address().port}/index.html`;
const b0 = await chromium.launch({ args: ARGS }); const p0 = await (await b0.newContext({ viewport: { width: 720, height: 1280 } })).newPage();
await p0.goto(url); await p0.waitForFunction(() => window.ready, null, { timeout: 120000 }); const n = Math.ceil((await p0.evaluate(() => window.DUR)) * 30); await b0.close();
const last = to ? Math.min(n, Number(to)) : n; let next = Number(from); const t0 = Date.now();
await Promise.all(Array.from({ length: Number(workers) }, async () => {
  const bw = await chromium.launch({ args: ARGS }); const p = await (await bw.newContext({ viewport: { width: 720, height: 1280 } })).newPage();
  await p.goto(url); await p.waitForFunction(() => window.ready, null, { timeout: 120000 });
  while (next < last) { const f = next++; const file = `${out}/f${String(f).padStart(5, "0")}.jpg`; if (fs.existsSync(file)) continue;
    await p.evaluate((t) => { window.renderAt(t); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, f / 30);
    await p.screenshot({ path: file, type: "jpeg", quality: 93 });
    if (f % 100 === 0) console.log(`${f}/${n} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
  await bw.close(); }));
server.close(); console.log(`done: ${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
