"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Mood, Visual } from "@/lib/schema";
import { cueOf, sentenceCase, type WordTiming } from "./text";

// Flat 2D people for the reels: a figure in one of a few poses and expressions, with varied skin tones, hair and
// clothes, so examples, stories and conversations have real people in them instead of only boxes and icons.

export type Pose = "idle" | "wave" | "point" | "think" | "cheer" | "worried" | "explain";
export type Face = "happy" | "neutral" | "worried" | "surprised";

const SKIN = ["#f2c9a0", "#d9a274", "#b97a4f", "#8a5634", "#5e3a22", "#f7d7bd"];
const SHIRT = ["#ff8a5c", "#5cc8ff", "#b48cff", "#ffd84d", "#4fd69c", "#ff6f9f"];
const HAIR = ["#2b1d14", "#5a3a22", "#1c1c1c", "#a8642c", "#e0b25a", "#3d2a1e"];

/**
 * A stable number from a string, so the same person keeps the same look through a reel. Every bit depends on every
 * letter: the old sum-and-multiply hash changed only its lowest bits when just the last letter changed, so the guides
 * of a series ("guide-1", "guide-2", ...) all wore the same blue shirt and the same hair, a shade of skin apart.
 */
function seed(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

// Arm end points (elbow, hand) for each pose, on a 100 x 160 figure; shoulders at (36,70) and (64,70).
const ARMS: Record<Pose, [[number, number, number, number], [number, number, number, number]]> = {
  idle: [[30, 88, 30, 106], [70, 88, 70, 106]],
  wave: [[30, 88, 30, 106], [80, 58, 84, 36]],
  point: [[30, 88, 30, 106], [80, 66, 96, 60]],
  think: [[30, 88, 30, 106], [74, 82, 60, 57]],
  cheer: [[22, 52, 18, 30], [78, 52, 82, 30]],
  worried: [[22, 58, 32, 31], [78, 58, 68, 31]],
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

/** Upper arm and forearm length on the 100 x 160 figure. */
const ARM = 17;

/**
 * The pointing arm aimed `deg` degrees above the horizontal (to the right): nearly straight, the elbow a touch lower
 * than the line to the hand, so it reads as pointing at something up there rather than waving.
 */
function aimedArm(deg: number): [number, number, number, number] {
  const a = (deg * Math.PI) / 180, b = ((deg - 12) * Math.PI) / 180;
  const ex = 64 + ARM * Math.cos(b), ey = 70 - ARM * Math.sin(b);
  return [ex, ey, ex + ARM * Math.cos(a), ey - ARM * Math.sin(a)];
}

/** One person. `who` picks their look (skin, hair, shirt) and keeps it the same wherever they appear. */
export function Person2D({ who, pose = "idle", face = "happy", size = 120, bob = true, aim, fit = false, flip = false }: {
  who: string;
  pose?: Pose;
  face?: Face;
  size?: number;
  bob?: boolean;
  /** Pointing: the angle (degrees above the horizontal, to the right) to point at; level when unset. */
  aim?: number;
  /** Never wider than the box it stands in (its height follows): beside other people, each keeps to their own column. */
  fit?: boolean;
  /** Faces left: a person at the right end pointing points back at the others, not off the edge of the screen. */
  flip?: boolean;
}) {
  const reduce = useReducedMotion();
  const n = seed(who || "person");
  // Unsigned shifts: a signed one went negative for big seeds and picked no colour at all (a black shirt).
  const skin = SKIN[n % SKIN.length], shirt = SHIRT[(n >>> 3) % SHIRT.length], hair = HAIR[(n >>> 6) % HAIR.length];
  const pointing = pose === "point";
  const l = ARMS[pose][0], r = pointing && aim !== undefined ? aimedArm(aim) : ARMS[pose][1];
  // A pointing hand has a finger out along the forearm (a round fist at the end of a level arm read as a wave).
  const fa = Math.atan2(r[1] - r[3], r[2] - r[0]);
  // The eyes look where the hand points.
  const look = pointing ? { x: 1.1 * Math.cos(fa), y: -1.1 * Math.sin(fa) } : { x: 0, y: 0 };
  const arm = (sx: number, [ex, ey, hx, hy]: [number, number, number, number], key: string, finger = false) => (
    <g key={key}>
      <path d={`M${sx} 70L${ex} ${ey}L${hx} ${hy}`} fill="none" stroke={shirt} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      {finger && <path d={`M${hx} ${hy}l${(8 * Math.cos(fa)).toFixed(2)} ${(-8 * Math.sin(fa)).toFixed(2)}`} stroke={skin} strokeWidth="3.6" strokeLinecap="round" />}
      <circle cx={hx} cy={hy} r="5" fill={skin} />
    </g>
  );
  const wave = pose === "wave" && !reduce;
  // Hands that go up to the head are drawn over it: drawn under it, a worried person's hands vanished into their
  // cheeks (the arms seemed to end in the face) and a thinking hand was a sliver under the chin.
  const handsUp = pose === "worried" || pose === "think";
  const arms = (
    <>
      {arm(36, l, "l")}
      {wave ? (
        <motion.g style={{ transformOrigin: "64px 70px" }} animate={{ rotate: [0, 14, -6, 14, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 0.6 }}>
          {arm(64, r, "r")}
        </motion.g>
      ) : (
        arm(64, r, "r", pointing)
      )}
    </>
  );
  return (
    <motion.svg
      viewBox="0 0 100 160"
      width={size * 0.625}
      height={size}
      aria-hidden
      animate={bob && !reduce ? { y: [0, -3, 0] } : undefined}
      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      style={fit ? { overflow: "visible", maxWidth: "100%", height: "auto" } : { overflow: "visible" }}
    >
      <g transform={flip ? "matrix(-1 0 0 1 100 0)" : undefined}>
        <ellipse cx="50" cy="156" rx="26" ry="4" fill="rgba(0,0,0,0.25)" />
        {/* legs */}
        <rect x="38" y="112" width="10" height="42" rx="5" fill="#2a3346" />
        <rect x="52" y="112" width="10" height="42" rx="5" fill="#2a3346" />
        {/* body */}
        <path d="M34 66c0-6 6-10 16-10s16 4 16 10l2 50H32z" fill={shirt} />
        {!handsUp && arms}
        {/* neck and head */}
        <rect x="45" y="50" width="10" height="10" rx="3" fill={skin} />
        <circle cx="50" cy="36" r="19" fill={skin} />
        <Hair style={n >>> 9} color={hair} />
        <circle cx={43 + look.x} cy={36 + look.y} r="2.4" fill="#1d1410" />
        <circle cx={57 + look.x} cy={36 + look.y} r="2.4" fill="#1d1410" />
        {face === "worried" && <path d="M38 29l8 2M62 29l-8 2" stroke="#1d1410" strokeWidth="2" strokeLinecap="round" />}
        <Mouth face={face} />
        {handsUp && arms}
      </g>
    </motion.svg>
  );
}

type People = Extract<Visual, { type: "people" }>;

/** People in the beat: side by side, each with a label under them and an optional speech bubble that pops up in turn. */
export function PeopleVisual({ v, progress, timing }: { v: People; progress: number; timing?: WordTiming }) {
  const n = v.people.length;
  // As big as the stage allows (FitHeight shrinks the group if it runs out of height): people are the picture here.
  const size = n === 1 ? 330 : n === 2 ? 270 : 200;
  // A bubble with nothing in it is never drawn, and when nobody speaks no row is kept for bubbles (an empty band
  // above the heads pushed everyone down and shrank them).
  const says = v.people.map((p) => (p.says ?? "").trim());
  const speaks = says.some(Boolean);
  const labels = v.people.map((p) => (p.label ?? "").trim());
  const row = { bubble: 1, person: speaks ? 2 : 1, label: speaks ? 3 : 2 };
  // Each person steps in as the voice names them (the first is there from the start unless the line names them later).
  const shown = (k: number) => progress >= cueOf(timing, v.people[k].label, (k / Math.max(1, n)) * 0.5) - 0.01;
  const enter = (on: boolean) => ({
    initial: { opacity: 0, y: 24 },
    animate: on ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 },
    transition: { type: "spring" as const, stiffness: 260, damping: 20 },
  });
  return (
    <div className="flex w-full flex-col items-center px-[4cqw]" data-testid="people">
      {v.title && <div className="mb-[3cqw] text-center font-hook text-[7cqw] font-extrabold leading-tight tracking-[-0.01em] text-white">{sentenceCase(v.title)}</div>}
      {/* Bubbles, people and labels are three rows of one grid: everyone stands on the same line whatever their
          label (a two-line label lifted that person above the others), and each person keeps to their own column
          (drawn wider than it, a pointing hand or an outstretched arm ran into the next person). */}
      <div className="grid w-full items-end gap-x-[5cqw]" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {speaks &&
          v.people.map((_, k) => {
            const talking = Boolean(says[k]) && progress >= 0.12 + (k * 0.6) / n;
            // Three to a row leaves each bubble a third of the width: one word a line, six lines tall. A bubble whose
            // neighbours say nothing runs wider, out over their heads (toward the middle at either end), its tail
            // still under it over the speaker. It is never narrower than its own column: a short line ("Me?") at an
            // end hugged the outer edge, off to the side of the speaker, with its tail poking out past its corner.
            const wide = n === 3 && !says[k - 1] && !says[k + 1];
            const end = wide && k === 0 ? "start" : wide && k === 2 ? "end" : "center";
            return (
              <div key={`s${k}`} className={`flex min-w-0 ${end === "start" ? "justify-start" : end === "end" ? "justify-end" : "justify-center"}`} style={{ gridRow: row.bubble, gridColumn: k + 1 }}>
                {says[k] && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.6, y: 8 }}
                    animate={talking ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.6, y: 8 }}
                    transition={{ type: "spring", stiffness: 320, damping: 18 }}
                    className={`relative mb-[2.4cqw] shrink-0 rounded-[4cqw] bg-white px-[3cqw] py-[2.2cqw] text-center font-bold leading-[1.15] text-[#111] shadow-[0_8px_20px_rgba(0,0,0,.35)] [overflow-wrap:break-word] [text-wrap:balance] ${n === 1 ? "min-w-[24cqw] max-w-[72cqw] text-[6.2cqw]" : n === 2 ? "min-w-[24cqw] max-w-full text-[5.2cqw]" : wide ? "w-max min-w-full max-w-[44cqw] text-[4.4cqw]" : "max-w-full text-[4.4cqw]"}`}
                    style={{ transformOrigin: end === "start" ? "13.7cqw 100%" : end === "end" ? "calc(100% - 13.7cqw) 100%" : "50% 100%" }}
                  >
                    {says[k]}
                    {/* the tail sits over the speaker: half a column (13.7 cqw) in from the bubble's outer edge */}
                    <span
                      className="absolute -bottom-[1.6cqw] h-[3.4cqw] w-[3.4cqw] -translate-x-1/2 rotate-45 rounded-[0.8cqw] bg-white"
                      style={{ left: end === "start" ? "13.7cqw" : end === "end" ? "calc(100% - 13.7cqw)" : "50%" }}
                    />
                  </motion.div>
                )}
              </div>
            );
          })}
        {/* a flat floor right under their feet, so they stand somewhere instead of floating in the dark */}
        <span
          aria-hidden
          className="pointer-events-none -mb-[3.6cqw] h-[9cqw] self-end justify-self-center rounded-[50%]"
          style={{ gridRow: row.person, gridColumn: "1 / -1", width: n === 1 ? "80%" : "100%", background: "color-mix(in srgb, var(--thread) 12%, transparent)" }}
        />
        {v.people.map((p, k) => (
          <motion.div key={`p${k}`} {...enter(shown(k))} className="flex min-w-0 justify-center" style={{ gridRow: row.person, gridColumn: k + 1 }}>
            {/* A lone person pointing has no one to point at (they pointed level, off at the empty right edge): they raise
                a finger instead, making their point. */}
            <Person2D who={p.label || `p${k}`} pose={p.pose} face={p.face} size={size} fit flip={n > 1 && k === n - 1 && p.pose === "point"} aim={n === 1 && p.pose === "point" ? 60 : undefined} />
          </motion.div>
        ))}
        {labels.some(Boolean) &&
          v.people.map((_, k) => (
            <motion.div key={`l${k}`} {...enter(shown(k))} className="flex min-w-0 justify-center self-start" style={{ gridRow: row.label, gridColumn: k + 1 }}>
              {labels[k] && <div className={`mt-[2cqw] max-w-full rounded-full bg-[color:var(--thread)] px-[3.6cqw] py-[1.3cqw] text-center font-hook font-extrabold leading-tight text-[#08110e] ${n === 3 ? "text-[4.4cqw]" : "text-[5.2cqw]"}`}>{sentenceCase(labels[k])}</div>}
            </motion.div>
          ))}
      </div>
    </div>
  );
}

/** The guide who stands beside a simple visual and reacts to the beat (waves at the hook, worries at a warning). */
export function Guide({ mood, who = "unspool-guide", still = false, size = GUIDE_SIZE, aim }: {
  mood?: Mood;
  /** Picks the person, so each reel has its own guide. */
  who?: string;
  /** The held first frame: standing still. */
  still?: boolean;
  /** How tall the guide stands (px): smaller on a short stage, so the picture above keeps its room. */
  size?: number;
  /** The angle up to the picture from the guide's shoulder: a calm beat's guide points at it (pointing level, the
   * hand pointed at the empty space beside the picture, which sits above the guide). */
  aim?: number;
}) {
  const pose: Pose = mood === "hot" ? "wave" : mood === "warn" ? "worried" : mood === "win" ? "cheer" : "point";
  const face: Face = mood === "warn" ? "worried" : mood === "hot" ? "surprised" : "happy";
  return (
    // In the strip ReelMedia keeps free under the visual (the guide room), standing on the bottom of the stage.
    <motion.div
      className="pointer-events-none absolute bottom-0 z-[6]"
      style={{ left: GUIDE_LEFT }}
      initial={still ? false : { opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      // Leaves with the picture beside it (0.12 s) instead of vanishing in one frame while the picture still fades.
      exit={{ opacity: 0, y: 12, transition: { duration: 0.12 } }}
      transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.15 }}
      aria-hidden
      data-testid="guide"
    >
      <Person2D who={who} pose={pose} face={face} size={size} bob={!still} aim={aim} />
    </motion.div>
  );
}

/** How tall the guide stands at most (px). */
export const GUIDE_SIZE = 164;
/** How far in from the stage's left edge the guide stands (px). */
export const GUIDE_LEFT = 8;
/** Where the guide's pointing shoulder is, from its feet's bottom-left corner (px), for a guide `size` tall. */
export const guideShoulder = (size: number) => ({ x: GUIDE_LEFT + (64 * size) / 160, up: size - (70 * size) / 160 });
