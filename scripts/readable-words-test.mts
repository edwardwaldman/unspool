// readableWords (src/lib/extract.ts): the "enough text to read" bar counts unspaced scripts (Japanese, Chinese, Korean, Thai).
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/readable-words-test.mts
import { readableWords } from "../src/lib/extract.ts";
import { languageFromScript } from "../src/lib/claude.ts";
let failures = 0;
const check = (ok: boolean, what: string) => { if (!ok) failures++; console.log(`${ok ? "ok  " : "FAIL"} ${what}`); };
check(readableWords("the quick brown fox jumps") === 5, "English: words between spaces");
check(readableWords("Notes\n\n- buy milk\n") === 3, "a dash alone is not a word");
const ja = "1868年、江戸幕府が倒れ、明治天皇のもとで新しい政府が始まった。これを明治維新という。";
check(readableWords(ja) >= 15, `a Japanese sentence counts as words (${readableWords(ja)})`);
check(readableWords(ja.repeat(3)) >= 40, "three Japanese sentences clear the 40-word bar");
check(readableWords("한국어 문장입니다 테스트") >= 4, "Korean counts");
check(readableWords("Mixed 日本語 text") === 3, "mixed scripts");
check(languageFromScript(ja.repeat(2)) === "Japanese", "Japanese named from its kana");
check(languageFromScript("光合作用是植物、藻类和某些细菌利用光能，把二氧化碳和水转化为葡萄糖并释放氧气的过程。") === null, "Chinese left to the writer");
check(languageFromScript("The quick brown fox jumps over the lazy dog again and again.") === null, "English: no hint");
check(languageFromScript("한국어 문장입니다. 이것은 테스트 문장입니다. 광합성은 식물이 빛을 이용하는 과정입니다.") === "Korean", "Korean named");
if (failures) { console.log(`${failures} failed`); process.exit(1); }
console.log("all passed");
