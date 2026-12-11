// Reel lab: a blind A/B of reel 1 with a writer switch off and on (compact_json by default), on the lab's sample docs.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/ab.ts [docs...]
//   (default: every doc in scripts/reel-lab/docs/)
// Needs ANTHROPIC_API_KEY (and ANTHROPIC_WORKSPACE_ID for org-level keys). Real requests on the script model: about
// $0.05 a doc (one plan, two reel-1 writes). No voice is made.
//
// For each doc: one plan (shared, so only the switch differs), then reel 1 written twice with the production writer
// settings (lean, no thinking, quiz reminder, quiz repair, a free account's short reel 1), once without the switch and
// once with it, in a random order. The two scripts are saved as X.json and Y.json under scripts/reel-lab/out/ab/<doc>/,
// with the time and output tokens of each in key.json (which is which). Judge X and Y first (reel-critic rules:
// accuracy against the doc, hook, clarity, captions, quiz, visuals, length), then open key.json.
import fs from "node:fs";
import path from "node:path";
import { planSpool, writeReelScript, type CallReport } from "../../src/lib/claude";

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set: the A/B runs the real writer");
const DOCS = "scripts/reel-lab/docs";
const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(DOCS).filter((f) => f.endsWith(".md")).map((f) => path.join(DOCS, f));
const production = { lean: true, noThinking: true, plausibleDistractors: true, quizRepair: true } as const;

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const name = path.basename(file).replace(/\.[^.]+$/, "");
  const out = path.join("scripts/reel-lab/out/ab", name);
  fs.mkdirSync(out, { recursive: true });
  const plan = await planSpool(path.basename(file), text, { noThinking: true });
  const runs = [
    { variant: "off", opts: {} },
    { variant: "compact_json", opts: { compactJson: true } },
  ].sort(() => Math.random() - 0.5);
  const key: Record<string, unknown> = {};
  for (const [i, run] of runs.entries()) {
    let report: CallReport | null = null;
    const t0 = Date.now();
    const script = await writeReelScript({ fileName: path.basename(file), text, plan, index: 1, quick: true, partial: false, ...production, ...run.opts, report: (r) => (report = r) });
    const label = i === 0 ? "X" : "Y";
    fs.writeFileSync(path.join(out, `${label}.json`), JSON.stringify(script, null, 2));
    const r = report as CallReport | null;
    key[label] = { variant: run.variant, ms: Date.now() - t0, output_tokens: r?.output_tokens, tries: r?.tries, why: r?.why };
  }
  fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  console.log(`${name}: X.json, Y.json written (key.json says which is which)`);
}
