"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState, useEffect, useMemo, useRef } from "react";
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
function WaitClock({ since, topic, pool, jobs }: { since?: string; topic: boolean; pool: TickerPool; jobs: string[] }) {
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
      {/* No bar (the owner's call): just how far along it is, with the jobs racing beside it. */}
      <div className="flex items-center gap-2 text-[12.5px] text-white/70">
        <span className="shrink-0">{pct < 90 ? `${Math.round(pct)}% there` : "Almost there, bigger files take a little longer"}</span>
        {/* Restarts when the real stage changes, so the jobs always match what's actually happening. */}
        <TaskTicker key={`${topic}-${pool}`} jobs={jobs} />
      </div>
    </div>
  );
}

type TickerPool = "research" | "read" | "plan" | "write";

// The small jobs racing to 100% beside the main number, one pool per real stage. Each pool is long enough that, at
// about 1.4 s a job, nothing comes round again during a normal wait (the old list of ten looped every 13 s). Labels
// stay short so they fit beside "47% there" on a phone without being cut off.
const TICKS: Record<TickerPool, string[]> = {
  research: [
    "Planning the searches", "Searching the web", "Opening top results", "Reading a .edu page", "Checking who wrote it", "Skipping ads and spam",
    "Reading a .org page", "Checking the dates", "Reading a textbook page", "Skipping thin pages", "Reading a study guide", "Finding definitions",
    "Reading course notes", "Finding key terms", "Pulling out numbers", "Comparing two sources", "Finding examples", "Cross-checking facts",
    "Settling a disagreement", "Checking it's current", "Noting key dates", "Finding the basics", "Finding the big ideas", "Finding common mistakes",
    "Spotting myths", "Finding exam questions", "Finding the harder bits", "Dropping duplicates", "Summing up each source", "Saving the best sources",
    "Searching once more", "Filling in the gaps", "Ordering what to learn", "Double-checking facts",
  ],
  read: [
    "Opening the file", "Checking the format", "Finding the pages", "Reading the title", "Finding headings", "Splitting sections",
    "Removing page numbers", "Reading the intro", "Finding key terms", "Marking bold words", "Underlining definitions", "Spotting dates",
    "Pulling out numbers", "Reading tables", "Reading figure labels", "Reading captions", "Noting formulas", "Checking units",
    "Spotting names", "Finding examples", "Reading lists", "Reading footnotes", "Finding the main idea", "Spotting cause and effect",
    "Finding comparisons", "Noting exceptions", "Spotting steps in order", "Finding vocab words", "Expanding acronyms", "Linking terms to meanings",
    "Noting what's repeated", "Spotting likely test bits", "Reading the summary", "Cleaning up the text", "Counting the words", "Double-checking terms",
  ],
  plan: [
    "Listing every idea", "Ranking ideas", "Grouping related ideas", "Merging duplicates", "Cutting filler", "Finding the hardest idea",
    "Putting basics first", "Ordering the lessons", "One idea per reel", "Sizing each reel", "Choosing reel 1", "Linking reels together",
    "Checking nothing's missed", "Picking examples", "Matching examples to ideas", "Spotting test questions", "Planning the quizzes", "Planning recaps",
    "Naming each reel", "Choosing visuals", "Picking 2D or 3D", "Planning diagrams", "Picking colors", "Setting the pace",
    "Balancing reel lengths", "Checking the order", "Checking coverage", "Locking the plan",
  ],
  write: [
    "Writing the hook", "Writing line 1", "Writing line 2", "Writing line 3", "Writing the payoff", "Trimming extra words",
    "Making it punchier", "Checking facts", "Checking every number", "Checking definitions", "Simplifying jargon", "Adding an example",
    "Adding a comparison", "Adding a memory trick", "Writing the recap", "Writing the quiz question", "Writing wrong answers", "Checking the answer",
    "Shuffling the choices", "Writing the explanation", "Timing captions", "Splitting caption phrases", "Highlighting key words", "Picking visuals",
    "Drawing the diagram", "Labelling the diagram", "Placing the arrows", "Picking icons", "Choosing colors", "Setting the layout",
    "Sizing the text", "Centering the frame", "Choosing a voice", "Recording the voice", "Checking pronunciation", "Adding pauses",
    "Matching voice to captions", "Syncing the visuals", "Adding motion", "Smoothing transitions", "Setting the beat", "Building the end card",
    "Checking the length", "Checking it reads well", "Proofreading", "Checking for repeats", "Final fact check", "Saving the reel",
  ],
};

/** This stage's jobs, with the real page count and reel count woven in where they're known. */
function tickerJobs(pool: TickerPool, pages: number | null, reels: number) {
  const base = TICKS[pool];
  const extra =
    pool === "read" && pages && pages > 1
      ? Array.from({ length: Math.min(pages, 40) }, (_, i) => `Reading page ${i + 1} of ${pages}`)
      : pool === "plan" && reels > 1
        ? Array.from({ length: Math.min(reels, 20) }, (_, i) => `Outlining reel ${i + 1}`)
        : [];
  if (!extra.length) return base;
  // One of the specific ones after every two general ones, in order, so it reads like real progress.
  const out: string[] = [];
  base.forEach((job, i) => {
    out.push(job);
    if (i % 2 === 1 && extra.length) out.push(extra.shift()!);
  });
  return [...out, ...extra];
}

/**
 * Beside the main number: one small job after another racing from 0 to 100% (each takes 0.8 to 2 s, so the rhythm
 * isn't mechanical), so it feels like a lot is happening (the main number moves slowly on purpose).
 */
/** Ticks for job i: 14 to 34 (at 60 ms), the last 4 held at 100%. */
const jobTicks = (i: number) => 14 + ((i * 7919 + 13) % 21);

function TaskTicker({ jobs }: { jobs: string[] }) {
  const [s, setS] = useState({ job: 0, tick: 0 });
  useEffect(() => {
    const id = setInterval(() => setS((p) => (p.tick + 1 >= jobTicks(p.job) ? { job: p.job + 1, tick: 0 } : { job: p.job, tick: p.tick + 1 })), 60);
    return () => clearInterval(id);
  }, []);
  const k = s.tick / (jobTicks(s.job) - 4);
  const pct = Math.min(100, Math.round(100 * (1 - Math.pow(1 - Math.min(1, k), 2))));
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-white/55" aria-hidden data-testid="task-ticker">
      <span className="h-1 w-1 shrink-0 rounded-full bg-thread/70" />
      <span className="truncate">{jobs[s.job % jobs.length]}</span>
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
  const topic = spool?.fileType === "prompt";
  const pool: TickerPool = stage >= 3 ? "write" : stage === 2 ? "plan" : topic ? "research" : "read";
  const totalReels = spool?.totalReels || reels.length;
  const jobs = useMemo(() => tickerJobs(pool, spool?.pageCount ?? null, totalReels), [pool, spool?.pageCount, totalReels]);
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
        <WaitClock since={spool?.createdAt} topic={topic} pool={pool} jobs={jobs} />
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
      ...follow.slice(3).map((q) => `Searching "${q}"`),
      "Skipping pages that are mostly ads",
      "Making sure nothing is out of date",
      "Reading a textbook chapter on it",
      "Cross-checking facts between sources",
      "Settling where two sources disagree",
      "Collecting the definitions",
      "Pulling out the key numbers and dates",
      "Finding the mistakes people usually make",
      "Finding questions that come up in exams",
      "Pulling out the key ideas",
      "Putting the basics before the harder parts",
      "Grouping them into short lessons",
      "Picking an example for each lesson",
      "Planning a quiz question for each reel",
      "Writing a hook for each reel",
      "Timing the captions to the voice",
      "Drawing the diagrams",
    ];
  }
  const subj = subjectOf(name);
  return [
    subj ? `Reading ${subj}` : "Reading every page",
    "Finding the headings and sections",
    subj ? `Marking key terms in ${subj}` : "Marking key terms",
    "Underlining definitions",
    "Checking definitions against textbooks",
    "Pulling out dates and numbers",
    "Reading the tables and figure labels",
    "Noting formulas and units",
    subj ? `Finding examples in ${subj}` : "Finding worked examples",
    "Spotting what the document repeats",
    "Spotting likely test questions",
    "Cutting out filler and repeats",
    "Ranking the ideas by importance",
    "Putting the basics before the harder parts",
    "Grouping ideas into short lessons",
    "Picking an example for each lesson",
    "Planning a quiz question for each reel",
    "Writing a hook for each reel",
    "Timing the captions to the voice",
    "Drawing the diagrams",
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
