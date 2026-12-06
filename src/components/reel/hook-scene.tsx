"use client";

import { Person2D } from "./people-2d";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { COLOR_VAR, markupWords } from "@/lib/markup";
import type { HighlightColor } from "@/lib/schema";
import dynamic from "next/dynamic";
import { threadHex } from "./accent";
import { useFitText } from "./fit-text";
import { ReelIcon } from "./icon";
import { useLoop, useReelLive } from "./reel-live";

const Soup3D = dynamic(() => import("./soup-3d"), { ssr: false });
import { sentenceCase } from "./text";

// The opening beat of a reel: a kinetic headline that builds word by word and lands accent "hits" on
// its key words as the voiceover reaches them, and an animated hook graphic that reacts to those hits.
// Flat shapes and solid colors only; every animation is a transform or opacity change.

const INK = "#08110e";
// Letters in any script: an a-z-only key turned every Greek or Cyrillic word into "" (one shared key, so every
// headline word took the last marked beat word's colour and a hit) and made accented words collide ("čo" and "o"
// both became "o").
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

/** The headline's words, which of them get an accent hit, and when (as a fraction of the opening beat). */
function useHits(headline: string, beatText: string, words: number[]) {
  return useMemo(() => {
    const head = markupWords(headline);
    const beat = markupWords(beatText);
    const beatIndex = new Map<string, number>();
    beat.forEach((w, i) => {
      const k = norm(w.text);
      if (k && !beatIndex.has(k)) beatIndex.set(k, i);
    });
    const beatColor = new Map<string, HighlightColor>();
    beat.forEach((w) => {
      const k = norm(w.text);
      if (k && w.color) beatColor.set(k, w.color);
    });
    return head.map((w) => {
      const k = norm(w.text);
      const color = w.color ?? beatColor.get(k);
      const i = beatIndex.get(k);
      // Spoken in the beat: hit on that word. Marked but never spoken: hit once the reveal has landed.
      const at = i !== undefined && words[i] !== undefined ? words[i] : 0.42;
      return { text: w.text, color, at: color ? at : null };
    });
  }, [headline, beatText, words]);
}

/** How many accent hits the voiceover has reached in the opening beat (drives the graphic's pulses). */
export function useHitCount(headline: string, beatText: string, words: number[], fraction: number) {
  const hits = useHits(headline, beatText, words);
  return hits.reduce((n, h) => (h.at !== null && fraction >= h.at ? n + 1 : n), 0);
}

const STAGGER = 0.045;
const START = 0.26;

/**
 * The reel's headline on its opening beat: a flat accent bar sweeps across, then each word rises out
 * of its own mask with a little overshoot; marked words get a solid accent block when they're spoken.
 */
export function KineticHeadline({ headline, beatText, words, fraction }: { headline: string; beatText: string; words: number[]; fraction: number }) {
  const reduce = useReducedMotion();
  const hits = useHits(headline, beatText, words);
  return (
    <h2
      className="relative font-hook font-extrabold leading-[1.12] tracking-[-0.025em] text-white"
      style={{ fontSize: "min(29px, 6.7cqw, 4.1cqh)" }}
      aria-label={hits.map((h) => h.text).join(" ")}
    >
      {!reduce && (
        <span aria-hidden className="pointer-events-none absolute -inset-x-5 inset-y-0 overflow-hidden">
          <motion.span
            className="absolute inset-0 block bg-thread"
            initial={{ x: "-101%" }}
            animate={{ x: ["-101%", "0%", "0%", "101%"] }}
            transition={{ duration: 0.62, times: [0, 0.38, 0.5, 1], ease: [0.7, 0, 0.3, 1] }}
          />
        </span>
      )}
      <span aria-hidden>
        {hits.map((h, i) => {
          const lit = h.at !== null && fraction >= h.at;
          const color = h.color ? COLOR_VAR[h.color] : "var(--thread)";
          return (
            <span key={i}>
              <span className="inline-block overflow-hidden px-[0.06em] pb-[0.1em] align-top [margin-bottom:-0.1em]">
                <motion.span
                  className="relative inline-block"
                  initial={reduce ? false : { y: "115%", rotate: 7, scale: 0.86 }}
                  animate={{ y: "0%", rotate: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 520, damping: 26, mass: 0.7, delay: START + i * STAGGER }}
                >
                  <motion.span
                    className="relative inline-block"
                    style={{ color: h.color ? color : "#ffffff" }}
                    initial={false}
                    animate={{ scale: lit && !reduce ? [1, 1.14, 1] : 1 }}
                    transition={{ duration: 0.32, ease: "easeOut" }}
                  >
                    {h.text}
                    {/* The hit: a solid block wipes across the word, carrying the word in ink. */}
                    {h.at !== null && (
                      <motion.span
                        aria-hidden
                        className="absolute inset-y-0 -left-[0.08em] -right-[0.08em] block whitespace-nowrap px-[0.08em]"
                        style={{ background: color, color: INK }}
                        initial={false}
                        animate={{ clipPath: lit ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)" }}
                        transition={reduce ? { duration: 0 } : { duration: 0.2, ease: [0.2, 0.9, 0.2, 1] }}
                      >
                        {h.text}
                      </motion.span>
                    )}
                  </motion.span>
                </motion.span>
              </span>{" "}
            </span>
          );
        })}
      </span>
    </h2>
  );
}

/** A tag stamped onto the frame: drops in large and tilted, lands with a hard stop. */
function Sticker({ text, color, delay, ref }: { text: string; color: string; delay: number; ref?: React.RefObject<HTMLDivElement | null> }) {
  const reduce = useReducedMotion();
  const own = useRef<HTMLDivElement>(null);
  const box = ref ?? own;
  const size = text.length <= 14 ? 34 : text.length <= 24 ? 28 : 22;
  // One long word ("Incomprehensibilities") ran off the side of a 320 px phone at 28 px: it shrinks until it fits.
  useFitText(box, size, text);
  return (
    <motion.div
      ref={box}
      initial={reduce ? false : { opacity: 0, scale: 1.4, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 700, damping: 30, mass: 0.8, delay }}
      // The tag is the first frame's headline: big, not a 16px label (a phone viewer decides in a second).
      className="relative max-w-[min(300px,calc(100%-16px))] shrink-0 rounded-[18px] px-5 py-2.5 text-center font-hook font-extrabold leading-[1.02] tracking-[-0.02em] shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
      style={{ background: color, color: INK, fontSize: size }}
    >
      {sentenceCase(text)}
    </motion.div>
  );
}

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/** Flat impact lines bursting out from the center: one burst per voiceover hit. */
function HitBurst({ pulse, radius }: { pulse: number; radius: number }) {
  const reduce = useReducedMotion();
  if (pulse === 0 || reduce) return null;
  return (
    <span key={pulse} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 block">
      {RAYS.map((deg, i) => (
        <span key={deg} className="absolute left-0 top-0 block" style={{ transform: `rotate(${deg + (pulse % 2) * 22}deg)` }}>
          <motion.span
            className="absolute -top-[2.5px] left-0 block h-[5px] w-[22px] origin-left rounded-full"
            style={{ background: i % 2 ? "var(--thread)" : "#ffffff" }}
            initial={{ x: radius * 0.7, scaleX: 0, opacity: 1 }}
            animate={{ x: radius * 1.15, scaleX: [0, 1, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 0.42, ease: [0.2, 0.8, 0.3, 1] }}
          />
        </span>
      ))}
    </span>
  );
}

const PERIOD = 2.8;
// Spoon path through one loop (offsets from resting in the bowl): hover → dip → hold → lift a spoonful → back.
const SPOON = {
  x: [30, 0, 0, 16, 30],
  y: [-50, 0, 0, -60, -50],
  rotate: [30, 12, 12, 20, 30],
  times: [0, 0.32, 0.46, 0.7, 1],
};
const DROPS = [
  { dx: -26, dy: 44, r: 40 },
  { dx: -12, dy: 58, r: -30 },
  { dx: 6, dy: 52, r: 60 },
  { dx: 18, dy: 40, r: -45 },
  { dx: -4, dy: 36, r: 20 },
  { dx: 26, dy: 56, r: 90 },
];

/** A flat soup bowl: steam rising, a spoon that dips in and lifts out a spoonful, drops falling back in. */
const SALT = Array.from({ length: 12 }, (_, i) => ({ x: 70 + ((i * 37) % 100), d: (i % 6) * 0.05 + Math.floor(i / 6) * 0.12, s: 3 + (i % 3) }));

function SoupScene({ pulse, salt }: { pulse: number; salt: boolean }) {
  const reduce = useReducedMotion();
  const clip = `soup-${useId().replace(/:/g, "")}`;
  const spoonTransition = { duration: PERIOD, times: SPOON.times, repeat: Infinity, ease: "easeInOut" as const, delay: 0.95 };
  return (
    <div className="relative h-[196px] w-[240px] shrink-0" aria-hidden>
      {/* "...is it salty?": a pinch of salt falls in near the end of the line */}
      {salt &&
        !reduce &&
        SALT.map((g, i) => (
          <motion.span
            key={i}
            className="absolute block rounded-full bg-white"
            style={{ left: g.x, top: 0, width: g.s, height: g.s }}
            initial={{ y: -30, opacity: 0, rotate: 0 }}
            animate={{ y: [-30, 104], opacity: [0, 1, 1, 0], rotate: 180 }}
            transition={{ duration: 0.55, delay: g.d, ease: [0.5, 0, 0.9, 0.6], opacity: { duration: 0.55, delay: g.d, times: [0, 0.15, 0.85, 1] } }}
          />
        ))}
      {/* Steam */}
      {[0, 1, 2].map((i) => (
        <motion.svg
          key={i}
          width="18"
          height="44"
          viewBox="0 0 18 44"
          className="absolute"
          style={{ left: 86 + i * 30, top: 28 }}
          initial={reduce ? { opacity: 0.6 } : { opacity: 0, y: 14 }}
          animate={reduce ? { opacity: 0.6 } : { opacity: [0, 0.95, 0], y: [14, -6, -26], x: [0, 3, -2] }}
          transition={reduce ? { duration: 0 } : { duration: 1.9, repeat: Infinity, ease: "easeOut", delay: 0.5 + i * 0.38 }}
        >
          <path d="M9 42 C2 34 16 28 9 20 C2 12 16 8 9 2" fill="none" stroke="rgba(255,255,255,.9)" strokeWidth="5" strokeLinecap="round" />
        </motion.svg>
      ))}

      {/* Spoon (behind the bowl's front, so it sinks in when it dips). Pivots on its bowl. */}
      <motion.div
        className="absolute"
        style={{ left: 130, top: 40, width: 20, height: 96, transformOrigin: "50% 88%" }}
        initial={reduce ? { x: 0, y: 0, rotate: 12 } : { opacity: 0, x: SPOON.x[0], y: SPOON.y[0], rotate: SPOON.rotate[0] }}
        animate={reduce ? { x: 0, y: 0, rotate: 12 } : { opacity: 1, x: SPOON.x, y: SPOON.y, rotate: SPOON.rotate }}
        transition={reduce ? { duration: 0 } : { ...spoonTransition, opacity: { duration: 0.25, delay: 0.8 } }}
      >
        <svg width="20" height="96" viewBox="0 0 20 96">
          <path d="M8 0 H12 L13.5 74 H6.5 Z" fill="var(--thread)" />
          <ellipse cx="10" cy="84" rx="10" ry="12" fill="var(--thread)" />
        </svg>
        {/* The spoonful */}
        {!reduce && (
          <motion.span
            className="absolute left-[4px] top-[78px] block h-[9px] w-[12px] rounded-full"
            style={{ background: "var(--butter)" }}
            animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.4, 0.4, 1, 1, 0.4] }}
            transition={{ duration: PERIOD, times: [0, 0.44, 0.5, 0.7, 0.76], repeat: Infinity, delay: 0.95 }}
          />
        )}
      </motion.div>

      {/* Drops shaken off the spoon at the top of the lift */}
      {!reduce &&
        DROPS.map((d, i) => (
          <motion.span
            key={i}
            className="absolute block h-[6px] w-[6px] rounded-full"
            style={{ left: 153, top: 64, background: i % 2 ? "var(--thread)" : "var(--butter)" }}
            initial={{ opacity: 0 }}
            animate={{
              opacity: [0, 0, 1, 1, 0],
              x: [0, 0, 0, d.dx * 0.6, d.dx],
              y: [0, 0, 0, -12, d.dy],
              rotate: [0, 0, 0, d.r * 0.5, d.r],
            }}
            transition={{ duration: PERIOD, times: [0, 0.68, 0.7, 0.8, 0.97], repeat: Infinity, ease: "easeOut", delay: 0.95 + i * 0.012 }}
          />
        ))}

      {/* Bowl: drops in, then squashes on each voiceover hit */}
      <motion.div
        className="absolute left-[20px] top-[96px] origin-bottom"
        initial={reduce ? false : { y: -150, opacity: 0, scaleY: 1.15, scaleX: 0.9 }}
        animate={{ y: 0, opacity: 1, scaleY: 1, scaleX: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 17, delay: 0.42, opacity: { duration: 0.12, delay: 0.42 } }}
      >
        <motion.div
          key={pulse}
          className="origin-bottom"
          initial={pulse && !reduce ? { scaleY: 0.8, scaleX: 1.12 } : false}
          animate={{ scaleY: 1, scaleX: 1 }}
          transition={{ type: "spring", stiffness: 640, damping: 13 }}
        >
          <svg width="200" height="96" viewBox="0 0 200 96" className="block overflow-visible">
            <defs>
              <clipPath id={clip}>
                <path d="M12 12 C16 60 50 78 100 78 C150 78 184 60 188 12 Z" />
              </clipPath>
            </defs>
            <path d="M8 10 C12 62 48 82 100 82 C152 82 188 62 192 10 Z" fill="var(--surface)" stroke="var(--thread)" strokeWidth="7" strokeLinejoin="round" />
            {/* Soup surface, sloshing */}
            <g clipPath={`url(#${clip})`}>
              <motion.path
                d="M-40 22 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V96 H-40 Z"
                fill="var(--butter)"
                animate={reduce ? undefined : { x: [0, 40] }}
                transition={{ duration: 1.4, ease: "linear", repeat: Infinity }}
              />
            </g>
            <rect x="0" y="4" width="200" height="8" rx="4" fill="var(--thread)" />
            <rect x="72" y="84" width="56" height="10" rx="5" fill="var(--thread)" />
          </svg>
        </motion.div>
      </motion.div>
      <span className="absolute left-1/2 top-[134px] block">
        <HitBurst pulse={pulse} radius={104} />
      </span>
    </div>
  );
}

/** Any other hook icon: pops in, bobs, and kicks on each voiceover hit. */
function IconScene({ icon, color, pulse }: { icon: string; color: string; pulse: number }) {
  const reduce = useReducedMotion();
  // The disc's breathing and its circling dots stop where they are while the reel is paused, and carry on from there.
  const moving = useReelLive() && !reduce;
  const breathe = useLoop(moving, [1, 1.04, 1], { duration: 2.2, ease: "easeInOut" });
  const orbit = useLoop(moving, [0, 360], { duration: 9, ease: "linear" });
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, scale: 0.4, rotate: -12 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.4 }}
      className="relative flex h-40 w-40 shrink-0 items-center justify-center"
      aria-hidden
    >
      {/* A solid disc in the reel's colour with the subject's icon in dark ink, three dots circling it, and a person
          waving beside it: the opener used to be a thin icon in a dashed circle, generic and mostly empty. */}
      <motion.span
        className="absolute inset-2 rounded-full"
        style={{ background: color, boxShadow: `0 18px 40px rgba(0,0,0,.4), 0 0 0 10px color-mix(in srgb, ${color} 18%, transparent)`, scale: breathe }}
      />
      {!reduce && (
        <motion.svg className="absolute -inset-5" viewBox="0 0 200 200" style={{ rotate: orbit }} aria-hidden>
          {/* Starting on the right, lower right and left: one at the top sat under the sticker like a speech-bubble tail. */}
          <circle cx="194" cy="100" r="6" fill={color} />
          <circle cx="150" cy="182" r="4.5" fill={color} opacity="0.8" />
          <circle cx="8" cy="78" r="3.5" fill={color} opacity="0.6" />
        </motion.svg>
      )}
      <motion.div
        key={pulse}
        className="relative"
        initial={pulse && !reduce ? { scale: 1.22, rotate: -6 } : false}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 12 }}
        style={{ color: INK }}
      >
        <ReelIcon name={icon} size={78} strokeWidth={2.1} />
      </motion.div>
      {/* Big and standing in front of the disc's lower left edge (small and level with the icon, it hid a third of the
          disc and read as a sticker). */}
      <motion.div className="absolute -left-[14px] -bottom-[62px] z-10" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, type: "spring", stiffness: 260, damping: 20 }}>
        <Person2D who={`hook-${icon}`} pose="wave" face="surprised" size={112} />
      </motion.div>
      <span className="absolute left-1/2 top-1/2">
        <HitBurst pulse={pulse} radius={84} />
      </span>
    </motion.div>
  );
}

/** The gap between the sticker and the scene (px). */
const GAP = 36;

/**
 * Scale for the scene so it fills the space it has, within limits: the stage's height less the sticker (measured: a
 * two-line tag is twice as tall) and the gap, over the scene's height including the person standing below the disc.
 * It used to allow for a one-line sticker and no person, then drew the scene 25% bigger still, so on every phone the
 * opener ran past the stage: the sticker up under the reel's name, the person's legs down behind the captions.
 */
function useFit(natural: number) {
  const ref = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1.25);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const fit = () => {
      const { height, width } = el.getBoundingClientRect();
      const room = height - (tagRef.current?.offsetHeight ?? 60) - GAP - 8;
      setScale(Math.max(0.35, Math.min(1.625, room / natural, (1.25 * (width - 40)) / 240)));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    if (tagRef.current) ro.observe(tagRef.current);
    return () => ro.disconnect();
  }, [natural]);
  return [ref, tagRef, scale] as const;
}

/** How far the hook's person stands below the disc's box (px, unscaled): their feet are part of the scene's height. */
const PERSON_BELOW = 62;

/** The opening beat's graphic: the tag stamped above, the animated scene below. */
export function HookScene({ icon, tag, color, pulse, progress }: { icon: string; tag: string; color: string; pulse: number; progress: number }) {
  const reduce = useReducedMotion();
  const soup = icon === "soup" || icon === "cooking-pot";
  const natural = soup ? 196 : 160;
  const tall = natural + (soup ? 0 : PERSON_BELOW);
  const [ref, tagRef, scale] = useFit(tall);
  return (
    <motion.div
      ref={ref}
      // A clear gap between the sticker and the disc's glow ring (they touched). As wide as the stage, so the sticker
      // knows the room it has.
      className="flex w-full flex-col items-center"
      style={{ gap: GAP }}
      initial={false}
      // A small jolt when the sticker lands.
      animate={reduce ? undefined : { y: [0, 0, 5, -2, 0] }}
      transition={{ duration: 0.34, times: [0, 0.01, 0.35, 0.7, 1], delay: 0.33 }}
    >
      <Sticker ref={tagRef} text={tag} color={color} delay={0.2} />
      {/* As big as the stage allows (up to 1.6x): the opener's picture should fill the frame, not sit small under the
          tag. Its box includes the person's feet, so the whole scene is centred and fits. */}
      <div className="relative flex justify-center" style={{ height: tall * scale, width: 240 * scale }}>
        <div className="absolute left-1/2 top-0 origin-top" style={{ transform: `translateX(-50%) scale(${scale})` }}>
          {soup ? <SoupStage pulse={pulse} salt={progress > 0.8} /> : <IconScene icon={icon} color={color} pulse={pulse} />}
        </div>
      </div>
    </motion.div>
  );
}

/** The soup hook in real 3D (three.js); the flat SVG version stays for reduced motion. */
function SoupStage({ pulse, salt }: { pulse: number; salt: boolean }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [accent, setAccent] = useState("#d3f05a");
  useEffect(() => setAccent(threadHex(ref.current)), []);
  // Every reel is flat 2D now: the soup stays the flat drawing (the 3D one is kept for NEXT_PUBLIC_REEL_3D=1).
  if (reduce || process.env.NEXT_PUBLIC_REEL_3D !== "1") return <SoupScene pulse={pulse} salt={salt} />;
  return (
    <div ref={ref} className="h-[196px] w-[240px]" aria-hidden>
      <Soup3D accent={accent} pulse={pulse} salt={salt} />
    </div>
  );
}
