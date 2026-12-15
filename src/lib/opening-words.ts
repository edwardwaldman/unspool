// Pipeline flag text_first_words: a long text file's reel 1 written from its opening words only (the same idea as
// scan_first_pages for scans), while the plan and every later reel read the whole text. A writer that reads 20k
// tokens of document before its first word starts later than one that reads 2k. Plain functions (no imports), tested
// in scripts/text-first-words-test.mts.

/** The flag's value: true (1500 words) or a word count (500-5000); null (off) otherwise. */
export function textFirstWordsFrom(v: unknown): number | null {
  const n = v === true ? 1500 : typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0;
  return n >= 500 && n <= 5000 ? n : null;
}

/**
 * The opening of `text`, about `words` words long, cut at the end of a paragraph (or else a sentence) near the limit,
 * so reel 1 never reads a sentence cut in half. Null when the text is short enough to read whole (under 1.3x the
 * limit: cutting it would save little and lose the end).
 */
export function openingWords(text: string, words: number): { text: string; words: number; total: number } | null {
  const spans = [...text.matchAll(/\S+/g)];
  const total = spans.length;
  if (total < words * 1.3) return null;
  // Where the limit falls in the text, then the last paragraph end (or sentence end) in the final fifth before it.
  const limit = spans[words - 1].index! + spans[words - 1][0].length;
  const floor = spans[Math.floor(words * 0.8)].index!;
  const head = text.slice(0, limit);
  let cut = -1;
  for (const m of head.matchAll(/\n\s*\n/g)) if (m.index! >= floor) cut = m.index!;
  if (cut < 0) for (const m of head.matchAll(/[.!?]["')\]]?(?=\s)/g)) if (m.index! >= floor) cut = m.index! + m[0].length;
  const out = (cut < 0 ? head : head.slice(0, cut)).trimEnd();
  return { text: out, words: out.split(/\s+/).filter(Boolean).length, total };
}

/** What reel 1's writer reads: the opening, told it is only the opening of a longer document (see openingPagesNotes). */
export function openingWordsNotes(o: { text: string; words: number; total: number }) {
  return `[The opening (${o.words} of ${o.total} words) of a longer document. Teach what this part says: never suggest it is the whole document or that you have seen what comes later, and never mention excerpts, word counts or this note. If it is mostly a cover, contents or other front matter, teach the real content it shows (such as what the contents say the document covers).]\n\n${o.text}`;
}
