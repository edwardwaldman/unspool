// The public demo's content (src/lib/sample.ts, and the /s/demo text summaries) must stay factually right: no claim
// fixed on 18 Dec 2026 may come back, and the corrected lines must still fit the player as the old ones did. Pure:
// no network, no database. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/demo-accuracy-test.mts
import { readFileSync } from "node:fs";
import { SAMPLE_SPOOL } from "../src/lib/sample.ts";
import { parseMarkup } from "../src/lib/markup.ts";
import { reelScriptProblems, repairVisuals } from "../src/lib/schema.ts";
import { buildSegments } from "../src/lib/segments.ts";
import { estimateDuration } from "../src/lib/timing.ts";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

const plain = (s: string) => s.replace(/[*#^~]/g, "");
const words = (s: string) => plain(s).split(/\s+/).filter(Boolean).length;

// Every piece of text a viewer can read or hear in the sample spool.
const texts: { where: string; text: string }[] = [];
const add = (where: string, text: unknown) => {
  if (typeof text === "string" && text.trim()) texts.push({ where, text });
  else if (Array.isArray(text)) text.forEach((t, i) => add(`${where}[${i}]`, t));
  else if (text && typeof text === "object") for (const [k, v] of Object.entries(text)) if (k !== "icon" && k !== "color" && k !== "type") add(`${where}.${k}`, v);
};
for (const r of SAMPLE_SPOOL.reels) {
  add(`reel ${r.index} title`, r.title);
  add(`reel ${r.index} hook`, r.hook);
  const s = r.script;
  if (!s) continue;
  add(`reel ${r.index} headline`, s.headline);
  add(`reel ${r.index} summary`, s.summary);
  s.beats.forEach((b, k) => {
    add(`reel ${r.index} beat ${k} say`, b.say);
    add(`reel ${r.index} beat ${k} visual`, b.visual);
  });
  add(`reel ${r.index} quiz`, s.quiz);
  add(`reel ${r.index} outro`, s.outro);
}

// The /s/demo page's text summaries (the transcripts are the videos' own words and change only with a re-render).
const demoVideos = readFileSync(new URL("../src/components/spool/demo-videos.tsx", import.meta.url), "utf8");
const summaries = [...demoVideos.matchAll(/summary: \[([^\]]*)\]/g)].map((m) => m[1]);
check(summaries.length === 3, `found the three /s/demo text summaries (${summaries.length})`);
summaries.forEach((s, i) => texts.push({ where: `/s/demo reel ${i + 1} summary`, text: s }));

// Claims the 18 Dec 2026 fact-check found wrong or unbacked; none may be on screen or in a line again.
const WRONG: [RegExp, string][] = [
  [/every(one|body)( \w+)? has the same chance|each (person|individual) has (the same|an equal) chance/i, "simple random defined as everyone having the same chance"],
  [/tells you everything/i, "a sample tells you everything"],
  [/two million (ballots|votes)/i, "the 1936 poll was wrong by two million"],
  [/sugar pills cure|placebos? cures?/i, "placebos cure"],
  [/basically useless/i, "online polls are useless"],
  [/prove cause/i, "an experiment proves cause and effect"],
  [/guaranteed|(?<!likely )on the (test|exam|final)|the test (will|always)|lose points|every single test/i, "a test claim the notes never make"],
];
for (const [re, what] of WRONG) {
  const hits = texts.filter((t) => re.test(plain(t.text)));
  check(hits.length === 0, `no "${what}"${hits.length ? `: ${hits.map((h) => `${h.where} "${plain(h.text)}"`).join("; ")}` : ""}`);
}

const reel = (i: number) => SAMPLE_SPOOL.reels.find((r) => r.index === i)!.script!;
const line = (i: number, re: RegExp) => reel(i).beats.map((b) => plain(b.say)).find((s) => re.test(s)) ?? "";
check(/every group of that size has an equal chance/i.test(line(3, /^Simple random/)), "simple random: every group of that size has an equal chance");
check(/randomly pick a few whole groups/i.test(line(3, /^Cluster/)), "cluster: the whole groups are picked at random");
check(/groups of similar people/i.test(line(3, /^Stratified/)), "stratified: groups of similar people, not groups alike to each other");
check(/at random/i.test(line(1, /Stir the pot/)), "reel 1: the sample is picked at random");

// The corrected lines still fit the player: the writer's own checks pass, the hook tags on screen are what production
// showed (the title, which the player put in place of the exam claim), every mark closes, and the timing holds.
const BASELINE_LESSON_S: Record<number, number> = { 1: 28.71, 2: 22.48, 3: 27.42 }; // before the fix (db7359ab)
for (const i of [1, 2, 3]) {
  const s = reel(i);
  check(reelScriptProblems(s).length === 0, `reel ${i}: no script problems (${JSON.stringify(reelScriptProblems(s))})`);
  const tag = s.beats[0].visual.type === "hook" ? s.beats[0].visual.tag : null;
  const shown = repairVisuals(s).beats[0].visual;
  check(shown.type === "hook" && shown.tag === tag, `reel ${i}: the hook tag is shown as written (${JSON.stringify(tag)})`);
  if (i !== 2) check(tag === s.title, `reel ${i}: the hook tag is the title, as production showed it`);
  for (const [k, b] of s.beats.entries()) {
    const left = parseMarkup(b.say).map((t) => t.text).join("");
    check(!/[*#^~]/.test(left), `reel ${i} beat ${k}: every mark closes`);
    check(words(b.say) <= 16, `reel ${i} beat ${k}: ${words(b.say)} words (at most 16)`);
  }
  const lesson = buildSegments(s).filter((x) => x.kind === "beat").reduce((t, x) => t + estimateDuration(x.speech), 0);
  check(Math.abs(lesson - BASELINE_LESSON_S[i]) <= 1.5, `reel ${i}: lesson ${lesson.toFixed(2)} s, within 1.5 s of ${BASELINE_LESSON_S[i]} s`);
}
for (const r of SAMPLE_SPOOL.reels.filter((x) => x.locked)) {
  check(r.hook.length <= 80, `reel ${r.index} hook: ${r.hook.length} characters (at most 80, the mock-ups' room)`);
}

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
