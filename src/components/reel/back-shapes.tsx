"use client";

import { motion, useAnimationControls } from "motion/react";
import { useEffect, useMemo } from "react";

// Flat shapes floating behind the reel's graphic: each drifts on its own slow loop and turns, every new beat kicks
// them all (a pop and a spin), and every key word said nudges a few. They replace the turning light rays and the
// sweeping streaks, which sat on the screen the whole time as the same beams.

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

type Spec = { x: number; y: number; size: number; shape: number; white: boolean; dx: number; dy: number; period: number; spin: number; delay: number };

export function BackShapes({ seed, pulse, hit, live, dim }: { seed: number; pulse: number; hit: number; live: boolean; dim: boolean }) {
  const specs = useMemo<Spec[]>(() => {
    const r = rng(seed + 7);
    // Spread over a 3 x 3 grid of the frame with jitter, so they never bunch up in one corner.
    return Array.from({ length: 9 }, (_, i) => ({
      x: (i % 3) * 33 + 4 + r() * 22,
      y: Math.floor(i / 3) * 30 + 6 + r() * 20,
      size: 18 + Math.round(r() * 30),
      shape: Math.floor(r() * SHAPES.length),
      white: r() < 0.3,
      dx: 18 + r() * 30,
      dy: 14 + r() * 26,
      period: 9 + r() * 9,
      spin: (r() < 0.5 ? -1 : 1) * (14 + r() * 16),
      delay: -r() * 10,
    }));
  }, [seed]);
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden transition-opacity duration-500" style={{ opacity: dim ? 0.4 : 1 }} aria-hidden>
      {specs.map((s, i) => (
        <Shape key={i} s={s} i={i} pulse={pulse} hit={hit} live={live} />
      ))}
    </div>
  );
}

function Shape({ s, i, pulse, hit, live }: { s: Spec; i: number; pulse: number; hit: number; live: boolean }) {
  const kick = useAnimationControls();
  // A new beat: every shape pops and spins a little, one after another.
  useEffect(() => {
    if (!live) return;
    void kick.start({ scale: [1, 1.45, 1], rotate: [0, s.spin > 0 ? 50 : -50, 0], transition: { duration: 0.6, delay: (i % 5) * 0.04, ease: [0.2, 0.9, 0.2, 1] } });
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps
  // A key word: a few of them bounce.
  useEffect(() => {
    if (!live || hit === 0 || (i + hit) % 3 !== 0) return;
    void kick.start({ scale: [1, 1.25, 1], transition: { duration: 0.35, ease: "easeOut" } });
  }, [hit]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div
      className="absolute"
      style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, color: s.white ? "rgba(255,255,255,0.9)" : "var(--thread)" }}
      initial={false}
      // Each one wanders its own slow loop and keeps turning (still on the held first frame and with reduced motion).
      animate={live ? { x: [0, s.dx, -s.dx * 0.6, 0], y: [0, -s.dy, s.dy * 0.7, 0], rotate: [0, s.spin * 6] } : { x: 0, y: 0, rotate: 0 }}
      transition={live ? { x: { duration: s.period, repeat: Infinity, ease: "easeInOut", delay: s.delay }, y: { duration: s.period * 1.3, repeat: Infinity, ease: "easeInOut", delay: s.delay }, rotate: { duration: s.period * 1.6, repeat: Infinity, ease: "linear" } } : { duration: 0.6 }}
    >
      <motion.svg viewBox="0 0 24 24" className="h-full w-full" style={{ opacity: s.white ? 0.14 : 0.24 }} animate={kick}>
        {SHAPES[s.shape](2.6)}
      </motion.svg>
    </motion.div>
  );
}
