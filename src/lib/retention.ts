// Retention maths for the owner page /owner/retention: pure functions over the counts the database returns
// (supabase/migrations/20261218010000_retention_analytics.sql). No data access here, so it can be tested on its own
// (scripts/retention-test.mts). Every number on the page is a count of people; nothing here sees who they are.

/** retention_visitors()'s count columns, in the database's order (scripts/retention-test.mts checks they match). */
export const VISITOR_COLUMNS = [
  "visitors",
  "viewed",
  "played",
  "completed",
  "answered",
  "activated",
  "signed_up",
  "e1",
  "e7",
  "e30",
  "d1",
  "d7",
  "d30",
  "d1_7",
  "d8_30",
  "a1",
  "a7",
  "a30",
  "a1_7",
  "a8_30",
  "act_e1",
  "act_e7",
  "act_e30",
  "act_a1",
  "act_a7",
  "act_a30",
] as const;
/** retention_accounts()'s count columns, in order. */
export const ACCOUNT_COLUMNS = ["accounts", "watched", "answered", "paid", "e1", "e7", "e30", "d1", "d7", "d30", "d1_7", "d8_30", "a1", "a7", "a30", "a1_7", "a8_30"] as const;

/**
 * One row of retention_visitors(): first-time visitors of one week and source. e1 / e7 / e30: how many have reached
 * day 1 / 7 / 30; d*: came back that day (any visit); a*: watched a reel that day; act_*: the same for the activated.
 */
export type VisitorRow = { cohort_week: string; source: string } & Record<(typeof VISITOR_COLUMNS)[number], number>;
/** One row of retention_accounts(): accounts made in one week, by the source recorded at sign-up. */
export type AccountRow = { cohort_week: string; source: string } & Record<(typeof ACCOUNT_COLUMNS)[number], number>;

/** One row of retention_revenue(): payers whose first payment was in one week, in week `week_index` after it. */
export type RevenueRow = { cohort_week: string; week_index: number; currency: string; payers: number; paying: number; revenue_cents: number };

/** The heatmap's columns: classic day 1 / 7 / 30, and the two brackets (any day in 1-7, any day in 8-30). */
export const COLUMNS = ["d1", "d7", "d30", "b1_7", "b8_30"] as const;
export type Column = (typeof COLUMNS)[number];
export const COLUMN_LABEL: Record<Column, string> = { d1: "Day 1", d7: "Day 7", d30: "Day 30", b1_7: "Days 1–7", b8_30: "Days 8–30" };

/** Who the cohort is: every first-time visitor (A), the activated ones (B), or accounts. */
export type Group = "visitors" | "activated" | "accounts";
/** What counts as coming back: watching a reel (the research's definition of active), or any visit at all. */
export type Measure = "watched" | "any";

/** A cohort's size, and per column: how many came back, of how many have reached that day. */
export type Cell = { n: number; of: number };
export type CohortLine = { week: string; size: number; cells: Record<Column, Cell> };

const blank = (): Record<Column, Cell> => ({ d1: { n: 0, of: 0 }, d7: { n: 0, of: 0 }, d30: { n: 0, of: 0 }, b1_7: { n: 0, of: 0 }, b8_30: { n: 0, of: 0 } });

/** The share n / of, or null when nobody has reached that day yet (never a false 0%). */
export function rate(n: number, of: number): number | null {
  return of > 0 ? n / of : null;
}

/** "12.5%" (one decimal under 10%, whole above), or "–" for no data. */
export function pct(r: number | null): string {
  if (r === null || !Number.isFinite(r)) return "–";
  const p = r * 100;
  return p > 0 && p < 10 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
}

/**
 * The 95% Wilson interval for n successes of `of` people: honest for small groups and for rates near 0, where the
 * plain ± formula goes below zero. Null when there is nobody to measure.
 */
export function wilson(n: number, of: number, z = 1.96): { lo: number; hi: number } | null {
  if (!(of > 0) || n < 0 || n > of) return null;
  const p = n / of;
  const z2 = z * z;
  const centre = (p + z2 / (2 * of)) / (1 + z2 / of);
  const half = (z / (1 + z2 / of)) * Math.sqrt((p * (1 - p)) / of + z2 / (4 * of * of));
  return { lo: Math.max(0, centre - half), hi: Math.min(1, centre + half) };
}

/**
 * Flat heatmap shade for a retention rate: 0 (under 1%) to 5 (25% or more). The steps are spaced for retention, where
 * day 30 lives around 1–4% and day 1 around 5–25%, so every column uses the same scale and stays comparable.
 */
export const HEAT_STEPS = [0.01, 0.03, 0.06, 0.12, 0.25] as const;
export function heatLevel(r: number | null): number | null {
  if (r === null || !Number.isFinite(r)) return null;
  let level = 0;
  for (const step of HEAT_STEPS) if (r >= step) level++;
  return level;
}

/**
 * The same six shades for the revenue cohort's "still paying" shares, which live much higher (a weekly plan keeps about
 * 58% at its first renewal): 0 under 10%, then 10%, 25%, 40%, 55% and 75% and up.
 */
export const RENEW_STEPS = [0.1, 0.25, 0.4, 0.55, 0.75] as const;
export function renewLevel(r: number | null): number | null {
  if (r === null || !Number.isFinite(r)) return null;
  let level = 0;
  for (const step of RENEW_STEPS) if (r >= step) level++;
  return level;
}

/**
 * The heatmap's flat fills, one per level: `mix`% of the accent (--thread) over the card (--surface), and the text
 * colour that stays readable on it (at least 4.5:1, checked by scripts/retention-test.mts against src/app/theme.css).
 */
export const HEAT_FILL: { mix: number; text: "ink" | "paper" }[] = [
  { mix: 6, text: "ink" },
  { mix: 16, text: "ink" },
  { mix: 30, text: "ink" },
  { mix: 56, text: "paper" },
  { mix: 78, text: "paper" },
  { mix: 100, text: "paper" },
];

/** Each Monday (UTC, yyyy-mm-dd) from `weeks - 1` weeks before `now`'s week up to it, oldest first. */
export function weekList(now: Date, weeks: number): string[] {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const out: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) out.push(new Date(d.getTime() - i * 7 * 864e5).toISOString().slice(0, 10));
  return out;
}

/** The sources in these rows, biggest first, as [source, people]. */
export function sources(rows: { source: string; visitors?: number; accounts?: number }[]): [string, number][] {
  const by = new Map<string, number>();
  for (const r of rows) by.set(r.source, (by.get(r.source) ?? 0) + (r.visitors ?? r.accounts ?? 0));
  return [...by.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const keep = <T extends { source: string }>(rows: T[], source: string) => (source === "all" ? rows : rows.filter((r) => r.source === source));

/** Visitor rows as heatmap lines (one per week of `weeks`, empty weeks included), for group A or B and a measure. */
export function visitorLines(rows: VisitorRow[], weeks: string[], group: "visitors" | "activated", measure: Measure, source = "all"): CohortLine[] {
  const byWeek = new Map(weeks.map((w) => [w, { week: w, size: 0, cells: blank() }]));
  for (const r of keep(rows, source)) {
    const line = byWeek.get(r.cohort_week);
    if (!line) continue;
    const add = (c: Column, n: number, of: number) => {
      line.cells[c].n += n;
      line.cells[c].of += of;
    };
    if (group === "activated") {
      // Cohort B is measured by watching a reel; the brackets aren't kept for it.
      line.size += r.activated;
      add("d1", r.act_a1, r.act_e1);
      add("d7", r.act_a7, r.act_e7);
      add("d30", r.act_a30, r.act_e30);
      continue;
    }
    line.size += r.visitors;
    const w = measure === "watched";
    add("d1", w ? r.a1 : r.d1, r.e1);
    add("d7", w ? r.a7 : r.d7, r.e7);
    add("d30", w ? r.a30 : r.d30, r.e30);
    add("b1_7", w ? r.a1_7 : r.d1_7, r.e7);
    add("b8_30", w ? r.a8_30 : r.d8_30, r.e30);
  }
  return weeks.map((w) => byWeek.get(w)!);
}

/** Account rows as heatmap lines. */
export function accountLines(rows: AccountRow[], weeks: string[], measure: Measure, source = "all"): CohortLine[] {
  const byWeek = new Map(weeks.map((w) => [w, { week: w, size: 0, cells: blank() }]));
  for (const r of keep(rows, source)) {
    const line = byWeek.get(r.cohort_week);
    if (!line) continue;
    const w = measure === "watched";
    line.size += r.accounts;
    const cells: [Column, number, number][] = [
      ["d1", w ? r.a1 : r.d1, r.e1],
      ["d7", w ? r.a7 : r.d7, r.e7],
      ["d30", w ? r.a30 : r.d30, r.e30],
      ["b1_7", w ? r.a1_7 : r.d1_7, r.e7],
      ["b8_30", w ? r.a8_30 : r.d8_30, r.e30],
    ];
    for (const [c, n, of] of cells) {
      line.cells[c].n += n;
      line.cells[c].of += of;
    }
  }
  return weeks.map((w) => byWeek.get(w)!);
}

/** All weeks pooled: each column's returns over everyone who has reached that day (a weighted average). */
export function pooled(lines: CohortLine[]): { size: number; cells: Record<Column, Cell> } {
  const cells = blank();
  let size = 0;
  for (const l of lines) {
    size += l.size;
    for (const c of COLUMNS) {
      cells[c].n += l.cells[c].n;
      cells[c].of += l.cells[c].of;
    }
  }
  return { size, cells };
}

/** A funnel step: how many reached it, as a share of the cohort and of the step before. */
export type FunnelStep = { key: string; label: string; n: number; ofCohort: number | null; ofPrev: number | null; /** Logged only since this change: 0 everywhere means "not logged yet", not "nobody". */ newEvent: boolean };

function steps(defs: [string, string, number, boolean][]): FunnelStep[] {
  const base = defs[0]?.[2] ?? 0;
  return defs.map(([key, label, n, newEvent], i) => ({ key, label, n, ofCohort: i === 0 ? null : rate(n, base), ofPrev: i === 0 ? null : rate(n, defs[i - 1][2]), newEvent }));
}

/** The day-0 activation funnel of first-time visitors (the first 24 hours), all sources and weeks pooled. */
export function visitorFunnel(rows: VisitorRow[], source = "all"): FunnelStep[] {
  const s = (k: keyof VisitorRow) => keep(rows, source).reduce((t, r) => t + (r[k] as number), 0);
  return steps([
    ["visitors", "First visit", s("visitors"), false],
    ["viewed", "Saw a reel", s("viewed"), false],
    ["played", "Reel played (past 1 s)", s("played"), false],
    ["completed", "Watched a reel to the end", s("completed"), true],
    ["answered", "Answered a quiz", s("answered"), true],
    ["activated", "Activated: both on day 0", s("activated"), true],
  ]);
}

/** The accounts' day-0 funnel, and how many have paid so far. */
export function accountFunnel(rows: AccountRow[], source = "all"): FunnelStep[] {
  const s = (k: keyof AccountRow) => keep(rows, source).reduce((t, r) => t + (r[k] as number), 0);
  return steps([
    ["accounts", "Signed up", s("accounts"), false],
    ["watched", "Watched a reel on day 0", s("watched"), false],
    ["answered", "Answered a quiz on day 0", s("answered"), false],
    ["paid", "Paid so far", s("paid"), false],
  ]);
}

/** Signed up on day 0, as a share of first-time visitors (a step beside the funnel, not inside it). */
export function signupShare(rows: VisitorRow[], source = "all"): { n: number; of: number } {
  const r = keep(rows, source);
  return { n: r.reduce((t, x) => t + x.signed_up, 0), of: r.reduce((t, x) => t + x.visitors, 0) };
}

/** One week of a revenue cohort: payers who paid in it, the money, and whether the week is over for all of them. */
export type RevenueWeek = { index: number; paying: number; revenueCents: number; started: boolean; complete: boolean };
export type RevenueCohort = { week: string; currency: string; payers: number; weeks: RevenueWeek[]; totalCents: number; perPayerCents: number };

/**
 * Payers by the week of their first payment, with `maxWeeks` weeks after it. Week i is "started" once its first day
 * has come for the earliest payer of the cohort, and "complete" once it is over for the latest (7 days after the
 * cohort's Monday), so a young cohort's last weeks read as still filling, not as people who stopped paying.
 */
export function revenueCohorts(rows: RevenueRow[], now: Date, maxWeeks = 8): RevenueCohort[] {
  const by = new Map<string, RevenueCohort>();
  for (const r of rows) {
    const key = `${r.cohort_week}|${r.currency}`;
    let c = by.get(key);
    if (!c) {
      c = { week: r.cohort_week, currency: r.currency, payers: r.payers, weeks: [], totalCents: 0, perPayerCents: 0 };
      by.set(key, c);
    }
    c.payers = Math.max(c.payers, r.payers);
    c.totalCents += r.revenue_cents;
  }
  const at = now.getTime();
  for (const c of by.values()) {
    const start = Date.parse(`${c.week}T00:00:00Z`);
    for (let i = 0; i <= maxWeeks; i++) {
      const row = rows.find((r) => r.cohort_week === c.week && r.currency === c.currency && r.week_index === i);
      c.weeks.push({ index: i, paying: row?.paying ?? 0, revenueCents: row?.revenue_cents ?? 0, started: start + i * 7 * 864e5 <= at, complete: start + (i + 2) * 7 * 864e5 <= at });
    }
    c.perPayerCents = c.payers ? Math.round(c.totalCents / c.payers) : 0;
  }
  return [...by.values()].sort((a, b) => b.week.localeCompare(a.week) || a.currency.localeCompare(b.currency));
}

/** Money as "$12.34" for usd, else "12.34 EUR". */
export function money(cents: number, currency = "usd"): string {
  const v = (cents / 100).toFixed(2);
  return currency.toLowerCase() === "usd" ? `$${v}` : `${v} ${currency.toUpperCase()}`;
}

/** A published figure to hold the numbers against, with where it comes from. Rates are shares (0.249 = 24.9%). */
export type Benchmark = { label: string; group: Group | "payers"; d1?: number; d7?: number; d30?: number; note: string; source: string; url: string };

/**
 * From research/retention-benchmarks.md as corrected by its fact-check (17 Dec 2026). Classic N-day figures only: a
 * figure whose method isn't stated, or a goal the research made up, is left out. Installed-app figures start from an
 * install, so they fit the activated group and accounts better than every first-time visitor.
 */
export const BENCHMARKS: Benchmark[] = [
  {
    label: "Education apps, US median",
    group: "activated",
    d1: 0.249,
    d7: 0.086,
    d30: 0.036,
    note: "Installed iPhone and Android apps, Q3 2025 cohorts, counted from the install",
    source: "MWM",
    url: "https://mwm.ai/glossary/retention",
  },
  { label: "Education apps, day 30", group: "activated", d30: 0.02, note: "Installed apps; the provider and method aren't named", source: "Business of Apps", url: "https://www.businessofapps.com/data/education-app-benchmarks/" },
  { label: "All products, median", group: "visitors", d1: 0.0433, d7: 0.0195, note: "2,500+ companies' web and app products, all industries (not education)", source: "Amplitude", url: "https://amplitude.com/benchmarks" },
  { label: "All products, top quarter", group: "visitors", d7: 0.0559, note: "The same tool's day-7 cut-off for the top 25%; its report rounds this to the \"7% rule\"", source: "Amplitude", url: "https://amplitude.com/blog/7-percent-retention-rule" },
  { label: "All products, top tenth", group: "visitors", d7: 0.1238, note: "Day 7, top 10% of the same products", source: "Amplitude", url: "https://amplitude.com/benchmarks" },
];

/** Weekly-plan renewals for education apps, to read the revenue cohort against. Week n = the nth renewal. */
export const RENEWAL_BENCHMARKS: { week: number; share: number; label: string; source: string; url: string }[] = [
  { week: 1, share: 0.58, label: "First weekly renewal, education median (2025 data)", source: "RevenueCat 2026", url: "https://www.revenuecat.com/blog/growth/average-subscription-renewal-rates-by-app-category" },
  { week: 3, share: 0.37, label: "About 37% reach the third renewal (medians multiplied, so rough)", source: "RevenueCat 2025", url: "https://www.revenuecat.com/pdf/state-of-subscription-apps-2025.pdf" },
  { week: 26, share: 0.048, label: "Weekly education plans still kept at 6 months", source: "RevenueCat 2025", url: "https://www.revenuecat.com/pdf/state-of-subscription-apps-2025.pdf" },
];

/** The benchmarks that fit a group (accounts are read against the installed-app figures, like the activated group). */
export function benchmarksFor(group: Group): Benchmark[] {
  const g = group === "accounts" ? "activated" : group;
  return BENCHMARKS.filter((b) => b.group === g);
}

/** Readable names for the sources the database labels. */
const SOURCE_NAMES: Record<string, string> = {
  direct: "Direct",
  google: "Google",
  search: "Other search",
  ai_answer: "AI answers",
  tiktok: "TikTok",
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  reddit: "Reddit",
  x: "X",
  snapchat: "Snapchat",
  linkedin: "LinkedIn",
  pinterest: "Pinterest",
  discord: "Discord",
  google_app: "Google app",
  other_site: "Other sites",
  unknown: "Not recorded",
};
export const sourceName = (s: string) => SOURCE_NAMES[s] ?? `${s} (tag)`;
