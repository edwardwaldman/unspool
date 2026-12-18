// The "made with AI" labels (src/components/legal/ai-label.tsx) render what docs/compliance/ai-content-labelling.md
// promises: a visible chip and note, a link to the Terms' AI section, and schema.org JSON-LD that marks the video as
// AI-generated without carrying any user content. Plain node can't read JSX, so the component is compiled with the
// SWC that ships inside Next, then rendered with react-dom/server.
//   node --experimental-strip-types --no-warnings scripts/compliance-ai-label-test.mts
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(root, "package.json"));
const swc = require("next/dist/build/swc") as {
  loadBindings: () => Promise<unknown>;
  transform: (src: string, opts: object) => Promise<{ code: string }>;
};
const { createElement } = require("react") as typeof import("react");
const { renderToStaticMarkup } = require("react-dom/server") as typeof import("react-dom/server");

const source = await readFile(path.join(root, "src/components/legal/ai-label.tsx"), "utf8");
await swc.loadBindings();
const { code } = await swc.transform(source, {
  jsc: { parser: { syntax: "typescript", tsx: true }, transform: { react: { runtime: "automatic" } }, target: "es2022" },
  module: { type: "es6" },
});
// The compiled file lives in a temp folder, so its bare imports point at this checkout's packages.
const resolved = code.replace(/from "(next\/link|react\/jsx-runtime)"/g, (_m, spec: string) => `from ${JSON.stringify(pathToFileURL(require.resolve(spec)).href)}`);
const dir = await mkdtemp(path.join(os.tmpdir(), "ai-label-"));
const file = path.join(dir, "ai-label.mjs");
await writeFile(file, resolved);
const mod = (await import(pathToFileURL(file).href)) as typeof import("../src/components/legal/ai-label.tsx");
await rm(dir, { recursive: true, force: true });

let failed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (err) {
    failed++;
    console.error(`not ok - ${name}\n  ${(err as Error).message}`);
  }
}

await check("the chip says AI-generated, as real text a screen reader reads", () => {
  const html = renderToStaticMarkup(createElement(mod.AiChip, { className: "x" }));
  assert.match(html, /^<span[^>]*>AI-generated<\/span>$/);
  assert.match(html, /title="This reel was written by AI and is read by an AI voice"/);
});

await check("the note says Made with AI, says why it can be wrong, and links to the Terms' AI section", () => {
  const html = renderToStaticMarkup(createElement(mod.AiNote));
  assert.match(html, /<strong[^>]*>Made with AI\.<\/strong>/);
  // Not "from a document": a reel made from a typed topic is written from web research notes.
  assert.match(html, /This reel was written by AI and is read by an AI voice, so it can contain mistakes/);
  assert.match(html, /<a [^>]*href="\/terms#ai-output"[^>]*>About AI reels<\/a>/);
});

await check("the JSON-LD parses and marks the video with the IPTC AI source type", () => {
  const html = renderToStaticMarkup(createElement(mod.AiContentLd));
  const m = /^<script type="application\/ld\+json"[^>]*>([\s\S]*)<\/script>$/.exec(html);
  assert.ok(m, `not a JSON-LD script: ${html.slice(0, 120)}`);
  const ld = JSON.parse(m[1]) as Record<string, unknown>;
  assert.equal(ld["@context"], "https://schema.org");
  assert.equal(ld["@type"], "VideoObject");
  assert.equal(ld.digitalSourceType, "https://schema.org/CompositeWithTrainedAlgorithmicMediaDigitalSource");
  assert.equal(ld.digitalSourceType, mod.AI_SOURCE_TYPE);
});

await check("the JSON-LD can't close its own script tag and carries no user content", () => {
  const html = renderToStaticMarkup(createElement(mod.AiContentLd));
  const body = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
  assert.ok(!body.includes("<"), "a raw < in the JSON-LD");
  // A fixed object: the component takes no props, so nothing from a reel or a document can reach it.
  assert.equal(mod.AiContentLd.length, 0);
});

await check("the IPTC code for file tags is the vocabulary twin of the schema.org one", () => {
  assert.equal(mod.IPTC_AI_SOURCE_TYPE, "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia");
});

await check("the share page shows the chip in the frame, the note in the footer, and the JSON-LD", async () => {
  const page = await readFile(path.join(root, "src/components/share/public-reel.tsx"), "utf8");
  assert.match(page, /<AiChip className="absolute left-3 top-3 z-30/);
  assert.match(page, /<AiNote /);
  assert.match(page, /<AiContentLd \/>/);
});

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all passed");
