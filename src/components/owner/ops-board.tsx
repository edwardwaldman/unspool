"use client";

import { ago, arr, liveness, newest, num, safeUrl, stamp, str, time, tokens, useNow, useOps, type Agent, type Pr, type Snapshot, type Stamped, type Workflow } from "./ops-data";

// The owner's live "Agents" board (/owner/ops): what Claude's workflows and agents are doing right now, the pull
// requests they opened, the report emails sent and how loaded their machine is. The agents' machine pushes a snapshot
// about once a minute (POST /api/owner/ops); this page reads it every 15 s while it's on screen. Only https links to
// this repo on GitHub and to the site itself are ever clickable: never *.vercel.app, where anyone can deploy a page.
// The Advanced and Terminal views (?view=advanced, ?view=terminal) read the same snapshot through ops-data.ts.

function Tile({ value, label, note, tone = "ink" }: { value: string; label: string; note?: string; tone?: "ink" | "thread" | "coral" }) {
  const color = tone === "thread" ? "text-thread" : tone === "coral" ? "text-coral" : "text-ink";
  return (
    <div className="min-w-0 rounded-[20px] border border-line bg-surface px-4 py-3.5">
      <div className={`font-display text-[28px] leading-none tabular-nums ${color}`}>{value}</div>
      <div className="mt-1.5 text-[13px] text-ink">{label}</div>
      {note && <div className="mt-0.5 text-[12px] text-muted">{note}</div>}
    </div>
  );
}

function Bar({ value, max, tone = "thread" }: { value: number; max: number; tone?: "thread" | "coral" | "sage" }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const bg = tone === "coral" ? "bg-coral" : tone === "sage" ? "bg-sage" : "bg-thread";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full ${bg}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Agents working over the last few hours, as a flat line chart (oldest on the left). */
function Spark({ points }: { points: Snapshot["history"] }) {
  const pts = points.filter((p) => Number.isFinite(time(p.at))).sort((a, b) => time(a.at) - time(b.at)).slice(-180);
  if (pts.length < 2) return null;
  const w = 600;
  const h = 64;
  const peak = Math.max(0, ...pts.map((p) => num(p.agentsRunning)));
  const max = Math.max(1, peak);
  const t0 = time(pts[0].at);
  const span = time(pts[pts.length - 1].at) - t0;
  const x = (p: Stamped, i: number) => (span > 0 ? ((time(p.at) - t0) / span) * w : (i / (pts.length - 1)) * w);
  const xy = pts.map((p, i) => `${x(p, i).toFixed(1)},${(h - 4 - (num(p.agentsRunning) / max) * (h - 8)).toFixed(1)}`).join(" ");
  return (
    <div className="rounded-[20px] border border-line bg-surface px-4 py-3">
      <div className="flex items-baseline justify-between text-[12.5px] text-muted">
        <span>Agents working, last {Math.max(1, Math.round(span / 60000))} min</span>
        <span className="tabular-nums">peak {peak}</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-16 w-full" preserveAspectRatio="none" role="img" aria-label={`Agents working over time, peak ${peak}`}>
        <polyline points={xy} fill="none" stroke="var(--thread)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function StatusPill({ status }: { status: unknown }) {
  if (status === "running") return <span className="shrink-0 rounded-full border border-thread px-2 py-0.5 text-[11.5px] text-thread">Running</span>;
  if (status === "failed") return <span className="shrink-0 rounded-full border border-coral px-2 py-0.5 text-[11.5px] text-coral">Failed</span>;
  // Finished, but some agents never returned a result (cut off by a usage limit, say).
  if (status === "stopped") return <span className="shrink-0 rounded-full border border-butter px-2 py-0.5 text-[11.5px] text-butter">Stopped</span>;
  return <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[11.5px] text-muted">Done</span>;
}

function WorkflowCard({ w, now }: { w: Workflow; now: number }) {
  const running = arr<Agent>(w.running);
  const links = arr<{ label: string; url: string }>(w.links)
    .map((l) => ({ label: str(l.label), url: safeUrl(l.url) }))
    .filter((l): l is { label: string; url: string } => Boolean(l.url));
  return (
    <div className="rounded-[20px] border border-line bg-surface p-4" data-testid="ops-workflow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="break-words text-[15px] font-semibold text-ink">{str(w.name)}</div>
          {w.description && <div className="mt-0.5 break-words text-[12.5px] leading-snug text-muted">{str(w.description)}</div>}
        </div>
        <StatusPill status={w.status} />
      </div>
      <div className="mt-3 flex items-center gap-3 text-[12.5px] text-muted">
        <span className="shrink-0 tabular-nums">
          {num(w.agentsDone)} of {num(w.agentsStarted)} agents done
        </span>
        <Bar value={num(w.agentsDone)} max={Math.max(1, num(w.agentsStarted))} tone={w.status === "failed" ? "coral" : w.status === "done" || w.status === "stopped" ? "sage" : "thread"} />
      </div>
      <div className="mt-1 text-[12px] text-muted">
        {w.startedAt ? `started ${ago(w.startedAt, now)} ago · last activity ${ago(w.lastActivityAt, now)} ago` : "not started yet"} · {tokens(num(w.outputTokens))} tokens written
      </div>
      {running.length > 0 && (
        <ul className="mt-2.5 space-y-1">
          {running.slice(0, 20).map((a, i) => (
            <li key={`${str(a.label)}-${i}`} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-thread motion-reduce:animate-none" aria-hidden />
                <span className="truncate font-mono text-ink">{str(a.label)}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted">
                {ago(a.since, now)} · {tokens(num(a.outputTokens))}
              </span>
            </li>
          ))}
        </ul>
      )}
      {links.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px]">
          {links.slice(0, 20).map((l, i) => (
            <a key={`${l.url}-${i}`} href={l.url} target="_blank" rel="noreferrer" className="text-thread hover:underline">
              {l.label} <span aria-hidden>↗</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function PrRow({ p, now }: { p: Pr; now: number }) {
  const url = safeUrl(p.url);
  const c = p.checks && typeof p.checks === "object" ? p.checks : { passed: 0, failed: 0, pending: 0 };
  const preview = p.preview && typeof p.preview === "object" ? str(p.preview.state) : "";
  const title = `#${num(p.number)} ${str(p.title)}`;
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-line py-2 last:border-0" data-testid="ops-pr">
      <span className="min-w-0 break-words text-[13.5px]">
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="text-ink hover:underline">
            {title}
          </a>
        ) : (
          <span className="text-ink">{title}</span>
        )}
        <span className="ml-2 break-all font-mono text-[11.5px] text-muted">{str(p.branch)}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2 text-[12px] tabular-nums">
        {num(c.failed) > 0 && (
          <span className="text-coral">
            <span aria-hidden>✗</span> {num(c.failed)}
            <span className="sr-only"> checks failed</span>
          </span>
        )}
        {num(c.pending) > 0 && (
          <span className="text-butter">
            <span aria-hidden>…</span> {num(c.pending)}
            <span className="sr-only"> checks running</span>
          </span>
        )}
        <span className="text-sage">
          <span aria-hidden>✓</span> {num(c.passed)}
          <span className="sr-only"> checks passed</span>
        </span>
        {preview && <span className="text-muted">{preview === "success" ? "preview ready" : `preview ${preview}`}</span>}
        <span className="text-muted">{ago(p.updatedAt, now)} ago</span>
      </span>
    </li>
  );
}

export function OpsBoard() {
  const { snap, updatedAt, loaded, err, skewMs, load } = useOps();
  const now = useNow();
  const serverNow = now + skewMs;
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
  const { live, frozen } = liveness(snap, updatedAt, serverNow);
  const t = snap.totals && typeof snap.totals === "object" ? snap.totals : ({} as Snapshot["totals"]);
  const m = snap.machine && typeof snap.machine === "object" ? snap.machine : ({} as Snapshot["machine"]);
  const workflows = arr<Workflow>(snap.workflows).slice(0, 100);
  const running = workflows.filter((w) => w.status === "running");
  const finished = workflows.filter((w) => w.status !== "running");
  const prs = arr<Pr>(snap.prs).slice(0, 100);
  const emails = newest(arr<Snapshot["emails"][number]>(snap.emails)).slice(0, 12);
  const notes = newest(arr<Snapshot["notes"][number]>(snap.notes)).slice(0, 12);
  const drafts = prs.filter((p) => p.draft).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <span className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${live ? "bg-thread" : "bg-coral"}`} aria-hidden />
          <span className={live ? "text-ink" : "text-coral"}>{live ? "Live" : frozen ? "Snapshot is old" : "Not updating"}</span>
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile value={String(num(t.agentsRunning))} label="Agents working now" note={`${num(t.agentsDone)} finished today`} tone="thread" />
        <Tile value={String(num(t.workflowsRunning))} label="Workflows running" note={`${num(t.workflowsDone)} finished`} />
        <Tile value={tokens(num(t.outputTokens))} label="Tokens written" note={`${tokens(num(t.outputTokensLastHour))} in the last hour`} />
        <Tile value={String(num(t.prsOpen))} label="Open pull requests" note={drafts ? `${drafts} drafts` : "waiting for you to merge"} />
      </div>

      <Spark points={arr<Snapshot["history"][number]>(snap.history)} />

      <div className="rounded-[20px] border border-line bg-surface px-4 py-3">
        <div className="text-[12.5px] text-muted">The agents&apos; machine</div>
        <div className="mt-2 grid grid-cols-1 gap-2.5 text-[12.5px] sm:grid-cols-3">
          <div>
            <div className="flex justify-between">
              <span className="text-ink">CPU load</span>
              <span className="tabular-nums text-muted">
                {num(m.load1).toFixed(1)} / {num(m.cpus)} cores
              </span>
            </div>
            <Bar value={num(m.load1)} max={Math.max(1, num(m.cpus))} tone={num(m.load1) > num(m.cpus) ? "coral" : "thread"} />
          </div>
          <div>
            <div className="flex justify-between">
              <span className="text-ink">Memory in use</span>
              <span className="tabular-nums text-muted">{(num(m.memAvailMb) / 1024).toFixed(1)} GB free</span>
            </div>
            <Bar value={num(m.memTotalMb) - num(m.memAvailMb)} max={Math.max(1, num(m.memTotalMb))} tone={num(m.memAvailMb) < 2048 ? "coral" : "thread"} />
          </div>
          <div>
            <div className="flex justify-between">
              <span className="text-ink">Disk in use</span>
              <span className="tabular-nums text-muted">{num(m.diskAvailGb).toFixed(0)} GB free</span>
            </div>
            <Bar value={num(m.diskTotalGb) - num(m.diskAvailGb)} max={Math.max(1, num(m.diskTotalGb))} tone={num(m.diskAvailGb) < 8 ? "coral" : "thread"} />
          </div>
        </div>
      </div>

      {running.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-[20px]">Running now ({running.length})</h2>
          {running.map((w, i) => (
            <WorkflowCard key={`${str(w.id)}-${i}`} w={w} now={serverNow} />
          ))}
        </section>
      )}

      {prs.length > 0 && (
        <section className="rounded-[20px] border border-line bg-surface px-4 py-3">
          <h2 className="font-display text-[20px]">Open pull requests ({prs.length})</h2>
          <p className="mt-0.5 text-[12px] text-muted">Each has its own preview: open the pull request and use Vercel&apos;s link there. Agents never merge; merging is yours.</p>
          <ul className="mt-2">
            {prs.map((p, i) => (
              <PrRow key={`${num(p.number)}-${i}`} p={p} now={serverNow} />
            ))}
          </ul>
        </section>
      )}

      {(emails.length > 0 || notes.length > 0) && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {emails.length > 0 && (
            <div className="min-w-0 rounded-[20px] border border-line bg-surface px-4 py-3">
              <h2 className="text-[15px] font-semibold">Reports emailed to you</h2>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {emails.map((e, i) => (
                  <li key={`${str(e.at)}-${i}`} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate text-ink">{str(e.subject)}</span>
                    <span className="shrink-0 tabular-nums text-muted">{stamp(e.at, now)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {notes.length > 0 && (
            <div className="min-w-0 rounded-[20px] border border-line bg-surface px-4 py-3">
              <h2 className="text-[15px] font-semibold">Latest news</h2>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {notes.map((n, i) => (
                  <li key={`${str(n.at)}-${i}`} className="break-words leading-snug">
                    <span className="mr-2 tabular-nums text-muted">{stamp(n.at, now)}</span>
                    <span className="text-ink">{str(n.text)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {finished.length > 0 && (
        <details className="space-y-3" open={finished.length <= 4}>
          <summary className="cursor-pointer font-display text-[20px]">Finished ({finished.length})</summary>
          <div className="mt-3 space-y-3">
            {finished.slice(0, 30).map((w, i) => (
              <WorkflowCard key={`${str(w.id)}-${i}`} w={w} now={serverNow} />
            ))}
          </div>
        </details>
      )}
      <p className="text-[12px] text-muted">Snapshot taken {ago(snap.at, serverNow)} ago on the agents&apos; machine. This page checks for a new one every 15 seconds while it&apos;s open.</p>
    </div>
  );
}
