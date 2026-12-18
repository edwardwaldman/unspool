// The maths behind /owner/experiments' "when can it be called, and how sure can you be": each arm's progress toward the
// call thresholds and the date it gets there at the pace of the last 7 days, the chance test beats control (a flat
// Beta(1,1) prior on each arm's rate, binomial data), the sample a realistic lift needs (80% power, two-sided p < 0.05),
// the multiple-comparisons arithmetic, a price test's break-even line, and the before/after counts for a forced test.
// Pure functions with no I/O, so they run on the server and in the browser alike; scripts/experiment-power-test.mts
// checks them against independent calculations.

export const DAY_MS = 864e5;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// ---- Special functions ----

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
/** ln Γ(x) for x > 0 (Lanczos, g = 7): about 15 significant digits. */
export function logGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const z = x - 1;
  let a = LANCZOS[0];
  const t = z + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}
export const logBeta = (a: number, b: number) => logGamma(a) + logGamma(b) - logGamma(a + b);

/** Continued fraction for the incomplete beta (modified Lentz). */
function betaContinued(x: number, a: number, b: number) {
  const TINY = 1e-300;
  const qab = a + b;
  let c = 1;
  let d = 1 - (qab * x) / (a + 1);
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 1000; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (a + 1 + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const step = d * c;
    h *= step;
    if (Math.abs(step - 1) < 1e-15) break;
  }
  return h;
}
/** P(X ≤ x) for X ~ Beta(a, b): the regularized incomplete beta function. */
export function betaCdf(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - logBeta(a, b));
  return x < (a + 1) / (a + b + 2) ? (front * betaContinued(x, a, b)) / a : 1 - (front * betaContinued(1 - x, b, a)) / b;
}
/** The Beta(a, b) density (a, b ≥ 1 here: a flat prior plus counts). */
export function betaPdf(x: number, a: number, b: number): number {
  if (x < 0 || x > 1) return 0;
  const left = a === 1 ? 0 : x === 0 ? -Infinity : (a - 1) * Math.log(x);
  const right = b === 1 ? 0 : x === 1 ? -Infinity : (b - 1) * Math.log(1 - x);
  return Math.exp(left + right - logBeta(a, b));
}

/** The standard normal quantile (Acklam's rational approximation, relative error under 1.2e-9). */
export function normalQuantile(p: number): number {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) return -normalQuantile(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ---- The chance test beats control ----

const validCounts = (x: number, n: number) => Number.isInteger(x) && Number.isInteger(n) && x >= 0 && n >= 0 && x <= n;

/**
 * P(test's true rate > control's) with a flat Beta(1,1) prior on each, after control converted xC of nC and test xT of
 * nT. Exact for whole-number counts (Evan Miller's closed form, summed in log space). 0.5 means the data can't tell.
 */
export function probTestBeats(xC: number, nC: number, xT: number, nT: number): number | null {
  if (!validCounts(xC, nC) || !validCounts(xT, nT)) return null;
  const aC = xC + 1;
  const bC = nC - xC + 1;
  const aT = xT + 1;
  const bT = nT - xT + 1;
  const base = logBeta(aC, bC);
  let total = 0;
  for (let i = 0; i < aT; i++) total += Math.exp(logBeta(aC + i, bC + bT) - Math.log(bT + i) - logBeta(1 + i, bT) - base);
  return clamp01(total);
}

/**
 * P(test's rate > k × control's), same model: with k = old price / new price this is the chance the new price earns
 * more per person (each payer paying their side's price). Numerical (Simpson's rule over the test arm's posterior,
 * which is where the integrand lives); k = 1 agrees with probTestBeats to about 1e-7.
 */
export function probTestBeatsScaled(xC: number, nC: number, xT: number, nT: number, k: number): number | null {
  if (!validCounts(xC, nC) || !validCounts(xT, nT) || !(k > 0)) return null;
  const aC = xC + 1;
  const bC = nC - xC + 1;
  const aT = xT + 1;
  const bT = nT - xT + 1;
  const mean = aT / (aT + bT);
  const sd = Math.sqrt((aT * bT) / ((aT + bT) ** 2 * (aT + bT + 1)));
  const lo = Math.max(0, mean - 15 * sd);
  const hi = Math.min(1, mean + 15 * sd);
  const N = 4000;
  const h = (hi - lo) / N;
  const f = (t: number) => betaPdf(t, aT, bT) * betaCdf(Math.min(1, t / k), aC, bC);
  let s = f(lo) + f(hi);
  for (let i = 1; i < N; i++) s += (i % 2 ? 4 : 2) * f(lo + i * h);
  return clamp01((s * h) / 3);
}

// ---- How many people a result needs ----

export type PowerOpts = { alpha?: number; power?: number };
/** People per arm, unrounded, for a two-sided test at `alpha` to catch p1 vs p2 with `power` (pooled-variance formula). */
function rawSampleSize(p1: number, p2: number, { alpha = 0.05, power = 0.8 }: PowerOpts = {}) {
  const za = normalQuantile(1 - alpha / 2);
  const zb = normalQuantile(power);
  const pbar = (p1 + p2) / 2;
  const top = za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return (top * top) / (p1 - p2) ** 2;
}
/** People per arm to tell rate p1 from p2: 80% of the time p < 0.05 (two-sided) if the gap is real. Null when p1 = p2. */
export function sampleSizePerArm(p1: number, p2: number, opts: PowerOpts = {}): number | null {
  if (!(p1 >= 0 && p1 <= 1 && p2 >= 0 && p2 <= 1) || p1 === p2) return null;
  return Math.ceil(rawSampleSize(p1, p2, opts) - 1e-9);
}
/** The lowest rate above `p` that n per arm would catch (same power and alpha): what a test of that size can see. */
export function detectableAbove(p: number, n: number, opts: PowerOpts = {}): number | null {
  if (!(n > 0) || !(p >= 0 && p < 1)) return null;
  if (rawSampleSize(p, 1, opts) > n) return null; // not even 100% would show
  let lo = p;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (rawSampleSize(p, mid, opts) > n) lo = mid;
    else hi = mid;
  }
  return hi;
}
/** A lift worth finding from a base rate: +10 points or +50%, whichever is smaller (64% → 74%, 8% → 12%). */
export function realisticLift(p: number): number | null {
  if (!(p > 0 && p < 1)) return null;
  return Math.min(p + 0.1, p * 1.5, p + (1 - p) / 2);
}

// ---- When each arm gets there ----

export type Progress = {
  have: number;
  need: number;
  /** have / need, at most 1. */
  share: number;
  done: boolean;
  /** Per day over the last 7 days (or since the start, if sooner); null when nothing came in. */
  perDay: number | null;
  /** When `need` is reached at that pace (ISO); null when done or with no pace. */
  eta: string | null;
};
/** Days the "last 7 days" pace is measured over: since the start when that's sooner, but at least one day. */
export function paceDays(startMs: number | null, now: number, maxDays = 7) {
  const since = startMs === null || !Number.isFinite(startMs) ? maxDays : (now - startMs) / DAY_MS;
  return Math.min(maxDays, Math.max(1, since));
}
/** The date `days` from `now` (ISO), capped at a century: a crawling pace can't make an invalid Date (toISOString throws). */
export const isoInDays = (now: number, days: number) => new Date(now + Math.min(Math.max(0, days), 36_500) * DAY_MS).toISOString();
/** Progress toward `need`, with `recent` arrivals over `days` days as the pace. */
export function progressTo(have: number, need: number, recent: number, days: number, now: number): Progress {
  const done = have >= need;
  const perDay = recent > 0 && days > 0 ? recent / days : null;
  const eta = !done && perDay ? isoInDays(now, (need - have) / perDay) : null;
  return { have, need, share: need > 0 ? clamp01(have / need) : 1, done, perDay, eta };
}
/** The latest date among several (every one must be done or have a date): when the slowest of them gets there. */
export function latestEta(items: Progress[]): { done: boolean; eta: string | null } {
  if (items.every((p) => p.done)) return { done: true, eta: null };
  if (items.some((p) => !p.done && !p.eta)) return { done: false, eta: null };
  const last = Math.max(...items.filter((p) => !p.done).map((p) => Date.parse(p.eta!)));
  return { done: false, eta: new Date(last).toISOString() };
}
/** Days from `now` until `n` arrive at `perDay` (null without a pace). */
export const daysUntil = (n: number, perDay: number | null) => (n <= 0 ? 0 : perDay && perDay > 0 ? n / perDay : null);

// ---- Several comparisons at once ----

/** The chance at least one of m comparisons comes out under alpha by luck alone, when nothing really differs. */
export const familywiseChance = (m: number, alpha = 0.05) => (m > 0 ? 1 - (1 - alpha) ** m : 0);
/** Bonferroni: the p a single one of m comparisons needs before it counts as clear. */
export const bonferroni = (m: number, alpha = 0.05) => (m > 0 ? alpha / m : alpha);

// ---- A price test ----

/**
 * Where a rate sits against a break-even line: 1 above it, -1 below, 0 on it. The rates are ratios of whole counts, so
 * an exact tie can land a hair apart in floating point (30% at $4.00 and 20% at $6.00 both make $1.20 a visitor, yet
 * 0.3 × 400/600 comes out just under 0.2): a gap under a millionth of a millionth of the rate counts as on it.
 */
export function vsLine(rate: number, line: number): -1 | 0 | 1 {
  const gap = rate - line;
  if (Math.abs(gap) <= 1e-12 * Math.max(Math.abs(rate), Math.abs(line))) return 0;
  return gap > 0 ? 1 : -1;
}

/**
 * The break-even line for a price change: the new price earns more per visitor only while its conversion stays above
 * oldCents / newCents of the old one (3.99 / 5.99 = 66.6%). `kept`: the share of the old conversion the new price kept.
 */
export function breakEven(oldCents: number, newCents: number, oldRate: number | null, newRate: number | null) {
  const share = oldCents / newCents;
  const line = oldRate === null ? null : oldRate * share;
  const kept = oldRate && newRate !== null ? newRate / oldRate : null;
  // Straight from the rates, so a before of 0% (a line of 0%, no share kept to divide by) still gives an answer: any
  // conversion at the new price earns more, none doesn't. On the line earns the same, so not more. No rate on either
  // side (nobody saw the paywall there): no answer.
  return { share, line, kept, earnsMore: line === null || newRate === null ? null : vsLine(newRate, line) > 0 };
}

// ---- A forced test: the forced stretch vs the same length of time before it ----

/** One person (an account, else a browser) and the times they did each step, in ms. */
export type FunnelPerson = {
  paywall: number[];
  taps: number[];
  trials: number[];
  payments: { at: number; cents: number }[];
  /** In the split's arm that the forced period now shows everyone: left out of "before" (they saw the same thing). */
  sawForcedArm?: boolean;
};
export type FunnelSide = { from: string; to: string; paywall: number; tapped: number; trials: number; paid: number; revenueCents: number };
/**
 * Each person sits on the side of their first paywall inside [beforeStart, end): before `since` is "before". From that
 * paywall to their side's end: did they tap the trial, start one, pay (and how much). Nothing after a side's end counts
 * for it, so "before" can't borrow the forced period's days.
 * Both sides hold the same kind of person: new to the paywall for one side's length. "After" can't hold anyone who saw
 * it on the "before" side (they sit there), so "before" leaves out anyone who saw it in the same length of time just
 * before its own start (the visits from then must be passed in too). Otherwise returning visitors would count only before.
 */
export function forcedWindows(people: FunnelPerson[], w: { beforeStart: number; since: number; end: number }): { before: FunnelSide; after: FunnelSide } {
  const side = (from: number, to: number): FunnelSide => ({ from: new Date(from).toISOString(), to: new Date(to).toISOString(), paywall: 0, tapped: 0, trials: 0, paid: 0, revenueCents: 0 });
  const before = side(w.beforeStart, w.since);
  const after = side(w.since, w.end);
  const lookback = w.beforeStart - (w.since - w.beforeStart);
  for (const p of people) {
    const first = p.paywall.filter((t) => t >= w.beforeStart && t < w.end).sort((a, b) => a - b)[0];
    if (first === undefined) continue;
    const isAfter = first >= w.since;
    if (!isAfter && (p.sawForcedArm || p.paywall.some((t) => t >= lookback && t < w.beforeStart))) continue;
    const s = isAfter ? after : before;
    const end = isAfter ? w.end : w.since;
    const inside = (t: number) => t >= first && t < end;
    s.paywall++;
    if (p.taps.some(inside)) s.tapped++;
    if (p.trials.some(inside)) s.trials++;
    const paid = p.payments.filter((x) => x.cents > 0 && inside(x.at));
    if (paid.length) s.paid++;
    s.revenueCents += paid.reduce((t, x) => t + x.cents, 0);
  }
  return { before, after };
}
