// quick stills for checking: node snap.mjs t1 t2 ...  -> check/t-<t>.png
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const D = path.dirname(new URL(import.meta.url).pathname), web = path.join(D, "web"); fs.mkdirSync(path.join(D, "check"), { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".ttf": "font/ttf" };
const server = http.createServer((q, r) => { const f = path.join(web, q.url.split("?")[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => server.listen(0, r));
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: 720, height: 1280 } })).newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const t of process.argv.slice(2)) { await p.evaluate((t) => window.renderAt(t), Number(t)); await p.screenshot({ path: path.join(D, "check", `t-${t}.png`) }); }
await b.close(); server.close(); console.log("ok");
