"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import type { SpoolDTO } from "@/lib/spool-types";
import { useLaunching, type UploadState } from "../upload/upload-store";
import { reelVars } from "./accent";
import { ParticleField } from "./particle-field";
import { track } from "../analytics/track";
import { NotifyWhenReady } from "../push/notify-ui";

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
      <div className="flex items-center gap-2 text-[12.5px] text-white/70">
        {slow && <span className="shrink-0">Almost there, bigger files take a little longer</span>}
      </div>
    </div>
  );
}

/** The reel shown in the feed while generation runs: real pipeline stage + the status of each planned reel. */
export function LoadingReel({
  spool,
  upload,
  reelIndex = 1,
  failed,
  onRetry,
  bottomInset,
}: {
  spool: SpoolDTO | null;
  upload: UploadState | null;
  reelIndex?: number;
  failed?: boolean;
  onRetry?: () => void;
  bottomInset: number;
}) {
  const launching = useLaunching();
  const reels = spool?.reels ?? [];
  const isError = failed || spool?.status === "failed" || upload?.phase === "error";
  const errorText = upload?.error ?? spool?.error ?? "Something went wrong.";
  // A typed topic too vague to research (older documents carry the earlier wording).
  const vague = /not specific enough|couldn't find enough to study/i.test(errorText);
  // Broke the content rules: retrying the same thing would only add a strike.
  const blocked = /content rules/i.test(errorText);
  const name = spool?.title ?? spool?.fileName ?? upload?.fileName ?? "Your document";
  const stage = stageIndex(spool, upload);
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

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden text-white" style={{ ...reelVars(reelIndex), paddingBottom: bottomInset }}>
      <ParticleField active pulse={stage} />

      {/* Owner's call (Dec 13 2026): the loading isn't the whole screen. A card, like the Full Access one, over the
          reel's dimmed background: what it's writing, the short checklist, how many are ready, and the ways out. */}
      {!isError && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-black/55 px-4 py-6"
          style={{ paddingBottom: bottomInset + 24 }}
          data-testid="loading-card-backdrop"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[340px] rounded-[20px] border border-line bg-surface p-5 shadow-[0_20px_60px_rgba(0,0,0,.5)]"
            data-testid="loading-card"
          >
            <span className="inline-flex max-w-full items-center rounded-full bg-white/[0.08] px-3 py-1 text-[12px] font-medium text-white/70">
              <span className="truncate">{name}</span>
            </span>
            <h2 className="mt-3 font-display text-[24px] leading-[1.05]">
              {reels.length && reelIndex > 1 ? `Writing reel ${reelIndex}` : "Unspooling your doc"}
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-snug text-white/60">
              {`${stage < 3 ? (topic ? "Usually under a minute: it looks the topic up first. " : "Usually under a minute. ") : ""}Reel ${reelIndex} plays here the moment it's ready.`}
            </p>
            <WaitClock since={spool?.createdAt} topic={topic} />
            {launching ? <div className="mt-4 h-[180px]" aria-hidden /> : <UnspoolSteps stage={stage} topic={topic} name={name} pages={spool?.pageCount ?? null} reels={totalReels} reelIndex={reelIndex} />}
            {reels.length > 0 && (
              <div className="mt-4" aria-live="polite">
                <div className="mb-2 flex items-baseline justify-between text-[12px] text-white/60">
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
                          r.status === "ready" ? "var(--thread)" : r.status === "generating" ? "color-mix(in srgb, var(--thread) 40%, transparent)" : "rgba(255,255,255,.12)",
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            <span className="sr-only" aria-live="polite">{line}</span>
            {spool && !spool.id.startsWith("share-") && <NotifyWhenReady />}
            {spool && spool.status === "scripting" && !spool.id.startsWith("share-") && <StopButton id={spool.id} />}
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
            <h2 className="mt-4 font-display text-[26px] leading-[1.05] text-white">{vague ? "Not specific enough" : <>That didn&apos;t work</>}</h2>
            <p className="mt-2 text-[14.5px] leading-snug text-white/65">{vague ? "That's not specific enough to study. Try naming the topic, class or chapter, like \u201cPhotosynthesis, AP Bio\u201d." : errorText}</p>
            <div className="mt-6 flex flex-col gap-2">
              {/* Too vague: retrying the same words won't help, so the way forward is typing a clearer topic */}
              {vague && (
                <Link href="/studio" onClick={(e) => e.stopPropagation()} className="flex min-h-[50px] items-center justify-center rounded-full bg-thread px-5 text-[15.5px] font-semibold text-[#08110e] transition-opacity hover:opacity-90">
                  Type a clearer topic
                </Link>
              )}
              {onRetry && !vague && !blocked && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRetry();
                  }}
                  className="min-h-[50px] rounded-full bg-thread px-5 text-[15.5px] font-semibold text-[#08110e] transition-opacity hover:opacity-90"
                >
                  Try again
                </button>
              )}
              {/* A way out: on iPad and phones the reel screen has no top bar. */}
              <Link
                href="/studio"
                onClick={(e) => e.stopPropagation()}
                className={`flex min-h-[50px] items-center justify-center rounded-full px-5 text-[15.5px] font-semibold transition-colors ${onRetry || vague ? "bg-white/[0.08] text-white hover:bg-white/[0.14]" : "bg-thread text-[#08110e] hover:opacity-90"}`}
              >
                Back to Studio
              </Link>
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
function UnspoolSteps({ stage, topic, name, pages, reels, reelIndex }: { stage: number; topic: boolean; name: string; pages: number | null; reels: number; reelIndex: number }) {
  const short = name.length > 28 ? `${name.slice(0, 27).trimEnd()}…` : name;
  const steps: [string, number][] = [
    [topic ? "Got your topic" : "Uploading", 0],
    [topic ? `Looking up ${short || "your topic"}` : pages && pages > 1 ? `Reading ${pages} pages` : "Reading your document", 1],
    ["Picking the key ideas", 2],
    [reels > 1 ? `Planning ${reels} reels` : "Planning your reels", 2],
    [`Writing and voicing reel ${reelIndex}`, 3],
  ];
  const current = steps.findIndex(([, at]) => at >= stage);
  return (
    <div className="mt-4 rounded-[14px] border border-white/10 bg-black/25 px-3.5 py-3.5" data-testid="unspool-steps">
      <ul className="space-y-2.5">
        {steps.map(([label, at], i) => {
          const done = at < stage;
          const active = !done && i === current;
          return (
            <li key={label} className={`flex items-center gap-3 text-[14.5px] ${done ? "text-white/55" : active ? "text-white" : "text-white/30"}`}>
              {done ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--thread)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
                  <path d="M5 12l5 5 9-10" />
                </svg>
              ) : active ? (
                <span className="relative flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden>
                  <span className="absolute inset-0 animate-spin rounded-full border-2 border-thread/25 border-t-thread" style={{ animationDuration: "0.9s" }} />
                </span>
              ) : (
                <span className="h-4 w-4 shrink-0 rounded-full border-2 border-white/15" aria-hidden />
              )}
              <span className="truncate">{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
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
      className="mt-3 block text-[13px] text-white/60 underline underline-offset-4 hover:text-white disabled:opacity-50"
      data-testid="stop-reels"
    >
      {state === "busy" ? "Stopping…" : state === "err" ? "Couldn't stop. Try again" : "Stop making reels"}
    </button>
  );
}
