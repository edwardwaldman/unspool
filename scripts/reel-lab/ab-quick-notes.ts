// Reel lab: a blind A/B of a typed topic's reel 1 written from the web quick notes (today) or from the model's own
// knowledge (pipeline flag quick_notes_from_knowledge).
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/ab-quick-notes.ts ["topic" ...]
// Needs ANTHROPIC_API_KEY (and ANTHROPIC_WORKSPACE_ID for org-level keys). Real requests: about $0.12 a topic (a web
// quick pass on Sonnet with one search, a known-notes pass on the script model, two quick plans and two reel-1 writes).
// No voice is made. Use made-up or textbook topics only, never a customer's.
//
// For each topic: both sets of notes (timed), then a quick plan and reel 1 from each, as the pipeline makes them (lean
// quick research, production writer settings). Saved under scripts/reel-lab/out/ab-notes/<topic>/ as X and Y
// (notes-X.md, reel-X.json, ...) in a random order; key.json says which is which, with each pass's time and tokens. A
// topic the model says it doesn't know (NEED_SEARCH) has only the web side: that's the flag falling back, as it should.
// Judge accuracy first (check every fact in reel X and Y against a textbook), then hook, clarity, quiz; then the key.
import fs from "node:fs";
import path from "node:path";
import { knownTopicNotes, modelFor, planSpool, researchTopic, writeReelScript, type CallReport } from "../../src/lib/claude";

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set: the A/B runs the real researcher and writer");
const topics = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["photosynthesis AP Bio", "causes of World War 1", "supply and demand", "the Krebs cycle", "Pythagorean theorem", "unspool.cc"];
const production = { lean: true, noThinking: true, plausibleDistractors: true, quizRepair: true } as const;
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

async function reelFrom(topic: string, notes: string) {
  const text = `Topic requested: ${topic}\n\n${notes}`;
  // As the quick pass does: only the plan's first two reels are used.
  const plan = await planSpool(topic, text, { noThinking: true });
  const p = { ...plan, reels: plan.reels.slice(0, 2) };
  return writeReelScript({ fileName: topic, text, plan: p, index: 1, quick: true, partial: true, ...production });
}

for (const topic of topics) {
  const out = path.join("scripts/reel-lab/out/ab-notes", slug(topic));
  fs.mkdirSync(out, { recursive: true });
  let webReport: CallReport | null = null;
  let knownReport: CallReport | null = null;
  const t0 = Date.now();
  const web = researchTopic(topic, { quick: true, lean: true, model: modelFor("sonnet", ""), report: (r) => (webReport = r) }).then((r) => ({ notes: r.notes, ms: Date.now() - t0 }));
  const known = knownTopicNotes(topic, { report: (r) => (knownReport = r) }).then((r) => ({ notes: r.notes, why: r.why, ms: Date.now() - t0 }));
  const [w, k] = await Promise.all([web, known]);
  const sides = [
    { variant: "web", notes: w.notes, ms: w.ms, report: webReport as CallReport | null },
    { variant: "known", notes: k.notes, ms: k.ms, report: knownReport as CallReport | null, why: k.why },
  ].sort(() => Math.random() - 0.5);
  const key: Record<string, unknown> = {};
  for (const [i, side] of sides.entries()) {
    const label = i === 0 ? "X" : "Y";
    key[label] = { variant: side.variant, notes_ms: side.ms, output_tokens: side.report?.output_tokens, ...("why" in side ? { why: side.why } : {}) };
    if (!side.notes) continue;
    fs.writeFileSync(path.join(out, `notes-${label}.md`), side.notes);
    fs.writeFileSync(path.join(out, `reel-${label}.json`), JSON.stringify(await reelFrom(topic, side.notes), null, 2));
  }
  fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  console.log(`${topic}: written to ${out} (key.json says which is which)`);
}
