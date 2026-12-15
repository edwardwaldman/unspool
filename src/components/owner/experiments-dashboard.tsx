"use client";

import Link from "next/link";
import { useState } from "react";
import type { ArmStats, DayPoint, ExperimentResult, ResultRange } from "@/lib/experiment-results";
import { NEXT_EXPERIMENTS } from "@/lib/experiments-shared";
import { MIN_EXPOSED_UI, MIN_TRIALS_UI } from "./experiments-limits";
import { money, rate, summary, useExperimentResults, type Experiments } from "./experiments-data";

// /owner/experiments: every A/B test on its own section (status, start, split, the funnel per arm, a daily chart, the
// significance note), the owner's switches (each asks first), and the queue of next tests. Two looks: the panel's
// cards, and ?view=terminal in the terminal view's green-on-black. The owner panel and the terminal only link here.

const RANGES: [ResultRange, string][] = [
  ["1d", "1D"],
  ["7d", "7D"],
  ["30d", "30D"],
  ["start", "Since start"],
];

const PAYWALL_ROWS: [string, (a: ArmStats) => string, boolean?][] = [
  ["Exposed (people)", (a) => String(a.exposed)],
  ["Paywall seen", (a) => `${a.paywallSeen} · ${rate(a.paywallSeen, a.exposed)}`],
  ["Tapped trial", (a) => `${a.tappedTrial} · ${rate(a.tappedTrial, a.exposed)}`],
  ["Checkout started", (a) => `${a.checkoutStarted} · ${rate(a.checkoutStarted, a.exposed)}`],
  ["Trial started", (a) => `${a.trialStarted} · ${rate(a.trialStarted, a.exposed)}`],
  ["Card declined", (a) => String(a.cardDeclined)],
  ["Trial cancelled", (a) => `${a.trialCancelled} · ${rate(a.trialCancelled, a.trialStarted)} of trials`],
  ["Converted to paid", (a) => `${a.paid} · ${rate(a.paid, a.exposed)}`],
  ["Revenue", (a) => money(a.revenueCents)],
  ["Revenue per exposed", (a) => money(a.revenuePerExposedCents), true],
];
const LOADING_ROWS: [string, (a: ArmStats) => string, boolean?][] = [
  ["Exposed (people)", (a) => String(a.exposed)],
  ["Loading screen seen", (a) => String(a.loadingSeen)],
  ["Watched a reel after it", (a) => `${a.reelAfterLoading} · ${rate(a.reelAfterLoading, a.loadingSeen)}`, true],
  ["Left with no reel", (a) => `${a.leftNoReel} · ${rate(a.leftNoReel, a.loadingSeen)}`],
  ["Paywall seen", (a) => `${a.paywallSeen} · ${rate(a.paywallSeen, a.exposed)}`],
  ["Trial started", (a) => `${a.trialStarted} · ${rate(a.trialStarted, a.exposed)}`],
  ["Converted to paid", (a) => `${a.paid} · ${rate(a.paid, a.exposed)}`],
  ["Revenue per exposed", (a) => money(a.revenuePerExposedCents)],
];
const rowsFor = (r: ExperimentResult) => (r.kind === "loading" ? LOADING_ROWS : PAYWALL_ROWS);
const status = (r: ExperimentResult) => (r.forced ? `winner forced: ${r.forced}` : r.enabled ? "running" : "paused");
const since = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "not started");

/** Every switch asks first: they change the live site for everyone. */
function useSwitches(change: (body: Record<string, unknown>) => Promise<void>) {
  return {
    toggle: (r: ExperimentResult) => window.confirm(r.enabled ? `Pause "${r.name}"? Everyone sees the control (the site as before) until you resume it.` : `Resume "${r.name}"? Visitors are split 50/50 again.`) && void change({ key: r.key, enabled: !r.enabled }),
    force: (r: ExperimentResult, v: "control" | "test" | null) =>
      window.confirm(v ? `Force "${v}" for everyone in "${r.name}"? (${r.arms.find((a) => a.variant === v)?.label})` : `Stop forcing a winner in "${r.name}"? Visitors are split 50/50 again.`) && void change({ key: r.key, forced: v }),
    preview: (r: ExperimentResult, v: "control" | "test" | null) => void change({ key: r.key, preview: v }),
  };
}

/** Each day's share reaching the deciding step, control and test side by side. */
function DailyChart({ daily, kind }: { daily: DayPoint[]; kind: "paywall" | "loading" }) {
  if (!daily.length) return <p className="mt-3 text-[12.5px] text-muted">No exposures in this range yet.</p>;
  const pts = daily.slice(-30);
  const max = Math.max(1, ...pts.flatMap((d) => [d.control.exposed, d.test.exposed]));
  const W = Math.max(280, pts.length * 26);
  const H = 90;
  return (
    <div className="mt-3">
      <div className="mb-1 flex items-center gap-3 text-[11.5px] text-muted">
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-sm bg-muted/60 align-middle" />
          control
        </span>
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-sm bg-thread align-middle" />
          test
        </span>
        <span>bar: people exposed · dark part: {kind === "loading" ? "watched a reel" : "started a trial"}</span>
      </div>
      <div className="overflow-x-auto">
        <svg width={W} height={H + 16} role="img" aria-label="Daily results by arm">
          {pts.map((d, i) => {
            const x = i * 26 + 2;
            const bar = (arm: "control" | "test", dx: number) => {
              const e = d[arm].exposed;
              const c = d[arm].converted;
              const h = (e / max) * H;
              const hc = (c / max) * H;
              return (
                <g key={arm}>
                  <rect x={x + dx} y={H - h} width={10} height={h} rx={2} className={arm === "test" ? "fill-thread/35" : "fill-muted/25"} />
                  <rect x={x + dx} y={H - hc} width={10} height={hc} rx={2} className={arm === "test" ? "fill-thread" : "fill-muted/70"} />
                  <title>{`${d.day} ${arm}: ${e} exposed, ${c} ${kind === "loading" ? "watched a reel" : "started a trial"}`}</title>
                </g>
              );
            };
            return (
              <g key={d.day}>
                {bar("control", 0)}
                {bar("test", 11)}
                {(i % Math.ceil(pts.length / 8) === 0 || i === pts.length - 1) && (
                  <text x={x} y={H + 12} className="fill-muted text-[9px]">
                    {d.day.slice(5)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

const VERDICT_TONE: Record<ExperimentResult["verdict"]["tone"], string> = {
  winner: "border-sage bg-sage/15 text-ink",
  leading: "border-thread/60 bg-thread/10 text-ink",
  even: "border-line bg-paper text-ink",
  early: "border-line bg-paper text-ink",
  paused: "border-line bg-paper text-muted",
};

/** The verdict in plain words, with its reason. */
function Verdict({ r }: { r: ExperimentResult }) {
  return (
    <div className={`mt-3 rounded-[14px] border px-3.5 py-2.5 ${VERDICT_TONE[r.verdict.tone]}`} data-testid={`verdict-${r.key}`}>
      <div className="text-[15px] font-semibold">{r.verdict.label}</div>
      <div className="mt-0.5 text-[12.5px] leading-snug text-muted">{r.verdict.reason}</div>
    </div>
  );
}

function Section({ r, d, change }: { r: ExperimentResult; d: Experiments; change: (body: Record<string, unknown>) => Promise<void> }) {
  const sw = useSwitches(change);
  const pv = d.preview[r.key];
  return (
    <section className="rounded-[20px] border border-line bg-surface p-4 sm:p-5" data-testid={`experiment-${r.key}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold text-ink">{r.name}</h2>
          <div className="mt-0.5 font-mono text-[11.5px] text-muted">
            {r.key} · <span className={r.forced ? "text-thread" : r.enabled ? "text-sage" : ""}>{status(r)}</span> · started {since(r.startedAt)} · split 50/50
          </div>
          <div className="mt-0.5 text-[12px] text-muted">Decides on {r.decides}.</div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[12.5px]">
          <button type="button" onClick={() => sw.toggle(r)} className="rounded-full border border-line px-3 py-1.5 hover:border-thread" data-testid={`toggle-${r.key}`}>
            {r.enabled ? "Pause" : "Resume"}
          </button>
          {(["control", "test"] as const).map((v) => (
            <button key={v} type="button" onClick={() => sw.force(r, r.forced === v ? null : v)} className={`rounded-full border px-3 py-1.5 ${r.forced === v ? "border-thread bg-thread text-paper" : "border-line hover:border-thread"}`}>
              {r.forced === v ? `Unforce ${v}` : `Winner: ${v}`}
            </button>
          ))}
        </div>
      </div>

      <Verdict r={r} />

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[320px] text-[12.5px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-2 font-normal" />
              {r.arms.map((a) => (
                <th key={a.variant} className="py-1 pr-2 align-top font-semibold text-ink">
                  {a.variant}
                  <div className="font-normal text-muted">{a.label}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsFor(r).map(([label, f, key]) => (
              <tr key={label} className={`border-t border-line ${key ? "font-semibold text-thread" : ""}`}>
                <td className="py-1 pr-2 text-muted">{label}</td>
                {r.arms.map((a) => (
                  <td key={a.variant} className="py-1 pr-2 tabular-nums">
                    {f(a)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DailyChart daily={r.daily} kind={r.kind} />

      <p className="mt-3 text-[11.5px] leading-snug text-muted">
        {r.significance.map((s) => `${s.metric}: ${(s.control * 100).toFixed(1)}% vs ${(s.test * 100).toFixed(1)}% (p ${s.p === null ? "–" : s.p.toFixed(3)})`).join(" · ")}
      </p>
      {r.key === "price_week" && d.prices && (
        <p className="mt-1 text-[12px]">
          Stripe:{" "}
          {d.prices.map((p) => (
            <span key={p.variant} className={p.ok ? "text-sage" : "text-coral"}>
              {p.variant} {p.unitAmount !== null ? money(p.unitAmount) : "missing"}
              {p.ok ? " ✓ " : " ✗ "}
            </span>
          ))}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px]">
        <span className="text-muted">Preview on this browser:</span>
        {(["control", "test"] as const).map((v) => (
          <button key={v} type="button" onClick={() => sw.preview(r, pv === v ? null : v)} className={`rounded-full border px-2.5 py-1 ${pv === v ? "border-sage bg-sage text-paper" : "border-line hover:border-sage"}`}>
            {v}
          </button>
        ))}
        {pv && <span className="text-muted">(you&apos;re never counted)</span>}
      </div>
    </section>
  );
}

function Queue() {
  return (
    <section className="rounded-[20px] border border-line bg-surface p-4 sm:p-5" data-testid="experiment-queue">
      <h2 className="text-[17px] font-semibold text-ink">Up next</h2>
      <p className="mt-0.5 text-[12px] text-muted">At most 3 tests at once, each on its own step. One starts when a running test is called.</p>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13.5px] text-ink">
        {NEXT_EXPERIMENTS.map((x) => (
          <li key={x.key}>
            {x.what} <span className="font-mono text-[11.5px] text-muted">({x.key})</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RangeTabs({ range, setRange, terminal = false }: { range: ResultRange; setRange: (r: ResultRange) => void; terminal?: boolean }) {
  return (
    <div className={`flex overflow-hidden rounded-full border text-[12.5px] ${terminal ? "border-[#1d3b25]" : "border-line"}`} role="tablist" aria-label="Range">
      {RANGES.map(([r, label]) => (
        <button
          key={r}
          type="button"
          role="tab"
          aria-selected={range === r}
          onClick={() => setRange(r)}
          className={`px-3 py-1 ${range === r ? (terminal ? "bg-[#5fd27a] font-semibold text-[#060b08]" : "bg-thread font-semibold text-paper") : terminal ? "text-[#6fae80]" : "text-muted hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The page body (panel look). */
export function ExperimentsDashboard() {
  const [range, setRange] = useState<ResultRange>("start");
  const { d, err, load, change } = useExperimentResults(0, range);
  const s = summary(d);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">
          {s.running} running · {s.called} with a result · counted per person from first exposure; you and owner-test accounts are left out. A call needs about {MIN_EXPOSED_UI} people and {MIN_TRIALS_UI}+ trials per arm (loading test: {MIN_EXPOSED_UI} loading screens).
        </p>
        <div className="flex items-center gap-2">
          <RangeTabs range={range} setRange={setRange} />
          <button type="button" onClick={() => void load()} className="text-[12.5px] text-muted underline underline-offset-4 hover:text-ink">
            Refresh
          </button>
        </div>
      </div>
      {err && <p className="text-[13px] text-coral">{err}</p>}
      {!d && !err && <p className="text-[13px] text-muted">Loading…</p>}
      {d && [...d.results].sort((a, b) => Number(b.enabled) - Number(a.enabled)).map((r) => <Section key={r.key} r={r} d={d} change={change} />)}
      <Queue />
    </div>
  );
}

/** The same page in the terminal view's look (?view=terminal). */
export function ExperimentsTerminal() {
  const [range, setRange] = useState<ResultRange>("start");
  const { d, err, change } = useExperimentResults(0, range);
  const s = summary(d);
  const sw = useSwitches(change);
  const g = "text-[#5fd27a]";
  return (
    <div className="min-h-dvh bg-[#030604] px-3 py-3 font-mono text-[12px] text-[#c8ffd4] sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d3b25] pb-2">
        <div>
          <a href="/owner" className="text-[#7ad7ff] hover:underline">
            ← owner
          </a>{" "}
          <span className={g}>[ experiments ]</span> <span className="text-[#6fae80]">{s.running} running · {s.called} called{s.winners.length ? ` · winner ${s.winners.join(", ")}` : ""}</span>
        </div>
        <div className="flex items-center gap-2">
          <RangeTabs range={range} setRange={setRange} terminal />
          <Link href="/owner/experiments" className="text-[#7ad7ff] hover:underline">
            panel view ↗
          </Link>
        </div>
      </div>
      {err && <div className="mt-2 text-[#ff7a6a]">{err}</div>}
      {!d && !err && <div className="mt-2 text-[#3d8a52]">loading</div>}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {d?.results.map((r) => (
          <section key={r.key} className="border border-[#1d3b25] bg-[#060b08]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d3b25] bg-[#0b1710] px-2 py-0.5 text-[10.5px] uppercase tracking-[0.12em] text-[#5fd27a]">
              <span>[ {r.key} ]</span>
              <span className={`normal-case tracking-normal ${r.forced ? "text-[#e9ff70]" : r.enabled ? "text-[#5fd27a]" : "text-[#3d8a52]"}`}>
                {status(r)} · since {since(r.startedAt)}
              </span>
            </div>
            <div className="px-2 py-1.5 leading-[1.5]">
              <div className="text-[#6fae80]">{r.name}</div>
              {rowsFor(r).map(([label, f, key]) => (
                <div key={label} className="flex gap-1 whitespace-nowrap">
                  <span className="w-[150px] shrink-0 truncate text-[#6fae80]">{label}</span>
                  {r.arms.map((a) => (
                    <span key={a.variant} className={`w-[120px] truncate ${key ? "text-[#e9ff70]" : ""}`}>
                      {f(a)}
                    </span>
                  ))}
                </div>
              ))}
              <div className="mt-1 text-[#3d8a52]">
                daily ({r.kind === "loading" ? "watched/exposed" : "trials/exposed"}):{" "}
                {r.daily.slice(-10).map((p) => `${p.day.slice(5)} ${p.control.converted}/${p.control.exposed}|${p.test.converted}/${p.test.exposed}`).join("  ") || "none yet"}
              </div>
              <div className={`mt-1 ${r.verdict.tone === "winner" ? "text-[#e9ff70]" : r.verdict.tone === "leading" ? "text-[#9effb0]" : "text-[#6fae80]"}`} data-testid={`verdict-${r.key}`}>
                ▶ {r.verdict.label}
              </div>
              <div className="whitespace-normal text-[#3d8a52]">{r.verdict.reason}</div>
              <div className="mt-1 flex flex-wrap gap-3 text-[#7ad7ff]">
                <button type="button" onClick={() => sw.toggle(r)} className="hover:underline">
                  [{r.enabled ? "pause" : "resume"}]
                </button>
                {(["control", "test"] as const).map((v) => (
                  <button key={v} type="button" onClick={() => sw.force(r, r.forced === v ? null : v)} className="hover:underline">
                    [{r.forced === v ? `unforce ${v}` : `winner ${v}`}]
                  </button>
                ))}
              </div>
            </div>
          </section>
        ))}
        <section className="border border-[#1d3b25] bg-[#060b08] px-2 py-1.5">
          <div className={g}>[ up next ]</div>
          {NEXT_EXPERIMENTS.map((x, i) => (
            <div key={x.key} className="text-[#9effb0]">
              {i + 1}. {x.what}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

/** The owner panel's compact tile. */
export function ExperimentsTile() {
  const { d } = useExperimentResults();
  const s = summary(d);
  return (
    <Link href="/owner/experiments" className="flex items-center justify-between gap-3 rounded-[20px] border border-line bg-surface px-5 py-4 hover:border-thread" data-testid="experiments-tile">
      <span className="text-[15px] font-semibold text-ink">A/B tests</span>
      <span className="text-[13.5px] text-muted">
        {d ? `${s.running} running · ${s.called} with a result${s.winners.length ? ` · ${s.winners.length} winner` : ""}` : "…"} <span className="text-thread">↗</span>
      </span>
    </Link>
  );
}

/** The terminal view's one line. */
export function ExperimentsLine() {
  const { d } = useExperimentResults();
  const s = summary(d);
  return (
    <div className="flex justify-between gap-2 whitespace-nowrap">
      <span className="text-[#6fae80]">
        {d ? `${s.running} running · ${s.called} called` : "loading"}
        {s.winners.length ? <span className="text-[#e9ff70]"> · winner {s.winners.join(", ")}</span> : null}
      </span>
      <a href="/owner/experiments?view=terminal" className="text-[#7ad7ff] hover:underline">
        experiments ↗
      </a>
    </div>
  );
}
