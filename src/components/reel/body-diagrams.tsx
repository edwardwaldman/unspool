"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Visual } from "@/lib/schema";

// Flat 2D explainer diagrams for how-it-works beats, drawn instead of a 3D figure with props when a diagram shows
// the mechanism better: a body with the organs involved lighting up in order, and a loop of steps.

type Anatomy = Extract<Visual, { type: "anatomy" }>;
type Cycle = Extract<Visual, { type: "cycle" }>;

const ACCENT = "var(--thread)";
const FAINT = "rgba(255,255,255,0.14)";
const LINE = "rgba(255,255,255,0.28)";

/** Where each organ sits on the 200 x 330 body, and how it's drawn. */
const ORGAN: Record<Anatomy["parts"][number]["organ"], { x: number; y: number; draw: (fill: string) => React.ReactNode }> = {
  brain: { x: 100, y: 34, draw: (f) => <path d="M82 38c-4-14 6-24 18-24s22 10 18 24c-2 6-8 9-18 9s-16-3-18-9z" fill={f} /> },
  eyes: { x: 100, y: 46, draw: (f) => <g fill={f}><ellipse cx="92" cy="46" rx="4" ry="2.6" /><ellipse cx="108" cy="46" rx="4" ry="2.6" /></g> },
  throat: { x: 100, y: 72, draw: (f) => <rect x="95" y="64" width="10" height="18" rx="4" fill={f} /> },
  heart: { x: 107, y: 112, draw: (f) => <path d="M107 124c-12-8-16-14-16-19 0-5 4-8 8-8 3 0 6 2 8 5 2-3 5-5 8-5 4 0 8 3 8 8 0 5-4 11-16 19z" fill={f} /> },
  lungs: { x: 100, y: 108, draw: (f) => <g fill={f}><path d="M93 92c-10 2-18 14-18 30 0 8 4 12 10 12s9-3 9-10V92z" /><path d="M107 92c10 2 18 14 18 30 0 8-4 12-10 12s-9-3-9-10V92z" /></g> },
  stomach: { x: 110, y: 150, draw: (f) => <path d="M104 138c8-4 18 0 18 10s-8 16-18 14c-6-1-8-6-4-9 4-3 6-6 4-15z" fill={f} /> },
  liver: { x: 88, y: 146, draw: (f) => <path d="M72 142c6-6 22-8 30-4 4 3 2 9-4 12-8 4-20 4-26 0-2-2-2-5 0-8z" fill={f} /> },
  kidneys: { x: 100, y: 176, draw: (f) => <g fill={f}><ellipse cx="86" cy="176" rx="6" ry="10" /><ellipse cx="114" cy="176" rx="6" ry="10" /></g> },
  adrenals: { x: 100, y: 163, draw: (f) => <g fill={f}><path d="M80 166l6-9 6 9z" /><path d="M108 166l6-9 6 9z" /></g> },
  intestines: { x: 100, y: 200, draw: (f) => <path d="M80 190h40v8H86v8h34v8H80v-8h0v0z" fill="none" stroke={f} strokeWidth="5" strokeLinejoin="round" /> },
  muscles: { x: 74, y: 120, draw: (f) => <g fill={f}><ellipse cx="66" cy="118" rx="6" ry="16" /><ellipse cx="134" cy="118" rx="6" ry="16" /><ellipse cx="88" cy="248" rx="8" ry="24" /><ellipse cx="112" cy="248" rx="8" ry="24" /></g> },
  bones: { x: 100, y: 150, draw: (f) => <g stroke={f} strokeWidth="3" strokeLinecap="round" fill="none"><path d="M100 82v128" /><path d="M66 100l-6 60M134 100l6 60M88 222v96M112 222v96" /></g> },
  skin: { x: 140, y: 90, draw: (f) => <path d={BODY} fill="none" stroke={f} strokeWidth="3" /> },
  blood: { x: 118, y: 200, draw: (f) => <g stroke={f} strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M107 112c0 30-4 60-10 100v100M107 112c4 30 8 60 10 100v100M100 100c-14 10-28 20-34 60M114 100c14 10 26 20 32 60" /></g> },
  nerves: { x: 100, y: 120, draw: (f) => <g stroke={f} strokeWidth="2" fill="none" strokeLinecap="round"><path d="M100 50v160" /><path d="M100 100l-30 20M100 100l30 20M100 140l-24 14M100 140l24 14M100 200l-14 60M100 200l14 60" /></g> },
};

/** The body outline (front view), on a 200 x 330 grid. */
const BODY =
  "M100 12c16 0 26 12 26 28s-10 28-26 28-26-12-26-28 10-28 26-28zM88 70h24l2 12c14 2 26 8 30 16l10 60c1 6-8 8-10 2l-10-48-4 50 2 60-6 110c0 6-12 6-12 0l-6-104h-4l-6 104c0 6-12 6-12 0l-6-110 2-60-4-50-10 48c-2 6-11 4-10-2l10-60c4-8 16-14 30-16z";

/** A body with the parts involved lighting up one after another, each with a label and what it does. */
export function AnatomyVisual({ v, progress }: { v: Anatomy; progress: number }) {
  const reduce = useReducedMotion();
  const n = v.parts.length;
  const lit = (k: number) => progress >= 0.08 + (k * 0.72) / Math.max(1, n);
  // Labels sit on the side of the organ, stacked so they never overlap.
  const sides = v.parts.map((p, k) => (ORGAN[p.organ].x < 100 ? "l" : ORGAN[p.organ].x > 100 ? "r" : k % 2 ? "r" : "l"));
  const rows = { l: 0, r: 0 };
  const ys = sides.map((s, k) => {
    const want = ORGAN[v.parts[k].organ].y;
    const y = Math.max(want, 30 + rows[s as "l" | "r"] * 64);
    rows[s as "l" | "r"]++;
    return Math.min(y, 300);
  });
  return (
    <div className="flex w-full flex-col items-center px-[4cqw]" data-testid="anatomy">
      {v.title && <div className="mb-[2cqw] text-center font-hook text-[6cqw] font-extrabold uppercase leading-tight text-white">{v.title}</div>}
      <svg viewBox="-66 4 332 322" className="w-full max-w-[100cqw]" style={{ fontFamily: "var(--font-hook, inherit)" }} aria-hidden>
        <path d={BODY} fill="rgba(255,255,255,0.06)" stroke={LINE} strokeWidth="1.6" />
        {/* every part involved, faint until its turn */}
        {v.parts.map((p, k) => (
          <g key={`f${k}`} opacity={lit(k) ? 0 : 1}>
            {ORGAN[p.organ].draw(FAINT)}
          </g>
        ))}
        {v.parts.map((p, k) => {
          const o = ORGAN[p.organ];
          const on = lit(k);
          const left = sides[k] === "l";
          const lx = left ? -62 : 262;
          const y = ys[k];
          return (
            <g key={k}>
              <motion.g
                initial={false}
                animate={on ? { opacity: 1, scale: reduce ? 1 : [1, 1.08, 1] } : { opacity: 0, scale: 1 }}
                transition={on ? { opacity: { duration: 0.3 }, scale: { duration: 1.6, repeat: Infinity, ease: "easeInOut" } } : { duration: 0.2 }}
                style={{ transformOrigin: `${o.x}px ${o.y}px`, filter: "drop-shadow(0 0 6px var(--thread))" }}
              >
                {o.draw(ACCENT)}
              </motion.g>
              <motion.g initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.35, delay: on ? 0.15 : 0 }}>
                <polyline points={`${o.x},${o.y} ${left ? o.x - 18 : o.x + 18},${y} ${left ? -8 : 208},${y}`} fill="none" stroke={ACCENT} strokeWidth="1.4" />
                <circle cx={o.x} cy={o.y} r="2.6" fill={ACCENT} />
                <text x={lx} y={y - 4} textAnchor={left ? "start" : "end"} fill="#fff" fontSize="15" fontWeight="800" letterSpacing="0.3">
                  {p.label.toUpperCase()}
                </text>
                {p.note && (
                  <text x={lx} y={y + 14} textAnchor={left ? "start" : "end"} fill="rgba(255,255,255,0.75)" fontSize="12" fontWeight="600">
                    {p.note}
                  </text>
                )}
              </motion.g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Steps around a loop with arrows between them; each lights up in turn and a dot keeps travelling round. */
export function CycleVisual({ v, progress }: { v: Cycle; progress: number }) {
  const reduce = useReducedMotion();
  const n = v.steps.length;
  const R = 112, C = 160;
  // An even number of steps starts off-centre, so none sits level with the title in the middle.
  const start = -Math.PI / 2 + (n % 2 === 0 ? Math.PI / n : 0);
  const at = (k: number) => {
    const a = start + (k / n) * Math.PI * 2;
    return { x: C + Math.cos(a) * R, y: C + Math.sin(a) * R, a };
  };
  const lit = (k: number) => progress >= 0.06 + (k * 0.7) / n;
  const arc = (k: number) => {
    // From just after step k to just before step k+1, along the circle.
    const gap = 0.32;
    const a0 = start + ((k + gap) / n) * Math.PI * 2;
    const a1 = start + ((k + 1 - gap) / n) * Math.PI * 2;
    const p0 = { x: C + Math.cos(a0) * R, y: C + Math.sin(a0) * R };
    const p1 = { x: C + Math.cos(a1) * R, y: C + Math.sin(a1) * R };
    return { d: `M${p0.x} ${p0.y} A${R} ${R} 0 0 1 ${p1.x} ${p1.y}`, end: p1, a: a1 };
  };
  return (
    <div className="relative mx-auto aspect-square w-[88cqw]" data-testid="cycle">
      <svg viewBox="0 0 320 320" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx={C} cy={C} r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1.5" />
        {v.steps.map((_, k) => {
          const { d, end, a } = arc(k);
          const on = lit((k + 1) % n) || (k === n - 1 && progress > 0.85);
          const tip = a + Math.PI / 2; // direction of travel at the arrow's end
          return (
            <g key={k} opacity={on ? 1 : 0.3}>
              <path d={d} fill="none" stroke={on ? ACCENT : LINE} strokeWidth="2.6" strokeLinecap="round" />
              <path
                d={`M${end.x} ${end.y} l${Math.cos(tip + 2.6) * 9} ${Math.sin(tip + 2.6) * 9} M${end.x} ${end.y} l${Math.cos(tip - 2.6) * 9} ${Math.sin(tip - 2.6) * 9}`}
                stroke={on ? ACCENT : LINE}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </g>
          );
        })}
        {!reduce && (
          <motion.g style={{ transformOrigin: `${C}px ${C}px` }} animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: "linear" }}>
            <circle cx={C} cy={C - R} r="5" fill={ACCENT} style={{ filter: "drop-shadow(0 0 6px var(--thread))" }} />
          </motion.g>
        )}
      </svg>
      {v.title && (
        <div className="absolute inset-[32%] flex items-center justify-center text-center font-hook text-[4.8cqw] font-extrabold uppercase leading-tight text-white">{v.title}</div>
      )}
      {v.steps.map((st, k) => {
        const p = at(k);
        const on = lit(k);
        return (
          <motion.div
            key={k}
            className="absolute flex w-[30cqw] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-[3cqw] px-[2cqw] py-[1.6cqw] text-center"
            style={{ left: `${(p.x / 320) * 100}%`, top: `${(p.y / 320) * 100}%`, background: on ? ACCENT : "rgba(255,255,255,0.08)", color: on ? "#08110e" : "rgba(255,255,255,0.75)" }}
            initial={false}
            animate={{ scale: on ? 1 : 0.92, opacity: on ? 1 : 0.6 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
          >
            <span className="font-hook text-[3.9cqw] font-extrabold uppercase leading-tight">{st.title}</span>
            {st.sub && <span className="mt-[0.4cqw] text-[2.9cqw] font-medium leading-tight opacity-80">{st.sub}</span>}
          </motion.div>
        );
      })}
    </div>
  );
}
