"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { compileExpr } from "@/lib/expr";
import type { GraphVisual, Mood, Visual } from "@/lib/schema";
import { CompareVisual, SpecimenVisual, SwatchVisual, TypesetVisual } from "./design-visuals";
import { AnatomyVisual, CycleVisual } from "./body-diagrams";
import { PeopleVisual } from "./people-2d";
import { cueOf, sentenceCase, type WordTiming } from "./text";

// Full-frame "explainer" visuals (as in hand-made study reels): plotted graphs on a dark grid panel,
// a big equation header, and a big emoji prop. Drawn flat over the whole stage, never in the 3D scene.

export const YELLOW = "#ffd84d";
const PINK = "#ff4f9a";
const RED = "#ff3b4e";
const ORANGE = "#ff9b2f";
const CURVE: Record<string, string> = { cyan: "#25d8ff", pink: "#ff5fb0", yellow: YELLOW, green: "#4dff9a" };

/**
 * Per-beat background, one flat colour each (the brand is flat: no gradients, no glows). The radial glows these used
 * to be turned a lime reel's whole frame into an olive smear and every payoff into a green haze. Each mood is still
 * its own colour: the hook a dark shade of the reel's accent, calm near-black with a hint of it, a warning deep red,
 * the payoff deep green. Dark enough that white captions and the reel's own colours stay what stands out.
 */
export const MOOD_BG: Record<Mood, string> = {
  hot: "color-mix(in srgb, var(--thread) 20%, #080c0b)",
  calm: "color-mix(in srgb, var(--thread) 6%, #080c0b)",
  warn: "#2a0f0b",
  win: "#0a2416",
};

const bold = "font-hook font-extrabold tracking-[-0.01em]";

// ------------------------------------------------------------------ graph

function niceStep(span: number, target = 6) {
  const raw = span / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}
function ticks(lo: number, hi: number) {
  const step = niceStep(hi - lo);
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : +v.toFixed(6));
  return out;
}
const fmt = (v: number) => (Math.abs(v) >= 1000 || (v !== 0 && Math.abs(v) < 0.01) ? v.toExponential(0) : String(+v.toFixed(2)));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

// Close to square (it was 360 x 250, a letterbox strip across the top third of a tall stage), with room for ticks
// big enough to read on a phone.
const W = 340, H = 300, PAD = { l: 34, r: 14, t: 14, b: 28 };
// The panel is drawn about 0.95 px a unit on a phone: ticks at 10.5 came out ~10 px and the labels on points and lines
// ~11 px, too small to read while the curve draws; they're 13 and 14.5 (about 12 and 14 px).
const TICK = 13, MARK = 14.5;

/** Sample a curve densely into SVG path data, breaking at NaN, off-panel blowups, jumps and asymptotes. */
function curvePath(pieces: { f: (x: number) => number; from: number; to: number }[], xr: number[], yr: number[], breaks: number[]) {
  const sx = (x: number) => PAD.l + ((x - xr[0]) / (xr[1] - xr[0])) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + (1 - (y - yr[0]) / (yr[1] - yr[0])) * (H - PAD.t - PAD.b);
  const span = yr[1] - yr[0];
  let d = "";
  for (const pc of pieces) {
    const a = Math.max(xr[0], pc.from), b = Math.min(xr[1], pc.to);
    if (!(a < b)) continue;
    const n = 900;
    let pen = false, prev = NaN, prevX = NaN;
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n;
      const y = pc.f(x);
      const crossed = breaks.some((bx) => (prevX - bx) * (x - bx) <= 0 && prevX !== bx && x !== bx);
      if (!Number.isFinite(y) || Math.abs(y - yr[0]) > span * 6 || Math.abs(y - yr[1]) > span * 6 || crossed || (pen && Math.abs(y - prev) > span * 0.9)) {
        pen = false;
        if (Number.isFinite(y) && !crossed && Math.abs(y - yr[0]) <= span * 6 && Math.abs(y - yr[1]) <= span * 6) {
          d += `M${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;
          pen = true;
        }
      } else {
        d += `${pen ? "L" : "M"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;
        pen = true;
      }
      prev = y;
      prevX = x;
    }
  }
  return d;
}

type Curve = { color: string; pieces: { f: (x: number) => number; from: number; to: number }[] };

/**
 * The curves' SVG paths for the visible range. The panel re-renders on every frame of the beat and each curve is 901
 * samples a piece, so they're sampled again only when the range moves (the zoom, 55-80% of the beat), not on every
 * frame before and after it.
 */
function useCurvePaths(compiled: Curve[], breaks: number[], x0: number, x1: number, y0: number, y1: number) {
  return useMemo(() => compiled.map((c) => ({ color: c.color, d: curvePath(c.pieces, [x0, x1], [y0, y1], breaks) })), [compiled, breaks, x0, x1, y0, y1]);
}

export function GraphPanel({ v, progress }: { v: GraphVisual; progress: number }) {
  const reduce = useReducedMotion();
  const clip = `plot${useId().replace(/[^a-z0-9]/gi, "")}`;
  const p = reduce ? 1 : progress;
  const compiled = useMemo(
    () =>
      v.curves.map((c) => ({
        color: CURVE[c.color] ?? CURVE.cyan,
        pieces: (c.pieces.length ? c.pieces : [{ expr: c.expr, from: -1e6, to: 1e6 }])
          .map((pc) => ({ f: compileExpr(pc.expr), from: Math.min(pc.from, pc.to), to: Math.max(pc.from, pc.to) }))
          .filter((pc): pc is { f: (x: number) => number; from: number; to: number } => Boolean(pc.f)),
      })),
    [v.curves],
  );
  // Zoom eases in over 55%–80% of the beat.
  const z = v.zoom.show ? smooth(clamp01((p - 0.55) / 0.25)) : 0;
  const x0 = lerp(v.x_range[0], v.zoom.x_range[0], z), x1 = lerp(v.x_range[1], v.zoom.x_range[1], z);
  const y0 = lerp(v.y_range[0], v.zoom.y_range[0], z), y1 = lerp(v.y_range[1], v.zoom.y_range[1], z);
  const xr = [x0, x1], yr = [y0, y1];
  const sx = (x: number) => PAD.l + ((x - xr[0]) / (xr[1] - xr[0])) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + (1 - (y - yr[0]) / (yr[1] - yr[0])) * (H - PAD.t - PAD.b);
  const breaks = useMemo(() => v.asymptotes.filter((a) => a.axis === "x").map((a) => a.at), [v.asymptotes]);
  const paths = useCurvePaths(compiled, breaks, x0, x1, y0, y1);
  const draw = smooth(clamp01(p / 0.4));
  const pop = p >= 0.4;
  const ax = Math.min(Math.max(sx(0), PAD.l), W - PAD.r), ay = Math.min(Math.max(sy(0), PAD.t), H - PAD.b);
  const xt = ticks(xr[0], xr[1]), yt = ticks(yr[0], yr[1]);
  const inside = (x: number, y: number) => x >= xr[0] && x <= xr[1] && y >= yr[0] && y <= yr[1];
  const hl = v.highlight;

  return (
    <div className="flex w-full flex-col items-stretch px-1" data-testid="graph">
      {v.title && <div className={`mb-2 pl-1 text-[20px] ${bold}`} style={{ color: YELLOW }}>{v.title}</div>}
      <div className="relative w-full overflow-hidden rounded-[22px] border border-white/10" style={{ background: "linear-gradient(#1c1a3c, #17162f)", boxShadow: "0 18px 40px rgba(0,0,0,.45)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={v.title || "graph"}>
          <defs>
            <clipPath id={clip}><rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} /></clipPath>
          </defs>
          {/* grid */}
          {xt.map((t) => <line key={`gx${t}`} x1={sx(t)} x2={sx(t)} y1={PAD.t} y2={H - PAD.b} stroke="rgba(255,255,255,.07)" strokeWidth={1} />)}
          {yt.map((t) => <line key={`gy${t}`} y1={sy(t)} y2={sy(t)} x1={PAD.l} x2={W - PAD.r} stroke="rgba(255,255,255,.07)" strokeWidth={1} />)}
          {/* axes */}
          <line x1={PAD.l} x2={W - PAD.r} y1={ay} y2={ay} stroke="rgba(255,255,255,.55)" strokeWidth={1.2} />
          <line x1={ax} x2={ax} y1={PAD.t} y2={H - PAD.b} stroke="rgba(255,255,255,.55)" strokeWidth={1.2} />
          {xt.filter((t) => t !== 0).map((t) => <text key={`tx${t}`} x={sx(t)} y={Math.min(ay + 16, H - 4)} fontSize={TICK} fontWeight={600} fill="rgba(255,255,255,.75)" textAnchor="middle">{fmt(t)}</text>)}
          {yt.filter((t) => t !== 0).map((t) => <text key={`ty${t}`} x={ax - 5} y={sy(t) + 4.5} fontSize={TICK} fontWeight={600} fill="rgba(255,255,255,.75)" textAnchor="end">{fmt(t)}</text>)}
          <g clipPath={`url(#${clip})`}>
            {/* bounds (dashed orange) */}
            {v.bounds.map((b, i) => (
              <g key={`b${i}`}>
                <line x1={PAD.l} x2={W - PAD.r} y1={sy(b.y)} y2={sy(b.y)} stroke={ORANGE} strokeWidth={1.4} strokeDasharray="5 4" opacity={draw > 0.2 ? 1 : 0} style={{ transition: "opacity .4s" }} />
                {b.label && <text x={W - PAD.r - 4} y={sy(b.y) - 6} fontSize={MARK} fontWeight={800} fill={ORANGE} textAnchor="end">{b.label}</text>}
              </g>
            ))}
            {/* asymptotes */}
            {v.asymptotes.map((a, i) =>
              a.axis === "x" ? (
                <g key={`a${i}`}>
                  <line x1={sx(a.at)} x2={sx(a.at)} y1={PAD.t} y2={H - PAD.b} stroke="rgba(255,255,255,.35)" strokeWidth={1} strokeDasharray="3 4" />
                  {a.label && <text x={sx(a.at) + 5} y={PAD.t + 15} fontSize={MARK} fontWeight={800} fill={RED}>{a.label}</text>}
                </g>
              ) : (
                <g key={`a${i}`}>
                  <line y1={sy(a.at)} y2={sy(a.at)} x1={PAD.l} x2={W - PAD.r} stroke="rgba(255,255,255,.35)" strokeWidth={1} strokeDasharray="3 4" />
                  {a.label && <text x={PAD.l + 5} y={sy(a.at) - 6} fontSize={MARK} fontWeight={800} fill={RED}>{a.label}</text>}
                </g>
              ),
            )}
            {/* curves, drawing in */}
            {paths.map((c, i) => (
              <path key={`c${i}`} d={c.d} pathLength={1} fill="none" stroke={c.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - draw} opacity={draw > 0.01 ? 1 : 0} />
            ))}
            {/* points */}
            {v.points.filter((pt) => inside(pt.x, pt.y)).map((pt, i) => (
              <g key={`p${i}`} opacity={draw >= 0.95 ? 1 : 0} style={{ transition: "opacity .3s" }}>
                <circle cx={sx(pt.x)} cy={sy(pt.y)} r={4.2} fill={pt.open ? "#1b1a3a" : CURVE[v.curves[0]?.color ?? "cyan"] ?? CURVE.cyan} stroke={CURVE[v.curves[0]?.color ?? "cyan"] ?? CURVE.cyan} strokeWidth={1.6} />
                {pt.label && <text x={sx(pt.x) + 7} y={sy(pt.y) - 8} fontSize={MARK} fontWeight={800} fill="#fff">{pt.label}</text>}
              </g>
            ))}
            {/* highlight: a red circle popping on the key point */}
            {hl.show && inside(hl.x, hl.y) && (
              <motion.circle
                cx={sx(hl.x)}
                cy={sy(hl.y)}
                fill="none"
                stroke={RED}
                strokeWidth={2.2}
                initial={false}
                animate={pop ? { r: 15, opacity: 1 } : { r: 40, opacity: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 14 }}
              />
            )}
          </g>
        </svg>
      </div>
      {hl.show && hl.label && (
        <motion.div initial={false} animate={pop ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 8, scale: 0.9 }} className={`mt-3 text-center text-[21px] ${bold}`} style={{ color: RED, textShadow: "0 2px 6px rgba(0,0,0,.6)" }}>
          {hl.label}
        </motion.div>
      )}
      {v.zoom.show && v.zoom.label && (
        <motion.div initial={false} animate={{ opacity: z > 0.05 ? 1 : 0 }} className={`mt-2 text-center text-[18px] ${bold}`} style={{ color: YELLOW }}>
          {v.zoom.label}
        </motion.div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ equation header

/** An expression as one line, or two split after its first "=" when it's long. */
function eqLines(expr: string) {
  const at = expr.indexOf("=");
  if (expr.length <= 16) return [expr];
  const lines = at < 1 || at > expr.length - 3 ? [expr] : [`${expr.slice(0, at + 1).trim()}`, expr.slice(at + 1).trim()];
  // A long line with no "=" to break at ("Cost + Speed + Scope + Quality", a sum of words) stayed on one line,
  // so even at the smallest size it ran off both sides of the screen: it breaks before its "+", "−", "×" or "→" too,
  // into the fewest lines (up to three) that keep it big.
  return lines.flatMap((l) => (l.length > EQ_LINE ? balance(terms(l)) : [l]));
}
/** The longest line (in characters) an equation keeps before it breaks at an operator. */
const EQ_LINE = 18;
/** "a + b − (c + d)" → ["a", "+ b", "− (c + d)"]: cut before each spaced operator outside brackets. */
function terms(line: string) {
  const out: string[] = [];
  let depth = 0, from = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const c = line[i];
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (depth === 0 && line[i - 1] === " " && line[i + 1] === " " && "+−-–×÷→⇒·<>≤≥≈".includes(c)) {
      out.push(line.slice(from, i).trim());
      from = i;
    }
  }
  out.push(line.slice(from).trim());
  return out.filter(Boolean);
}
/** Joins terms into the fewest lines (at most three) whose longest is short enough, as evenly as it can. */
function balance(parts: string[]): string[] {
  const join = (a: number, b: number) => parts.slice(a, b).join(" ");
  let best: string[] = [parts.join(" ")];
  for (let lines = 2; lines <= Math.min(3, parts.length); lines++) {
    let pick: string[] | null = null;
    // Every way to cut the terms into `lines` runs (there are only a handful of terms).
    const cuts = (start: number, left: number, acc: string[]) => {
      if (left === 1) {
        const all = [...acc, join(start, parts.length)];
        if (!pick || longest(all) < longest(pick)) pick = all;
        return;
      }
      for (let end = start + 1; end <= parts.length - left + 1; end++) cuts(end, left - 1, [...acc, join(start, end)]);
    };
    cuts(0, lines, []);
    if (pick && longest(pick) < longest(best)) best = pick;
    if (longest(best) <= EQ_LINE) break;
  }
  return best;
}
const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length));

/** "[f(b) − f(a)] / (b − a)" → ["f(b) − f(a)", "b − a"]: a division at the top level (spaces round the slash, outside
 * any brackets), so it can be drawn as a real fraction instead of a long line of brackets and a slash. */
export function fraction(text: string): [string, string] | null {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "/" && depth === 0 && text[i - 1] === " " && text[i + 1] === " ") {
      const top = unwrap(text.slice(0, i)), bottom = unwrap(text.slice(i + 1));
      return top && bottom ? [top, bottom] : null;
    }
  }
  return null;
}
/** Drops one pair of brackets round the whole of a part ("(b − a)" → "b − a"), never a pair that closes early ("(a)(b)"). */
function unwrap(part: string) {
  const t = part.trim();
  if (!/^[([{]/.test(t) || !/[)\]}]$/.test(t)) return t;
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    if ("([{".includes(t[i])) depth++;
    else if (")]}".includes(t[i])) depth--;
    if (depth === 0 && i < t.length - 1) return t;
  }
  return t.slice(1, -1).trim();
}
const partLength = (t: string) => {
  const f = fraction(t);
  return f ? Math.max(f[0].length, f[1].length) + 1 : t.length;
};
function EqPart({ text }: { text: string }) {
  const f = fraction(text);
  if (!f) return <span className="whitespace-nowrap">{text}</span>;
  return (
    <span className="mx-[0.1em] inline-flex flex-col items-stretch text-center leading-[1.08]">
      <span className="whitespace-nowrap px-[0.12em]">{f[0]}</span>
      <span aria-hidden className="my-[0.1em] block h-[0.08em] min-h-[3px] rounded-full bg-current" />
      <span className="whitespace-nowrap px-[0.12em]">{f[1]}</span>
    </span>
  );
}

export function EquationHeader({ v, progress }: { v: Extract<Visual, { type: "equation" }>; progress: number }) {
  const eq = v.expr.indexOf("=");
  const sides = eq > 0 && eq < v.expr.length - 1 ? [v.expr.slice(0, eq).trim(), v.expr.slice(eq + 1).trim()] : [v.expr];
  const eqLength = sides.some((x) => fraction(x)) ? sides.reduce((n, x) => n + partLength(x), 0) + 2 * (sides.length - 1) : longest(eqLines(v.expr));
  const show = (at: number) => ({ initial: false as const, animate: progress >= at ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }, transition: { duration: 0.35 } });
  // The size from the character count is only a first guess: maths is mostly narrow glyphs (f, (, ), ′), so
  // "f′(c) = f(b) − f(a) over b − a" came out at 31 px using half the width, the beat's key picture small beside empty
  // space. Measured once drawn (and when the frame or the fonts change), it's resized to fill the width.
  const wrap = useRef<HTMLDivElement>(null);
  const eqBox = useRef<HTMLDivElement>(null);
  const [fitPx, setFitPx] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = wrap.current, el = eqBox.current;
    if (!box || !el) return;
    const measure = () => {
      const pad = parseFloat(getComputedStyle(box).paddingLeft) * 2;
      const room = box.clientWidth - pad, w = el.offsetWidth, now = parseFloat(getComputedStyle(el).fontSize);
      if (room > 0 && w > 0 && now > 0) setFitPx(Math.round(Math.max(16, Math.min(54, (now * room * 0.92) / w)) * 2) / 2);
    };
    measure();
    void document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [v.expr]);
  return (
    <div ref={wrap} className="flex w-full flex-col items-center px-4 text-center" data-testid="equation">
      {v.label && <motion.div {...show(0)} className={`rounded-full px-3.5 py-1 text-[15px] uppercase tracking-[0.06em] ${bold}`} style={{ color: PINK, background: "color-mix(in srgb, #ff4f9a 16%, transparent)" }}>{v.label}</motion.div>}
      <motion.div
        ref={eqBox}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
        // Never a stray wrap ("f′(c) = [f(b) − f(a)] / (b −" then "a)"): a division is drawn as a stacked fraction on one
        // line ("f′(c) =" beside "f(b) − f(a)" over "b − a"), else a long expression breaks at its "=" into two lines,
        // each sized to fit on one line, so it all stays big.
        className={`mt-3 flex flex-col items-center leading-[1.15] ${bold}`}
        style={{ color: "#2fd6ff", fontSize: fitPx ? `${fitPx}px` : `min(48px, ${(84 / Math.max(6, eqLength * 0.56)).toFixed(2)}cqw)` }}
      >
        {sides.some((x) => fraction(x)) ? (
          <span className="flex items-center gap-[0.25em]">
            {sides.map((x, i) => (
              <span key={i} className="flex items-center gap-[0.25em]">
                {i > 0 && <span>=</span>}
                <EqPart text={x} />
              </span>
            ))}
          </span>
        ) : (
          eqLines(v.expr).map((l, i) => (
            <span key={i} className="whitespace-nowrap">
              {l}
            </span>
          ))
        )}
      </motion.div>
      {v.note && <motion.div {...show(0.3)} className={`mt-6 max-w-[92%] text-[20px] leading-tight [text-wrap:balance] ${bold} text-white`}>{v.note}</motion.div>}
      {v.ask && <motion.div {...show(0.55)} className={`mt-5 text-[25px] ${bold}`} style={{ color: YELLOW }}>{v.ask.charAt(0).toUpperCase() + v.ask.slice(1)}</motion.div>}
    </div>
  );
}

// ------------------------------------------------------------------ emoji prop

const MOTION = {
  vibrate: { x: [0, -5, 5, -5, 5, 0], rotate: [0, -3, 3, -3, 3, 0], transition: { duration: 0.35, repeat: Infinity, repeatDelay: 0.25 } },
  bounce: { y: [0, -26, 0], transition: { duration: 0.8, repeat: Infinity, ease: "easeOut" as const } },
  spin: { rotate: [0, 360], transition: { duration: 2.4, repeat: Infinity, ease: "linear" as const } },
  pulse: { scale: [1, 1.12, 1], transition: { duration: 1, repeat: Infinity } },
};

export function EmojiProp({ v, progress, timing }: { v: Extract<Visual, { type: "emoji" }>; progress: number; timing?: WordTiming }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex w-full flex-col items-center px-4 text-center" data-testid="emoji">
      {/* In sentence case like every other title (a hook written in capitals shouted at 46 px), with balanced lines
          (never one word left alone on the last line). */}
      {v.title && <div className={`leading-none text-white [text-wrap:balance] ${bold}`} style={{ fontSize: "min(46px, 11cqw)", textShadow: "0 3px 10px rgba(0,0,0,.25)" }}>{sentenceCase(v.title)}</div>}
      <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="relative mt-8">
        <motion.div animate={reduce ? undefined : MOTION[v.motion] ?? MOTION.pulse} className="leading-none" style={{ fontSize: "min(150px, 40cqw)", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.35))" }}>
          {v.emoji}
        </motion.div>
        {v.motion === "vibrate" && !reduce && (
          <>
            {/* Shake lines either side (they were a "(" and a ")" in type, which read as brackets round the emoji). */}
            {[-1, 1].map((side) => (
              <svg key={side} aria-hidden viewBox="0 0 20 60" className="absolute top-1/2 h-[46%]" style={{ [side < 0 ? "left" : "right"]: "-16%", transform: `translateY(-50%) scaleX(${side})` }}>
                <path d="M16 8C6 20 6 40 16 52M8 18C3 26 3 34 8 42" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
            ))}
          </>
        )}
      </motion.div>
      {v.caption && (
        <motion.div initial={false} animate={progress >= cueOf(timing, v.caption, 0.35) - 0.01 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }} className={`mt-8 text-[26px] ${bold}`} style={{ color: YELLOW }}>
          {sentenceCase(v.caption)}
        </motion.div>
      )}
    </div>
  );
}

/**
 * Scales its content down (never up) to fit the box's height, so a tall visual (a big swatch and its row of
 * chips, two compare cards on a short phone) is shrunk to fit instead of being cut off at the top and bottom.
 */
function FitHeight({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const b = box.current, i = inner.current;
    if (!b || !i) return;
    const fit = () => {
      const room = b.clientHeight - 8, h = i.scrollHeight;
      // Shrink to fit, or grow a little (up to 1.2x) when the diagram leaves the stage half empty.
      const wide = i.scrollWidth, roomW = b.clientWidth;
      setScale(h > room && h > 0 ? Math.max(0.5, room / h) : h > 0 ? Math.min(1.2, room / h, wide > 0 ? roomW / wide : 1) : 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="flex h-full w-full items-center justify-center overflow-hidden">
      <div ref={inner} className="flex w-full origin-center justify-center" style={{ transform: scale !== 1 ? `scale(${scale})` : undefined }}>
        {children}
      </div>
    </div>
  );
}

/** Diagrams light their parts when the voice names them (by the word's own time), and fall back to a set point in the
 * beat only for a part the line never names: on fixed fractions alone they ran about a second ahead of the voice. */
export function DiagramStage({ visual, progress, timing }: { visual: Visual; progress: number; timing?: WordTiming }) {
  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden [container-type:inline-size]">
      <FitHeight>
      {visual.type === "graph" ? (
        <GraphPanel v={visual} progress={progress} />
      ) : visual.type === "equation" ? (
        <EquationHeader v={visual} progress={progress} />
      ) : visual.type === "emoji" ? (
        <EmojiProp v={visual} progress={progress} timing={timing} />
      ) : visual.type === "swatch" ? (
        <SwatchVisual v={visual} />
      ) : visual.type === "compare" ? (
        <CompareVisual v={visual} progress={progress} timing={timing} />
      ) : visual.type === "specimen" ? (
        <SpecimenVisual v={visual} progress={progress} timing={timing} />
      ) : visual.type === "typeset" ? (
        <TypesetVisual v={visual} />
      ) : visual.type === "anatomy" ? (
        <AnatomyVisual v={visual} progress={progress} timing={timing} />
      ) : visual.type === "cycle" ? (
        <CycleVisual v={visual} progress={progress} timing={timing} />
      ) : visual.type === "people" ? (
        <PeopleVisual v={visual} progress={progress} timing={timing} />
      ) : null}
      </FitHeight>
    </div>
  );
}
