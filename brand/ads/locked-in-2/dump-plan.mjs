// Writes plan.json: the page's per-frame plan (state, pointer, reel, caption), for mix.py's ticks and for checking.
//   node brand/ads/locked-in-2/dump-plan.mjs
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../tools/render-fresh.mjs", import.meta.url).pathname)("playwright");
const HERE = path.dirname(new URL(import.meta.url).pathname), web = path.join(HERE, "web");
const server = http.createServer((req, res) => { const f = path.join(web, decodeURIComponent(req.url.split("?")[0])); if (!f.startsWith(web) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, r));
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
const out = await p.evaluate(() => ({ fps: 30, dur: window.DUR, win: window.WIN, frames: window.PLAN }));
fs.writeFileSync(path.join(HERE, "plan.json"), JSON.stringify(out));
const inZone = out.frames.filter((x) => x.p >= 0.6125 && x.p <= 0.6475).length;
console.log(`plan: ${out.frames.length} frames, win frame ${out.win} (${(out.win / 30).toFixed(3)} s), frames in the lime zone: ${inZone}`);
await b.close(); server.close();
