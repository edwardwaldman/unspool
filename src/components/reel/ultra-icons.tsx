"use client";

import { motion, useReducedMotion } from "motion/react";

/** Flat colours from the reel palette, one per perk (no glow, no gradient). */
export const ULTRA_ICON_COLORS = { film: "#ff8b6c", first: "#f2d36b", pages: "#7fd3a6", clean: "#9db8ff", rocket: "#e59cff", summary: "#e59cff", longer: "#f2d36b", bell: "#9db8ff", gift: "#f2d36b", unlock: "#9db8ff" } as const;
export type UltraIconKind = keyof typeof ULTRA_ICON_COLORS;

const INK = "#0f1d18";
const loop = (duration: number, delay = 0) => ({ duration, delay, repeat: Infinity, ease: "easeInOut" as const });

/**
 * Small looping icons for the Ultra card, each drawn for its perk: a film strip that runs, a "1" that jumps to the
 * front, pages that fan out, a sparkle that wipes the frame clean, summary lines that write themselves, a rocket that
 * lifts off. Still when the viewer asks
 * for reduced motion.
 */
export function UltraIcon({ kind }: { kind: UltraIconKind }) {
  const still = useReducedMotion();
  const a = (v: object) => (still ? {} : v);
  return (
    <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px]" style={{ background: ULTRA_ICON_COLORS[kind] }} aria-hidden>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" overflow="hidden">
        {kind === "film" && (
          <>
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <motion.g {...a({ animate: { x: [0, -6] }, transition: { duration: 0.9, repeat: Infinity, ease: "linear" } })}>
              {[0, 6, 12, 18, 24].map((x) => (
                <g key={x}>
                  <rect x={x + 3.5} y="6.5" width="2.4" height="2" rx="0.4" fill={INK} stroke="none" />
                  <rect x={x + 3.5} y="15.5" width="2.4" height="2" rx="0.4" fill={INK} stroke="none" />
                </g>
              ))}
            </motion.g>
            <path d="M10 10.2v3.6l3.2-1.8z" fill={INK} />
          </>
        )}
        {kind === "first" && (
          <>
            <path d="M4 19h16" />
            <motion.g {...a({ animate: { y: [2, -2, 2] }, transition: loop(1.2) })}>
              <path d="M10 8l2.5-2v9" />
              <path d="M10 15h5" />
            </motion.g>
            <motion.path d="M5 12l-1.5 1.5M19 12l1.5 1.5" {...a({ animate: { opacity: [0.2, 1, 0.2] }, transition: loop(1.2) })} />
          </>
        )}
        {kind === "pages" && (
          <>
            {[0, 1, 2].map((i) => (
              <motion.rect
                key={i}
                x="6"
                y="4"
                width="12"
                height="16"
                rx="1.5"
                fill={ULTRA_ICON_COLORS.pages}
                style={{ originX: "50%", originY: "100%" }}
                {...a({ animate: { rotate: [0, (i - 1) * 12, 0] }, transition: loop(1.8, 0.1 * i) })}
              />
            ))}
            <path d="M9 9h6M9 12h6M9 15h4" />
          </>
        )}
        {kind === "clean" && (
          <>
            <rect x="3.5" y="5" width="17" height="14" rx="2" />
            <motion.path
              d="M12 8.2l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"
              fill={INK}
              style={{ originX: "50%", originY: "50%" }}
              {...a({ animate: { scale: [0.7, 1.15, 0.7], rotate: [0, 45, 0] }, transition: loop(1.6) })}
            />
          </>
        )}
        {kind === "gift" && (
          <>
            <rect x="4" y="10" width="16" height="10" rx="1.5" />
            <motion.g style={{ originX: "50%", originY: "100%" }} {...a({ animate: { y: [0, -2.5, 0], rotate: [0, -6, 0] }, transition: loop(1.4) })}>
              <rect x="3" y="7" width="18" height="3.5" rx="1" fill={ULTRA_ICON_COLORS.gift} />
              <path d="M12 7c-1.5-3-5-3-5-.8C7 7 9 7 12 7zm0 0c1.5-3 5-3 5-.8C17 7 15 7 12 7z" />
            </motion.g>
            <path d="M12 10.5V20" />
          </>
        )}
        {kind === "bell" && (
          <motion.g style={{ originX: "50%", originY: "15%" }} {...a({ animate: { rotate: [0, -14, 12, -8, 5, 0, 0] }, transition: { duration: 1.8, repeat: Infinity, ease: "easeInOut", times: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 1] } })}>
            <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" fill={ULTRA_ICON_COLORS.bell} />
            <path d="M10.2 20a2 2 0 0 0 3.6 0" />
          </motion.g>
        )}
        {kind === "longer" && (
          <>
            <motion.rect x="7" width="10" rx="2" {...(still ? { y: 4, height: 16 } : { initial: { y: 8, height: 8 }, animate: { y: [8, 3, 3, 8], height: [8, 18, 18, 8] }, transition: { duration: 2, repeat: Infinity, ease: "easeInOut", times: [0, 0.4, 0.8, 1] } })} />
            <path d="M10.6 10.3v3.4l3-1.7z" fill={INK} />
          </>
        )}
        {kind === "summary" && (
          <>
            <rect x="5" y="3.5" width="14" height="17" rx="2" />
            {[0, 1, 2].map((i) => (
              <motion.path
                key={i}
                d={`M8.5 ${8.5 + i * 3.5}h${i === 2 ? 4.5 : 7}`}
                style={{ originX: 0 }}
                {...a({ animate: { scaleX: [0, 1, 1, 0] }, transition: { duration: 2.2, delay: i * 0.25, repeat: Infinity, ease: "easeInOut", times: [0, 0.35, 0.8, 1] } })}
              />
            ))}
          </>
        )}
        {kind === "unlock" && (
          <>
            <rect x="5" y="11" width="14" height="10" rx="2" fill={ULTRA_ICON_COLORS.unlock} />
            <motion.path d="M8 11V7a4 4 0 0 1 7.5-1.9" {...a({ animate: { y: [0, -2.2, 0], rotate: [0, -10, 0] }, transition: loop(1.4) })} style={{ originX: "8px", originY: "11px" }} />
            <path d="M12 15v2.2" />
          </>
        )}
        {kind === "rocket" && (
          <motion.g {...a({ animate: { y: [1.5, -1.5, 1.5] }, transition: loop(1.1) })}>
            <path d="M12 3c3 2 4.5 5.5 4 10l-2.2 2.2h-3.6L8 13c-.5-4.5 1-8 4-10z" fill={ULTRA_ICON_COLORS.rocket} />
            <circle cx="12" cy="9" r="1.6" />
            <motion.path d="M10.5 17.5l-.8 2.5M13.5 17.5l.8 2.5M12 18v3" {...a({ animate: { opacity: [1, 0.25, 1] }, transition: loop(0.5) })} />
          </motion.g>
        )}
      </svg>
    </span>
  );
}
