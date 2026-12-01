"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import type { SpoolDTO } from "@/lib/spool-types";
import { useLaunching, type UploadState } from "../upload/upload-store";
import { searchesFor, subjectOf } from "../upload/launch-card";
import { reelAccent, reelVars } from "./accent";
import { ParticleField } from "./particle-field";
import { ThreadGame } from "./thread-game";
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
// 80% of typed topics within ~115 s. Used to pace the progress bar, never shown as a promise.
const MOST_READY_BY_S = { doc: 75, topic: 115 };

/**
 * How far along the first reel is, as a bar (not a countdown): fills towards ~90% over the usual time for this kind
 * of upload, then creeps on slowly, and only completes when the reel is actually ready (the feed swaps it in).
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
  const target = topic ? MOST_READY_BY_S.topic : MOST_READY_BY_S.doc;
  const pct = elapsed < target ? (elapsed / target) * 90 : Math.min(97, 90 + (elapsed - target) / 12);
  return (
    <div className="mt-3 max-w-[320px]" aria-live="off" data-testid="wait-clock">
      <div className="h-2 overflow-hidden rounded-full bg-white/12">
        <div className="h-full rounded-full bg-thread transition-[width] duration-500 ease-out" style={{ width: `${pct.toFixed(1)}%` }} />
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-[12.5px] text-white/70">
        <span className="shrink-0">{pct < 90 ? `${Math.round(pct)}% there` : "Almost there, bigger files take a little longer"}</span>
        <TaskTicker topic={topic} />
      </div>
    </div>
  );
}

const TICKS_DOC = ["Reading pages", "Finding key terms", "Checking dates", "Matching definitions", "Ranking ideas", "Writing hooks", "Timing captions", "Picking visuals", "Building the quiz", "Recording voice"];
const TICKS_TOPIC = ["Searching sources", "Reading pages", "Checking facts", "Cross-checking", "Ranking ideas", "Writing hooks", "Timing captions", "Picking visuals", "Building the quiz", "Recording voice"];

/**
 * Beside the main bar: one small job after another racing from 0 to 100% in about a second, so it feels like a lot is
 * happening (the main bar moves slowly on purpose).
 */
function TaskTicker({ topic }: { topic: boolean }) {
  const list = topic ? TICKS_TOPIC : TICKS_DOC;
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((n) => n + 1), 60);
    return () => clearInterval(id);
  }, []);
  const per = 22; // ticks per job (about 1.3 s)
  const job = Math.floor(t / per) % list.length;
  const k = (t % per) / (per - 4);
  const pct = Math.min(100, Math.round(100 * (1 - Math.pow(1 - Math.min(1, k), 2))));
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-white/55" aria-hidden data-testid="task-ticker">
      <span className="h-1 w-1 shrink-0 rounded-full bg-thread/70" />
      <span className="truncate">{list[job]}</span>
      <span className={`shrink-0 font-mono tabular-nums ${pct === 100 ? "text-thread" : "text-white/80"}`}>{pct}%</span>
    </span>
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
    <div className="relative flex h-full w-full flex-col overflow-hidden px-6 text-white" style={{ ...reelVars(reelIndex), paddingBottom: bottomInset + 28 }}>
      <ParticleField active pulse={stage} />

      {!isError && (
      <div className="relative z-10 pt-[64px]">
        <div className="truncate text-[13px] font-medium text-white/70">{name}</div>
        <h2 className="mt-4 font-display text-[32px] leading-[1.02]">
          {reels.length && reelIndex > 1 ? `Writing reel ${reelIndex}.` : "Unspooling your doc."}
        </h2>
        <p className="mt-2 text-[14.5px] text-muted">
          {`${stage < 3 ? (spool?.fileType === "prompt" ? "Usually a minute or two: it researches the topic first. " : "Usually about a minute. ") : ""}Reel ${reelIndex} plays here the moment it's ready.`}
        </p>
        <WaitClock since={spool?.createdAt} topic={spool?.fileType === "prompt"} />
        {spool && !spool.id.startsWith("share-") && <NotifyWhenReady />}
        {spool && spool.status === "scripting" && !spool.id.startsWith("share-") && <StopButton id={spool.id} />}
      </div>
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

      {/* Something to watch while it's made: the document turning into reels */}
      {/* Something to do while it's made: the catch-the-key-ideas mini game */}
      {/* The game waits for the "Unspooling" card to finish: it used to start (and score, and lose lives) underneath it. */}
      {!isError && <div className="relative z-10">{launching ? <div className="mt-6 h-[250px]" aria-hidden /> : <ThreadGame />}</div>}
      {!isError && (
        <div className="relative z-10 mt-6 grid grid-cols-4 gap-1.5">
          {STAGES.map((s, i) => (
            <div key={s}>
              <div className="h-[3px] overflow-hidden bg-white/15">
                <div
                  className={`h-full ${i === stage ? "animate-pulse" : ""}`}
                  style={{ width: i <= stage ? "100%" : "0%", background: i < stage ? "#fff" : "var(--thread)" }}
                />
              </div>
              <div className="mt-2 text-[13px] font-medium" style={{ color: i === stage ? "var(--thread)" : i < stage ? "#fff" : "rgba(255,255,255,.5)" }}>
                {s}
              </div>
            </div>
          ))}
        </div>
      )}
      {!isError && (
        <div className="relative z-10 mt-4 flex items-center gap-2.5 font-mono text-[12px] text-ink/85" aria-live="polite">
          <span className="h-2 w-2 shrink-0 animate-pulse bg-thread" />
          {line}
        </div>
      )}

      <div className="relative z-10 mt-auto pt-5">
        {reels.length > 0 ? (
          <>
            <div className="mb-3 flex items-baseline justify-between">
              <span className="label">Your {reels.length} reels</span>
              <span className="font-mono text-[11px] text-muted">
                {ready}/{reels.length} ready
              </span>
            </div>
            <div className="mb-4 flex gap-1">
              {reels.map((r) => (
                <div
                  key={r.id}
                  className="h-1 flex-1"
                  style={{
                    background:
                      r.status === "ready" ? "var(--thread)" : r.status === "generating" ? "color-mix(in srgb, var(--thread) 40%, transparent)" : "var(--border)",
                  }}
                />
              ))}
            </div>
            <div className="space-y-1">
              {/* The first few, so the animation keeps the room; the bar above shows them all */}
              {reels.slice(0, 5).map((r, i) => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.06 }}
                  className="flex items-center gap-3 border-b border-white/[0.08] px-0.5 py-1.5 text-[13px]"
                >
                  <span className="h-[18px] w-[10px] shrink-0" style={{ background: reelAccent(r.index), opacity: r.status === "ready" ? 1 : 0.4 }} aria-hidden />
                  <span className={`truncate ${r.index === reelIndex ? "text-thread" : "text-white/85"}`}>{r.title}</span>
                  <span className="ml-auto text-[11px] font-medium text-white/60">
                    {r.status === "ready" ? "ready" : r.status === "generating" ? "writing" : r.locked ? "locked" : r.status === "failed" ? "failed" : "queued"}
                  </span>
                </motion.div>
              ))}
              {reels.length > 5 && <div className="pt-1 text-[12px] text-white/50">+ {reels.length - 5} more</div>}
            </div>
          </>
        ) : (
          !isError && <WorkLog name={spool?.title ?? spool?.fileName ?? upload?.fileName ?? ""} topic={spool?.fileType === "prompt"} />
        )}
      </div>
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

/** What the work log says it's doing, specific to this document or topic. */
function workLines(name: string, topic: boolean) {
  if (topic) {
    const [, ...follow] = searchesFor(name || "your topic");
    return [
      ...follow.slice(0, 3).map((q) => `Searching "${q}"`),
      "Reading a .edu source",
      "Reading a .org source",
      "Checking who published each source",
      "Making sure nothing is out of date",
      "Cross-checking facts between sources",
      "Pulling out the key ideas",
      "Grouping them into short lessons",
      "Writing a hook for each reel",
    ];
  }
  const subj = subjectOf(name);
  return [
    subj ? `Reading ${subj}` : "Reading every page",
    subj ? `Marking key terms in ${subj}` : "Marking key terms",
    "Underlining definitions",
    "Checking definitions against textbooks",
    "Pulling out dates and numbers",
    subj ? `Finding examples in ${subj}` : "Finding worked examples",
    "Spotting likely test questions",
    "Grouping ideas into short lessons",
    "Writing a hook for each reel",
  ];
}

/**
 * Before the reel list exists: a little log of the work, typed out one line at a time (the finished ones tick
 * off above it). It replaces three grey shimmer bars that said nothing about the document.
 */
function WorkLog({ name, topic }: { name: string; topic: boolean }) {
  const lines = workLines(name, topic).join("\n");
  const [done, setDone] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    const list = lines.split("\n");
    let i = 0, n = 0, id = 0;
    const tick = () => {
      const line = list[i % list.length];
      n++;
      setTyped(line.slice(0, n));
      if (n < line.length) return (id = window.setTimeout(tick, 32));
      // Hold the finished line, then tick it off and start the next (looping, if it's still working).
      id = window.setTimeout(() => {
        setDone((d) => [...d, line].slice(-2));
        setTyped("");
        i++;
        n = 0;
        id = window.setTimeout(tick, 250);
      }, 1700);
    };
    id = window.setTimeout(tick, 300);
    return () => window.clearTimeout(id);
  }, [lines]);
  return (
    <div className="space-y-1.5 font-mono text-[12px]" aria-hidden data-testid="work-log">
      {done.map((l, k) => (
        <motion.div key={`${k}-${l}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 text-white/45">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--thread)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <path d="M5 12l5 5 9-10" />
          </svg>
          <span className="truncate">{l}</span>
        </motion.div>
      ))}
      <div className="flex items-center gap-2 text-white/85">
        <span className="h-[11px] w-[11px] shrink-0 rounded-full border-2 border-thread/70" />
        <span className="flex min-w-0 items-center">
          <span className="truncate">{typed}</span>
          <span className="typing-caret ml-px inline-block h-[1.1em] w-[1.5px] shrink-0 bg-thread" />
        </span>
      </div>
    </div>
  );
}
