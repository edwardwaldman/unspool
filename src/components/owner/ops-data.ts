import { useCallback, useEffect, useRef, useState } from "react";

// Data for the owner's live "Agents" board (/owner/ops), shared by its three views: Overview (ops-board.tsx),
// Advanced (ops-advanced.tsx) and Terminal (ops-terminal.tsx). The agents' machine pushes a snapshot about once a
// minute (POST /api/owner/ops); the board reads it every 15 s while it's on screen. The snapshot is stored as sent,
// so every field is treated as untrusted here: lists keep plain objects only, numbers and strings are checked, lists
// are capped, and only https links to this repo on GitHub and to the site itself are ever clickable.

export type Agent = { label: string; phase: string; since: string | null; outputTokens: number };
export type Workflow = {
  id: string;
  name: string;
  description: string;
  /** "stopped": finished with agents that never returned a result (cut off by a usage limit, say). */
  status: "running" | "done" | "failed" | "stopped";
  startedAt: string | null;
  lastActivityAt: string | null;
  agentsStarted: number;
  agentsDone: number;
  running: Agent[];
  outputTokens: number;
  links: { label: string; url: string }[];
};
export type Pr = {
  number: number;
  title: string;
  branch: string;
  url: string;
  updatedAt: string;
  draft: boolean;
  checks: { passed: number; failed: number; pending: number };
  preview: { state: string; url: string | null } | null;
};
export type Stamped = { at: string };
export type Snapshot = {
  v: 1;
  at: string;
  machine: { load1: number; cpus: number; memAvailMb: number; memTotalMb: number; diskAvailGb: number; diskTotalGb: number };
  totals: { workflowsRunning: number; workflowsDone: number; agentsRunning: number; agentsDone: number; outputTokens: number; outputTokensLastHour: number; prsOpen: number };
  workflows: Workflow[];
  prs: Pr[];
  emails: (Stamped & { subject: string })[];
  notes: (Stamped & { text: string })[];
  history: (Stamped & { agentsRunning: number; outputTokens: number })[];
  /** Optional (collector v2): read it only through readAdvanced(). */
  advanced?: unknown;
};

export const LIVE_MS = 150_000;
export const FROZEN_MS = 10 * 60_000;
export const POLL_MS = 15_000;

/** Plain objects only: a null or a primitive in a list would throw in render and blank the page. */
export const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x.filter((v) => v !== null && typeof v === "object" && !Array.isArray(v)) as T[]) : []);
export const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
export const str = (x: unknown) => (typeof x === "string" ? x : "");
export const time = (x: unknown) => (typeof x === "string" ? Date.parse(x) : NaN);
export const newest = <T extends Stamped>(xs: T[]) => [...xs].sort((a, b) => (time(b.at) || 0) - (time(a.at) || 0));
const obj = (x: unknown): Record<string, unknown> => (x !== null && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const nums = (x: unknown, max: number) => (Array.isArray(x) ? x.slice(0, max).map(num) : []);
const isoOrNull = (x: unknown) => (typeof x === "string" && Number.isFinite(Date.parse(x)) ? x : null);
const numOrNull = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
/**
 * A lookup table's own entry for a string from the snapshot, never one inherited from Object.prototype: a status of
 * "constructor" or "toString" would otherwise return a function, and destructuring it would throw in render.
 */
export const own = <V,>(table: Record<string, V>, key: string): V | undefined => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined);

/** Only https links to this repo on GitHub and to the site itself. Never *.vercel.app: anyone can deploy there. */
export function safeUrl(u: unknown): string | null {
  if (typeof u !== "string") return null;
  try {
    const url = new URL(u);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const h = url.hostname;
    const p = url.pathname;
    if (h === "github.com" && (p === "/edwardwaldman/unspool" || p.startsWith("/edwardwaldman/unspool/"))) return url.href;
    if (h === "www.unspool.cc" || h === "unspool.cc") return url.href;
    return null;
  } catch {
    return null;
  }
}

export const ago = (iso: unknown, now: number) => {
  const t = time(iso);
  if (!Number.isFinite(t)) return "–";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
};
export const tokens = (n: number) => (n >= 999_500_000 ? `${(n / 1e9).toFixed(1)}B` : n >= 999_500 ? `${(n / 1e6).toFixed(1)}M` : n >= 999.5 ? `${Math.round(n / 1e3)}k` : String(Math.round(n)));
export const stamp = (iso: unknown, now: number) => {
  const t = time(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  const today = new Date(now).toDateString() === d.toDateString();
  return d.toLocaleString([], today ? { hour: "numeric", minute: "2-digit" } : { weekday: "short", hour: "numeric", minute: "2-digit" });
};
/** 3725 -> "1 h 2 min", 125 -> "2 min", 42 -> "42 s". */
export const dur = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
};
/** Time until an instant, "in 3 h 12 min" (or "now" once passed). */
export const until = (iso: unknown, now: number) => {
  const t = time(iso);
  if (!Number.isFinite(t)) return "–";
  return t <= now ? "now" : `in ${dur((t - now) / 1000)}`;
};
/** "14:05" in UTC, for the usage windows (they are scheduled in UTC). */
export const utc = (iso: unknown) => {
  const t = time(iso);
  return Number.isFinite(t) ? new Date(t).toISOString().slice(11, 16) : "–";
};
export const mb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)} GB` : `${Math.round(n)} MB`);

export function useOps() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** Server clock minus this device's, from the response's Date header, so "Live" doesn't depend on the device clock. */
  const [skewMs, setSkewMs] = useState(0);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const res = await fetch("/api/owner/ops", { cache: "no-store" });
      if (res.status === 404 || res.status === 403) {
        // Signed out or locked while the page was open: back to the Face ID door, as the owner panel does.
        window.location.replace("/owner/unlock");
        return;
      }
      const body = (await res.json().catch(() => null)) as { payload?: unknown; updatedAt?: string | null; error?: string } | null;
      if (mine !== seq.current) return; // a newer request already answered
      if (!res.ok || !body || typeof body !== "object" || !("updatedAt" in body)) {
        setErr(`${body?.error ?? `Couldn't load the board (${res.status})`}. Retrying…`);
        return;
      }
      const server = Date.parse(res.headers.get("date") ?? "");
      if (Number.isFinite(server)) setSkewMs(server - Date.now());
      setErr(null);
      setLoaded(true);
      setFetchedAt(Date.now());
      const p = body.payload as Snapshot | null;
      setSnap(p && typeof p === "object" && p.v === 1 ? p : null);
      setUpdatedAt(typeof body.updatedAt === "string" ? body.updatedAt : null);
    } catch {
      if (mine === seq.current) setErr("Couldn't reach the site. Retrying…");
    }
  }, []);
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [load]);
  return { snap, updatedAt, loaded, err, skewMs, load, fetchedAt };
}

export function useNow(everyMs = 5000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** "Live" when the last push is under 2.5 min old and the snapshot itself under 10 min. */
export function liveness(snap: Snapshot, updatedAt: string | null, serverNow: number) {
  const age = updatedAt ? serverNow - time(updatedAt) : Infinity;
  const frozen = serverNow - time(snap.at) > FROZEN_MS;
  const live = age < LIVE_MS && !frozen;
  return { live, frozen, label: live ? "Live" : frozen ? "Snapshot is old" : "Not updating" };
}

// ---- the "advanced" part (collector v2), normalised once: every field checked, every list capped

/** input, cache write, cache read, output */
export type Tok = [number, number, number, number];
export const TOK_KINDS = ["input", "cache write", "cache read", "output"] as const;
export type AdvAgent = {
  run: string;
  id: string;
  label: string;
  phase: string;
  model: string;
  status: string;
  startedAt: string | null;
  sinceAt: string | null;
  lastAt: string | null;
  /** Working time: gaps of over 30 min (waiting for a usage window) are left out. */
  elapsedSec: number;
  msgs: number;
  tools: number;
  top: [string, number][];
  lastTool: string;
  tok: Tok;
  kb: number;
  limitHits: number;
};
export type AdvWorkflow = { run: string; name: string; status: string; agents: number; running: number; waiting: number; done: number; superseded: number; stopped: number; toolUses: number; startedAt: string | null; lastAt: string | null; tok: Tok };
export type AdvModel = { model: string; agents: number; msgs: number; tok: Tok };
export type AdvWindow = { start: string | null; end: string | null; out: number };
export type AdvHit = { at: string | null; type: string; resetsAt: string | null; src: string };
export type AdvSlot = { name: string; pool: string; held: boolean; job: string; sinceAt: string | null };
export type AdvBranch = { name: string; sha: string; ahead: number | null; behind: number | null; at: string | null; subject: string };
export type AdvCheck = { name: string; status: string; kind: string; secs: number | null };
export type AdvPr = { number: number; branch: string; sha: string; draft: boolean; mergeable: boolean | null; mergeState: string; files: number; additions: number; deletions: number; commits: number; checks: AdvCheck[]; checkedAt: string | null };
export type AdvEvent = { at: string | null; run: string; type: string; label: string; phase: string; id: string };
export type Advanced = {
  agents: AdvAgent[];
  tokens: {
    total: Tok;
    bySource: { workflows: Tok; subagents: Tok; lead: Tok };
    byModel: AdvModel[];
    byWorkflow: AdvWorkflow[];
    perMinute: { from: number; stepSec: number; out: number[]; agents: number[] };
  };
  windows: {
    hours: number;
    resetsUtc: string[];
    current: AdvWindow | null;
    previous: AdvWindow | null;
    nextResetAt: string | null;
    weekly: { resetAt: string | null; since: string | null; out: number } | null;
    limitHits24h: number;
    limitedUntil: string | null;
    lastHits: AdvHit[];
    note: string;
  };
  machine: {
    load: [number, number, number];
    cpus: number;
    procs: { running: number; total: number };
    uptimeSec: number;
    mem: { totalMb: number; availMb: number; cachedMb: number; freeMb: number };
    swap: { totalMb: number; freeMb: number };
    disk: { totalGb: number; availGb: number };
    top: { name: string; rssMb: number; count: number }[];
    slots: AdvSlot[];
    nextServers: number;
    chrome: number;
    worktrees: { count: number; totalMb: number; items: { name: string; mb: number }[]; at: string | null } | null;
    scratchMb: number | null;
  };
  git: { at: string | null; prod: { branch: string; sha: string; at: string | null; subject: string } | null; branches: AdvBranch[] } | null;
  prs: AdvPr[];
  events: AdvEvent[];
  autoResume: { line: string; steps: string[] } | null;
  collector: { at: string | null; ms: number; chars: number; partial: boolean; readMb: number; files: number; gh: number; errors: string[]; posts: { at: string | null; code: number }[]; runs: { at: string | null; ms: number; chars: number }[] } | null;
};

const tok = (x: unknown): Tok => {
  const a = nums(x, 4);
  return [a[0] ?? 0, a[1] ?? 0, a[2] ?? 0, a[3] ?? 0];
};
const win = (x: unknown): AdvWindow | null => {
  const o = obj(x);
  return "start" in o || "out" in o ? { start: isoOrNull(o.start), end: isoOrNull(o.end), out: num(o.out) } : null;
};

/** The snapshot's "advanced" object, checked field by field; null when the collector doesn't send one (yet). */
export function readAdvanced(raw: unknown): Advanced | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  try {
    const a = obj(raw);
    const t = obj(a.tokens);
    const src = obj(t.bySource);
    const pm = obj(t.perMinute);
    const w = obj(a.windows);
    const m = obj(a.machine);
    const g = a.git === null || typeof a.git !== "object" ? null : obj(a.git);
    const c = a.collector === null || typeof a.collector !== "object" ? null : obj(a.collector);
    const ar = a.autoResume === null || typeof a.autoResume !== "object" ? null : obj(a.autoResume);
    const wt = m.worktrees === null || typeof m.worktrees !== "object" ? null : obj(m.worktrees);
    const prod = g && g.prod && typeof g.prod === "object" ? obj(g.prod) : null;
    const weekly = w.weekly && typeof w.weekly === "object" ? obj(w.weekly) : null;
    const load = nums(m.load, 3);
    return {
      agents: arr<Record<string, unknown>>(a.agents)
        .slice(0, 150)
        .map((x) => ({
          run: str(x.run).slice(0, 40),
          id: str(x.id).slice(0, 16),
          label: str(x.label).slice(0, 120),
          phase: str(x.phase).slice(0, 40),
          model: str(x.model).slice(0, 48),
          status: str(x.status).slice(0, 16),
          startedAt: isoOrNull(x.startedAt),
          sinceAt: isoOrNull(x.sinceAt),
          lastAt: isoOrNull(x.lastAt),
          elapsedSec: num(x.elapsedSec),
          msgs: num(x.msgs),
          tools: num(x.tools),
          top: (Array.isArray(x.top) ? x.top : [])
            .filter((p): p is [string, number] => Array.isArray(p) && typeof p[0] === "string" && typeof p[1] === "number")
            .slice(0, 8)
            .map(([n, k]) => [n.slice(0, 64), num(k)] as [string, number]),
          lastTool: str(x.lastTool).slice(0, 64),
          tok: tok(x.tok),
          kb: num(x.kb),
          limitHits: num(x.limitHits),
        })),
      tokens: {
        total: tok(t.total),
        bySource: { workflows: tok(src.workflows), subagents: tok(src.subagents), lead: tok(src.lead) },
        byModel: arr<Record<string, unknown>>(t.byModel)
          .slice(0, 10)
          .map((x) => ({ model: str(x.model).slice(0, 48), agents: num(x.agents), msgs: num(x.msgs), tok: tok(x.tok) })),
        byWorkflow: arr<Record<string, unknown>>(t.byWorkflow)
          .slice(0, 60)
          .map((x) => ({
            run: str(x.run).slice(0, 40),
            name: str(x.name).slice(0, 120),
            status: str(x.status).slice(0, 16),
            agents: num(x.agents),
            running: num(x.running),
            waiting: num(x.waiting),
            done: num(x.done),
            superseded: num(x.superseded),
            stopped: num(x.stopped),
            toolUses: num(x.toolUses),
            startedAt: isoOrNull(x.startedAt),
            lastAt: isoOrNull(x.lastAt),
            tok: tok(x.tok),
          })),
        perMinute: { from: time(pm.from), stepSec: num(pm.stepSec) || 60, out: nums(pm.out, 240), agents: nums(pm.agents, 240) },
      },
      windows: {
        hours: num(w.hours) || 5,
        resetsUtc: (Array.isArray(w.resetsUtc) ? w.resetsUtc : []).filter((x): x is string => typeof x === "string").slice(0, 8).map((x) => x.slice(0, 8)),
        current: win(w.current),
        previous: win(w.previous),
        nextResetAt: isoOrNull(w.nextResetAt),
        weekly: weekly ? { resetAt: isoOrNull(weekly.resetAt), since: isoOrNull(weekly.since), out: num(weekly.out) } : null,
        limitHits24h: num(w.limitHits24h),
        limitedUntil: isoOrNull(w.limitedUntil),
        lastHits: arr<Record<string, unknown>>(w.lastHits)
          .slice(0, 10)
          .map((x) => ({ at: isoOrNull(x.at), type: str(x.type).slice(0, 24), resetsAt: isoOrNull(x.resetsAt), src: str(x.src).slice(0, 16) })),
        note: str(w.note).slice(0, 300),
      },
      machine: {
        load: [load[0] ?? 0, load[1] ?? 0, load[2] ?? 0],
        cpus: num(m.cpus) || 1,
        procs: { running: num(obj(m.procs).running), total: num(obj(m.procs).total) },
        uptimeSec: num(m.uptimeSec),
        mem: { totalMb: num(obj(m.mem).totalMb), availMb: num(obj(m.mem).availMb), cachedMb: num(obj(m.mem).cachedMb), freeMb: num(obj(m.mem).freeMb) },
        swap: { totalMb: num(obj(m.swap).totalMb), freeMb: num(obj(m.swap).freeMb) },
        disk: { totalGb: num(obj(m.disk).totalGb), availGb: num(obj(m.disk).availGb) },
        top: arr<Record<string, unknown>>(m.top)
          .slice(0, 12)
          .map((x) => ({ name: str(x.name).slice(0, 24), rssMb: num(x.rssMb), count: num(x.count) })),
        slots: arr<Record<string, unknown>>(m.slots)
          .slice(0, 12)
          .map((x) => ({ name: str(x.name).slice(0, 16), pool: str(x.pool).slice(0, 16), held: x.held === true, job: str(x.job).slice(0, 24), sinceAt: isoOrNull(x.sinceAt) })),
        nextServers: num(m.nextServers),
        chrome: num(m.chrome),
        worktrees: wt
          ? {
              count: num(wt.count),
              totalMb: num(wt.totalMb),
              items: arr<Record<string, unknown>>(wt.items)
                .slice(0, 60)
                .map((x) => ({ name: str(x.name).slice(0, 40), mb: num(x.mb) })),
              at: isoOrNull(wt.at),
            }
          : null,
        scratchMb: numOrNull(m.scratchMb),
      },
      git: g
        ? {
            at: isoOrNull(g.at),
            prod: prod ? { branch: str(prod.branch).slice(0, 60), sha: str(prod.sha).slice(0, 12), at: isoOrNull(prod.at), subject: str(prod.subject).slice(0, 120) } : null,
            branches: arr<Record<string, unknown>>(g.branches)
              .slice(0, 100)
              .map((x) => ({ name: str(x.name).slice(0, 60), sha: str(x.sha).slice(0, 12), ahead: numOrNull(x.ahead), behind: numOrNull(x.behind), at: isoOrNull(x.at), subject: str(x.subject).slice(0, 120) })),
          }
        : null,
      prs: arr<Record<string, unknown>>(a.prs)
        .slice(0, 100)
        .map((x) => ({
          number: num(x.number),
          branch: str(x.branch).slice(0, 60),
          sha: str(x.sha).slice(0, 12),
          draft: x.draft === true,
          mergeable: typeof x.mergeable === "boolean" ? x.mergeable : null,
          mergeState: str(x.mergeState).slice(0, 24) || "unknown",
          files: num(x.files),
          additions: num(x.additions),
          deletions: num(x.deletions),
          commits: num(x.commits),
          checks: arr<Record<string, unknown>>(x.checks)
            .slice(0, 20)
            .map((k) => ({ name: str(k.name).slice(0, 60), status: str(k.status).slice(0, 24), kind: str(k.kind).slice(0, 12), secs: numOrNull(k.secs) })),
          checkedAt: isoOrNull(x.checkedAt),
        })),
      events: arr<Record<string, unknown>>(a.events)
        .slice(0, 100)
        .map((x) => ({ at: isoOrNull(x.at), run: str(x.run).slice(0, 40), type: str(x.type).slice(0, 16), label: str(x.label).slice(0, 120), phase: str(x.phase).slice(0, 40), id: str(x.id).slice(0, 16) })),
      autoResume:
        ar && (typeof ar.line === "string" || Array.isArray(ar.steps))
          ? {
              line: str(ar.line).slice(0, 400),
              steps: (Array.isArray(ar.steps) ? ar.steps : []).filter((x): x is string => typeof x === "string").slice(0, 8).map((x) => x.slice(0, 600)),
            }
          : null,
      collector: c
        ? {
            at: isoOrNull(c.at),
            ms: num(c.ms),
            chars: num(c.chars),
            partial: c.partial === true,
            readMb: num(c.readMb),
            files: num(c.files),
            gh: num(c.gh),
            errors: (Array.isArray(c.errors) ? c.errors : []).filter((x): x is string => typeof x === "string").slice(0, 20).map((x) => x.slice(0, 120)),
            posts: arr<Record<string, unknown>>(c.posts)
              .slice(-30)
              .map((x) => ({ at: isoOrNull(x.at), code: num(x.code) })),
            runs: arr<Record<string, unknown>>(c.runs)
              .slice(-40)
              .map((x) => ({ at: isoOrNull(x.at), ms: num(x.ms), chars: num(x.chars) })),
          }
        : null,
    };
  } catch {
    return null;
  }
}

/** Workflow names by run id, from the overview list (the advanced lists carry run ids only). */
export function workflowNames(snap: Snapshot, adv: Advanced | null) {
  const names = new Map<string, string>();
  for (const w of arr<Workflow>(snap.workflows)) if (typeof w.id === "string") names.set(w.id, str(w.name));
  for (const w of adv?.tokens.byWorkflow ?? []) if (!names.has(w.run)) names.set(w.run, w.name);
  names.set("lead", "lead session");
  names.set("subagent", "standalone subagent");
  return names;
}

/** Usage window progress: how far through the current 5-hour window we are, 0..1. */
export function windowProgress(adv: Advanced, now: number) {
  const s = time(adv.windows.current?.start);
  const e = time(adv.windows.current?.end);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 0;
  return Math.min(1, Math.max(0, (now - s) / (e - s)));
}

export const repoUrl = (path: string) => safeUrl(`https://github.com/edwardwaldman/unspool/${path}`);
