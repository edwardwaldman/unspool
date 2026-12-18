// How a beat's words are cut into caption phrases and lines (no React, so plain-node tests can run it).

import type { CaptionWord, Word } from "@/lib/markup";
import { isUnspaced } from "@/lib/segment";

/**
 * Words a caption chunk should never end on: little joining words, and helpers that lean on the next word ("the
 * robot can / jump", "kids who will / win"). A few of the commonest from the other languages reels are made in
 * too; any other word of one or two letters counts as one ("na", "de", "la", "en", "v"), unless it's in capitals.
 */
const WEAK = new Set([
  "a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "by", "from", "is", "are", "was", "were", "be", "as", "that", "your", "its", "it's", "their", "this", "these", "into", "than", "so", "if", "when", "while", "not", "no",
  "can", "could", "will", "would", "should", "must", "may", "might", "has", "have", "had", "do", "does", "did", "been", "they", "we", "you", "our", "my", "his", "her", "those", "who", "which", "very",
  "los", "las", "del", "con", "por", "para", "que", "una", "sus", "les", "des", "une", "der", "die", "das", "und", "den", "dem", "ein", "eine", "het", "een", "van", "voor", "met", "pri", "pre", "pod", "nad", "aby", "ako", "ale",
]);

/**
 * The beat's words cut into caption phrases (indexes into `list`).
 * Whole phrases, not fragments: a sentence is one caption when it fits (up to ~9 words), else it's cut in two (or
 * more) balanced halves at the best place: a comma near the middle, never after a little joining word, never
 * leaving a scrap of under 3 words ("to pressure." on its own read as half a thought).
 */
/** A word that leans on the next one: a phrase, or a line, should never end on it. */
function leans(raw: string) {
  // Chinese, Japanese and Thai words are mostly one or two letters long: none of them is a joining word by its length.
  if (isUnspaced(raw)) return false;
  const w = raw.toLowerCase().replace(/[^\p{L}']/gu, "");
  // A bare number leans on what follows it ("costs 25 / dollars" left the number without its unit).
  if (WEAK.has(w) || /^\p{N}+(?:[.,]\p{N}+)*$/u.test(raw)) return true;
  return !/[,;:—]["”')]*$/.test(raw) && w.length > 0 && [...w].length <= 2 && !/^\p{Lu}{2}$/u.test(raw.replace(/[^\p{L}]/gu, ""));
}

/** Chinese and Japanese characters (and their punctuation) set about twice as wide as a Latin letter. */
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/gu;
/**
 * How much room a word takes in a caption, in Latin letters: its letters, wide ones twice, and the space before it
 * (none before a word of a language written without spaces).
 */
export const room = (w: Word) => w.text.length + (w.glued ? 0 : 1) + (w.text.match(WIDE)?.length ?? 0);

/**
 * The phrase's words in unbreakable groups: a word that leans on the next is held to it, so a line never ends on
 * "a" or "the" ("When you order a / pizza", "is a / recipe" on a phone). Short pairs only, so a group always fits a line.
 */
export function lineGroups(list: Word[], ids: number[]): number[][] {
  const out: number[][] = [];
  ids.forEach((i, k) => {
    const prev = out[out.length - 1];
    const leaning = k > 0 && leans(list[ids[k - 1]].text);
    const tail = leaning ? prev[prev.length - 1] : -1;
    if (leaning && prev.reduce((n, j) => n + room(list[j]), 0) + list[i].text.length <= 14) prev.push(i);
    // A chain of leaning words too long to hold whole ("in 1999 the" + "old"): the last one moves down with the word
    // it leans on, or the line could still end on "the".
    else if (leaning && prev.length > 1 && list[tail].text.length + 1 + list[i].text.length <= 14) out.push([prev.pop()!, i]);
    else out.push([i]);
  });
  return out;
}

/**
 * Thai words that open a clause ("เพื่อ", in order to; "แล้ว", then; "ซึ่ง", which). Thai has no commas, so these
 * (and a space, which Thai puts between clauses) are where a new caption reads best: cut at the middle by length
 * alone, a Thai line could split a word the dictionary got wrong ("แล้วกลับ", then back, is cut "แล้วก|ลับ").
 */
const OPENS = new Set(["เพื่อ", "แล้ว", "และ", "ซึ่ง", "แต่", "หรือ", "เมื่อ", "ถ้า", "เพราะ", "จึง", "โดย", "ที่", "ว่า", "ก็"]);

export function captionChunks(list: Word[]): number[][] {
  const weak = (k: number) => leans(list[k].text);
  // In a line of Chinese, Japanese or Thai: a real space, or a Thai word that opens a clause, starts the next caption.
  const opens = (ids: number[], j: number) => OPENS.has(list[ids[j]].text) || (!list[ids[j]].glued && ids.some((k) => list[k].glued));
  // Never between two words of one key term ("heat | shield" split a marked term across two captions).
  const inTerm = (k: number) => Boolean(list[k].color) && list[k + 1]?.color === list[k].color;
  const len = (ids: number[]) => ids.reduce((n, k) => n + room(list[k]), 0);
  const fits = (ids: number[]) => ids.length <= 11 && len(ids) <= 60;
  const cut = (ids: number[]): number[][] => {
    if (fits(ids) || ids.length < 6) return [ids];
    let best = -1, score = Infinity;
    for (let j = 3; j <= ids.length - 3; j++) {
      const last = ids[j - 1];
      if (weak(last) || inTerm(last)) continue;
      const balance = Math.abs(len(ids.slice(0, j)) - len(ids.slice(j)));
      const s = balance - (/[,;:—，、；：]$/.test(list[last].text) ? 60 : 0) - (opens(ids, j) ? 40 : 0);
      if (s < score) {
        score = s;
        best = j;
      }
    }
    if (best < 0) best = Math.ceil(ids.length / 2);
    return [...cut(ids.slice(0, best)), ...cut(ids.slice(best))];
  };
  const out: number[][] = [];
  let sentence: number[] = [];
  list.forEach((w, i) => {
    sentence.push(i);
    // Chinese and Japanese end a sentence with 。！？ (and close a quote with 」 or 』).
    if (/[.!?。！？]["”')」』）]*$/.test(w.text)) {
      out.push(...cut(sentence));
      sentence = [];
    }
  });
  if (sentence.length) out.push(...cut(sentence));
  return out;
}

/** Letters of the scripts written right to left (Arabic, Persian and Urdu are Arabic script; Hebrew; Syriac...). */
const RTL_LETTER = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}\p{Script=Samaritan}\p{Script=Mandaic}]/u;

/**
 * Which way the beat's captions run: right to left when most of its letters are of a right-to-left script. Each word
 * is its own box, so the paragraph's direction alone sets the order of the words on screen. It is decided once for
 * the beat by its letters, not by each phrase's first letter (dir="auto"): an Arabic phrase that opened on "DNA" ran
 * left to right, and an English phrase that opened on a quoted Hebrew or Arabic word ("שלום means peace") ran right
 * to left, both reading backwards.
 */
export function captionDir(list: Word[]): "rtl" | "ltr" {
  let letters = 0, rtl = 0;
  for (const w of list) {
    for (const ch of w.text) {
      if (!/\p{L}/u.test(ch)) continue;
      letters++;
      if (RTL_LETTER.test(ch)) rtl++;
    }
  }
  return rtl * 2 > letters ? "rtl" : "ltr";
}

/**
 * When each caption word starts (0..1 of the clip; Infinity when the timings stop short of it). `words` times the
 * line's space-separated words; a word of Chinese, Japanese or Thai inside one of them starts that far through it, by
 * its letters (the voice reads them at a fairly even pace), so they light one after another instead of all at once.
 */
export function captionStarts(list: CaptionWord[], words: number[]): number[] {
  return list.map((w) => {
    const t0 = words[w.spoken];
    if (t0 === undefined) return Infinity;
    return w.from > 0 ? t0 + Math.max(0, (words[w.spoken + 1] ?? 1) - t0) * w.from : t0;
  });
}
