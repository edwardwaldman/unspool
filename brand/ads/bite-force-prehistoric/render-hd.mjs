// Render the page frame by frame at 1080x1920 (the 720x1280 page at device scale 1.5), like tools/render.mjs.
//   node brand/ads/bite-force-prehistoric/render-hd.mjs <frames dir> [workers=4]
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const D = path.dirname(new URL(import.meta.url).pathname), web = path.join(D, "web");
const [out, workers = "4"] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const f = path.join(web, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(web) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, r));
const url = `http://localhost:${srv.address().port}/index.html`, ctx = { viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1.5 };
const b = await chromium.launch();
const p0 = await b.newPage(ctx); await p0.goto(url); await p0.waitForFunction(() => window.ready, null, { timeout: 60000 });
const n = Math.ceil((await p0.evaluate(() => window.DUR)) * 30); await p0.close();
let next = 0;
await Promise.all(Array.from({ length: +workers }, async () => {
  const p = await b.newPage(ctx); await p.goto(url); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  while (next < n) { const f = next++; const file = `${out}/f${String(f).padStart(5, "0")}.jpg`; if (fs.existsSync(file)) continue;
    await p.evaluate((t) => window.renderAt(t), f / 30); await p.screenshot({ path: file, type: "jpeg", quality: 92 }); if (f % 150 === 0) console.log(`${f}/${n}`); }
}));
await b.close(); srv.close(); console.log(`done: ${n} frames`);
