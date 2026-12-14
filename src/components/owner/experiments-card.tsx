"use client";

import { MIN_EXPOSED_UI, MIN_TRIALS_UI } from "./experiments-limits";
import type { ArmStats } from "@/lib/experiment-results";
import { money, rate, useExperimentResults } from "./experiments-data";

const card = "rounded-[20px] border border-line bg-surface p-5";

const ROWS: [string, (a: ArmStats) => string][] = [
  ["Exposed (people)", (a) => String(a.exposed)],
  ["Paywall seen", (a) => `${a.paywallSeen} · ${rate(a.paywallSeen, a.exposed)}`],
  ["Tapped trial", (a) => `${a.tappedTrial} · ${rate(a.tappedTrial, a.exposed)}`],
  ["Checkout started", (a) => `${a.checkoutStarted} · ${rate(a.checkoutStarted, a.exposed)}`],
  ["Trial started", (a) => `${a.trialStarted} · ${rate(a.trialStarted, a.exposed)}`],
  ["Card declined", (a) => String(a.cardDeclined)],
  ["Trial cancelled", (a) => `${a.trialCancelled} · ${rate(a.trialCancelled, a.trialStarted)} of trials`],
  ["Converted to paid", (a) => `${a.paid} · ${rate(a.paid, a.exposed)}`],
  ["Revenue", (a) => money(a.revenueCents)],
  ["Revenue per exposed", (a) => money(a.revenuePerExposedCents)],
];

/**
 * The A/B tests (lib/experiments-shared.ts): each arm's funnel from exposure to paid, revenue per exposed person (what
 * decides the price test), whether it's too early to call, and the switches: on/off, force a winner, preview an arm.
 * The owner and owner test accounts are never counted.
 */
export function ExperimentsCard() {
  const { d, err, load, change } = useExperimentResults();
  return (
    <section className={card} data-testid="experiments-card">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="label">Experiments (A/B tests, 50/50)</div>
        <button type="button" onClick={() => void load()} className="text-[12.5px] text-muted underline underline-offset-4 hover:text-ink">
          Refresh
        </button>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">
        Counted per person from their first exposure; you and owner-test accounts are left out. A call needs about {MIN_EXPOSED_UI} people and {MIN_TRIALS_UI}+ trials in each arm.
      </p>
      {err && <p className="mt-3 text-[13px] text-coral">{err}</p>}
      {!d && !err && <p className="mt-3 text-[13px] text-muted">Loading…</p>}
      {d?.prices && (
        <p className="mt-3 text-[12.5px]" data-testid="experiments-stripe">
          Stripe Plus weekly prices:{" "}
          {d.prices.map((p) => (
            <span key={p.variant} className={p.ok ? "text-sage" : "text-coral"}>
              {p.variant} {p.unitAmount !== null ? money(p.unitAmount) : "missing"}
              {p.ok ? " ✓" : ` (expected ${money(p.expected)})`}{" "}
            </span>
          ))}
        </p>
      )}
      <div className="mt-4 space-y-5">
        {d?.results.map((r) => (
          <div key={r.key} className="rounded-[14px] border border-line p-3.5" data-testid={`experiment-${r.key}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[15px] font-semibold text-ink">{r.name}</div>
                <div className="font-mono text-[11.5px] text-muted">
                  {r.key} · {r.enabled ? (r.forced ? `forced: ${r.forced}` : "running") : "off"}
                  {r.startedAt ? ` · since ${new Date(r.startedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""} · decides on {r.decides}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[12px]">
                <button type="button" onClick={() => void change({ key: r.key, enabled: !r.enabled })} className="rounded-full border border-line px-2.5 py-1 hover:border-thread">
                  {r.enabled ? "Turn off" : "Turn on"}
                </button>
                {(["control", "test"] as const).map((v) => (
                  <button key={v} type="button" onClick={() => void change({ key: r.key, forced: r.forced === v ? null : v })} className={`rounded-full border px-2.5 py-1 ${r.forced === v ? "border-thread bg-thread text-paper" : "border-line hover:border-thread"}`}>
                    {r.forced === v ? `Unforce ${v}` : `Force ${v}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[360px] text-[12.5px]">
                <thead>
                  <tr className="text-left text-muted">
                    <th className="py-1 pr-2 font-normal" />
                    {r.arms.map((a) => (
                      <th key={a.variant} className="py-1 pr-2 font-semibold text-ink">
                        {a.variant}
                        <div className="font-normal text-muted">{a.label}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(([label, f]) => (
                    <tr key={label} className={`border-t border-line ${label === "Revenue per exposed" ? "font-semibold text-thread" : ""}`}>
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
            <p className={`mt-2 text-[12.5px] ${r.call.ready ? "text-ink" : "text-muted"}`} data-testid={`experiment-call-${r.key}`}>
              {r.call.note}
            </p>
            <p className="mt-1 text-[11.5px] text-muted">
              {r.significance.map((s) => `${s.metric}: ${(s.control * 100).toFixed(1)}% vs ${(s.test * 100).toFixed(1)}%, p ${s.p === null ? "–" : s.p.toFixed(3)}`).join(" · ")}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
              <span className="text-muted">Preview as:</span>
              {(["control", "test"] as const).map((v) => (
                <button key={v} type="button" onClick={() => void change({ key: r.key, preview: d.preview[r.key] === v ? null : v })} className={`rounded-full border px-2.5 py-1 ${d.preview[r.key] === v ? "border-sage bg-sage text-paper" : "border-line hover:border-sage"}`}>
                  {v}
                </button>
              ))}
              <span className="text-muted">{d.preview[r.key] ? "(this browser only; you're never counted)" : ""}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
