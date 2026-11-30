"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useLaunching, type LaunchKind } from "./upload-store";

// What it's doing, in order. A typed topic really is researched on the web first (claude.ts researchTopic runs web
// searches), so its card shows a search; files and photos are read page by page.
const STEPS: Record<LaunchKind, string[]> = {
  topic: ["Searching the web", "Reading the best sources", "Checking facts against each other", "Pulling out the key ideas", "Planning your reels"],
  file: ["Reading every page", "Finding the key ideas", "Checking definitions and numbers", "Planning your reels"],
  photo: ["Reading the text in your photo", "Finding the key ideas", "Checking definitions and numbers", "Planning your reels"],
};
const STEP_MS = 800;
/** A topic's search gets a little longer per step, so the research is there to see. */
const TOPIC_STEP_MS = 1900;

/**
 * The card in the middle of the screen the moment someone starts an unspool: a checklist that works through what
 * it's doing (and, for a topic, a little live search), until the real loading screen (the feed) takes over.
 */
export function LaunchCard() {
  const launch = useLaunching();
  const [step, setStep] = useState(0);
  const steps = STEPS[launch?.kind ?? "file"];
  useEffect(() => {
    if (!launch) return;
    const t = setInterval(() => setStep((s) => Math.min(steps.length - 1, s + 1)), launch.kind === "topic" ? TOPIC_STEP_MS : STEP_MS);
    return () => {
      clearInterval(t);
      setStep(0);
    };
  }, [launch, steps.length]);

  return (
    <AnimatePresence>
      {launch && (
        <motion.div
          key="launch"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 px-6 backdrop-blur-[3px]"
          role="status"
          aria-live="polite"
          data-testid="launch-card"
        >
          <motion.div
            initial={{ scale: 0.9, y: 14 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="w-full max-w-[350px] rounded-[28px] bg-surface px-6 pb-6 pt-7 shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
          >
            <div className="flex items-center gap-3.5">
              {/* a spool unwinding */}
              <div className="relative h-11 w-11 shrink-0">
                <motion.span className="absolute inset-0 rounded-full border-[4px] border-thread/25 border-t-thread" animate={{ rotate: 360 }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }} />
                <span className="absolute inset-[15px] rounded-full bg-thread" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-[21px] leading-tight text-ink">Unspooling</div>
                <div className="truncate text-[13.5px] text-muted">{launch.title}</div>
              </div>
            </div>

            {launch.kind === "topic" && <SearchPanel query={launch.title} step={step} />}

            {/* the checklist */}
            <ul className="mt-5 space-y-2.5">
              {steps.map((label, i) => {
                const done = i < step;
                const now = i === step;
                return (
                  <motion.li key={label} initial={{ opacity: 0, x: -6 }} animate={{ opacity: i <= step ? 1 : 0.35, x: 0 }} transition={{ delay: i * 0.05, duration: 0.25 }} className="flex items-center gap-3 text-[14px]">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-thread text-paper" : now ? "border-2 border-thread" : "border-2 border-white/15"}`}>
                      {done ? (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      ) : now ? (
                        <motion.span className="h-1.5 w-1.5 rounded-full bg-thread" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 0.9, repeat: Infinity }} />
                      ) : null}
                    </span>
                    <span className={done ? "text-muted" : now ? "font-semibold text-ink" : "text-muted"}>
                      {label}
                      {now ? "…" : ""}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A topic's live search: the query in a search bar, then result rows found and read one by one. */
function SearchPanel({ query, step }: { query: string; step: number }) {
  const rows = [0, 1, 2, 3];
  return (
    <div className="mt-5 rounded-[18px] bg-paper p-3" aria-hidden>
      <div className="flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-2 text-[13px] text-ink">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="shrink-0 text-thread">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <span className="min-w-0 truncate">{query}</span>
      </div>
      <div className="mt-2.5 space-y-2">
        {rows.map((r) => {
          const found = step >= 1 || r < 1;
          const read = step >= 1 + r * 0.75;
          return (
            <motion.div key={r} initial={{ opacity: 0, y: 4 }} animate={{ opacity: found ? 1 : 0.25, y: 0 }} transition={{ delay: r * 0.18 + 0.2, duration: 0.3 }} className="flex items-center gap-2.5">
              {/* a site's favicon: a little page in a coloured tile */}
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px]" style={{ background: read ? ["#3b5bdb33", "#e8590c33", "#2b8a3e33", "#9c36b533"][r] : "rgba(255,255,255,.06)", color: read ? ["#91a7ff", "#ffa94d", "#8ce99a", "#e599f7"][r] : "rgba(255,255,255,.4)" }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
                  <path d="M14 3v5h5M9 13h6M9 17h4" />
                </svg>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                {/* the blurred title line ends in the site's kind (.org, .edu...) */}
                <span className="flex items-center gap-1.5">
                  <motion.span className="h-2 rounded-full bg-white/15" style={{ width: `${[62, 50, 68, 44][r]}%` }} animate={found && !read ? { opacity: [0.5, 1, 0.5] } : { opacity: 1 }} transition={{ duration: 1.2, repeat: found && !read ? Infinity : 0 }} />
                  <span className={`shrink-0 font-mono text-[10.5px] leading-none ${found ? "text-white/45" : "text-white/15"}`}>{[".org", ".edu", ".com", ".gov"][r]}</span>
                </span>
                <span className="h-1.5 rounded-full bg-white/[0.07]" style={{ width: `${[52, 70, 46, 60][r]}%` }} />
              </span>
              {read && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-[11px] font-semibold text-thread">
                  read
                </motion.span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
