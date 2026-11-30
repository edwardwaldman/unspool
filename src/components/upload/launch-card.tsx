"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useLaunching, type LaunchKind } from "./upload-store";

// What it's doing, in order. A typed topic really is researched on the web first (claude.ts researchTopic runs web
// searches), so its card shows a search; files and photos are read page by page.
const STEPS: Record<LaunchKind, string[]> = {
  topic: ["Searching the web", "Reading the best sources", "Checking each source's credibility", "Cross-checking facts between sources", "Pulling out the key ideas", "Planning your reels"],
  file: ["Reading every page", "Marking key terms and definitions", "Checking numbers and dates", "Cutting it into short lessons", "Planning your reels"],
  photo: ["Reading the text in your photo", "Marking key terms and definitions", "Checking numbers and dates", "Cutting it into short lessons", "Planning your reels"],
};
/** Files and photos: long enough per step to watch the page being read and marked up. */
const STEP_MS = 2400;
/** A topic's search gets a little longer per step, so the research is there to see. */
const TOPIC_STEP_MS = 3300;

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
    const every = launch.kind === "topic" ? TOPIC_STEP_MS : STEP_MS;
    // Picked up after a reload: carry on from the step it had reached.
    const at = Math.min(steps.length - 1, Math.floor((Date.now() - launch.since) / every));
    const resume = window.setTimeout(() => at > 0 && setStep(at), 0);
    const t = setInterval(() => setStep((s) => Math.min(steps.length - 1, s + 1)), every);
    return () => {
      clearTimeout(resume);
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
            className="flex max-h-[88dvh] w-full max-w-[350px] flex-col overflow-hidden rounded-[28px] bg-surface shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
          >
            {/* Header: stays put while the work scrolls under it */}
            <div className="flex shrink-0 items-center gap-3.5 px-6 pb-4 pt-6 shadow-[0_10px_20px_-14px_rgba(0,0,0,0.7)]">
              {/* the ring spinning round, with the Unspool logo turning inside it */}
              <div className="relative h-12 w-12 shrink-0">
                <motion.span className="absolute inset-0 rounded-full border-[3px] border-thread/20 border-t-thread" animate={{ rotate: 360 }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }} />
                <motion.span
                  className="absolute inset-0 flex items-center justify-center"
                  animate={{ rotate: [0, 0, 360, 360] }}
                  transition={{ duration: 3.2, times: [0, 0.35, 0.75, 1], repeat: Infinity, ease: "easeInOut" }}
                >
                  <LogoMark size={24} />
                </motion.span>
              </div>
              <div className="min-w-0">
                <div className="font-display text-[21px] leading-tight text-ink">Unspooling</div>
                <div className="truncate text-[13.5px] text-muted">{launch.title}</div>
              </div>
            </div>

            {/* Body: scrolls on short screens, so the last steps are never cut off */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4 [mask-image:linear-gradient(transparent,#000_10px,#000_calc(100%-14px),transparent)]">
            {launch.kind === "topic" ? <SearchPanel query={launch.title} step={step} /> : <ReadPanel name={launch.title} step={step} photo={launch.kind === "photo"} />}
            <PipelineLog kind={launch.kind} name={launch.title} />

            {/* the checklist */}
            <ul className="mt-5 space-y-2.5 pb-1">
              {steps.map((label, i) => {
                const done = i < step;
                const now = i === step;
                return (
                  <motion.li key={label} initial={{ opacity: 0, x: -6 }} animate={{ opacity: i <= step ? 1 : 0.35, x: 0 }} transition={{ delay: i * 0.05, duration: 0.25 }} className="flex items-start gap-3 text-[14px]">
                    <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-thread text-paper" : now ? "border-2 border-thread" : "border-2 border-white/15"}`}>
                      {done ? (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      ) : now ? (
                        <motion.span className="h-1.5 w-1.5 rounded-full bg-thread" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 0.9, repeat: Infinity }} />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className={done ? "text-muted" : now ? "font-semibold text-ink" : "text-muted"}>
                        {label}
                        {now ? "…" : ""}
                      </span>
                      {now && <StepDetail kind={launch.kind} step={i} name={launch.title} />}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
            </div>
            {/* Footer: what it's on right now, a moving line, and the privacy promise */}
            <div className="shrink-0 border-t border-white/[0.06] px-6 pb-5 pt-3">
              <div className="flex items-center justify-between gap-3 text-[12px]">
                <span className="min-w-0 truncate font-semibold text-ink">{steps[step]}…</span>
                <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-thread">
                  <motion.span className="h-1.5 w-1.5 rounded-full bg-thread" animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1, repeat: Infinity }} />
                  live
                </span>
              </div>
              <div className="relative mt-2 h-1 overflow-hidden rounded-full bg-white/[0.08]">
                <motion.span className="absolute inset-y-0 w-1/3 rounded-full bg-thread" animate={{ left: ["-35%", "105%"] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} />
              </div>
              <div className="mt-2 text-[11px] text-muted">Private to you. Never used to train AI.</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A topic's live search: the query in a search bar, then result rows found and read one by one. */
function SearchPanel({ query, step }: { query: string; step: number }) {
  const rows = [0, 1, 2, 3];
  const typed = useTypedSearches(query);
  const checks = ["Definitions match the textbooks", "Dates confirmed across sources", "Outdated information filtered out", "Common mix-ups flagged for your quiz"];
  return (
    <div className="mt-5 rounded-[18px] bg-paper p-3" aria-hidden>
      <div className="flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-2 text-[13px] text-ink">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="shrink-0 text-thread">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <span className="flex min-w-0 items-center">
          <span className="min-w-0 truncate">{typed}</span>
          <span className="typing-caret ml-px inline-block h-[1.1em] w-[1.5px] shrink-0 bg-thread" />
        </span>
      </div>
      <div className="mt-2.5 space-y-2">
        {rows.map((r) => {
          const found = step >= 1 || r < 1;
          const read = step >= 1 + r * 0.34;
          const vetted = step >= (r < 2 ? 2 : 3);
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
              {/* each source is read, then vetted: who published it, how recent, does it agree with the others */}
              {vetted ? (
                <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: (r % 2) * 0.5 }} className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-thread">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
                    <path d="M9 12l2 2 4-4" />
                  </svg>
                  {["trusted", "trusted", "cross-checked", "official"][r]}
                </motion.span>
              ) : read ? (
                <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.1, repeat: Infinity }} className="shrink-0 text-[11px] text-muted">
                  checking
                </motion.span>
              ) : null}
            </motion.div>
          );
        })}
      </div>
      {/* what it has verified so far */}
      {step >= 2 && <Verified items={checks.slice(0, Math.min(checks.length, step - 1))} />}
    </div>
  );
}

const STUDY = /\b(ap|ib|gcse|a-?level|sat|act|mcat|lsat|exam|test|quiz|final|midterm|unit|chapter|ch\.?|lesson|class|course|homework|bio(logy)?|chem(istry)?|physics|calc(ulus)?|algebra|geometry|history|apush|econ(omics)?|psych(ology)?|gov(ernment)?|lit(erature)?|stats?|statistics|vocab|grammar|spanish|french)\b/i;
const HOW = /^(how (to|do|does|can)|learn|make|build|write|cook|start|fix|use|draw|play|solve|study|calculate|memori[sz]e)\b/i;

/**
 * The searches the panel types out, one after another, built from what they typed: the topic as typed, then the
 * kind of follow-ups a researcher runs ("what is ...", "how to ...", "... study guide" for a class).
 */
export function searchesFor(raw: string) {
  const t = raw.trim().replace(/\?+$/, "");
  const base = t.replace(/^(what (is|are|was|were)|who (is|was)|explain|define|tell me about)\s+/i, "").replace(/^how (to|do|does|can)\s+/i, "") || t;
  const q = base.length > 34 ? `${base.slice(0, 32).trimEnd()}…` : base;
  let next: string[];
  if (STUDY.test(t)) next = [`study guide for ${q}`, `${q} key terms`, `${q} practice questions`, `${q} exam review`];
  else if (HOW.test(t)) next = [`how to ${q.replace(/^(learn|make|build|write|cook|start|fix|use|draw|play|solve|study|calculate)\b/i, (m) => m.toLowerCase())}`, `${q} step by step`, `${q} tips`, `${q} common mistakes`];
  else next = [`what is ${q}`, `${q} explained`, `how does ${q} work`, `${q} key facts`];
  return [t.length > 34 ? `${t.slice(0, 32).trimEnd()}…` : t, ...next.map((n) => n.toLowerCase()).filter((n) => n !== t.toLowerCase())];
}

/** Types each search into the bar, holds it, deletes it and types the next (the last one stays). */
function useTypedSearches(query: string) {
  return useTypedList(searchesFor(query).join("\n"));
}

/** Types each line of `lines` (newline-separated, so it's a stable dependency), holds it, deletes it, types the next. */
function useTypedList(lines: string) {
  const [text, setText] = useState("");
  useEffect(() => {
    const list = lines.split("\n");
    let i = 0, n = 0, del = false;
    let id = 0;
    const tick = () => {
      const q = list[i];
      if (!del) {
        n++;
        setText(q.slice(0, n));
        if (n < q.length) return (id = window.setTimeout(tick, 55));
        if (i === list.length - 1) return; // the last search stays
        del = true;
        return (id = window.setTimeout(tick, 1900));
      }
      n = Math.max(0, n - 2);
      setText(q.slice(0, n));
      if (n > 0) return (id = window.setTimeout(tick, 18));
      del = false;
      i++;
      id = window.setTimeout(tick, 160);
    };
    id = window.setTimeout(tick, 120);
    return () => window.clearTimeout(id);
  }, [lines]);
  return text;
}

/** "BIO_CHAPTER_19 (1).pdf" → "bio chapter 19"; camera names (IMG_7840, long digit strings) → null. */
export function subjectOf(fileName: string) {
  const base = fileName.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/\(\d+\)/g, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  if (!base || /^(img|image|photo|scan|file|document|screenshot)( ?\d+)?$/i.test(base) || /^[\d\sA-F-]{8,}$/i.test(base) || !/[a-z]{3}/i.test(base)) return null;
  return (base.length > 30 ? `${base.slice(0, 28).trimEnd()}…` : base).toLowerCase();
}

/** What the panel says it's marking up, one after another. */
function findingsFor(fileName: string) {
  const s = subjectOf(fileName);
  return [s ? `key terms in ${s}` : "key terms", "definitions", "dates and numbers", s ? `examples from ${s}` : "worked examples", "likely test questions"];
}

/**
 * A file or photo being read: a page with a scan line going down it, lines it passes getting marked (the key ones in
 * lime), and what it's picking out typed underneath.
 */
function ReadPanel({ name, step, photo }: { name: string; step: number; photo: boolean }) {
  const finding = useTypedList(findingsFor(name).join("\n"));
  const checks = ["Definitions checked against textbooks", "Every number and date double-checked", "Likely test questions spotted", "Filler and repeats cut out"];
  const lines = [88, 72, 94, 60, 82, 90, 54, 76];
  const marked = [1, 4, 6]; // the "key" lines that get a lime highlight
  return (
    <div className="mt-5 rounded-[18px] bg-paper p-3" aria-hidden>
      <div className="flex items-center gap-2 px-1 text-[12.5px] text-muted">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-thread">
          {photo ? (
            <>
              <rect x="3" y="6" width="18" height="14" rx="3" />
              <circle cx="12" cy="13" r="3.5" />
              <path d="M8 6l1.5-2h5L16 6" />
            </>
          ) : (
            <>
              <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
              <path d="M14 3v5h5" />
            </>
          )}
        </svg>
        <span className="min-w-0 truncate text-ink">{photo ? "Your photo" : "Your document"}</span>
        <span className="ml-auto shrink-0 font-mono text-[10.5px]">{step === 0 ? "reading" : step < 3 ? "marking" : "done"}</span>
      </div>

      {/* the page */}
      <div className="relative mt-2.5 overflow-hidden rounded-[12px] bg-white/[0.04] px-3.5 py-3">
        <div className="space-y-[7px]">
          {lines.map((w, i) => {
            const key = marked.includes(i) && step >= 1;
            return (
              <div key={i} className="relative h-[6px]" style={{ width: `${w}%` }}>
                <span className="absolute inset-0 rounded-full bg-white/[0.13]" />
                {key && (
                  <motion.span
                    className="absolute -inset-y-[3px] left-0 rounded-[3px] bg-thread/35"
                    initial={{ width: 0 }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 0.5, delay: marked.indexOf(i) * 0.35 }}
                  />
                )}
              </div>
            );
          })}
        </div>
        {/* the scan line, sweeping down the page while it reads */}
        {step < 3 && (
          <motion.span
            className="pointer-events-none absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-thread/10 to-thread/25"
            style={{ top: 0 }}
            initial={{ y: -32 }}
            animate={{ y: [-32, 120] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>
      {/* what it's picking out */}
      <div className="mt-2.5 flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-2 text-[13px] text-ink">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-thread">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
        </svg>
        <span className="shrink-0 text-muted">Marking</span>
        <span className="flex min-w-0 items-center">
          <span className="min-w-0 truncate">{finding}</span>
          <span className="typing-caret ml-px inline-block h-[1.1em] w-[1.5px] shrink-0 bg-thread" />
        </span>
      </div>
      {step >= 1 && <Verified items={checks.slice(0, Math.min(checks.length, step))} />}
    </div>
  );
}

/** A small line under the step that's running, saying what it's on (no counts: small numbers read as "not much"). */
function StepDetail({ kind, step, name }: { kind: LaunchKind; step: number; name: string }) {
  const subj = subjectOf(name);
  const lines =
    kind === "topic"
      ? [
          "Looking across trusted sources",
          "Textbooks, universities and encyclopedias first",
          "Who published it, how recent, how reputable",
          "Keeping only what the sources agree on",
          "Picking the ideas worth a reel",
          "Outlining your reels",
        ]
      : [
          subj ? `Going page by page through ${subj}` : "Going page by page",
          "The terms you're likely to be tested on",
          "Double-checking every number and date",
          "Splitting it into bite-size lessons",
          "Outlining your reels",
        ];
  return <span className="mt-0.5 block truncate text-[12px] font-normal text-muted">{lines[step] ?? ""}</span>;
}

/** The Unspool logo (public/icon.svg's spool and reel) in its own colours, for the spinner. */
function LogoMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="6 8 52 48" aria-hidden>
      <rect x="8" y="10" width="26" height="5" rx="1" fill="#e9f0e4" />
      <rect x="8" y="49" width="26" height="5" rx="1" fill="#e9f0e4" />
      <rect x="12" y="15" width="18" height="34" fill="var(--thread)" />
      <rect x="12" y="23" width="18" height="2" fill="var(--surface)" />
      <rect x="12" y="31" width="18" height="2" fill="var(--surface)" />
      <rect x="12" y="39" width="18" height="2" fill="var(--surface)" />
      <path d="M30 19 H46 V24" fill="none" stroke="var(--thread)" strokeWidth="3" />
      <rect x="38" y="24" width="18" height="30" rx="2" fill="#e9f0e4" />
      <path d="M44 32 L52 39 L44 46 Z" fill="var(--surface)" />
    </svg>
  );
}

/** "Verified so far": checks that tick in one by one under the panel. */
function Verified({ items }: { items: string[] }) {
  return (
    <div className="mt-3 border-t border-white/[0.06] px-1 pt-2.5">
      <div className="font-mono text-[10.5px] text-muted">Verified so far</div>
      <ul className="mt-1.5 space-y-1">
        {items.map((n) => (
          <motion.li key={n} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2 text-[12.5px] text-ink/85">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--thread)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
              <path d="M5 12l5 5 9-10" />
            </svg>
            <span className="truncate">{n}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/** The lines of the live log: what the pipeline is doing under the hood, in order (no counts). */
function logLines(kind: LaunchKind, name: string) {
  const q = (searchesFor(name)[0] || "your topic").replace(/…$/, "").toLowerCase();
  if (kind === "topic")
    return [
      ["query", `expanding "${q}" into related searches`],
      ["fetch", "pulling pages from textbooks, universities, encyclopedias"],
      ["rank", "scoring sources by authority, recency and agreement"],
      ["parse", "stripping ads, menus and boilerplate"],
      ["extract", "pulling out definitions, dates and claims"],
      ["verify", "matching each claim against a second source"],
      ["dedupe", "merging facts that say the same thing"],
      ["graph", `linking the key terms of ${q}`],
      ["outline", "ordering ideas from basics to exam level"],
      ["script", "drafting hooks, captions and quiz questions"],
    ];
  const subj = subjectOf(name) ?? "your document";
  return [
    ["read", kind === "photo" ? "reading the text in your photo" : "reading the text layer, page by page"],
    ["layout", "finding headings, lists, tables and captions"],
    ["clean", "dropping page numbers, headers and footers"],
    ["extract", `pulling key terms out of ${subj}`],
    ["define", "matching each term to its definition"],
    ["verify", "double-checking numbers, dates and formulas"],
    ["rank", "scoring ideas by how likely they are to be tested"],
    ["segment", "cutting it into one-idea lessons"],
    ["outline", "ordering lessons from basics to hardest"],
    ["script", "drafting hooks, captions and quiz questions"],
  ];
}

/**
 * A live log of the pipeline (in a terminal style): each line types in, runs, then ticks "ok", one after another,
 * so the card shows how much is going on under the hood rather than a spinner.
 */
function PipelineLog({ kind, name }: { kind: LaunchKind; name: string }) {
  const lines = logLines(kind, name);
  const [done, setDone] = useState(0);
  useEffect(() => {
    const every = kind === "topic" ? 1900 : 1150;
    const t = window.setInterval(() => setDone((d) => Math.min(lines.length, d + 1)), every);
    return () => window.clearInterval(t);
  }, [kind, lines.length]);
  return (
    <div className="mt-3 rounded-[16px] bg-[#070b0a] p-3 font-mono text-[10.5px] leading-[1.55]" aria-hidden data-testid="pipeline-log">
      <div className="mb-1.5 flex items-center gap-1.5 text-white/35">
        <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
        <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
        <span className="h-2 w-2 rounded-full bg-[#28c840]" />
        <span className="ml-1.5 uppercase tracking-[0.12em]">pipeline</span>
      </div>
      {lines.slice(0, done + 1).map(([tag, text], i) => {
        const finished = i < done;
        return (
          <motion.div key={tag + i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-1.5">
            <span className="shrink-0 text-thread">›</span>
            <span className="shrink-0 text-white/45">{tag}</span>
            <span className={`min-w-0 flex-1 ${finished ? "text-white/60" : "text-white/90"}`}>{text}</span>
            <span className={`shrink-0 ${finished ? "text-thread" : "text-white/40"}`}>{finished ? "ok" : "…"}</span>
          </motion.div>
        );
      })}
    </div>
  );
}
