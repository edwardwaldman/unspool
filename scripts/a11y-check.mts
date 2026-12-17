// Accessibility check: runs axe-core (WCAG 2.0/2.1/2.2 A + AA rules) on the public pages at phone and desktop widths.
//
//   node --experimental-strip-types --no-warnings scripts/a11y-check.mts --base http://localhost:3000
//   node --experimental-strip-types --no-warnings scripts/a11y-check.mts --base https://<preview>.vercel.app --share "<_vercel_share link>"
//
// Options:
//   --base <url>       site to check (default http://localhost:3000)
//   --pages a,b,c      paths to check (default: every URL in <base>/sitemap.xml plus the signed-out app screens)
//   --widths 390,1280  viewport widths (default 390 and 1280)
//   --share <url>      a Vercel share link, visited once first so a protected preview can be loaded
//   --sitemap <url>    where to read the page list from (default <base>/sitemap.xml; a protected preview's own
//                      sitemap can't be fetched without the share cookie, so pass production's)
//   --out <file>       also write the full results as JSON
//   --reduced-motion   emulate prefers-reduced-motion: reduce
//
// Needs Playwright, which is not a dependency of this app: it is loaded from PLAYWRIGHT_MODULE if set (a path to
// playwright's index.mjs), else from "playwright". axe-core comes from node_modules (it ships with the ESLint
// config) or AXE_PATH. Analytics calls (/api/track, /api/exp) are blocked so a check never shows up as a visit.
// Exits 1 when any page has a violation.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";

type Node = { target: string[]; html: string; failureSummary?: string };
type Violation = { id: string; impact: string | null; help: string; helpUrl: string; tags: string[]; nodes: Node[] };
type PageResult = { path: string; width: number; status: number | null; violations: Violation[]; error?: string };

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = (opt("base") ?? "http://localhost:3000").replace(/\/$/, "");
const widths = (opt("widths") ?? "390,1280").split(",").map(Number).filter(Boolean);
const share = opt("share");
const out = opt("out");
const reducedMotion = args.includes("--reduced-motion");

// The signed-out app screens that are not in the sitemap.
const APP_SCREENS = ["/r/demo", "/login", "/go"];

async function sitemapPaths(): Promise<string[]> {
  const res = await fetch(opt("sitemap") ?? `${base}/sitemap.xml`, { redirect: "follow" }).catch(() => null);
  if (!res?.ok) return [];
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p, i, all) => all.indexOf(p) === i);
}

const require = createRequire(import.meta.url);
const axeSource = readFileSync(process.env.AXE_PATH ?? require.resolve("axe-core/axe.min.js"), "utf8");
const playwright = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => {
  console.error("Playwright not found: set PLAYWRIGHT_MODULE to the path of playwright's index.mjs");
  process.exit(2);
});

const listed = opt("pages")?.split(",").map((p) => p.trim()).filter(Boolean);
const paths = listed ?? [...new Set([...(await sitemapPaths()), ...APP_SCREENS])];
if (!paths.length) {
  console.error(`No pages to check (no sitemap at ${base}/sitemap.xml and no --pages)`);
  process.exit(2);
}

const line = (r: PageResult) => {
  const nodes = r.violations.reduce((n, v) => n + v.nodes.length, 0);
  const label = `${String(r.width).padStart(4)}px ${r.path}`;
  if (r.error) return `ERR  ${label}: ${r.error}`;
  if (!r.violations.length) return `ok   ${label} (HTTP ${r.status})`;
  return `FAIL ${label}: ${r.violations.length} rule(s), ${nodes} element(s): ${r.violations.map((v) => `${v.id} x${v.nodes.length}`).join(", ")}`;
};

const browser = await playwright.chromium.launch();
const results: PageResult[] = [];
for (const width of widths) {
  const phone = width < 600;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 800 },
    deviceScaleFactor: phone ? 3 : 1,
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  // Never count as a visit or an A/B exposure.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "sendBeacon", { value: () => true, configurable: true });
  });
  await context.route(/\/api\/(track|exp)(\?|$)/, (route: { fulfill: (r: object) => Promise<void> }) => route.fulfill({ status: 204, body: "" }));
  if (share) {
    const p = await context.newPage();
    await p.goto(share, { waitUntil: "domcontentloaded" }).catch(() => undefined);
    await p.close();
  }
  for (const path of paths) {
    const page = await context.newPage();
    let status: number | null = null;
    try {
      const res = await page.goto(base + path, { waitUntil: "load", timeout: 60_000 });
      status = res?.status() ?? null;
      await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
      // Scroll through the page so scroll-triggered content has appeared and finished animating, then go back up.
      await page.evaluate(async () => {
        const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(1_500);
      await page.addScriptTag({ content: axeSource });
      const violations: Violation[] = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: (ctx: object, o: object) => Promise<{ violations: Violation[] }> } }).axe;
        const r = await axe.run(
          // The Next.js dev overlay and the Vercel toolbar are not part of the site.
          { exclude: [["nextjs-portal"], ["vercel-live-feedback"]] },
          { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] },
        );
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, tags: v.tags, nodes: v.nodes.map((n) => ({ target: n.target, html: n.html.slice(0, 300), failureSummary: n.failureSummary })) }));
      });
      results.push({ path, width, status, violations });
    } catch (e) {
      results.push({ path, width, status, violations: [], error: e instanceof Error ? e.message.split("\n")[0] : String(e) });
    }
    console.log(line(results[results.length - 1]));
    await page.close();
  }
  await context.close();
}
await browser.close();

const failing = results.filter((r) => r.violations.length || r.error).length;
// Per rule: how many page checks it fails on, and on how many elements in all.
const rules = new Map<string, { pages: number; nodes: number; help: string }>();
for (const r of results)
  for (const v of r.violations) {
    const x = rules.get(v.id) ?? { pages: 0, nodes: 0, help: v.help };
    x.pages++;
    x.nodes += v.nodes.length;
    rules.set(v.id, x);
  }
if (rules.size) console.log(`\n${[...rules].map(([id, x]) => `${id}: ${x.pages} page check(s), ${x.nodes} element(s) - ${x.help}`).join("\n")}`);
console.log(`\n${results.length - failing} of ${results.length} page checks clean (${paths.length} pages x ${widths.length} widths${reducedMotion ? ", reduced motion" : ""})`);
if (out) writeFileSync(out, JSON.stringify({ base, at: new Date().toISOString(), results }, null, 1));
process.exit(failing ? 1 : 0);
