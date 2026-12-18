"use client";

import { ArrowRight, Check, ChevronUp, X } from "lucide-react";
import { MotionConfigContext, animate, motion, useReducedMotion } from "motion/react";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { COLOR_VAR } from "@/lib/markup";
import { quizRing } from "@/lib/quiz-wait";
import type { HighlightColor, Mood, ReelScript, SceneSpec, Visual } from "@/lib/schema";
import { DIAGRAM_TYPES } from "@/lib/schema";
import { DiagramStage } from "./diagrams";
import { QuizWaitBar } from "./quiz-wait-bar";
import { useFitText } from "./fit-text";
import { useLoop, useReelLive } from "./reel-live";
import { MarkedText } from "../ui/marked-text";
import { CrowdCanvas } from "./crowd-canvas";
import { stripMarkup } from "@/lib/markup";
import { HookScene } from "./hook-scene";
import { ReelIcon } from "./icon";
import { countable, cueOf, cuePassed, cueTimes, currentCue, fitWord, flagOf, glue, isNumber, namesAny, playerWords, reelLang, sentenceCase, splitDots, wordEm, type PlayerLang, type PlayerWords, type WordTiming } from "./text";
import { QUIZ_WAIT_MS, type QuizState } from "./use-playback";
import { whyLabel, type Why } from "../engagement/quiz-why";

// The motion graphics drawn inside a reel's frame. Everything reads the reel's own --thread accent
// (set on the frame), sits on the flat tinted backdrop, and uses solid, rounded, bordered panels.

const ease = [0.22, 1, 0.36, 1] as const;
const TEXT_SHADOW = { textShadow: "0 2px 0 rgba(0,0,0,.45)" };
const glass = "rounded-[16px] border border-white/[0.16] bg-[#0a100e]/[0.9] backdrop-blur-[2px]";

/** A visual that uses the same icon twice (rivers and streams both as waves) shows numbers instead: the same picture
 * on two rows said nothing. */
function dupIcons(items: { icon: string }[]) {
  return new Set(items.map((it) => it.icon)).size < items.length;
}

function colorOf(c: HighlightColor | undefined) {
  return COLOR_VAR[c ?? "primary"];
}

// Hyphenated words stay whole ("Oxygen-rich" broke as "Oxygen-" / "rich water" in big type): a non-breaking hyphen.
const sentence = (t: string) => sentenceCase(t).replace(/(\p{L})-(\p{L})/gu, "$1\u2011$2");

/** How long a figure takes to count up (s): it starts this long before the voice says it, so it lands on the word. */
const COUNT_S = 0.9;

/**
 * When a figure starts counting: `COUNT_S` before the voice says it (0..1 of the clip), so the count lands on the
 * spoken number; null when the line never says it (or there are no word times), and the figure just shows.
 */
function countStart(timing: WordTiming | undefined, figure: string): number | null {
  // The whole figure ("300 million tonnes") or, when the line words its unit differently ("7.2 HRS" read as
  // "7.2 hours"), the number itself.
  const num = figure.match(/\S*\d\S*/)?.[0];
  let cue = cueOf(timing, figure, -1);
  if (cue < 0 && num && num !== figure) cue = cueOf(timing, num, -1);
  if (cue < 0) return null;
  return Math.max(0, cue - (timing?.duration ? COUNT_S / timing.duration : 0));
}

/** Whether a count due at `start` has begun by `progress` (null stays null: nothing to time it by). */
const goAt = (start: number | null, progress: number) => (start === null ? null : progress >= start);

/**
 * "60 mph", "62%", "$4.2B", "1,200": the number counts up from zero, timed to land as the voice says it (`go` turns
 * true at countStart), the rest of the text stays put. It used to count the moment the picture came up, seconds
 * before the voice got to the number. Years ("1969"), the held first frame (everything still), reduced motion and a
 * figure the line never says show the number as it is.
 */
function CountUp({ text, go }: { text: string; /** Count now; null: no cue, show the figure as it is. */ go: boolean | null }) {
  // Dates, ranges and ratios ("2 Feb 1850", "10–20%") show as they are: only a lone figure counts (see countable).
  const fig = countable(text);
  const still = useContext(MotionConfigContext).reducedMotion === "always";
  const reduce = useReducedMotion();
  const target = fig?.value ?? 0;
  const counts = Boolean(fig) && !still && !reduce && go !== null;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!counts || !go) return;
    const c = animate(0, target, { duration: COUNT_S, ease: [0.2, 0.8, 0.2, 1], onUpdate: setN });
    return () => {
      c.stop();
      setN(0);
    };
  }, [counts, go, target]);
  if (!fig || !counts) return <>{text}</>;
  const body = n.toLocaleString("en-US", { minimumFractionDigits: fig.decimals, maximumFractionDigits: fig.decimals, useGrouping: fig.grouped });
  return (
    // The finished figure, unseen, holds the width the whole time: counting up from "0" the line grew digit by digit,
    // so its fit was measured on a short number and the full one ran past the frame (and the label under it shifted).
    <span className="inline-grid justify-items-center">
      <span aria-hidden className="invisible [grid-area:1/1]">{text}</span>
      {/* Dimmed at zero until the voice gets near the number. */}
      <span className="[grid-area:1/1] transition-opacity duration-200" style={{ opacity: go ? 1 : 0.45 }}>
        {fig.pre}
        {/* A decimal comma ("1,5 V") stays a comma on its way up. */}
        <span className="tabular-nums">{fig.comma ? body.replace(".", ",") : body}</span>
        {fig.post}
      </span>
    </span>
  );
}

/** A line of big type that shrinks to fit the width it has (see useFitText); `max` is its size when there is room. */
function FitSpan({ max, className, style, children, fitKey }: { max: number; className?: string; style?: React.CSSProperties; children: React.ReactNode; fitKey: unknown }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFitText(ref, max, fitKey);
  return (
    <span ref={ref} className={className} style={{ ...style, fontSize: max }}>
      {children}
    </span>
  );
}

function Tile({ name, size = 28, on = true, delay = 0, box = 56 }: { name: string; size?: number; on?: boolean; delay?: number; box?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.45, ease, delay }}
      className="flex shrink-0 items-center justify-center"
      style={{ width: box, height: box, color: on ? "var(--thread)" : "rgba(255,255,255,.6)" }}
    >
      <ReelIcon name={name} size={size} strokeWidth={1.75} />
    </motion.div>
  );
}

function HookVisual({ v, pulse, progress }: { v: Extract<Visual, { type: "hook" }>; pulse: number; progress: number }) {
  return <HookScene icon={v.icon} tag={v.tag} color={colorOf(v.color)} pulse={pulse} progress={progress} />;
}

function BigWordVisual({ v }: { v: Extract<Visual, { type: "bigword" }> }) {
  const c = colorOf(v.color);
  const parts = splitDots(v.word).map(sentence);
  const subs = splitDots(v.sub);
  // "POT · SPOON" / "population · sample": a stacked pair, each word with its own line under it.
  if (parts.length > 1 && subs.length === parts.length) {
    return (
      <div className="relative flex w-full flex-col items-stretch gap-3 px-1">
        {parts.map((p, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: i % 2 ? 24 : -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease, delay: i * 0.22 }}
            // The word, then its line under it: side by side, the line got what was left of the row and wrapped at
            // 18px into a two-line scrap squeezed against the edge ("you pull it" / "out").
            className={`flex flex-col gap-1.5 px-5 py-4 ${glass}`}
          >
            <FitSpan max={fitWord(parts, 240, 58)} fitKey={p} className="block font-hook font-extrabold leading-none tracking-[-0.035em]" style={{ color: c }}>
              {p}
            </FitSpan>
            <span className="text-[19px] font-semibold leading-snug text-white/85 [text-wrap:balance]">{glue(sentence(subs[i]))}</span>
          </motion.div>
        ))}
      </div>
    );
  }
  return <BigWordLine word={parts.join(" ")} subs={subs} sub={v.sub} c={c} />;
}

function BigWordLine({ word, subs, sub, c }: { word: string; subs: string[]; sub: string; c: string }) {
  const long = word.length > 10;
  // Shrinks with the frame width (the reel root is a size container) as a first guess, then to what the longest word
  // measures, so long words never clip on phones.
  const size = `min(${long ? 48 : 68}px, ${(135 / Math.max(4, word.length)).toFixed(1)}cqw)`;
  const ref = useRef<HTMLDivElement>(null);
  useFitText(ref, size, word);
  return (
    <div className="relative flex flex-col items-center px-6 text-center">
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 16, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease }}
        className="relative w-full font-hook font-extrabold leading-[0.95] tracking-[-0.035em]"
        style={{ color: c, fontSize: size, ...TEXT_SHADOW }}
      >
        {/* A highlighter stroke swiping in under the word just after it lands, under each line of it: one bar behind
            the whole block ran the width of the stage behind a word set on two lines, poking out beside the short one. */}
        <motion.span
          className="px-[0.05em]"
          style={{
            backgroundImage: "linear-gradient(transparent 58%, color-mix(in srgb, var(--thread) 30%, transparent) 58%, color-mix(in srgb, var(--thread) 30%, transparent) 94%, transparent 94%)",
            backgroundRepeat: "no-repeat",
            boxDecorationBreak: "clone",
            WebkitBoxDecorationBreak: "clone",
          }}
          initial={{ backgroundSize: "0% 100%" }}
          animate={{ backgroundSize: "100% 100%" }}
          transition={{ delay: 0.35, duration: 0.45, ease }}
        >
          {word}
        </motion.span>
      </motion.div>
      {/* No sub, no pill (an empty glass box sat under the word when the normalizer dropped an echoed sub). */}
      {subs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className={`relative mt-5 max-w-[300px] rounded-[18px] px-4 py-2 text-[19px] font-semibold leading-snug text-white [text-wrap:balance] ${glass}`}
        >
          {/* "…bees are honey bees" carries on the big word's sentence, so it stays lower case. */}
          {glue(sub.trim().startsWith("…") ? sentence(subs.join(", ")).replace(/^…(\p{Lu})/u, (_, l: string) => `…${l.toLowerCase()}`) : sentence(subs.join(", ")))}
        </motion.div>
      )}
    </div>
  );
}

/**
 * A ring rippling out, again and again, from whatever the voice is on right now (a step, a row, a badge). Not on
 * the held first frame (nothing moves there).
 */
function Ping({ shape = "rounded-full" }: { shape?: string }) {
  const still = useContext(MotionConfigContext).reducedMotion === "always";
  const reduce = useReducedMotion();
  if (still || reduce) return null;
  return (
    <motion.span
      aria-hidden
      className={`pointer-events-none absolute inset-0 ${shape}`}
      style={{ boxShadow: "0 0 0 3px var(--thread)" }}
      initial={{ scale: 1, opacity: 0.75 }}
      animate={{ scale: 1.5, opacity: 0 }}
      transition={{ duration: 1.15, repeat: Infinity, ease: "easeOut" }}
    />
  );
}

function SplitVisual({ v, progress, timing }: { v: Extract<Visual, { type: "split" }>; progress: number; timing?: WordTiming }) {
  const figures = isNumber(v.left.title) && isNumber(v.right.title);
  // Words always stack as two full-width rows, big: side by side, each card got ~110px beside the action rail, so
  // titles sat at 24px in two small boxes with most of the frame empty above and below them.
  const badge = (vertical: boolean) => (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ delay: 0.2, duration: 0.4, ease }}
      className="absolute left-1/2 top-1/2 z-10 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] font-hook text-[15px] font-extrabold text-[#08110e]"
      style={{ background: "var(--thread)", borderColor: "var(--paper)" }}
    >
      {v.mode === "vs" ? "vs" : <ArrowRight size={20} strokeWidth={2.5} className={vertical ? "rotate-90" : undefined} />}
    </motion.div>
  );
  if (!figures) {
    // A smaller icon disc leaves the titles more of the row (a long one, "Dauerstress", shrank both to ~20px).
    const title = fitWord([sentence(v.left.title), sentence(v.right.title)], 262 - 32 - 52 - 14, 34);
    // Two solid colour blocks, not two bordered cards: the "before" (or first side) muted, the "after" (or second
    // side) in the reel's colour with dark type, so the change reads at a glance.
    const row = (s: typeof v.left, i: number) => (
      <motion.div
        key={i}
        initial={{ opacity: 0, y: i === 0 ? -18 : 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: i * 0.3, duration: 0.55, ease }}
        className="flex w-full items-center gap-3.5 rounded-[26px] px-4 py-6"
        style={{ background: i === 1 ? "var(--thread)" : "#1c2622", color: i === 1 ? "#08110e" : "#fff" }}
      >
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full" style={{ background: i === 1 ? "#08110e" : "rgba(255,255,255,0.12)", color: i === 1 ? "var(--thread)" : "#fff" }}>
          <ReelIcon name={s.icon} size={27} strokeWidth={2} />
        </span>
        {/* Takes the rest of the row, so the title's fit is measured against the room there is, not its own width. */}
        <div className="min-w-0 flex-1">
          <FitSpan max={title} fitKey={s.title} className={`block font-hook font-extrabold leading-[1.05] tracking-[-0.02em] ${i === 0 && v.mode === "to" ? "opacity-80" : ""}`}>
            {sentence(s.title)}
          </FitSpan>
          {s.sub.trim() && !echoes(s.sub, s.title) && <div className="mt-1 text-[18px] font-medium leading-snug [text-wrap:balance]" style={{ opacity: 0.8 }}>{glue(sentence(s.sub))}</div>}
        </div>
      </motion.div>
    );
    // The badge sits in the flow between the rows: centred on the container, it landed on the taller row's title.
    return (
      <div className="relative flex w-full flex-col items-center gap-2 px-1">
        {row(v.left, 0)}
        <div className="relative h-12 w-12">{badge(true)}</div>
        {row(v.right, 1)}
      </div>
    );
  }
  // Two figures stack, one above the other, in the same two solid blocks as a split of words (the "before" muted, the
  // "after" in the reel's colour), with the badge in the flow between them: centred on the stack it sat across the
  // edges of both cards. The figures are the picture (a clock and a calendar beside "22%" and "62%" were filler).
  // A figure never wraps, so it is measured whole: sized by its longest word, "1.5 billion" ran past its block.
  const fig = Math.max(15, Math.min(76, Math.floor((262 - 40) / Math.max(1.2, wordEm(sentence(v.left.title)), wordEm(sentence(v.right.title))))));
  const side = (s: typeof v.left, i: number) => (
    <motion.div
      key={i}
      initial={{ opacity: 0, y: i === 0 ? -18 : 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: i * 0.3, duration: 0.55, ease }}
      className="flex w-full min-w-0 flex-col items-center justify-center rounded-[26px] px-5 py-5 text-center"
      style={{ background: i === 1 ? "var(--thread)" : "#1c2622", color: i === 1 ? "#08110e" : "#fff" }}
    >
      {/* As big as the wider figure fits its block: a floor of 48 px pushed a long figure ("$1,000,000") past the edges of
          its coloured block. */}
      <FitSpan max={fig} fitKey={s.title} className="block w-full whitespace-nowrap font-hook font-extrabold leading-none tracking-[-0.035em]">
        <CountUp text={sentence(s.title)} go={goAt(countStart(timing, s.title), progress)} />
      </FitSpan>
      {s.sub.trim() && <div className="mt-2 text-[18px] font-medium leading-snug [text-wrap:balance]" style={{ opacity: 0.8 }}>{glue(sentence(s.sub))}</div>}
    </motion.div>
  );
  return (
    <div className="relative flex w-full flex-col items-center gap-2 px-1">
      {side(v.left, 0)}
      <div className="relative h-12 w-12">{badge(true)}</div>
      {side(v.right, 1)}
    </div>
  );
}

function FlowVisual({ v, progress, say, timing, words }: { v: Extract<Visual, { type: "flow" }>; progress: number; say?: string; timing?: WordTiming; words: PlayerWords }) {
  const n = v.steps.length;
  // A step lights as the voice says its title (by the word's own time), not on a fixed clock. Step 1 waits too: it
  // was forced on from the first frame, often seconds before the voice got to it.
  const cues = cueTimes(say, v.steps.map((s) => s.title), timing);
  // Up to the step being said now (by cue time, not by how many cues have passed: the voice may name them out of order).
  const shown = currentCue(cues, progress) + 1;
  const big = n <= 3;
  // Measured as shown (sentence case): sizes come from letter widths, and capitals are wider.
  const title = fitWord(v.steps.map((s) => sentence(s.title)), 262 - 24 - (big ? 56 : 46) - 16, big ? 30 : 23);
  // A timeline, not a stack of cards: numbered dots on a line that fills in as the steps are reached.
  return (
    <div className="relative flex w-full flex-col items-stretch px-2" data-testid="flow">
      {v.steps.map((s, i) => {
        const on = i < shown;
        const now = i === shown - 1;
        const dot = big ? 56 : 46;
        const sub = s.sub.trim() && !echoes(s.sub, s.title) && !v.steps.some((o, j) => j < i && (echoes(s.sub, o.sub) || echoes(s.sub, o.title))) ? s.sub : "";
        return (
          <div key={i} className="relative flex items-stretch gap-4">
            <div className="relative flex w-[56px] shrink-0 flex-col items-center">
              {i > 0 && <span className="absolute -top-1 h-[calc(50%-24px)] w-[4px] rounded-full" style={{ background: on ? "var(--thread)" : "rgba(255,255,255,.16)" }} />}
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: now ? 1.08 : 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20, delay: i * 0.08 }}
                className="relative z-10 my-auto flex items-center justify-center rounded-full font-hook text-[22px] font-extrabold"
                style={{ width: dot, height: dot, background: on ? "var(--thread)" : "#141c19", color: on ? "#08110e" : "rgba(255,255,255,.6)", boxShadow: now ? "0 0 0 6px color-mix(in srgb, var(--thread) 25%, transparent)" : "inset 0 0 0 2px rgba(255,255,255,.14)" }}
              >
                {now && <Ping />}
                {on ? <ReelIcon name={s.icon} size={big ? 26 : 22} strokeWidth={2.2} /> : i + 1}
              </motion.span>
              {i < n - 1 && <span className="absolute -bottom-1 h-[calc(50%-24px)] w-[4px] rounded-full" style={{ background: i + 1 < shown ? "var(--thread)" : "rgba(255,255,255,.16)" }} />}
            </div>
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: on ? 1 : 0.45, x: 0 }}
              transition={{ duration: 0.45, ease, delay: i * 0.05 }}
              className={`min-w-0 flex-1 ${big ? "py-4" : "py-2.5"}`}
            >
              <div className="text-[13px] font-bold uppercase tracking-[0.1em]" style={{ color: on ? "var(--thread)" : "rgba(255,255,255,.5)" }}>{words.step} {i + 1}</div>
              <div className="font-hook font-extrabold leading-[1.05] tracking-[-0.02em] text-white" style={{ fontSize: title }}>{sentence(s.title)}</div>
              {sub && <div className={`mt-1 leading-snug text-white/80 ${big ? "text-[18px]" : "text-[15px]"}`}>{glue(sentence(sub))}</div>}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

/** True when a subtitle only repeats its title or another line ("Shape changes" / "Also changes shape"). */
function echoes(a: string, b: string) {
  // Any language's letters: accented words used to split at the accent into scraps ("energía" as "energ").
  const words = (x: string) => new Set(x.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !["the", "and", "also", "with", "for", "its"].includes(w)));
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return false;
  let same = 0;
  for (const w of A) if (B.has(w) || B.has(w.replace(/s$/, "")) || B.has(`${w}s`)) same++;
  return same / A.size >= 0.6;
}

/** "PAPER · background": the name on its own line and its job under it, instead of one line broken at the dot. */
function ItemLabel({ label, size = 21 }: { label: string; size?: number }) {
  // "Q3 FY26: THIS QUARTER" and "Telos: the goal" read like "PAPER · background": a short name, then its job.
  const colon = /^([^:]{1,18}):\s+(.+)$/.exec(label);
  const [name, ...rest] = colon && !/^\d+$/.test(colon[1].trim()) ? [colon[1], colon[2]] : splitDots(label);
  return (
    <span className="flex min-w-0 flex-col">
      <span className="font-hook font-extrabold leading-[1.05] tracking-[-0.02em] text-white" style={{ fontSize: size }}>{sentence(rest.length ? name : label)}</span>
      {rest.length > 0 && <span className="mt-1 font-medium leading-tight text-white/70" style={{ fontSize: Math.max(15, Math.round(size * 0.7)) }}>{sentence(rest.join(", "))}</span>}
    </span>
  );
}

/** An item's picture: its colour chip, its country's flag, or its icon on an accent tile. */
function ItemTile({ icon, label, color, box, lit, num }: { icon: string; label: string; color: string; box: number; lit: boolean; /** Shown instead of the icon when the visual repeats icons. */ num?: number }) {
  const flag = flagOf(label);
  if (color) return <span className="shrink-0 rounded-[10px]" style={{ width: box, height: box, background: color, boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.16)" }} />;
  return (
    <span
      className="relative flex shrink-0 items-center justify-center rounded-[14px] transition-colors duration-300"
      style={{ width: box, height: box, background: flag ? "transparent" : lit ? "var(--thread)" : "color-mix(in srgb, var(--thread) 16%, transparent)", color: lit ? "#08110e" : "var(--thread)" }}
    >
      {lit && !flag && <Ping shape="rounded-[14px]" />}
      {flag ? <span style={{ fontSize: box * 0.82, lineHeight: 1 }}>{flag}</span> : num ? <span className="font-hook font-extrabold" style={{ fontSize: Math.round(box * 0.42) }}>{num}</span> : <ReelIcon name={icon} size={Math.round(box * 0.5)} strokeWidth={2} />}
    </span>
  );
}

/**
 * A list is the beat's content, so every item is on screen from the first frame, big, filling the stage; the one
 * the voice is saying lights up as it is said. (It used to reveal one item at a time on a fixed clock with a "1 of
 * 3" counter: a mostly empty dark box reading "The allies · France" while the caption said "France,".)
 */
function ListVisual({ v, progress, say, timing }: { v: Extract<Visual, { type: "list" }>; progress: number; say?: string; timing?: WordTiming }) {
  const n = v.items.length;
  const labels = v.items.map((it) => it.label);
  // A line that names none of the rows has nothing to follow: every row is lit at once, none singled out.
  const follows = namesAny(say, labels);
  const cues = cueTimes(say, labels, timing);
  // The row being said now, and which rows have been said: by each row's own cue, in whatever order the voice names them.
  const current = follows ? currentCue(cues, progress) : -1;
  const saidRow = (i: number) => !follows || cuePassed(cues, progress, i);
  const box = n <= 3 ? 60 : n === 4 ? 52 : 46;
  // Big, but a long word ("Stratified", "Assassination") never runs past its card: the row's text room decides.
  const size = fitWord(v.items.map((it) => sentence(splitDots(it.label)[0] ?? it.label)), 262 - (n <= 3 ? 32 : 28) - box - 16, n <= 3 ? 30 : n === 4 ? 25 : 22);
  // One panel with a coloured header and divided rows (a cheat sheet), not a stack of separate cards.
  return (
    <div className="w-full px-1" data-testid="list">
      <div className="overflow-hidden rounded-[26px] bg-[#0a100e]/[0.95] shadow-[0_16px_40px_rgba(0,0,0,0.4)]" style={{ boxShadow: "inset 0 0 0 2px color-mix(in srgb, var(--thread) 40%, transparent), 0 16px 40px rgba(0,0,0,.4)" }}>
        {v.title && (
          // Sentence case, on one line: in spaced capitals a three-word title ("FREE RESPONSE CHECK") broke onto two.
          <div className="flex items-center gap-2 px-5 py-3 font-hook font-extrabold leading-tight tracking-[-0.01em] text-[#08110e]" style={{ background: "var(--thread)", fontSize: v.title.length > 22 ? 17 : 20 }}>
            {sentence(v.title)}
          </div>
        )}
        {v.items.map((it, i) => {
          const now = follows && i === current;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: saidRow(i) ? 1 : 0.55, x: 0 }}
              transition={{ duration: 0.4, ease, delay: progress < 0.05 ? i * 0.08 : 0 }}
              className={`relative flex items-center gap-4 ${n <= 3 ? "px-5 py-4" : "px-4 py-3"} ${i > 0 ? "border-t border-white/[0.08]" : ""}`}
              style={{ background: now ? "color-mix(in srgb, var(--thread) 12%, transparent)" : undefined }}
            >
              {now && <span className="absolute inset-y-2 left-0 w-[5px] rounded-r-full" style={{ background: "var(--thread)" }} />}
              <ItemTile icon={it.icon} label={it.label} color={it.color} box={box} lit={now} num={dupIcons(v.items) ? i + 1 : undefined} />
              <ItemLabel label={it.label} size={size} />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function IconsVisual({ v, progress, say, timing }: { v: Extract<Visual, { type: "icons" }>; progress: number; say?: string; timing?: WordTiming }) {
  const many = v.items.length > 2;
  // A chain (arrow) ends on its result, which stays lit. Items side by side ("school, bullying, money") are equals: each
  // lights as the voice says it, instead of the last one glowing as if it were the answer.
  const labels = v.items.map((it) => it.label);
  const cues = cueTimes(say, labels, timing);
  // The item being said now, by its own cue: the voice may name items out of order ("Inside a Hollow, you meet
  // Ethereals" over [Ethereals, Hollows] lit Ethereals on "Hollow" when this counted passed cues).
  const current = currentCue(cues, progress);
  // Equals the line never names: none singled out (the clock lit one while the voice talked about something else).
  const hot = (i: number) => (v.arrow ? i === v.items.length - 1 : namesAny(say, labels) && i === current);
  // Words, not colour chips: one item per row, big, with the arrow pointing down. Side by side, each label got
  // 130px ("f of x near" / "7" broken over two lines at 18px) in a row a third of the stage tall.
  // Two rows get bigger type and taller cards (they sat at 28px with half the stage empty below them).
  const room = 262 - 32 - (v.items.length <= 2 ? 64 : 56) - 16;
  const wordSize = fitWord(v.items.map((it) => sentence(it.label)), room, v.items.length <= 2 ? 34 : 28);
  // A little formula or figure stays on one line ("f(x) = 7", "25,000 km"), sized so the whole of it fits; a label with
  // words around its number ("Opened: 2019") wraps like any other (kept whole, it ran past the row and shrank the
  // whole visual to fit).
  const whole = (l: string) => l.length <= 16 && (/[=→<>^√()]/.test(l) || (/[0-9]/.test(l) && l.replace(/[^\p{L}]/gu, "").length <= 4));
  // One long word ("Interconnectedness"-length, common in Slovak, Dutch or German) beside the badge shrank every label
  // to 15 px next to a big empty disc: then each label goes under its badge, centred, with the whole width to itself.
  const stacked = wordSize < 22;
  const stackSize = fitWord(v.items.map((it) => sentence(it.label)), 262 - 16, v.items.length <= 2 ? 34 : 28);
  // Big round badges with the words beside them and a dotted line between: no cards (lists and steps have those).
  if (!v.items.some((it) => it.color))
    return (
      <div className="relative flex w-full flex-col items-stretch px-2" data-testid="icons">
        {v.items.map((it, i) => {
          const last = hot(i);
          const disc = v.items.length <= 2 ? 84 : 70;
          return (
            <div key={i} className={`flex flex-col ${stacked ? "items-center" : "items-stretch"}`}>
              {/* A chain gets an arrow pointing on to the next item (a dotted line alone had no direction); equals just
                  get a gap (a line between them read as a sequence they aren't). */}
              {i > 0 &&
                (v.arrow ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.45 - 0.15 }} className="flex h-11 flex-col items-center" style={{ width: disc }}>
                    <span className="w-0 flex-1 border-l-[4px] border-dotted" style={{ borderColor: "var(--thread)" }} />
                    <ChevronUp size={22} strokeWidth={3} className="-mt-2.5 rotate-180" style={{ color: "var(--thread)" }} />
                  </motion.div>
                ) : (
                  <div className="h-4" />
                ))}
              <motion.div initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.45, duration: 0.45, ease }} className={stacked ? "flex flex-col items-center gap-2 text-center" : "flex items-center gap-4"}>
                <motion.span
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 16, delay: i * 0.45 }}
                  className="relative flex shrink-0 items-center justify-center rounded-full"
                  style={{ width: disc, height: disc, background: last ? "var(--thread)" : "rgba(255,255,255,0.1)", color: last ? "#08110e" : "var(--thread)", boxShadow: last ? "0 0 0 8px color-mix(in srgb, var(--thread) 18%, transparent)" : "inset 0 0 0 2px rgba(255,255,255,.16)" }}
                >
                  {last && <Ping />}
                  {dupIcons(v.items) ? <span className="font-hook font-extrabold" style={{ fontSize: Math.round(disc * 0.4) }}>{i + 1}</span> : <ReelIcon name={it.icon} size={Math.round(disc * 0.46)} strokeWidth={2} />}
                </motion.span>
                <span className={`min-w-0 font-hook font-extrabold leading-[1.08] tracking-[-0.02em] ${whole(it.label) ? "whitespace-nowrap" : ""}`} style={{ color: last ? "var(--thread)" : "#fff", fontSize: stacked ? stackSize : whole(it.label) ? Math.max(15, Math.min(wordSize, Math.floor(room / wordEm(sentence(it.label))))) : wordSize }}>
                  {sentence(it.label)}
                </span>
              </motion.div>
            </div>
          );
        })}
      </div>
    );
  return (
    <div className="relative flex w-full items-center justify-center gap-3 px-4">
      {v.items.map((it, i) => (
        <div key={i} className="relative flex items-center gap-3">
          {i > 0 && v.arrow && (
            <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.45 - 0.15 }} className="text-white/70">
              <ArrowRight size={24} strokeWidth={2} />
            </motion.div>
          )}
          <div className="flex flex-col items-center text-center">
            {it.color ? (
              <motion.span initial={{ scale: 0.4, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 18, delay: i * 0.45 }} className="block rounded-[16px]" style={{ width: many ? 84 : 104, height: many ? 84 : 104, background: it.color, boxShadow: "0 12px 28px rgba(0,0,0,.4), inset 0 0 0 2px rgba(255,255,255,.14)" }} />
            ) : (
              // Same rule as the badge rows: a chain's result stays lit, equals light as the voice names them (the last
              // tile glowed as if it were the answer in a row of equals).
              <Tile name={it.icon} size={many ? 34 : 44} box={many ? 76 : 96} on={hot(i)} delay={i * 0.45} />
            )}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.45 + 0.2 }}
              className="mt-3 max-w-[130px] text-[18px] font-semibold leading-tight text-white"
            >
              {sentence(it.label)}
            </motion.div>
          </div>
        </div>
      ))}
    </div>
  );
}

function CrowdVisual({ v, progress }: { v: Extract<Visual, { type: "crowd" }>; progress: number }) {
  const pct = Math.round(v.ratio * 100);
  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      {/* Fits the stage either way: as wide as it can be, but never taller than the space above the captions. */}
      <div className="relative aspect-[1.25] max-h-[calc(100%-40px)] w-[94%]">
        <CrowdCanvas ratio={v.ratio} progress={progress} />
      </div>
      {/* The key, big enough to read on a phone (it sat at 12.5 px under the crowd), the share as a figure. */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-2">
        <span className="flex items-center gap-2 text-[17px] font-semibold leading-tight text-white/85">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-white/50" />
          {sentence(v.total_label)}
        </span>
        <span className="flex items-center gap-2 text-[17px] font-bold leading-tight text-thread">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-thread" />
          {sentence(v.highlight_label)}
          <span className="font-hook text-[24px] font-extrabold tabular-nums">{pct}%</span>
        </span>
      </div>
    </div>
  );
}

/** A figure split over two lines where the longer line is shortest ("300 million" / "tonnes"), or null for one word. */
function twoLines(text: string): [string, string] | null {
  const words = text.trim().split(/\s+/);
  let best: [string, string] | null = null;
  let widest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    const w = Math.max(wordEm(a), wordEm(b));
    if (w < widest) [widest, best] = [w, [a, b]];
  }
  return best;
}

function StatVisual({ v, progress, timing }: { v: Extract<Visual, { type: "stat" }>; progress: number; timing?: WordTiming }) {
  const c = colorOf(v.color);
  const value = sentence(v.value);
  const go = goAt(countStart(timing, v.value), progress);
  // The reel's display face on one line, sized by its length ("60 mph" in the code font broke as "60" / "mph" and
  // looked like a terminal, not the rest of the reel). A figure with a long unit ("300 million tonnes") can't fit one
  // line at a size worth reading: on one line it was far wider than the frame, so the whole card, label too, shrank to
  // about half size to fit. It sets on two lines instead, the number over its unit, as big as the longer line fits.
  const lengthSize = v.value.length <= 4 ? 96 : v.value.length <= 7 ? 76 : v.value.length <= 10 ? 58 : 44;
  const oneLine = Math.min(lengthSize, Math.floor(290 / wordEm(value)));
  const lines = oneLine < 34 ? twoLines(value) : null;
  const size = lines ? Math.min(76, Math.floor(290 / Math.max(wordEm(lines[0]), wordEm(lines[1])))) : Math.max(lengthSize >= 58 ? 40 : 34, Math.min(lengthSize, Math.floor(290 / (wordEm(value) * 0.88))));
  // The size above is the most it may be; measured once drawn, it shrinks until the figure fits the frame.
  const ref = useRef<HTMLDivElement>(null);
  useFitText(ref, size, value);
  return (
    <div className="relative flex flex-col items-center text-center">
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 12, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease }}
        className={`relative w-full whitespace-nowrap font-hook font-extrabold tracking-[-0.04em] ${lines ? "leading-[0.98]" : "leading-none"}`}
        // One line keeps its size by length unless it truly won't fit: the letter-width estimate runs about a fifth wide
        // for figures (and this face is set tighter still), so capping at it alone shrank ordinary stats that fitted
        // ("250 kph" from 76 to 69 px). Never bigger than the size by length.
        style={{ color: c, fontSize: size, ...TEXT_SHADOW }}
      >
        {lines ? (
          // Counts up only when the whole figure would: a long date split as "2 February" / "1850" counted its day up
          // from zero on the first line, the very flash countable() keeps off one-line dates and ranges.
          lines.map((l, i) => (
            <span key={i} className="block">
              {countable(value) ? <CountUp text={l} go={go} /> : l}
            </span>
          ))
        ) : (
          <CountUp text={value} go={go} />
        )}
      </motion.div>
      {/* No label, no pill (an empty glass box sat under the figure). */}
      {v.label.trim() && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className={`relative mt-5 max-w-[300px] px-4 py-2 text-[19px] font-semibold leading-snug text-white [text-wrap:balance] ${glass}`}
        >
          {glue(sentence(v.label))}
        </motion.div>
      )}
    </div>
  );
}

const LETTERS = ["A", "B", "C", "D"];
/** Each answer's badge colour, game-show style. */
const BADGE = ["#d3f05a", "#5fd4ff", "#ff7ac6", "#ffd25a"];
const CONFETTI = ["#d3f05a", "#5fd4ff", "#ff7ac6", "#ffd25a", "#ffffff"];

/**
 * Shrinks its child to fit the box it is given (never grows it): a long question with long answers stays inside
 * the frame instead of running under the account row and the rail.
 */
function FitBox({ children }: { children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      const h = i.scrollHeight, room = o.clientHeight;
      setScale(h > room && h > 0 ? Math.max(0.55, room / h) : 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="flex h-full w-full items-center">
      <div ref={inner} className="w-full origin-center" style={{ transform: scale < 1 ? `scale(${scale})` : undefined }}>
        {children}
      </div>
    </div>
  );
}

/**
 * When the voice reads each answer out (0..1 of the question's clip): the start of its letter ("A,", "B,", "or C,"),
 * found from the end of the line so a letter inside the question can't match. Null when they can't all be found.
 */
function readTimes(count: number, timing: WordTiming | undefined): number[] | null {
  if (!timing) return null;
  const tokens = timing.speech.split(/\s+/).filter(Boolean);
  if (!tokens.length || tokens.length !== timing.words.length) return null;
  const at: number[] = [];
  let before = tokens.length;
  for (let i = count - 1; i >= 0; i--) {
    const idx = tokens.lastIndexOf(`${LETTERS[i]},`, before - 1);
    if (idx < 0) return null;
    at[i] = timing.words[idx];
    before = idx;
  }
  return at;
}

/** The quiz, as a game-show card inside the frame: sticker, countdown ring, colour-coded answers, a reaction. */
export function QuizCard({
  quiz,
  state,
  waitLeft,
  onAnswer,
  progress,
  timing,
  teach,
}: {
  quiz: ReelScript["quiz"];
  state: QuizState;
  waitLeft: number;
  onAnswer: (i: number) => void;
  /** How far through the question's clip the voice is (0..1), and its word times: each answer comes in as it's read. */
  progress?: number;
  timing?: WordTiming;
  /**
   * Switch quiz_why (src/components/engagement): the verdict reads as a tick or a cross with its word, and the panel
   * under the card gives the one-line "Why" from the reel itself. null: the reel has nothing to say why (the panel
   * keeps its explanation). Left out (the switch is off): the card as before.
   */
  teach?: Why | null;
}) {
  const reduce = useReducedMotion();
  // The card speaks the reel's language (a Slovak reel's quiz said "Quick check" and "Not quite"): the language the
  // stage found for this reel, else a guess from the quiz's own words.
  const lang = QUIZ_LANG.get(quiz.question) ?? reelLang(undefined, [quiz.question, ...quiz.options, quiz.explain]);
  const t = playerWords(lang);
  const right = state.revealed && state.selected === quiz.answer;
  const wrong = state.revealed && state.selected !== null && state.selected !== quiz.answer;
  // Right and wrong never by colour alone (sage and coral are 1.28:1 apart): with quiz_why a tick or a cross says it.
  const verdicts = teach !== undefined ? [`⏰ ${t.timeUp}`, `✓ ${t.correct}`, `✗ ${t.notQuite}`] : [`⏰ ${t.timeUp}`, `🎉 ${t.correct}`, `😬 ${t.notQuite}`];
  const verdict = state.selected === null ? verdicts[0] : right ? verdicts[1] : verdicts[2];
  const verdictColor = state.selected === null ? "rgba(255,255,255,.8)" : right ? "var(--sage)" : "var(--coral)";
  // With the switch quiz_wait_seconds on (state.wait), its longer wait under a calm ring, coral only at the very end.
  const { secs, urgent } = quizRing({ left: waitLeft, waitMs: state.wait?.ms ?? QUIZ_WAIT_MS, calm: Boolean(state.wait), waiting: state.waiting });
  const R = 15, C = 2 * Math.PI * R;
  // The answers come in one by one as the voice reads them out (they all popped in at the start, seconds before the
  // reading got to them), the one being read marked. Once the reading is over, or the quiz answered, all are there.
  const reads = readTimes(quiz.options.length, timing);
  const allShown = !reads || progress === undefined || state.waiting || state.revealed || state.selected !== null;
  const heard = reads && progress !== undefined ? reads.filter((t) => progress >= t - 0.01).length : quiz.options.length;
  const optionShown = (i: number) => allShown || i < heard;
  const reading = allShown ? -1 : heard - 1;
  return (
    <FitBox>
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.9, rotate: -1.5 }}
        animate={wrong && !reduce ? { opacity: 1, y: 0, scale: 1, rotate: 0, x: [0, -10, 9, -6, 4, 0] } : { opacity: 1, y: 0, scale: 1, rotate: 0 }}
        transition={wrong ? { duration: 0.45 } : { type: "spring", stiffness: 260, damping: 20 }}
        // No backdrop blur: at 92% opacity it was barely visible, and on iPhone Safari a blurred box flickers while
        // anything inside it animates (the answers coming in "glitched").
        className="relative w-full overflow-visible rounded-[24px] border bg-[#0a100e]/[0.96] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.4)]"
        style={{ borderColor: right ? "var(--sage)" : wrong ? "var(--coral)" : "rgba(255,255,255,.16)", boxShadow: right ? "0 0 0 2px var(--sage), 0 18px 50px rgba(0,0,0,.45)" : wrong ? "0 0 0 2px var(--coral), 0 18px 50px rgba(0,0,0,.45)" : "0 18px 50px rgba(0,0,0,.45)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Confetti on a right answer */}
        {right && !reduce && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0">
            {Array.from({ length: 22 }, (_, i) => (
              <motion.span
                key={i}
                className="absolute block h-2.5 w-1.5"
                style={{ left: `${(i * 47) % 100}%`, background: CONFETTI[i % CONFETTI.length] }}
                initial={{ y: 0, opacity: 1, rotate: 0 }}
                animate={{ y: [0, -60 - (i % 5) * 14, 260], x: ((i % 7) - 3) * 14, opacity: [1, 1, 0], rotate: (i % 2 ? 1 : -1) * 420 }}
                transition={{ duration: 1.5 + (i % 4) * 0.15, ease: "easeOut" }}
              />
            ))}
          </div>
        )}
        {/* The sticker and the verdict never squash each other: "⏰ Time's up" at 22 px beside the sticker didn't fit a
            phone-width card, and both broke onto two lines on top of each other. Each stays on one line, and on a narrow
            card the verdict drops under the sticker. */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <motion.span
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: -4 }}
            transition={{ type: "spring", stiffness: 420, damping: 14, delay: 0.1 }}
            className="inline-block shrink-0 whitespace-nowrap rounded-full bg-thread px-3 py-1 text-[12px] font-black uppercase tracking-[0.08em] text-paper"
          >
            ⚡ {t.quick}
            {/* The reel lab's recorder finds the quiz by its English name: kept in the page, never shown or read out. */}
            {lang !== "en" && <span hidden>Quick check</span>}
          </motion.span>
          {/* One slot, as big as the countdown ring or the widest verdict, kept from the start: the ring coming in grew
              the card 14 px and the verdict 42 px more, and the card, centred, jumped each time. */}
          {/* ml-auto: on a narrow card, where it drops under the sticker, it stays at the right edge (it sat mid-card). */}
          <span className="ml-auto grid items-center justify-items-end [&>*]:[grid-area:1/1]">
            {verdicts.map((v) => (
              <span key={v} aria-hidden className="invisible whitespace-nowrap text-[18px] font-black leading-none">
                {v}
              </span>
            ))}
            <span aria-hidden className="invisible h-10 w-10" />
            {state.waiting ? (
              <motion.span
                className="relative flex h-10 w-10 items-center justify-center"
                animate={urgent && !reduce ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                transition={urgent ? { duration: 0.5, repeat: Infinity } : undefined}
                aria-label={t.timeLeft}
              >
                <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                  <circle cx="18" cy="18" r={R} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="3.5" />
                  <circle cx="18" cy="18" r={R} fill="none" stroke={urgent ? "var(--coral)" : "var(--thread)"} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - waitLeft)} />
                </svg>
                <span className="relative text-[14px] font-black tabular-nums" style={{ color: urgent ? "var(--coral)" : "#fff" }}>{secs}</span>
              </motion.span>
            ) : state.revealed && state.shown !== "tap" ? (
              <motion.span initial={{ opacity: 0, scale: 0.4, rotate: 8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 12 }} className="whitespace-nowrap text-[18px] font-black leading-none" style={{ color: verdictColor }}>
                {verdict}
              </motion.span>
            ) : null}
          </span>
        </div>
        {/* A word wider than the card (a German compound, a chemical name, a link) breaks rather than running off screen. */}
        <div className="mt-3.5 text-[21px] font-bold leading-snug tracking-[-0.01em] text-white [overflow-wrap:anywhere] [text-wrap:pretty]">
          <MarkedText text={quiz.question} />
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {quiz.options.map((o, i) => {
            const correct = i === quiz.answer;
            const chosen = state.selected === i;
            const revealed = state.revealed;
            const tone = revealed && correct ? "var(--sage)" : revealed && chosen ? "var(--coral)" : null;
            const shown = optionShown(i);
            return (
              <motion.button
                key={i}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAnswer(i);
                }}
                disabled={revealed}
                // Every answer's slot is there from the start (its letter in a dim box), so the card never stands half
                // empty and nothing moves: an answer's words fade in where they belong as the voice reads them. They
                // used to fly in from the sides and grow, which looked like a glitch on a phone.
                tabIndex={shown ? undefined : -1}
                aria-hidden={shown ? undefined : true}
                initial={false}
                animate={{ opacity: !shown ? 0.45 : revealed && !correct && !chosen ? 0.4 : 1, scale: revealed && correct ? [1, 1.05, 1] : 1 }}
                whileTap={{ scale: 0.96 }}
                transition={{ opacity: { duration: 0.2 }, scale: { duration: 0.35, ease: "easeOut" } }}
                className={`flex items-center gap-3 rounded-[18px] border px-3.5 py-3.5 text-left text-[17px] font-semibold leading-snug text-white transition-colors enabled:hover:bg-white/[0.12] ${shown ? "" : "pointer-events-none"}`}
                style={{
                  borderColor: tone ?? (i === reading ? "var(--thread)" : "rgba(255,255,255,.16)"),
                  background: tone ? `color-mix(in srgb, ${tone} 22%, transparent)` : i === reading ? "color-mix(in srgb, var(--thread) 12%, transparent)" : "rgba(255,255,255,.04)",
                }}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-black"
                  style={{ background: tone ?? BADGE[i % BADGE.length], color: "#0b0f0d" }}
                >
                  {revealed && correct ? <Check size={15} strokeWidth={3.2} /> : revealed && chosen ? <X size={15} strokeWidth={3.2} /> : LETTERS[i]}
                </span>
                <motion.span className="min-w-0 [overflow-wrap:anywhere]" initial={false} animate={{ opacity: shown ? 1 : 0 }} transition={{ duration: 0.2 }}>
                  <MarkedText text={o} />
                </motion.span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
      {/* The explanation, in its own panel under the card. Its room is kept from the start (both ways it can read, with
          and without the "+1"), so the reveal changes nothing's size or place; it fades in there. Inside the card that
          room stood as an empty band at the bottom; out here it is clear, with what to do in it until the answer. */}
      <div className="mt-2.5 grid [&>*]:[grid-area:1/1]">
        {state.wait ? (
          <QuizWaitBar hint={t.tap} lang={lang} shown={allShown && !state.revealed} onShow={state.wait.show} />
        ) : (
        <motion.p aria-hidden className="self-start text-center text-[14px] font-semibold text-white/60" initial={false} animate={{ opacity: allShown && !state.revealed ? 1 : 0 }} transition={{ duration: 0.2 }}>
          👆 {t.tap}
        </motion.p>
        )}
        <motion.div
          aria-hidden={state.revealed ? undefined : true}
          className="rounded-[20px] border bg-[#0a100e]/[0.96] px-4 py-3.5 text-[15.5px] leading-snug text-white/85 [text-wrap:pretty]"
          style={{ borderColor: right ? "color-mix(in srgb, var(--sage) 55%, transparent)" : "rgba(255,255,255,.16)" }}
          initial={false}
          animate={state.revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
          transition={{ delay: state.revealed ? 0.15 : 0, duration: 0.25 }}
        >
          <div className="grid [&>*]:[grid-area:1/1]">
            {[true, false].map((plus) => (
              <p key={String(plus)} className={state.revealed && plus === right ? "" : "invisible"}>
                {plus && <span className="mr-1.5 font-black text-sage">+1 🧠</span>}
                {teach ? (
                  <span data-testid="quiz-why">
                    <span className="mr-1.5 font-black text-thread">{whyLabel(lang)}:</span>
                    {teach.quoted ? `“${teach.text}”` : teach.text}
                  </span>
                ) : (
                  <MarkedText text={quiz.explain} />
                )}
              </p>
            ))}
          </div>
        </motion.div>
      </div>
    </FitBox>
  );
}

/** Content words of a line, for telling whether two lines say the same thing. */
const contentWords = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter((w) => w.length > 3);

/**
 * The next reel's planned hook as a teaser under its title ("Up next / The redd and spawning" gave no reason to swipe:
 * the outro mostly reads the next title out). The hook is the planner's one-line preview of that reel, written from
 * the document. Hidden when the outro's voice already says it, or it is only the title again.
 */
export function outroTeaser(hook: string | undefined, outro: ReelScript["outro"]): string | null {
  // Only the highlight marks go: "the #1 cause" read "the 1 cause" when every * # ^ ~ was deleted.
  const t = stripMarkup(hook ?? "").replace(/\s+/g, " ").trim();
  const w = contentWords(t);
  if (w.length < 3) return null;
  const said = new Set([...contentWords(outro.say), ...contentWords(outro.next_title)]);
  return w.filter((x) => said.has(x)).length / w.length >= 0.6 ? null : t;
}

function OutroVisual({ outro, last, teaser, words }: { outro: ReelScript["outro"]; last: boolean; teaser?: string | null; words: PlayerWords }) {
  const title = sentence(outro.next_title);
  // Big, but one long word ("Electroencephalography"-length) never runs past the card: the longest word decides.
  const size = fitWord([title], 300, teaser && !last ? 40 : 46);
  const ref = useRef<HTMLDivElement>(null);
  useFitText(ref, size, title);
  return (
    // Room at the top for the share nudge, which sits over the top of the stage while the outro plays (it hid "Up next").
    <div className="relative flex flex-col items-center px-6 pt-16 text-center">
      <span className="rounded-full bg-white/[0.12] px-3.5 py-1 font-hook text-[15px] font-extrabold text-white">{last ? words.end : words.upNext}</span>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.55, ease }}
        // A size smaller with a teaser under it, so the card stays clear of the share nudge above it.
        className="relative mt-4 w-full max-w-[320px] font-hook font-extrabold leading-[1.02] tracking-[-0.03em] text-thread [text-wrap:balance]"
        style={{ ...TEXT_SHADOW, fontSize: size }}
      >
        {title}
      </motion.div>
      {!last && teaser && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.45, ease }}
          // The whole line (three lines cut "by two million ballots" off the 1936 poll); the clamp only stops a runaway.
          className="relative mt-4 line-clamp-5 max-w-[300px] font-hook text-[19px] font-bold leading-[1.22] text-white [text-wrap:balance]"
          style={TEXT_SHADOW}
          data-testid="outro-teaser"
        >
          {teaser}
        </motion.p>
      )}
      {!last && (
        <div className={`relative ${teaser ? "mt-6" : "mt-10"} flex flex-col items-center text-white`}>
          {[0, 1].map((i) => (
            <motion.div
              key={i}
              animate={{ opacity: [0.2, 1, 0.2], y: [3, -3, 3] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: (1 - i) * 0.2 }}
              className="-mt-2"
            >
              <ChevronUp size={28} strokeWidth={2} />
            </motion.div>
          ))}
          {/* With a teaser the chevrons are enough (the voice says "Keep scrolling"), and the card stays big on short phones. */}
          {!teaser && <div className="mt-2 text-[15px] font-semibold text-white/80">{words.swipe}</div>}
        </div>
      )}
    </div>
  );
}

export type StageProps = {
  visual: Visual | { type: "quiz" } | { type: "outro" };
  script: ReelScript;
  progress: number;
  last: boolean;
  /** Voiceover hits reached so far in the opening beat (the hook graphic pulses on each). */
  pulse?: number;
  /** The beat's 3D story scene from the script, when it has one (drawn by Scene3D; the flat stage ignores it). */
  scene?: SceneSpec;
  /** The beat's background mood, when the script sets one. */
  mood?: Mood;
  /** Behind the quiz card: the last scene keeps playing without its heading or labels. */
  bare?: boolean;
  /** The beat's spoken line: a list lights each item as the voice says it. */
  say?: string;
  /** The line as spoken with each word's start time (0..1 of the clip), so items light on the word itself. */
  timing?: WordTiming;
  /** The outro: the next reel's planned hook, shown under its title (see outroTeaser). */
  teaser?: string | null;
};

/** One beat's motion graphic, centred and as large as the space allows, popping in and floating gently (as in the ads). The quiz is an interactive overlay (QuizCard), not part of the stage. */
export function VisualStage(props: StageProps) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  // The gentle float, frozen in place while the reel is paused.
  const float = useLoop(useReelLive() && !reduce, [0, -6, 0], { duration: 4, ease: "easeInOut" });
  // Measured before the first paint (a layout effect), so a new picture fades in at its fitted size: measured a frame
  // or two later it popped 6-13% bigger or smaller when it was already mostly faded in.
  useIsoLayoutEffect(() => {
    const b = box.current, c = content.current;
    if (!b || !c) return;
    // Fit the graphic to the space it has, so it fills the frame but never spills onto the captions or title.
    // Text graphics (a split, an icon row, a list) fill the width at 100%, so they could never grow and sat small with
    // empty space above and below: lay them out narrower and scale them back up (up to 150%) instead.
    let raf = 0;
    const measure = () => {
      // A margin each side that also covers the frame's slow push-in and key-word punches (about 10% bigger at most),
      // which scale the whole stage: at a bare 8 px a graphic filling a full-width stage (a preview) reached the edge.
      const pad = Math.max(16, Math.round(b.clientWidth * 0.06));
      const W = b.clientWidth - pad, H = b.clientHeight - 16;
      if (W <= 0 || H <= 0) return;
      // Never narrower than 270px, or labels start breaking mid-phrase and icon rows overflow.
      let k = Math.min(1.5, Math.max(1, W / 270));
      for (let pass = 0; pass < 3; pass++) {
        c.style.width = `${Math.max(Math.min(W, 270), W / k)}px`;
        const h = c.scrollHeight, w = Math.max(c.offsetWidth, c.scrollWidth);
        const next = Math.min(k, H / Math.max(1, h), W / Math.max(1, w));
        if (next >= k - 0.01) break;
        k = Math.max(0.55, next);
      }
      setFit(k);
    };
    measure();
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    const ro = new ResizeObserver(later);
    ro.observe(b);
    ro.observe(c);
    // The display face landing after the first measure changes every line's width without resizing the box.
    void document.fonts?.ready.then(later);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const inner = <StageInner {...props} />;
  if (props.visual.type === "quiz" || props.visual.type === "hook" || DIAGRAM_TYPES.has(props.visual.type)) return inner;
  return (
    <div ref={box} className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <motion.div
        className="relative"
        style={{ filter: "drop-shadow(0 18px 30px rgba(0,0,0,.45))", y: float }}
        initial={reduce ? false : { scale: 0.82, opacity: 0 }}
        animate={reduce ? undefined : { scale: 1, opacity: 1 }}
        transition={{ scale: { type: "spring", stiffness: 260, damping: 18 }, opacity: { duration: 0.25 } }}
      >
        <div ref={content} style={{ transform: `scale(${fit})` }}>
          {inner}
        </div>
      </motion.div>
    </div>
  );
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The reel's language, found once per script: from its language field, else from the lines it says. */
const QUIZ_LANG = new Map<string, PlayerLang>();
const SCRIPT_LANG = new WeakMap<ReelScript, PlayerLang>();
export function scriptLang(script: ReelScript): PlayerLang {
  const known = SCRIPT_LANG.get(script);
  if (known) return known;
  const field = (script as { language?: unknown }).language;
  const lang = reelLang(typeof field === "string" ? field : undefined, [...script.beats.map((b) => b.say ?? ""), script.outro?.say ?? "", script.quiz?.question ?? "", ...(script.quiz?.options ?? [])]);
  SCRIPT_LANG.set(script, lang);
  // The quiz card only gets the quiz: it finds the reel's language here by its question.
  if (script.quiz?.question) {
    QUIZ_LANG.set(script.quiz.question, lang);
    if (QUIZ_LANG.size > 64) QUIZ_LANG.delete(QUIZ_LANG.keys().next().value as string);
  }
  return lang;
}

function StageInner({ visual, script, progress, last, pulse = 0, say, timing, teaser }: StageProps) {
  const words = playerWords(scriptLang(script));
  switch (visual.type) {
    case "hook":
      return <HookVisual v={visual} pulse={pulse} progress={progress} />;
    case "bigword":
      return <BigWordVisual v={visual} />;
    case "split":
      return <SplitVisual v={visual} progress={progress} timing={timing} />;
    case "flow":
      return <FlowVisual v={visual} progress={progress} say={say} timing={timing} words={words} />;
    case "list":
      return <ListVisual v={visual} progress={progress} say={say} timing={timing} />;
    case "icons":
      return <IconsVisual v={visual} progress={progress} say={say} timing={timing} />;
    case "crowd":
      return <CrowdVisual v={visual} progress={progress} />;
    case "stat":
      return <StatVisual v={visual} progress={progress} timing={timing} />;
    case "graph":
    case "equation":
    case "emoji":
    case "swatch":
    case "compare":
    case "specimen":
    case "typeset":
    case "anatomy":
    case "cycle":
    case "people":
      return <DiagramStage visual={visual} progress={progress} timing={timing} />;
    case "quiz":
      return null;
    case "outro":
      return <OutroVisual outro={script.outro} last={last} teaser={teaser} words={words} />;
  }
}
