// Shared-reel link preview test: the card must come back as a 1200x630 PNG for any hook (Arabic, Hindi, emoji, very
// long, a word with no spaces), and a card that can't be drawn must fall through to the next one instead of failing.
// Run: node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/perf-og-card-test.mts
// (with NODE_USE_ENV_PROXY=1 behind a proxy, so the renderer can download fonts for other scripts like it does live).
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// og-card.tsx has JSX, which Node's type stripping doesn't handle: transpile .tsx files with TypeScript on load.
const ts = pathToFileURL(`${process.cwd()}/node_modules/typescript/lib/typescript.js`).href;
const hooks = `
import ts from ${JSON.stringify(ts)};
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
// next has no exports map: Node's ESM resolver wants the file name.
export async function resolve(specifier, context, next) {
  return next(specifier === "next/og" ? "next/og.js" : specifier, context);
}
export async function load(url, context, next) {
  if (!url.startsWith("file:") || !url.endsWith(".tsx")) return next(url, context);
  const source = await readFile(fileURLToPath(url), "utf8");
  const out = ts.transpileModule(source, { fileName: fileURLToPath(url), compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return { format: "module", source: out.outputText, shortCircuit: true };
}`;
register(`data:text/javascript,${encodeURIComponent(hooks)}`);

const { drawableHook, fitHook, firstThatRenders, renderShareCard, FALLBACK_LINE } = await import("../src/app/r/[slug]/og-card.tsx");

// --- the text helpers ---
assert.equal(drawableHook("Why the heart has four rooms"), "Why the heart has four rooms");
assert.equal(drawableHook("Photosynthesis 🌱 in 60 seconds 🔥"), "Photosynthesis in 60 seconds");
assert.equal(drawableHook("Café, naïve façade – “déjà vu”…"), "Café, naïve façade – “déjà vu”…");
assert.equal(drawableHook("لماذا يحتوي القلب على أربع حجرات"), null, "Arabic: nothing the brand fonts draw");
assert.equal(drawableHook("दिल में चार कक्ष क्यों होते हैं"), null, "Hindi: nothing the brand fonts draw");
assert.equal(drawableHook("DNA: لماذا يحتوي القلب على أربع حجرات"), null, "mostly Arabic: leftovers would be fragments");
assert.equal(drawableHook("🔥🔥🔥"), null);
const long = "Why ".repeat(600);
const fit = fitHook(long);
assert.equal(Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(fit.text)).length, 158, "cut to 157 characters plus the ellipsis");
assert.ok(fit.text.endsWith("…"));
assert.equal(fit.fontSize, 46);
assert.equal(fitHook("Short hook").fontSize, 66);
// A cut never splits an emoji (a family emoji is 7 code points; slicing by UTF-16 units left half of one behind).
const family = "👨‍👩‍👧‍👦";
const cut = fitHook(`${"a".repeat(156)}${family.repeat(5)}`).text;
assert.ok(cut === `${"a".repeat(156)}${family}…`, "whole emoji kept before the ellipsis");

// --- the fallback order, with failures made on purpose ---
const ok = (n: number) => async () => new Uint8Array([n]).buffer;
const shaping = async (): Promise<ArrayBuffer> => {
  throw new Error("lookupType: 5 - substFormat: 3 is not yet supported");
};
const hangs = () => new Promise<ArrayBuffer>(() => {});
const quiet = console.warn;
console.warn = () => {};
try {
  assert.equal((await firstThatRenders([{ label: "hook", run: shaping }, { label: "plain", run: ok(2) }]))?.label, "plain");
  assert.equal((await firstThatRenders([{ label: "hook", run: hangs }, { label: "plain", run: ok(3) }], 50))?.label, "plain", "a hung render times out");
  assert.equal(await firstThatRenders([{ label: "hook", run: shaping }], 50), null);
  assert.equal((await firstThatRenders([{ label: "hook", run: ok(1) }, { label: "plain", run: shaping }]))?.label, "hook");
} finally {
  console.warn = quiet;
}

// --- real renders: every hook must give a 1200x630 PNG ---
const pngSize = (b: ArrayBuffer) => {
  const v = new DataView(b);
  assert.equal(v.getUint32(0), 0x89504e47, "PNG signature");
  return { w: v.getUint32(16), h: v.getUint32(20) };
};
const HOOKS: [string, string][] = [
  ["English", "Why the heart has four rooms, and what each one does"],
  ["Arabic", "لماذا يحتوي القلب على أربع حجرات؟"],
  ["Hindi", "दिल में चार कक्ष क्यों होते हैं?"],
  ["emoji", "Photosynthesis 🌱 in 60 seconds 🔥👨‍👩‍👧‍👦"],
  ["mixed Arabic + English", "The heart القلب has four rooms"],
  ["Chinese", "为什么心脏有四个腔室？"],
  ["very long", "The French Revolution, explained: ".repeat(40)],
  ["no spaces", "Supercalifragilistic".repeat(20)],
  ["empty", ""],
];
const rows: string[] = [];
let failed = 0;
for (const [name, hook] of HOOKS) {
  const t = Date.now();
  const card = await renderShareCard(hook, "#d3f05a");
  const ms = Date.now() - t;
  if (!card) {
    failed++;
    rows.push(`FAIL ${name.padEnd(24)} no image at all`);
    continue;
  }
  const { w, h } = pngSize(card.png);
  const good = w === 1200 && h === 630 && card.png.byteLength > 5000;
  if (!good) failed++;
  rows.push(`${good ? "ok  " : "FAIL"} ${name.padEnd(24)} ${w}x${h} ${String(card.png.byteLength).padStart(7)} bytes  drawn as: ${card.label.padEnd(13)} ${ms} ms`);
  if (process.env.OG_OUT) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(`${process.env.OG_OUT}/${name.replace(/\W+/g, "-")}.png`, new Uint8Array(card.png));
  }
}
console.log(rows.join("\n"));
assert.equal(FALLBACK_LINE.length > 0, true);
if (failed) {
  console.error(`\n${failed} preview(s) failed`);
  process.exit(1);
}
console.log(`\nAll ${HOOKS.length} previews drawn (and the fallback order holds)`);
