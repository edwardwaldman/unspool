"use client";

import type { ExperimentResult, ForcedCompare } from "@/lib/experiment-results";
import { vsLine, type Progress } from "@/lib/experiment-power";
import { money } from "./experiments-data";

// /owner/experiments, per test: when it can be called (each arm's bars toward the thresholds, the pace of the last 7
// days, the dates), how sure to be (the chance test wins next to each p-value, the guardrails, the multiple-comparisons
// note, the people a realistic lift needs) and, for a forced test, its forced stretch vs the same time before it.
// Counts only, never people. The numbers come from lib/experiment-results.ts; the maths is lib/experiment-power.ts.

/** "Dec 24", with the year once it isn't this year's ("Jan 16, 2027"). Eastern time, like the verdicts. */
const day = (iso: string | null) => {
  if (!iso) return "";
  const year = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric" });
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", ...(year(d) === year(new Date()) ? {} : { year: "numeric" }) });
};
/** A date at this pace, or "over a year away" when it's that far off. */
const by = (iso: string | null) => (!iso ? "" : Date.parse(iso) - Date.now() > 365 * 864e5 ? "over a year away at this pace" : `around ${day(iso)} at this pace`);
const pct = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.1 ? 1 : 0)}%`;
const pval = (p: number | null) => (p === null ? "–" : p < 0.001 ? "< 0.001" : p.toFixed(3));
const chance = (x: number | null) => (x === null ? "–" : x > 0.995 ? "> 99%" : x < 0.005 ? "< 1%" : `${Math.round(x * 100)}%`);
/** A p-value bar, cut (never rounded up) to 4 decimals: 0.05 ÷ 4 reads 0.0125, not 0.013. */
const pBar = (x: number) => String(Math.floor(x * 1e4 + 1e-9) / 1e4);
const perDay = (x: number | null) => (x === null ? "none in the window" : `${x < 9.95 ? x.toFixed(1) : Math.round(x)}/day`);
const count = (n: number) => n.toLocaleString("en-US");

function Bar({ b, variant, running }: { b: Progress & { what: string }; variant: string; running: boolean }) {
  const right = b.done ? "reached" : !running ? "" : `${perDay(b.perDay)} · ${b.eta ? `→ ${day(b.eta)}` : "no date"}`;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[12px] leading-tight">
        <span className="tabular-nums text-ink">
          {count(b.have)}/{count(b.need)} {b.what}
        </span>
        <span className={`tabular-nums ${b.done ? "text-sage" : "text-muted"}`}>{right}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={b.need} aria-valuenow={Math.min(b.have, b.need)} aria-label={`${variant}: ${b.have} of ${b.need} ${b.what}`}>
        <div className={`h-full rounded-full ${b.done ? "bg-sage" : variant === "test" ? "bg-thread" : "bg-muted/60"}`} style={{ width: `${Math.max(2, b.share * 100)}%` }} />
      </div>
    </div>
  );
}

const HEAD: Record<ExperimentResult["pace"]["state"], string> = {
  running: "",
  forced: "Forced: nobody is split now, so neither arm grows",
  paused: "Paused: nobody new joins either arm, so no date",
  ended: "Ended: nobody new joins either arm",
};

/** Each arm's progress toward the call (since the start), its 7-day pace and the date it gets there; then how sure. */
export function CallProgress({ r }: { r: ExperimentResult }) {
  const p = r.pace;
  const running = p.state === "running";
  const head = !running ? HEAD[p.state] : p.callable.done ? "Enough data to call it now" : p.callable.eta ? `Callable ${by(p.callable.eta)}` : "No date yet: an arm had nothing in the window";
  const w = p.power;
  return (
    <div className="mt-3 rounded-[14px] border border-line bg-paper px-3.5 py-3" data-testid={`call-progress-${r.key}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <div className="text-[14px] font-semibold text-ink">{head}</div>
        <div className="text-[11.5px] text-muted">since the start · pace of the last {p.days >= 6.95 ? "7" : p.days.toFixed(1)} days</div>
      </div>
      <div className="mt-2.5 space-y-2.5">
        {p.arms.map((a) => (
          <div key={a.variant} className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-2">
            <div className="text-[12.5px] font-semibold leading-tight text-ink">
              {a.variant}
              {running && !a.ready.done && a.ready.eta && <div className="mt-0.5 text-[11px] font-normal text-muted">{day(a.ready.eta)}</div>}
            </div>
            <div className="space-y-1.5">
              {a.bars.map((b) => (
                <Bar key={b.what} b={b} variant={a.variant} running={running} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[12px] leading-snug text-muted" data-testid={`power-${r.key}`}>
        {w ? (
          <>
            <span className="text-ink">How sure a call can be:</span> {w.breakEven ? "catching a drop to break-even" : "a realistic lift"} on {w.metric} ({pct(w.base)} → {pct(w.target)}) needs about{" "}
            <span className="font-semibold text-ink">{count(w.needPerArm)} per arm</span> (80% power, p &lt; 0.05){w.eta ? `, ${by(w.eta)}` : ""}.
            {w.detectableAtCall !== null && ` At ${w.callN} per arm, only a jump to about ${pct(w.detectableAtCall)} would reliably show.`}
          </>
        ) : (
          <>
            <span className="text-ink">How sure a call can be:</span> needs some conversions on the deciding number first.
          </>
        )}
      </p>
    </div>
  );
}

/** Every comparison with its p-value and the chance test wins; then the guardrails, flagged at p < 0.05. */
export function Confidence({ r }: { r: ExperimentResult }) {
  const guardrails = r.guardrails ?? []; // a response from before these fields existed still renders
  const c = r.comparisons ?? { count: r.significance.length, familywise: 0, bonferroni: 0.05 };
  return (
    <div className="mt-3" data-testid={`confidence-${r.key}`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] text-[12px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-2 font-normal">Compared</th>
              <th className="py-1 pr-2 font-normal">control</th>
              <th className="py-1 pr-2 font-normal">test</th>
              <th className="py-1 pr-2 font-normal">p</th>
              <th className="py-1 font-normal">chance test wins</th>
            </tr>
          </thead>
          <tbody>
            {r.significance.map((s) => (
              <tr key={s.metric} className="border-t border-line">
                <td className="py-1 pr-2 text-muted">{s.metric}</td>
                <td className="py-1 pr-2 tabular-nums">{pct(s.control)}</td>
                <td className="py-1 pr-2 tabular-nums">{pct(s.test)}</td>
                <td className={`py-1 pr-2 tabular-nums ${s.p !== null && s.p < 0.05 ? "font-semibold text-ink" : ""}`}>{pval(s.p)}</td>
                <td className="py-1 tabular-nums">{chance(s.chance ?? null)}</td>
              </tr>
            ))}
            {guardrails.length > 0 && (
              <tr className="border-t border-line">
                <td colSpan={5} className="pb-0.5 pt-2 text-[11px] uppercase tracking-[0.08em] text-muted">
                  Guardrails: shouldn&apos;t get worse
                </td>
              </tr>
            )}
            {guardrails.map((g) => (
              <tr key={g.metric} className="border-t border-line" data-testid={`guardrail-${r.key}`}>
                <td className="py-1 pr-2 text-muted">
                  {g.metric} <span className="text-[11px]">({g.better} is better)</span>
                  {g.flag && <span className={`ml-1 inline-block rounded-full px-1.5 text-[11px] font-semibold ${g.flag === "worse" ? "bg-coral/15 text-coral" : "bg-sage/15 text-sage"}`}>{g.flag} in test</span>}
                </td>
                <td className="py-1 pr-2 tabular-nums">{g.controlN ? pct(g.control) : "–"}</td>
                <td className="py-1 pr-2 tabular-nums">{g.testN ? pct(g.test) : "–"}</td>
                <td className={`py-1 pr-2 tabular-nums ${g.flag ? "font-semibold text-ink" : ""}`}>{pval(g.p)}</td>
                <td className="py-1 tabular-nums">{chance(g.chance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[11.5px] leading-snug text-muted">
        Chance test wins: how likely test&apos;s true rate is the better one (higher, or lower for cancellations; flat prior); 50% means the data can&apos;t tell, and – means an arm has no data yet. It isn&apos;t 1 − p. This card makes {c.count} comparisons: even if nothing differs, one
        of them comes out under p &lt; 0.05 about {Math.round(c.familywise * 100)}% of the time, so read a lone flag as a hint to recheck, not a result. Clear only below p &lt; {pBar(c.bonferroni)} (0.05 ÷ {c.count},
        Bonferroni).
      </p>
    </div>
  );
}

const SIDE_ROWS: [string, (s: ForcedCompare["before"]) => number][] = [
  ["Tapped the trial", (s) => s.tapped],
  ["Started a trial", (s) => s.trials],
  ["Paid", (s) => s.paid],
];

/** A forced test: its forced stretch vs the same length of time before it, on paywall visitors. Not randomized. */
export function ForcedPanel({ f }: { f: ForcedCompare }) {
  const range = (s: ForcedCompare["before"]) => `${day(s.from)} – ${day(s.to)}`;
  const pr = f.price;
  // Above, below or on the line by the same comparison as earnsMore, so a line of 0% (nothing converted before) still
  // reads right. With no forced paywall visitors yet there is no forced rate (the 0% in f.rates is a stand-in): say so.
  const line = (what: string, l: NonNullable<ForcedCompare["price"]>["trials"], after: number) =>
    l.line === null
      ? `${what}: nothing before to draw the line from yet.`
      : !f.after.paywall
        ? `${what}: the line is ${pct(l.line)}; no forced paywall visitors yet.`
        : `${what}: the line is ${pct(l.line)}; forced is at ${pct(after)}, ${["below it", "on it", "above it"][vsLine(after, l.line) + 1]}${l.kept !== null ? ` (${Math.round(l.kept * 100)}% of before)` : ""}. Chance ${money(pr!.newCents)} earns more per visitor: ${chance(l.chance)}.`;
  return (
    <div className="mt-3 rounded-[14px] border border-line bg-paper px-3.5 py-3" data-testid="forced-compare">
      <div className="text-[14px] font-semibold text-ink">
        {f.ended ? "The forced stretch" : "Forced so far"} vs the same time before it
      </div>
      <div className="mt-1 inline-block rounded-full bg-coral/15 px-2 py-0.5 text-[11.5px] font-semibold text-coral">Not randomized: days, traffic and fixes differ</div>
      <div className="mt-1.5 text-[12px] leading-snug text-muted">
        Everyone has seen {f.label} since {day(f.since)} (the latest of the switch&apos;s last change, its start and the last split exposure){f.until ? `, ${f.ended ? "until" : "ending"} ${day(f.until)}` : ""}. Each side: {f.days.toFixed(1)} days, every signed-in free account shown the free-reel paywall (the one with the
        trial and the price) then but not in the {f.days.toFixed(1)} days before (you, your test accounts and bots left out), and only what they
        did before their side ended. The signed-out sign-up sheet and paid plans&apos; upgrade sheet aren&apos;t counted: neither offers the trial or Plus.
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[300px] text-[12px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-2 font-normal" />
              <th className="py-1 pr-2 align-top font-semibold text-ink">
                Before
                <div className="font-normal text-muted">{range(f.before)}</div>
              </th>
              <th className="py-1 align-top font-semibold text-ink">
                Forced
                <div className="font-normal text-muted">{range(f.after)}</div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-line">
              <td className="py-1 pr-2 text-muted">Paywall visitors</td>
              <td className="py-1 pr-2 tabular-nums">{count(f.before.paywall)}</td>
              <td className="py-1 tabular-nums">{count(f.after.paywall)}</td>
            </tr>
            {SIDE_ROWS.map(([label, x]) => (
              <tr key={label} className="border-t border-line">
                <td className="py-1 pr-2 text-muted">{label}</td>
                {[f.before, f.after].map((s, i) => (
                  <td key={i} className="py-1 pr-2 tabular-nums">
                    {count(x(s))}
                    {s.paywall ? ` · ${pct(x(s) / s.paywall)}` : ""}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-line">
              <td className="py-1 pr-2 text-muted">Revenue (subscription payments)</td>
              <td className="py-1 pr-2 tabular-nums">{money(f.before.revenueCents)}</td>
              <td className="py-1 tabular-nums">{money(f.after.revenueCents)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[300px] text-[12px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-2 font-normal">Per paywall visitor</th>
              <th className="py-1 pr-2 font-normal">p</th>
              <th className="py-1 font-normal">chance forced is higher</th>
            </tr>
          </thead>
          <tbody>
            {f.rates.map((x) => (
              <tr key={x.metric} className="border-t border-line">
                <td className="py-1 pr-2 text-muted">
                  {x.metric.replace(" / paywall seen", "")}: {pct(x.before)} → {pct(x.after)}
                </td>
                <td className="py-1 pr-2 tabular-nums">{pval(x.p)}</td>
                <td className="py-1 tabular-nums">{chance(x.chance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pr && (
        <div className="mt-2.5 rounded-[12px] border border-thread/50 bg-thread/10 px-3 py-2 text-[12px] leading-snug text-ink" data-testid="break-even">
          <div className="font-semibold">
            Break-even: {money(pr.newCents)} earns more per visitor only if its conversion stays above {money(pr.oldCents).slice(1)}/{money(pr.newCents).slice(1)} = {(pr.share * 100).toFixed(1)}% of before&apos;s.
          </div>
          <div className="mt-1 text-muted">{line("Trials per paywall visitor", pr.trials, f.rates[1].after)}</div>
          <div className="mt-0.5 text-muted">{line("Paid per paywall visitor", pr.paid, f.rates[2].after)} Payments lag a trial by its day, so the last day&apos;s trials can&apos;t have paid yet.</div>
          <div className="mt-1 text-muted">
            Both chances assume each payer pays one week at their side&apos;s price, and (for trials) that trials turn into payments equally often at both prices.
            {pr.splitNeeds !== null && ` Telling a drop to break-even from no change takes about ${count(pr.splitNeeds)} paywall visitors per side, in a randomized split.`}
          </div>
        </div>
      )}
    </div>
  );
}

/** The terminal view's lines for the same numbers. */
export function TerminalConfidence({ r }: { r: ExperimentResult }) {
  const p = r.pace;
  if (!p) return null;
  const arms = p.arms.map((a) => `${a.variant} ${a.bars.map((b) => `${b.have}/${b.need}`).join(" ")}${p.state === "running" && !a.ready.done ? ` → ${a.ready.eta ? day(a.ready.eta) : "no date"}` : ""}`).join(" | ");
  const flags = (r.guardrails ?? []).filter((g) => g.flag);
  return (
    <>
      <div className="mt-1 whitespace-normal text-[#9effb0]">
        call: {p.state === "running" ? (p.callable.done ? "enough data now" : p.callable.eta ? `~${day(p.callable.eta)}` : "no date yet") : p.state} · {arms}
      </div>
      <div className="whitespace-normal text-[#3d8a52]">
        {r.significance.map((s) => `${s.metric}: p ${pval(s.p)}, test wins ${chance(s.chance)}`).join(" · ")}
        {p.power && ` · sure answer: ~${count(p.power.needPerArm)}/arm`}
      </div>
      {flags.length > 0 && <div className="whitespace-normal text-[#ff7a6a]">guardrail: {flags.map((g) => `${g.metric} ${g.flag} in test (p ${pval(g.p)})`).join(" · ")} · {r.comparisons.count} comparisons, clear below p {pBar(r.comparisons.bonferroni)}</div>}
      {r.forcedCompare && (
        <div className="whitespace-normal text-[#e9ff70]">
          forced vs before (not randomized): paywall {r.forcedCompare.before.paywall} → {r.forcedCompare.after.paywall} · trials {pct(r.forcedCompare.rates[1].before)} → {pct(r.forcedCompare.rates[1].after)}
          {r.forcedCompare.price && r.forcedCompare.price.trials.line !== null && ` · break-even ${pct(r.forcedCompare.price.trials.line)} (${(r.forcedCompare.price.share * 100).toFixed(1)}% of before)`}
        </div>
      )}
    </>
  );
}
