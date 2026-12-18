// Retention page maths (src/lib/retention.ts): rates, intervals, heatmap shades, cohort roll-ups, the funnel and the
// revenue cohort; plus that the columns the page reads are the ones the database functions return.
// Run: node --experimental-strip-types --no-warnings scripts/retention-test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { contrastRatio, MIN_CONTRAST, mixHex } from "../src/lib/contrast.ts";
import {
  ACCOUNT_COLUMNS,
  accountFunnel,
  accountLines,
  benchmarksFor,
  BENCHMARKS,
  HEAT_FILL,
  heatLevel,
  HEAT_STEPS,
  money,
  pct,
  pooled,
  rate,
  RENEWAL_BENCHMARKS,
  renewLevel,
  RENEW_STEPS,
  revenueCohorts,
  signupShare,
  sources,
  VISITOR_COLUMNS,
  visitorFunnel,
  visitorLines,
  weekList,
  wilson,
  type AccountRow,
  type VisitorRow,
} from "../src/lib/retention.ts";

const close = (a: number, b: number, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const vrow = (over: Partial<VisitorRow>): VisitorRow => ({ cohort_week: "2026-12-07", source: "direct", ...Object.fromEntries(VISITOR_COLUMNS.map((c) => [c, 0])), ...over }) as VisitorRow;
const arow = (over: Partial<AccountRow>): AccountRow => ({ cohort_week: "2026-12-07", source: "direct", ...Object.fromEntries(ACCOUNT_COLUMNS.map((c) => [c, 0])), ...over }) as AccountRow;

test("rate is null when nobody has reached the day, never a false 0%", () => {
  assert.equal(rate(0, 0), null);
  assert.equal(rate(3, 0), null);
  assert.equal(rate(0, 10), 0);
  assert.equal(rate(1, 4), 0.25);
});

test("pct: one decimal under 10%, whole percent above, a dash for no data", () => {
  assert.equal(pct(null), "–");
  assert.equal(pct(0), "0%");
  assert.equal(pct(0.0433), "4.3%");
  assert.equal(pct(0.086), "8.6%");
  assert.equal(pct(0.249), "25%");
  assert.equal(pct(1), "100%");
  assert.equal(pct(Number.NaN), "–");
});

test("wilson: textbook values, and the research's ±2.7 points for 6% of 300", () => {
  const half = wilson(5, 10)!;
  close(half.lo, 0.2366);
  close(half.hi, 0.7634);
  const none = wilson(0, 10)!;
  assert.equal(none.lo, 0);
  close(none.hi, 0.2775);
  const all = wilson(10, 10)!;
  close(all.lo, 0.7225);
  assert.equal(all.hi, 1);
  // research/retention-benchmarks.md: "With about 300 activated users a week, a 6% day-7 figure is only accurate to
  // about ±2.7 points".
  const wk = wilson(18, 300)!;
  close((wk.hi - wk.lo) / 2, 0.027, 0.001);
  assert.ok(wk.lo > 0.03 && wk.hi < 0.1);
  assert.equal(wilson(0, 0), null);
  assert.equal(wilson(5, 4), null);
  assert.equal(wilson(-1, 4), null);
});

test("heatLevel: six flat shades on retention's own scale", () => {
  assert.equal(heatLevel(null), null);
  assert.equal(heatLevel(0), 0);
  assert.equal(heatLevel(0.0099), 0);
  assert.equal(heatLevel(0.01), 1);
  assert.equal(heatLevel(0.0299), 1);
  assert.equal(heatLevel(0.03), 2);
  assert.equal(heatLevel(0.06), 3);
  assert.equal(heatLevel(0.12), 4);
  assert.equal(heatLevel(0.249), 4);
  assert.equal(heatLevel(0.25), 5);
  assert.equal(heatLevel(1), 5);
  assert.equal(HEAT_FILL.length, HEAT_STEPS.length + 1);
});

test("renewLevel: the revenue cohort's own scale, so 40% and 67% still paying don't share a shade", () => {
  assert.equal(renewLevel(null), null);
  assert.equal(renewLevel(0.05), 0);
  assert.equal(renewLevel(0.1), 1);
  assert.equal(renewLevel(0.33), 2);
  assert.equal(renewLevel(0.4), 3);
  assert.equal(renewLevel(0.58), 4); // RevenueCat's first-renewal median
  assert.equal(renewLevel(0.67), 4);
  assert.equal(renewLevel(1), 5);
  assert.equal(RENEW_STEPS.length, HEAT_STEPS.length);
  assert.notEqual(renewLevel(0.4), renewLevel(0.67));
  assert.equal(heatLevel(0.4), heatLevel(0.67)); // why the retention scale wouldn't do here
});

test("every heatmap shade keeps its text readable (4.5:1) in the site's theme", () => {
  const css = readFileSync(new URL("../src/app/theme.css", import.meta.url), "utf8");
  const token = (name: string) => {
    const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(m, `--${name} not found in theme.css`);
    return m[1];
  };
  const [thread, surface] = [token("thread"), token("surface")];
  for (const [i, f] of HEAT_FILL.entries()) {
    const bg = mixHex(thread, f.mix, surface);
    const ratio = contrastRatio(token(f.text), bg);
    assert.ok(ratio >= MIN_CONTRAST, `shade ${i} (${f.mix}% → ${bg}) gives ${ratio.toFixed(2)}:1 for ${f.text}`);
  }
  // Each shade is visibly darker than the next.
  for (let i = 1; i < HEAT_FILL.length; i++) assert.ok(HEAT_FILL[i].mix > HEAT_FILL[i - 1].mix);
});

test("weekList: Mondays in UTC, oldest first, the current week last", () => {
  assert.deepEqual(weekList(new Date("2026-12-18T01:00:00Z"), 3), ["2026-11-30", "2026-12-07", "2026-12-14"]);
  assert.deepEqual(weekList(new Date("2026-12-20T23:59:00Z"), 1), ["2026-12-14"]); // a Sunday
  assert.deepEqual(weekList(new Date("2026-12-14T00:00:00Z"), 1), ["2026-12-14"]); // a Monday
  assert.deepEqual(weekList(new Date("2027-01-01T12:00:00Z"), 2), ["2026-12-21", "2026-12-28"]); // across the year
});

const rows: VisitorRow[] = [
  vrow({ cohort_week: "2026-12-07", source: "direct", visitors: 40, viewed: 30, played: 25, completed: 12, answered: 10, activated: 8, signed_up: 6, e1: 40, e7: 10, d1: 6, d7: 2, a1: 4, a7: 1, d1_7: 9, a1_7: 7, act_e1: 8, act_a1: 3, act_e7: 2, act_a7: 1 }),
  vrow({ cohort_week: "2026-12-07", source: "tiktok", visitors: 60, viewed: 50, played: 30, completed: 6, answered: 5, activated: 4, signed_up: 3, e1: 60, e7: 20, d1: 3, d7: 1, a1: 2, a7: 1, d1_7: 5, a1_7: 4, act_e1: 4, act_a1: 1, act_e7: 1, act_a7: 0 }),
  vrow({ cohort_week: "2026-12-14", source: "direct", visitors: 10, viewed: 8, e1: 0 }),
];
const weeks = ["2026-11-30", "2026-12-07", "2026-12-14"];

test("visitorLines: sums sources per week, fills empty weeks, picks the measure", () => {
  const watched = visitorLines(rows, weeks, "visitors", "watched");
  assert.deepEqual(
    watched.map((l) => l.week),
    weeks,
  );
  assert.equal(watched[0].size, 0); // no first visits that week
  assert.deepEqual(watched[0].cells.d1, { n: 0, of: 0 });
  assert.equal(watched[1].size, 100);
  assert.deepEqual(watched[1].cells.d1, { n: 6, of: 100 });
  assert.deepEqual(watched[1].cells.d7, { n: 2, of: 30 });
  assert.deepEqual(watched[1].cells.b1_7, { n: 11, of: 30 });
  assert.equal(rate(watched[2].cells.d1.n, watched[2].cells.d1.of), null); // too young: "not yet", not 0%
  const any = visitorLines(rows, weeks, "visitors", "any");
  assert.deepEqual(any[1].cells.d1, { n: 9, of: 100 });
  assert.deepEqual(any[1].cells.b1_7, { n: 14, of: 30 });
  const tiktok = visitorLines(rows, weeks, "visitors", "watched", "tiktok");
  assert.equal(tiktok[1].size, 60);
  assert.deepEqual(tiktok[1].cells.d1, { n: 2, of: 60 });
  assert.equal(tiktok[2].size, 0);
});

test("the activated group (cohort B) is its own denominator", () => {
  const b = visitorLines(rows, weeks, "activated", "any");
  assert.equal(b[1].size, 12);
  assert.deepEqual(b[1].cells.d1, { n: 4, of: 12 });
  assert.deepEqual(b[1].cells.d7, { n: 1, of: 3 });
  assert.deepEqual(b[1].cells.b1_7, { n: 0, of: 0 }); // brackets aren't kept for B
});

test("pooled: a weighted average over everyone who reached the day, not an average of weekly rates", () => {
  const lines = [
    { week: "a", size: 100, cells: { d1: { n: 10, of: 100 }, d7: { n: 0, of: 0 }, d30: { n: 0, of: 0 }, b1_7: { n: 0, of: 0 }, b8_30: { n: 0, of: 0 } } },
    { week: "b", size: 10, cells: { d1: { n: 5, of: 10 }, d7: { n: 1, of: 10 }, d30: { n: 0, of: 0 }, b1_7: { n: 0, of: 0 }, b8_30: { n: 0, of: 0 } } },
  ];
  const p = pooled(lines);
  assert.equal(p.size, 110);
  assert.deepEqual(p.cells.d1, { n: 15, of: 110 }); // 13.6%, where averaging the two rates would say 30%
  assert.deepEqual(p.cells.d7, { n: 1, of: 10 });
  assert.equal(rate(p.cells.d30.n, p.cells.d30.of), null);
});

test("visitorFunnel: each step as a share of everyone and of the step above; new events are marked", () => {
  const f = visitorFunnel(rows);
  assert.deepEqual(
    f.map((s) => [s.key, s.n]),
    [
      ["visitors", 110],
      ["viewed", 88],
      ["played", 55],
      ["completed", 18],
      ["answered", 15],
      ["activated", 12],
    ],
  );
  assert.equal(f[0].ofCohort, null);
  close(f[1].ofCohort!, 0.8);
  close(f[2].ofPrev!, 55 / 88);
  assert.deepEqual(
    f.filter((s) => s.newEvent).map((s) => s.key),
    ["completed", "answered", "activated"],
  );
  const empty = visitorFunnel([]);
  assert.equal(empty[1].ofCohort, null);
  assert.deepEqual(signupShare(rows), { n: 9, of: 110 });
  assert.deepEqual(signupShare(rows, "tiktok"), { n: 3, of: 60 });
});

test("accounts: lines and funnel read the account columns", () => {
  const a = [arow({ accounts: 20, watched: 15, answered: 9, paid: 2, e1: 20, e7: 12, a1: 5, d1: 7, a7: 2, d7: 3, a1_7: 6, d1_7: 8 })];
  const lines = accountLines(a, ["2026-12-07"], "watched");
  assert.deepEqual(lines[0].cells.d1, { n: 5, of: 20 });
  assert.deepEqual(lines[0].cells.b1_7, { n: 6, of: 12 });
  assert.deepEqual(accountLines(a, ["2026-12-07"], "any")[0].cells.d7, { n: 3, of: 12 });
  assert.deepEqual(
    accountFunnel(a).map((s) => s.n),
    [20, 15, 9, 2],
  );
});

test("sources: biggest first, visitors or accounts", () => {
  assert.deepEqual(sources(rows), [
    ["tiktok", 60],
    ["direct", 50],
  ]);
  assert.deepEqual(sources([arow({ source: "x", accounts: 2 }), arow({ source: "y", accounts: 5 })]), [
    ["y", 5],
    ["x", 2],
  ]);
});

test("revenueCohorts: renewals per week, still-filling weeks marked, currencies kept apart", () => {
  const now = new Date("2026-12-18T01:00:00Z");
  const c = revenueCohorts(
    [
      { cohort_week: "2026-11-30", week_index: 0, currency: "usd", payers: 4, paying: 4, revenue_cents: 1596 },
      { cohort_week: "2026-11-30", week_index: 1, currency: "usd", payers: 4, paying: 2, revenue_cents: 798 },
      { cohort_week: "2026-12-14", week_index: 0, currency: "usd", payers: 1, paying: 1, revenue_cents: 249 },
      { cohort_week: "2026-12-14", week_index: 0, currency: "eur", payers: 1, paying: 1, revenue_cents: 500 },
    ],
    now,
    3,
  );
  assert.deepEqual(
    c.map((x) => `${x.week} ${x.currency}`),
    ["2026-12-14 eur", "2026-12-14 usd", "2026-11-30 usd"],
  );
  const old = c[2];
  assert.equal(old.payers, 4);
  assert.equal(old.totalCents, 2394);
  assert.equal(old.perPayerCents, 599);
  assert.deepEqual(
    old.weeks.map((w) => [w.index, w.paying, w.started, w.complete]),
    [
      [0, 4, true, true], // over for everyone once 14 days have passed since the cohort's Monday (Dec 14)
      [1, 2, true, false], // the latest payers' week 1 runs to Dec 21
      [2, 0, true, false],
      [3, 0, false, false],
    ],
  );
  assert.equal(c[1].weeks[0].complete, false);
  assert.equal(revenueCohorts([], now).length, 0);
});

test("money", () => {
  assert.equal(money(399), "$3.99");
  assert.equal(money(0), "$0.00");
  assert.equal(money(1200, "eur"), "12.00 EUR");
});

test("benchmarks: sourced, classic day-N shares, and matched to the right group", () => {
  for (const b of [...BENCHMARKS, ...RENEWAL_BENCHMARKS]) {
    assert.match(b.url, /^https:\/\//);
    assert.ok(b.source.length > 0);
  }
  for (const b of BENCHMARKS) for (const v of [b.d1, b.d7, b.d30]) if (v !== undefined) assert.ok(v > 0 && v < 1, `${b.label}: ${v}`);
  // Checked figures (research/retention-benchmarks.md and its fact-check, 17 Dec 2026).
  const mwm = BENCHMARKS.find((b) => b.source === "MWM")!;
  assert.deepEqual([mwm.d1, mwm.d7, mwm.d30], [0.249, 0.086, 0.036]);
  const amp = BENCHMARKS.find((b) => b.source === "Amplitude" && b.d1 !== undefined)!;
  assert.deepEqual([amp.d1, amp.d7], [0.0433, 0.0195]);
  assert.ok(benchmarksFor("visitors").every((b) => b.source === "Amplitude"));
  assert.ok(benchmarksFor("activated").every((b) => b.source !== "Amplitude"));
  assert.deepEqual(benchmarksFor("accounts"), benchmarksFor("activated"));
});

test("the page reads exactly the columns the database functions return", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261218010000_retention_analytics.sql", import.meta.url), "utf8");
  const columns = (fn: string) => {
    const m = sql.match(new RegExp(`function public\\.${fn}\\(p_weeks integer default \\d+\\)\\s*returns table \\(([\\s\\S]*?)\\n\\)`));
    assert.ok(m, `${fn} not found`);
    return m[1]
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("--"))
      .map((l) => l.split(/\s+/)[0]);
  };
  assert.deepEqual(columns("retention_visitors"), ["cohort_week", "source", ...VISITOR_COLUMNS]);
  assert.deepEqual(columns("retention_accounts"), ["cohort_week", "source", ...ACCOUNT_COLUMNS]);
  assert.deepEqual(columns("retention_revenue"), ["cohort_week", "week_index", "currency", "payers", "paying", "revenue_cents"]);
  // Server only: every function is taken away from the public roles and given to the service role.
  for (const fn of ["retention_owner_email", "retention_source", "retention_visitors", "retention_accounts", "retention_revenue"]) {
    assert.match(sql, new RegExp(`revoke execute on function public\\.${fn}\\([^)]*\\) from public, anon, authenticated;`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to service_role;`));
  }
  // Nothing scheduled, nothing deleted, no table made.
  assert.doesNotMatch(sql, /\b(cron\.|pg_cron|delete from|drop table|create table|truncate)\b/i);
});
