"use client";

import { motion, useReducedMotion } from "motion/react";

// Experiment: a loading animation built from the Unspool logo. The thread pays out from the spool into the reel,
// the spool's lime core winds down as it goes, the reel fills with lime from the bottom and the play button pops,
// then it rewinds and goes again. Same shapes as public/icon.svg (64x64).
const CREAM = "#e9f0e4";
const LIME = "#d3f05a";
const INK = "#0f1d18";
const LOOP = 2.6; // seconds per cycle

export function LogoLoader({ size = 96, label }: { size?: number; label?: string }) {
  const reduce = useReducedMotion();
  const t = { duration: LOOP, repeat: Infinity, ease: "easeInOut" as const };
  return (
    <div className="flex flex-col items-center gap-3" role="status" aria-label={label ?? "Loading"}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
        <rect width="64" height="64" rx="14" fill={INK} />
        {/* spool flanges */}
        <rect x="8" y="10" width="26" height="5" rx="1.5" fill={CREAM} />
        <rect x="8" y="49" width="26" height="5" rx="1.5" fill={CREAM} />
        {/* the wound core and its bands: narrow as the thread pays out, then wind back */}
        <motion.g
          style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
          initial={false}
          animate={reduce ? undefined : { scaleX: [1, 0.42, 0.42, 1] }}
          transition={{ ...t, times: [0, 0.45, 0.8, 1] }}
        >
          <rect x="12" y="15" width="18" height="34" rx="2" fill={LIME} />
          {[23, 31, 39].map((y) => (
            <rect key={y} x="12" y={y} width="18" height="2" fill={INK} />
          ))}
        </motion.g>
        {/* the thread drawing from the spool to the reel */}
        <motion.path
          d="M30 19 H46 V24"
          fill="none"
          stroke={LIME}
          strokeWidth="3"
          strokeLinecap="round"
          initial={false}
          animate={reduce ? undefined : { pathLength: [0, 1, 1, 0] }}
          transition={{ ...t, times: [0, 0.3, 0.8, 1] }}
        />
        {/* the reel, filling with lime from the bottom */}
        <rect x="38" y="24" width="18" height="30" rx="2.5" fill={CREAM} />
        <motion.rect
          x="38"
          y="24"
          width="18"
          height="30"
          rx="2.5"
          fill={LIME}
          style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
          initial={false}
          animate={reduce ? { scaleY: 0 } : { scaleY: [0, 0, 1, 1, 0] }}
          transition={{ ...t, times: [0, 0.3, 0.62, 0.85, 1] }}
        />
        {/* play button pops when the reel is full */}
        <motion.path
          d="M44 32 L52 39 L44 46 Z"
          fill={INK}
          style={{ transformOrigin: "47px 39px", transformBox: "view-box" }}
          initial={false}
          animate={reduce ? undefined : { scale: [1, 1, 1.35, 1, 1] }}
          transition={{ ...t, times: [0, 0.6, 0.68, 0.76, 1] }}
        />
      </svg>
      {label && <span className="text-[14px] font-semibold text-ink">{label}</span>}
    </div>
  );
}
