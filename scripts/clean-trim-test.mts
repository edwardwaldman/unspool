// Pipeline flag clean_trim: a short reel's lines and outro are cut only where a sentence or clause ends, never
// mid-phrase. Pure functions, no network. Made-up sample lines only. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/clean-trim-test.mts
process.env.ANTHROPIC_API_KEY = "test-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
const { cleanTrimSay, cleanCapBeatWords, cleanOutroSay, capBeatWords } = await import("../src/lib/claude.ts");

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const n = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

check(cleanTrimSay("Short line here.", 9) === "Short line here.", "a line under the cap is unchanged");
check(cleanTrimSay("Bacteria are tiny. They have no nucleus and keep DNA loose in the cell.", 9, 3) === "Bacteria are tiny.", "cut at the sentence end");
check(cleanTrimSay("Two blocs formed: the Triple Alliance and the Triple Entente facing off.", 9, 3) === "Two blocs formed.", "else cut at a clause end");
check(cleanTrimSay("The cell is the smallest piece that can still do all the jobs of life.", 11) === null, "no clean cut: null, never a half phrase");
check(cleanTrimSay("We met *cells today: and* they were small and everywhere around us.", 6) === "We met *cells today*.", "an open highlight is closed");
check(cleanTrimSay("It is the central hub of respiration, where fuel from carbs, fats and proteins meets.", 9) === null, "never cut at a comma");

const beats = [
  { say: "Robert Hooke looked at cork in 1665 and named the tiny boxes he saw cells." },
  { say: "Every living thing is made of cells. Even you, from head to toe, every part." },
  { say: "The cell is the smallest unit that can still do every job of life on its own." },
];
const clean = cleanCapBeatWords(beats, 30);
check(clean.every((b) => /[.!?]$/.test(b.say)), "every trimmed beat still ends a sentence");
check(clean[1].say === "Every living thing is made of cells.", "the two-sentence beat loses its second sentence");
check(clean[0].say === beats[0].say && clean[2].say === beats[2].say, "beats with no clean cut stay whole (over the cap)");
const old = capBeatWords(beats, 30);
check(old.some((b) => !beats.some((x) => x.say === b.say) && !b.say.startsWith("Every")), "(the old trim did cut mid-phrase here)");
check(clean.reduce((t, b) => t + n(b.say), 0) >= 30, "clean trim may run over the cap");

check(cleanOutroSay("Next: the murder that dragged all of Europe into war.", "THE JULY CRISIS") === "Next: the murder that dragged all of Europe into war.", "a 10-word outro with no clean cut is kept whole");
check(cleanOutroSay("Next: the July Crisis. Then the murder that dragged all of Europe into a war.", "THE JULY CRISIS") === "Next: the July Crisis.", "a long outro is cut at its sentence end");
check(cleanOutroSay("Up next the long month of telegrams ultimatums mobilisations and broken promises that dragged Europe into war", "THE JULY CRISIS") === "Next: the july crisis.", "a long outro with no clean cut falls back to the next title");

const { keepWholeParagraphs } = await import("../src/lib/claude.ts");
const para = (k: number) => Array.from({ length: k }, (_, i) => `Word${i}`).join(" ") + ".";
const notes = `## One\n\n${para(90)}\n\n## Two\n\n${para(60)}\n\n## Three\n\nThis last paragraph was cut off in the mid`;
const kept = keepWholeParagraphs(notes);
check(Boolean(kept) && !kept!.includes("cut off") && !/##\s*Three\s*$/.test(kept!), "capped notes keep whole paragraphs, no dangling heading");
check(keepWholeParagraphs(`## One\n\n${para(50)} and then`) === null, "capped notes under 120 words: null (web pass)");

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
