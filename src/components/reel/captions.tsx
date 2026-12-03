"use client";

import { COLOR_VAR, markupWords } from "@/lib/markup";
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
/** Words a caption chunk should never end on. */
const WEAK = new Set(["a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "by", "from", "is", "are", "was", "were", "be", "as", "that", "your", "its", "it's", "their", "this", "these", "into", "than", "so", "if", "when", "while", "not", "no"]);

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
  // Whole phrases, not fragments: a sentence is one caption when it fits (up to ~9 words), else it's cut in two (or
  // more) balanced halves at the best place: a comma near the middle, never after a little joining word, never
  // leaving a scrap of under 3 words ("to pressure." on its own read as half a thought).
  const chunks = useMemo(() => {
    const weak = (k: number) => WEAK.has(list[k].text.toLowerCase().replace(/[^a-z']/g, ""));
    const len = (ids: number[]) => ids.reduce((n, k) => n + list[k].text.length + 1, 0);
    const fits = (ids: number[]) => ids.length <= 11 && len(ids) <= 60;
    const cut = (ids: number[]): number[][] => {
      if (fits(ids) || ids.length < 6) return [ids];
      let best = -1, score = Infinity;
      for (let j = 3; j <= ids.length - 3; j++) {
        const last = ids[j - 1];
        if (weak(last)) continue;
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
  }, [list]);

  let current = 0;
  for (let i = 0; i < Math.min(words.length, list.length); i++) if (words[i] <= fraction) current = i;
  const chunk = chunks.find((c) => c.includes(current)) ?? chunks[0] ?? [];
  // One size for the whole beat, set by its longest phrase (a short phrase after a long one jumped up a size mid-
  // sentence), stepping down for long phrases so they stay at two or three lines.
  const longest = useMemo(() => Math.max(0, ...chunks.map((c) => c.reduce((n, k) => n + list[k].text.length + 1, 0))), [chunks, list]);
  const tier = longest > 46 ? 2 : longest > 32 ? 1 : 0;
  const SIZES = variant === "spotlight" ? ["min(32px, 7.8cqw, 4.2cqh)", "min(29px, 7.1cqw, 3.9cqh)", "min(26px, 6.4cqw, 3.5cqh)"] : ["min(30px, 7.2cqw, 3.9cqh)", "min(27px, 6.6cqw, 3.6cqh)", "min(25px, 6.1cqw, 3.3cqh)"];
  const pClass = `text-center font-hook leading-[1.3] tracking-[-0.015em] text-white [text-wrap:balance] ${variant === "clean" ? "font-bold" : "font-extrabold"}`;
  const gap = (w: { color?: unknown }) => (variant === "spotlight" && w.color ? "mx-[0.24em]" : variant === "pop" ? "mx-[0.2em]" : "mx-[0.13em]");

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
            {c.map((i) => (
              <span key={i} className={`${gap(list[i])} inline-block`}>
                {list[i].text}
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
      {chunk.map((i) => {
        const w = list[i];
        const spoken = lit || i <= current;
        const isNow = !lit && i === current;
        return (
          <span
            key={i}
            // Key words get more room each side: they grow when spoken, and with the usual gap the growth ate the
            // spaces round them ("Youraveragespeed").
            className={`${gap(w)} inline-block origin-bottom transition-[transform,opacity] duration-200 ease-out`}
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
    </p>
    </>
  );
}
