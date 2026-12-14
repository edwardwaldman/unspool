"use client";

import { useEffect, useState } from "react";
import type { Account, Arrival, Data, DeviceCounts, Doc, VideoRow, Visit } from "./owner-panel";
import { pct, sec, useSpeed } from "./speed-data";
import { money, rate, useExperimentResults } from "./experiments-data";

// The owner panel as one screen on a desktop: every section packed into a terminal-style grid, no page scroll, a live
// clock, and a refresh every minute. Opened from the panel's "Terminal" button; Esc or "exit" goes back.

const NAME: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", facebook: "Facebook", linkedin: "LinkedIn", twitter: "X" };
const mask = (e: string) => e.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2");
const pad = (s: string | number, n: number) => String(s).padStart(n, " ");
const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
const mdhm = (iso: string) => `${new Date(iso).toLocaleDateString(undefined, { month: "2-digit", day: "2-digit" })} ${hhmm(iso)}`;
const stay = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)}s` : `${Math.round(ms / 60_000)}m`);

/** A full-width row of thin bars for a series (the tallest fills the height). */
function Spark({ values, color, h = 30 }: { values: number[]; color: string; h?: number }) {
  const max = Math.max(1, ...values);
  const n = values.length;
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

function Box({ title, right, className = "", children }: { title: string; right?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex min-h-0 min-w-0 flex-col overflow-hidden border border-[#1d3b25] bg-[#060b08] ${className}`}>
      <div className="flex shrink-0 items-center justify-between border-b border-[#1d3b25] bg-[#0b1710] px-2 py-0.5 text-[10.5px] uppercase tracking-[0.12em] text-[#5fd27a]">
        <span>[ {title} ]</span>
        {right && <span className="normal-case tracking-normal text-[#3d8a52]">{right}</span>}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-2 py-1 text-[11.5px] leading-[1.45]">{children}</div>
    </section>
  );
}

/** "label ......... value" */
function Kv({ k, v, tone = "" }: { k: string; v: string | number; tone?: string }) {
  return (
    <div className="flex gap-1 whitespace-nowrap">
      <span className="text-[#6fae80]">{k}</span>
      <span className="min-w-0 flex-1 overflow-hidden text-[#1f4a2b]">{"·".repeat(60)}</span>
      <span className={tone || "text-[#c8ffd4]"}>{v}</span>
    </div>
  );
}

function Bars({ rows }: { rows: [string, number][] }) {
  const total = rows.reduce((t, [, n]) => t + n, 0) || 1;
  return (
    <>
      {rows.slice(0, 5).map(([label, n]) => {
        const w = Math.round((n / total) * 14);
        return (
          <div key={label} className="flex gap-1.5 whitespace-nowrap">
            <span className="w-[86px] truncate text-[#6fae80]">{label}</span>
            <span className="text-[#5fd27a]">{"█".repeat(w)}</span>
            <span className="text-[#1f4a2b]">{"░".repeat(14 - w)}</span>
            <span className="text-[#c8ffd4]">{pad(n, 4)}</span>
            <span className="text-[#3d8a52]">{pad(Math.round((n / total) * 100), 3)}%</span>
          </div>
        );
      })}
    </>
  );
}

/** Green at or under the goal, yellow up to 1.5x, red past it. */
const speedTone = (ms: number | null, target: number) => (ms === null ? "text-[#3d8a52]" : ms <= target ? "text-[#5fd27a]" : ms <= target * 1.5 ? "text-[#e9ff70]" : "text-[#ff7a6a]");

type Range = 1 | 7 | 30;
const RANGES: Range[] = [1, 7, 30];

export function TerminalView({ data, onExit, onRefresh }: { data: Data; onExit: () => void; onRefresh: () => Promise<void> | void }) {
  const [now, setNow] = useState(() => Date.now());
  // The time window every panel uses: 1 day (by hour), 7 or 30 days (by day). Remembered in this browser.
  const [range, setRangeState] = useState<Range>(() => {
    try {
      const r = Number(window.localStorage.getItem("unspool_terminal_range"));
      return r === 1 || r === 7 || r === 30 ? r : 1;
    } catch {
      return 1;
    }
  });
  const setRange = (r: Range) => {
    setRangeState(r);
    try {
      window.localStorage.setItem("unspool_terminal_range", String(r));
    } catch {
      // storage blocked: not remembered
    }
  };
  const [refreshedAt, setRefreshedAt] = useState(() => Date.now());
  // Reel 1's speed for the same window, live: refetched every 10 s so each upload shows as it's made (owner, Dec 13).
  const [speedTick, setSpeedTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setSpeedTick((n) => n + 1), 10_000);
    return () => window.clearInterval(t);
  }, []);
  const { s: speed } = useSpeed(range, refreshedAt + speedTick);
  // The A/B tests, refreshed with the rest of the page.
  const { d: exps } = useExperimentResults(refreshedAt);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);
  // Fresh numbers every minute while it's open.
  useEffect(() => {
    const t = window.setInterval(() => {
      void Promise.resolve(onRefresh()).then(() => setRefreshedAt(Date.now()));
    }, 60_000);
    return () => window.clearInterval(t);
  }, [onRefresh]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
      // 1, 7 and 3 switch the window (1 day, 7 days, 30 days)
      else if (e.key === "1") setRangeState(1);
      else if (e.key === "7") setRangeState(7);
      else if (e.key === "3") setRangeState(30);
    };
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = before;
    };
  }, [onExit]);

  const today = dayOf(new Date(now).toISOString());
  const others: Account[] = data.accounts.filter((a) => !a.owner);
  const signupsToday = others.filter((a) => a.joined && dayOf(a.joined) === today).length;
  const daily = data.daily ?? [];
  const visitorsToday = daily.find((d) => d.day === today)?.visitors ?? 0;
  const last30 = Array.from({ length: 30 }, (_, i) => dayOf(new Date(now - (29 - i) * 864e5).toISOString()));
  const byDay = new Map(daily.map((d) => [d.day, d.visitors]));
  const signupByDay = new Map<string, number>();
  for (const a of others) if (a.joined) signupByDay.set(dayOf(a.joined), (signupByDay.get(dayOf(a.joined)) ?? 0) + 1);
  const hourKeys = Array.from({ length: 24 }, (_, i) => new Date(Math.floor((now - (23 - i) * 3600e3) / 3600e3) * 3600e3).toISOString());
  const byHour = new Map((data.hourly ?? []).map((h) => [h.hour, h.visitors]));
  const hourVals = hourKeys.map((k) => byHour.get(k) ?? 0);
  const signupHourVals = hourKeys.map((k) => others.filter((a) => a.joined && Date.parse(a.joined) >= Date.parse(k) && Date.parse(a.joined) < Date.parse(k) + 3600e3).length);

  const cutoff = now - range * 864e5;
  const inRange = (iso: string) => Date.parse(iso) >= cutoff;
  const label = range === 1 ? "24h" : `${range}d`;
  const visitorsRange = range === 1 ? hourVals.reduce((a, b) => a + b, 0) : last30.slice(-range).reduce((t, d) => t + (byDay.get(d) ?? 0), 0);
  const signupsRange = others.filter((a) => a.joined && inRange(a.joined)).length;
  const trafficV = range === 1 ? hourVals : last30.slice(-range).map((d) => byDay.get(d) ?? 0);
  const trafficS = range === 1 ? signupHourVals : last30.slice(-range).map((d) => signupByDay.get(d) ?? 0);
  const trafficFrom = range === 1 ? hhmm(hourKeys[0]) : last30[30 - range].slice(5);
  const ext = data.visits.external;
  const recent: Visit[] = (ext?.recent ?? []).filter((v) => inRange(v.at));
  const arrivals: Arrival[] = (data.arrivals ?? []).filter((a) => inRange(a.at));
  const newestSignups = [...others].filter((a) => a.joined && inRange(a.joined)).sort((a, b) => b.joined.localeCompare(a.joined)).slice(0, 13);
  const videos: VideoRow[] = (data.social?.videos ?? []).filter((v) => v.source === "autoposter");
  const upcoming = videos.filter((v) => v.status === "upcoming" || v.status === "scheduled").sort((a, b) => a.at.localeCompare(b.at));
  const posted = videos.filter((v) => v.status === "posted" && inRange(v.at));
  const failedPosts = videos.filter((v) => !["posted", "upcoming", "scheduled", "due"].includes(v.status));
  // Devices and upload starts come in 1, 7 and 90 day buckets: the 30 day view shows the 90 day one (labelled so).
  const dev: DeviceCounts | undefined = range === 1 ? data.devices?.last1 ?? data.devices?.last7 : range === 7 ? data.devices?.last7 : data.devices?.last90;
  const starts = range === 1 ? data.starts?.last1 ?? data.starts?.last7 : range === 7 ? data.starts?.last7 : data.starts?.last90;
  const bucket = range === 30 ? "90d" : label;
  const docs: Doc[] = data.documents.slice(0, 9);
  const failedDocs = data.documents.filter((d) => d.status === "failed").length;
  const clockLocal = new Date(now).toLocaleTimeString(undefined, { hour12: false });
  const clockEt = new Date(now).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour12: false });
  const date = new Date(now).toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
  const ago = Math.round((now - refreshedAt) / 1000);
  const channelTone = (c: string) => (c === "Direct" ? "text-[#6fae80]" : /chatgpt|perplexity|claude|gemini|copilot/i.test(c) ? "text-[#7ad7ff]" : c === "Not known" ? "text-[#3d8a52]" : "text-[#e9ff70]");

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#030604] p-2 font-mono text-[#9effb0] selection:bg-[#1d3b25]" data-testid="owner-terminal" role="dialog" aria-label="Owner dashboard">
      {/* Top bar: prompt, clock, refresh, exit */}
      <div className="mb-2 flex shrink-0 items-center gap-4 border border-[#1d3b25] bg-[#0b1710] px-3 py-1.5 text-[12px]">
        <span className="text-[#5fd27a]">
          owner@unspool<span className="text-[#c8ffd4]">:~$</span> dashboard --live
        </span>
        <span className="text-[#3d8a52]">build {data.build.slice(0, 7)}</span>
        <span className="flex items-center gap-1" role="tablist" aria-label="Time window">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => setRange(r)}
              className={`border px-1.5 py-0.5 ${range === r ? "border-[#5fd27a] bg-[#5fd27a] font-bold text-[#030604]" : "border-[#1d3b25] text-[#6fae80] hover:text-[#c8ffd4]"}`}
            >
              {r === 1 ? "1d" : `${r}d`}
            </button>
          ))}
        </span>
        <span className="ml-auto text-[#3d8a52]">{date}</span>
        <span className="text-[18px] font-bold tabular-nums text-[#c8ffd4]" data-testid="terminal-clock">
          {clockLocal}
        </span>
        <span className="tabular-nums text-[#6fae80]">ET {clockEt}</span>
        <button type="button" onClick={() => void Promise.resolve(onRefresh()).then(() => setRefreshedAt(Date.now()))} className="text-[#6fae80] hover:text-[#c8ffd4]">
          refresh ({ago}s ago)
        </button>
        <button type="button" onClick={onExit} className="border border-[#1d3b25] px-2 py-0.5 text-[#c8ffd4] hover:border-[#5fd27a]">
          exit [esc]
        </button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-4 gap-2">
        <Box title="Status">
          <Kv k="accounts" v={data.stats.accounts} />
          <Kv k="paying" v={data.stats.paying} tone="text-[#e9ff70]" />
          <Kv k="trialing" v={data.stats.trialing} />
          <Kv k="comped" v={data.stats.comped} />
          <Kv k="documents" v={data.stats.documents} />
          <Kv k="ready reels" v={data.stats.readyReels} />
          <Kv k={`visitors ${label}`} v={visitorsRange} />
          <Kv k={`sign-ups ${label}`} v={signupsRange} tone="text-[#e9ff70]" />
          <Kv k="visitors today (ET)" v={visitorsToday} />
          <Kv k="sign-ups today (ET)" v={signupsToday} />
          <Kv k="checkout 90d" v={`${ext?.stats.pressedCheckout ?? 0} (${ext?.stats.pressedPct ?? 0}% of offer)`} />
        </Box>

        <Box title={`Traffic ${label}`} right="green = visitors · blue = sign-ups" className="col-span-2">
          <div className="text-[#6fae80]">{range === 1 ? "last 24 hours, by hour" : `last ${range} days, by day (Eastern)`}</div>
          <Spark values={trafficV} color="#5fd27a" h={78} />
          <div className="mt-1" />
          <Spark values={trafficS} color="#7ad7ff" h={34} />
          <div className="mt-0.5 flex justify-between text-[10px] text-[#3d8a52]">
            <span>{trafficFrom}</span>
            <span>
              {trafficV.reduce((a, b) => a + b, 0)} visitors · {trafficS.reduce((a, b) => a + b, 0)} sign-ups · peak {Math.max(0, ...trafficV)}/{range === 1 ? "h" : "day"}
            </span>
            <span>now</span>
          </div>
        </Box>

        <Box title={`Sign-ups ${label}`} right="where from">
          {newestSignups.map((a) => (
            <div key={a.id} className="flex gap-2 whitespace-nowrap">
              <span className="text-[#3d8a52]">{mdhm(a.joined)}</span>
              <span className={`w-[92px] truncate ${channelTone(a.cameFrom?.channel ?? "Not known")}`}>{a.cameFrom?.channel ?? "Not known"}</span>
              <span className="truncate text-[#6fae80]">{mask(a.email)}</span>
            </div>
          ))}
          {!newestSignups.length && <div className="text-[#3d8a52]">none in this window</div>}
        </Box>

        <Box title={`Visits ${label}`} right={`${recent.length} of the newest 80`} className="col-span-2">
          {recent.slice(0, 13).map((v) => {
            const last = v.events.filter((e) => !["open", "close", "idle", "page"].includes(e.name)).slice(-3).map((e) => e.name.replace(/_/g, " ")).join(" › ");
            return (
              <div key={v.id} className="flex gap-2 whitespace-nowrap">
                <span className="text-[#3d8a52]">{mdhm(v.at)}</span>
                <span className="w-[22px] text-[#6fae80]">{v.country ?? "··"}</span>
                <span className="w-[122px] truncate text-[#6fae80]">{v.device ?? "?"}</span>
                <span className="w-[34px] text-right text-[#c8ffd4]">{stay(v.duration)}</span>
                <span className="w-[16px] text-[#e9ff70]">{v.signedUp ? "S" : v.checkout ? "$" : v.returning ? "R" : ""}</span>
                <span className="truncate text-[#9effb0]">{last || "looked"}</span>
              </div>
            );
          })}
        </Box>

        <Box title={`Arrivals ${label}`} right="channel">
          {arrivals.slice(0, 13).map((a, i) => (
            <div key={i} className="flex gap-2 whitespace-nowrap">
              <span className="text-[#3d8a52]">{hhmm(a.at)}</span>
              <span className={`w-[96px] truncate ${channelTone(a.channel)}`}>{a.channel}</span>
              <span className="truncate text-[#6fae80]">{a.landing ?? ""}</span>
            </div>
          ))}
        </Box>

        <Box title="Where they stop 90d" right={`${data.beforeSignup.visits} · med ${stay(data.beforeSignup.medianStay)}`}>
          <Kv k="left at once" v={data.beforeSignup.leftAtOnce} />
          {data.beforeSignup.stops.map((s) => (
            <Kv key={s.key} k={s.label.length > 30 ? `${s.label.slice(0, 29)}…` : s.label} v={s.count} />
          ))}
        </Box>

        <Box title="Social" right={`${posted.length} posted · ${upcoming.length} queued${failedPosts.length ? ` · ${failedPosts.length} failed` : ""}`}>
          {(data.social?.platforms ?? []).map((p) => (
            <Kv key={p.platform} k={`${NAME[p.platform] ?? p.platform} ${p.posts}p`} v={`${p.visits} visits · ${p.signups} su`} />
          ))}
          <div className="mt-1 flex justify-between text-[#6fae80]">
            <span>next up</span>
            <a href="/owner/schedule" className="text-[#7ad7ff] hover:underline">
              schedule ↗
            </a>
          </div>
          {upcoming.slice(0, 4).map((v, i) => (
            <div key={i} className="flex gap-2 whitespace-nowrap">
              <span className="text-[#3d8a52]">{mdhm(v.at)}</span>
              <span className="w-[62px] truncate text-[#6fae80]">{NAME[v.platform] ?? v.platform}</span>
              <span className="truncate">{v.video}</span>
            </div>
          ))}
          {posted.slice(0, 3).map((v, i) => (
            <div key={`p${i}`} className="flex gap-2 whitespace-nowrap">
              <span className="text-[#3d8a52]">{mdhm(v.at)}</span>
              <span className="w-[62px] truncate text-[#6fae80]">{NAME[v.platform] ?? v.platform}</span>
              <span className="min-w-0 flex-1 truncate">{v.video}</span>
              <span className="text-[#c8ffd4]">{v.metrics?.views ?? "–"}v</span>
              <span className={v.score === null ? "text-[#3d8a52]" : v.score >= 1.5 ? "text-[#e9ff70]" : v.score < 0.6 ? "text-[#ff7a6a]" : "text-[#c8ffd4]"}>{v.score === null ? "" : `${v.score.toFixed(1)}x`}</span>
            </div>
          ))}
        </Box>

        <Box title={`Devices ${bucket}`} right={`${dev?.people ?? 0} people`}>
          {dev && <Bars rows={dev.kinds} />}
          <div className="mt-1" />
          {dev && <Bars rows={dev.browsers.slice(0, 3)} />}
        </Box>

        <Box title={`Uploads ${bucket}`} right={`${failedDocs ? `${failedDocs} failed · ` : ""}how they start`}>
          {starts && (
            <Bars
              rows={[
                ["files", starts.file],
                ["photos", starts.photo],
                ["topics", starts.topic],
                ["pasted", starts.paste],
              ]}
            />
          )}
          <div className="mt-1 text-[#6fae80]">latest documents</div>
          {docs.slice(0, 5).map((d) => (
            <div key={d.id} className="flex gap-2 whitespace-nowrap">
              <span className="text-[#3d8a52]">{hhmm(d.at)}</span>
              <span className={`w-[52px] ${d.status === "failed" ? "text-[#ff7a6a]" : d.status === "ready" ? "text-[#5fd27a]" : "text-[#e9ff70]"}`}>{d.status}</span>
              <span className="text-[#c8ffd4]">{pad(`${d.ready}/${d.total ?? "?"}`, 5)}</span>
              <span className="truncate text-[#6fae80]">{d.file}</span>
            </div>
          ))}
        </Box>

        <Box title="System">
          {data.deployment.map((d) => (
            <div key={d.name} className="flex gap-2 whitespace-nowrap">
              <span className={d.on ? "text-[#5fd27a]" : "text-[#ff7a6a]"}>{d.on ? "[ ok ]" : "[FAIL]"}</span>
              <span className="truncate text-[#9effb0]">{d.name}</span>
            </div>
          ))}
          <Kv k="open access" v={data.openAccess ? "ON" : "off"} tone={data.openAccess ? "text-[#e9ff70]" : "text-[#6fae80]"} />
        </Box>

        {/* Reel 1 speed (upload to playable), real uploads, outliers over 3 min left out */}
        <Box title={`Reel speed ${label}`} right={speed ? `goal ${sec(speed.target)}` : "loading"}>
          {speed && (
            <>
              <Kv k="average" v={sec(speed.now.mean)} tone={speedTone(speed.now.mean, speed.target)} />
              <Kv k="median" v={sec(speed.now.median)} tone={speedTone(speed.now.median, speed.target)} />
              <Kv k="p90" v={sec(speed.now.p90)} />
              <Kv k="fastest / slowest" v={`${sec(speed.now.fastest)} / ${sec(speed.now.slowest)}`} />
              <Kv k="hit goal" v={pct(speed.now.underTarget)} tone="text-[#e9ff70]" />
              <Kv
                k={`vs ${label} before`}
                v={speed.now.mean !== null && speed.before.mean !== null ? `${speed.now.mean <= speed.before.mean ? "▼" : "▲"} ${sec(Math.abs(speed.now.mean - speed.before.mean))}` : "–"}
                tone={speed.now.mean !== null && speed.before.mean !== null && speed.now.mean <= speed.before.mean ? "text-[#5fd27a]" : "text-[#ff7a6a]"}
              />
              <Kv k="uploads · timed" v={`${speed.uploads} · ${speed.now.count}`} />
              <Kv k="failed · no reel" v={`${speed.failed} · ${speed.noReel}`} tone={speed.failed ? "text-[#ff7a6a]" : ""} />
              <Kv k="outliers (>3m, left out)" v={speed.outliers.length} />
              <div className="mt-1 text-[10px] text-[#3d8a52]">avg by {range === 1 ? "hour" : "day"}</div>
              <Spark values={speed.series.map((d) => (d.mean ?? 0) / 1000)} color="#e9ff70" h={26} />
            </>
          )}
        </Box>

        <Box title={`Speed by kind ${label}`} right="avg · med · p90 · ≤goal">
          {speed?.kinds.map((k) => (
            <div key={k.kind} className="flex gap-2 whitespace-nowrap">
              <span className="w-[78px] truncate text-[#6fae80]">{k.kind}</span>
              <span className="w-[26px] text-right text-[#3d8a52]">{k.count}</span>
              <span className={`w-[48px] text-right ${speedTone(k.mean, speed.target)}`}>{sec(k.mean)}</span>
              <span className="w-[48px] text-right text-[#c8ffd4]">{sec(k.median)}</span>
              <span className="w-[48px] text-right text-[#9effb0]">{sec(k.p90)}</span>
              <span className="w-[34px] text-right text-[#e9ff70]">{pct(k.underTarget)}</span>
              {k.failed > 0 && <span className="text-[#ff7a6a]">{k.failed}✗</span>}
            </div>
          ))}
          {speed && !speed.kinds.length && <div className="text-[#3d8a52]">no uploads in this window</div>}
          {speed?.paths.map((p) => (
            <Kv key={p.path} k={p.path.replace(" (reel 1 written straight away)", "")} v={`${sec(p.mean)} avg · ${p.count}`} />
          ))}
        </Box>

        <Box title={`Where reel 1's time goes ${label}`} right="avg per step">
          {speed?.steps.map((st) => {
            const max = Math.max(1, ...speed.steps.map((x) => x.mean ?? 0));
            const w = Math.round(((st.mean ?? 0) / max) * 14);
            return (
              <div key={st.name} className="flex gap-1.5 whitespace-nowrap">
                <span className="w-[104px] truncate text-[#6fae80]">{st.name}</span>
                <span className="text-[#e9ff70]">{"█".repeat(w)}</span>
                <span className="text-[#1f4a2b]">{"░".repeat(14 - w)}</span>
                <span className="text-[#c8ffd4]">{pad(sec(st.mean), 6)}</span>
                <span className="text-[#3d8a52]">×{st.count}</span>
              </div>
            );
          })}
          {speed?.last && (
            <div className="mt-1 text-[#6fae80]">
              last: {speed.last.kind} {speed.last.ms !== null ? sec(speed.last.ms) : speed.last.state} · {mdhm(speed.last.at)}
            </div>
          )}
        </Box>

        <Box title={`Uploads live ${label}`} right={speed ? `${speed.recent.filter((u) => u.state === "making").length} making · ${speed.recent.length} newest · 10s` : ""}>
          {speed?.recent.slice(0, 14).map((u, i) => (
            <div key={u.at + i} className="flex gap-2 whitespace-nowrap">
              <span className="text-[#3d8a52]">{mdhm(u.at)}</span>
              <span className="w-[78px] truncate text-[#6fae80]">{u.kind}</span>
              <span className="w-[14px] text-[#7ad7ff]">{u.quick ? "q" : ""}</span>
              <span className={`w-[56px] text-right ${u.outlier ? "text-[#3d8a52] line-through" : u.ms !== null ? speedTone(u.ms, speed.target) : u.state === "failed" ? "text-[#ff7a6a]" : u.state === "making" ? "animate-pulse text-[#7ad7ff]" : "text-[#3d8a52]"}`}>
                {u.ms !== null ? sec(u.ms) : u.state === "making" ? `${Math.max(0, Math.round((now - Date.parse(u.at)) / 1000))}s…` : u.state}
              </span>
              <span className="truncate text-[#3d8a52]">{u.steps.map((x) => `${x.name.split(" ")[0].toLowerCase()} ${(x.ms / 1000).toFixed(1)}`).join(" · ")}</span>
            </div>
          ))}
        </Box>

        {/* A/B tests: per arm, people exposed → trial → paid, and revenue per exposed person (decides the price test) */}
        <Box title="Experiments" right="ctl | test · exp › trial › paid · $/exposed">
          {exps?.results.map((r) => (
            <div key={r.key} className="mb-1">
              <div className="flex gap-2 whitespace-nowrap">
                <span className="text-[#9effb0]">{r.key}</span>
                <span className={r.enabled ? (r.forced ? "text-[#e9ff70]" : "text-[#5fd27a]") : "text-[#3d8a52]"}>{r.enabled ? (r.forced ? `forced ${r.forced}` : "on") : "off"}</span>
                <span className="truncate text-[#3d8a52]">{r.call.ready ? r.call.note : "too early to call"}</span>
              </div>
              {r.arms.map((a) => (
                <div key={a.variant} className="flex gap-2 whitespace-nowrap pl-2">
                  <span className="w-[44px] text-[#6fae80]">{a.variant === "control" ? "ctl" : "test"}</span>
                  <span className="text-[#c8ffd4]">{a.exposed}</span>
                  <span className="text-[#3d8a52]">› pw {a.paywallSeen} › tap {a.tappedTrial} › trial {a.trialStarted} ({rate(a.trialStarted, a.exposed)}) › paid {a.paid}</span>
                  <span className="text-[#e9ff70]">{money(a.revenuePerExposedCents)}</span>
                </div>
              ))}
            </div>
          ))}
          {exps?.prices && <div className="text-[#3d8a52]">stripe: {exps.prices.map((p) => `${p.variant} ${p.unitAmount !== null ? money(p.unitAmount) : "?"}${p.ok ? " ok" : " FAIL"}`).join(" · ")}</div>}
          {!exps && <div className="text-[#3d8a52]">loading</div>}
        </Box>
      </div>
    </div>
  );
}
