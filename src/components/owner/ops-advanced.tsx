"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { OpsGuard } from "./ops-guard";
import {
  TOK_KINDS,
  ago,
  arr,
  dur,
  liveness,
  mb,
  num,
  own,
  readAdvanced,
  repoUrl,
  stamp,
  str,
  time,
  tokens,
  until,
  useNow,
  useOps,
  utc,
  windowProgress,
  workflowNames,
  type AdvAgent,
  type Advanced,
  type Pr,
  type Snapshot,
} from "./ops-data";

// /owner/ops?view=advanced: the technical side of the Agents board. Every agent with its model, tool use and token
// split, token charts, the usage windows, the agents' machine, every qa/* and social/* branch against production,
// each open pull request's checks, the collector's own health and the latest journal events. Same snapshot and the
// same 15 s refresh as the overview; each panel has its own error boundary. Charts are inline SVG, one flat colour.

const card = "min-w-0 rounded-[20px] border border-line bg-surface p-4";
const th = "whitespace-nowrap px-2 py-1.5 text-left font-normal text-muted";
const td = "whitespace-nowrap px-2 py-1.5 align-top";

function Title({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="mb-3">
      <h2 className="text-[16px] font-semibold text-ink">{children}</h2>
      {note && <p className="mt-0.5 text-[12px] leading-snug text-muted">{note}</p>}
    </div>
  );
}

/** A table that scrolls sideways inside its own box, never the page. */
function Scroll({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="-mx-1 overflow-x-auto overscroll-x-contain px-1" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}

function Stat({ value, label, note, tone }: { value: string; label: string; note?: string; tone?: "thread" | "coral" | "butter" }) {
  const color = tone === "thread" ? "text-thread" : tone === "coral" ? "text-coral" : tone === "butter" ? "text-butter" : "text-ink";
  return (
    <div className="min-w-0 rounded-[20px] border border-line bg-surface px-4 py-3.5">
      <div className={`font-display text-[26px] leading-none ${color}`}>{value}</div>
      <div className="mt-1.5 text-[13px] text-ink">{label}</div>
      {note && <div className="mt-0.5 text-[12px] leading-snug text-muted">{note}</div>}
    </div>
  );
}

/** A meter: the filled part carries the state (accent, then coral past the limit). */
function Meter({ value, max, warn, label }: { value: number; max: number; warn?: boolean; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)}>
      <div className={`h-full rounded-full ${warn ? "bg-coral" : "bg-thread"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

const STATUS: Record<string, { label: string; dot: string; text: string }> = {
  running: { label: "running", dot: "bg-thread", text: "text-thread" },
  waiting: { label: "waiting", dot: "bg-butter", text: "text-butter" },
  idle: { label: "idle", dot: "bg-muted", text: "text-muted" },
  done: { label: "done", dot: "bg-sage", text: "text-sage" },
  stopped: { label: "stopped", dot: "bg-butter", text: "text-butter" },
  superseded: { label: "replaced", dot: "bg-muted", text: "text-muted" },
  failed: { label: "failed", dot: "bg-coral", text: "text-coral" },
};
function StatusTag({ status }: { status: string }) {
  const s = own(STATUS, status) ?? { label: status || "unknown", dot: "bg-muted", text: "text-muted" };
  return (
    <span className={`inline-flex items-center gap-1.5 ${s.text}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </span>
  );
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setW(Math.round(entries[0]?.contentRect.width ?? 0)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
/** "Fri 18 Dec 15:00 UTC": the usage windows are scheduled in UTC. */
const utcDay = (iso: unknown) => {
  const t = time(iso);
  return Number.isFinite(t) ? `${new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })} ${utc(iso)} UTC` : "–";
};
/** 97%, 2%, 0.41%, or "<0.01%" rather than a misleading 0.00%. */
const share = (part: number, all: number) => {
  const p = all > 0 ? (part / all) * 100 : 0;
  return p === 0 ? "0%" : p < 0.01 ? "<0.01%" : p < 1 ? `${p.toFixed(2)}%` : `${Math.round(p)}%`;
};

/**
 * Columns over time, one series, one flat colour, drawn at the box's real pixel width. Thin columns are merged into
 * 2-, 3- or 5-minute buckets on a narrow screen. Hover or focus a column for its value; the axis names the peak.
 */
function TimeColumns({ values, from, stepSec, unit, format, height = 96, color = "var(--thread)", sum = true }: { values: number[]; from: number; stepSec: number; unit: string; format: (n: number) => string; height?: number; color?: string; sum?: boolean }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const raw = values.length;
  const per = w > 0 ? [1, 2, 3, 5, 10].find((k) => (w / Math.ceil(raw / k)) >= 3) ?? 10 : 1;
  const cols: { at: number; v: number }[] = [];
  for (let i = 0; i < raw; i += per) {
    const part = values.slice(i, i + per);
    cols.push({ at: from + i * stepSec * 1000, v: sum ? part.reduce((a, b) => a + b, 0) : Math.max(0, ...part) });
  }
  const n = cols.length;
  const max = Math.max(1, ...cols.map((c) => c.v));
  const pitch = n ? w / n : 0;
  const bw = Math.max(1, Math.min(24, pitch - (pitch >= 4 ? 2 : 1)));
  const h = height;
  const peak = cols.reduce((b, c, i) => (c.v > (cols[b]?.v ?? -1) ? i : b), 0);
  const shown = hover !== null ? cols[hover] : null;
  const stepLabel = per * (stepSec / 60) === 1 ? "minute" : `${per * (stepSec / 60)} min`;
  return (
    <div ref={ref} className="relative w-full" onPointerLeave={() => setHover(null)}>
      <svg
        width={w || "100%"}
        height={h}
        className="block"
        role="img"
        aria-label={`${unit} per ${stepLabel}, last ${Math.round((raw * stepSec) / 3600)} hours: peak ${format(cols[peak]?.v ?? 0)}, total ${format(values.reduce((a, b) => a + b, 0))}`}
        onPointerMove={(e) => {
          if (!pitch) return;
          const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
          setHover(Math.max(0, Math.min(n - 1, Math.floor(x / pitch))));
        }}
      >
        <line x1={0} x2={w} y1={h - 0.5} y2={h - 0.5} stroke="var(--border)" strokeWidth={1} />
        <line x1={0} x2={w} y1={0.5} y2={0.5} stroke="var(--border)" strokeWidth={1} />
        {w > 0 &&
          cols.map((c, i) => {
            const bh = c.v > 0 ? Math.max(1, (c.v / max) * (h - 4)) : 0;
            const x = i * pitch + (pitch - bw) / 2;
            const y = h - 1 - bh;
            const r = bw >= 6 ? Math.min(4, bw / 2, bh) : 0;
            const d = r ? `M${x},${h - 1} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${h - 1} Z` : `M${x},${h - 1} V${y} H${x + bw} V${h - 1} Z`;
            return bh > 0 ? <path key={i} d={d} fill={color} opacity={hover === null || hover === i ? 1 : 0.55} /> : null;
          })}
        {hover !== null && pitch > 0 && <rect x={hover * pitch} y={0} width={Math.max(1, pitch)} height={h} fill="var(--ink)" opacity={0.08} />}
      </svg>
      <div className="mt-1 flex justify-between gap-2 text-[11px] tabular-nums text-muted">
        <span>{n ? hhmm(cols[0].at) : ""}</span>
        <span className="truncate">
          peak {format(cols[peak]?.v ?? 0)} at {n ? hhmm(cols[peak].at) : "–"} · scale 0–{format(max)} per {stepLabel}
        </span>
        <span>now</span>
      </div>
      {shown && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-y-full rounded-[10px] border border-line bg-paper px-2 py-1 text-[11.5px] shadow-lg" style={{ left: Math.min(Math.max(0, (hover ?? 0) * pitch - 50), Math.max(0, w - 150)) }}>
          <span className="font-semibold text-ink">{format(shown.v)}</span> <span className="text-muted">{unit} · {hhmm(shown.at)}</span>
        </div>
      )}
    </div>
  );
}

/** Horizontal bars, one series, value at the tip; every row is a button-free list item with its full split on hover. */
function HBars({ rows, format, label }: { rows: { key: string; name: string; value: number; title: string; href?: string | null }[]; format: (n: number) => string; label: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const max = Math.max(1, ...rows.map((r) => r.value));
  const barMax = Math.max(0, w - 56);
  return (
    <div ref={ref} className="w-full" role="list" aria-label={label}>
      {rows.map((r) => {
        const bw = r.value > 0 ? Math.max(2, (r.value / max) * barMax) : 0;
        return (
          <div key={r.key} role="listitem" className="py-1" title={r.title}>
            <div className="truncate text-[12.5px] text-ink">{r.href ? <a href={r.href} target="_blank" rel="noreferrer" className="hover:underline">{r.name}</a> : r.name}</div>
            <div className="flex items-center gap-2">
              <svg width={Math.max(1, bw)} height={10} className="block shrink-0" aria-hidden>
                {bw > 0 && <path d={`M0,0 H${Math.max(0, bw - 4)} Q${bw},0 ${bw},4 V6 Q${bw},10 ${Math.max(0, bw - 4)},10 H0 Z`} fill="var(--thread)" />}
              </svg>
              <span className="shrink-0 text-[12px] tabular-nums text-muted">{format(r.value)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Header({ snap, updatedAt, err, serverNow, load }: { snap: Snapshot; updatedAt: string | null; err: string | null; serverNow: number; load: () => Promise<void> }) {
  const { live, label } = liveness(snap, updatedAt, serverNow);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <span className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${live ? "bg-thread" : "bg-coral"}`} aria-hidden />
          <span className={live ? "text-ink" : "text-coral"}>{label}</span>
          <span className="text-muted">· updated {ago(updatedAt, serverNow)} ago</span>
        </span>
        <button type="button" onClick={() => void load()} className="btn-secondary px-3 py-1.5 text-[13px]">
          Refresh
        </button>
      </div>
      {err && (
        <p role="alert" className="text-[12.5px] text-coral">
          {err}
        </p>
      )}
    </>
  );
}

function AutoResume({ a }: { a: Advanced["autoResume"] }) {
  return (
    <details className="rounded-[16px] border border-line bg-surface px-4 py-2.5 text-[12.5px]" data-testid="ops-auto-resume">
      <summary className="cursor-pointer leading-snug">
        <span className="font-semibold text-ink">Auto-resume:</span> <span className="text-muted">{a?.line || "no research result yet."}</span>
      </summary>
      {a && a.steps.length > 0 && (
        <ol className="mt-2 space-y-1.5 leading-snug text-ink">
          {a.steps.map((s, i) => (
            <li key={i} className="break-words">
              {s}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

function Windows({ adv, now }: { adv: Advanced; now: number }) {
  const w = adv.windows;
  const progress = windowProgress(adv, now);
  const last = w.lastHits[0];
  return (
    <section className={card} data-testid="ops-windows">
      <Title note={w.note || "Output tokens counted from this machine's transcripts; the plan's real usage % isn't visible here."}>Usage windows</Title>
      {w.limitedUntil && (
        <p role="alert" className="mb-3 rounded-[12px] border border-coral px-3 py-2 text-[13px] text-coral">
          A usage limit was hit: the newest hit says it resets at {utc(w.limitedUntil)} UTC ({until(w.limitedUntil, now)}).
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5 text-[13px]">
          <div className="text-muted">
            {w.hours}-hour windows reset at {w.resetsUtc.join(" · ") || "–"} UTC, then every {w.hours} h
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-ink">
              This window {utc(w.current?.start)}–{utc(w.current?.end)} UTC
            </span>
            <span className="tabular-nums text-muted">resets {until(w.nextResetAt, now)}</span>
          </div>
          <Meter value={progress * 100} max={100} label="Time used in this window" />
          <div className="flex justify-between gap-3 pt-1">
            <span className="text-ink">Output tokens this window</span>
            <span className="font-semibold tabular-nums text-ink">{tokens(num(w.current?.out))}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">
              Previous window {utc(w.previous?.start)}–{utc(w.previous?.end)} UTC
            </span>
            <span className="tabular-nums text-muted">{tokens(num(w.previous?.out))}</span>
          </div>
        </div>
        <div className="min-w-0 space-y-1.5 text-[13px]">
          <div className="flex justify-between gap-3">
            <span className="text-ink">Weekly limit resets</span>
            <span className="tabular-nums text-muted">
              {utcDay(w.weekly?.resetAt)} ({until(w.weekly?.resetAt, now)})
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">Output tokens since the last weekly reset</span>
            <span className="tabular-nums text-ink">{tokens(num(w.weekly?.out))}</span>
          </div>
          <div className="flex justify-between gap-3 pt-1">
            <span className="text-ink">Usage-limit hits, last 24 h</span>
            <span className={`tabular-nums ${w.limitHits24h ? "text-butter" : "text-muted"}`}>{w.limitHits24h}</span>
          </div>
          {last && (
            <div className="text-[12px] leading-snug text-muted">
              Last hit {utc(last.at)} UTC by {last.src || "an agent"} ({last.type.replace(/_/g, " ")}), reset {utc(last.resetsAt)} UTC
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Tokens({ adv, names }: { adv: Advanced; names: Map<string, string> }) {
  const t = adv.tokens;
  const all = t.total.reduce((a, b) => a + b, 0) || 1;
  const pm = t.perMinute;
  const per10: { at: number; out: number; agents: number }[] = [];
  for (let i = 0; i < pm.out.length; i += 10) per10.push({ at: pm.from + i * pm.stepSec * 1000, out: pm.out.slice(i, i + 10).reduce((a, b) => a + b, 0), agents: Math.max(0, ...pm.agents.slice(i, i + 10)) });
  const wf = t.byWorkflow.filter((w) => w.tok[3] > 0).slice(0, 12);
  return (
    <section className={card} data-testid="ops-tokens">
      <Title note="Each API reply counted once. Lead session, standalone subagents and workflow agents together.">Tokens</Title>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TOK_KINDS.map((k, i) => (
          <div key={k} className="min-w-0 rounded-[14px] border border-line px-3 py-2.5">
            <div className="text-[20px] font-semibold leading-none text-ink">{tokens(t.total[i])}</div>
            <div className="mt-1 text-[12px] text-muted">
              {k} · {share(t.total[i], all)}
            </div>
          </div>
        ))}
      </div>
      {Number.isFinite(pm.from) && pm.out.length > 1 && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="min-w-0">
            <div className="mb-2 text-[13px] text-ink">Output tokens per minute, last 3 h</div>
            <TimeColumns values={pm.out} from={pm.from} stepSec={pm.stepSec} unit="output tokens" format={tokens} />
          </div>
          <div className="min-w-0">
            <div className="mb-2 text-[13px] text-ink">Agents replying per minute, last 3 h</div>
            <TimeColumns values={pm.agents} from={pm.from} stepSec={pm.stepSec} unit="agents" format={(n) => String(Math.round(n))} sum={false} color="var(--sage)" />
          </div>
        </div>
      )}
      {per10.length > 0 && (
        <details className="mt-3 text-[12.5px]">
          <summary className="cursor-pointer text-muted">Per 10 minutes, as a table</summary>
          <Scroll label="Tokens per 10 minutes">
            <table className="mt-2 w-full min-w-[320px] tabular-nums">
              <thead>
                <tr>
                  <th className={th}>From</th>
                  <th className={`${th} text-right`}>Output tokens</th>
                  <th className={`${th} text-right`}>Most agents in a minute</th>
                </tr>
              </thead>
              <tbody>
                {per10.map((r) => (
                  <tr key={r.at} className="border-t border-line">
                    <td className={td}>{hhmm(r.at)}</td>
                    <td className={`${td} text-right`}>{tokens(r.out)}</td>
                    <td className={`${td} text-right`}>{r.agents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </details>
      )}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-2 text-[13px] text-ink">By source and model</div>
          <Scroll label="Tokens by source and model">
            <table className="w-full min-w-[420px] text-[12.5px] tabular-nums">
              <thead>
                <tr>
                  <th className={th} />
                  {TOK_KINDS.map((k) => (
                    <th key={k} className={`${th} text-right`}>
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["workflow agents", t.bySource.workflows],
                    ["subagents", t.bySource.subagents],
                    ["lead session", t.bySource.lead],
                  ] as const
                ).map(([name, v]) => (
                  <tr key={name} className="border-t border-line">
                    <td className={`${td} text-ink`}>{name}</td>
                    {v.map((x, i) => (
                      <td key={i} className={`${td} text-right ${i === 3 ? "text-ink" : "text-muted"}`}>
                        {tokens(x)}
                      </td>
                    ))}
                  </tr>
                ))}
                {t.byModel.map((m) => (
                  <tr key={m.model} className="border-t border-line">
                    <td className={`${td} font-mono text-[11.5px] text-ink`} title={`${m.agents} transcripts · ${m.msgs} replies`}>
                      {m.model}
                    </td>
                    {m.tok.map((x, i) => (
                      <td key={i} className={`${td} text-right ${i === 3 ? "text-ink" : "text-muted"}`}>
                        {tokens(x)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </div>
        <div className="min-w-0">
          <div className="mb-1 text-[13px] text-ink">Output tokens per workflow (top {wf.length})</div>
          <HBars
            label="Output tokens per workflow"
            format={tokens}
            rows={wf.map((w) => ({
              key: w.run,
              name: names.get(w.run) || w.name || w.run,
              value: w.tok[3],
              title: `${w.agents} agents · ${w.toolUses} tool uses · input ${tokens(w.tok[0])} · cache write ${tokens(w.tok[1])} · cache read ${tokens(w.tok[2])} · output ${tokens(w.tok[3])}`,
            }))}
          />
        </div>
      </div>
    </section>
  );
}

type SortKey = "out" | "elapsed" | "last" | "tools";
const SORTS: [SortKey, string][] = [
  ["out", "Output tokens"],
  ["elapsed", "Working time"],
  ["tools", "Tool uses"],
  ["last", "Last activity"],
];
const ACTIVE = new Set(["running", "waiting", "idle"]);

function Agents({ adv, names, now }: { adv: Advanced; names: Map<string, string>; now: number }) {
  const [sort, setSort] = useState<SortKey>("last");
  const [desc, setDesc] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "finished">("all");
  const [showAll, setShowAll] = useState(false);
  const value = (a: AdvAgent) => (sort === "out" ? a.tok[3] : sort === "elapsed" ? a.elapsedSec : sort === "tools" ? a.tools : time(a.lastAt) || 0);
  const rows = adv.agents
    .filter((a) => filter === "all" || (filter === "active" ? ACTIVE.has(a.status) : !ACTIVE.has(a.status)))
    .sort((a, b) => (desc ? value(b) - value(a) : value(a) - value(b)));
  const counts = { all: adv.agents.length, active: adv.agents.filter((a) => ACTIVE.has(a.status)).length, finished: adv.agents.filter((a) => !ACTIVE.has(a.status)).length };
  const pick = (k: SortKey) => {
    if (k === sort) setDesc(!desc);
    else {
      setSort(k);
      setDesc(true);
    }
  };
  return (
    <section className={card} data-testid="ops-agents">
      <Title note="Running and waiting agents, then the 60 most recently finished. Working time leaves out waits of over 30 min (a usage window, a resume). Tokens: in · cache write · cache read · output.">Agents</Title>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px]">
        <div className="flex overflow-hidden rounded-full border border-line" role="group" aria-label="Show">
          {(["all", "active", "finished"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`px-3 py-1 ${filter === f ? "bg-thread font-semibold text-paper" : "text-muted hover:text-ink"}`}>
              {f === "all" ? "All" : f === "active" ? "Working" : "Finished"} {counts[f]}
            </button>
          ))}
        </div>
        <span className="text-muted">Sort by</span>
        {SORTS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => pick(k)} aria-pressed={sort === k} className={`rounded-full border px-2.5 py-0.5 ${sort === k ? "border-thread text-thread" : "border-line text-muted hover:text-ink"}`}>
            {label}
            {sort === k ? (desc ? " ↓" : " ↑") : ""}
          </button>
        ))}
      </div>
      <Scroll label="Agents table">
        <table className="w-full min-w-[1040px] text-[12.5px] tabular-nums" data-testid="ops-agents-table">
          <thead>
            <tr>
              <th className={th}>Agent</th>
              <th className={th}>Status</th>
              <th className={th}>Model</th>
              <th className={th}>Started</th>
              <th className={th} aria-sort={sort === "last" ? (desc ? "descending" : "ascending") : undefined}>
                Last activity
              </th>
              <th className={`${th} text-right`} aria-sort={sort === "elapsed" ? (desc ? "descending" : "ascending") : undefined}>
                Working
              </th>
              <th className={th} aria-sort={sort === "tools" ? (desc ? "descending" : "ascending") : undefined}>
                Tools
              </th>
              <th className={`${th} text-right`} aria-sort={sort === "out" ? (desc ? "descending" : "ascending") : undefined}>
                Tokens
              </th>
              <th className={`${th} text-right`}>Transcript</th>
            </tr>
          </thead>
          <tbody>
            {(showAll ? rows : rows.slice(0, 30)).map((a, i) => (
              <tr key={`${a.run}-${a.id}-${i}`} className="border-t border-line" data-testid="ops-agent-row">
                <td className={`${td} max-w-[260px]`}>
                  <div className="truncate font-mono text-[12px] text-ink" title={a.label}>
                    {a.label || a.id}
                  </div>
                  <div className="truncate text-[11.5px] text-muted" title={names.get(a.run) ?? a.run}>
                    {[names.get(a.run) ?? a.run, a.phase, a.id].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td className={td}>
                  <StatusTag status={a.status} />
                  {a.limitHits > 0 && <div className="text-[11.5px] text-butter">{a.limitHits} limit hits</div>}
                </td>
                <td className={`${td} font-mono text-[11.5px] text-muted`}>{a.model.replace(/^claude-/, "")}</td>
                <td className={`${td} text-muted`}>{stamp(a.startedAt, now) || "–"}</td>
                <td className={`${td} text-muted`}>{ago(a.lastAt, now)} ago</td>
                <td className={`${td} text-right text-ink`}>{dur(a.elapsedSec)}</td>
                <td className={`${td} max-w-[240px]`}>
                  <div className="text-ink">
                    {a.tools} uses · {a.msgs} replies
                  </div>
                  <div className="truncate text-[11.5px] text-muted" title={a.top.map(([n, k]) => `${n} ${k}`).join(", ")}>
                    {a.top
                      .slice(0, 3)
                      .map(([n, k]) => `${n.replace(/^mcp__/, "")} ${k}`)
                      .join(" · ") || "–"}
                  </div>
                  {a.lastTool && <div className="truncate text-[11.5px] text-muted">last: {a.lastTool.replace(/^mcp__/, "")}</div>}
                </td>
                <td className={`${td} text-right`}>
                  <div className="font-semibold text-ink">{tokens(a.tok[3])} out</div>
                  <div className="text-[11.5px] text-muted">
                    {tokens(a.tok[0])} · {tokens(a.tok[1])} · {tokens(a.tok[2])}
                  </div>
                </td>
                <td className={`${td} text-right text-muted`}>{a.kb >= 1024 ? `${(a.kb / 1024).toFixed(1)} MB` : `${a.kb} KB`}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={9} className={`${td} text-muted`}>
                  No agents in this list.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Scroll>
      {rows.length > 30 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-2 text-[12.5px] text-thread hover:underline">
          {showAll ? "Show the first 30" : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}

function Machine({ adv, now }: { adv: Advanced; now: number }) {
  const m = adv.machine;
  const usedMem = m.mem.totalMb - m.mem.availMb;
  const usedDisk = m.disk.totalGb - m.disk.availGb;
  const topMax = Math.max(1, ...m.top.map((p) => p.rssMb));
  const wt = m.worktrees;
  return (
    <section className={card} data-testid="ops-machine">
      <Title note={`Up ${dur(m.uptimeSec)} · ${m.procs.running} of ${m.procs.total} processes running · ${m.nextServers} next-server · ${m.chrome} chrome`}>The agents&apos; machine</Title>
      <div className="grid gap-3 text-[12.5px] sm:grid-cols-3">
        <div className="min-w-0">
          <div className="flex justify-between gap-2">
            <span className="text-ink">Load 1 / 5 / 15 min</span>
            <span className="tabular-nums text-muted">
              {m.load.map((x) => x.toFixed(1)).join(" / ")} · {m.cpus} CPUs
            </span>
          </div>
          <Meter value={m.load[0]} max={m.cpus} warn={m.load[0] > m.cpus} label="CPU load, last minute" />
        </div>
        <div className="min-w-0">
          <div className="flex justify-between gap-2">
            <span className="text-ink">Memory</span>
            <span className="tabular-nums text-muted">
              {mb(m.mem.availMb)} free of {mb(m.mem.totalMb)}
            </span>
          </div>
          <Meter value={usedMem} max={m.mem.totalMb} warn={m.mem.availMb < 2048} label="Memory in use" />
          <div className="mt-1 text-[11.5px] text-muted">
            {mb(m.mem.cachedMb)} page cache · {m.swap.totalMb ? `swap ${mb(m.swap.totalMb - m.swap.freeMb)} of ${mb(m.swap.totalMb)}` : "no swap"}
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex justify-between gap-2">
            <span className="text-ink">Disk</span>
            <span className="tabular-nums text-muted">
              {m.disk.availGb.toFixed(0)} GB free of {m.disk.totalGb.toFixed(0)} GB
            </span>
          </div>
          <Meter value={usedDisk} max={m.disk.totalGb} warn={m.disk.availGb < 8} label="Disk in use" />
          <div className="mt-1 text-[11.5px] text-muted">
            scratchpad {m.scratchMb === null ? "–" : mb(m.scratchMb)}
            {wt ? ` · ${wt.count} worktrees ${mb(wt.totalMb)}` : ""}
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-5 lg:grid-cols-3">
        <div className="min-w-0">
          <div className="mb-1.5 text-[13px] text-ink">Memory by process (name only)</div>
          <ul className="space-y-1 text-[12.5px]">
            {m.top.map((p) => (
              <li key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
                <span className="truncate font-mono text-[11.5px] text-ink">
                  {p.name}
                  {p.count > 1 ? <span className="text-muted"> ×{p.count}</span> : null}
                </span>
                <span className="tabular-nums text-muted">{mb(p.rssMb)}</span>
                <span className="col-span-2">
                  <Meter value={p.rssMb} max={topMax} label={`${p.name} memory`} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <div className="mb-1.5 text-[13px] text-ink">heavy.sh slots</div>
          <ul className="grid grid-cols-2 gap-1.5 text-[12px]" data-testid="ops-slots">
            {m.slots.map((s) => (
              <li key={s.name} className={`min-w-0 rounded-[10px] border px-2 py-1 ${s.held ? "border-thread" : "border-line"}`}>
                <div className="flex justify-between gap-1">
                  <span className="font-mono text-ink">{s.name}</span>
                  <span className={s.held ? "text-thread" : "text-muted"}>{s.held ? "held" : "free"}</span>
                </div>
                {s.held && (
                  <div className="truncate text-[11.5px] text-muted">
                    {s.job || "?"} · {ago(s.sinceAt, now)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <div className="mb-1.5 text-[13px] text-ink">Worktrees by size{wt?.at ? <span className="text-[11.5px] text-muted"> · measured {ago(wt.at, now)} ago</span> : null}</div>
          <ul className="space-y-0.5 text-[12.5px]">
            {(wt?.items ?? []).slice(0, 10).map((x) => (
              <li key={x.name} className="flex justify-between gap-2">
                <span className="truncate font-mono text-[11.5px] text-ink">{x.name}</span>
                <span className="tabular-nums text-muted">{mb(x.mb)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Branches({ adv, prs, now }: { adv: Advanced; prs: Pr[]; now: number }) {
  const g = adv.git;
  const prOf = new Map(prs.map((p) => [str(p.branch), num(p.number)]));
  return (
    <section className={card} data-testid="ops-branches">
      <Title note={g?.prod ? `Against production ${g.prod.branch} at ${g.prod.sha}${g.prod.at ? ` (${ago(g.prod.at, now)} ago)` : ""}. Fetched ${ago(g.at, now)} ago, at most every 5 min.` : "Not fetched yet."}>Branches</Title>
      <Scroll label="Branches table">
        <table className="w-full min-w-[720px] text-[12.5px] tabular-nums">
          <thead>
            <tr>
              <th className={th}>Branch</th>
              <th className={th}>PR</th>
              <th className={`${th} text-right`}>Ahead</th>
              <th className={`${th} text-right`}>Behind</th>
              <th className={th}>Last commit</th>
              <th className={th}>Subject</th>
            </tr>
          </thead>
          <tbody>
            {(g?.branches ?? []).map((b) => {
              const tree = repoUrl(`tree/${b.name.split("/").map(encodeURIComponent).join("/")}`);
              const pr = prOf.get(b.name);
              const prUrl = pr ? repoUrl(`pull/${pr}`) : null;
              return (
                <tr key={b.name} className="border-t border-line">
                  <td className={`${td} font-mono text-[12px]`}>
                    {tree ? (
                      <a href={tree} target="_blank" rel="noreferrer" className="text-ink hover:underline">
                        {b.name}
                      </a>
                    ) : (
                      b.name
                    )}
                  </td>
                  <td className={td}>
                    {prUrl ? (
                      <a href={prUrl} target="_blank" rel="noreferrer" className="text-thread hover:underline">
                        #{pr}
                      </a>
                    ) : (
                      <span className="text-muted">–</span>
                    )}
                  </td>
                  <td className={`${td} text-right text-ink`}>{b.ahead ?? "?"}</td>
                  <td className={`${td} text-right ${num(b.behind) > 10 ? "text-butter" : "text-muted"}`}>{b.behind ?? "?"}</td>
                  <td className={`${td} text-muted`}>{b.at ? `${ago(b.at, now)} ago` : "–"}</td>
                  <td className={`${td} max-w-[360px] truncate text-muted`} title={b.subject}>
                    {b.subject}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Scroll>
    </section>
  );
}

const MERGE: Record<string, [string, string]> = {
  clean: ["ready to merge", "text-sage"],
  unstable: ["checks failing", "text-butter"],
  dirty: ["conflicts", "text-coral"],
  blocked: ["blocked", "text-butter"],
  behind: ["behind base", "text-butter"],
  draft: ["draft", "text-muted"],
  unknown: ["checking", "text-muted"],
  has_hooks: ["ready (hooks)", "text-sage"],
};
const checkTone = (s: string) => (s === "success" ? "border-sage text-sage" : s === "pending" ? "border-butter text-butter" : s === "neutral" || s === "skipped" ? "border-line text-muted" : "border-coral text-coral");

function PrChecks({ adv, prs, now }: { adv: Advanced; prs: Pr[]; now: number }) {
  const titles = new Map(prs.map((p) => [num(p.number), str(p.title)]));
  return (
    <section className={card} data-testid="ops-pr-checks">
      <Title note="Merge state, size and every check run and commit status, per open pull request (re-read when its head or base moves).">Pull request checks</Title>
      <ul className="divide-y divide-line">
        {adv.prs.map((p) => {
          const url = repoUrl(`pull/${p.number}`);
          const [label, tone] = own(MERGE, p.mergeState) ?? [p.mergeState, "text-muted"];
          return (
            <li key={p.number} className="py-2.5 text-[12.5px]">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="min-w-0 break-words">
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="text-ink hover:underline">
                      #{p.number} {titles.get(p.number) ?? ""}
                    </a>
                  ) : (
                    <span className="text-ink">#{p.number}</span>
                  )}
                  <span className="ml-2 font-mono text-[11.5px] text-muted">
                    {p.branch} @ {p.sha}
                  </span>
                </span>
                <span className="flex shrink-0 gap-2 tabular-nums">
                  <span className={tone}>{p.draft ? "draft" : label}</span>
                  <span className="text-muted">
                    {p.files} {p.files === 1 ? "file" : "files"} <span className="text-sage">+{p.additions}</span> <span className="text-coral">−{p.deletions}</span> · {p.commits} {p.commits === 1 ? "commit" : "commits"}
                  </span>
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {p.checks.map((c, i) => (
                  <span key={`${c.name}-${i}`} className={`rounded-full border px-2 py-0.5 text-[11.5px] ${checkTone(c.status)}`} title={`${c.kind === "status" ? "commit status" : "check run"}${c.secs !== null ? ` · ${c.secs} s` : ""}`}>
                    {c.name}: {c.status}
                  </span>
                ))}
                {!p.checks.length && <span className="text-[11.5px] text-muted">no checks reported</span>}
                {p.checkedAt && <span className="text-[11.5px] text-muted">· read {ago(p.checkedAt, now)} ago</span>}
              </div>
            </li>
          );
        })}
        {!adv.prs.length && <li className="py-2 text-[12.5px] text-muted">No open pull requests.</li>}
      </ul>
    </section>
  );
}

function Collector({ adv, now }: { adv: Advanced; now: number }) {
  const c = adv.collector;
  if (!c) return null;
  const runs = c.runs.map((r) => r.ms);
  const from = time(c.runs[0]?.at);
  const failed = c.posts.filter((p) => p.code !== 200).length;
  return (
    <section className={card} data-testid="ops-collector">
      <Title note={`The script on the agents' machine that builds this snapshot about once a minute. This run ${ago(c.at, now)} ago.`}>Collector</Title>
      <div className="grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
        <div>
          <div className="text-[18px] font-semibold text-ink">{(c.ms / 1000).toFixed(1)} s</div>
          <div className="text-muted">this run{c.partial ? " (partial read: the rest next run)" : ""}</div>
        </div>
        <div>
          <div className="text-[18px] font-semibold text-ink">{Math.round(c.chars / 1000)}k</div>
          <div className="text-muted">snapshot characters (cap 400k)</div>
        </div>
        <div>
          <div className="text-[18px] font-semibold text-ink">{c.readMb} MB</div>
          <div className="text-muted">transcripts read · {c.files} files</div>
        </div>
        <div>
          <div className="text-[18px] font-semibold text-ink">{c.gh}</div>
          <div className="text-muted">GitHub API calls</div>
        </div>
      </div>
      {runs.length > 1 && Number.isFinite(from) && (
        <div className="mt-4">
          <div className="mb-2 text-[13px] text-ink">Run time, last {runs.length} runs</div>
          <TimeColumns values={runs} from={from} stepSec={60} unit="ms" format={(n) => `${(n / 1000).toFixed(1)} s`} height={48} sum={false} />
        </div>
      )}
      <div className="mt-4 text-[13px] text-ink">
        Pushes to the site, last {c.posts.length}
        {failed ? <span className="text-coral"> · {failed} not 200</span> : null}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1 text-[11.5px] tabular-nums" data-testid="ops-posts">
        {c.posts.map((p, i) => (
          <span key={`${p.at}-${i}`} className={`rounded-[6px] border px-1.5 py-0.5 ${p.code === 200 ? "border-line text-muted" : "border-coral text-coral"}`} title={p.at ?? ""}>
            {p.at ? new Date(time(p.at)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) : "?"} {p.code || "–"}
          </span>
        ))}
      </div>
      {c.errors.length > 0 && (
        <ul className="mt-3 space-y-0.5 text-[12px] text-coral">
          {c.errors.map((e, i) => (
            <li key={i}>· {e}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Events({ adv, names }: { adv: Advanced; names: Map<string, string> }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <section className={card} data-testid="ops-events">
      <Title note="The newest workflow journal entries, timed from each agent's transcript.">Event log</Title>
      <Scroll label="Event log">
        <table className="w-full min-w-[640px] text-[12.5px] tabular-nums">
          <tbody>
            {(showAll ? adv.events : adv.events.slice(0, 30)).map((e, i) => (
              <tr key={`${e.at}-${e.id}-${e.type}-${i}`} className="border-t border-line first:border-0">
                <td className={`${td} text-muted`}>{e.at ? new Date(time(e.at)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "–"}</td>
                <td className={td}>
                  <span className={e.type === "result" ? "text-sage" : "text-thread"}>{e.type === "result" ? "result" : e.type || "event"}</span>
                </td>
                <td className={`${td} max-w-[260px] truncate text-muted`} title={names.get(e.run) ?? e.run}>
                  {names.get(e.run) ?? e.run}
                </td>
                <td className={`${td} font-mono text-[12px] text-ink`}>{e.label}</td>
                <td className={`${td} text-muted`}>{e.phase}</td>
                <td className={`${td} font-mono text-[11.5px] text-muted`}>{e.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {adv.events.length > 30 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-2 text-[12.5px] text-thread hover:underline">
          {showAll ? "Show the newest 30" : `Show all ${adv.events.length}`}
        </button>
      )}
    </section>
  );
}

export function OpsAdvanced() {
  const { snap, updatedAt, loaded, err, skewMs, load } = useOps();
  const now = useNow();
  const serverNow = now + skewMs;
  // Normalised once per snapshot, not on every clock tick.
  const adv = useMemo(() => (snap ? readAdvanced(snap.advanced) : null), [snap]);
  const names = useMemo(() => (snap ? workflowNames(snap, adv) : new Map<string, string>()), [snap, adv]);
  if (!snap) {
    return (
      <div className="space-y-3">
        {err && (
          <p role="alert" className="text-[13px] text-coral">
            {err}
          </p>
        )}
        <p className="text-[13px] text-muted">{loaded ? "Nothing has been pushed yet. The board fills once the agents' machine sends its first snapshot." : "Loading…"}</p>
        <button type="button" onClick={() => void load()} className="btn-secondary px-3 py-1.5 text-[13px]">
          Refresh
        </button>
      </div>
    );
  }
  const prs = arr<Pr>(snap.prs).slice(0, 100);
  if (!adv) {
    return (
      <div className="space-y-4">
        <Header snap={snap} updatedAt={updatedAt} err={err} serverNow={serverNow} load={load} />
        <p className="rounded-[20px] border border-line bg-surface px-4 py-3 text-[13px] text-muted">The collector on the agents&apos; machine doesn&apos;t send the advanced data yet. The overview still works.</p>
      </div>
    );
  }
  const running = adv.agents.filter((a) => a.status === "running").length;
  const waiting = adv.agents.filter((a) => a.status === "waiting").length;
  const all = adv.tokens.total.reduce((a, b) => a + b, 0);
  const w = adv.windows;
  return (
    <div className="space-y-4" data-testid="ops-advanced">
      <Header snap={snap} updatedAt={updatedAt} err={err} serverNow={serverNow} load={load} />
      <AutoResume a={adv.autoResume} />
      <OpsGuard name="the summary">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat value={String(running)} label="Agents working now" note={waiting ? `${waiting} waiting to be resumed` : "none waiting"} tone="thread" />
          <Stat value={tokens(num(w.current?.out))} label="Output tokens this window" note={`resets ${utc(w.nextResetAt)} UTC, ${until(w.nextResetAt, serverNow)}`} />
          <Stat value={tokens(all)} label="Tokens, every kind" note={`${tokens(adv.tokens.total[3])} of them output`} />
          <Stat value={String(w.limitHits24h)} label="Usage-limit hits, 24 h" note={w.lastHits[0] ? `last ${utc(w.lastHits[0].at)} UTC` : "none"} tone={w.limitedUntil ? "coral" : w.limitHits24h ? "butter" : undefined} />
        </div>
      </OpsGuard>
      <OpsGuard name="the usage windows">
        <Windows adv={adv} now={serverNow} />
      </OpsGuard>
      <OpsGuard name="the token charts">
        <Tokens adv={adv} names={names} />
      </OpsGuard>
      <OpsGuard name="the agents table">
        <Agents adv={adv} names={names} now={serverNow} />
      </OpsGuard>
      <OpsGuard name="the machine">
        <Machine adv={adv} now={serverNow} />
      </OpsGuard>
      <OpsGuard name="the branches">
        <Branches adv={adv} prs={prs} now={serverNow} />
      </OpsGuard>
      <OpsGuard name="the pull request checks">
        <PrChecks adv={adv} prs={prs} now={serverNow} />
      </OpsGuard>
      <OpsGuard name="the collector">
        <Collector adv={adv} now={serverNow} />
      </OpsGuard>
      <OpsGuard name="the event log">
        <Events adv={adv} names={names} />
      </OpsGuard>
      <p className="text-[12px] text-muted">
        Snapshot taken {ago(snap.at, serverNow)} ago on the agents&apos; machine. Metadata only: names, counts, sizes, timings and token counts, never what an agent wrote. Checks for a new one every 15 seconds while open.
      </p>
      <a href={repoUrl("pulls") ?? undefined} target="_blank" rel="noreferrer" className="text-[12.5px] text-thread hover:underline">
        All pull requests on GitHub ↗
      </a>
    </div>
  );
}
