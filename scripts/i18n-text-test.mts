// Text handling for languages other than English: captions (Chinese, Japanese and Thai cut into words, right-to-left
// lines), the typed-topic reuse key (Thai and Indic vowel signs and tone marks), title casing (Cyrillic, unaccented
// Spanish and Slovak), label clipping and hashtags (Thai, Chinese, Hindi, Bengali), and the highlight-mark stripping
// that kept "#1" and "C#". Pure functions only: nothing is fetched, written or sent. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/i18n-text-test.mts
import { readFileSync } from "node:fs";
import { captionWords, markupWords, stripMarkup } from "../src/lib/markup.ts";
import { captionChunks, captionDir, captionStarts, lineGroups, room } from "../src/components/reel/caption-chunks.ts";
import { hashtags } from "../src/components/reel/hashtags.ts";
import { sentenceCase } from "../src/components/reel/text.ts";
import { clip } from "../src/lib/schema.ts";
import { cutAtGrapheme, cutAtWord, graphemes, isUnspaced, wordPieces } from "../src/lib/segment.ts";
import { topicKey } from "../src/lib/topic-reuse.ts";

let failures = 0;
const check = (ok: boolean, what: string, detail?: unknown) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${!ok && detail !== undefined ? ` -> ${JSON.stringify(detail)}` : ""}`);
};
const eq = (got: unknown, want: unknown, what: string) => check(JSON.stringify(got) === JSON.stringify(want), what, { got, want });

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Intl.Segmenter (Node 20+, Safari 17+, Chrome 87+, Firefox 125+), with a fallback where it is missing");
check(typeof Intl.Segmenter === "function", "this runtime has Intl.Segmenter");
eq(graphemes("ข้าว"), ["ข้", "า", "ว"], "a Thai letter keeps its tone mark (graphemes)");
eq(graphemes("👍🏽a"), ["👍🏽", "a"], "an emoji keeps its skin tone");
eq(wordPieces("หัวใจของคุณ").filter((p) => p.isWordLike).map((p) => p.segment), ["หัวใจ", "ของ", "คุณ"], "Thai splits into words without spaces");
eq(wordPieces("你的心脏").filter((p) => p.isWordLike).map((p) => p.segment), ["你的", "心脏"], "Chinese splits into words");
eq(cutAtWord("การหายใจระดับเซลล์แบบใช้ออกซิเจน", 20), "การหายใจระดับเซลล์", "cutAtWord stops where a Thai word ends");
eq(cutAtGrapheme("ข้าว", 2), "ข้", "cutAtGrapheme never leaves a mark without its letter");
check(isUnspaced("你好") && isUnspaced("ภาษาไทย") && isUnspaced("ひらがな") && !isUnspaced("قلبك") && !isUnspaced("हृदय") && !isUnspaced("한국어"), "isUnspaced: Chinese, Thai and Japanese only");
{
  // Without Intl.Segmenter (Firefox before 125): code points and spaces, as before, and nothing throws.
  const saved = Intl.Segmenter;
  delete (Intl as { Segmenter?: unknown }).Segmenter;
  try {
    const fb = (await import("../src/lib/segment.ts?no-segmenter")) as typeof import("../src/lib/segment.ts");
    eq(fb.graphemes("ab"), ["a", "b"], "fallback: graphemes are code points");
    eq(fb.wordPieces("ab cd").map((p) => p.segment), ["ab", " ", "cd"], "fallback: words split at spaces");
    eq(fb.cutAtWord("ab cd ef", 6), "ab cd", "fallback: cutAtWord cuts at a space");
  } finally {
    (Intl as { Segmenter?: unknown }).Segmenter = saved;
  }
}

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Typed-topic reuse key");
// The key before this change, verbatim, to prove Latin keys are byte-identical.
const legacyKey = (text: string | null | undefined): string | null => {
  if (!text) return null;
  const k = text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 300);
  return k.length >= 2 ? k : null;
};
const pairs: [string, string, string][] = [
  ["ข้าว", "ข่าว", "Thai rice / news"],
  ["ไข้", "ไข่", "Thai fever / egg"],
  ["ประวัติศาสตร์ข้าวไทย", "ประวัติศาสตร์ข่าวไทย", "Thai history of rice / of news"],
  ["जेल", "जाल", "Hindi jail / net"],
  ["बाल विकास", "बिल विकास", "Hindi child development / bill development"],
  ["কুল", "কিল", "Bengali shore / punch"],
];
for (const [a, b, what] of pairs) {
  check(legacyKey(a) === legacyKey(b), `before: ${what} shared one key`, [legacyKey(a), legacyKey(b)]);
  check(topicKey(a) !== topicKey(b), `now: ${what} get different keys`, [topicKey(a), topicKey(b)]);
}
eq(topicKey("ข้าว"), "ข้าว", "a Thai key keeps its vowel sign and tone mark");
eq(topicKey("  Photosynthesis!! "), "photosynthesis", "English key as before");
const latin = [
  "Photosynthesis", "The French Revolution", "  WORLD WAR II: causes & effects ", "naïve Bayes", "Café culture", "cafe\u0301 culture",
  "x\u0304 and s\u00b2", "ﬁnance 101", "Ｆｕｌｌ ｗｉｄｔｈ", "①②③ steps", "Ľadovce na Slovensku", "Łódź history", "Ærø", "São Paulo",
  "DNA → RNA → protein", "C# basics", "the #1 cause", "~5 km", "emoji 🧬 genetics", "e\u0301\u0301tude", "Straße", "İstanbul",
];
for (const t of latin) eq(topicKey(t), legacyKey(t), `Latin key unchanged: ${JSON.stringify(t)}`);
{
  // 60,000 random strings of Latin letters, digits, punctuation, spaces, combining accents (Script=Inherited), emoji and
  // compatibility forms: every key is byte-identical to the old one. The same for Cyrillic, Greek, Arabic letters,
  // Chinese, Japanese kana and Korean, which have no vowel signs of their own.
  let seed = 7;
  const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  const pools = [
    [[0x20, 0x7e], [0xa0, 0x24f], [0x300, 0x36f], [0x1e00, 0x1eff], [0x2000, 0x206f], [0xfb00, 0xfb06], [0xff01, 0xff5e], [0x2460, 0x24ff], [0x1f300, 0x1f64f]],
    [[0x20, 0x40], [0x400, 0x45f], [0x370, 0x3ff], [0x621, 0x64a], [0x4e00, 0x4e80], [0x3041, 0x3096], [0x30a1, 0x30fa], [0xac00, 0xac80], [0x300, 0x36f]],
  ];
  let bad = 0, total = 0;
  for (const pool of pools) {
    for (let i = 0; i < 30000; i++) {
      let s = "";
      const len = 1 + rand(24);
      for (let j = 0; j < len; j++) {
        const [lo, hi] = pool[rand(pool.length)];
        s += String.fromCodePoint(lo + rand(hi - lo + 1));
      }
      total++;
      if (topicKey(s) !== legacyKey(s)) bad++;
    }
  }
  check(bad === 0, `${total} random Latin, Cyrillic, Greek, Arabic and CJK strings: every key unchanged`, { bad });
}

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Caption words");
const spaced = [
  "Your heart pumps blood in *two* separate loops with every beat.",
  "The *heat shield* takes the #worst# of it, ^about 1,600°C^.",
  "Mix up ~stratified~ and cluster, and that's the trap.",
  "*stat*istic stays one word",
  "قلبك يضخ الدم في *دورتين* منفصلتين مع كل نبضة واحدة.",
  "הלב שלך שואב דם בשני *מעגלים* נפרדים בכל פעימה אחת.",
  "Сердце качает кровь по *двум* кругам.",
  "आपका दिल हर धड़कन में *दो बार* खून पंप करता है।",
  "심장은 한 번 뛸 때마다 *두 개의* 회로로 피를 보냅니다.",
];
for (const t of spaced) {
  const c = captionWords(t);
  const same = JSON.stringify(c.map((w) => ({ text: w.text, color: w.color }))) === JSON.stringify(markupWords(t)) && c.every((w, i) => !w.glued && w.spoken === i && w.from === 0);
  check(same, `spaced language: same words as before (${t.slice(0, 24)}…)`, c);
}
const zh = "你的心脏每跳动一次，就会把血液送进两条完全独立的*循环路线*里。";
{
  const c = captionWords(zh);
  check(c.length > 10, "Chinese: the beat is many words, not one", c.length);
  eq(c.map((w) => w.text).join(""), stripMarkup(zh), "Chinese: no character lost or added");
  eq(c.filter((w) => w.color).map((w) => w.text).join(""), "循环路线", "Chinese: only the marked term is coloured");
  check(!c[0].glued && c.slice(1).every((w) => w.glued), "Chinese: shown with no space between words");
  check(c.every((w) => w.spoken === 0) && c.every((w, i) => i === 0 || w.from > c[i - 1].from) && c.every((w) => w.from >= 0 && w.from < 1), "Chinese: each word placed further through the one spoken word");
  check(c.every((w) => !/^[，。！？、；：」』）]/u.test(w.text)), "Chinese: no word starts with punctuation");
  const chunks = captionChunks(c);
  check(chunks.length >= 2 && chunks.every((ch) => ch.reduce((n, k) => n + room(c[k]), 0) <= 60), "Chinese: the beat is cut into phrases that fit", chunks);
  check(lineGroups(c, chunks[0]).every((g) => g.length === 1), "Chinese: no one- or two-letter word is held to the next as a 'joining word'");
  const st = captionStarts(c, [0.1]);
  check(st[0] === 0.1 && st.every((t, i) => i === 0 || t > st[i - 1]) && st.every((t) => t < 1), "Chinese: words light one after another through the clip", st);
}
for (const t of ["*右侧*。它把缺氧的血送到肺部。", "*右侧。*它把缺氧的血送到肺部。", "答案是*右侧*，不是左侧！"]) {
  const c = captionWords(t);
  check(c.every((w) => !/^[，。！？、；：]/u.test(w.text)) && c.map((w) => w.text).join("") === stripMarkup(t), `Chinese: punctuation after a key term stays on it (${t})`, c.map((w) => w.text));
}
{
  const two = "光合作用分为两个阶段。第一个阶段需要*光*。";
  const c = captionWords(two);
  const chunks = captionChunks(c);
  check(chunks.length >= 2 && c[chunks[0].at(-1)!].text.endsWith("。"), "Chinese: 。 ends a sentence (a new caption starts after it)", chunks.map((ch) => ch.map((k) => c[k].text).join("")));
}
{
  const ja = "「光合作用」は*植物*が光を使う仕組みです。";
  const c = captionWords(ja);
  eq(c.map((w) => w.text).join(""), stripMarkup(ja), "Japanese: no character lost or added");
  eq(c.filter((w) => w.color).map((w) => w.text), ["植物"], "Japanese: only the marked term is coloured");
  check(c[0].text.startsWith("「") && !c.some((w, i) => i > 0 && w.text === "「"), "Japanese: an opening bracket stays with the word after it");
}
{
  const th = "หัวใจของคุณส่งเลือดเข้าสู่*วงจร*ที่แยกจากกันสองวงในทุกครั้งที่เต้น";
  const c = captionWords(th);
  check(c.length > 8, "Thai: the phrase is many words", c.length);
  eq(c.map((w) => w.text).join(""), stripMarkup(th), "Thai: no character lost or added");
  eq(c.filter((w) => w.color).map((w) => w.text), ["วงจร"], "Thai: only the marked term is coloured");
  check(c.every((w) => !/^\p{M}/u.test(w.text) && !/[\u0e40-\u0e44]$/u.test(w.text)), "Thai: no word starts with a vowel sign or ends on a leading vowel");
}
{
  // Thai has no commas: a long line is cut where a clause opens, not in the middle by length ("แล้วกลับ" was cut
  // "แล้วก|ลับ" across two captions, a word the dictionary splits wrongly).
  const th2 = "หัวใจห้องล่างขวาส่งเลือดที่ขาดออกซิเจนไปยังปอดเพื่อรับออกซิเจนแล้วกลับมาที่หัวใจห้องบนซ้าย";
  const c = captionWords(th2);
  const chunks = captionChunks(c).map((ch) => ch.map((k) => c[k].text).join(""));
  check(chunks.length >= 2 && chunks.join("") === th2 && chunks.slice(1).every((t) => /^(ที่|เพื่อ|แล้ว|และ|ซึ่ง|แต่|หรือ|เมื่อ|ถ้า|เพราะ|จึง|โดย|ว่า|ก็)/u.test(t)), "Thai: a long line is cut where a clause opens", chunks);
}
{
  // Two spoken words of Chinese with a space between them: each half follows its own word's timing.
  const c = captionWords("第一部分 第二部分");
  const st = captionStarts(c, [0.2, 0.6]);
  check(c.length >= 2 && st[0] === 0.2 && st.some((t) => t === 0.6) && st.every((t) => t < 1), "Chinese with a space: the second run starts at the second word's time", { c, st });
  const en = captionWords("Two words");
  eq(captionStarts(en, [0.1, 0.5]), [0.1, 0.5], "English: start times are the word timings, as before");
  eq(captionStarts(en, [0.1]), [0.1, Infinity], "English: a word past the timings never lights, as before");
}
{
  // English phrasing is exactly what it was (expected values from the version before this change).
  const lines: [string, number[][]][] = [
    ["Your heart pumps blood in two separate loops with every single beat, and the left side does the heavy lifting.", [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17, 18, 19]]],
    ["When you order a pizza, the oven is a recipe.", [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]]],
  ];
  for (const [t, want] of lines) eq(captionChunks(captionWords(t)), want, `English chunks unchanged: ${t.slice(0, 30)}…`);
  eq(lineGroups(captionWords("When you order a pizza"), [0, 1, 2, 3, 4]), [[0, 1, 2], [3, 4]], "English line groups unchanged ('a' stays with 'pizza')");
}
{
  // Right to left: both caption paragraphs take the beat's direction (captionDir), decided by most of its letters, not
  // by a phrase's first letter as dir="auto" did.
  const dirOf = (t: string) => captionDir(captionWords(t));
  eq(dirOf("قلبك يضخ الدم في *دورتين* منفصلتين مع كل نبضة واحدة."), "rtl", "Arabic beat: right to left");
  eq(dirOf("הלב שלך שואב דם בשני *מעגלים* נפרדים בכל פעימה אחת."), "rtl", "Hebrew beat: right to left");
  eq(dirOf("قلب شما در هر ضربان خون را به *دو* مدار جداگانه می‌فرستد."), "rtl", "Persian beat: right to left");
  eq(dirOf("آپ کا دل ہر دھڑکن میں *دو* الگ راستوں میں خون بھیجتا ہے۔"), "rtl", "Urdu beat: right to left");
  eq(dirOf("DNA يحمل *المعلومات الوراثية* في كل خلية من خلايا جسمك."), "rtl", "Arabic beat that opens on a Latin acronym: still right to left (dir=auto made it ltr)");
  eq(dirOf("*שלום* means peace and *תודה* means thank you in Hebrew."), "ltr", "English beat that opens on a Hebrew word: still left to right (dir=auto made it rtl)");
  eq(dirOf("*مرحبا* is how you say hello in Arabic."), "ltr", "English beat that opens on an Arabic word: left to right");
  eq(dirOf("Your heart pumps blood in *two* separate loops."), "ltr", "English beat: left to right");
  eq(dirOf(zh), "ltr", "Chinese beat: left to right");
  eq(dirOf("หัวใจของคุณส่งเลือด"), "ltr", "Thai beat: left to right");
  eq(dirOf("1, 2, 3!"), "ltr", "no letters at all: left to right");
  const src = readFileSync(new URL("../src/components/reel/captions.tsx", import.meta.url), "utf8");
  check((src.match(/<p\b[^>]*?\bdir=\{dir\}/g) ?? []).length === 2 && !/<p\b[^>]*?\bdir="auto"/.test(src), "captions.tsx: the visible and the measuring caption paragraph both use the beat's direction");
  check(!/\bm[lr]-(?:\[|0\b)/.test(src), "captions.tsx: word gaps use logical sides (ms/me), so a right-to-left key term keeps the narrow gap inside it");
}

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Title casing");
eq(sentenceCase("ВОЙНА И МИР"), "Война и мир", "Russian: a one-letter word is a word");
eq(sentenceCase("ФОТОСИНТЕЗ В РАСТЕНИЯХ"), "Фотосинтез в растениях", "Russian: в goes lower case");
eq(sentenceCase("ИСТОРИЯ СССР"), "История СССР", "Russian acronym kept");
eq(sentenceCase("РОЛЬ ДНК В КЛЕТКЕ"), "Роль ДНК в клетке", "Russian acronym kept, в lower case");
eq(sentenceCase("ІСТОРІЯ УКРАЇНИ І ЄС"), "Історія україни і ЄС", "Ukrainian: і and ЄС");
eq(sentenceCase("VODA V LISTOCH", "sk"), "Voda v listoch", "Slovak with the reel's language");
eq(sentenceCase("LUZ Y AGUA", "Spanish"), "Luz y agua", "Spanish with the reel's language (by name)");
eq(sentenceCase("LUZ Y AGUA"), "Luz Y agua", "unaccented Spanish without a language: still read as English (known limit)");
for (const [t, want] of [
  ["VITAMIN C AND YOU", "Vitamin C and you"], ["PLAN B FOR RURAL NORWAY", "Plan B for rural Norway"], ["WORLD WAR II IN EUROPE", "World War II in Europe"],
  ["I THINK THEREFORE I AM", "I think therefore I am"], ["THE π CONSTANT", "The Π constant"], ["LIM F(X) = 7", "lim f(x) = 7"],
] as [string, string][]) {
  eq(sentenceCase(t), want, `English unchanged: ${t}`);
  eq(sentenceCase(t, "en"), want, `English unchanged with lang "en": ${t}`);
}

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Label clipping");
eq(clip("การหายใจระดับเซลล์แบบใช้ออกซิเจน", 20), "การหายใจระดับเซลล์", "Thai cut where a word ends (not 'แบ')");
eq(clip("ปฏิกิริยาที่ต้องใช้แสงสว่าง", 20), "ปฏิกิริยาที่ต้องใช้", "Thai never ends on the leading vowel แ");
eq(clip("ความสัมพันธ์ระหว่างผู้ล่ากับเหยื่อ", 24), "ความสัมพันธ์ระหว่างผู้", "Thai never ends on ล่ without its vowel");
eq(clip("光合作用的光反应阶段和暗反应阶段的区别", 12), "光合作用的光反应阶段和暗", "Chinese within 12");
eq(clip("INSTRUMENT SANS: BODY AND SOUL", 24), "INSTRUMENT SANS: BODY", "English cut at a space, as before");
eq(clip("PNEUMONOULTRAMICROSCOPICSILICO", 20), "PNEUMONOULTRAMICROSC", "one over-long English word is still hard-cut");
{
  const long = "ก้".repeat(30);
  const out = clip(long, 25);
  check(out.length <= 25 && graphemes(out).every((g) => g === "ก้"), "a hard cut never splits a Thai letter from its mark", out);
  const emoji = "👍🏽".repeat(10);
  check(graphemes(clip(emoji, 9)).every((g) => g === "👍🏽"), "a hard cut never splits an emoji");
}

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Hashtags");
eq(hashtags("หัวใจของมนุษย์.pdf"), "#หัวใจของมนุษย์ #studytok", "Thai name kept whole (was #วใจของมน)");
eq(hashtags("ระบบไหลเวียนโลหิต.pdf"), "#ระบบไหลเวียนโลหิต #studytok", "Thai vowels kept (was #ระบบไหลเวยนโลห)");
eq(hashtags("मानव हृदय.pdf"), "#मानवहृदय #studytok", "Hindi gets a tag (had none)");
eq(hashtags("दिल की संरचना.pdf"), "#दिलसंरचना #studytok", "Hindi: a joining word left out, a short word kept");
eq(hashtags("জীববিজ্ঞান.pdf"), "#জীববিজ্ঞান #studytok", "Bengali gets a tag (had none)");
eq(hashtags("光合作用.pdf"), "#光合作用 #studytok", "Chinese as before");
eq(hashtags("광합성.pdf"), "#광합성 #studytok", "Korean as before");
{
  const tag = hashtags("ประวัติศาสตร์ศิลปะไทยสมัยสุโขทัยและอยุธยา.pdf").split(" ")[0].slice(1);
  check(graphemes(tag).length <= 20 && "ประวัติศาสตร์ศิลปะไทยสมัยสุโขทัยและอยุธยา".startsWith(tag) && wordPieces("ประวัติศาสตร์ศิลปะไทยสมัยสุโขทัยและอยุธยา").some((p) => p.index + p.segment.length === tag.length), "a long Thai name is cut to 20 characters where a word ends", tag);
}
for (const [doc, want] of [
  ["AP Statistics Unit 3.pdf", "#apstatistics #studytok"], ["Enzymes and their blockers.docx", "#enzymesblockers #studytok"],
  ["MESTO NA RIEKE.pdf", "#mestorieke #studytok"], ["AI TOOLS FOR KIDS.pdf", "#aitools #studytok"], ["Ľadovce.pdf", "#ľadovce #studytok"],
  ["Stress is your body's reaction.pdf", "#stressbody #studytok"], ["Pneumonoultramicroscopic silicovolcanoconiosis.pdf", "#pneumonoultramicrosc #studytok"],
] as [string, string][]) eq(hashtags(doc), want, `English and Latin unchanged: ${doc}`);

// ---------------------------------------------------------------------------------------------------------------
console.log("\n# Highlight marks");
eq(stripMarkup("The #1 cause"), "The #1 cause", "#1 stays");
eq(stripMarkup("C# and F#"), "C# and F#", "C# stays");
eq(stripMarkup("Costs ~5 km on the #2 road"), "Costs ~5 km on the #2 road", "~5 and #2 stay");
eq(stripMarkup("*Photosynthesis* makes ^sugar^ from #light#"), "Photosynthesis makes sugar from light", "real marks go");
for (const f of ["src/components/reel/share-sheet.tsx", "src/components/reel/visuals.tsx", "src/components/reel/locked-reel.tsx", "src/components/spool/workbench.tsx", "src/components/share/public-reel.tsx", "src/components/spool/demo-videos.tsx"]) {
  const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  check(!/replace\(\/\[[*#^~]{3,4}\]\+?\/g/.test(src), `${f}: no copy of the regex that deleted every * # ^ ~`);
}

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
