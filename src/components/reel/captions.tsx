"use client";

import { captionWords, COLOR_VAR } from "@/lib/markup";
import { captionChunks, captionDir, captionStarts, lineGroups, room } from "./caption-chunks";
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
  const list = useMemo(() => captionWords(text), [text]);
  const chunks = useMemo(() => captionChunks(list), [list]);
  // Right to left for an Arabic, Hebrew, Persian or Urdu beat (captionDir), on both caption paragraphs.
  const dir = useMemo(() => captionDir(list), [list]);

  // No word is "now" until the voice reaches the first one: word 0 used to light from the moment the line came up,
  // through the clip's lead-in silence and any wait for it to load (0.3-0.7 s early, seconds on a slow network).
  const starts = useMemo(() => captionStarts(list, words), [list, words]);
  let current = -1;
  for (let i = 0; i < list.length; i++) if (starts[i] <= fraction) current = i;
  const chunk = chunks.find((c) => c.includes(current)) ?? chunks[0] ?? [];
  // One size for the whole beat, set by its longest phrase (a short phrase after a long one jumped up a size mid-
  // sentence), stepping down for long phrases so they stay at two or three lines.
  const longest = useMemo(() => Math.max(0, ...chunks.map((c) => c.reduce((n, k) => n + room(list[k]), 0))), [chunks, list]);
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
  // Words of a language written without spaces (Chinese, Japanese, Thai) sit together: no gap between them, only a
  // little room for a key word's pop where its colour changes.
  // The sides are logical (ms = the side the line comes from, me = the side it goes to), so in a right-to-left line
  // the narrow gap still falls inside a key term and the wide one outside it (left/right margins put them the wrong
  // way round there). In a left-to-right line ms/me are exactly left/right.
  const gap = (i: number) => {
    const glueL = list[i].glued, glueR = Boolean(list[i + 1]?.glued);
    if (variant === "pop") return glueL || glueR ? `${glueL ? "ms-[0.06em]" : "ms-[0.2em]"} ${glueR ? "me-[0.06em]" : "me-[0.2em]"}` : "mx-[0.2em]";
    const c = list[i].color;
    if (variant !== "spotlight" || !c) return glueL || glueR ? `${glueL ? "ms-0" : "ms-[0.13em]"} ${glueR ? "me-0" : "me-[0.13em]"}` : "mx-[0.13em]";
    const sameL = list[i - 1]?.color === c, sameR = list[i + 1]?.color === c;
    return `${glueL ? (sameL ? "ms-0" : "ms-[0.1em]") : sameL ? "ms-[0.13em]" : "ms-[0.24em]"} ${glueR ? (sameR ? "me-0" : "me-[0.1em]") : sameR ? "me-[0.13em]" : "me-[0.24em]"}`;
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
          <p key={k} dir={dir} className={pClass} style={{ fontSize: SIZES[tier] }}>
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
    {/* dir: an Arabic, Hebrew, Persian or Urdu line runs right to left. Each word is its own box, and in the page's
        left-to-right flow the boxes stood in reading order from the left, so every line read backwards and the lit
        word moved left to right. Set for the whole beat (captionDir), not per phrase: dir="auto" went by a phrase's
        first letter, so an English phrase opening on a quoted Hebrew word ran right to left. */}
    <p
      dir={dir}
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
