"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { OpsGuard } from "./ops-guard";
import {
  TOK_KINDS,
  ago,
  arr,
  dur,
  liveness,
  mb,
  newest,
  num,
  own,
  readAdvanced,
  repoUrl,
  safeUrl,
  str,
  time,
  tokens,
  until,
  useNow,
  useOps,
  utc,
  windowProgress,
  workflowNames,
  type Advanced,
  type Pr,
  type Snapshot,
  type Workflow,
} from "./ops-data";

// /owner/ops?view=terminal: the Agents board in the owner terminal's green-on-black (terminal-view.tsx): the overview
// and the advanced data packed into boxes, dense, refreshed every 15 s while on screen. One column on a phone, four on
// a wide screen; long lines scroll inside their own box. Esc goes back to the overview.

const pad = (s: string | number, n: number) => String(s).padStart(n, " ");
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const hms = (iso: unknown) => {
  const t = time(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "--:--:--";
};
const hm = (iso: unknown) => hms(iso).slice(0, 5);
/** "████░░░░" for value / max, `width` cells. */
const blocks = (value: number, max: number, width = 14) => {
  const n = max > 0 ? Math.round(Math.min(1, Math.max(0, value / max)) * width) : 0;
  return ["█".repeat(n), "░".repeat(width - n)] as const;
};

function Box({ title, right, className = "", children, testId }: { title: string; right?: string; className?: string; children: React.ReactNode; testId?: string }) {
  return (
    <section className={`flex min-w-0 flex-col border border-[#1d3b25] bg-[#060b08] ${className}`} data-testid={testId}>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1d3b25] bg-[#0b1710] px-2 py-0.5 text-[10.5px] uppercase tracking-[0.12em] text-[#5fd27a]">
        <span className="whitespace-nowrap">[ {title} ]</span>
        {right && <span className="truncate normal-case tracking-normal text-[#3d8a52]">{right}</span>}
      </div>
      <div className="min-h-0 flex-1 overflow-x-auto px-2 py-1 text-[11.5px] leading-[1.45]">{children}</div>
    </section>
  );
}

/** "label ......... value" */
function Kv({ k, v, tone = "" }: { k: string; v: string | number; tone?: string }) {
  return (
    <div className="flex gap-1 whitespace-nowrap">
      <span className="text-[#6fae80]">{k}</span>
      <span className="min-w-0 flex-1 overflow-hidden text-[#1f4a2b]">{"·".repeat(80)}</span>
      <span className={tone || "text-[#c8ffd4]"}>{v}</span>
    </div>
  );
}

function Meter({ k, value, max, right, warn }: { k: string; value: number; max: number; right: string; warn?: boolean }) {
  const [on, off] = blocks(value, max);
  return (
    <div className="flex gap-1.5 whitespace-nowrap">
      <span className="w-[52px] shrink-0 text-[#6fae80]">{k}</span>
      <span className={warn ? "text-[#ff7a6a]" : "text-[#5fd27a]"}>{on}</span>
      <span className="text-[#1f4a2b]">{off}</span>
      <span className="text-[#c8ffd4]">{right}</span>
    </div>
  );
}

/** A full-width row of thin bars for a series (the tallest fills the height), as in the owner terminal. */
function Spark({ values, color, h = 30 }: { values: number[]; color: string; h?: number }) {
  const max = Math.max(1, ...values);
  const n = Math.max(1, values.length);
  return (
    <svg viewBox={`0 0 ${n * 10} ${h}`} preserveAspectRatio="none" className="block w-full" style={{ height: h }} aria-hidden>
      <line x1={0} x2={n * 10} y1={h - 0.5} y2={h - 0.5} stroke="#1d3b25" strokeWidth={1} />
      {values.map((v, i) => {
        const bh = v > 0 ? Math.max(1.5, (v / max) * (h - 2)) : 0;
        return <rect key={i} x={i * 10 + 1.5} y={h - bh} width={7} height={bh} fill={color} />;
      })}
    </svg>
  );
}

const GLYPH: Record<string, [string, string]> = {
  running: ["●", "text-[#5fd27a] animate-pulse motion-reduce:animate-none"],
  waiting: ["◌", "text-[#e9ff70]"],
  idle: ["·", "text-[#3d8a52]"],
  done: ["✓", "text-[#3d8a52]"],
  stopped: ["■", "text-[#e9ff70]"],
  superseded: ["↺", "text-[#3d8a52]"],
  failed: ["✗", "text-[#ff7a6a]"],
};
const glyph = (s: string) => own(GLYPH, s) ?? ["?", "text-[#3d8a52]"];

function StatusBox({ snap, adv, now, live }: { snap: Snapshot; adv: Advanced | null; now: number; live: { live: boolean; label: string } }) {
  const t = snap.totals && typeof snap.totals === "object" ? snap.totals : ({} as Snapshot["totals"]);
  const waiting = adv?.agents.filter((a) => a.status === "waiting").length ?? 0;
  const w = adv?.windows;
  return (
    <Box title="Status" right={live.label.toLowerCase()} testId="ops-term-status">
      <Kv k="agents working" v={num(t.agentsRunning)} tone="text-[#5fd27a]" />
      <Kv k="agents waiting" v={waiting} tone={waiting ? "text-[#e9ff70]" : ""} />
      <Kv k="agents finished" v={num(t.agentsDone)} />
      <Kv k="workflows running" v={num(t.workflowsRunning)} />
      <Kv k="workflows finished" v={num(t.workflowsDone)} />
      <Kv k="open PRs" v={num(t.prsOpen)} />
      <Kv k="output tokens (workflows)" v={tokens(num(t.outputTokens))} />
      <Kv k="output last hour" v={tokens(num(t.outputTokensLastHour))} tone="text-[#e9ff70]" />
      {w && (
        <>
          <Kv k={`window ${utc(w.current?.start)}-${utc(w.current?.end)} out`} v={tokens(num(w.current?.out))} tone="text-[#e9ff70]" />
          <Kv k="next reset (UTC)" v={`${utc(w.nextResetAt)} ${until(w.nextResetAt, now)}`} />
          <Kv k="weekly reset" v={until(w.weekly?.resetAt, now)} />
          <Kv k="limit hits 24h" v={w.limitHits24h} tone={w.limitedUntil ? "text-[#ff7a6a]" : w.limitHits24h ? "text-[#e9ff70]" : ""} />
        </>
      )}
      <Kv k="snapshot age" v={ago(snap.at, now)} tone={live.live ? "" : "text-[#ff7a6a]"} />
    </Box>
  );
}

function ActivityBox({ adv }: { adv: Advanced }) {
  const pm = adv.tokens.perMinute;
  const total = pm.out.reduce((a, b) => a + b, 0);
  const peak = Math.max(0, ...pm.out);
  return (
    <Box title="Output tokens / min · 3h" right="green = tokens · blue = agents replying" className="md:col-span-2" testId="ops-term-activity">
      <Spark values={pm.out} color="#5fd27a" h={70} />
      <div className="mt-1" />
      <Spark values={pm.agents} color="#7ad7ff" h={30} />
      <div className="mt-0.5 flex justify-between gap-2 whitespace-nowrap text-[10px] text-[#3d8a52]">
        <span>{Number.isFinite(pm.from) ? hm(new Date(pm.from).toISOString()) : ""}</span>
        <span>
          {tokens(total)} out · peak {tokens(peak)}/min · max {Math.max(0, ...pm.agents)} agents
        </span>
        <span>now</span>
      </div>
    </Box>
  );
}

function AgentsBox({ adv, names, now }: { adv: Advanced; names: Map<string, string>; now: number }) {
  const rows = adv.agents.slice(0, 48);
  return (
    <Box title="Agents" right={`${adv.agents.filter((a) => a.status === "running").length} working · ${adv.agents.length} listed`} className="md:col-span-2 xl:row-span-2" testId="ops-term-agents">
      <div className="flex gap-1.5 whitespace-nowrap text-[#3d8a52]">
        <span className="shrink-0 w-[10px]" />
        <span className="shrink-0 w-[160px]">agent</span>
        <span className="shrink-0 w-[96px]">workflow</span>
        <span className="shrink-0 w-[68px]">model</span>
        <span className="shrink-0 w-[44px] text-right" title="working time">busy</span>
        <span className="shrink-0 w-[40px] text-right">tools</span>
        <span className="shrink-0 w-[44px] text-right">out</span>
        <span className="shrink-0 w-[44px] text-right">last</span>
        <span>last tool</span>
      </div>
      {rows.map((a, i) => {
        const [g, tone] = glyph(a.status);
        return (
          <div key={`${a.run}-${a.id}-${i}`} className="flex gap-1.5 whitespace-nowrap" title={`${a.status} · ${a.top.map(([n, k]) => `${n} ${k}`).join(", ")}`}>
            <span className={`shrink-0 w-[10px] ${tone}`}>{g}</span>
            <span className={`shrink-0 w-[160px] truncate ${a.status === "running" ? "text-[#c8ffd4]" : "text-[#9effb0]"}`}>{a.label || a.id}</span>
            <span className="shrink-0 w-[96px] truncate text-[#6fae80]">{names.get(a.run) ?? a.run}</span>
            <span className="shrink-0 w-[68px] truncate text-[#3d8a52]">{a.model.replace(/^claude-/, "")}</span>
            <span className="shrink-0 w-[44px] text-right text-[#c8ffd4]">{dur(a.elapsedSec).replace(" min", "m").replace(" h ", "h").replace(" s", "s")}</span>
            <span className="shrink-0 w-[40px] text-right text-[#9effb0]">{a.tools}</span>
            <span className="shrink-0 w-[44px] text-right text-[#e9ff70]">{tokens(a.tok[3])}</span>
            <span className="shrink-0 w-[44px] text-right text-[#6fae80]">{ago(a.lastAt, now).replace(" min", "m").replace(" s", "s").replace(" h ", "h")}</span>
            <span className="truncate text-[#7ad7ff]">{a.lastTool.replace(/^mcp__/, "") || "-"}</span>
          </div>
        );
      })}
      {!rows.length && <div className="text-[#3d8a52]">no agents yet</div>}
    </Box>
  );
}

function WorkflowsBox({ snap, now }: { snap: Snapshot; now: number }) {
  const wfs = arr<Workflow>(snap.workflows).slice(0, 100);
  const running = wfs.filter((w) => w.status === "running");
  const rest = wfs.filter((w) => w.status !== "running").slice(0, Math.max(0, 14 - running.length));
  return (
    <Box title="Workflows" right={`${running.length} running · ${wfs.length - running.length} finished`} testId="ops-term-workflows">
      {[...running, ...rest].map((w, i) => {
        const [g, tone] = glyph(str(w.status));
        return (
          <div key={`${str(w.id)}-${i}`} className="flex gap-2 whitespace-nowrap">
            <span className={`shrink-0 w-[10px] ${tone}`}>{g}</span>
            <span className="shrink-0 w-[38px] text-right text-[#c8ffd4]">
              {num(w.agentsDone)}/{num(w.agentsStarted)}
            </span>
            <span className="shrink-0 w-[40px] text-right text-[#e9ff70]">{tokens(num(w.outputTokens))}</span>
            <span className="shrink-0 w-[40px] text-right text-[#3d8a52]">{ago(w.lastActivityAt, now).replace(" min", "m").replace(" s", "s").replace(" h ", "h")}</span>
            <span className="truncate text-[#9effb0]">{str(w.name)}</span>
          </div>
        );
      })}
    </Box>
  );
}

function WindowsBox({ adv, now }: { adv: Advanced; now: number }) {
  const w = adv.windows;
  const p = windowProgress(adv, now);
  const [on, off] = blocks(p, 1, 20);
  return (
    <Box title="Usage windows" right={`${w.hours}h · resets ${w.resetsUtc.join(" ")} UTC`} testId="ops-term-windows">
      <div className="whitespace-nowrap">
        <span className="text-[#6fae80]">{utc(w.current?.start)} </span>
        <span className="text-[#5fd27a]">{on}</span>
        <span className="text-[#1f4a2b]">{off}</span>
        <span className="text-[#6fae80]"> {utc(w.current?.end)}</span>
      </div>
      <Kv k="out this window (tokens, not %)" v={tokens(num(w.current?.out))} tone="text-[#e9ff70]" />
      <Kv k={`out ${utc(w.previous?.start)}-${utc(w.previous?.end)}`} v={tokens(num(w.previous?.out))} />
      <Kv k="reset" v={until(w.nextResetAt, now)} />
      <Kv k="weekly reset" v={`${w.weekly?.resetAt ? new Date(time(w.weekly.resetAt)).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "-"} ${until(w.weekly?.resetAt, now)}`} />
      <Kv k="out since weekly reset" v={tokens(num(w.weekly?.out))} />
      {w.limitedUntil && <div className="text-[#ff7a6a]">LIMIT HIT · resets {utc(w.limitedUntil)} UTC {until(w.limitedUntil, now)}</div>}
      <div className="mt-1 text-[#6fae80]">limit hits ({w.limitHits24h} in 24h)</div>
      {w.lastHits.slice(0, 4).map((h, i) => (
        <div key={`${h.at}-${i}`} className="flex gap-2 whitespace-nowrap">
          <span className="text-[#3d8a52]">{utc(h.at)}</span>
          <span className="shrink-0 w-[70px] text-[#e9ff70]">{h.type.replace(/_/g, " ")}</span>
          <span className="text-[#6fae80]">{h.src}</span>
          <span className="text-[#9effb0]">→ {utc(h.resetsAt)}</span>
        </div>
      ))}
    </Box>
  );
}

function TokensBox({ adv }: { adv: Advanced }) {
  const t = adv.tokens;
  const max = Math.max(1, ...t.total);
  return (
    <Box title="Tokens" right="every reply counted once" testId="ops-term-tokens">
      {TOK_KINDS.map((k, i) => {
        const [on, off] = blocks(t.total[i], max, 12);
        return (
          <div key={k} className="flex gap-1.5 whitespace-nowrap">
            <span className="shrink-0 w-[78px] text-[#6fae80]">{k}</span>
            <span className={i === 3 ? "text-[#e9ff70]" : "text-[#5fd27a]"}>{on}</span>
            <span className="text-[#1f4a2b]">{off}</span>
            <span className="text-[#c8ffd4]">{pad(tokens(t.total[i]), 6)}</span>
          </div>
        );
      })}
      <div className="mt-1 text-[#6fae80]">output by source</div>
      <Kv k="workflow agents" v={tokens(t.bySource.workflows[3])} />
      <Kv k="subagents" v={tokens(t.bySource.subagents[3])} />
      <Kv k="lead session" v={tokens(t.bySource.lead[3])} />
      <div className="mt-1 text-[#6fae80]">by model</div>
      {t.byModel.map((m) => (
        <Kv key={m.model} k={`${m.model.replace(/^claude-/, "")} ×${m.agents}`} v={`${tokens(m.tok[3])} out`} />
      ))}
    </Box>
  );
}

function MachineBox({ snap, adv, now }: { snap: Snapshot; adv: Advanced | null; now: number }) {
  const m = adv?.machine;
  const o = snap.machine && typeof snap.machine === "object" ? snap.machine : ({} as Snapshot["machine"]);
  const cpus = m?.cpus ?? (num(o.cpus) || 1);
  const load = m?.load ?? [num(o.load1), 0, 0];
  const memTotal = m?.mem.totalMb ?? num(o.memTotalMb);
  const memAvail = m?.mem.availMb ?? num(o.memAvailMb);
  const diskTotal = m?.disk.totalGb ?? num(o.diskTotalGb);
  const diskAvail = m?.disk.availGb ?? num(o.diskAvailGb);
  return (
    <Box title="Machine" right={m ? `up ${dur(m.uptimeSec)} · ${m.procs.total} procs` : ""} testId="ops-term-machine">
      <Meter k="load" value={load[0]} max={cpus} right={`${load.map((x) => x.toFixed(1)).join(" ")} /${cpus}`} warn={load[0] > cpus} />
      <Meter k="mem" value={memTotal - memAvail} max={memTotal} right={`${mb(memAvail)} free`} warn={memAvail < 2048} />
      <Meter k="disk" value={diskTotal - diskAvail} max={diskTotal} right={`${diskAvail.toFixed(0)} GB free`} warn={diskAvail < 8} />
      {m && (
        <>
          <Kv k="page cache · swap" v={`${mb(m.mem.cachedMb)} · ${m.swap.totalMb ? mb(m.swap.totalMb - m.swap.freeMb) : "none"}`} />
          <Kv k="next-server · chrome" v={`${m.nextServers} · ${m.chrome}`} tone={m.nextServers > 4 ? "text-[#e9ff70]" : ""} />
          <Kv k={`worktrees (${m.worktrees?.count ?? 0})`} v={m.worktrees ? mb(m.worktrees.totalMb) : "-"} />
          <Kv k="scratchpad" v={m.scratchMb === null ? "-" : mb(m.scratchMb)} />
          <div className="mt-1 flex flex-wrap gap-x-1.5">
            <span className="text-[#6fae80]">slots</span>
            {m.slots.map((s) => (
              <span key={s.name} className={`whitespace-nowrap ${s.held ? "text-[#e9ff70]" : "text-[#3d8a52]"}`} title={s.held ? `${s.job || "?"} since ${hms(s.sinceAt)}` : "free"}>
                {s.name.replace("heavy", "h").replace("server", "s")}:{s.held ? `${s.job || "?"} ${ago(s.sinceAt, now).replace(" min", "m").replace(" s", "s")}` : "-"}
              </span>
            ))}
          </div>
          <div className="mt-1 text-[#6fae80]">memory by process</div>
          {m.top.slice(0, 8).map((p) => (
            <div key={p.name} className="flex gap-2 whitespace-nowrap">
              <span className="shrink-0 w-[120px] truncate text-[#9effb0]">{p.name}</span>
              <span className="shrink-0 w-[28px] text-right text-[#3d8a52]">×{p.count}</span>
              <span className="text-[#c8ffd4]">{pad(mb(p.rssMb), 8)}</span>
            </div>
          ))}
        </>
      )}
    </Box>
  );
}

function BranchesBox({ adv, now }: { adv: Advanced; now: number }) {
  const g = adv.git;
  return (
    <Box title="Branches vs production" right={g?.prod ? `${g.prod.sha} · fetched ${ago(g.at, now)} ago` : "not fetched"} className="md:col-span-2" testId="ops-term-branches">
      {(g?.branches ?? []).slice(0, 30).map((b) => {
        const url = repoUrl(`tree/${b.name.split("/").map(encodeURIComponent).join("/")}`);
        return (
          <div key={b.name} className="flex gap-2 whitespace-nowrap">
            <span className="shrink-0 w-[130px] truncate">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" className="text-[#7ad7ff] hover:underline">
                  {b.name}
                </a>
              ) : (
                b.name
              )}
            </span>
            <span className="shrink-0 w-[34px] text-right text-[#5fd27a]">+{b.ahead ?? "?"}</span>
            <span className={`shrink-0 w-[34px] text-right ${num(b.behind) > 10 ? "text-[#e9ff70]" : "text-[#3d8a52]"}`}>-{b.behind ?? "?"}</span>
            <span className="shrink-0 w-[40px] text-right text-[#6fae80]">{ago(b.at, now).replace(" min", "m").replace(" h ", "h").replace(" s", "s")}</span>
            <span className="truncate text-[#9effb0]">{b.subject}</span>
          </div>
        );
      })}
    </Box>
  );
}

const MERGE: Record<string, [string, string]> = {
  clean: ["clean", "text-[#5fd27a]"],
  unstable: ["unstable", "text-[#e9ff70]"],
  dirty: ["CONFLICT", "text-[#ff7a6a]"],
  blocked: ["blocked", "text-[#e9ff70]"],
  behind: ["behind", "text-[#e9ff70]"],
  draft: ["draft", "text-[#3d8a52]"],
  unknown: ["...", "text-[#3d8a52]"],
};

function PrsBox({ snap, adv }: { snap: Snapshot; adv: Advanced | null }) {
  const prs = arr<Pr>(snap.prs).slice(0, 100);
  const extra = new Map((adv?.prs ?? []).map((p) => [p.number, p]));
  return (
    <Box title="Pull requests" right={`${prs.length} open · checks · merge state`} className="md:col-span-2" testId="ops-term-prs">
      {prs.slice(0, 30).map((p, i) => {
        const x = extra.get(num(p.number));
        const c = p.checks && typeof p.checks === "object" ? p.checks : { passed: 0, failed: 0, pending: 0 };
        const url = safeUrl(p.url);
        const [m, mt] = x ? (own(MERGE, x.mergeState) ?? [x.mergeState, "text-[#3d8a52]"]) : ["", ""];
        return (
          <div key={`${num(p.number)}-${i}`} className="flex gap-2 whitespace-nowrap">
            <span className="shrink-0 w-[34px] text-right">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" className="text-[#7ad7ff] hover:underline">
                  #{num(p.number)}
                </a>
              ) : (
                `#${num(p.number)}`
              )}
            </span>
            <span className={`shrink-0 w-[64px] ${mt}`}>{p.draft ? "draft" : m}</span>
            <span className="shrink-0 w-[76px] text-[#9effb0]">
              {num(c.failed) > 0 ? <span className="text-[#ff7a6a]">✗{num(c.failed)} </span> : null}
              {num(c.pending) > 0 ? <span className="text-[#e9ff70]">…{num(c.pending)} </span> : null}
              <span className="text-[#5fd27a]">✓{num(c.passed)}</span>
            </span>
            <span className="shrink-0 w-[112px] text-right text-[#6fae80]">{x ? `${x.files}f +${x.additions} −${x.deletions}` : ""}</span>
            <span className="shrink-0 w-[110px] truncate text-[#3d8a52]">{str(p.branch)}</span>
            <span className="truncate text-[#9effb0]">{cut(str(p.title), 90)}</span>
          </div>
        );
      })}
    </Box>
  );
}

function EventsBox({ adv, names }: { adv: Advanced; names: Map<string, string> }) {
  return (
    <Box title="Events" right="journal · newest first" className="md:col-span-2" testId="ops-term-events">
      {adv.events.slice(0, 22).map((e, i) => (
        <div key={`${e.at}-${e.id}-${i}`} className="flex gap-2 whitespace-nowrap">
          <span className="text-[#3d8a52]">{hms(e.at)}</span>
          <span className={`shrink-0 w-[52px] ${e.type === "result" ? "text-[#e9ff70]" : "text-[#5fd27a]"}`}>{e.type === "result" ? "result" : "start"}</span>
          <span className="shrink-0 w-[170px] truncate text-[#9effb0]">{e.label}</span>
          <span className="shrink-0 w-[70px] truncate text-[#3d8a52]">{e.phase}</span>
          <span className="truncate text-[#6fae80]">{names.get(e.run) ?? e.run}</span>
        </div>
      ))}
    </Box>
  );
}

function CollectorBox({ adv, now }: { adv: Advanced; now: number }) {
  const c = adv.collector;
  if (!c) return null;
  return (
    <Box title="Collector" right={`run ${ago(c.at, now)} ago`} testId="ops-term-collector">
      <Kv k="run time" v={`${(c.ms / 1000).toFixed(1)} s${c.partial ? " (partial)" : ""}`} tone={c.ms > 60000 ? "text-[#ff7a6a]" : ""} />
      <Kv k="snapshot" v={`${Math.round(c.chars / 1000)}k / 400k chars`} />
      <Kv k="read · files · gh calls" v={`${c.readMb} MB · ${c.files} · ${c.gh}`} />
      <div className="mt-1 text-[#6fae80]">posts (last {c.posts.length})</div>
      <div className="whitespace-nowrap">
        {c.posts.map((p, i) => (
          <span key={`${p.at}-${i}`} className={p.code === 200 ? "text-[#5fd27a]" : "text-[#ff7a6a]"} title={`${p.at ?? ""} ${p.code}`}>
            ▮
          </span>
        ))}
        <span className="ml-1 text-[#3d8a52]">{c.posts.length ? `${c.posts[c.posts.length - 1].code} at ${hm(c.posts[c.posts.length - 1].at)}` : ""}</span>
      </div>
      {c.runs.length > 1 && (
        <>
          <div className="mt-1 text-[#6fae80]">run time, last {c.runs.length}</div>
          <Spark values={c.runs.map((r) => r.ms)} color="#e9ff70" h={22} />
        </>
      )}
      {c.errors.map((e, i) => (
        <div key={i} className="truncate text-[#ff7a6a]">
          ! {e}
        </div>
      ))}
    </Box>
  );
}

function NewsBox({ snap, now }: { snap: Snapshot; now: number }) {
  const notes = newest(arr<Snapshot["notes"][number]>(snap.notes)).slice(0, 8);
  const emails = newest(arr<Snapshot["emails"][number]>(snap.emails)).slice(0, 4);
  return (
    <Box title="News · reports" right={`${notes.length} notes · ${emails.length} emails`} testId="ops-term-news">
      {notes.map((n, i) => (
        <div key={`${str(n.at)}-${i}`} className="whitespace-normal leading-snug">
          <span className="text-[#3d8a52]">{ago(n.at, now).replace(" min", "m").replace(" h ", "h")} </span>
          <span className="text-[#9effb0]">{str(n.text)}</span>
        </div>
      ))}
      {emails.map((e, i) => (
        <div key={`e${str(e.at)}-${i}`} className="flex gap-2 whitespace-nowrap">
          <span className="text-[#7ad7ff]">✉</span>
          <span className="truncate text-[#c8ffd4]">{str(e.subject)}</span>
        </div>
      ))}
    </Box>
  );
}

export function OpsTerminal() {
  const { snap, updatedAt, err, skewMs, load, fetchedAt } = useOps();
  const now = useNow(1000);
  const serverNow = now + skewMs;
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/owner/ops");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  const live = snap ? liveness(snap, updatedAt, serverNow) : { live: false, frozen: false, label: "Loading" };
  // Normalised once per snapshot: the clock re-renders this every second.
  const adv = useMemo(() => (snap ? readAdvanced(snap.advanced) : null), [snap]);
  const names = useMemo(() => (snap ? workflowNames(snap, adv) : new Map<string, string>()), [snap, adv]);
  const clock = new Date(now).toLocaleTimeString([], { hour12: false });
  const sinceFetch = fetchedAt ? Math.max(0, Math.round((now - fetchedAt) / 1000)) : null;
  return (
    <div className="min-h-dvh overflow-x-clip bg-[#030604] p-2 font-mono text-[#9effb0] selection:bg-[#1d3b25]" data-testid="ops-terminal">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 border border-[#1d3b25] bg-[#0b1710] px-3 py-1.5 text-[12px]">
        <span className="text-[#5fd27a]">
          owner@unspool<span className="text-[#c8ffd4]">:~$</span> agents --live
        </span>
        <span className={live.live ? "text-[#5fd27a]" : "text-[#ff7a6a]"}>
          {live.live ? "●" : "○"} {live.label.toLowerCase()} · pushed {ago(updatedAt, serverNow)} ago
        </span>
        <nav className="flex gap-3" aria-label="Views">
          <Link href="/owner/ops" className="text-[#7ad7ff] hover:underline">
            overview
          </Link>
          <Link href="/owner/ops?view=advanced" className="text-[#7ad7ff] hover:underline">
            advanced
          </Link>
          <span className="text-[#c8ffd4]" aria-current="page">
            terminal
          </span>
        </nav>
        {/* The server's second and the browser's never match: the clock alone may differ at hydration. */}
        <span className="ml-auto text-[18px] font-bold tabular-nums text-[#c8ffd4]" suppressHydrationWarning>
          {clock}
        </span>
        <button type="button" onClick={() => void load()} className="text-[#6fae80] hover:text-[#c8ffd4]">
          refresh ({sinceFetch ?? "-"}s ago · every 15s)
        </button>
        <Link href="/owner" className="border border-[#1d3b25] px-2 py-0.5 text-[#c8ffd4] hover:border-[#5fd27a]">
          owner panel
        </Link>
      </div>
      {err && (
        <div role="alert" className="mb-2 text-[12px] text-[#ff7a6a]">
          {err}
        </div>
      )}
      {!snap ? (
        <div className="text-[12px] text-[#3d8a52]">{err ? "waiting for the board" : "loading"}</div>
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-flow-row-dense xl:grid-cols-4">
          <OpsGuard name="status" terminal>
            <StatusBox snap={snap} adv={adv} now={serverNow} live={live} />
          </OpsGuard>
          {adv ? (
            <>
              <OpsGuard name="activity" terminal>
                <ActivityBox adv={adv} />
              </OpsGuard>
              <OpsGuard name="windows" terminal>
                <WindowsBox adv={adv} now={serverNow} />
              </OpsGuard>
              <OpsGuard name="agents" terminal>
                <AgentsBox adv={adv} names={names} now={serverNow} />
              </OpsGuard>
              <OpsGuard name="tokens" terminal>
                <TokensBox adv={adv} />
              </OpsGuard>
            </>
          ) : (
            <Box title="Advanced" className="md:col-span-3">
              <div className="text-[#3d8a52]">the collector doesn&apos;t send the advanced data yet: overview only</div>
            </Box>
          )}
          <OpsGuard name="workflows" terminal>
            <WorkflowsBox snap={snap} now={serverNow} />
          </OpsGuard>
          <OpsGuard name="machine" terminal>
            <MachineBox snap={snap} adv={adv} now={serverNow} />
          </OpsGuard>
          {adv && (
            <OpsGuard name="branches" terminal>
              <BranchesBox adv={adv} now={serverNow} />
            </OpsGuard>
          )}
          <OpsGuard name="pull requests" terminal>
            <PrsBox snap={snap} adv={adv} />
          </OpsGuard>
          {adv && (
            <>
              <OpsGuard name="events" terminal>
                <EventsBox adv={adv} names={names} />
              </OpsGuard>
              <OpsGuard name="collector" terminal>
                <CollectorBox adv={adv} now={serverNow} />
              </OpsGuard>
            </>
          )}
          <OpsGuard name="news" terminal>
            <NewsBox snap={snap} now={serverNow} />
          </OpsGuard>
          {adv?.autoResume && (
            <Box title="Auto-resume" className="md:col-span-2" testId="ops-term-auto-resume">
              <div className="whitespace-normal text-[#e9ff70]">{adv.autoResume.line}</div>
              {adv.autoResume.steps.map((s, i) => (
                <div key={i} className="mt-0.5 whitespace-normal leading-snug text-[#6fae80]">
                  {s}
                </div>
              ))}
            </Box>
          )}
        </div>
      )}
    </div>
  );
}
