// /owner/experiments' "when can it be called, and how sure": the maths in lib/experiment-power.ts against independent
// calculations (exact binomial sums, numerical integration, a seeded simulation, textbook sample sizes), then
// lib/experiment-results.ts on a made-up database (fetch answers from this file, nothing real is called) for the
// progress bars, the 7-day pace and dates, the chance-to-beat column, the guardrails and a forced test's before/after.
// Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/experiment-power-test.mts
import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, test } from "node:test";

// next/headers is request-only: lib/experiments.ts (imported by the results) only needs it to exist here.
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set() {}, delete() {} }); export const headers = async () => new Headers();";
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

const P = await import("../src/lib/experiment-power.ts");
const DAY = 864e5;
const near = (a: number | null, b: number, eps: number, what = "") => assert.ok(a !== null && Math.abs(a - b) <= eps, `${what}: ${a} vs ${b} (±${eps})`);

// ---- Independent references ----
const LN_FACT = [0];
for (let i = 1; i <= 5000; i++) LN_FACT.push(LN_FACT[i - 1] + Math.log(i));
const lnFact = (n: number) => LN_FACT[n];
const choose = (n: number, k: number) => Math.exp(lnFact(n) - lnFact(k) - lnFact(n - k));
/** For whole a, b: I_x(a, b) = P(Binomial(a + b - 1, x) ≥ a). */
const betaCdfExact = (x: number, a: number, b: number) => {
  const n = a + b - 1;
  let s = 0;
  for (let j = a; j <= n; j++) s += choose(n, j) * x ** j * (1 - x) ** (n - j);
  return s;
};
/** P(pT > k·pC) by Simpson's rule on a fine grid, with the exact binomial-sum CDF (no shared code with the module). */
const probByGrid = (xC: number, nC: number, xT: number, nT: number, k = 1, N = 20_000) => {
  const aT = xT + 1, bT = nT - xT + 1, aC = xC + 1, bC = nC - xC + 1;
  const lnB = lnFact(aT - 1) + lnFact(bT - 1) - lnFact(aT + bT - 1);
  const pdf = (t: number) => (t <= 0 || t >= 1 ? (t <= 0 ? (aT === 1 ? Math.exp(-lnB) : 0) : bT === 1 ? Math.exp(-lnB) : 0) : Math.exp((aT - 1) * Math.log(t) + (bT - 1) * Math.log(1 - t) - lnB));
  const f = (t: number) => pdf(t) * betaCdfExact(Math.min(1, t / k), aC, bC);
  const h = 1 / N;
  let s = f(0) + f(1);
  for (let i = 1; i < N; i++) s += (i % 2 ? 4 : 2) * f(i * h);
  return (s * h) / 3;
};
/** A seeded simulation: Beta draws from two Gamma draws (Marsaglia-Tsang), mulberry32 for the uniforms. */
function simulate(xC: number, nC: number, xT: number, nT: number, k = 1, draws = 200_000, seed = 20261217) {
  let st = seed >>> 0;
  const u = () => {
    st = (st + 0x6d2b79f5) >>> 0;
    let t = st;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(u() || 1e-12)) * Math.cos(2 * Math.PI * u());
  const gamma = (a: number): number => {
    const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x: number, v: number;
      do {
        x = normal();
        v = 1 + c * x;
      } while (v <= 0);
      v = v * v * v;
      const w = u();
      if (w < 1 - 0.0331 * x ** 4 || Math.log(w) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  };
  const beta = (a: number, b: number) => {
    const g = gamma(a);
    return g / (g + gamma(b));
  };
  let wins = 0;
  for (let i = 0; i < draws; i++) if (beta(xT + 1, nT - xT + 1) > k * beta(xC + 1, nC - xC + 1)) wins++;
  return wins / draws;
}

describe("special functions", () => {
  test("ln Γ matches factorials and Γ(1/2) = √π", () => {
    for (const n of [1, 2, 5, 10, 30, 171]) near(P.logGamma(n), lnFact(n - 1), 1e-9 * Math.max(1, lnFact(n - 1)), `lnΓ(${n})`);
    near(P.logGamma(0.5), 0.5 * Math.log(Math.PI), 1e-12, "lnΓ(1/2)");
  });
  test("the incomplete beta matches the exact binomial sum", () => {
    for (const [x, a, b] of [[0.3, 2, 5], [0.05, 1, 40], [0.5, 30, 30], [0.12, 9, 60], [0.9, 50, 3], [0.64, 17, 10]] as const) near(P.betaCdf(x, a, b), betaCdfExact(x, a, b), 1e-10, `I_${x}(${a},${b})`);
    assert.equal(P.betaCdf(0, 3, 4), 0);
    assert.equal(P.betaCdf(1, 3, 4), 1);
  });
  test("normal quantiles", () => {
    near(P.normalQuantile(0.975), 1.959963984540054, 1e-8, "z 97.5%");
    near(P.normalQuantile(0.8), 0.8416212335729143, 1e-8, "z 80%");
    near(P.normalQuantile(0.5), 0, 1e-12, "z 50%");
    near(P.normalQuantile(0.001), -3.090232306167813, 1e-7, "z 0.1%");
    near(P.normalQuantile(0.2) + P.normalQuantile(0.8), 0, 1e-12, "symmetry");
  });
});

describe("chance test beats control (Beta(1,1) prior)", () => {
  const cases: [number, number, number, number][] = [[10, 100, 20, 100], [16, 25, 14, 22], [0, 8, 1, 12], [8, 66, 1, 21], [3, 66, 0, 21], [15, 25, 7, 23], [40, 400, 52, 410], [1, 3, 2, 3]];
  test("the closed form agrees with numerical integration of the exact posteriors (to 1e-6)", () => {
    for (const [a, b, c, d] of cases) near(P.probTestBeats(a, b, c, d), probByGrid(a, b, c, d), 1e-6, `${a}/${b} vs ${c}/${d}`);
  });
  test("a seeded simulation lands within 0.4 points", () => {
    for (const [a, b, c, d] of cases.slice(0, 4)) near(P.probTestBeats(a, b, c, d), simulate(a, b, c, d), 0.004, `${a}/${b} vs ${c}/${d}`);
  });
  test("identical arms are a coin flip; swapping the arms gives the complement", () => {
    near(P.probTestBeats(10, 100, 10, 100), 0.5, 1e-9, "same data");
    near(P.probTestBeats(0, 0, 0, 0), 0.5, 1e-12, "no data");
    for (const [a, b, c, d] of cases) near(P.probTestBeats(a, b, c, d)! + P.probTestBeats(c, d, a, b)!, 1, 1e-9, "complement");
  });
  test("more successes on the test side only raise the chance", () => {
    let last = 0;
    for (let x = 0; x <= 30; x++) {
      const p = P.probTestBeats(10, 100, x, 100)!;
      assert.ok(p > last, `x = ${x}`);
      last = p;
    }
    assert.ok(P.probTestBeats(10, 100, 20, 100)! > 0.97 && P.probTestBeats(10, 100, 20, 100)! < 0.99);
  });
  test("bad counts give no number", () => {
    assert.equal(P.probTestBeats(5, 4, 1, 2), null);
    assert.equal(P.probTestBeats(-1, 4, 1, 2), null);
    assert.equal(P.probTestBeats(1.5, 4, 1, 2), null);
  });
  test("scaled by a price ratio: k = 1 is the closed form, and the numbers match integration and simulation", () => {
    for (const [a, b, c, d] of cases) near(P.probTestBeatsScaled(a, b, c, d, 1), P.probTestBeats(a, b, c, d)!, 1e-6, `k=1 ${a}/${b} vs ${c}/${d}`);
    const k = 399 / 599;
    for (const [a, b, c, d] of [[8, 66, 1, 21], [12, 100, 9, 100], [3, 66, 0, 21]] as const) {
      near(P.probTestBeatsScaled(a, b, c, d, k), probByGrid(a, b, c, d, k), 1e-6, `grid k ${a}/${b} vs ${c}/${d}`);
      near(P.probTestBeatsScaled(a, b, c, d, k), simulate(a, b, c, d, k), 0.004, `sim k ${a}/${b} vs ${c}/${d}`);
    }
    // A cheaper bar (k < 1) is easier to clear.
    assert.ok(P.probTestBeatsScaled(12, 100, 9, 100, k)! > P.probTestBeats(12, 100, 9, 100)!);
  });
});

describe("how many people a result needs", () => {
  test("textbook sample sizes (two-sided 5%, 80% power, pooled variance)", () => {
    assert.equal(P.sampleSizePerArm(0.5, 0.6), 388);
    assert.equal(P.sampleSizePerArm(0.1, 0.15), 686);
    assert.equal(P.sampleSizePerArm(0.6, 0.5), 388, "symmetric");
    assert.equal(P.sampleSizePerArm(0.2, 0.2), null);
    assert.ok(P.sampleSizePerArm(0.1, 0.15, { power: 0.9 })! > 686);
    assert.ok(P.sampleSizePerArm(0.1, 0.15, { alpha: 0.01 })! > 686);
  });
  test("the detectable rate is the inverse of the sample size", () => {
    for (const [p, n] of [[0.64, 100], [0.08, 100], [0.3, 1000]] as const) {
      const q = P.detectableAbove(p, n)!;
      assert.ok(q > p && q < 1);
      near(P.sampleSizePerArm(p, q)!, n, 1, `round trip ${p} at ${n}`);
    }
    assert.ok(P.detectableAbove(0.1, 1000)! < P.detectableAbove(0.1, 100)!, "more people see smaller lifts");
    assert.equal(P.detectableAbove(0.5, 2), null, "too few for any lift");
  });
  test("a realistic lift: +10 points or +50%, whichever is smaller", () => {
    near(P.realisticLift(0.64), 0.74, 1e-12, "64%");
    near(P.realisticLift(0.08), 0.12, 1e-12, "8%");
    near(P.realisticLift(0.95), 0.975, 1e-12, "95%");
    assert.equal(P.realisticLift(0), null);
    assert.equal(P.realisticLift(1), null);
  });
});

describe("pace and dates", () => {
  const now = Date.parse("2026-12-17T20:00:00Z");
  test("the pace window: 7 days, or since the start when sooner, never under a day", () => {
    assert.equal(P.paceDays(now - 10 * DAY, now), 7);
    near(P.paceDays(now - 2.2 * DAY, now), 2.2, 1e-9, "2.2 days");
    assert.equal(P.paceDays(now - 2 * 3_600_000, now), 1);
    assert.equal(P.paceDays(null, now), 7);
  });
  test("progress, the daily rate and the date", () => {
    const p = P.progressTo(46, 100, 21, 7, now);
    assert.equal(p.share, 0.46);
    assert.equal(p.perDay, 3);
    assert.equal(p.eta, new Date(now + 18 * DAY).toISOString());
    assert.equal(p.done, false);
    const done = P.progressTo(120, 100, 21, 7, now);
    assert.deepEqual([done.done, done.share, done.eta], [true, 1, null]);
    const stuck = P.progressTo(3, 10, 0, 7, now);
    assert.deepEqual([stuck.perDay, stuck.eta], [null, null]);
    // A crawl of a pace (1 arrival in a billion days) still gives a valid date, capped at a century, instead of throwing.
    const crawl = P.progressTo(0, 100, 1, 1e9, now);
    assert.equal(crawl.eta, new Date(now + 36_500 * DAY).toISOString());
    assert.equal(P.isoInDays(now, 1e12), new Date(now + 36_500 * DAY).toISOString());
  });
  test("the call date is the slowest bar's; no date while any bar has no pace", () => {
    const a = P.progressTo(46, 100, 21, 7, now); // 18 days
    const b = P.progressTo(3, 10, 7, 7, now); // 7 days
    assert.deepEqual(P.latestEta([a, b]), { done: false, eta: a.eta });
    assert.deepEqual(P.latestEta([a, P.progressTo(3, 10, 0, 7, now)]), { done: false, eta: null });
    assert.deepEqual(P.latestEta([P.progressTo(100, 100, 0, 7, now)]), { done: true, eta: null });
    assert.equal(P.daysUntil(30, 3), 10);
    assert.equal(P.daysUntil(-5, 3), 0);
    assert.equal(P.daysUntil(30, null), null);
  });
});

describe("several comparisons, and a price test's break-even", () => {
  test("the chance of a lucky p < 0.05, and Bonferroni", () => {
    near(P.familywiseChance(1), 0.05, 1e-12, "one");
    near(P.familywiseChance(13), 1 - 0.95 ** 13, 1e-12, "thirteen");
    assert.ok(P.familywiseChance(13) > 0.48 && P.familywiseChance(13) < 0.49);
    near(P.bonferroni(4), 0.0125, 1e-12, "four");
    assert.equal(P.familywiseChance(0), 0);
  });
  test("break-even: $5.99 has to keep 66.6% of $3.99's conversion", () => {
    const b = P.breakEven(399, 599, 0.12, 0.09);
    near(b.share, 0.6661, 1e-4, "share");
    near(b.line, 0.12 * (399 / 599), 1e-12, "line");
    near(b.kept, 0.75, 1e-12, "kept");
    assert.equal(b.earnsMore, true);
    assert.equal(P.breakEven(399, 599, 0.12, 0.06).earnsMore, false);
    assert.equal(P.breakEven(399, 599, 0, 0.06).kept, null);
  });
  test("break-even with nothing converted before, with no rate on a side, and right on the line", () => {
    // Nothing converted before: the line is 0%, so any conversion at the new price earns more, and none doesn't.
    assert.equal(P.breakEven(399, 599, 0, 0.06).earnsMore, true);
    assert.equal(P.breakEven(399, 599, 0, 0).earnsMore, false);
    // Nobody saw the paywall on a side: no rate there, so no answer (the line still stands when "before" has one).
    assert.equal(P.breakEven(399, 599, null, 0.06).earnsMore, null);
    const noForced = P.breakEven(399, 599, 0.12, null);
    assert.deepEqual([noForced.earnsMore, noForced.kept], [null, null]);
    near(noForced.line, 0.12 * (399 / 599), 1e-12, "the line without a forced rate");
    // On the line earns the same, so not more, even where floating point puts it a hair above: 30% at $4.00 and 20% at
    // $6.00 both make $1.20 a visitor, yet 0.3 × 400/600 is 0.19999999999999998.
    assert.ok(0.3 * (400 / 600) < 0.2, "the floating-point tie this guards against");
    assert.equal(P.breakEven(400, 600, 0.3, 0.2).earnsMore, false);
    assert.deepEqual([P.vsLine(0.2, 0.3 * (400 / 600)), P.vsLine(0, 0), P.vsLine(0.06, 0), P.vsLine(0.06, 0.12 * (399 / 599))], [0, 0, 1, -1]);
  });
  test("earns more exactly when the new price makes more per visitor, checked in whole numbers for every count to 30", () => {
    for (const [oldCents, newCents] of [[399, 599], [400, 600], [399, 798]] as const) {
      const wrong: string[] = [];
      let ties = 0;
      for (let n1 = 1; n1 <= 30; n1++)
        for (let x1 = 0; x1 <= n1; x1++)
          for (let n2 = 1; n2 <= 30; n2++)
            for (let x2 = 0; x2 <= n2; x2++) {
              // (new revenue per visitor − old) × n1 × n2: whole numbers, so no rounding.
              const gap = x2 * newCents * n1 - x1 * oldCents * n2;
              if (gap === 0) ties++;
              const b = P.breakEven(oldCents, newCents, x1 / n1, x2 / n2);
              if (b.earnsMore !== gap > 0 || P.vsLine(x2 / n2, b.line!) !== Math.sign(gap)) wrong.push(`${x1}/${n1} → ${x2}/${n2}`);
            }
      assert.deepEqual(wrong.slice(0, 5), [], `${oldCents}/${newCents}: ${wrong.length} wrong`);
      assert.ok(ties > 0, `${oldCents}/${newCents} has ties to check`);
    }
  });
});

describe("a forced test's windows", () => {
  const since = Date.parse("2026-12-15T15:00:00Z");
  const w = { beforeStart: since - 2 * DAY, since, end: since + 2 * DAY };
  const at = (h: number) => since + h * 3_600_000;
  test("each person counts once, on the side of their first paywall, with only that side's later steps", () => {
    const { before, after } = P.forcedWindows(
      [
        { paywall: [at(-30)], taps: [at(-29.9)], trials: [at(-29.8)], payments: [{ at: at(-5), cents: 399 }] }, // before: all the way
        { paywall: [at(-2)], taps: [at(-1.9)], trials: [at(1)], payments: [{ at: at(25), cents: 599 }] }, // before; the trial and payment fall after its end
        { paywall: [at(-10)], taps: [at(-9)], trials: [], payments: [], sawForcedArm: true }, // the split's forced arm: left out of before
        { paywall: [at(-60), at(3)], taps: [at(3.1)], trials: [at(3.2)], payments: [{ at: at(27), cents: 599 }] }, // first paywall in range is after
        { paywall: [at(10)], taps: [], trials: [], payments: [] }, // after, did nothing
        { paywall: [at(60)], taps: [at(60)], trials: [at(60)], payments: [] }, // outside both windows
        { paywall: [], taps: [at(5)], trials: [at(5)], payments: [] }, // no paywall: not in the funnel
        { paywall: [at(-70), at(-20)], taps: [at(-19)], trials: [at(-18)], payments: [] }, // saw it in the 2 days before "before": left out, as "after" leaves out anyone seen before
        { paywall: [at(-100), at(-20)], taps: [], trials: [], payments: [] }, // last seen over 2 days before "before" began: counts there
      ],
      w,
    );
    assert.deepEqual([before.paywall, before.tapped, before.trials, before.paid, before.revenueCents], [3, 2, 1, 1, 399]);
    assert.deepEqual([after.paywall, after.tapped, after.trials, after.paid, after.revenueCents], [2, 1, 1, 1, 599]);
    assert.equal(before.from, new Date(w.beforeStart).toISOString());
    assert.equal(after.to, new Date(w.end).toISOString());
  });
});

// ---- lib/experiment-results.ts on a made-up database ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = { experiment_assignments: [], visits: [], profiles: [], trial_users: [], checkout_events: [], billing_events: [], purchases: [] };
const reset = () => Object.keys(db).forEach((k) => (db[k] = []));
function filtered(rows: Row[], q: URLSearchParams) {
  let out = rows.filter((row) => {
    for (const [col, f] of q) {
      if (["select", "order", "limit", "offset"].includes(col)) continue;
      const v = row[col];
      if (f.startsWith("eq.") && String(v) !== f.slice(3)) return false;
      if (f.startsWith("in.(") && !f.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(v))) return false;
      if (f.startsWith("gt.") && !(Number(v) > Number(f.slice(3)))) return false;
      if (f.startsWith("gte.") && !(String(v) >= f.slice(4))) return false;
      if (f.startsWith("lt.") && !(String(v) < f.slice(3))) return false;
    }
    return true;
  });
  const order = q.get("order");
  if (order) out = [...out].sort((a, b) => String(a[order.split(".")[0]]).localeCompare(String(b[order.split(".")[0]])));
  const offset = Number(q.get("offset") ?? 0);
  return out.slice(offset, offset + Number(q.get("limit") ?? 1e9));
}
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const rows = db[url.pathname.replace("/rest/v1/", "")];
  return new Response(JSON.stringify(rows ? filtered(rows, url.searchParams) : []), { status: 200, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

const { experimentResults, MIN_EXPOSED, MIN_TRIALS } = await import("../src/lib/experiment-results.ts");
const NOW = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();
const row = (key: string, changes: Row = {}) => ({ key, name: key, variants: ["control", "test"], enabled: true, forced_variant: null, forced_until: null, started_at: iso(NOW - 20 * DAY), note: null, updated_at: iso(NOW - 20 * DAY), ...changes });
let seq = 0;
/** n people in one arm, exposed `ago` days back; `paywall` of them saw it, `taps` tapped, `trials` started one 1 h later. */
function arm(key: string, variant: string, n: number, ago: number, o: { paywall?: number; taps?: number; trials?: number; cancelled?: number; loading?: number; watched?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const user = `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
    const t0 = NOW - ago * DAY;
    const events: Row[] = [];
    if (i < (o.paywall ?? 0)) events.push({ t: 1000, name: "paywall_shown", detail: "wait:2" });
    if (i < (o.taps ?? 0)) events.push({ t: 2000, name: "checkout_clicked", detail: "trial" });
    if (i < (o.loading ?? 0)) events.push({ t: 500, name: "loading_shown" });
    if (i < (o.watched ?? 0)) events.push({ t: 9000, name: "loading_done" });
    db.experiment_assignments.push({ experiment: key, visitor_id: `vis-${seq}`, user_id: user, variant, assigned_at: iso(t0) });
    db.visits.push({ visitor_id: `vis-${seq}`, user_id: user, email: null, user_agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", started_at: iso(t0), events });
    db.profiles.push({ id: user, email: `person${seq}@example.test`, experiments: { [key]: variant } });
    if (i < (o.trials ?? 0)) db.trial_users.push({ user_id: user, created_at: iso(t0 + 3_600_000) });
    if (i < (o.cancelled ?? 0)) db.billing_events.push({ user_id: user, event: "trial_cancelled", amount: 0, at: iso(t0 + 2 * 3_600_000) });
  }
}

describe("the results page's new numbers", () => {
  test("bars, the 7-day pace and the dates: since the start, whatever the range", async () => {
    reset();
    arm("paywall_once", "control", 30, 15, { trials: 2 }); // before the last 7 days
    arm("paywall_once", "control", 21, 3, { trials: 1 }); // 3 a day lately
    arm("paywall_once", "test", 14, 2, { trials: 7 }); // 2 a day, 1 trial a day
    const [r] = await experimentResults([row("paywall_once") as never], "1d");
    assert.equal(r.arms[0].exposed, 0, "the table follows the 1-day range");
    const [c, t] = r.pace.arms;
    assert.equal(r.pace.state, "running");
    assert.equal(r.pace.days, 7);
    assert.deepEqual([c.bars[0].what, c.bars[0].have, c.bars[0].need, c.bars[1].have, c.bars[1].need], ["people", 51, MIN_EXPOSED, 3, MIN_TRIALS]);
    near(c.bars[0].perDay, 3, 1e-9, "control people a day");
    near(Date.parse(c.bars[0].eta!), NOW + (49 / 3) * DAY, 5_000, "control reaches 100 people");
    near(t.bars[1].perDay, 1, 1e-9, "test trials a day");
    near(Date.parse(t.bars[1].eta!), NOW + 3 * DAY, 5_000, "test reaches 10 trials");
    near(Date.parse(t.bars[0].eta!), NOW + 43 * DAY, 5_000, "test reaches 100 people");
    near(Date.parse(c.bars[1].eta!), NOW + 49 * DAY, 5_000, "control reaches 10 trials at 1 a week");
    assert.equal(c.ready.eta, c.bars[1].eta, "an arm is ready when its slower bar is");
    assert.equal(r.pace.callable.eta, c.bars[1].eta, "the call waits for the slowest bar of all");
    assert.ok(r.pace.power && r.pace.power.metric === "trial started / exposed");
    near(r.pace.power.base, 10 / 65, 1e-12, "base rate, both arms");
    assert.equal(r.pace.power.needPerArm, P.sampleSizePerArm(10 / 65, P.realisticLift(10 / 65)!));
    assert.ok(r.pace.power.detectableAtCall! > r.pace.power.target, "100 per arm only sees a bigger lift than the realistic one");
  });
  test("the chance-to-beat column sits next to each p-value", async () => {
    reset();
    arm("paywall_once", "control", 100, 3, { trials: 10 });
    arm("paywall_once", "test", 100, 3, { trials: 20 });
    const [r] = await experimentResults([row("paywall_once") as never]);
    const s = r.significance[0];
    assert.equal(s.metric, "trial started / exposed");
    near(s.chance, P.probTestBeats(10, 100, 20, 100)!, 1e-12, "chance");
    assert.ok(s.p! < 0.05 && s.chance! > 0.97);
  });
  test("loading_5s: one bar per arm toward 100 loading screens, and guardrails on the paywall steps", async () => {
    reset();
    arm("loading_5s", "control", 60, 2, { loading: 60, watched: 40, paywall: 36, taps: 20 });
    arm("loading_5s", "test", 60, 2, { loading: 60, watched: 41, paywall: 18, taps: 17 });
    const [r] = await experimentResults([row("loading_5s") as never]);
    assert.deepEqual(r.pace.arms.map((a: { bars: { what: string; have: number }[] }) => a.bars.map((b) => [b.what, b.have])), [[["loading screens", 60]], [["loading screens", 60]]]);
    near(r.pace.arms[0].bars[0].perDay, 60 / 7, 1e-9, "loading screens a day (the test started 20 days ago: a 7-day window)");
    const [wall, taps] = r.guardrails;
    assert.equal(wall.metric, "paywall seen / exposed");
    assert.equal(wall.flag, "worse", "36/60 vs 18/60 is p < 0.05, and lower is worse");
    assert.ok(wall.p < 0.05);
    assert.equal(taps.flag, null, "20/60 vs 17/60 could be chance");
    near(wall.chance, P.probTestBeats(36, 60, 18, 60)!, 1e-12, "higher is better: the chance test's rate is higher");
    assert.equal(r.comparisons.count, r.significance.length + 2);
    near(r.comparisons.bonferroni, 0.05 / r.comparisons.count, 1e-12, "Bonferroni");
  });
  test("a lower-is-better guardrail's chance is test being lower; no data gives no chance", async () => {
    reset();
    arm("card_note", "control", 20, 2, { paywall: 20, trials: 10, cancelled: 2 });
    arm("card_note", "test", 20, 2, { paywall: 20, trials: 10, cancelled: 6 });
    const [r] = await experimentResults([row("card_note") as never]);
    const cancel = r.guardrails.find((g: { metric: string }) => g.metric === "trial cancelled / trial started")!;
    assert.equal(cancel.better, "lower");
    near(cancel.chance, 1 - P.probTestBeats(2, 10, 6, 10)!, 1e-12, "test cancels more, so it is likely the worse side");
    assert.ok(cancel.chance! < 0.1);
    reset();
    const [empty] = await experimentResults([row("card_note") as never]);
    assert.ok(empty.significance.every((s: { chance: number | null }) => s.chance === null));
    assert.ok(empty.guardrails.every((g: { chance: number | null }) => g.chance === null));
  });
  test("an arm with no data gives no chance figure, like p (not test's data against the prior alone)", async () => {
    reset();
    arm("card_note", "control", 5, 1); // exposed, but nobody reached the paywall
    arm("card_note", "test", 5, 1, { paywall: 5, taps: 5, trials: 5 });
    const [r] = await experimentResults([row("card_note") as never]);
    const by = (xs: { metric: string; chance: number | null; p: number | null }[], m: string) => xs.find((x) => x.metric === m)!;
    assert.equal(by(r.significance, "trial started / paywall seen").p, null);
    assert.equal(by(r.significance, "trial started / paywall seen").chance, null, "0 control paywall visitors: no chance");
    assert.equal(by(r.guardrails, "tapped trial / paywall seen").chance, null);
    assert.equal(by(r.guardrails, "trial cancelled / trial started").chance, null, "no control trials to cancel");
    near(by(r.significance, "trial started / exposed").chance, P.probTestBeats(0, 5, 5, 5)!, 1e-12, "both arms exposed: a chance");
  });
  test("paused and forced tests get no date", async () => {
    reset();
    arm("card_note", "control", 10, 2);
    const [paused] = await experimentResults([row("card_note", { enabled: false }) as never]);
    assert.equal(paused.pace.state, "paused");
    assert.equal(paused.pace.callable.eta, null);
    assert.equal(paused.pace.arms[0].bars[0].eta, null);
    assert.equal(paused.forcedCompare, null);
  });
  test("a forced price: the forced stretch vs the same time before it, with the break-even line", async () => {
    reset();
    const since = NOW - 2 * DAY;
    // Before ($3.99): 20 paywall visitors, 10 tapped, 4 trials, 2 paid. One more was in the split's $5.99 arm: left out.
    for (let i = 0; i < 21; i++) {
      const user = `11111111-0000-4000-8000-${String(i).padStart(12, "0")}`;
      const t0 = since - (1 + i / 20) * DAY;
      db.visits.push({ visitor_id: `pv-${i}`, user_id: user, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(t0), events: [{ t: 0, name: "paywall_shown", detail: "cap:3" }, ...(i < 10 ? [{ t: 5000, name: "checkout_clicked", detail: "trial" }] : [])] });
      db.profiles.push({ id: user, email: `p${i}@example.test`, experiments: i === 20 ? { price_week: "test" } : {} });
      if (i < 4) db.trial_users.push({ user_id: user, created_at: iso(t0 + 60_000) });
      if (i < 2) db.billing_events.push({ user_id: user, event: "paid", amount: 399, at: iso(t0 + 0.5 * DAY) });
    }
    // A returning visitor: a paywall in the 2 days before "before" (the lookback) and one on the "before" side. Left out,
    // as "after" leaves out anyone seen on the "before" side; so the before counts stay 20 / 10 / 4 / 2.
    db.visits.push({ visitor_id: "rv-0", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(since - 3 * DAY), events: [{ t: 0, name: "paywall_shown", detail: "cap:3" }] });
    db.visits.push({ visitor_id: "rv-0", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(since - 1.5 * DAY), events: [{ t: 0, name: "paywall_shown", detail: "cap:3" }, { t: 5000, name: "checkout_clicked", detail: "trial" }] });
    // Sheets that never offer the trial or Plus, so neither side counts them: the signed-out sign-up sheet (before and
    // after) and a paying account's upgrade sheet (after).
    db.visits.push({ visitor_id: "so-0", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(since - 0.5 * DAY), events: [{ t: 0, name: "paywall_shown", detail: "signin:2" }] });
    db.visits.push({ visitor_id: "so-1", user_id: null, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(since + 0.5 * DAY), events: [{ t: 0, name: "paywall_shown", detail: "signin:2" }] });
    db.visits.push({ visitor_id: "up-0", user_id: "33333333-0000-4000-8000-000000000000", email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(since + 0.6 * DAY), events: [{ t: 0, name: "paywall_shown", detail: "upgrade:4" }] });
    db.profiles.push({ id: "33333333-0000-4000-8000-000000000000", email: "u0@example.test", experiments: {} });
    // Forced ($5.99): 10 paywall visitors, 5 tapped, 1 trial, nobody paid yet.
    for (let i = 0; i < 10; i++) {
      const user = `22222222-0000-4000-8000-${String(i).padStart(12, "0")}`;
      const t0 = since + (0.1 + i / 10) * DAY;
      db.visits.push({ visitor_id: `fv-${i}`, user_id: user, email: null, user_agent: "Mozilla/5.0 (iPhone)", started_at: iso(t0), events: [{ t: 0, name: "paywall_shown", detail: "cap:3" }, ...(i < 5 ? [{ t: 5000, name: "checkout_clicked", detail: "trial" }] : [])] });
      db.profiles.push({ id: user, email: `f${i}@example.test`, experiments: {} });
      if (i < 1) db.trial_users.push({ user_id: user, created_at: iso(t0 + 60_000) });
    }
    const forcedRow = row("price_week", { forced_variant: "test", forced_until: iso(NOW + 5 * DAY), updated_at: iso(since), started_at: iso(since - 3 * DAY) });
    const [r] = await experimentResults([forcedRow as never]);
    assert.equal(r.pace.state, "forced");
    const f = r.forcedCompare!;
    assert.equal(f.since, iso(since));
    near(f.days, 2, 1e-4, "two days each side");
    assert.deepEqual([f.before.paywall, f.before.tapped, f.before.trials, f.before.paid, f.before.revenueCents], [20, 10, 4, 2, 798]);
    assert.deepEqual([f.after.paywall, f.after.tapped, f.after.trials, f.after.paid], [10, 5, 1, 0]);
    const trials = f.rates.find((x: { metric: string }) => x.metric === "trial started / paywall seen")!;
    assert.deepEqual([trials.before, trials.after], [0.2, 0.1]);
    near(trials.chance, P.probTestBeats(4, 20, 1, 10)!, 1e-12, "chance the forced side is higher");
    assert.ok(f.price);
    near(f.price.share, 399 / 599, 1e-12, "break-even share");
    near(f.price.trials.line, 0.2 * (399 / 599), 1e-12, "the line");
    assert.equal(f.price.trials.earnsMore, false, "10% is under 13.3%");
    near(f.price.trials.chance, P.probTestBeatsScaled(4, 20, 1, 10, 399 / 599)!, 1e-12, "chance $5.99 earns more");
    assert.equal(f.price.splitNeeds, P.sampleSizePerArm(0.2, 0.2 * (399 / 599)));
  });
});
