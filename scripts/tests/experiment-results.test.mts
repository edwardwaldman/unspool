// The A/B results maths the owner decides prices on (lib/experiment-results.ts): the two-proportion z-test, the
// "enough data to call it" rule, and the verdict wording, from made-up exposure, trial and payment rows in the
// in-memory database. (Stickiness, the split and owner exclusion are covered by scripts/experiments-test.mts.)
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { src, supabase, uuid } from "./helpers/app.mts";

const { twoProportion, experimentResults, MIN_EXPOSED, MIN_TRIALS, isResultRange } = await import(src("lib/experiment-results.ts"));
const { clearExperimentCache, excludedFromResults } = await import(src("lib/experiments.ts"));
const { DEFAULT_OWNER_EMAILS } = await import(src("lib/owner.ts"));

const close = (a: number | null, b: number, eps = 1e-6, what = "") => assert.ok(a !== null && Math.abs(a - b) < eps, `${what} ${a} ≈ ${b}`);

describe("twoProportion", () => {
  test("matches the textbook pooled z-test (to 1e-6)", () => {
    // Expected values from the exact normal CDF (erf): the code uses the Abramowitz-Stegun approximation.
    const cases: [number, number, number, number, number, number][] = [
      [10, 100, 20, 100, 1.9802950859533488, 0.04767038065616136],
      [10, 100, 30, 100, 3.535533905932737, 0.000406952017445],
      [10, 100, 12, 100, 0.45198461470556844, 0.6512800661041753],
      [30, 100, 12, 100, -3.1248869780646658, 0.0017787338817782938],
      [1, 3, 2, 3, 0.816496580927726, 0.4142161782425251],
    ];
    for (const [x1, n1, x2, n2, z, p] of cases) {
      const r = twoProportion(x1, n1, x2, n2);
      close(r.z, z, 1e-9, `z for ${x1}/${n1} vs ${x2}/${n2}`);
      close(r.p, p, 1e-6, `p for ${x1}/${n1} vs ${x2}/${n2}`);
    }
  });
  test("equal rates: z = 0 and p = 1; swapping the arms flips z, not p", () => {
    const r = twoProportion(50, 1000, 50, 1000);
    close(r.z, 0);
    close(r.p, 1, 1e-6);
    const a = twoProportion(10, 100, 20, 100), b = twoProportion(20, 100, 10, 100);
    close(a.z, -(b.z as number));
    close(a.p, b.p as number);
  });
  test("no data or no variance gives no number instead of NaN", () => {
    assert.deepEqual(twoProportion(0, 0, 5, 10), { z: null, p: null });
    assert.deepEqual(twoProportion(5, 10, 0, 0), { z: null, p: null });
    assert.deepEqual(twoProportion(0, 50, 0, 50), { z: null, p: null });
    assert.deepEqual(twoProportion(50, 50, 50, 50), { z: null, p: null });
  });
  test("p stays within [0, 1] for extreme gaps", () => {
    const r = twoProportion(0, 10_000, 9_000, 10_000);
    assert.ok(r.p !== null && r.p >= 0 && r.p < 1e-6);
  });
});

// ---- Results from rows ----
const row = (key: string, changes: Record<string, unknown> = {}) => ({ key, name: key, variants: ["control", "test"], enabled: true, forced_variant: null, forced_until: null, started_at: "2026-12-14T00:00:00Z", note: null, updated_at: "2026-12-14T00:00:00Z", ...changes });
const at = new Date(Date.now() - 2 * 3_600_000).toISOString();
const later = new Date(Date.now() - 3_600_000).toISOString();

/** `n` accounts in one arm of `key`: `trials` of them started the trial, `paid` paid `amount` cents each. */
function arm(key: string, variant: "control" | "test", n: number, trials: number, paid = 0, amount = 0) {
  for (let i = 0; i < n; i++) {
    const user = uuid();
    supabase.insert("experiment_assignments", { experiment: key, visitor_id: `v-${user}`, user_id: user, variant, assigned_at: at });
    supabase.insert("profiles", { id: user, email: `${user.slice(0, 8)}@example.test`, experiments: { [key]: variant } });
    if (i < trials) supabase.insert("trial_users", { user_id: user, created_at: later });
    if (i < paid) supabase.insert("billing_events", { user_id: user, event: "paid", amount, at: later });
  }
}
const resultFor = async (key: string, changes: Record<string, unknown> = {}) => (await experimentResults([row(key, changes) as never]))[0];

describe("calling a test", () => {
  beforeEach(() => {
    supabase.reset();
    clearExperimentCache();
  });

  test("the thresholds: 100 people and 10 trials per arm", () => {
    assert.equal(MIN_EXPOSED, 100);
    assert.equal(MIN_TRIALS, 10);
    assert.ok(isResultRange("7d") && !isResultRange("90d"));
  });
  test("too early below the thresholds, even with a big gap", async () => {
    arm("paywall_once", "control", 60, 2);
    arm("paywall_once", "test", 60, 20);
    const r = await resultFor("paywall_once");
    assert.equal(r.call.ready, false);
    assert.equal(r.verdict.tone, "leading");
    assert.match(r.verdict.label, /^Too early to call: test is ahead so far$/);
    assert.match(r.verdict.reason, /Needs about 100 people and 10 trials per arm \(now 60\/2 and 60\/20\)/);
  });
  test("a real difference (p < 0.05) with enough data names the winner", async () => {
    arm("paywall_once", "control", 100, 10);
    arm("paywall_once", "test", 100, 30);
    const r = await resultFor("paywall_once");
    const [c, t] = r.arms;
    assert.deepEqual([c.exposed, c.trialStarted, t.exposed, t.trialStarted], [100, 10, 100, 30]);
    assert.equal(r.call.ready, true);
    const main = r.significance[0];
    assert.equal(main.metric, "trial started / exposed");
    close(main.p, 0.000406952017445, 1e-6);
    assert.equal(r.verdict.tone, "winner");
    assert.equal(r.verdict.label, "Winner: test");
    assert.match(r.call.note, /^test wins on trial started \/ exposed \(p = 0\.000\)\.$/);
  });
  test("a gap that could be chance is not a winner", async () => {
    arm("paywall_once", "control", 100, 10);
    arm("paywall_once", "test", 100, 12);
    const r = await resultFor("paywall_once");
    assert.equal(r.call.ready, true);
    assert.equal(r.verdict.tone, "even");
    assert.equal(r.verdict.label, "No clear winner yet (test slightly ahead)");
    assert.match(r.verdict.reason, /\(p = 0\.65\)/);
  });
  test("price_week: the arm earning more per exposed person wins when it doesn't lose buyers", async () => {
    arm("price_week", "control", 100, 10, 10, 399);
    arm("price_week", "test", 100, 10, 10, 599);
    const r = await resultFor("price_week");
    const [c, t] = r.arms;
    assert.equal(c.revenuePerExposedCents, 39.9);
    assert.equal(t.revenuePerExposedCents, 59.9);
    assert.equal(r.verdict.label, "Winner: test");
    assert.match(r.verdict.reason, /control \$0\.40 .*test \$0\.60/);
  });
  test("price_week: more revenue per person but significantly fewer buyers is no clear winner", async () => {
    arm("price_week", "control", 100, 30, 30, 399);
    arm("price_week", "test", 100, 12, 12, 1199);
    const r = await resultFor("price_week");
    const paid = r.significance.find((s: { metric: string }) => s.metric === "paid / exposed")!;
    close(paid.p, 0.0017787338817782938, 1e-6);
    assert.ok(r.arms[1].revenuePerExposedCents > r.arms[0].revenuePerExposedCents);
    assert.equal(r.verdict.tone, "even");
    assert.equal(r.verdict.label, "No clear winner yet");
  });
  test("nobody exposed yet, paused, forced and ended tests read as such", async () => {
    assert.equal((await resultFor("card_note")).verdict.label, "Too early to call");
    assert.equal((await resultFor("card_note", { enabled: false })).verdict.label, "Paused");
    assert.equal((await resultFor("card_note", { forced_variant: "test" })).verdict.label, "Winner: test (set by you)");
    const ended = await resultFor("price_week", { forced_variant: "test", forced_until: new Date(Date.now() - 1000).toISOString() });
    assert.equal(ended.verdict.label, "Ended");
    assert.equal(ended.enabled, false);
    assert.equal(ended.forced, null);
  });
  test("trials and payments from before the exposure don't count for the arm", async () => {
    arm("paywall_once", "control", 1, 0);
    const user = supabase.rows("profiles")[0].id;
    supabase.insert("trial_users", { user_id: user, created_at: new Date(Date.now() - 5 * 3_600_000).toISOString() });
    supabase.insert("billing_events", { user_id: user, event: "paid", amount: 399, at: new Date(Date.now() - 5 * 3_600_000).toISOString() });
    const [c] = (await resultFor("paywall_once")).arms;
    assert.deepEqual([c.exposed, c.trialStarted, c.paid, c.revenueCents], [1, 0, 0, 0]);
  });
  test("the 1-day range leaves out people exposed earlier", async () => {
    arm("paywall_once", "test", 3, 1);
    for (const a of supabase.rows("experiment_assignments").slice(0, 2)) a.assigned_at = new Date(Date.now() - 3 * 864e5).toISOString();
    const [all] = await experimentResults([row("paywall_once") as never], "start");
    const [day] = await experimentResults([row("paywall_once") as never], "1d");
    assert.equal(all.arms[1].exposed, 3);
    assert.equal(day.arms[1].exposed, 1);
  });
});

describe("owner exclusion", () => {
  // The SQL reports leave the owner out with encode(sha256(convert_to('unspool-owner:' || lower(trim(email)), 'UTF8')),
  // 'hex') = this hash; the app must use the same rule, or the owner's own trials and payments count in one and not the other.
  const SQL_OWNER_HASH = "54b44c863384b307c580a620303205b8cdb121afcbe05ec2506a7aa4aaf38bed";
  test("the default owner address hashes to the SQL reports' owner hash", () => {
    const sqlRule = (email: string) => createHash("sha256").update(`unspool-owner:${email.trim().toLowerCase()}`).digest("hex");
    assert.equal(sqlRule(DEFAULT_OWNER_EMAILS[0]), SQL_OWNER_HASH);
  });
  test("the owner stays excluded through the hash even when OWNER_EMAILS names someone else", () => {
    assert.notEqual(process.env.OWNER_EMAILS, DEFAULT_OWNER_EMAILS[0]);
    const owner = DEFAULT_OWNER_EMAILS[0];
    for (const variant of [owner, ` ${owner.toUpperCase()} `]) assert.equal(excludedFromResults(variant), true);
    assert.equal(excludedFromResults("owner-test-42@unspool.cc"), true);
    assert.equal(excludedFromResults("owner-test-42@unspool.cc.evil.example"), false);
    assert.equal(excludedFromResults("student@example.test"), false);
    assert.equal(excludedFromResults(null), false);
  });
});
