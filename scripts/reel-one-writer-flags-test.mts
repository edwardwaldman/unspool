// Reel 1 written ahead gets every writer setting, offline (the writer is a stand-in). Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-one-writer-flags-test.mts
// Checks startReelOne (src/lib/reel-one.ts): the settings the pipeline flags ask for (writerFlags: cleanTrim,
// lengthReminder, shortHeader among them, which were dropped before, and any added later) reach writeReelScript, next
// to its own fields, which they can't override.
import type { ReelScript } from "../src/lib/schema.ts";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

const { startReelOne } = await import("../src/lib/reel-one.ts");

const seen: Record<string, unknown>[] = [];
const write = (async (input: Record<string, unknown>) => {
  seen.push(input);
  return { index: 1, title: "T", beats: [], quiz: null, outro: null } as unknown as ReelScript;
}) as never;

const settings = {
  lean: true,
  noThinking: true,
  plausibleDistractors: true,
  quizRepair: true,
  structuredJson: true,
  compactJson: true,
  leanFields: true,
  rulesFirst: "1h" as const,
  cleanTrim: true,
  lengthReminder: true,
  shortHeader: true,
};
const plan = { language: "English", title: "Doc", doc_type: "study" as const, sensitive: false, reels: [{ index: 1, title: "One", hook: "Hook.", section: "p1" }] };
const draft = startReelOne({ fileName: "doc.pdf", text: "Some text.", plan, quick: false, partial: true, ...settings, write });
await draft.result;
const got = seen[0] ?? {};
for (const [k, v] of Object.entries(settings)) check(got[k] === v, `${k} reaches the writer (${String(got[k])})`);
check(got.index === 1 && got.long === false && got.partial === true && got.quick === false && got.signal instanceof AbortSignal, "with its own fields: reel 1, not long, partial, the draft's stop signal");
check(!("write" in got) && !("voice" in got) && !("fromQuickNotes" in got), "startReelOne's own fields aren't passed on");

// A setting added to the writer later travels the same way (this is how qa/reels' threeBeats would arrive).
seen.length = 0;
const later = { threeBeats: true } as Record<string, unknown>;
await startReelOne({ fileName: "doc.pdf", text: "Some text.", plan, quick: false, partial: true, ...later, write }).result;
check(seen[0]?.threeBeats === true, "a writer setting added later is passed on without being listed here");

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
