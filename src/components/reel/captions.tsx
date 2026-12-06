"use client";

import { COLOR_VAR, markupWords, type Word } from "@/lib/markup";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { ReelStyle } from "@/lib/reel-style";

/**
 * Burned-in TikTok-style captions: a whole phrase at a time, the word being said lit up in the reel's accent.
 * `variant` (Pro reel style): "spotlight" (the default, as in the ads) shows spoken words white, the ones still
 * coming dim and every marked key term yellow; "pop" boxes and tilts the current word, "clean" just colors it,
 * "karaoke" fills every spoken word with the accent.
 */
/** The default (spotlight) look, as in hand-made study reels: bold white, every marked key word yellow. */
const KEY_YELLOW = "#ffd84d";
/**
 * How much a key word grows while it's said. A flat 9% on a long word grew it past its own margin and into the word
 * before ("Yourspeedometer" on the hook's caption): it grows about 0.55 em per letter times the scale, half each side,
 * and its margin only covers ~0.11 em of that, so long words grow less (short ones keep the full pop).
 */
const keyScale = (word: string) => 1 + Math.min(0.09, 0.39 / Math.max(1, word.replace(/[^\p{L}\p{N}]/gu, "").length));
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
  const w = raw.toLowerCase().replace(/[^\p{L}']/gu, "");
  // A bare number leans on what follows it ("costs 25 / dollars" left the number without its unit).
  if (WEAK.has(w) || /^\p{N}+(?:[.,]\p{N}+)*$/u.test(raw)) return true;
  return !/[,;:—]["”')]*$/.test(raw) && w.length > 0 && [...w].length <= 2 && !/^\p{Lu}{2}$/u.test(raw.replace(/[^\p{L}]/gu, ""));
}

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
    if (leaning && prev.reduce((n, j) => n + list[j].text.length + 1, 0) + list[i].text.length <= 14) prev.push(i);
    // A chain of leaning words too long to hold whole ("in 1999 the" + "old"): the last one moves down with the word
    // it leans on, or the line could still end on "the".
    else if (leaning && prev.length > 1 && list[tail].text.length + 1 + list[i].text.length <= 14) out.push([prev.pop()!, i]);
    else out.push([i]);
  });
  return out;
}

export function captionChunks(list: Word[]): number[][] {
  const weak = (k: number) => leans(list[k].text);
  // Never between two words of one key term ("heat | shield" split a marked term across two captions).
  const inTerm = (k: number) => Boolean(list[k].color) && list[k + 1]?.color === list[k].color;
  const len = (ids: number[]) => ids.reduce((n, k) => n + list[k].text.length + 1, 0);
  const fits = (ids: number[]) => ids.length <= 11 && len(ids) <= 60;
  const cut = (ids: number[]): number[][] => {
    if (fits(ids) || ids.length < 6) return [ids];
    let best = -1, score = Infinity;
    for (let j = 3; j <= ids.length - 3; j++) {
      const last = ids[j - 1];
      if (weak(last) || inTerm(last)) continue;
      const balance = Math.abs(len(ids.slice(0, j)) - len(ids.slice(j)));
      const s = balance - (/[,;:—]$/.test(list[last].text) ? 60 : 0);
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
    if (/[.!?]["”')]*$/.test(w.text)) {
      out.push(...cut(sentence));
      sentence = [];
    }
  });
  if (sentence.length) out.push(...cut(sentence));
  return out;
}

export function Captions({ text, words, fraction, variant = "spotlight", lit = false, onHeight }: {
  text: string;
  words: number[];
  fraction: number;
  variant?: ReelStyle["captions"];
  /** The held first frame: the whole phrase lit, none of it dimmed as "still to come". */
  lit?: boolean;
  /** Told how tall the beat's tallest phrase stands (px), so the picture above can end clear of every one of them. */
  onHeight?: (px: number) => void;
}) {
  const list = useMemo(() => markupWords(text), [text]);
  const chunks = useMemo(() => captionChunks(list), [list]);

  // No word is "now" until the voice reaches the first one: word 0 used to light from the moment the line came up,
  // through the clip's lead-in silence and any wait for it to load (0.3-0.7 s early, seconds on a slow network).
  let current = -1;
  for (let i = 0; i < Math.min(words.length, list.length); i++) if (words[i] <= fraction) current = i;
  const chunk = chunks.find((c) => c.includes(current)) ?? chunks[0] ?? [];
  // One size for the whole beat, set by its longest phrase (a short phrase after a long one jumped up a size mid-
  // sentence), stepping down for long phrases so they stay at two or three lines.
  const longest = useMemo(() => Math.max(0, ...chunks.map((c) => c.reduce((n, k) => n + list[k].text.length + 1, 0))), [chunks, list]);
  const tier = longest > 46 ? 2 : longest > 32 ? 1 : 0;
  // A word never broke inside a caption (each is its own box), so one longer than the caption is wide ran out past
  // both sides, under the side buttons and off the screen (an 18-letter term at full size). The size also fits the
  // beat's longest word on one line (0.6 em a letter: wide letters like w and m run past the ~0.53 average in this
  // face, plus 0.8 em for the word's side margins and the key-word pop, in the caption's width: the frame less 56 px
  // each side). Even a few px over and a hyphenated compound like "steam-driven" snaps at its hyphen into two lines.
  // Never below 18 px for the whole beat: a word longer still breaks onto the next line instead of shrinking every
  // caption to a whisper.
  const longWord = useMemo(() => Math.max(0, ...list.map((w) => [...w.text].length)), [list]);
  const fit = longWord > 12 ? `, max(18px, calc((100cqw - 112px) / ${(longWord * 0.6 + 0.8).toFixed(2)}))` : "";
  const SIZES = (variant === "spotlight" ? ["min(32px, 7.8cqw, 4.2cqh", "min(29px, 7.1cqw, 3.9cqh", "min(26px, 6.4cqw, 3.5cqh"] : ["min(30px, 7.2cqw, 3.9cqh", "min(27px, 6.6cqw, 3.6cqh", "min(25px, 6.1cqw, 3.3cqh"]).map((s) => `${s}${fit})`);
  const pClass = `text-center font-hook leading-[1.3] tracking-[-0.015em] text-white [text-wrap:balance] ${variant === "clean" ? "font-bold" : "font-extrabold"}`;
  // A key term of two or more words ("heat shield") is one term: inside it the usual gap, so it never reads as two
  // words with a double space between them; the extra room for the pop stays on its outer sides.
  const gap = (i: number) => {
    if (variant === "pop") return "mx-[0.2em]";
    const c = list[i].color;
    if (variant !== "spotlight" || !c) return "mx-[0.13em]";
    return `${list[i - 1]?.color === c ? "ml-[0.13em]" : "ml-[0.24em]"} ${list[i + 1]?.color === c ? "mr-[0.13em]" : "mr-[0.24em]"}`;
  };

  // Every phrase of the beat laid out unseen at the same width and size, to find the tallest (one line or four).
  const ghost = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ghost.current;
    if (!el || !onHeight) return;
    const measure = () => {
      const h = Math.max(0, ...[...el.children].map((c) => (c as HTMLElement).offsetHeight));
      if (h > 0) onHeight(Math.ceil(h));
    };
    measure();
    void document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [chunks, tier, variant, onHeight]);

  return (
    <>
    {onHeight && (
      <div ref={ghost} aria-hidden className="pointer-events-none invisible absolute inset-x-0 bottom-0">
        {chunks.map((c, k) => (
          <p key={k} className={pClass} style={{ fontSize: SIZES[tier] }}>
            {lineGroups(list, c).map((g) => (
              <span key={g[0]} className={g.length > 1 ? "whitespace-nowrap" : undefined}>
                {g.map((i) => (
                  <span key={i} className={`${gap(i)} inline-block max-w-full [overflow-wrap:anywhere]`}>
                    {list[i].text}
                  </span>
                ))}
              </span>
            ))}
          </p>
        ))}
      </div>
    )}
    <p
      className={pClass}
      style={{ textShadow: variant === "clean" ? "0 1px 3px rgba(0,0,0,.7)" : variant === "spotlight" ? "0 0 2px rgba(0,0,0,.9), 0 2px 0 rgba(0,0,0,.7), 0 3px 14px rgba(0,0,0,.75)" : "0 2px 0 rgba(0,0,0,.6)", fontSize: SIZES[tier] }}
      aria-live="off"
    >
      {lineGroups(list, chunk).map((g) => (
        <span key={g[0]} className={g.length > 1 ? "whitespace-nowrap" : undefined}>
      {g.map((i) => {
        const w = list[i];
        const spoken = lit || i <= current;
        const isNow = !lit && i === current;
        return (
          <span
            key={i}
            // Key words get more room each side: they grow when spoken, and with the usual gap the growth ate the
            // spaces round them ("Youraveragespeed").
            className={`${gap(i)} inline-block max-w-full origin-bottom transition-[transform,opacity] duration-200 ease-out [overflow-wrap:anywhere]`}
            style={
              variant === "spotlight"
                ? { color: w.color ? KEY_YELLOW : "#fff", opacity: spoken ? 1 : 0.7, transform: isNow ? (w.color ? `scale(${keyScale(w.text).toFixed(3)}) rotate(-2deg)` : "scale(1.03)") : undefined }
                : variant === "clean"
                ? { color: isNow ? "var(--thread)" : w.color ? COLOR_VAR[w.color] : "#fff", opacity: spoken ? 1 : 0.72 }
                : variant === "karaoke"
                  ? { color: spoken ? "var(--thread)" : "#fff", opacity: spoken ? 1 : 0.85, transform: isNow ? "scale(1.04)" : undefined }
                  : isNow
                ? { background: "var(--thread)", color: "#08110e", textShadow: "none", transform: `scale(1.22) rotate(${i % 2 ? 3 : -3}deg)`, boxShadow: "3px 3px 0 #08110e" }
                : { color: w.color ? COLOR_VAR[w.color] : "#fff", opacity: spoken ? 1 : 0.72 }
            }
          >
            {w.text}
          </span>
        );
      })}
        </span>
      ))}
    </p>
    </>
  );
}
