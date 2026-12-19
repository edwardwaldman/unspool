// The short's first frame without its overlay (captions, tags, name tags): the clean scene the opener card sits on.
//   node brand/ads/shorts/firstframe.mjs <short dir> <out.jpg>
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const web = path.resolve(process.argv[2], "web");
const types = { ".html": "text/html", ".js": "text/javascript", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => { const f = path.join(web, decodeURIComponent(req.url.split("?")[0])); if (!f.startsWith(web) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, r));
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
await p.evaluate(() => { window.renderAt(0); document.getElementById("ov").style.display = "none"; });
await p.screenshot({ path: process.argv[3], type: "jpeg", quality: 93 }); await b.close(); server.close();
