"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Visual } from "@/lib/schema";
import { cueOf, sentenceCase, splitDots, wordEm, type WordTiming } from "./text";

// Flat, full-frame visuals for design, language and other abstract topics, where a 3D object would only be a
// stand-in: real colour swatches, a before/after comparison, and a type or quote specimen. Each animates in on
// its own (dealt, slammed, typed) so the beat moves even with nothing else on screen.

const SPRING = { type: "spring" as const, stiffness: 320, damping: 20 };

/**
 * A font size that never lets the longest word of a text run past `room` (in cqw of the reel's width): a long single
 * word ("Arbeidsongeschiktheid"-length compounds, long colour names) used to spill out of its card at the fixed size.
 * `wide` scales the estimate for faces wider than the display face (serif, script, mono).
 */
function fitCqw(text: string, maxPx: number, maxCqw: number, room: number, wide = 1) {
  const longest = Math.max(1, ...text.split(/\s+/).map((w) => wordEm(w) * wide));
  return `min(${maxPx}px, ${maxCqw}cqw, ${(room / longest).toFixed(1)}cqw)`;
}

/** Readable text on a colour: dark on light swatches, white on dark ones. */
function ink(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0b0f0d" : "#ffffff";
}

export function SwatchVisual({ v }: { v: Extract<Visual, { type: "swatch" }> }) {
  const reduce = useReducedMotion();
  const hero = v.focus >= 0 ? v.colors[v.focus] : null;
  const deal = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 40, rotate: (i % 2 ? 6 : -6), scale: 0.7 }, animate: { opacity: 1, y: 0, rotate: 0, scale: 1 }, transition: { ...SPRING, delay: 0.08 + i * 0.11 } };
  return (
    <div className="flex w-full flex-col items-center px-[6cqw]" data-testid="swatch">
      {v.title && (
        <motion.div initial={reduce ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="mb-[5cqw] text-center font-display leading-[1.05] text-white" style={{ fontSize: "min(34px, 8.5cqw)", textShadow: "0 3px 12px rgba(0,0,0,.35)" }}>
          {/* "9 COLORS · 1 MAIN ACCENT" breaks at the dot, one idea per line, not as "9 COLORS · 1 MAIN / ACCENT". */}
          {/* Sentence case like every other heading in the reel (it alone stayed in the script's capitals). */}
          {splitDots(v.title).map((part, i) => (
            <span key={i} className="block">
              {sentenceCase(part)}
            </span>
          ))}
        </motion.div>
      )}
      {hero ? (
        <>
          {/* The colour this beat is about: a big tile that wipes up into place */}
          <motion.div
            initial={reduce ? false : { clipPath: "inset(100% 0 0 0)", scale: 0.92 }}
            animate={{ clipPath: "inset(0% 0 0 0)", scale: 1 }}
            transition={{ duration: 0.55, ease: [0.2, 0.9, 0.2, 1] }}
            className="relative w-full"
            style={{ aspectRatio: "1 / 0.78", background: hero.hex, boxShadow: "0 24px 60px rgba(0,0,0,.45), inset 0 0 0 2px rgba(255,255,255,.14)", borderRadius: 18 }}
          >
            <div className="absolute inset-x-[6cqw] bottom-[6cqw]" style={{ color: ink(hero.hex) }}>
              <motion.div initial={reduce ? false : { y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35, ...SPRING }} className="font-display leading-none break-words" style={{ fontSize: fitCqw(hero.name, 54, 13, 74) }}>
                {hero.name}
              </motion.div>
              <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 0.85 }} transition={{ delay: 0.55 }} className="mt-[2cqw] font-mono" style={{ fontSize: "min(20px, 5cqw)" }}>
                {hero.hex.toUpperCase()}
              </motion.div>
              {/* The colour's job on its own line in plain type ("#D3F05A · the main" / "accent" wrapped in mono). */}
              {hero.note && (
                <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 0.9 }} transition={{ delay: 0.65 }} className="mt-[1cqw] font-hook font-bold leading-tight" style={{ fontSize: "min(22px, 5.5cqw)" }}>
                  {sentenceCase(hero.note)}
                </motion.div>
              )}
            </div>
          </motion.div>
          {v.colors.length > 1 && (
            <div className="mt-[4cqw] flex w-full justify-center gap-[2cqw]">
              {v.colors.map((c, i) => (
                <motion.div key={i} {...deal(i)} className="flex-1" style={{ maxWidth: "12cqw", aspectRatio: "1", background: c.hex, borderRadius: 8, opacity: i === v.focus ? 1 : 0.45, outline: i === v.focus ? "3px solid #fff" : "1px solid rgba(255,255,255,.15)", outlineOffset: 2 }} />
              ))}
            </div>
          )}
        </>
      ) : (
        // Every colour, dealt onto the screen one after another (two colours get tall chips: as 3.2:1 bars they sat
        // small in half an empty stage)
        <div className={`grid w-full gap-[2.5cqw] ${v.colors.length <= 3 ? "grid-cols-1" : v.colors.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
          {v.colors.map((c, i) => (
            <motion.div key={i} {...deal(i)} className="relative overflow-hidden" style={{ background: c.hex, borderRadius: 12, aspectRatio: v.colors.length <= 2 ? "1.8 / 1" : v.colors.length === 3 ? "3.2 / 1" : "1 / 1.05", boxShadow: "0 10px 26px rgba(0,0,0,.35), inset 0 0 0 1.5px rgba(255,255,255,.14)" }}>
              <div className="absolute inset-x-[3cqw] bottom-[2.5cqw]" style={{ color: ink(c.hex) }}>
                {/* Each name fits its own chip: a long one ("Ultramarine"-length) in a small chip of a six-colour grid ran
                    past the chip's edge and was cut off. */}
                <div className="font-display leading-none break-words" style={{ fontSize: v.colors.length <= 2 ? fitCqw(c.name, 40, 10, 80) : v.colors.length === 3 ? fitCqw(c.name, 30, 7.5, 80) : v.colors.length === 4 ? fitCqw(c.name, 26, 6.6, 36) : fitCqw(c.name, 19, 4.8, 22) }}>
                  {c.name}
                </div>
                <div className="mt-[1cqw] font-mono opacity-80" style={{ fontSize: v.colors.length <= 2 ? "min(18px, 4.5cqw)" : v.colors.length === 3 ? "min(15px, 3.8cqw)" : v.colors.length === 4 ? "min(14px, 3.6cqw)" : "min(12px, 3.1cqw)" }}>
                  {c.hex.toUpperCase()}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CompareVisual({ v, progress, timing }: { v: Extract<Visual, { type: "compare" }>; progress: number; timing?: WordTiming }) {
  const reduce = useReducedMotion();
  // The good side comes in as the voice names it.
  const showGood = progress >= cueOf(timing, v.good.title, 0.42) - 0.01;
  const card = (good: boolean) => {
    const side = good ? v.good : v.bad;
    const col = good ? "#3fd27e" : "#ff5a52";
    return (
      <div className="w-full p-[5cqw]" style={{ background: "rgba(10,14,12,.82)", border: `3px solid ${col}`, borderRadius: 24, boxShadow: "0 14px 34px rgba(0,0,0,.4)" }}>
        <div className="flex items-center gap-[3cqw]">
          <span className="flex shrink-0 items-center justify-center rounded-full font-display text-[#0b0f0d]" style={{ width: "10cqw", height: "10cqw", background: col, fontSize: "min(26px, 6.5cqw)" }}>
            {good ? "✓" : "✗"}
          </span>
          <span className="min-w-0 break-words font-display leading-[1.05] [text-wrap:balance]" style={{ color: col, fontSize: fitCqw(sentenceCase(side.title), side.title.length > 14 ? 28 : 34, side.title.length > 14 ? 7 : 8.5, 66) }}>
            {sentenceCase(side.title)}
          </span>
        </div>
        <ul className="mt-[3.5cqw] space-y-[2cqw]">
          {side.points.map((p, i) => (
            <li key={i} className="flex items-start gap-[2.4cqw] font-hook font-bold leading-snug" style={{ fontSize: "min(23px, 6cqw)", color: good ? "#fff" : "rgba(255,255,255,.62)" }}>
              {/* A small mark per point instead of a strike-through, which made the "don't" side hard to read. */}
              <span className="mt-[0.15em] shrink-0 font-display" style={{ color: col, fontSize: "0.9em" }} aria-hidden>
                {good ? "✓" : "✗"}
              </span>
              <span className="min-w-0 break-words">{p}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };
  return (
    <div className="flex w-full flex-col gap-[4cqw] px-[2cqw]" data-testid="compare">
      <motion.div initial={reduce ? false : { x: -30, opacity: 0 }} animate={reduce ? undefined : { x: [-30, 0, -6, 6, -3, 0], opacity: 1 }} transition={{ duration: 0.6 }}>
        {card(false)}
      </motion.div>
      <motion.div initial={false} animate={showGood ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 30, scale: 0.9 }} transition={SPRING}>
        {card(true)}
      </motion.div>
    </div>
  );
}

const FAMILY: Record<Extract<Visual, { type: "specimen" }>["style"], string> = {
  display: "var(--font-display)",
  serif: "Georgia, 'Times New Roman', serif",
  sans: "var(--font-ui)",
  mono: "var(--font-numeric), ui-monospace, monospace",
  handwritten: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
};

export function SpecimenVisual({ v, progress, timing }: { v: Extract<Visual, { type: "specimen" }>; progress: number; timing?: WordTiming }) {
  const reduce = useReducedMotion();
  // Readable on the very first frame: every letter is there, faint, and they light up left to right in under half
  // a second (an empty first frame with just a caret looked broken).
  const per = Math.min(0.03, 0.4 / Math.max(1, v.text.length));
  return (
    <div className="flex w-full flex-col items-center px-[7cqw] text-center" data-testid="specimen">
      <motion.span initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} className="max-w-full rounded-full text-balance text-center font-hook font-extrabold uppercase leading-tight tracking-[0.08em]" style={{ background: "var(--thread)", color: "#0b0f0d", padding: "0.4em 1em", fontSize: "min(17px, 4.4cqw)" }}>
        {v.label}
      </motion.span>
      <div className="mt-[6cqw] max-w-full break-words leading-[1.05] text-white" style={{ fontFamily: FAMILY[v.style], fontSize: fitCqw(v.text, v.text.length > 24 ? 40 : 60, v.text.length > 24 ? 10 : 15, 84, v.style === "mono" ? 1.15 : v.style === "display" ? 1 : 1.1), fontWeight: v.style === "display" ? 800 : 600, textShadow: "0 4px 18px rgba(0,0,0,.4)" }}>
        {[...v.text].map((ch, i) => (
          <motion.span key={i} initial={reduce ? false : { opacity: 0.18 }} animate={{ opacity: 1 }} transition={{ delay: i * per, duration: 0.12 }}>
            {ch}
          </motion.span>
        ))}
        <span aria-hidden className="ml-[0.05em] inline-block w-[0.06em] translate-y-[0.1em] bg-[var(--thread)]" style={{ height: "0.9em", opacity: Math.floor(progress * 8) % 2 ? 1 : 0.2 }} />
      </div>
      {v.note && (
        <motion.div initial={false} animate={progress >= cueOf(timing, v.note, 0.5) - 0.01 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }} className="mt-[5cqw] font-hook font-bold text-white/80" style={{ fontSize: "min(22px, 5.6cqw)" }}>
          {sentenceCase(v.note)}
        </motion.div>
      )}
    </div>
  );
}

/** Fonts shown in their own look, side by side: a big "Aa", the name set in it, and its job. */
export function TypesetVisual({ v }: { v: Extract<Visual, { type: "typeset" }> }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex w-full flex-col items-stretch gap-[3.5cqw] px-[2cqw]" data-testid="typeset">
      {v.title && (
        <div className="mb-[1cqw] text-center font-display leading-[1.05] text-white" style={{ fontSize: "min(32px, 8cqw)" }}>
          {sentenceCase(v.title)}
        </div>
      )}
      {v.items.map((it, i) => (
        <motion.div
          key={i}
          initial={reduce ? false : { x: i % 2 ? 40 : -40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ ...SPRING, delay: 0.1 + i * 0.25 }}
          className="flex items-center gap-[4cqw] p-[4cqw]"
          style={{ background: "rgba(10,14,12,.78)", border: "1.5px solid rgba(255,255,255,.14)", borderRadius: 22 }}
        >
          <span className="shrink-0 leading-none text-[var(--thread)]" style={{ fontFamily: FAMILY[it.style], fontSize: "min(56px, 14cqw)", fontWeight: it.style === "display" ? 800 : 600 }}>
            Aa
          </span>
          <span className="min-w-0">
            <span className="block leading-tight text-white" style={{ fontFamily: FAMILY[it.style], fontSize: "min(26px, 6.5cqw)", fontWeight: it.style === "display" ? 800 : 600 }}>
              {it.name}
            </span>
            <span className="mt-[1cqw] block font-hook font-bold text-white/75" style={{ fontSize: "min(19px, 4.9cqw)" }}>
              {sentenceCase(it.role)}
            </span>
          </span>
        </motion.div>
      ))}
    </div>
  );
}
