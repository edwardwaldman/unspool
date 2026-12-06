"use client";

import { motion, useAnimationControls } from "motion/react";
import { useEffect, useMemo } from "react";
import { useLoop } from "./reel-live";

// Flat shapes floating behind the reel's graphic: each drifts on its own slow loop and turns, every new beat kicks
// them all (a pop and a spin), and every key word said nudges a few. They replace the turning light rays and the
// sweeping streaks, which sat on the screen the whole time as the same beams.
//
// They live only in the two outer bands either side of the stage, never over the middle of the frame: spread over
// the whole frame they drifted across the picture (a triangle over the hook's disc, dots over the outro's chevrons)
// and the captions. Each band clips what it holds, so not even a beat's pop or a long drift can carry one inwards.

const SHAPES: ((stroke: number) => React.ReactNode)[] = [
  (w) => <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth={w} />,
  (w) => <path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth={w + 0.3} strokeLinecap="round" />,
  (w) => <path d="M12 3l9 16H3z" fill="none" stroke="currentColor" strokeWidth={w} strokeLinejoin="round" />,
  (w) => <path d="M2 14c4-8 8 8 12 0s8 8 12 0" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" />,
  () => <path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z" fill="currentColor" />,
  (w) => <rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth={w} />,
  () => (
    <g fill="currentColor">
      <circle cx="6" cy="6" r="2.4" />
      <circle cx="18" cy="6" r="2.4" />
      <circle cx="12" cy="13" r="2.4" />
      <circle cx="6" cy="20" r="2.4" />
      <circle cx="18" cy="20" r="2.4" />
    </g>
  ),
  (w) => <path d="M2 16l5-8 5 8 5-8 5 8" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />,
  () => <circle cx="12" cy="12" r="6" fill="currentColor" />,
];

/** A small deterministic random sequence, so a reel's shapes sit in the same places every time it plays. */
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/**
 * Where the shapes may go: two bands down the sides of the frame, outside the stage (and outside the picture's slow
 * push-in, which grows it a little past the stage). `top` and the bottoms are CSS lengths from the frame's edges:
 * the left band runs down beside the captions to the account row, the right one stops above the side buttons.
 */
export type ShapeBands = { top: number | string; width: number; leftBottom: number | string; rightBottom: number | string };

type Spec = { side: "left" | "right"; y: number; edge: number; size: number; shape: number; white: boolean; dx: number; dy: number; period: number; spin: number; delay: number };

/** Shapes in each band: the left one is the taller (it runs down past the captions). */
const PER_BAND = { left: 5, right: 4 } as const;
/** A beat's pop: kept small enough that a shape never reaches the band's inner edge. */
const POP = 1.35;

export function BackShapes({ seed, pulse, hit, live, dim, hidden = false, bands }: { seed: number; pulse: number; hit: number; live: boolean; dim: boolean; /** Faded out (the quiz): kept mounted, so they fade instead of vanishing in one frame and come back where they were. */ hidden?: boolean; bands: ShapeBands }) {
  const specs = useMemo<Spec[]>(() => {
    const r = rng(seed + 7);
    // Spread down each band in even slots with jitter, so they never bunch up at one end.
    return (["left", "right"] as const).flatMap((side) =>
      Array.from({ length: PER_BAND[side] }, (_, i) => {
        const n = PER_BAND[side];
        const size = 14 + Math.round(r() * 10);
        return {
          side,
          y: ((i + 0.5) / n) * 100 + (r() - 0.5) * (40 / n),
          // From the screen's edge to the shape's centre: some bleed off the edge, as if drifting in from outside.
          edge: 2 + r() * 7,
          size,
          shape: Math.floor(r() * SHAPES.length),
          white: r() < 0.3,
          // Along the band they wander freely; across it only a few pixels, so they stay in it.
          dx: 1.5 + r() * 1.5,
          dy: 8 + r() * 16,
          period: 9 + r() * 9,
          spin: (r() < 0.5 ? -1 : 1) * (14 + r() * 16),
          // Still drawn from the sequence so every reel's shapes keep their places, but no longer used: a loop started
          // part-way through jumped there in one frame on every resume.
          delay: -r() * 10,
        };
      }),
    );
  }, [seed]);
  if (bands.width < 16) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] transition-opacity duration-500" style={{ opacity: hidden ? 0 : dim ? 0.4 : 1, transitionDuration: hidden ? "250ms" : undefined }} aria-hidden>
      {(["left", "right"] as const).map((side) => (
        <div key={side} className="absolute overflow-hidden" style={{ [side]: 0, width: bands.width, top: bands.top, bottom: side === "left" ? bands.leftBottom : bands.rightBottom }} data-shape-band={side}>
          {specs.map((s, i) => (s.side === side ? <Shape key={i} s={s} i={i} pulse={pulse} hit={hit} live={live} /> : null))}
        </div>
      ))}
    </div>
  );
}

function Shape({ s, i, pulse, hit, live }: { s: Spec; i: number; pulse: number; hit: number; live: boolean }) {
  const kick = useAnimationControls();
  // A new beat: every shape pops and spins a little, one after another.
  useEffect(() => {
    if (!live) return;
    void kick.start({ scale: [1, POP, 1], rotate: [0, s.spin > 0 ? 50 : -50, 0], transition: { duration: 0.6, delay: (i % 5) * 0.04, ease: [0.2, 0.9, 0.2, 1] } });
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps
  // A key word: a few of them bounce.
  useEffect(() => {
    if (!live || hit === 0 || (i + hit) % 3 !== 0) return;
    void kick.start({ scale: [1, 1.2, 1], transition: { duration: 0.35, ease: "easeOut" } });
  }, [hit]); // eslint-disable-line react-hooks/exhaustive-deps
  // Drift across the band points inwards and back out from where it rests, mirrored on the right.
  const inward = s.side === "left" ? 1 : -1;
  // Each one wanders its own slow loop and keeps turning (still on the held first frame and with reduced motion). A
  // pause freezes it where it is and a resume carries on from there (it used to glide home on pause, undoing turns of
  // up to 50 degrees, and jump back into its loop on resume).
  const x = useLoop(live, [0, s.dx * inward, -s.dx * inward * 0.6, 0], { duration: s.period, ease: "easeInOut" });
  const y = useLoop(live, [0, -s.dy, s.dy * 0.7, 0], { duration: s.period * 1.3, ease: "easeInOut" });
  const rotate = useLoop(live, [0, s.spin * 6], { duration: s.period * 1.6, ease: "linear" });
  return (
    <motion.div
      className="absolute"
      style={{ [s.side]: s.edge - s.size / 2, top: `calc(${s.y.toFixed(1)}% - ${s.size / 2}px)`, width: s.size, height: s.size, color: s.white ? "rgba(255,255,255,0.9)" : "var(--thread)", x, y, rotate }}
    >
      <motion.svg viewBox="0 0 24 24" className="h-full w-full" style={{ opacity: s.white ? 0.16 : 0.28 }} animate={kick}>
        {SHAPES[s.shape](3)}
      </motion.svg>
    </motion.div>
  );
}
