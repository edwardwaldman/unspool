"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SAMPLE_SPOOL } from "@/lib/sample";
import { sentenceCase } from "../reel/text";
import { stripMarkup } from "@/lib/markup";
import { PaywallSheet } from "../reel/paywall-sheet";
import { openAuth } from "../auth/auth-store";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Bookmark, BookOpen, Lock, Download, Gauge, Heart, Link2, MessageCircle, MoreHorizontal, Music2, Send, SkipForward, Sparkles } from "lucide-react";
import { ChevronDown, ChevronUp, PlayIcon, VolumeIcon } from "../ui/icons";

// The public demo: three pre-rendered sample reels (real MP4s with voiceover), then a gate that can't be
// dismissed. Scroll / swipe / arrow keys move between reels, like a phone feed.
// Heart (or double-tap) and bookmark save a reel for later; comments open the reel's text summary and an
// edit box; share sends the watermarked reel with a link back to Unspool.

const REELS = [
  { src: "/demo/reel-1.mp4", poster: "/demo/reel-1.jpg", title: "Population vs sample", caption: "A chef never eats the whole pot 🍲 #apstats #studytok",
    transcript: [[0.3, "A chef never eats the whole pot."], [2.4, "So how does she know the soup is salty?"], [4.3, "One spoonful."], [5.5, "That spoonful is your sample. The pot is the population."], [8.9, "In stats, the population is everyone you care about."], [12.0, "The sample is the few you actually measure."], [14.4, "Stir the pot first, and one spoon tells you everything."]] as [number, string][],
    quiz: { q: "A school surveys 50 of its 2,000 students. What are the 50?", options: ["The population", "The sample", "A parameter"], answer: 1 },
    summary: ["The population is everyone you want to know about: the whole pot.", "A sample is the part you actually measure: one spoonful.", "If the pot is stirred (a random sample), one spoonful tells you about the whole pot."] },
  { src: "/demo/reel-2.mp4", poster: "/demo/reel-2.jpg", title: "Parameter vs statistic", caption: "P with P. S with S. The trick that keeps them apart #apstats",
    transcript: [[0.3, "Mix these two words up, and you lose points."], [3.0, "A parameter describes the whole population."], [5.7, "Like the true average sleep of every teen in the country."], [8.7, "You almost never get to know it."], [10.5, "A statistic comes from your sample."], [12.6, "So here's the trick. Parameter, population. Statistic, sample."], [16.7, "P with P. S with S."]] as [number, string][],
    quiz: { q: "Your survey of 200 teens finds they average 6.9 hours of sleep. Is 6.9 a parameter or a statistic?", options: ["Parameter", "Statistic"], answer: 1 },
    summary: ["A parameter describes a whole population, like the true average sleep of every teen. You almost never know it.", "A statistic is calculated from your sample, like the 6.9 hours your survey found.", "Memory trick: Parameter goes with Population, Statistic goes with Sample."] },
  { src: "/demo/reel-3.mp4", poster: "/demo/reel-3.jpg", title: "4 sampling methods", caption: "Stratified or cluster? Don't mix them up 🎯 #apstats #finals",
    transcript: [[0.3, "Four ways to pick a sample, and the test will make you name one."], [3.9, "Simple random. Everyone has the same chance, like names in a hat."], [8.2, "Stratified. Split into groups, then sample from every group."], [11.8, "Cluster. Split into groups, then take a few whole groups."], [15.2, "Systematic. Pick a random start, then every tenth person."], [18.8, "Mix up stratified and cluster, and that's the trap."]] as [number, string][],
    quiz: { q: "A school picks 3 whole homerooms and surveys everyone in them. Which method is that?", options: ["Stratified", "Cluster", "Systematic", "Simple random"], answer: 1 },
    // Simple random means every group of that size has the same chance; everyone having the same chance is not enough
    // (sources in lib/sample.ts, checked 18 Dec 2026). The transcript keeps the video's own words until it is re-rendered.
    summary: ["Simple random: every group of that size has the same chance, like names in a hat.", "Stratified: split into groups, then sample some from every group.", "Cluster: split into groups, then take a few whole groups.", "Systematic: random start, then every k-th person.", "The trap: stratified takes some from every group; cluster takes all of a few groups."] },
];
const GATE = REELS.length;

export function DemoVideos() {
  const scroller = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState(0);
  // The reel that just finished: its quiz covers the video until they answer and move on (or watch again).
  const [ended, setEnded] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | "comments" | "share" | "more" | "quiz">(null);
  const [speed, setSpeed] = useState(1);
  const [burst, setBurst] = useState<{ i: number; key: number; x: number; y: number } | null>(null);
  const lastTap = useRef<{ t: number; timer: number | null }>({ t: 0, timer: null });
  const save = (i: number) => {
    setLiked((l) => new Set(l).add(i));
    setSaved((x) => new Set(x).add(i));
  };
  // One tap: sound / pause. Two quick taps: big heart in the middle and save for later.
  const onTap = (i: number, e: React.MouseEvent<HTMLVideoElement>) => {
    const now = e.timeStamp;
    if (now - lastTap.current.t < 300) {
      if (lastTap.current.timer) window.clearTimeout(lastTap.current.timer);
      lastTap.current = { t: 0, timer: null };
      const box = e.currentTarget.getBoundingClientRect();
      setBurst({ i, key: now, x: e.clientX - box.left, y: e.clientY - box.top });
      if (!liked.has(i)) toast("Saved for later");
      save(i);
      return;
    }
    lastTap.current = {
      t: now,
      timer: window.setTimeout(() => {
        if (muted) setMuted(false);
        else setPaused((p) => !p);
      }, 300),
    };
  };
  const toggle = (set: Set<number>, i: number) => {
    const n = new Set(set);
    if (n.has(i)) n.delete(i);
    else n.add(i);
    return n;
  };
  const gated = index >= GATE;

  // Track which slide is on screen.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      setIndex(Math.round(el.scrollTop / el.clientHeight));
      setEnded(null);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    // A shared link (/s/demo?reel=2) opens on that reel, not always the first.
    const want = Number(new URLSearchParams(window.location.search).get("reel")) - 1;
    if (want > 0 && want < REELS.length) el.scrollTo({ top: want * el.clientHeight });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Play the visible reel only.
  useEffect(() => {
    videos.current.forEach((v, i) => {
      if (!v) return;
      v.playbackRate = speed;
      if (i === index && !paused) {
        v.muted = muted;
        void v.play().catch(() => {
          // Autoplay with sound blocked: fall back to muted.
          v.muted = true;
          setMuted(true);
          // Refused even muted (iPhone Low Power Mode blocks all autoplay): show it paused, with its play button,
          // instead of a frozen first frame.
          void v.play().catch(() => {
            setMuted(false);
            setPaused(true);
          });
        });
      } else v.pause();
    });
  }, [index, muted, paused, speed]);

  const go = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    setPaused(false);
    el.scrollTo({ top: Math.max(0, Math.min(GATE, i)) * el.clientHeight, behavior: "smooth" });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Not while typing (each "m" typed in "Want it different?" turned the sound on or off), with a sheet open over
      // the reel, or with a modifier key held (the browser's own shortcuts).
      const t = e.target;
      if (sheet !== null || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable)) return;
      if (e.key === "ArrowDown" || e.key === "j") go(index + 1);
      else if (e.key === "ArrowUp" || e.key === "k") go(index - 1);
      else if (e.key === "m" || e.key === "M") setMuted((m) => !m);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex h-full w-full bg-paper">
      <DemoLeft index={index} onPick={go} />
      <div className="flex min-w-0 flex-1 items-center justify-center lg:gap-4">
      <div className="relative h-full w-full overflow-hidden bg-black lg:aspect-[9/16] lg:h-[calc(100dvh-112px)] lg:max-h-[920px] lg:w-auto lg:border lg:border-line ipad:lg:aspect-auto ipad:lg:h-full ipad:lg:max-h-none ipad:lg:w-full ipad:lg:border-0">
        <div ref={scroller} className={`h-full w-full snap-y snap-mandatory overflow-y-scroll [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${gated ? "overflow-hidden" : ""}`}>
          {REELS.map((r, i) => (
            <section key={r.src} className="relative h-full w-full snap-start snap-always">
              <video
                ref={(v) => void (videos.current[i] = v)}
                src={r.src}
                poster={r.poster}
                playsInline
                muted
                preload={i === 0 ? "auto" : "metadata"}
                className="h-full w-full object-contain"
                onTimeUpdate={(e) => i === index && setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
                onEnded={() => i === index && setEnded(i)}
                onClick={(e) => onTap(i, e)}
              />
              <AnimatePresence>
                {ended === i && (
                  <EndQuiz
                    key={`quiz-${i}`}
                    reel={r}
                    last={i === REELS.length - 1}
                    onReplay={() => {
                      setEnded(null);
                      const v = videos.current[i];
                      if (v) {
                        v.currentTime = 0;
                        void v.play().catch(() => {});
                      }
                    }}
                    onNext={() => {
                      setEnded(null);
                      go(i + 1);
                    }}
                  />
                )}
              </AnimatePresence>
              {i === index && muted && ended !== i && (
                <button
                  type="button"
                  onClick={() => setMuted(false)}
                  className="absolute left-1/2 top-1/2 flex min-h-[44px] -translate-x-1/2 -translate-y-1/2 items-center gap-2 bg-thread px-4 py-2.5 text-[14px] ipad:gap-3 ipad:px-6 ipad:py-4 ipad:text-[22px] font-semibold text-[#08110e]"
                >
                  <VolumeIcon size={17} muted strokeWidth={2} /> Tap for sound
                </button>
              )}
              {i === index && paused && !muted && (
                <div className="pointer-events-none absolute left-1/2 top-1/2 flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-paper/85 pl-1 text-white">
                  <PlayIcon size={34} />
                </div>
              )}
              <AnimatePresence>
                {burst?.i === i && (
                  <motion.div
                    key={burst.key}
                    className="pointer-events-none absolute left-1/2 top-1/2 z-20 -ml-[60px] -mt-[60px] text-[120px] leading-none [filter:drop-shadow(0_6px_18px_rgba(0,0,0,.45))]"
                    initial={{ scale: 0, rotate: -18, opacity: 1 }}
                    animate={{ scale: [0, 1.35, 1, 1], rotate: [-18, 8, 0, 0], opacity: [1, 1, 1, 0], y: [0, 0, 0, -60] }}
                    transition={{ duration: 1.1, times: [0, 0.3, 0.55, 1] }}
                    onAnimationComplete={() => setBurst(null)}
                  >
                    ❤️
                  </motion.div>
                )}
              </AnimatePresence>
              {/* Instagram Reels chrome. Each button is a 44px square around its icon, so each is easier to hit. The icons keep
                  their column, 22px in from the edge, and sit evenly 48px apart (up to 9px higher than before). */}
              <div className="absolute bottom-24 right-0 z-10 flex origin-bottom-right flex-col items-center gap-1 text-white ipad:bottom-36 ipad:right-[7px] ipad:scale-[1.6] [text-shadow:0_1px_2px_rgba(0,0,0,.6)]">
                <RailButton label={liked.has(i) ? "Saved for later" : "Save for later"} onClick={() => { if (!liked.has(i)) toast("Saved for later"); setLiked((l) => toggle(l, i)); }}>
                  <Heart size={28} strokeWidth={1.8} fill={liked.has(i) ? "#ff3040" : "none"} color={liked.has(i) ? "#ff3040" : "currentColor"} />
                </RailButton>
                <RailButton label="Summary and edits" onClick={() => setSheet("comments")}>
                  <MessageCircle size={27} strokeWidth={1.8} className="-scale-x-100" />
                </RailButton>
                <RailButton label="Share" onClick={() => setSheet("share")}>
                  <Send size={26} strokeWidth={1.8} />
                </RailButton>
                <RailButton label={saved.has(i) ? "Unsave" : "Save"} onClick={() => { if (!saved.has(i)) toast("Saved"); setSaved((x) => toggle(x, i)); }}>
                  <Bookmark size={26} strokeWidth={1.8} fill={saved.has(i) ? "currentColor" : "none"} />
                </RailButton>
                <RailButton label="More" onClick={() => setSheet("more")}>
                  <MoreHorizontal size={24} strokeWidth={1.8} />
                </RailButton>
                <span className="mt-2 h-7 w-7 rounded-full border-2 border-white bg-thread" aria-hidden />
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-3.5 pb-4 pt-20 pr-16 text-white ipad:[zoom:1.6] [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the small static app icon, as on every reel */}
                  <img src="/apple-touch-icon-180.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-full ring-2 ring-white/90" />
                  <span className="text-[14px] font-semibold">unspool.cc</span>
                  {/* Where "Follow" was (it only changed its own label): the way to make reels like these from your own
                      notes. The home page opens the file picker straight away (/?upload=1), as from a shared reel. The
                      link is 44px tall around the smaller chip, so it's easy to hit without pushing the caption down. */}
                  <Link href="/?upload=1" className="pointer-events-auto -my-2 inline-flex min-h-[44px] items-center" data-testid="demo-make-own">
                    <span className="rounded-[8px] bg-thread px-3 py-[4px] text-[13px] font-semibold text-[#08110e]">Make your own</span>
                  </Link>
                </div>
                <p className="mt-2 line-clamp-2 text-[14px] leading-snug">{r.caption}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[12.5px] text-white/90">
                  <Music2 size={13} strokeWidth={2} /> <span className="truncate">unspool, original audio</span>
                </div>
                {/* A 44px button around the same 34px circle, centred where the circle was. */}
                <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"} className="pointer-events-auto absolute bottom-[11px] right-[7px] flex h-11 w-11 items-center justify-center">
                  <span className="flex rounded-full bg-black/40 p-2">
                    <VolumeIcon size={18} muted={muted} />
                  </span>
                </button>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/25">
                <div className="h-full bg-white" style={{ width: `${(i === index ? progress : 0) * 100}%` }} />
              </div>
            </section>
          ))}
          {/* Past the third reel: the gate. */}
          <section className="relative h-full w-full snap-start bg-paper" aria-hidden />
        </div>
      </div>
      <div className="hidden flex-col items-center gap-2 lg:flex ipad:lg:hidden">
        <button type="button" aria-label="Previous reel" onClick={() => go(index - 1)} disabled={index === 0} className="rounded-full flex h-12 w-12 items-center justify-center border border-line text-ink disabled:opacity-30">
          <ChevronUp size={20} />
        </button>
        <button type="button" aria-label="Next reel" onClick={() => go(index + 1)} className="rounded-full flex h-12 w-12 items-center justify-center border border-line text-ink">
          <ChevronDown size={20} />
        </button>
      </div>
      {!gated && index < GATE && (
        <>
          <Sheet open={sheet === "comments"} onClose={() => setSheet(null)} label="Summary">
            <SummarySheet reel={REELS[index]} />
          </Sheet>
          <Sheet open={sheet === "more"} onClose={() => setSheet(null)} label="More">
            <MoreDemo
              speed={speed}
              onSpeed={setSpeed}
              onQuiz={() => setSheet("quiz")}
              onRead={() => setSheet("comments")}
              onNext={() => {
                setSheet(null);
                go(index + 1);
              }}
            />
          </Sheet>
          <Sheet open={sheet === "quiz"} onClose={() => setSheet(null)} label="Quiz">
            <QuizDemo key={index} reel={REELS[index]} />
          </Sheet>
          <Sheet open={sheet === "share"} onClose={() => setSheet(null)} label="Share">
            <ShareDemo reel={REELS[index]} index={index} onDone={() => setSheet(null)} />
          </Sheet>
        </>
      )}
      </div>
      <DemoRight reel={REELS[Math.min(index, GATE - 1)]} index={Math.min(index, GATE - 1)} />
      <PaywallSheet open={gated} onClose={() => {}} spool={SAMPLE_SPOOL} viewer={null} reel={GATE + 1} />
    </div>
  );
}

function RailButton({ label, count, onClick, children }: { label: string; count?: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 transition-transform active:scale-90">
      {children}
      {count && <span className="text-[12.5px] font-semibold">{count}</span>}
    </button>
  );
}

type DemoReel = (typeof REELS)[number];

/** The comment button: the reel as text (summary), plus a box to ask for a change. Editing needs an account. */
function SummarySheet({ reel }: { reel: DemoReel }) {
  const [ask, setAsk] = useState("");
  return (
    <div>
      <div className="label">Text summary</div>
      <h2 className="mt-1 text-[19px] font-semibold">{reel.title}</h2>
      <ul className="mt-3 space-y-2 text-[14.5px] leading-snug text-ink/85">
        {reel.summary.map((line) => (
          <li key={line} className="flex gap-2">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-thread" /> {line}
          </li>
        ))}
      </ul>
      <div className="label mt-6">Want it different?</div>
      <form
        className="mt-2 flex"
        onSubmit={(e) => {
          e.preventDefault();
          openAuth("signup", { next: "/studio", onDone: () => (window.location.href = "/studio") });
        }}
      >
        <input
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          placeholder="e.g. use a sports example"
          className="field min-w-0 flex-1 px-3 py-2.5 text-[15px]"
        />
        <button type="submit" className="btn-primary -ml-px px-4 text-[14px]">
          Edit
        </button>
      </form>
      <p className="mt-2 text-[12.5px] text-muted">Make a free account to edit reels made from your own notes.</p>
    </div>
  );
}

/** Share: the video already carries the unspool watermark; the text and link point back to us. */
function ShareDemo({ reel, index, onDone }: { reel: DemoReel; index: number; onDone: () => void }) {
  const url = typeof window === "undefined" ? "https://unspool.cc/s/demo" : `${window.location.origin}/s/demo?reel=${index + 1}`;
  const text = `${reel.title}: made with Unspool. Turn any document into reels like this at unspool.cc`;
  // Phones share the video file itself, fetched as the sheet opens: fetched after the tap, the 3.5 MB download outlasted
  // the few seconds a tap allows on a slow connection, and the share was refused. Until it's here, Share sends the link.
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (typeof navigator.canShare !== "function" || !window.matchMedia?.("(pointer: coarse)").matches) return;
    let live = true;
    fetch(reel.src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no video"))))
      .then((b) => live && setFile(new File([b], `unspool-${index + 1}.mp4`, { type: "video/mp4" })))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [reel.src, index]);
  // Shown when copying is refused (some in-app browsers, permissions): the link to copy by hand.
  const [manual, setManual] = useState(false);
  const native = async () => {
    try {
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, url });
      else if (navigator.share) await navigator.share({ title: reel.title, text, url });
      else throw new Error("no share");
      onDone();
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy();
    }
  };
  const copy = async () => {
    // "Link copied" only when it was: a refused write used to say so all the same, and there was nothing to paste.
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
    } catch {
      setManual(true);
      toast("Couldn't copy. Select the link and copy it.");
      return;
    }
    toast("Link copied");
    onDone();
  };
  return (
    <div>
      <div className="label">Share</div>
      <h2 className="mt-1 text-[19px] font-semibold">{reel.title}</h2>
      <p className="mt-1 text-[13.5px] text-muted">Shares with the unspool watermark and a link back, so friends can make their own.</p>
      <div className="mt-5 grid grid-cols-3 gap-2">
        <button type="button" onClick={native} className="rounded-[16px] flex flex-col items-center gap-2 border border-line py-4 text-[13px] hover:border-thread">
          <Send size={22} strokeWidth={1.6} /> Share
        </button>
        <button type="button" onClick={copy} className="rounded-[16px] flex flex-col items-center gap-2 border border-line py-4 text-[13px] hover:border-thread">
          <Link2 size={22} strokeWidth={1.6} /> Copy link
        </button>
        <a href={reel.src} download={`unspool-${index + 1}.mp4`} onClick={onDone} className="rounded-[16px] flex flex-col items-center gap-2 border border-line py-4 text-[13px] hover:border-thread">
          <Download size={22} strokeWidth={1.6} /> Save video
        </a>
      </div>
      {manual && <input readOnly value={url} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className="field mt-3 w-full px-3 py-2.5 font-mono text-[12.5px]" data-testid="demo-share-url" />}
      <p className="mt-4 text-center font-mono text-[11.5px] text-muted">made with unspool at unspool.cc</p>
    </div>
  );
}

/** The ⋯ button: quiz yourself on this reel, playback speed, read it as text, or skip ahead. */
function MoreDemo({ speed, onSpeed, onQuiz, onRead, onNext }: { speed: number; onSpeed: (s: number) => void; onQuiz: () => void; onRead: () => void; onNext: () => void }) {
  const row = "flex w-full items-center gap-3 border-b border-line py-3.5 text-left text-[15px] hover:text-thread";
  return (
    <div>
      <button type="button" className={row} onClick={onQuiz}>
        <Sparkles size={19} strokeWidth={1.6} /> <span className="flex-1">Quiz me on this reel</span>
        <span className="font-mono text-[12px] text-thread">1 question</span>
      </button>
      <div className={row}>
        <Gauge size={19} strokeWidth={1.6} />
        <span className="flex-1">Speed</span>
        {[1, 1.25, 1.5, 2].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSpeed(s)}
            className={`-ml-px min-h-[44px] min-w-[44px] border px-2.5 font-mono text-[13px] ${speed === s ? "border-ink bg-ink text-paper" : "border-line text-muted"}`}
          >
            {s}x
          </button>
        ))}
      </div>
      <button type="button" className={row} onClick={onRead}>
        <BookOpen size={19} strokeWidth={1.6} /> Read it as text
      </button>
      <button type="button" className={row} onClick={onNext}>
        <SkipForward size={19} strokeWidth={1.6} /> Next reel
      </button>
    </div>
  );
}

/** The end of a reel: its quick-check question on top of the last frame, then on to the next reel. */
function EndQuiz({ reel, last, onReplay, onNext }: { reel: DemoReel; last: boolean; onReplay: () => void; onNext: () => void }) {
  return (
    <motion.div
      className="absolute inset-0 z-30 flex items-center justify-center bg-paper/80 px-5 backdrop-blur-[3px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      data-testid="demo-end-quiz"
    >
      <motion.div
        className="rounded-[16px] w-full max-w-[400px] border border-line bg-paper p-5 ipad:max-w-[560px] ipad:p-8 ipad:text-[1.25em]"
        initial={{ y: 24, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
      >
        <QuizDemo reel={reel} />
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onReplay} className="btn-secondary flex-1 py-3 text-[14px]">
            Watch again
          </button>
          <button type="button" onClick={onNext} className="btn-primary flex-1 py-3 text-[14px]">
            {last ? "Make your own" : "Next reel"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** One exam-style question on the reel just watched. */
function QuizDemo({ reel }: { reel: DemoReel }) {
  const [pick, setPick] = useState<number | null>(null);
  const right = pick === reel.quiz.answer;
  return (
    <div>
      <div className="label">Quick check</div>
      <h2 className="mt-1 text-[18px] font-semibold leading-snug">{reel.quiz.q}</h2>
      <div className="mt-4 flex flex-col gap-2">
        {reel.quiz.options.map((o, k) => {
          const state = pick === null ? "" : k === reel.quiz.answer ? "border-sage bg-sage/15" : k === pick ? "border-coral bg-coral/10" : "opacity-50";
          return (
            <button key={o} type="button" disabled={pick !== null} onClick={() => setPick(k)} className={`rounded-[16px] border border-line px-4 py-3 text-left text-[15px] ${state}`}>
              {o}
            </button>
          );
        })}
      </div>
      {pick !== null && (
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`mt-4 text-[15px] font-semibold ${right ? "text-sage" : "text-coral"}`}>
          {/* Says what the answer is, either way: no promise about a test nothing here has seen. */}
          {right ? `Correct: it's ${reel.quiz.options[reel.quiz.answer].toLowerCase()}.` : `Not quite: it's ${reel.quiz.options[reel.quiz.answer].toLowerCase()}.`}
        </motion.p>
      )}
      <p className="mt-4 text-[14px] leading-snug text-muted">Every reel Unspool makes from your notes comes with a question like this.</p>
    </div>
  );
}

const LOCKED = SAMPLE_SPOOL.reels.slice(REELS.length);

/** Desktop: the document and its reels, as the workbench shows them for a real upload. */
function DemoLeft({ index, onPick }: { index: number; onPick: (i: number) => void }) {
  const sp = SAMPLE_SPOOL;
  return (
    <aside className="hidden w-[320px] shrink-0 flex-col overflow-y-auto border-r border-line lg:flex ipad:lg:hidden">
      <div className="px-5 pb-4 pt-5">
        <div className="text-[12.5px] text-muted">PDF, {sp.pageCount} pages, {sp.wordCount?.toLocaleString("en-US")} words</div>
        <h1 className="mt-2 font-display text-[22px] leading-[1.1] text-ink">{sp.title}</h1>
        <div className="mt-1.5 truncate text-[12.5px] text-muted">{sp.fileName}</div>
        <div className="mt-4 h-px bg-line" />
        <div className="mt-3 flex items-baseline justify-between text-[13px]">
          <span className="font-medium text-thread">Sample</span>
          <span className="tabular-nums text-muted">{REELS.length} of {sp.totalReels} open</span>
        </div>
        <div className="mt-2 h-[2px] bg-line">
          <div className="h-full bg-thread" style={{ width: `${(REELS.length / (sp.totalReels ?? 10)) * 100}%` }} />
        </div>
      </div>
      <div className="flex items-baseline justify-between border-t border-line px-5 pb-2 pt-4">
        <span className="text-[13px] font-medium text-ink">Reels</span>
        <span className="text-[12px] tabular-nums text-muted">{REELS.length} open, {LOCKED.length} locked</span>
      </div>
      <ol className="space-y-0.5 px-2.5 pb-4" aria-label="Reels">
        {REELS.map((r, i) => (
          <li key={r.src}>
            <button type="button" onClick={() => onPick(i)} aria-current={i === index ? "true" : undefined} className={`flex w-full items-center gap-3 p-2 text-left ${i === index ? "bg-surface" : "hover:bg-white/[0.03]"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.poster} alt="" className={`h-[78px] w-[44px] shrink-0 object-cover ${i === index ? "ring-1 ring-thread" : ""}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted">Part {i + 1}</span>
                  <span className="text-[11.5px] text-sage">{i === index ? "Playing" : "Ready"}</span>
                </span>
                <span className="mt-0.5 block truncate text-[13.5px] font-semibold text-ink">{r.title}</span>
                <span className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-muted">{r.caption.replace(/ #.*$/, "")}</span>
              </span>
            </button>
          </li>
        ))}
        {LOCKED.map((r, k) => (
          <li key={r.id}>
            <button type="button" onClick={() => onPick(REELS.length)} className="flex w-full items-center gap-3 p-2 text-left hover:bg-white/[0.03]">
              <span className="rounded-[16px] flex h-[78px] w-[44px] shrink-0 items-center justify-center border border-line bg-white/[0.03] text-muted">
                <Lock size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted">Part {REELS.length + k + 1}</span>
                  <span className="text-[11.5px] text-muted">Locked</span>
                </span>
                <span className="mt-0.5 block truncate text-[13.5px] font-semibold text-ink/70">{sentenceCase(r.title)}</span>
                <span className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-muted">{stripMarkup(r.hook)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** Desktop: details for the reel on screen (summary, transcript, quick check), like the real workbench. */
function DemoRight({ reel, index }: { reel: DemoReel; index: number }) {
  const fmt = (t: number) => `0:${String(Math.floor(t)).padStart(2, "0")}`;
  return (
    <aside className="hidden w-[360px] shrink-0 overflow-y-auto border-l border-line p-5 xl:block ipad:xl:hidden">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-muted">About this reel</span>
        <span className="text-[12px] text-sage">Ready</span>
      </div>
      <h2 className="mt-3 font-display text-[24px] leading-[1.1]">{reel.title}</h2>
      <div className="mt-1.5 text-[12.5px] text-muted">
        Part {index + 1} of {SAMPLE_SPOOL.totalReels}, {reel.transcript.length} lines and a quick check
      </div>
      <div className="mt-4 border-l-2 border-thread py-1 pl-4">
        <div className="text-[13px] font-semibold text-thread">Key point</div>
        <p className="mt-1.5 text-[14.5px] leading-snug text-ink">{reel.summary[reel.summary.length - 1]}</p>
      </div>
      <div className="rounded-[16px] mt-5 border border-line p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] font-semibold">Transcript</span>
          <span className="text-[12px] text-muted">{reel.transcript.length} lines</span>
        </div>
        <ol className="mt-3 space-y-2.5">
          {reel.transcript.map(([t, line]) => (
            <li key={line} className="flex gap-3 text-[14px] leading-snug">
              <span className="w-9 shrink-0 font-mono text-[12px] text-muted">{fmt(t)}</span>
              <span className="text-ink/90">{line}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded-[16px] mt-4 border border-line p-4">
        <div className="text-[14px] font-semibold">Quick check</div>
        <div className="mt-3">
          <QuizDemo key={index} reel={reel} />
        </div>
      </div>
    </aside>
  );
}
