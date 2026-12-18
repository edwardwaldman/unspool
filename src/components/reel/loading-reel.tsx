"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import type { SpoolDTO } from "@/lib/spool-types";
import { useLaunching, type UploadState } from "../upload/upload-store";
import { ParticleField } from "./particle-field";
import { track } from "../analytics/track";
import { NotifyWhenReady } from "../push/notify-ui";
import { useExperiments } from "../analytics/experiments";
import { LOADING_SWITCH_MS, type ExperimentKey } from "@/lib/experiments-shared";
import { stripMarkup } from "@/lib/markup";
import { BackGuardSheet, useBackGuard } from "./back-guard";
import { useSessionUser } from "../auth/use-session";
import { failureView } from "./failure-view";

/** The loading_5s A/B test: logged as seen when a real upload's loading card shows. */
const LOADING_TESTS: ExperimentKey[] = ["loading_5s"];
const NO_TESTS: ExperimentKey[] = [];

const STAGES = ["Upload", "Read", "Plan", "Write"] as const;

/** Where generation is: 0 upload, 1 read, 2 plan, 3 write reels, 4 done. */
export function stageIndex(spool: SpoolDTO | null, upload: UploadState | null) {
  if (!spool || spool.status === "uploading") return upload?.phase === "starting" ? 1 : 0;
  switch (spool.status) {
    case "uploaded":
    case "extracting":
      return 1;
    case "planning":
      return 2;
    case "ready":
      return 4;
    default:
      return 3;
  }
}

/** One plain line saying what's happening right now, from the real pipeline status. */
export function stageLine(spool: SpoolDTO | null, upload: UploadState | null) {
  const stage = stageIndex(spool, upload);
  const reels = spool?.reels ?? [];
  const ready = reels.filter((r) => r.status === "ready").length;
  const total = spool?.totalReels || reels.length;
  const n = (v: number | null | undefined, unit: string) => (v ? `${v.toLocaleString("en-US")} ${unit}` : null);
  if (stage === 0) return upload?.phase === "creating" ? "Preparing your upload" : "Uploading your file";
  if (stage === 1) return spool?.fileType === "prompt" ? "Researching your topic on the web" : "Reading your document";
  if (stage === 2) {
    const size = n(spool?.pageCount, spool?.pageCount === 1 ? "page" : "pages") ?? n(spool?.wordCount, "words");
    return size ? `Planning your reels from ${size}` : "Planning your reels";
  }
  if (stage === 3) {
    const writing = reels.find((r) => r.status === "generating");
    return writing ? `Writing reel ${writing.index}, ${ready} of ${total} ready` : `Writing reels, ${ready} of ${total} ready`;
  }
  return "All reels written";
}

// Measured on real uploads (first reel ready, last 14 days, Nov 2026): 80% of documents within ~75 s,
// 80% of typed topics within ~115 s. Past this, a line says bigger files take longer; never shown as a promise.
const MOST_READY_BY_S = { doc: 75, topic: 115 };

/**
 * The jobs racing beside the heading while the first reel is made. No overall percentage (the owner's call, Dec 8
 * 2026): reels now arrive while a paced number still read about 20-35%, so it looked stuck. Only after the usual
 * time for this kind of upload does a line say bigger files take a little longer.
 */
function WaitClock({ since, topic }: { since?: string; topic: boolean }) {
  // Starts empty and fills on the first tick, so the server and browser render the same thing.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const start = since ? Date.parse(since) : NaN;
  if (now === null || !Number.isFinite(start)) return null;
  const elapsed = Math.max(0, (now - start) / 1000);
  const slow = elapsed >= (topic ? MOST_READY_BY_S.topic : MOST_READY_BY_S.doc);
  return (
    <div className="mt-2" aria-live="off" data-testid="wait-clock">
      {/* No bar and no percentage (the owner's calls): just the jobs racing, plus a line if it runs long. */}
      <div className="flex items-center gap-2 text-[14px] text-muted">
        {/* Free to wrap: at 14px this line is about 277px wide, wider than the card's text on a 360px-wide phone. */}
        {slow && <span>Almost there, bigger files take a little longer</span>}
      </div>
    </div>
  );
}

/** The loading card stays up at least this long, ticking through every step (owner, Dec 13). */
export const LOADING_MIN_MS = 8000;

/** When each feed slot first showed its loading card, and the slots whose hold is over (module-wide: survives re-renders). */
const firstShown = new Map<string, number>();
const holdDone = new Set<string>();
/** Slots whose card was up while their reel was really being made (not just while the feed fetched it). */
const sawWork = new Set<string>();

/**
 * Keeps a slot's loading card up until LOADING_MIN_MS after it first showed, even once its reel is ready. A reel that
 * was ready before the card was ever on screen (a slot rendered off screen, the next reel written in the background)
 * is never held. Nor is one the card only covered while the feed was still fetching rows (`working` never true): a
 * visitor coming back to a finished reel (from checkout, a reload) gets it at once instead of an 8 s replay of steps.
 */
export function useLoadingHold(key: string, loading: boolean, onScreen: boolean, working = true): { held: boolean } {
  const [, bump] = useState(0);
  useEffect(() => {
    if (loading) {
      // No re-render needed: the steps read this on their own 250 ms tick.
      if (onScreen && !firstShown.has(key)) {
        firstShown.set(key, Date.now());
        holdDone.delete(key);
      }
      if (working) sawWork.add(key);
      return;
    }
    const at = firstShown.get(key);
    if (at === undefined || holdDone.has(key)) return;
    const end = () => {
      holdDone.add(key);
      bump((n) => n + 1);
    };
    // Only ever saw the fetch, never a reel being made: release at once.
    const t = window.setTimeout(end, sawWork.has(key) ? Math.max(0, at + LOADING_MIN_MS - Date.now()) : 0);
    return () => window.clearTimeout(t);
  }, [key, loading, onScreen, working]);
  return { held: !loading && firstShown.has(key) && !holdDone.has(key) && sawWork.has(key) };
}

/** The reel shown in the feed while generation runs: real pipeline stage + the status of each planned reel. */
export function LoadingReel({
  spool,
  upload,
  reelIndex = 1,
  failed,
  onRetry,
  bottomInset,
  finishing = false,
  holdKey,
}: {
  spool: SpoolDTO | null;
  upload: UploadState | null;
  reelIndex?: number;
  failed?: boolean;
  /** Try again (the button shows "Trying again…" until a returned promise settles). */
  onRetry?: () => void | Promise<void>;
  bottomInset: number;
  /** The reel is ready but the card is held to LOADING_MIN_MS: the steps finish ticking off. */
  finishing?: boolean;
  /** The feed slot's key: the steps tick off over LOADING_MIN_MS from when that slot first showed the card. */
  holdKey?: string;
}) {
  const launching = useLaunching();
  // Stop and notifications need an account (both routes answer a signed-out visitor 401): shown to signed-in viewers.
  const signedIn = Boolean(useSessionUser());
  const reels = spool?.reels ?? [];
  const isError = failed || spool?.status === "failed" || upload?.phase === "error";
  const failure = failureView(spool, upload, reelIndex, failed);
  const errorText = failure.text;
  const [retrying, setRetrying] = useState(false);
  // A typed topic too vague to research (older documents carry the earlier wording).
  const vague = /not specific enough|couldn't find enough to study/i.test(errorText);
  // Broke the content rules: retrying the same thing would only add a strike.
  const blocked = /content rules/i.test(errorText);
  const name = spool?.title ?? spool?.fileName ?? upload?.fileName ?? "Your document";
  const stage = finishing ? 4 : stageIndex(spool, upload);
  const ready = reels.filter((r) => r.status === "ready").length;
  const line = stageLine(spool, upload);
  const topic = spool?.fileType === "prompt";
  const totalReels = spool?.totalReels || reels.length;
  // How long people watch the loading screen (owner panel): shown, then how long and how far it got when it goes.
  const seen = useRef({ at: 0, stage: 0 });
  useEffect(() => {
    seen.current.stage = stage;
  }, [stage]);
  useEffect(() => {
    const it = seen.current;
    it.at = Date.now();
    track("loading_shown", spool?.fileType ?? upload?.fileName?.split(".").pop() ?? "");
    return () => track("loading_left", `${Math.round((Date.now() - it.at) / 1000)}s, ${STAGES[it.stage] ?? ""}`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // loading_5s A/B test. "test": 5 s after the card shows, it changes to keep people watching: reel N's own title and
  // opening line from their plan as soon as they exist, else a short "almost there" with the real current step. Only
  // real content from their upload is ever shown. "control": the card as before.
  const realUpload = Boolean(spool) && !spool!.id.startsWith("share-") && !spool!.demo;
  const exp = useExperiments(realUpload && !isError ? LOADING_TESTS : NO_TESTS);
  const [past5, setPast5] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setPast5(true), LOADING_SWITCH_MS);
    return () => window.clearTimeout(t);
  }, []);
  const teaser = realUpload && past5 && exp?.variants.loading_5s === "test";
  const mine = reels.find((r) => r.index === reelIndex);
  const teaserTitle = mine?.title ? stripMarkup(mine.title).trim() : "";
  const teaserHook = mine?.hook ? stripMarkup(mine.hook).trim() : "";
  // First back press while reel 1 of a real upload is still being made asks before leaving (see useBackGuard).
  const guard = useBackGuard(realUpload && !isError && !finishing && reelIndex === 1 && ready === 0);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-paper text-ink" style={{ paddingBottom: bottomInset }}>
      <ParticleField active pulse={stage} />
      <BackGuardSheet open={guard.asking} onStay={guard.stay} onLeave={guard.leave} />

      {/* Owner's call (Dec 13 2026): the loading isn't the whole screen. A card, like the Full Access one, over the
          reel's dimmed background: what it's writing, the short checklist, how many are ready, and the ways out. */}
      {!isError && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-black/40 px-6 py-6"
          style={{ paddingBottom: bottomInset + 24 }}
          data-testid="loading-card-backdrop"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[350px] rounded-[28px] bg-surface p-6 shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
            data-testid="loading-card"
          >
            {teaser ? (
              <LoadingTeaser reelIndex={reelIndex} title={teaserTitle} hook={teaserHook} line={finishing ? "Ready" : line} />
            ) : (
              <>
                <h2 className="font-display text-[24px] leading-[1.05] text-ink">
                  {reels.length && reelIndex > 1 ? `Writing reel ${reelIndex}` : "Unspooling your doc"}
                </h2>
                <p className="mt-1.5 text-[14px] leading-snug text-muted">
                  {`${stage < 3 ? (topic ? "Usually under a minute: it looks the topic up first. " : "Usually under a minute. ") : ""}Reel ${reelIndex} plays here the moment it's ready.`}
                </p>
                <WaitClock since={spool?.createdAt} topic={topic} />
                {launching ? <div className="mt-4 h-[180px]" aria-hidden /> : <UnspoolSteps stage={stage} topic={topic} pages={spool?.pageCount ?? null} reels={totalReels} reelIndex={reelIndex} holdKey={holdKey} finishing={finishing} />}
              </>
            )}
            {reels.length > 0 && (
              <div className="mt-4" aria-live="polite">
                <div className="mb-2 flex items-baseline justify-between text-[12px] text-muted">
                  <span>Your {reels.length} reels</span>
                  <span className="font-mono">
                    {ready}/{reels.length} ready
                  </span>
                </div>
                <div className="flex gap-1">
                  {reels.map((r) => (
                    <div
                      key={r.id}
                      className="h-1 flex-1 rounded-full"
                      style={{
                        background:
                          r.status === "ready" ? "var(--thread)" : r.status === "generating" ? "color-mix(in srgb, var(--thread) 40%, transparent)" : "rgba(255,255,255,.08)",
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            <span className="sr-only" aria-live="polite">{line}</span>
            {spool && !spool.id.startsWith("share-") && signedIn && <NotifyWhenReady />}
            {spool && spool.status === "scripting" && !spool.id.startsWith("share-") && signedIn && <StopButton id={spool.id} />}
          </motion.div>
        </motion.div>
      )}
      {/* Failed: a pop-up card over the dimmed particles, with a clear way forward */}
      {isError && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]"
          role="alertdialog"
          aria-label="That didn't work"
          onClick={(e) => e.stopPropagation()}
          data-testid="loading-error"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 340, damping: 30, delay: 0.05 }}
            className="w-full max-w-[360px] rounded-[26px] border border-white/10 bg-[#13201b]/95 p-6 shadow-[0_24px_70px_rgba(0,0,0,.55)]"
          >
            <span className="inline-flex max-w-full items-center rounded-full bg-white/[0.08] px-3 py-1 text-[12.5px] font-medium text-white/70">
              <span className="truncate">{name}</span>
            </span>
            <h2 className="mt-4 font-display text-[26px] leading-[1.05] text-white">{vague ? "Not specific enough" : failure.stopped ? "Stopped" : <>That didn&apos;t work</>}</h2>
            <p className="mt-2 text-[14.5px] leading-snug text-white/65">{vague ? "That's not specific enough to study. Try naming the topic, class or chapter, like \u201cPhotosynthesis, AP Bio\u201d." : errorText}</p>
            <div className="mt-6 flex flex-col gap-2">
              {/* Too vague: retrying the same words won't help, so the way forward is typing a clearer topic */}
              {vague && (
                <Link href="/studio" onClick={(e) => e.stopPropagation()} className="flex min-h-[50px] items-center justify-center rounded-full bg-thread px-5 text-[15.5px] font-semibold text-[#08110e] transition-opacity hover:opacity-90">
                  Type a clearer topic
                </Link>
              )}
              {/* Retrying can't help (the file can't be made into reels, or the reel is out of tries): the way forward is
                  uploading, where Try again used to reload the same card with no word. */}
              {failure.final && !vague && (
                <Link href="/studio" onClick={(e) => e.stopPropagation()} className="flex min-h-[50px] items-center justify-center rounded-full bg-thread px-5 text-[15.5px] font-semibold text-[#08110e] transition-opacity hover:opacity-90" data-testid="upload-instead">
                  {failure.upload}
                </Link>
              )}
              {onRetry && !vague && !blocked && !failure.final && (
                <button
                  type="button"
                  disabled={retrying}
                  onClick={(e) => {
                    e.stopPropagation();
                    setRetrying(true);
                    void Promise.resolve(onRetry()).finally(() => setRetrying(false));
                  }}
                  className="min-h-[50px] rounded-full bg-thread px-5 text-[15.5px] font-semibold text-[#08110e] transition-opacity hover:opacity-90 disabled:opacity-60"
                  data-testid="try-again"
                >
                  {retrying ? "Trying again…" : "Try again"}
                </button>
              )}
              {/* A way out: on iPad and phones the reel screen has no top bar. */}
              {!(failure.final && !vague) && (
                <Link
                  href="/studio"
                  onClick={(e) => e.stopPropagation()}
                  className={`flex min-h-[50px] items-center justify-center rounded-full px-5 text-[15.5px] font-semibold transition-colors ${onRetry || vague ? "bg-white/[0.08] text-white hover:bg-white/[0.14]" : "bg-thread text-[#08110e] hover:opacity-90"}`}
                >
                  Back to Studio
                </Link>
              )}
              <Link href="/" onClick={(e) => e.stopPropagation()} className="py-2 text-center text-[14px] text-white/55 hover:text-white">
                Home
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}

    </div>
  );
}

/**
 * While the reel is made: four or five short steps that tick off as the real pipeline moves (Upload, Read, Plan,
 * Write), the current one with a spool unwinding beside it. Replaces the mini game and the long research log: the
 * owner wanted it concise (Dec 13).
 */
function UnspoolSteps({ stage, topic, pages, reels, reelIndex, holdKey, finishing }: { stage: number; topic: boolean; pages: number | null; reels: number; reelIndex: number; holdKey?: string; finishing?: boolean }) {
  // Steps also tick off on a clock (one every LOADING_MIN_MS / steps), never ahead of the real stage by more than the
  // last one: it stays on "Writing and voicing" until the reel is really ready, then finishes.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);
  const steps: [string, number][] = [
    [topic ? "Got your topic" : "Uploading", 0],
    [topic ? "Looking up your topic" : pages && pages > 1 ? `Reading ${pages} pages` : "Reading your document", 1],
    ["Picking the key ideas", 2],
    [reels > 1 ? `Planning ${reels} reels` : "Planning your reels", 2],
    [`Writing and voicing reel ${reelIndex}`, 3],
  ];
  // Once the reel is ready (finishing) the last steps still tick off on the clock rather than all at once.
  const realDone = steps.filter(([, at]) => at < (finishing ? Math.min(stage, 3) : stage)).length;
  const per = LOADING_MIN_MS / steps.length;
  const shownAt = holdKey ? firstShown.get(holdKey) : undefined;
  const clockDone = shownAt ? Math.floor((now - shownAt) / per) : 0;
  const doneCount = Math.max(realDone, Math.min(clockDone, finishing ? steps.length : steps.length - 1));
  const current = doneCount < steps.length ? doneCount : -1;
  return (
    <div className="mt-4" data-testid="unspool-steps">
      <ul className="space-y-2.5">
        {steps.map(([label], i) => {
          const done = i < doneCount;
          const active = !done && i === current;
          return (
            <li key={label} className={`flex items-center gap-3 text-[14px] ${done ? "text-muted" : active ? "font-semibold text-ink" : "text-muted opacity-40"}`}>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-thread text-paper" : active ? "border-2 border-thread" : "border-2 border-white/15"}`} aria-hidden>
                {done ? (
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                ) : active ? (
                  <motion.span className="h-1.5 w-1.5 rounded-full bg-thread" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 0.9, repeat: Infinity }} />
                ) : null}
              </span>
              <span className="truncate">
                {label}
                {active ? "…" : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * loading_5s "test" arm, from 5 s on: reel N's real title and opening line (its hook) from the plan once it exists;
 * until then a short "almost there" with the real current step. Never invented text.
 */
function LoadingTeaser({ reelIndex, title, hook, line }: { reelIndex: number; title: string; hook: string; line: string }) {
  const dots = (
    <span className="inline-flex gap-1 align-middle" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-thread" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }} />
      ))}
    </span>
  );
  if (!title) {
    return (
      <div data-testid="loading-teaser" data-teaser="almost">
        <h2 className="font-display text-[26px] leading-[1.05] text-ink">Almost there {dots}</h2>
        <p className="mt-2 text-[14px] leading-snug text-muted">{line}. Reel {reelIndex} plays here the moment it&apos;s ready.</p>
      </div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} data-testid="loading-teaser" data-teaser="reel">
      <div className="text-[12.5px] font-semibold uppercase tracking-wide text-thread">Reel {reelIndex}, up next</div>
      <h2 className="mt-1.5 font-display text-[25px] leading-[1.08] text-ink">{title}</h2>
      {hook && <p className="mt-3 border-l-2 border-thread pl-3 text-[15px] italic leading-snug text-ink/85">{hook}</p>}
      <p className="mt-4 flex items-center gap-2 text-[14px] text-muted">
        {dots}
        <span>{line}</span>
      </p>
    </motion.div>
  );
}

/** Stop making this document's reels (the ones already made stay; Retry resumes the rest). */
function StopButton({ id }: { id: string }) {
  const [state, setState] = useState<"idle" | "busy" | "err">("idle");
  return (
    <button
      type="button"
      disabled={state === "busy"}
      onClick={async () => {
        if (!window.confirm("Stop making this document's reels? Reels already made stay, and you can retry the rest later.")) return;
        setState("busy");
        const res = await fetch(`/api/documents/${id}/stop`, { method: "POST" }).catch(() => null);
        if (!res?.ok) return setState("err");
        setState("idle");
        window.dispatchEvent(new Event("unspool:reload"));
      }}
      // 44px tall (the 13px link alone was about 18px), keeping its place under the card's last line.
      className="-mb-3 mt-0.5 flex min-h-[44px] items-center text-[14px] text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50"
      data-testid="stop-reels"
    >
      {state === "busy" ? "Stopping…" : state === "err" ? "Couldn't stop. Try again" : "Stop making reels"}
    </button>
  );
}
