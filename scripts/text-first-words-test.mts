// Pipeline flag text_first_words (src/lib/opening-words.ts): the flag's values, where the opening is cut, and that
// short texts are read whole.
// node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/text-first-words-test.mts
import { openingWords, openingWordsNotes, textFirstWordsFrom } from "../src/lib/opening-words.ts";

let failed = 0;
const check = (name: string, ok: boolean, got?: unknown) => {
  if (!ok) {
    failed++;
    console.error(`FAIL ${name}`, got ?? "");
  } else console.log(`ok   ${name}`);
};

check("true is 1500", textFirstWordsFrom(true) === 1500);
check("a number in range", textFirstWordsFrom(2000) === 2000);
check("off when false/undefined", textFirstWordsFrom(false) === null && textFirstWordsFrom(undefined) === null);
check("out of range is off", textFirstWordsFrom(100) === null && textFirstWordsFrom(9000) === null && textFirstWordsFrom("1500") === null);

const sentence = (i: number) => `Sentence number ${i} says one plain thing about the topic.`;
const para = (p: number) => Array.from({ length: 10 }, (_, i) => sentence(p * 10 + i)).join(" ");
const doc = Array.from({ length: 60 }, (_, p) => para(p)).join("\n\n"); // 60 paragraphs x 100 words = 6000 words

check("short text read whole", openingWords(para(0), 1500) === null);
check("just under 1.3x read whole", openingWords(Array.from({ length: 19 }, (_, p) => para(p)).join("\n\n"), 1500) === null);

const o = openingWords(doc, 1500)!;
check("long text is cut", o !== null);
check("cut near the limit", o.words <= 1500 && o.words >= 1200, o.words);
check("cut at a paragraph end", o.text.endsWith("topic.") && doc.startsWith(o.text) && doc.slice(o.text.length).startsWith("\n\n"), o.text.slice(-40));
check("total counted", o.total === 6000, o.total);

// One long paragraph: cut at a sentence end instead.
const flat = Array.from({ length: 600 }, (_, i) => sentence(i)).join(" ");
const f = openingWords(flat, 1500)!;
check("no paragraphs: sentence end", f.text.endsWith("topic.") && f.words <= 1500 && f.words >= 1200, f.text.slice(-40));

// No punctuation at all: cut at the word limit.
const words = Array.from({ length: 4000 }, (_, i) => `w${i}`).join(" ");
const w = openingWords(words, 1500)!;
check("no sentences: word limit", w.words === 1500 && w.text.endsWith("w1499"), w.text.slice(-20));

const notes = openingWordsNotes(o);
check("notes say it's the opening", notes.startsWith("[The opening (") && notes.includes(`of ${o.total} words`) && notes.endsWith(o.text));

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all passed");
