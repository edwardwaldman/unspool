// Print a short's shot list and duration as the page computes them (window.SHOTS, window.DUR), for make.py's mix and sheet.
//   node brand/ads/shorts/shots.mjs <short dir>
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const web = path.resolve(process.argv[2], "web");
const types = { ".html": "text/html", ".js": "text/javascript", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => { const f = path.join(web, decodeURIComponent(req.url.split("?")[0])); if (!f.startsWith(web) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, r));
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 720, height: 1280 } }); const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(`http://localhost:${server.address().port}/index.html`);
try { await p.waitForFunction(() => window.ready, null, { timeout: 30000 }); } catch (e) { console.error(errs.join("\n")); process.exit(1); }
const out = await p.evaluate(() => ({ dur: window.DUR, shots: window.SHOTS }));
// optional: node shots.mjs <dir> <t1,t2,...> <out prefix>: a screenshot per time, each on a fresh page
if (process.argv[3]) { let i = 0; for (const t of process.argv[3].split(",").map(Number)) { const q = await b.newPage({ viewport: { width: 720, height: 1280 } }); q.on("pageerror", (e) => errs.push(String(e)));
  await q.goto(`http://localhost:${server.address().port}/index.html`); await q.waitForFunction(() => window.ready); await q.evaluate((t) => window.renderAt(t), t);
  await q.screenshot({ path: `${process.argv[4]}${String(i++).padStart(2, "0")}.jpg`, type: "jpeg", quality: 85 }); await q.close(); } }
if (errs.length) console.error(errs.join("\n"));
await b.close(); server.close(); console.log(JSON.stringify(out));
