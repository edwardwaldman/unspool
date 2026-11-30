"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Mood, Visual } from "@/lib/schema";
import { sentenceCase } from "./text";

// Flat 2D people for the reels: a figure in one of a few poses and expressions, with varied skin tones, hair and
// clothes, so examples, stories and conversations have real people in them instead of only boxes and icons.

export type Pose = "idle" | "wave" | "point" | "think" | "cheer" | "worried" | "explain";
export type Face = "happy" | "neutral" | "worried" | "surprised";

const SKIN = ["#f2c9a0", "#d9a274", "#b97a4f", "#8a5634", "#5e3a22", "#f7d7bd"];
const SHIRT = ["#ff8a5c", "#5cc8ff", "#b48cff", "#ffd84d", "#4fd69c", "#ff6f9f"];
const HAIR = ["#2b1d14", "#5a3a22", "#1c1c1c", "#a8642c", "#e0b25a", "#3d2a1e"];

/** A stable number from a string, so the same person keeps the same look through a reel. */
function seed(s: string) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

// Arm end points (elbow, hand) for each pose, on a 100 x 160 figure; shoulders at (36,70) and (64,70).
const ARMS: Record<Pose, [[number, number, number, number], [number, number, number, number]]> = {
  idle: [[30, 88, 30, 106], [70, 88, 70, 106]],
  wave: [[30, 88, 30, 106], [80, 58, 84, 36]],
  point: [[30, 88, 30, 106], [80, 66, 96, 60]],
  think: [[30, 88, 30, 106], [72, 82, 58, 54]],
  cheer: [[22, 52, 18, 30], [78, 52, 82, 30]],
  worried: [[26, 66, 40, 46], [74, 66, 60, 46]],
  explain: [[22, 86, 12, 76], [78, 86, 88, 76]],
};

function Mouth({ face }: { face: Face }) {
  if (face === "happy") return <path d="M43 44c3 4 11 4 14 0" fill="none" stroke="#1d1410" strokeWidth="2.4" strokeLinecap="round" />;
  if (face === "worried") return <path d="M43 47c3-4 11-4 14 0" fill="none" stroke="#1d1410" strokeWidth="2.4" strokeLinecap="round" />;
  if (face === "surprised") return <ellipse cx="50" cy="45" rx="3.2" ry="4" fill="#1d1410" />;
  return <path d="M44 45h12" stroke="#1d1410" strokeWidth="2.4" strokeLinecap="round" />;
}

function Hair({ style, color }: { style: number; color: string }) {
  switch (style % 4) {
    case 0: // short
      return <path d="M30 34c0-14 9-22 20-22s20 8 20 22c-4-6-10-9-20-9s-16 3-20 9z" fill={color} />;
    case 1: // long
      return <path d="M28 36c0-16 10-24 22-24s22 8 22 24v22c-3 0-5-2-5-6V34c-4-5-9-7-17-7s-13 2-17 7v18c0 4-2 6-5 6z" fill={color} />;
    case 2: // bun
      return (
        <g fill={color}>
          <circle cx="50" cy="10" r="7" />
          <path d="M30 34c0-14 9-21 20-21s20 7 20 21c-5-6-11-8-20-8s-15 2-20 8z" />
        </g>
      );
    default: // curly
      return (
        <g fill={color}>
          {[32, 40, 50, 60, 68].map((x, i) => (
            <circle key={i} cx={x} cy={i % 2 ? 16 : 20} r="8" />
          ))}
        </g>
      );
  }
}

/** One person. `who` picks their look (skin, hair, shirt) and keeps it the same wherever they appear. */
export function Person2D({ who, pose = "idle", face = "happy", size = 120, bob = true }: { who: string; pose?: Pose; face?: Face; size?: number; bob?: boolean }) {
  const reduce = useReducedMotion();
  const n = seed(who || "person");
  // Unsigned shifts: a signed one went negative for big seeds and picked no colour at all (a black shirt).
  const skin = SKIN[n % SKIN.length], shirt = SHIRT[(n >>> 3) % SHIRT.length], hair = HAIR[(n >>> 6) % HAIR.length];
  const [l, r] = ARMS[pose];
  const arm = (sx: number, [ex, ey, hx, hy]: [number, number, number, number], key: string) => (
    <g key={key}>
      <path d={`M${sx} 70L${ex} ${ey}L${hx} ${hy}`} fill="none" stroke={shirt} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={hx} cy={hy} r="5" fill={skin} />
    </g>
  );
  const wave = pose === "wave" && !reduce;
  return (
    <motion.svg
      viewBox="0 0 100 160"
      width={size * 0.625}
      height={size}
      aria-hidden
      animate={bob && !reduce ? { y: [0, -3, 0] } : undefined}
      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      style={{ overflow: "visible" }}
    >
      <ellipse cx="50" cy="156" rx="26" ry="4" fill="rgba(0,0,0,0.25)" />
      {/* legs */}
      <rect x="38" y="112" width="10" height="42" rx="5" fill="#2a3346" />
      <rect x="52" y="112" width="10" height="42" rx="5" fill="#2a3346" />
      {/* body */}
      <path d="M34 66c0-6 6-10 16-10s16 4 16 10l2 50H32z" fill={shirt} />
      {arm(36, l, "l")}
      {wave ? (
        <motion.g style={{ transformOrigin: "64px 70px" }} animate={{ rotate: [0, 14, -6, 14, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 0.6 }}>
          {arm(64, r, "r")}
        </motion.g>
      ) : (
        arm(64, r, "r")
      )}
      {/* neck and head */}
      <rect x="45" y="50" width="10" height="10" rx="3" fill={skin} />
      <circle cx="50" cy="36" r="19" fill={skin} />
      <Hair style={n >>> 9} color={hair} />
      <circle cx="43" cy="36" r="2.4" fill="#1d1410" />
      <circle cx="57" cy="36" r="2.4" fill="#1d1410" />
      {face === "worried" && <path d="M38 29l8 2M62 29l-8 2" stroke="#1d1410" strokeWidth="2" strokeLinecap="round" />}
      <Mouth face={face} />
    </motion.svg>
  );
}

type People = Extract<Visual, { type: "people" }>;

/** People in the beat: side by side, each with a label under them and an optional speech bubble that pops up in turn. */
export function PeopleVisual({ v, progress }: { v: People; progress: number }) {
  const n = v.people.length;
    // As big as the stage allows (FitHeight shrinks the group if it runs out of height): people are the picture here.
  const size = n === 1 ? 330 : n === 2 ? 270 : 200;
  return (
    <div className="flex w-full flex-col items-center px-[4cqw]" data-testid="people">
      {v.title && <div className="mb-[3cqw] text-center font-hook text-[7cqw] font-extrabold leading-tight tracking-[-0.01em] text-white">{sentenceCase(v.title)}</div>}
      <div className="relative flex w-full items-end justify-center gap-[4cqw]">
        {/* a soft floor under them, so they stand somewhere instead of floating in the dark */}
        <span aria-hidden className="pointer-events-none absolute bottom-[7cqw] left-1/2 h-[14cqw] w-[92cqw] -translate-x-1/2 rounded-[50%]" style={{ background: "radial-gradient(closest-side, color-mix(in srgb, var(--thread) 22%, transparent), transparent)" }} />
        {v.people.map((p, k) => {
          const shown = progress >= (k / Math.max(1, n)) * 0.5;
          const talking = p.says && progress >= 0.12 + (k * 0.6) / n;
          return (
            <motion.div
              key={k}
              className="flex min-w-0 flex-1 flex-col items-center"
              initial={{ opacity: 0, y: 24 }}
              animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
            >
              <div className="relative flex min-h-[18cqw] w-full items-end justify-center">
                {p.says && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.6, y: 8 }}
                    animate={talking ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.6, y: 8 }}
                    transition={{ type: "spring", stiffness: 320, damping: 18 }}
                    className={`relative mb-[2.4cqw] min-w-[24cqw] rounded-[4cqw] bg-white px-[3.4cqw] py-[2.2cqw] text-center font-bold leading-[1.15] text-[#111] shadow-[0_8px_20px_rgba(0,0,0,.35)] [text-wrap:balance] ${n === 1 ? "max-w-[72cqw] text-[6.2cqw]" : n === 2 ? "max-w-[44cqw] text-[5.2cqw]" : "max-w-[30cqw] text-[4.4cqw]"}`}
                    style={{ transformOrigin: "50% 100%" }}
                  >
                    {p.says}
                    <span className="absolute -bottom-[1.6cqw] left-1/2 h-[3.4cqw] w-[3.4cqw] -translate-x-1/2 rotate-45 rounded-[0.8cqw] bg-white" />
                  </motion.div>
                )}
              </div>
              <Person2D who={p.label || `p${k}`} pose={p.pose} face={p.face} size={size} />
              {p.label && <div className={`mt-[2cqw] max-w-full rounded-full bg-[color:var(--thread)] px-[3.6cqw] py-[1.3cqw] text-center font-hook font-extrabold leading-tight text-[#08110e] ${n === 3 ? "text-[4.4cqw]" : "text-[5.2cqw]"}`}>{sentenceCase(p.label)}</div>}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/** The guide who stands beside a simple visual and reacts to the beat (waves at the hook, worries at a warning). */
export function Guide({ mood, who = "unspool-guide", still = false }: { mood?: Mood; /** Picks the person, so each reel has its own guide. */ who?: string; /** The held first frame: standing still. */ still?: boolean }) {
  const pose: Pose = mood === "hot" ? "wave" : mood === "warn" ? "worried" : mood === "win" ? "cheer" : "point";
  const face: Face = mood === "warn" ? "worried" : mood === "hot" ? "surprised" : "happy";
  return (
    // In the strip ReelMedia keeps free under the visual (GUIDE_ROOM), standing on the bottom of the stage.
    <motion.div
      className="pointer-events-none absolute bottom-0 left-[2cqw] z-[6]"
      initial={still ? false : { opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.15 }}
      aria-hidden
    >
      <Person2D who={who} pose={pose} face={face} size={GUIDE_SIZE} bob={!still} />
    </motion.div>
  );
}

/** How tall the guide stands (px). */
export const GUIDE_SIZE = 164;

/** Hand-drawn doodles (sparkles, squiggles, arrows, rings) floating around the edges of a flat beat, in the reel's colour. */
export function Doodles({ seedKey }: { seedKey: string }) {
  const reduce = useReducedMotion();
  const n = seed(seedKey);
  const shapes = [
    <path key="s" d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z" fill="currentColor" />,
    <path key="q" d="M2 14c4-8 8 8 12 0s8 8 12 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />,
    <circle key="o" cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.6" />,
    <path key="p" d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />,
    <path key="a" d="M3 18C8 6 16 6 21 10m0 0l-5-1m5 1l-2 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />,
    <path key="t" d="M12 3l9 16H3z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />,
  ];
  // Side margins and the strip under the top bar only, so a doodle never sits on a card, the captions or the side buttons.
  const spots = [
    [2, 15], [90, 13], [3, 34], [91, 30], [2, 52], [1, 70],
  ];
  return (
    <div className="pointer-events-none absolute inset-0 z-[4] text-[color:var(--thread)]" aria-hidden>
      {spots.map(([x, y], i) => {
        const shape = shapes[(n + i * 5) % shapes.length];
        const size = 26 + ((n >>> (i + 2)) % 4) * 9;
        return (
          <motion.svg
            key={`${seedKey}-${i}`}
            viewBox="0 0 24 24"
            width={size}
            height={size}
            className="absolute opacity-[0.32]"
            style={{ left: `${x}%`, top: `${y}%` }}
            initial={{ opacity: 0, scale: 0.4, rotate: -20 }}
            animate={reduce ? { opacity: 0.32, scale: 1, rotate: 0 } : { opacity: 0.32, scale: 1, rotate: [0, 8, 0], y: [0, -6, 0] }}
            transition={{ opacity: { duration: 0.4, delay: i * 0.06 }, scale: { duration: 0.4, delay: i * 0.06 }, rotate: { duration: 4 + i, repeat: Infinity }, y: { duration: 3 + i * 0.5, repeat: Infinity } }}
          >
            {shape}
          </motion.svg>
        );
      })}
    </div>
  );
}
