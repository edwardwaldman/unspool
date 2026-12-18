"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { RetentionReport } from "@/lib/retention-data";
import {
  accountFunnel,
  accountLines,
  benchmarksFor,
  COLUMN_LABEL,
  COLUMNS,
  heatLevel,
  HEAT_FILL,
  money,
  pct,
  pooled,
  rate,
  RENEWAL_BENCHMARKS,
  renewLevel,
  revenueCohorts,
  signupShare,
  sourceName,
  sources,
  visitorFunnel,
  visitorLines,
  weekList,
  wilson,
  type Benchmark,
  type Cell,
  type CohortLine,
  type Column,
  type FunnelStep,
  type Group,
  type Measure,
  type RevenueCohort,
} from "@/lib/retention";

// /owner/retention: who comes back (a cohort heatmap by first-visit week), how far first-timers get on day 0 (the
// activation funnel), and what payers go on to pay (the revenue cohort), each held against published benchmarks.
// Counts only. `initial` skips the fetch (a saved report, or made-up numbers for a screenshot).

const card = "rounded-[20px] border border-line bg-surface p-4 sm:p-5";
const GROUPS: [Group, string][] = [
  ["visitors", "First-time visitors"],
  ["activated", "Activated"],
  ["accounts", "Accounts"],
];
const MEASURES: [Measure, string][] = [
  ["watched", "Watched a reel"],
  ["any", "Any visit"],
];
const WEEK_CHOICES = [8, 12] as const;
const fmtWeek = (w: string) => new Date(`${w}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

function useRetention(weeks: number, initial?: RetentionReport) {
  const [d, setD] = useState<RetentionReport | null>(initial ?? null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (initial) return;
    setErr(null);
    const res = await fetch(`/api/owner/retention?weeks=${weeks}`, { cache: "no-store" }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || !body) return setErr(body?.error ?? "Couldn't load the retention numbers.");
    setD(body as RetentionReport);
  }, [weeks, initial]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  return { d, err, load };
}

function Tabs<T extends string | number>({ label, value, options, onChange, disabled }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className={`flex overflow-hidden rounded-full border border-line text-[12.5px] ${disabled ? "opacity-50" : ""}`} role="tablist" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" role="tab" aria-selected={value === v} disabled={disabled} onClick={() => onChange(v)} className={`whitespace-nowrap px-3 py-1 ${value === v ? "bg-thread font-semibold text-paper" : "text-muted hover:text-ink"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** One heatmap cell: the share, flat-shaded by level, with the count under it. */
function HeatCell({ cell, size }: { cell: Cell; size: number }) {
  const r = rate(cell.n, cell.of);
  const level = heatLevel(r);
  if (level === null) {
    return (
      <td className="px-0.5 py-1 text-center text-[11px] leading-tight text-muted" title={size ? "Nobody in this week has reached this day yet" : "Nobody this week"}>
        {size ? "not yet" : "–"}
      </td>
    );
  }
  const fill = HEAT_FILL[level];
  const partial = cell.of < size;
  return (
    <td className="p-0.5">
      <div
        className="rounded-[6px] px-1 py-1 text-center tabular-nums"
        style={{ background: `color-mix(in srgb, var(--thread) ${fill.mix}%, var(--surface))`, color: `var(--${fill.text})` }}
        title={`${cell.n} of ${cell.of}${partial ? ` (${size - cell.of} more haven't reached this day yet)` : ""}`}
      >
        <div className="text-[13px] font-semibold leading-tight">{pct(r)}</div>
        <div className="text-[10px] leading-tight opacity-80">
          {cell.n}/{cell.of}
          {partial ? "*" : ""}
        </div>
      </div>
    </td>
  );
}

function Heatmap({ lines, group }: { lines: CohortLine[]; group: Group }) {
  const all = pooled(lines);
  const cols = group === "activated" ? COLUMNS.filter((c) => c === "d1" || c === "d7" || c === "d30") : COLUMNS;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[300px] border-separate border-spacing-0 text-[12.5px]" data-testid="retention-heatmap">
        <thead>
          <tr className="text-left text-[11.5px] text-muted">
            <th className="py-1 pr-1.5 font-normal">Week</th>
            <th className="py-1 pr-1.5 text-right font-normal">People</th>
            {cols.map((c) => (
              <th key={c} className="px-0.5 py-1 text-center font-normal leading-tight">
                {COLUMN_LABEL[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...lines].reverse().map((l) => (
            <tr key={l.week}>
              <td className="whitespace-nowrap py-1 pr-1.5 text-muted">{fmtWeek(l.week)}</td>
              <td className="py-1 pr-1.5 text-right tabular-nums text-ink">{l.size}</td>
              {cols.map((c) => (
                <HeatCell key={c} cell={l.cells[c]} size={l.size} />
              ))}
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="border-t border-line py-1.5 pr-1.5 text-ink">All</td>
            <td className="border-t border-line py-1.5 pr-1.5 text-right tabular-nums text-ink">{all.size}</td>
            {cols.map((c) => (
              <td key={c} className="border-t border-line px-1 py-1.5 text-center tabular-nums text-ink">
                {pct(rate(all.cells[c].n, all.cells[c].of))}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-muted" aria-hidden>
        <span className="mr-1">Shade:</span>
        {["<1%", "1–3%", "3–6%", "6–12%", "12–25%", "25%+"].map((t, i) => (
          <span key={t} className="rounded-[4px] px-1.5 py-0.5" style={{ background: `color-mix(in srgb, var(--thread) ${HEAT_FILL[i].mix}%, var(--surface))`, color: `var(--${HEAT_FILL[i].text})` }}>
            {t}
          </span>
        ))}
        <span className="ml-1">· * some of the week haven&apos;t reached that day yet</span>
      </div>
    </div>
  );
}

/** Our pooled day 1 / 7 / 30 as bars, with each benchmark as a labelled line on the same scale. */
function BenchmarkLines({ lines, group }: { lines: CohortLine[]; group: Group }) {
  const all = pooled(lines);
  const marks = benchmarksFor(group);
  const letter = (i: number) => String.fromCharCode(65 + i);
  const rows: { col: Column; key: "d1" | "d7" | "d30" }[] = [
    { col: "d1", key: "d1" },
    { col: "d7", key: "d7" },
    { col: "d30", key: "d30" },
  ];
  return (
    <section className={card} data-testid="retention-benchmarks">
      <h2 className="text-[17px] font-semibold text-ink">Against the benchmarks</h2>
      <p className="mt-0.5 text-[12px] leading-snug text-muted">
        All weeks pooled, with the 95% range for groups this size. Lines are published classic day-N figures.{" "}
        {group === "visitors" ? "Every first-time visitor is best read against all-product web and app figures." : "Installed apps count from the install, a small commitment, so they fit activated people and accounts better than every visitor."}
      </p>
      <div className="mt-3 space-y-3">
        {rows.map(({ col, key }) => {
          const c = all.cells[col];
          const r = rate(c.n, c.of);
          const ci = wilson(c.n, c.of);
          const here = marks.map((m, i) => ({ m, i, v: m[key] })).filter((x): x is { m: Benchmark; i: number; v: number } => typeof x.v === "number");
          const top = Math.max(0.05, r ?? 0, ci?.hi ?? 0, ...here.map((x) => x.v)) * 1.15;
          const at = (v: number) => `${Math.min(100, (v / top) * 100)}%`;
          return (
            <div key={col}>
              <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                <span className="font-semibold text-ink">{COLUMN_LABEL[col]}</span>
                <span className="tabular-nums text-muted">
                  <span className="font-semibold text-thread">{pct(r)}</span>
                  {ci ? ` (95%: ${pct(ci.lo)}–${pct(ci.hi)}, ${c.n} of ${c.of})` : " · nobody has reached this day yet"}
                </span>
              </div>
              <div className="relative mt-1 h-[26px] rounded-[6px] border border-line bg-paper">
                {ci && <div className="absolute inset-y-[9px] bg-thread/25" style={{ left: at(ci.lo), width: `calc(${at(ci.hi)} - ${at(ci.lo)})` }} />}
                {r !== null && <div className="absolute inset-y-[7px] left-0 rounded-r-[3px] bg-thread" style={{ width: at(r) }} />}
                {!here.length && <span className="absolute inset-y-0 right-2 flex items-center text-[10.5px] text-muted">no published figure for this group</span>}
                {here.map(({ m, i, v }) => (
                  <div key={m.label} className="absolute inset-y-0" style={{ left: at(v) }} title={`${m.source}: ${m.label} ${pct(v)}`}>
                    <div className="h-full w-[2px] -translate-x-1/2 bg-ink" />
                    <span className="absolute -top-[1px] left-[3px] rounded-[3px] bg-paper px-0.5 font-mono text-[10px] leading-tight text-ink">{letter(i)}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <ol className="mt-3 space-y-1 text-[12px] leading-snug text-muted">
        {marks.map((m, i) => (
          <li key={m.label}>
            <span className="mr-1 font-mono text-ink">{letter(i)}</span>
            <span className="text-ink">{m.label}:</span> {[m.d1 && `day 1 ${pct(m.d1)}`, m.d7 && `day 7 ${pct(m.d7)}`, m.d30 && `day 30 ${pct(m.d30)}`].filter(Boolean).join(" · ")}. {m.note}.{" "}
            <a href={m.url} target="_blank" rel="noreferrer" className="text-thread hover:underline">
              {m.source}
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Funnel({ steps, extra }: { steps: FunnelStep[]; extra?: string }) {
  const base = steps[0]?.n ?? 0;
  return (
    <div className="mt-3 space-y-2" data-testid="retention-funnel">
      {steps.map((s, i) => {
        const missing = s.newEvent && s.n === 0;
        return (
          <div key={s.key}>
            <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
              <span className={i === steps.length - 1 ? "font-semibold text-ink" : "text-ink"}>{s.label}</span>
              <span className="whitespace-nowrap tabular-nums text-muted">
                {missing ? (
                  "not logged yet"
                ) : (
                  <>
                    <span className="font-semibold text-ink">{s.n}</span>
                    {s.ofCohort !== null && ` · ${pct(s.ofCohort)} of all`}
                    {i > 1 && s.ofPrev !== null && ` · ${pct(s.ofPrev)} of the step above`}
                  </>
                )}
              </span>
            </div>
            <div className="mt-0.5 h-[10px] rounded-[3px] bg-paper">
              <div className={`h-full rounded-[3px] ${i === steps.length - 1 ? "bg-thread" : "bg-thread/45"}`} style={{ width: missing || !base ? "0%" : `${Math.max(0.5, (s.n / base) * 100)}%` }} />
            </div>
          </div>
        );
      })}
      {extra && <p className="text-[12px] text-muted">{extra}</p>}
    </div>
  );
}

function Revenue({ cohorts }: { cohorts: RevenueCohort[] }) {
  const show = 8;
  const bench = new Map(RENEWAL_BENCHMARKS.filter((b) => b.week <= show).map((b) => [b.week, b]));
  return (
    <section className={card} data-testid="retention-revenue">
      <h2 className="text-[17px] font-semibold text-ink">Revenue by first-paid week</h2>
      <p className="mt-0.5 text-[12px] leading-snug text-muted">
        Everyone whose first payment fell in a week, and the share who paid again in each week after it. Week 0 is their first 7 days; week 1 is when a weekly plan first renews. Subscription payments are logged from 14 Dec 2026; packs from the start. Gross, before refunds and Stripe&apos;s fee.
      </p>
      {!cohorts.length ? (
        <p className="mt-3 text-[13px] text-muted">No payments in these weeks yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-[12.5px]">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1 pr-2 font-normal">First paid</th>
                <th className="py-1 pr-2 text-right font-normal">Payers</th>
                {Array.from({ length: show + 1 }, (_, i) => (
                  <th key={i} className="px-0.5 py-1 text-center font-normal">
                    W{i}
                    {bench.has(i) && <div className="text-[10px] text-ink">bench {pct(bench.get(i)!.share)}</div>}
                  </th>
                ))}
                <th className="py-1 pl-2 text-right font-normal">Paid in all</th>
                <th className="py-1 pl-2 text-right font-normal">Per payer</th>
              </tr>
            </thead>
            <tbody>
              {cohorts.map((c) => (
                <tr key={`${c.week}-${c.currency}`}>
                  <td className="whitespace-nowrap py-1 pr-2 text-muted">
                    {fmtWeek(c.week)}
                    {c.currency !== "usd" && <span className="ml-1 uppercase">{c.currency}</span>}
                  </td>
                  <td className="py-1 pr-2 text-right font-mono tabular-nums text-ink">{c.payers}</td>
                  {c.weeks.slice(0, show + 1).map((w) => {
                    if (!w.started) return <td key={w.index} className="px-0.5 py-1 text-center text-muted">–</td>;
                    const r = rate(w.paying, c.payers);
                    const fill = HEAT_FILL[renewLevel(r) ?? 0];
                    return (
                      <td key={w.index} className="p-0.5">
                        <div className="rounded-[6px] px-1 py-1 text-center tabular-nums" style={{ background: `color-mix(in srgb, var(--thread) ${fill.mix}%, var(--surface))`, color: `var(--${fill.text})` }} title={`${w.paying} of ${c.payers} paid ${money(w.revenueCents, c.currency)}${w.complete ? "" : " (week not over for everyone yet)"}`}>
                          <div className="text-[12.5px] font-semibold leading-tight">{pct(r)}</div>
                          <div className="text-[10px] leading-tight opacity-80">
                            {money(w.revenueCents, c.currency)}
                            {w.complete ? "" : "*"}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                  <td className="py-1 pl-2 text-right font-mono tabular-nums text-ink">{money(c.totalCents, c.currency)}</td>
                  <td className="py-1 pl-2 text-right font-mono tabular-nums text-ink">{money(c.perPayerCents, c.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="mt-3 space-y-1 text-[12px] leading-snug text-muted">
        {RENEWAL_BENCHMARKS.map((b) => (
          <li key={b.week}>
            <span className="text-ink">Week {b.week}: {pct(b.share)}</span> · {b.label}.{" "}
            <a href={b.url} target="_blank" rel="noreferrer" className="text-thread hover:underline">
              {b.source}
            </a>
          </li>
        ))}
        <li>Yearly plans and packs don&apos;t renew weekly, so a week with many of them reads low against these lines. * the week isn&apos;t over for everyone yet.</li>
      </ul>
    </section>
  );
}

function Notes() {
  return (
    <section className={card} data-testid="retention-notes">
      <h2 className="text-[17px] font-semibold text-ink">How this is counted</h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[12.5px] leading-snug text-muted">
        <li>
          <span className="text-ink">Day N</span> is the Nth 24 hours after someone&apos;s first visit (or sign-up). Day 1 counts people back on exactly that day; &ldquo;days 1–7&rdquo; counts anyone back on any of them. Someone only counts toward a day once it&apos;s over for them, so new weeks show &ldquo;not yet&rdquo;, never a false 0%.
        </li>
        <li>
          <span className="text-ink">Watched a reel</span> is the research&apos;s definition of active: a reel on screen that day, not just a page load. <span className="text-ink">Activated</span> means watching a reel to its end and answering a quiz in the first 24 hours. Both are new events, so that group only fills from the day they are first logged.
        </li>
        <li>
          <span className="text-ink">First-time visitors</span> are browsers (one cookie each): a student on their phone and laptop counts twice, and the browsers inside Instagram and TikTok can keep cookies of their own, so visitor retention reads low. Accounts are people.
        </li>
        <li>You, your test accounts and anyone on a network you signed in from are left out.</li>
        <li>Mid-December to mid-January usually dips for the holidays: compare those weeks with each other, not with exam season.</li>
        <li>
          <span className="text-ink">Privacy:</span> this page only ever gets counts, never a name, email, address or upload. The raw visit log behind it (pages, actions and IP addresses) is deleted after 90 days, so visitor weeks reach back at most 12 weeks; accounts and payments stay while the account exists.
        </li>
      </ul>
    </section>
  );
}

function State({ d, onRetry }: { d: Exclude<RetentionReport, { state: "ok" }>; onRetry: () => void }) {
  return (
    <section className="rounded-[20px] border border-butter/60 bg-surface p-4 sm:p-5" role="status" data-testid={`retention-${d.state}`}>
      {d.state === "not_applied" ? (
        <>
          <h2 className="text-[17px] font-semibold text-ink">Not switched on yet</h2>
          <p className="mt-1 text-[13px] leading-snug text-muted">
            The retention numbers come from a database update that hasn&apos;t been applied: <span className="break-all font-mono text-[12px] text-ink">{d.migration}</span>. Apply it in Supabase (SQL editor, or <span className="font-mono text-[12px]">supabase db push</span>) and this page fills in on the next load. It adds read-only functions and three indexes; nothing changes for visitors.
          </p>
        </>
      ) : d.state === "not_configured" ? (
        <>
          <h2 className="text-[17px] font-semibold text-ink">No database here</h2>
          <p className="mt-1 text-[13px] text-muted">This copy of the site has no Supabase settings, so there is nothing to count.</p>
        </>
      ) : (
        <>
          <h2 className="text-[17px] font-semibold text-ink">The database didn&apos;t answer</h2>
          <p className="mt-1 text-[13px] text-muted">Couldn&apos;t read the retention numbers ({d.error}).</p>
          <button type="button" onClick={onRetry} className="btn-secondary mt-3 px-4 py-2 text-[14px]">
            Try again
          </button>
        </>
      )}
    </section>
  );
}

/** `view`: the toggles to open on (who, what counts as back, which source). */
export function RetentionDashboard({ initial, now: fixedNow, view }: { initial?: RetentionReport; now?: string; view?: { group?: Group; measure?: Measure; source?: string } }) {
  const [weeks, setWeeks] = useState<number>(initial?.weeks ?? 8);
  const { d, err, load } = useRetention(weeks, initial);
  const [group, setGroup] = useState<Group>(view?.group ?? "visitors");
  const [measure, setMeasure] = useState<Measure>(view?.measure ?? "watched");
  const [source, setSource] = useState(view?.source ?? "all");
  const ok = d?.state === "ok" ? d : null;
  const now = useMemo(() => new Date(fixedNow ?? d?.at ?? 0), [fixedNow, d?.at]);
  const weekKeys = useMemo(() => weekList(now, d?.weeks ?? weeks), [now, d?.weeks, weeks]);
  const srcs = useMemo(() => (ok ? sources(group === "accounts" ? ok.accounts : ok.visitors) : []), [ok, group]);
  const src = srcs.some(([s]) => s === source) ? source : "all";
  const lines = useMemo(() => (!ok ? [] : group === "accounts" ? accountLines(ok.accounts, weekKeys, measure, src) : visitorLines(ok.visitors, weekKeys, group, measure, src)), [ok, group, measure, src, weekKeys]);
  const revenue = useMemo(() => (ok ? revenueCohorts(ok.revenue, now, 8) : []), [ok, now]);
  const signups = ok ? signupShare(ok.visitors, src) : null;

  return (
    <div className="space-y-5" data-testid="retention-dashboard">
      {err && (
        <p role="alert" className="text-[13px] text-coral">
          {err}
        </p>
      )}
      {!d && !err && <p className="text-[13px] text-muted">Loading retention…</p>}
      {d && d.state !== "ok" && <State d={d} onRetry={() => void load()} />}

      {ok && (
        <>
          <section className={card} data-testid="retention-cohorts">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold text-ink">Who comes back</h2>
                <p className="mt-0.5 text-[12px] leading-snug text-muted">
                  {group === "visitors" ? "Every first-time visitor, by the week of their first visit." : group === "activated" ? "First-timers who watched a reel to its end and answered a quiz on day 0 (cohort B), by first-visit week. Measured by watching a reel." : "New accounts, by the week they signed up."}
                </p>
              </div>
              <Tabs label="Weeks" value={weeks} options={WEEK_CHOICES.map((w) => [w, `${w} weeks`] as const)} onChange={setWeeks} disabled={Boolean(initial)} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Tabs label="Who" value={group} options={GROUPS} onChange={setGroup} />
              <Tabs label="Counts as back" value={group === "activated" ? "watched" : measure} options={MEASURES} onChange={setMeasure} disabled={group === "activated"} />
              <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
                <span className="sr-only">Source</span>
                <select value={src} onChange={(e) => setSource(e.target.value)} className="rounded-full border border-line bg-paper px-3 py-1 text-ink">
                  <option value="all">All sources</option>
                  {srcs.map(([s, n]) => (
                    <option key={s} value={s}>
                      {sourceName(s)} ({n})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Heatmap lines={lines} group={group} />
          </section>

          <BenchmarkLines lines={lines} group={group} />

          <section className={card}>
            <h2 className="text-[17px] font-semibold text-ink">{group === "accounts" ? "New accounts: day 0" : "Activation: the first 24 hours"}</h2>
            <p className="mt-0.5 text-[12px] leading-snug text-muted">
              {group === "accounts" ? "Each step counts accounts of these weeks (and this source) that did it within 24 hours of signing up." : "First-time visitors of these weeks (and this source), and how far each got within 24 hours. Activated people are cohort B in the heatmap."}
            </p>
            <Funnel
              steps={group === "accounts" ? accountFunnel(ok.accounts, src) : visitorFunnel(ok.visitors, src)}
              extra={group !== "accounts" && signups ? `Made an account on day 0: ${signups.n} (${pct(rate(signups.n, signups.of))} of first-time visitors).` : undefined}
            />
          </section>

          <Revenue cohorts={revenue} />
        </>
      )}

      {d && <Notes />}
      {d && (
        <p className="text-[11.5px] text-muted">
          Read {new Date(d.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Weeks start on Monday (UTC).
        </p>
      )}
    </div>
  );
}
