// Reel lab: a blind A/B of a typed topic's known notes uncapped (1500 tokens, today) or capped (pipeline flag
// known_notes_cap, 480 tokens), then reel 1 from each, as the quick pass makes it.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/ab-known-cap.ts ["topic" ...]
// Needs ANTHROPIC_API_KEY. Real requests on the script model, about $0.04 a topic. No voice. Textbook topics only.
// Saved under scripts/reel-lab/out/ab-known-cap/<topic>/ as notes-X.md, reel-X.json (and Y); key.json says which.
import fs from "node:fs";
import path from "node:path";
import { knownTopicNotes, planSpool, writeReelScript, type CallReport } from "../../src/lib/claude";

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
const topics = process.argv.slice(2).length ? process.argv.slice(2) : ["photosynthesis AP Bio", "causes of World War 1", "supply and demand", "the Krebs cycle", "Pythagorean theorem"];
const production = { lean: true, noThinking: true, plausibleDistractors: true, quizRepair: true, compactJson: true } as const;
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

for (const topic of topics) {
  const out = path.join("scripts/reel-lab/out/ab-known-cap", slug(topic));
  fs.mkdirSync(out, { recursive: true });
  const sides = [{ variant: "uncapped", cap: undefined }, { variant: "known_notes_cap", cap: 480 }].sort(() => Math.random() - 0.5);
  const key: Record<string, unknown> = {};
  for (const [i, side] of sides.entries()) {
    const label = i === 0 ? "X" : "Y";
    let rep: CallReport | null = null;
    const t0 = Date.now();
    const k = await knownTopicNotes(topic, { ...(side.cap ? { maxTokens: side.cap } : {}), report: (r) => (rep = r) });
    const ms = Date.now() - t0;
    const r = rep as CallReport | null;
    key[label] = { variant: side.variant, ms, why: k.why, output_tokens: r?.output_tokens, words: k.notes?.split(/\s+/).length };
    if (!k.notes) continue;
    fs.writeFileSync(path.join(out, `notes-${label}.md`), k.notes);
    const text = `Topic requested: ${topic}\n\n${k.notes}`;
    const plan = await planSpool(topic, text, { noThinking: true, compact: true });
    const reel = await writeReelScript({ fileName: topic, text, plan: { ...plan, reels: plan.reels.slice(0, 2) }, index: 1, quick: true, partial: true, ...production, cleanTrim: true });
    fs.writeFileSync(path.join(out, `reel-${label}.json`), JSON.stringify(reel, null, 2));
  }
  fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  console.log(`${topic}: X and Y written`);
}
