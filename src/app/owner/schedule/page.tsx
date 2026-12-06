import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { socialAttribution, type VideoRow } from "@/lib/social-attribution";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ad schedule", robots: { index: false, follow: false } };

const NAME: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", facebook: "Facebook", linkedin: "LinkedIn", twitter: "X" };
const TZ = "America/New_York";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

function dayTitle(key: string, today: string, tomorrow: string, yesterday: string) {
  if (key === today) return "Today";
  if (key === tomorrow) return "Tomorrow";
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function Row({ v }: { v: VideoRow }) {
  const tone = v.status === "posted" ? "text-sage" : v.status === "upcoming" || v.status === "scheduled" ? "text-muted" : "text-coral";
  return (
    // Phones: the platform sits under the time, so the video's name gets the room (four columns pushed the page sideways).
    <li className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-start gap-3 border-t border-line py-2.5 text-[13.5px] sm:grid-cols-[72px_86px_minmax(0,1fr)_auto]">
      <span className="font-mono text-[12.5px] text-ink">
        {time(v.at)}
        <span className="block font-sans text-[12px] text-muted sm:hidden">{NAME[v.platform] ?? v.platform}</span>
      </span>
      <span className="hidden text-ink sm:block">{NAME[v.platform] ?? v.platform}</span>
      <span className="min-w-0">
        {v.url ? (
          <a href={v.url} target="_blank" rel="noreferrer" className="font-medium text-ink underline-offset-2 hover:underline">
            {v.video}
          </a>
        ) : (
          <span className="font-medium text-ink">{v.video}</span>
        )}
        {v.hook && <span className="block truncate text-[12.5px] text-muted">{v.hook}</span>}
        {(v.format || v.experiment) && (
          <span className="block text-[11.5px] text-muted">{[v.format, v.experiment ? `test: ${v.experiment}` : null].filter(Boolean).join(" · ")}</span>
        )}
      </span>
      <span className="min-w-0 text-right">
        <span className={`block text-[12.5px] ${tone}`}>{v.status}</span>
        {v.status === "posted" && (
          <span className="block font-mono text-[11.5px] text-muted">
            {typeof v.metrics?.views === "number" ? `${v.metrics.views.toLocaleString("en-US")} views` : "no stats yet"}
            {typeof v.score === "number" ? ` · ${v.score.toFixed(2)}x` : ""}
          </span>
        )}
      </span>
    </li>
  );
}

/** The autoposter's log, and the moment it was read (this page is rendered per request). */
async function loadSchedule() {
  const data = await socialAttribution([]);
  return { ...data, now: Date.now() };
}

/** Every ad the autoposter has queued or posted, day by day (Eastern time), from its log. Owner-only. */
export default async function SchedulePage() {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  const { videos, error, logUrl, now } = await loadSchedule();
  const ours = videos.filter((v) => v.source === "autoposter");
  const today = dayKey(new Date(now).toISOString());
  const tomorrow = dayKey(new Date(now + 864e5).toISOString());
  const yesterday = dayKey(new Date(now - 864e5).toISOString());
  const upcoming = ours.filter((v) => Date.parse(v.at) >= now || v.status === "upcoming" || v.status === "scheduled").sort((a, b) => a.at.localeCompare(b.at));
  const past = ours.filter((v) => !upcoming.includes(v)).sort((a, b) => b.at.localeCompare(a.at));
  const group = (list: VideoRow[]) => {
    const m = new Map<string, VideoRow[]>();
    for (const v of list) m.set(dayKey(v.at), [...(m.get(dayKey(v.at)) ?? []), v]);
    return [...m];
  };
  const perPlatform = new Map<string, number>();
  for (const v of upcoming) perPlatform.set(v.platform, (perPlatform.get(v.platform) ?? 0) + 1);

  return (
    <AppShell active="none" noTopBar>
      <div className="mx-auto w-full min-w-0 max-w-[860px] overflow-x-clip px-5 py-10">
        <Link href="/owner" className="text-[13px] text-muted hover:text-ink">
          ← Owner panel
        </Link>
        <h1 className="mt-3 font-display text-[32px] leading-none">Ad schedule</h1>
        <p className="mt-2 text-[13px] leading-snug text-muted">
          Every ad the autoposter has queued or posted, by day, in Eastern time. Read live from its log, so new plans show up here without a deploy. The autoposter plans each day&apos;s
          posts in its morning run, so only the next day or so is ever queued.
        </p>
        {error && <p className="mt-3 break-words text-[13px] text-coral">{error}</p>}
        <div className="mt-4 flex flex-wrap gap-2 text-[12.5px]">
          <span className="rounded-full border border-line px-3 py-1 text-ink">{upcoming.length} queued</span>
          {[...perPlatform].map(([p, n]) => (
            <span key={p} className="rounded-full border border-line px-3 py-1 text-muted">
              {NAME[p] ?? p} {n}
            </span>
          ))}
          <span className="rounded-full border border-line px-3 py-1 text-muted">{past.filter((v) => v.status === "posted").length} posted</span>
        </div>

        <h2 className="mt-8 text-[16px] font-semibold">Coming up</h2>
        {!upcoming.length && <p className="mt-2 text-[13.5px] text-muted">Nothing queued right now. The next daily run plans more.</p>}
        {group(upcoming).map(([key, list]) => (
          <section key={key} className="mt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-thread">
              {dayTitle(key, today, tomorrow, yesterday)} <span className="text-muted">· {list.length}</span>
            </h3>
            <ul className="mt-1">
              {list.map((v, i) => (
                <Row key={i} v={v} />
              ))}
            </ul>
          </section>
        ))}

        <h2 className="mt-10 text-[16px] font-semibold">Already out</h2>
        {!past.length && <p className="mt-2 text-[13.5px] text-muted">Nothing posted yet.</p>}
        {group(past.slice(0, 120)).map(([key, list]) => (
          <section key={key} className="mt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
              {dayTitle(key, today, tomorrow, yesterday)} · {list.length}
            </h3>
            <ul className="mt-1">
              {list.map((v, i) => (
                <Row key={i} v={v} />
              ))}
            </ul>
          </section>
        ))}
        {/* The log's URL is one long unbreakable word: let it wrap anywhere instead of widening the page. */}
        <p className="mt-10 break-all font-mono text-[11px] text-muted">source: {logUrl}</p>
      </div>
    </AppShell>
  );
}
