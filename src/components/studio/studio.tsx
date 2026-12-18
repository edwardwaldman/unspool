"use client";

import { X, Flame } from "lucide-react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReelStyle } from "@/lib/reel-style";
import { fileLabel, fileTone, reelTint } from "../reel/accent";
import { ChevronDown, PlusIcon, Wordmark } from "../ui/icons";
import { MarkedText } from "../ui/marked-text";
import { Sheet } from "../ui/sheet";
import { useLayout } from "../ui/use-media";
import { promptFile, usePendingUpload } from "../upload/upload-store";
import { FILE_ACCEPT, useUploader } from "../upload/use-uploader";
import { CreditBar, RechargeButton } from "./credit-bar";
import { SeeAllPlans } from "../billing/plan-picker";
import { useCredits } from "./credit-bar";
import { formatCountdown, useCountdown } from "../ui/use-countdown";
import { QueuedNotice, QueueTimer, SkipPopup } from "./queue-timer";
import { toast } from "../ui/toast";
import { AccountMenu } from "./account-menu";
import { useStreak } from "./streak";
import { StreakPopup } from "./streak-popup";
import { track } from "../analytics/track";
import { PromptBox } from "../go/go-hero";
import { PICK_EVENT, WelcomeTour } from "./welcome-tour";
import { ReelStylePanel, StyleUpsell } from "./reel-style-panel";
import { DailyRefresh, type DailyRefreshQ } from "./daily-refresh";
import { NotifyCard } from "../push/notify-ui";
import { InviteCard } from "../referral/invite-card";

export type StudioDoc = {
  id: string;
  name: string;
  /** The badge's type: a file's extension, or "prompt" / "paste" for a typed topic or a paste. */
  fileType: string;
  status: string;
  /** Why it failed, in plain words (failed documents only). */
  error?: string | null;
  unlocked: boolean;
  /** Reels playable for free (the drip). */
  freeReels: number;
  createdAt: string;
  /** Planned reel count; null while planning. */
  total: number | null;
  readyCount: number;
  headline: string | null;
  hook: string | null;
};

export type StudioProps = {
  docs: StudioDoc[];
  style: ReelStyle;
  canEdit: boolean;
  plan: string;
  isNew?: boolean;
  fresh?: boolean;
  email?: string | null;
  /** First name for the greeting (from the sign-in account), if known. */
  name?: string | null;
  /** Free accounts: when the next free reel is allowed, and how many uploads wait in the queue for it. */
  /** ready: a queued upload may be started now (it shows a Ready button; nothing starts on its own). */
  queue?: { nextAt: string | null; queued: number; ready?: boolean };
  /** Today's daily refresh question (from a spool they can already watch), if any. */
  refresh?: DailyRefreshQ | null;
};

function docStatus(d: StudioDoc): { label: string; tone: string } {
  if (d.status === "failed") return { label: "Failed", tone: "var(--coral)" };
  if (d.status === "queued") return { label: "Queued", tone: "var(--muted)" };
  if (["uploading", "uploaded", "extracting", "planning"].includes(d.status) || !d.total) return { label: "Unspooling", tone: "var(--thread)" };
  if (d.readyCount < d.total) return { label: `${d.readyCount} of ${d.total} ready`, tone: "var(--thread)" };
  return { label: "Ready", tone: "var(--sage)" };
}

const TYPES_HINT = "PDF, Word, slides, text or a photo of your notes";

/**
 * A list that follows the server's documents, minus the ones removed here since. Copied into state once, a list never
 * changed after router.refresh() (the Studio coming back after a while, a countdown running out, a failed Ready), so a
 * spool that finished while away showed nowhere and a stale queue row could remove a document that was being made.
 */
function useListed(docs: StudioDoc[]) {
  const [removed, setRemoved] = useState<ReadonlySet<string>>(() => new Set());
  const items = useMemo(() => (removed.size ? docs.filter((d) => !removed.has(d.id)) : docs), [docs, removed]);
  return [items, (id: string) => setRemoved((r) => new Set(r).add(id))] as const;
}

/** Still being set up: uploading, reading or planning (src/lib/queue.ts MAKING). */
const SETTING_UP = ["uploading", "uploaded", "extracting", "planning"];
const LIVE_EVERY_MS = 10_000;
const LIVE_FOR_MS = 5 * 60_000;

/**
 * While a document is still being set up, the Studio reads itself again every 10 s (while it's on screen, for 5 minutes
 * at most). Nothing re-read it before: a queued upload stayed on "Waiting for the one being made" with no Ready button
 * long after its turn had come, and the one being made stayed "Unspooling", until a reload.
 */
function useLiveStudio(docs: StudioDoc[]) {
  const router = useRouter();
  const live = docs.some((d) => SETTING_UP.includes(d.status));
  useEffect(() => {
    if (!live) return;
    const until = Date.now() + LIVE_FOR_MS;
    const tick = () => {
      if (Date.now() > until) return window.clearInterval(timer);
      if (!document.hidden) router.refresh();
    };
    const timer = window.setInterval(tick, LIVE_EVERY_MS);
    // Back on screen (another app, another tab): read it now rather than at the next tick.
    const onShow = () => !document.hidden && Date.now() <= until && router.refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [live, router]);
}

/** Tap Ready on a queued upload: make it now, and open its reels (the server says no when its turn hasn't come). */
function useMakeQueued() {
  const router = useRouter();
  const [starting, setStarting] = useState<string | null>(null);
  const make = async (d: StudioDoc) => {
    setStarting(d.id);
    const res = await fetch(`/api/documents/${d.id}/make`, { method: "POST" }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) return router.push(`/s/${d.id}`);
    toast(body.error ?? "Couldn't start it. Try again.", 4000);
    setStarting(null);
    router.refresh();
  };
  return { starting, make };
}

/** The oldest upload waiting in the queue (the one the next free reel goes to). */
const oldestQueued = (docs: StudioDoc[]) => docs.filter((d) => d.status === "queued").sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];

/** The hidden file input + opener (same flow as every other upload button: sign-up and limits live in useUploader). */
function usePicker() {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploader();
  const pending = usePendingUpload();
  // /?upload=1 (a share page's call to action) opens the picker straight away.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("upload") !== "1") return;
    url.searchParams.delete("upload");
    window.history.replaceState(window.history.state, "", url);
    input.current?.click();
  }, []);
  // The welcome tour's "Upload a document" opens this picker.
  useEffect(() => {
    const open = () => input.current?.click();
    window.addEventListener(PICK_EVENT, open);
    return () => window.removeEventListener(PICK_EVENT, open);
  }, []);
  const el = (
    <input
      ref={input}
      type="file"
      accept={FILE_ACCEPT}
      className="hidden"
      data-testid="studio-file"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void upload(f);
      }}
    />
  );
  return { el, open: () => input.current?.click(), pending: Boolean(pending) };
}

/** The big round "+": the one thing to do here. */
function PlusButton({ onClick, pending, size }: { onClick: () => void; pending: boolean; size: "lg" | "md" }) {
  const box = size === "lg" ? "h-[132px] w-[132px]" : "h-[112px] w-[112px] ipad:h-[150px] ipad:w-[150px]";
  const icon = size === "lg" ? 58 : 50;
  // A different effect around the circle each time: a ripple, a line drawing round it, a burst of dots, a dashed ring.
  const [fx, setFx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setFx((n) => n + 1), 9000);
    return () => clearInterval(t);
  }, []);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label="Upload a document"
      data-testid="studio-plus"
      data-tour="studio-plus"
      className={`group relative flex ${box} shrink-0 items-center justify-center rounded-full transition-transform hover:scale-[1.04] active:scale-[0.97] disabled:opacity-60`}
    >
      <CircleFx key={fx} kind={fx % 4} />
      {/* the + turns, then spins away into the Unspool logo, which spins round too, then the + spins back */}
      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-thread text-paper">
        <span className="relative block" style={{ width: icon, height: icon }}>
          <span className="absolute inset-0 flex items-center justify-center motion-safe:animate-[plus-spin_11s_cubic-bezier(.45,0,.25,1)_infinite]">
            <PlusIcon size={icon} strokeWidth={2} />
          </span>
          <span className="absolute inset-0 flex items-center justify-center opacity-0 motion-safe:animate-[logo-spin_11s_cubic-bezier(.45,0,.25,1)_infinite]" aria-hidden>
            <SpoolMark size={icon - 6} />
          </span>
        </span>
      </span>
    </button>
  );
}

/** One effect around the "+" (it plays once; the key changes to play the next one). */
function CircleFx({ kind }: { kind: number }) {
  const base = "pointer-events-none absolute inset-0";
  if (kind === 0)
    return (
      <span aria-hidden className={base}>
        <span className="absolute inset-0 rounded-full border-2 border-thread motion-safe:animate-[plus-ripple_2.4s_ease-out_both]" />
        <span className="absolute inset-0 rounded-full border-2 border-thread opacity-0 motion-safe:animate-[plus-ripple_2.4s_ease-out_0.5s_both]" />
      </span>
    );
  if (kind === 1)
    return (
      <svg aria-hidden viewBox="0 0 100 100" className={`${base} -m-[10px] h-[calc(100%+20px)] w-[calc(100%+20px)] -rotate-90`}>
        <circle cx="50" cy="50" r="47" fill="none" stroke="var(--thread)" strokeWidth="2" strokeLinecap="round" pathLength="100" strokeDasharray="100" className="motion-safe:animate-[plus-draw_2.6s_ease-in-out_both]" />
      </svg>
    );
  if (kind === 2)
    return (
      <span aria-hidden className={base}>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${i * 30}deg)` }}>
            <span className="absolute -left-[3px] -top-[3px] h-[6px] w-[6px] rounded-full bg-thread opacity-0 motion-safe:animate-[plus-burst_1.6s_cubic-bezier(.2,.7,.3,1)_both]" style={{ animationDelay: `${(i % 2) * 0.08}s` }} />
          </span>
        ))}
      </span>
    );
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`${base} -m-[9px] h-[calc(100%+18px)] w-[calc(100%+18px)] opacity-0 motion-safe:animate-[plus-dash_2.6s_ease-in-out_both]`}>
      <circle cx="50" cy="50" r="47" fill="none" stroke="var(--thread)" strokeWidth="1.6" strokeDasharray="3 6" strokeLinecap="round" />
    </svg>
  );
}

/** The Unspool logo (public/icon.svg's spool and reel) in the button's dark ink, for the spin. */
function SpoolMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="6 8 52 48" fill="currentColor">
      <rect x="8" y="10" width="26" height="5" rx="1" />
      <rect x="8" y="49" width="26" height="5" rx="1" />
      <rect x="12" y="15" width="18" height="34" />
      <rect x="12" y="23" width="18" height="2" fill="var(--thread)" />
      <rect x="12" y="31" width="18" height="2" fill="var(--thread)" />
      <rect x="12" y="39" width="18" height="2" fill="var(--thread)" />
      <path d="M30 19 H46 V24" fill="none" stroke="currentColor" strokeWidth="3" />
      <rect x="38" y="24" width="18" height="30" rx="2" />
      <path d="M44 32 L52 39 L44 46 Z" fill="var(--thread)" />
    </svg>
  );
}

/** "Good afternoon, Sam" (or now and then something else friendly) and today's date, in the visitor's own time. */
function Greeting({ name }: { name?: string | null }) {
  const [line] = useState(() => {
    const h = new Date().getHours();
    const time = h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const others = ["Welcome back", "Ready to study", "Let's unspool something", "Back at it"];
    return Math.random() < 0.7 ? time : others[Math.floor(Math.random() * others.length)];
  });
  const date = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const streak = useStreak();
  const [streakOpen, setStreakOpen] = useState(false);
  return (
    <div data-testid="studio-greeting">
      <StreakPopup open={streakOpen} onClose={() => setStreakOpen(false)} />
      <div className="flex items-center justify-between gap-3 text-[13px] text-muted">
        <span>{date}</span>
        {streak >= 2 && (
          <button
            type="button"
            onClick={() => setStreakOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line py-1 pl-2 pr-2.5 text-[12px] transition-colors hover:border-[#ff8b3d]"
            aria-label={`${streak}-day streak. See your week`}
            data-testid="streak"
          >
            <Flame size={13} strokeWidth={2.2} className="fill-[#ff8b3d] text-[#ff8b3d]" aria-hidden />
            <span className="font-semibold text-ink">{streak}-day streak</span>
          </button>
        )}
      </div>
      <h1 className="mt-0.5 font-display text-[26px] leading-[1.1] text-ink">
        {line}
        {name ? `, ${name}` : ""}
      </h1>
    </div>
  );
}

/** Still being made / waiting in the queue: queued uploads get a big row with their own countdown and a way to
 * remove one added by accident, plus "Unlock the reels now" (the free trial, or Plus once the trial is used). */
/** The oldest upload still waiting in the queue (the one the next free reel goes to). */
const nextQueuedName = (docs: StudioDoc[]) => oldestQueued(docs)?.name ?? null;

function ActiveList({ docs, nextAt, ready, flush = false }: { docs: StudioDoc[]; nextAt: string | null; /** A queued upload may be started now. */ ready: boolean; /** Desktop: no own width or side padding (the column sets them). */ flush?: boolean }) {
  const credits = useCredits();
  const router = useRouter();
  const [items, drop] = useListed(docs);
  const left = useCountdown(nextAt);
  const queued = items.some((d) => d.status === "queued");
  const [skipOpen, setSkipOpen] = useState(false);
  const remove = async (id: string) => {
    if (!window.confirm("Remove this from your queue?")) return;
    // Only while it's still queued (the server checks): it may have started from another tab meanwhile.
    const res = await fetch(`/api/documents/${id}?queued=1`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) {
      drop(id);
      toast("Removed from your queue");
    } else if (res?.status === 409) {
      const body = await res.json().catch(() => ({}));
      toast(body.error ?? "That upload isn't waiting in your queue any more.", 4000);
    } else return toast("Couldn't remove it. Try again.");
    // The timer's "N uploads queued", the next one's turn and this row's state come from the server: read them again.
    router.refresh();
  };
  // Ready: the oldest queued upload, once its turn has come. It is only made when they tap Ready (nothing starts on its own).
  const waiting = items.filter((d) => d.status === "queued").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const next = ready ? waiting[0] : undefined;
  const rest = waiting.filter((d) => d !== next);
  const making = items.filter((d) => d.status !== "queued");
  const { starting, make } = useMakeQueued();
  const removeBtn = (d: StudioDoc) => (
    <button type="button" onClick={() => remove(d.id)} aria-label={`Remove ${d.name} from the queue`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-[18px] text-muted hover:border-coral hover:text-coral">
      <X size={18} strokeWidth={2} aria-hidden />
    </button>
  );
  const heading = (t: string) => <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{t}</div>;
  if (!items.length) return null;
  return (
    <div className={flush ? "w-full pb-6" : "mx-auto w-full max-w-[560px] shrink-0 px-4 pb-4 ipad:max-w-[680px]"} data-testid="studio-active">
      {next && (
        <div className="mb-5" data-testid="ready-to-make">
          {heading("Ready to make")}
          <div className="flex items-center gap-3 rounded-[18px] border border-thread bg-thread/[0.07] px-4 py-4">
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 text-[17px] font-semibold leading-snug text-ink">{next.name}</div>
              <div className="mt-1 text-[12.5px] text-muted">Your free reel is ready. Tap to start.</div>
            </div>
            <button
              type="button"
              onClick={() => make(next)}
              disabled={starting !== null}
              className="min-h-[44px] shrink-0 rounded-full bg-thread px-5 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
              data-testid="make-ready"
            >
              {starting === next.id ? "Starting..." : "Ready"}
            </button>
            {removeBtn(next)}
          </div>
        </div>
      )}
      {(rest.length > 0 || making.length > 0) && heading(rest.length ? "Your queue" : "In progress")}
      <ul className="space-y-2">
        {making.map((d) => {
          const st = docStatus(d);
          return (
            <li key={d.id}>
              <Link href={`/s/${d.id}`} className="flex items-center gap-3 rounded-[16px] border border-line px-4 py-3.5">
                <span className="min-w-0 flex-1 truncate text-[15.5px] text-ink">{d.name}</span>
                <span className="shrink-0 text-[13px] font-medium" style={{ color: st.tone }}>
                  {st.label}
                </span>
              </Link>
            </li>
          );
        })}
        {rest.map((d) => (
          <li key={d.id} className="flex items-start gap-3 rounded-[18px] border border-line bg-surface px-4 py-4" data-testid="queued-row">
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 text-[17px] font-semibold leading-snug text-ink">{d.name}</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                {left > 0 ? (
                  <span className="flex items-baseline gap-2">
                    <span className="text-[12.5px] text-muted">Ready in</span>
                    <span className="font-mono text-[20px] font-bold tabular-nums text-ink">{formatCountdown(left)}</span>
                  </span>
                ) : (
                  <span className="text-[12.5px] text-muted">{next ? "After the one above" : "Waiting for the one being made"}</span>
                )}
                {/* Right next to the countdown: skip it */}
                <button
                  type="button"
                  onClick={() => setSkipOpen(true)}
                  className="min-h-[36px] rounded-full bg-ink px-4 text-[13.5px] font-semibold text-paper shadow-[0_4px_16px_rgba(0,0,0,.35)] transition-opacity hover:opacity-90"
                  data-testid="row-skip"
                >
                  Skip the wait
                </button>
              </div>
            </div>
            {removeBtn(d)}
          </li>
        ))}
      </ul>
      {queued && <SeeAllPlans returnTo="/studio" trialEligible={credits?.trialEligible} />}
      {skipOpen && <SkipPopup left={left} onClose={() => setSkipOpen(false)} />}
    </div>
  );
}

/** "Failed: <why>", first sentence only so it fits the row. */
const failReason = (d: StudioDoc) => `Failed: ${(d.error ?? "something went wrong. Open it to retry.").split(/(?<=\.)\s/)[0]}`;

/** Finished spools as a list: thumbnail, name, how many reels are unlocked. Edit shows a delete button per row. */
function DoneList({ docs, flush = false }: { docs: StudioDoc[]; flush?: boolean }) {
  const router = useRouter();
  const [items, drop] = useListed(docs);
  const [editing, setEditing] = useState(false);
  const remove = async (id: string) => {
    if (!window.confirm("Delete this document, its reels and audio? This can't be undone.")) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) {
      drop(id);
      toast("Deleted");
      // "Your spools (N)" counts the server's list: read it again.
      router.refresh();
    } else toast("Couldn't delete. Try again.");
  };
  return (
    <div className={flush ? "mt-3" : "mx-4 mt-3"} data-testid="studio-done-list">
      <div className="mb-1 flex justify-end">
        <button type="button" onClick={() => setEditing((v) => !v)} className="text-[13px] font-medium text-thread">
          {editing ? "Done" : "Edit"}
        </button>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-[16px] border border-line px-3">
        {items.map((d) => {
          const total = d.total ?? 0;
          const open = d.unlocked ? total : Math.min(total, d.freeReels);
          return (
            <li key={d.id} className="flex items-center gap-3 py-3">
              <Link href={`/s/${d.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <DocThumb doc={d} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-ink">{d.name}</span>
                  {d.status === "failed" ? (
                    <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-coral" data-testid="failed-reason">
                      {failReason(d)}
                    </span>
                  ) : (
                    <span className="mt-0.5 block font-mono text-[12.5px] text-muted">{total ? `${open} of ${total} unlocked` : `${d.readyCount} ready`}</span>
                  )}
                </span>
              </Link>
              {editing ? (
                <button type="button" onClick={() => remove(d.id)} className="shrink-0 rounded-full border border-coral/60 px-2.5 py-1 text-[12.5px] font-semibold text-coral">
                  Delete
                </button>
              ) : (
                <span aria-hidden className="shrink-0 text-muted">›</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A mini 9:16 frame: the document's first headline on its file-type tint. */
const STARTERS = ["Photosynthesis, AP Bio", "The causes of World War I", "Supply and demand", "The French Revolution"];

/** A first-time Studio: instead of an empty list, one tap turns a sample topic into reels. */
function StarterTopics({ flush = false }: { flush?: boolean }) {
  const upload = useUploader();
  const pending = usePendingUpload();
  return (
    <div className={flush ? "w-full pb-6" : "mx-auto w-full max-w-[560px] px-4 pb-6 ipad:max-w-[680px]"} data-testid="starter-topics">
      <div className="text-[13px] text-muted">Not sure where to start? Tap one:</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {STARTERS.map((t) => (
          <button
            key={t}
            type="button"
            disabled={!!pending}
            onClick={() => {
              track("starter_topic", t);
              void upload(promptFile(t));
            }}
            className="rounded-full border border-line bg-surface px-3.5 py-2 text-[13.5px] text-ink transition-colors hover:border-thread disabled:opacity-60"
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function DocThumb({ doc, size = "md" }: { doc: StudioDoc; size?: "sm" | "md" }) {
  const tone = fileTone(doc.fileType);
  return (
    <span
      aria-hidden
      className={`relative block shrink-0 overflow-hidden rounded-[8px] border border-white/[0.08] ${size === "sm" ? "h-[56px] w-[32px]" : "h-[78px] w-[44px]"}`}
      style={{ background: reelTint(tone, 22) }}
    >
      <span className={`absolute inset-x-[4px] top-[6px] line-clamp-5 font-hook font-extrabold leading-[1.25] text-white ${size === "sm" ? "text-[5px]" : "text-[6.5px]"}`}>
        {doc.headline ? <MarkedText text={doc.headline} /> : doc.hook ?? doc.name}
      </span>
      <span className="absolute bottom-[3px] left-[3px] font-mono text-[6px] text-white/70">{fileLabel(doc.fileType)}</span>
    </span>
  );
}

/**
 * What the timer's lime "Ready now" does. With a queued upload whose turn has come, it makes that one (as its Ready
 * button does): it used to open the file picker, so the tap queued yet another upload behind it. With one waiting for
 * the one being set up, the timer says so instead of offering a free reel that can't be used yet.
 */
function useTimerReady(docs: StudioDoc[], queue: StudioProps["queue"], picker: { open: () => void; pending: boolean }) {
  const { starting, make } = useMakeQueued();
  const next = oldestQueued(docs);
  const settingUp = docs.some((d) => SETTING_UP.includes(d.status));
  if (next && queue?.ready) return { onReady: () => void make(next), pending: starting !== null, mode: "make" as const };
  if (next && settingUp) return { onReady: picker.open, pending: picker.pending, mode: "waiting" as const };
  return { onReady: picker.open, pending: picker.pending };
}

/**
 * The phone Studio, laid out for a wide screen: the same greeting, timer, big +, topic box, Reel style button, queue,
 * daily question and spools list, in two columns (upload on the left, everything you've made on the right).
 */
function DesktopStudio({ docs, style, canEdit, queue, name, refresh }: StudioProps) {
  const picker = usePicker();
  useLiveStudio(docs);
  const timer = useTimerReady(docs, queue, picker);
  const [styleOpen, setStyleOpen] = useState(false);
  const [upsellOpen, setUpsellOpen] = useState(false);
  const openStyle = () => (canEdit ? setStyleOpen(true) : setUpsellOpen(true));
  const active = docs.filter((d) => !["ready", "failed"].includes(d.status));
  const done = docs.filter((d) => ["ready", "failed"].includes(d.status));
  const [doneOpen, setDoneOpen] = useState(true);
  const [saved, setSaved] = useState(style);
  return (
    <div className="h-full w-full overflow-y-auto bg-paper" data-testid="studio" data-layout="desktop">
      <QueuedNotice nextAt={queue?.nextAt ?? null} name={nextQueuedName(docs)} />
      {picker.el}
      {/* Middle: hello, credits, the next free reel, and the big + (centred, like the phone) */}
      <section className="mx-auto w-full max-w-[640px] px-8 pt-8">
        <Greeting name={name} />
        <div className="mt-4">
          <CreditBar size="lg" />
        </div>
        {queue && (
          <div className="mt-4">
            <QueueTimer nextAt={queue.nextAt} queued={queue.queued} {...timer} />
          </div>
        )}
        <div className="mt-5 rounded-[28px] border border-line bg-surface px-8 pb-8 pt-10" data-testid="studio-frame">
          {/* Room around the + so its pulse ring never reaches the title */}
          <div className="flex flex-col items-center pb-6 text-center">
            <PlusButton onClick={picker.open} pending={picker.pending} size="lg" />
            <div className="mt-8 font-display text-[24px] leading-tight text-ink">{picker.pending ? "Starting upload" : "Upload a document"}</div>
            <p className="mt-1 text-[13.5px] text-muted">{TYPES_HINT}. Or drop a file anywhere here.</p>
          </div>
          <PromptBox divider={false} className="" />
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={openStyle}
              className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-[13px] text-ink transition-colors hover:border-thread"
              data-testid="style-chip"
              data-tour="studio-style"
            >
              <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" className="shrink-0 text-thread" fill="currentColor">
                <path d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z" />
              </svg>
              Reel style
              {!canEdit && <span className="rounded-[4px] bg-thread px-1.5 py-[1px] text-[10px] font-bold text-paper">PLUS</span>}
            </button>
          </div>
        </div>
      </section>

      {/* Under it, side by side: what's being made, today's question and notifications | the spools */}
      <div className="mx-auto grid w-full max-w-[1120px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-10 px-8 pb-10 pt-8 xl:gap-14">
        <section className="min-w-0">
          {active.length > 0 && <ActiveList docs={active} nextAt={queue?.nextAt ?? null} ready={Boolean(queue?.ready)} flush />}
          {refresh && (
            <div className="pb-5 empty:hidden">
              <DailyRefresh q={refresh} />
            </div>
          )}
          <div className="pb-5 empty:hidden">
            <NotifyCard />
          </div>
          <div className="pb-5 empty:hidden">
            <InviteCard />
          </div>
        </section>
        <section className="min-w-0">
          {done.length > 0 ? (
            <div className="pb-6">
              <button
                type="button"
                onClick={() => setDoneOpen((v) => !v)}
                aria-expanded={doneOpen}
                className="flex w-full items-center justify-between rounded-[16px] border border-line bg-surface px-4 py-3 text-left"
                data-testid="studio-done-toggle"
              >
                <span className="text-[15px] font-medium text-ink">
                  Your spools <span className="text-muted">({done.length})</span>
                </span>
                <ChevronDown size={18} className={`text-muted transition-transform ${doneOpen ? "rotate-180" : ""}`} />
              </button>
              {doneOpen && <DoneList docs={done} flush />}
            </div>
          ) : (
            !active.length && <StarterTopics flush />
          )}
        </section>
      </div>

      <StyleUpsell open={upsellOpen} onClose={() => setUpsellOpen(false)} />
      <Sheet open={styleOpen} onClose={() => setStyleOpen(false)} label="Reel style">
        <div className="max-h-[72dvh] overflow-y-auto">
          <ReelStylePanel initial={saved} canEdit={canEdit} compact onSaved={setSaved} />
        </div>
      </Sheet>
    </div>
  );
}

function MobileStudio({ docs, style, canEdit, email, queue, name, refresh }: StudioProps) {
  const picker = usePicker();
  useLiveStudio(docs);
  const timer = useTimerReady(docs, queue, picker);
  const [styleOpen, setStyleOpen] = useState(false);
  const [upsellOpen, setUpsellOpen] = useState(false);
  // Without Plus, Reel style opens the pop-up with the changing sample reels instead of the locked panel.
  const openStyle = () => (canEdit ? setStyleOpen(true) : setUpsellOpen(true));
  // Still being made vs done: the first show up front, the second behind the "Your spools" pull-down.
  const active = docs.filter((d) => !["ready", "failed"].includes(d.status));
  const done = docs.filter((d) => ["ready", "failed"].includes(d.status));
  const [doneOpen, setDoneOpen] = useState(true); // open by default; the bar still folds it away
  // The sheet remounts the panel each time it opens: keep what was saved meanwhile.
  const [saved, setSaved] = useState(style);
  return (
    <div className="safe-bottom flex h-full w-full flex-col overflow-y-auto bg-paper" data-testid="studio" data-layout="mobile">
      {picker.el}
      <QueuedNotice nextAt={queue?.nextAt ?? null} name={nextQueuedName(docs)} />
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4 ipad:h-16 ipad:px-6">
        <Link href="/" aria-label="Unspool" className="mr-auto">
          <Wordmark size={22} />
        </Link>
        {/* Recharge and the menu up here; the + is in the middle of the page */}
        <RechargeButton />
        <AccountMenu email={email} name={name} onReelStyle={openStyle} />
      </div>

      <div className="mx-auto w-full max-w-[560px] shrink-0 px-4 pb-5 pt-5 ipad:max-w-[680px]">
        {/* Hello, name and the date */}
        <Greeting name={name} />
        {/* Credits, tap for the usage breakdown (Recharge stays in the header) */}
        <div className="mt-4">
          <CreditBar recharge={false} />
        </div>
        {/* The next free reel, above the + */}
        {queue && (
          <div className="mt-4">
            <QueueTimer nextAt={queue.nextAt} queued={queue.queued} {...timer} />
          </div>
        )}
        {/* The big + in the middle: upload a file or photo */}
        {/* Room around the + so its pulse ring (up to 1.25x) never reaches the timer or the title */}
        <div className="flex flex-col items-center pb-5 pt-9">
          <PlusButton onClick={picker.open} pending={picker.pending} size="md" />
          <div className="mt-7 font-display text-[20px] leading-tight text-ink">{picker.pending ? "Starting upload" : "Upload a document"}</div>
          <p className="mt-1 text-[13px] text-muted">{TYPES_HINT}</p>
        </div>
        {/* Or type a topic, under the + */}
        <PromptBox divider={false} className="" />
        {/* Pick the reel style before (or while) uploading: a small button, centred */}
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={openStyle}
            className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-[13px] text-ink transition-colors hover:border-thread"
            data-testid="style-chip"
            data-tour="studio-style"
          >
            <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" className="shrink-0 text-thread" fill="currentColor">
              <path d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z" />
            </svg>
            Reel style
            {!canEdit && <span className="rounded-[4px] bg-thread px-1.5 py-[1px] text-[10px] font-bold text-paper">PLUS</span>}
          </button>
        </div>
      </div>
      {/* Still being made (queued, planning, writing): up front, under the timer */}
      {active.length > 0 && <ActiveList docs={active} nextAt={queue?.nextAt ?? null} ready={Boolean(queue?.ready)} />}
      {/* Once a day: one question from a spool they've already watched; folds away once answered */}
      {refresh && (
        <div className="mx-auto w-full max-w-[560px] shrink-0 px-4 pb-5 empty:hidden ipad:max-w-[680px]">
          <DailyRefresh q={refresh} />
        </div>
      )}
      {/* Turn on notifications (hidden once on, blocked or dismissed) */}
      <div className="mx-auto w-full max-w-[560px] shrink-0 px-4 pb-5 empty:hidden ipad:max-w-[680px]">
        <NotifyCard />
      </div>
      {/* Invite a friend (only while referrals are on) */}
      <div className="mx-auto w-full max-w-[560px] shrink-0 px-4 pb-5 empty:hidden ipad:max-w-[680px]">
        <InviteCard />
      </div>

      {/* Done and watched: behind a pull-down bar, the grid of spools (with Edit to delete) */}
      {done.length > 0 ? (
        <div className="mx-auto w-full max-w-[560px] shrink-0 pb-6 ipad:max-w-[680px]">
          <button
            type="button"
            onClick={() => setDoneOpen((v) => !v)}
            aria-expanded={doneOpen}
            className="mx-4 flex w-[calc(100%-2rem)] items-center justify-between rounded-[16px] border border-line bg-surface px-4 py-3 text-left"
            data-testid="studio-done-toggle"
          >
            <span className="text-[15px] font-medium text-ink">
              Your spools <span className="text-muted">({done.length})</span>
            </span>
            <ChevronDown size={18} className={`text-muted transition-transform ${doneOpen ? "rotate-180" : ""}`} />
          </button>
          {doneOpen && <DoneList docs={done} />}
        </div>
      ) : (
        !active.length && <StarterTopics />
      )}

      <StyleUpsell open={upsellOpen} onClose={() => setUpsellOpen(false)} />
      <Sheet open={styleOpen} onClose={() => setStyleOpen(false)} label="Reel style">
        <div className="max-h-[72dvh] overflow-y-auto">
          <ReelStylePanel initial={saved} canEdit={canEdit} compact onSaved={setSaved} />
        </div>
      </Sheet>
    </div>
  );
}

/** Home for signed-in accounts: upload in the middle, their documents, and the reel style (Plus). */
export function Studio(props: StudioProps) {
  const layout = useLayout();
  if (layout === null) return <div className="h-full w-full bg-paper" />;
  return (
    <>
      {layout === "desktop" ? <DesktopStudio {...props} /> : <MobileStudio {...props} />}
      <WelcomeTour isNew={Boolean(props.isNew)} fresh={Boolean(props.fresh)} email={props.email} />
    </>
  );
}
