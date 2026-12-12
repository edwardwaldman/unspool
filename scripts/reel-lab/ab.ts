// Reel lab: a blind A/B of reel 1 with a writer switch off and on, on the lab's sample docs.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/ab.ts [--switch=compact_json|one_shot] [docs...]
//   (default: compact_json, every doc in scripts/reel-lab/docs/)
// Needs ANTHROPIC_API_KEY (and ANTHROPIC_WORKSPACE_ID for org-level keys). Real requests on the script model: about
// $0.05 a doc (one plan, two reel-1 writes). No voice is made.
//
// For each doc: one plan (shared), then reel 1 written twice with the production writer settings (lean, no thinking,
// quiz reminder, quiz repair, a free account's short reel 1), once without the switch and once with it, in a random
// order. compact_json: both from the plan's first two reels, the second asked for one-line JSON. one_shot
// (one_shot_reel_one): the second written without the plan, deciding its own reels 1 and 2 (its choice is in key.json).
// The two scripts are saved as X.json and Y.json under scripts/reel-lab/out/ab/<switch>/<doc>/, with the time and output
// tokens of each in key.json (which is which). Judge X and Y first (reel-critic rules: accuracy against the doc, hook,
// clarity, captions, quiz, visuals, length), then open key.json.
import fs from "node:fs";
import path from "node:path";
import { planSpool, writeReelScript, type CallReport, type OneShotHeader } from "../../src/lib/claude";

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set: the A/B runs the real writer");
const DOCS = "scripts/reel-lab/docs";
const args = process.argv.slice(2);
const which = (args.find((a) => a.startsWith("--switch="))?.slice(9) ?? "compact_json") as "compact_json" | "one_shot";
if (which !== "compact_json" && which !== "one_shot") throw new Error("--switch is compact_json or one_shot");
const named = args.filter((a) => !a.startsWith("--"));
const files = named.length ? named : fs.readdirSync(DOCS).filter((f) => f.endsWith(".md")).map((f) => path.join(DOCS, f));
const production = { lean: true, noThinking: true, plausibleDistractors: true, quizRepair: true } as const;

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const name = path.basename(file).replace(/\.[^.]+$/, "");
  const out = path.join("scripts/reel-lab/out/ab", which, name);
  fs.mkdirSync(out, { recursive: true });
  const t = Date.now();
  const full = await planSpool(path.basename(file), text, { noThinking: true });
  const planMs = Date.now() - t;
  // As reel 1 is written in production: from the plan's first two reels, while the rest streams in.
  const plan = { ...full, reels: full.reels.slice(0, 2) };
  let picked: OneShotHeader | null = null;
  const runs = [
    { variant: "off", opts: {} },
    which === "compact_json" ? { variant: "compact_json", opts: { compactJson: true } } : { variant: "one_shot", opts: { oneShot: { onHeader: (h: OneShotHeader) => (picked = h) } } },
  ].sort(() => Math.random() - 0.5);
  const key: Record<string, unknown> = { plan_reels_1_2: plan.reels, plan_ms: planMs };
  for (const [i, run] of runs.entries()) {
    let report: CallReport | null = null;
    const t0 = Date.now();
    const script = await writeReelScript({ fileName: path.basename(file), text, plan, index: 1, quick: true, partial: true, ...production, ...run.opts, report: (r) => (report = r) });
    const label = i === 0 ? "X" : "Y";
    fs.writeFileSync(path.join(out, `${label}.json`), JSON.stringify(script, null, 2));
    const r = report as CallReport | null;
    key[label] = { variant: run.variant, ms: Date.now() - t0, output_tokens: r?.output_tokens, tries: r?.tries, why: r?.why, ...(run.variant === "one_shot" ? { its_reels_1_2: picked } : {}) };
  }
  fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  console.log(`${name}: X.json, Y.json written (key.json says which is which)`);
}
