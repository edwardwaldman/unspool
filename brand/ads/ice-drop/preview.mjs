// Screenshots of a few frames of the page, to look at before a full render.  node brand/ads/ice-drop/preview.mjs <out dir> <frame>...
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../tools/render-fresh.mjs", import.meta.url).pathname)("playwright");
const HERE = path.dirname(new URL(import.meta.url).pathname), web = path.join(HERE, "web"); const [out, ...fr] = process.argv.slice(2);
const server = http.createServer((req, res) => { const f = path.join(web, decodeURIComponent(req.url.split("?")[0])); if (!f.startsWith(web) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, r));
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const f of fr) { const p = await b.newPage({ viewport: { width: 720, height: 1280 } }); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => console.log(m.text()));
  await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  await p.evaluate((t) => window.renderAt(t), f / 30); await p.screenshot({ path: `${out}/p${f}.jpg`, type: "jpeg", quality: 85 }); await p.close(); }
await b.close(); server.close();
