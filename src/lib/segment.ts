// Where words and characters begin in any language, for text shown on screen. Chinese, Japanese and Thai put no
// spaces between words, and Thai and Indic vowel signs and tone marks are separate code points that belong to the
// letter before them, so splitting at spaces or cutting at a code point broke them. Intl.Segmenter knows both (Node 16+,
// Chrome 87+, Safari 14.1+, Firefox 125+); where it is missing, text splits at spaces and at whole code points, as
// before. Self-contained (no imports), so plain-node tests can run it.

type Granularity = "grapheme" | "word";
export type WordPiece = { segment: string; index: number; isWordLike: boolean };

const cache = new Map<Granularity, Intl.Segmenter | null>();
function segmenter(granularity: Granularity): Intl.Segmenter | null {
  if (!cache.has(granularity)) {
    let seg: Intl.Segmenter | null = null;
    try {
      // No locale on purpose: ICU picks Thai, Lao, Khmer, Burmese and Chinese/Japanese word lists by the letters
      // themselves, so a reel needs no language code to be cut right.
      if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") seg = new Intl.Segmenter(undefined, { granularity });
    } catch {
      seg = null;
    }
    cache.set(granularity, seg);
  }
  return cache.get(granularity) ?? null;
}

/** Whole characters as people see them: a Thai consonant with its vowel and tone mark, an emoji with its skin tone. */
export function graphemes(text: string): string[] {
  const seg = segmenter("grapheme");
  return seg ? Array.from(seg.segment(text), (s) => s.segment) : Array.from(text);
}

/** Letters of the scripts written without spaces between words (Chinese, Japanese, Thai, Lao, Khmer, Burmese). */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
/** True when the text has a letter of a script written without spaces between its words. */
export const isUnspaced = (text: string) => UNSPACED.test(text);

/**
 * The text in words and the bits between them (spaces, punctuation), in order. Without Intl.Segmenter it splits at
 * spaces only, so a run of Chinese or Thai stays one word.
 */
export function wordPieces(text: string): WordPiece[] {
  const seg = segmenter("word");
  if (seg) return Array.from(seg.segment(text), (s) => ({ segment: s.segment, index: s.index, isWordLike: Boolean(s.isWordLike) }));
  const out: WordPiece[] = [];
  for (const m of text.matchAll(/\s+|[^\s]+/g)) out.push({ segment: m[0], index: m.index ?? 0, isWordLike: !/^\s/.test(m[0]) });
  return out;
}

/**
 * The longest start of `text` of at most `max` UTF-16 units that ends where a word ends (in any language, Thai and
 * Chinese included), or "" when even the first word is longer.
 */
export function cutAtWord(text: string, max: number): string {
  let end = 0;
  for (const p of wordPieces(text)) {
    const stop = p.index + p.segment.length;
    if (stop > max) break;
    if (p.isWordLike) end = stop;
  }
  return text.slice(0, end);
}

/** The longest start of `text` of at most `max` UTF-16 units that never splits a character (see graphemes). */
export function cutAtGrapheme(text: string, max: number): string {
  let out = "";
  for (const g of graphemes(text)) {
    if (out.length + g.length > max) break;
    out += g;
  }
  return out;
}
