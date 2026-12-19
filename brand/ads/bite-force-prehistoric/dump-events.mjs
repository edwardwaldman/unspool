// Writes events.json (card, bite, sticker, shutter and end-card times) from the page, for mix.py.
//   node brand/ads/bite-force-prehistoric/dump-events.mjs
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const D = path.dirname(new URL(import.meta.url).pathname), web = path.join(D, "web");
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const f = path.join(web, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
fs.writeFileSync(path.join(D, "events.json"), JSON.stringify(await p.evaluate(() => window.EVENTS), null, 1));
await b.close(); srv.close(); console.log("events.json written");
