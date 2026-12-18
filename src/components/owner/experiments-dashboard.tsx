"use client";

import Link from "next/link";
import { useState } from "react";
import type { ArmStats, DayPoint, ExperimentResult, PriceSplit, ResultRange } from "@/lib/experiment-results";
import { NEXT_EXPERIMENTS, type ExperimentKind } from "@/lib/experiments-shared";
import { CallProgress, Confidence, ForcedPanel, TerminalConfidence } from "./experiment-confidence";
import { MIN_EXPOSED_UI, MIN_REFERRAL_UI, MIN_TRIALS_UI } from "./experiments-limits";
import { money, rate, summary, useExperimentResults, type Experiments } from "./experiments-data";
import type { PreviewCompare, PreviewSide } from "@/lib/preview-results";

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
const REFERRAL_ROWS: [string, (a: ArmStats) => string, boolean?][] = [
  ["Exposed (accounts)", (a) => String(a.exposed)],
  ["Brought a friend who signed up", (a) => `${a.broughtFriend} · ${rate(a.broughtFriend, a.exposed)}`, true],
  ["Friends signed up", (a) => String(a.friendsSignedUp)],
  ["A friend's reward paid", (a) => `${a.friendRewarded} · ${rate(a.friendRewarded, a.exposed)}`],
  ["Trial started", (a) => `${a.trialStarted} · ${rate(a.trialStarted, a.exposed)}`],
  ["Converted to paid", (a) => `${a.paid} · ${rate(a.paid, a.exposed)}`],
  ["Revenue per exposed", (a) => money(a.revenuePerExposedCents)],
];
const rowsFor = (r: ExperimentResult) => (r.kind === "loading" ? LOADING_ROWS : r.kind === "referral" ? REFERRAL_ROWS : PAYWALL_ROWS);
/** What the daily chart's dark part counts. */
const convertedLabel = (kind: ExperimentKind) => (kind === "loading" ? "watched a reel" : kind === "referral" ? "brought a friend" : "started a trial");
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
function DailyChart({ daily, kind }: { daily: DayPoint[]; kind: ExperimentKind }) {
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
        <span>bar: people exposed · dark part: {convertedLabel(kind)}</span>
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
                  <title>{`${d.day} ${arm}: ${e} exposed, ${c} ${convertedLabel(kind)}`}</title>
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

/** paywall_terms by price arm: a 2x2 ($3.99 / $5.99 x control / test), each cell with its own "too small" note. */
function PriceSplitTable({ split }: { split: PriceSplit }) {
  return (
    <div className="mt-3 rounded-[14px] border border-line bg-paper px-3 py-2.5" data-testid="price-split">
      <div className="text-[13px] font-semibold text-ink">By price after the trial (price_week arm)</div>
      <div className="mt-0.5 text-[12px] leading-snug text-muted">{split.note}</div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[320px] text-[12.5px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-2 font-normal">Price</th>
              <th className="py-1 pr-2 font-semibold text-ink">control</th>
              <th className="py-1 pr-2 font-semibold text-ink">test</th>
            </tr>
          </thead>
          <tbody>
            {split.cells.map((c) => (
              <tr key={c.price} className="border-t border-line align-top">
                <td className="py-1 pr-2 text-muted">{c.priceLabel}</td>
                {c.arms.map((a) => (
                  <td key={a.variant} className="py-1 pr-2 tabular-nums">
                    {a.trialStarted}/{a.paywallSeen} trials/paywall · {rate(a.trialStarted, a.paywallSeen)}
                    <div className="text-muted">
                      {a.exposed} people · {a.paid} paid · {money(a.revenuePerExposedCents)}/person
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {split.cells.map((c) => (
        <div key={c.price} className={`mt-1 text-[12px] ${c.ready ? "text-ink" : "text-muted"}`}>
          {c.priceLabel}: {c.note}
        </div>
      ))}
      {split.unknownPrice > 0 && <div className="mt-1 text-[11.5px] text-muted">{split.unknownPrice} exposed with no price arm on record (not in the table).</div>}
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
      {r.forcedCompare && <ForcedPanel f={r.forcedCompare} />}
      {r.pace && (r.pace.state === "running" || r.pace.arms.some((a) => a.bars[0].have > 0)) && <CallProgress r={r} />}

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

      <Confidence r={r} />
      {r.byPrice && <PriceSplitTable split={r.byPrice} />}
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

/** The signed-out preview's funnel, each step with its count and its share of the step before. */
const PREVIEW_STEPS: [string, (s: PreviewSide) => number, (s: PreviewSide) => number][] = [
  ["Uploaded (signed out)", (s) => s.uploaded, (s) => s.uploaded],
  ["Reached the play pill", (s) => s.reachedPill, (s) => s.uploaded],
  ["Tapped play", (s) => s.tappedPlay, (s) => s.reachedPill],
  ["Saw the sign-up sheet", (s) => s.sawSignup, (s) => s.tappedPlay],
  ["Signed up", (s) => s.signedUp, (s) => s.sawSignup],
  ["Watched reel 1", (s) => s.watchedReelOne, (s) => s.signedUp],
  ["Saw the paywall", (s) => s.sawPaywall, (s) => s.watchedReelOne],
  ["Started a trial", (s) => s.startedTrial, (s) => s.sawPaywall],
];
const day = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const secs = (n: number | null) => (n === null ? "–" : n < 90 ? `${Math.round(n)} s` : `${(n / 60).toFixed(1)} min`);
const previewExtras = (s: PreviewSide): [string, string][] => [
  ["Signed up / uploaded", rate(s.signedUp, s.uploaded)],
  ["Left at the sign-up sheet", `${s.leftAtSignup} · ${rate(s.leftAtSignup, s.sawSignup)}`],
  ["Median pill → sign-up", secs(s.medianSignupSec)],
];
/** One line for the tile and the terminal. */
export const previewLine = (p: PreviewCompare | null | undefined) =>
  !p ? "" : !p.launchedAt || !p.before || !p.after ? "signed-out preview: launch not recorded" : `signed-out preview: sign-ups ${rate(p.before.signedUp, p.before.uploaded)} → ${rate(p.after.signedUp, p.after.uploaded)}${p.tooEarly ? " (too early)" : ""}`;

/** The signed-out preview (shipped to everyone Dec 15 2026): the same length of time before and after its launch. */
function SignedOutPreview({ p }: { p: PreviewCompare | null }) {
  return (
    <section className="rounded-[20px] border border-line bg-surface p-4 sm:p-5" data-testid="signed-out-preview">
      <h2 className="text-[17px] font-semibold text-ink">Signed-out preview: before vs after</h2>
      <div className="mt-0.5 text-[12px] text-muted">
        The play pill now plays reel 1 for 5 seconds, then asks for a free account. Shipped to every signed-out visitor (no split), so this compares the same length of time on each side of the launch, up to 7 days. Signed-out uploaders only; you, your test accounts and bots are left out.
      </div>
      {!p ? (
        <p className="mt-3 text-[13px] text-muted">Couldn&apos;t read it.</p>
      ) : !p.before || !p.after ? (
        <p className="mt-3 text-[13px] text-muted">{p.note}</p>
      ) : (
        <>
          <div className={`mt-3 rounded-[14px] border px-3.5 py-2.5 ${p.tooEarly ? "border-line bg-paper" : "border-thread/60 bg-thread/10"} text-ink`} data-testid="preview-verdict">
            <div className="text-[15px] font-semibold">{p.tooEarly ? "Too early to call" : "Before vs after"}</div>
            <div className="mt-0.5 text-[12.5px] leading-snug text-muted">{p.note}</div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[320px] text-[12.5px]">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 pr-2 font-normal">Launched {day(p.launchedAt!)} · {p.days} days each side</th>
                  {([["Before", p.before], ["After", p.after]] as const).map(([label, s]) => (
                    <th key={label} className="py-1 pr-2 align-top font-semibold text-ink">
                      {label}
                      <div className="font-normal text-muted">
                        {day(s.from)} – {day(s.to)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PREVIEW_STEPS.map(([label, x, of], i) => (
                  <tr key={label} className={`border-t border-line ${label === "Signed up" ? "font-semibold text-thread" : ""}`}>
                    <td className="py-1 pr-2 text-muted">{label}</td>
                    {[p.before!, p.after!].map((s, j) => (
                      <td key={j} className="py-1 pr-2 tabular-nums">
                        {x(s)}
                        {i > 0 && ` · ${rate(x(s), of(s))}`}
                      </td>
                    ))}
                  </tr>
                ))}
                {previewExtras(p.before).map(([label, v], i) => (
                  <tr key={label} className="border-t border-line">
                    <td className="py-1 pr-2 text-muted">{label}</td>
                    <td className="py-1 pr-2 tabular-nums">{v}</td>
                    <td className="py-1 pr-2 tabular-nums">{previewExtras(p.after!)[i][1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11.5px] leading-snug text-muted">
            Each rate is of the step above. Before the launch, tapping the pill opened the sign-up sheet at once, so there the sheet stands for the tap. Watched reel 1: reel 1 on screen after the account existed.
          </p>
        </>
      )}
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
          {s.running} running · {s.called} with a result · counted per person from first exposure; you and owner-test accounts are left out. A call needs about {MIN_EXPOSED_UI} people and {MIN_TRIALS_UI}+ trials per arm (loading test: {MIN_EXPOSED_UI} loading screens; invite test: {MIN_REFERRAL_UI} accounts).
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
      {d && <SignedOutPreview p={d.signedOut} />}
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
        {d && <SignedOutTerminal p={d.signedOut} />}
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
                daily ({r.kind === "loading" ? "watched/exposed" : r.kind === "referral" ? "brought a friend/exposed" : "trials/exposed"}):{" "}
                {r.daily.slice(-10).map((p) => `${p.day.slice(5)} ${p.control.converted}/${p.control.exposed}|${p.test.converted}/${p.test.exposed}`).join("  ") || "none yet"}
              </div>
              <div className={`mt-1 ${r.verdict.tone === "winner" ? "text-[#e9ff70]" : r.verdict.tone === "leading" ? "text-[#9effb0]" : "text-[#6fae80]"}`} data-testid={`verdict-${r.key}`}>
                ▶ {r.verdict.label}
              </div>
              <div className="whitespace-normal text-[#3d8a52]">{r.verdict.reason}</div>
              <TerminalConfidence r={r} />
              {r.byPrice && (
                <div className="mt-1 whitespace-normal" data-testid="price-split">
                  <div className="text-[#6fae80]">by price (trials/paywall, control | test):</div>
                  {r.byPrice.cells.map((c) => (
                    <div key={c.price} className={c.ready ? "text-[#e9ff70]" : "text-[#3d8a52]"}>
                      {c.priceLabel}: {c.arms.map((a) => `${a.trialStarted}/${a.paywallSeen}`).join(" | ")} · {c.note}
                    </div>
                  ))}
                  <div className="text-[#3d8a52]">{r.byPrice.note}</div>
                </div>
              )}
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

/** The signed-out preview's before vs after, in the terminal look. */
function SignedOutTerminal({ p }: { p: PreviewCompare | null }) {
  const sides = p?.before && p.after ? [p.before, p.after] : null;
  return (
    <section className="border border-[#1d3b25] bg-[#060b08] lg:col-span-2" data-testid="signed-out-preview-terminal">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d3b25] bg-[#0b1710] px-2 py-0.5 text-[10.5px] uppercase tracking-[0.12em] text-[#5fd27a]">
        <span>[ signed-out preview · before vs after ]</span>
        <span className="normal-case tracking-normal text-[#3d8a52]">{p?.launchedAt ? `launched ${day(p.launchedAt)} · ${p.days}d each side` : "not launched"}</span>
      </div>
      <div className="overflow-x-auto px-2 py-1.5 leading-[1.5]">
        {!sides ? (
          <div className="text-[#6fae80]">{p?.note ?? "couldn't read it"}</div>
        ) : (
          <>
            <div className="flex gap-1 whitespace-nowrap text-[#3d8a52]">
              <span className="w-[170px] shrink-0" />
              <span className="w-[130px]">before</span>
              <span className="w-[130px]">after</span>
            </div>
            {PREVIEW_STEPS.map(([label, x, of], i) => (
              <div key={label} className="flex gap-1 whitespace-nowrap">
                <span className="w-[170px] shrink-0 truncate text-[#6fae80]">{label}</span>
                {sides.map((s, j) => (
                  <span key={j} className={`w-[130px] ${label === "Signed up" ? "text-[#e9ff70]" : ""}`}>
                    {x(s)}
                    {i > 0 && ` · ${rate(x(s), of(s))}`}
                  </span>
                ))}
              </div>
            ))}
            {previewExtras(sides[0]).map(([label, v], i) => (
              <div key={label} className="flex gap-1 whitespace-nowrap">
                <span className="w-[170px] shrink-0 truncate text-[#6fae80]">{label}</span>
                <span className="w-[130px]">{v}</span>
                <span className="w-[130px]">{previewExtras(sides[1])[i][1]}</span>
              </div>
            ))}
            <div className={`mt-1 whitespace-normal ${p!.tooEarly ? "text-[#6fae80]" : "text-[#e9ff70]"}`}>▶ {p!.note}</div>
          </>
        )}
      </div>
    </section>
  );
}

/** The owner panel's compact tile. */
export function ExperimentsTile() {
  const { d } = useExperimentResults();
  const s = summary(d);
  return (
    <Link href="/owner/experiments" className="flex items-center justify-between gap-3 rounded-[20px] border border-line bg-surface px-5 py-4 hover:border-thread" data-testid="experiments-tile">
      <span className="text-[15px] font-semibold text-ink">Tests &amp; experiments</span>
      <span className="truncate text-[13.5px] text-muted">
        {d ? `${s.running} running${d.signedOut?.launchedAt ? ` · ${previewLine(d.signedOut)}` : ""}` : "…"} <span className="text-thread">↗</span>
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
        {d ? `${s.running} running · ${s.called} called${d.signedOut?.launchedAt ? ` · ${previewLine(d.signedOut)}` : ""}` : "loading"}
        {s.winners.length ? <span className="text-[#e9ff70]"> · winner {s.winners.join(", ")}</span> : null}
      </span>
      <a href="/owner/experiments?view=terminal" className="text-[#7ad7ff] hover:underline">
        experiments ↗
      </a>
    </div>
  );
}
