/**
 * known_notes_lenient A/B: how often the known-topic notes ask for a web search, default prompt vs lenient, on made-up
 * topics (an "expect" of known or search per topic). Writes each reply to out/known/ for reading the notes themselves.
 * Run: ANTHROPIC_API_KEY=... npx tsx scripts/reel-lab/known-ab.ts
 */
import { writeFileSync } from "node:fs";
import { knownTopicNotes } from "../../src/lib/claude";

const TOPICS: [string, "known" | "search"][] = [
  ["what happens when you step on a cockroach", "known"],
  ["how to not be a dry texter", "known"],
  ["why do cats purr", "known"],
  ["how to tie a tie", "known"],
  ["tips for public speaking", "known"],
  ["how vaccines train the immune system", "known"],
  ["why the sky is blue", "known"],
  ["how to study for finals", "known"],
  ["best graphics card under $400 right now", "search"],
  ["AP Research unit 10 notes", "search"],
  ["latest iPhone features", "search"],
  ["who won the most recent Super Bowl", "search"],
  ["Lincoln High School dress code", "search"],
  ["current interest rates explained", "search"],
];
const HAIKU = "claude-haiku-5-5";
const rows: string[] = [];
for (const [topic, expect] of TOPICS) {
  for (const lenient of (process.env.ONLY_LENIENT ? [true, true] : [false, true])) {
    const t0 = Date.now();
    const r = await knownTopicNotes(topic, { model: HAIKU, maxTokens: 480, lenient }).catch((e) => ({ notes: null, why: `err:${String(e).slice(0, 60)}` }));
    const ms = Date.now() - t0;
    const words = r.notes?.split(/\s+/).length ?? 0;
    const slug = topic.replace(/\W+/g, "-").slice(0, 40);
    writeFileSync(`scripts/reel-lab/out/known/${slug}.${lenient ? "lenient" : "base"}.txt`, r.notes ?? r.why);
    rows.push(`${lenient ? "lenient" : "base   "}\t${expect}\t${r.why}\t${ms}\t${words}\t${topic}`);
    console.log(rows.at(-1));
  }
}
writeFileSync("scripts/reel-lab/out/known/summary.tsv", rows.join("\n") + "\n");
