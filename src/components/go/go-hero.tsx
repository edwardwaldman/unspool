"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Wordmark } from "../ui/icons";
import { TeamCode } from "../teams/team-code";
import { SiteFooter } from "../shell/site-footer";
import { PROMPT_MAX_CHARS, isPastedDocument } from "@/lib/prompt-text";
import { promptFile, usePendingUpload } from "../upload/upload-store";
import { FILE_ACCEPT, useUploader } from "../upload/use-uploader";
import { docToReels } from "./doc-to-reels";
import { useDraft } from "../ui/use-draft";

// The animation is laid out for a 720px-wide video frame; we show the band where it happens.
const FRAME_W = 720;
const CROP_TOP = 370;
const CROP_H = 400;
// soften the crop so the phones fade out instead of being cut by a hard line
const FADE = "linear-gradient(to bottom, #000 78%, transparent)";
const LOOP_S = 4.2;

/** The ads' document → reels animation, looping, scaled to the width it's given. */
export function AdAnimation({ docTitle = "My notes", reels = ["/go/mito", "/go/dna", "/go/r1"], badge = "PDF" }: { docTitle?: string; reels?: string[]; /** the red tag on the page: "PDF", "NOTES"… */ badge?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.offsetWidth / FRAME_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (t: number) => {
      if (!stage.current) return;
      // The ads name their fonts Unb and Ins; on the site the same fonts live in next/font variables.
      stage.current.innerHTML = docToReels(t, { title: "", reels, docTitle, badge })
        .replace(/ Unb\b/g, " var(--font-unbounded)")
        .replace(/ Ins\b/g, " var(--font-instrument-sans)");
    };
    if (reduce) return draw(2.4);
    let raf = 0, last = 0;
    const start = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 33) return; // ~30 fps is plenty
      last = now;
      draw(Math.min(2.6, ((now - start) / 1000) % LOOP_S));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [docTitle, reels, badge]);
  return (
    <div ref={box} className="relative w-full overflow-hidden" style={{ height: CROP_H * k, maskImage: FADE, WebkitMaskImage: FADE }} aria-hidden>
      <div ref={stage} className="absolute left-0" style={{ width: FRAME_W, height: 1280, top: -CROP_TOP * k, transform: `scale(${k})`, transformOrigin: "0 0" }} />
    </div>
  );
}

/** One big + button. Phones offer "Take Photo" alongside files in the same picker. Sign-up (if needed) comes after the file. */
export function PlusUpload({ label = "Snap a photo", sub = "or upload a PDF, slides or notes", className = "" }: { label?: string; sub?: string; className?: string }) {
  const file = useRef<HTMLInputElement>(null);
  const upload = useUploader();
  const pending = usePendingUpload();
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <input
        ref={file}
        type="file"
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      <button
        type="button"
        onClick={() => file.current?.click()}
        disabled={Boolean(pending)}
        aria-label={`${label}: ${sub}`}
        className="group relative flex h-[96px] w-[96px] items-center justify-center rounded-full bg-thread text-paper shadow-[0_0_0_10px_rgba(211,240,90,0.12),0_18px_50px_rgba(211,240,90,0.25)] transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
      >
        {!pending && <span className="absolute inset-0 animate-ping rounded-full bg-thread/30 [animation-duration:2.2s]" aria-hidden />}
        <svg width="48" height="48" viewBox="0 0 64 64" aria-hidden className={pending ? "animate-spin" : ""}>
          {pending ? (
            <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray="100 40" />
          ) : (
            <path d="M32 10v44M10 32h44" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
          )}
        </svg>
      </button>
      <div className="mt-3 text-center">
        <div className="text-[17px] font-semibold lg:text-[19px]">{label}</div>
        <div className="mt-0.5 text-[13px] text-muted lg:text-[14px]">{sub}</div>
      </div>
    </div>
  );
}

/** Example topics the empty prompt box types out, one after another. */
// Short enough to fit the box on the narrowest phone (iPhone SE) with "e.g. " in front, so none ends in "...".
// Keep each one at most MAX_TOPIC characters; longer ones are skipped.
export const MAX_TOPIC = 18;
const EXAMPLE_TOPICS = [
  "Photosynthesis",
  "World War I",
  "The stock market",
  "Supply and demand",
  "French Revolution",
  "Mitosis vs meiosis",
  "Newton's laws",
  "The Krebs cycle",
  "Derivatives",
  "The Great Gatsby",
  "How vaccines work",
  "The Cold War",
];

/** Types each topic out, holds it, deletes it, then types the next. Static first topic when motion is reduced. */
function useTypewriter(words: string[], on: boolean) {
  const [shown, setShown] = useState(words[0]);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0, n = words[0].length, deleting = true, timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (deleting) {
        n--;
        if (n <= 0) { deleting = false; i = (i + 1) % words.length; n = 0; }
      } else {
        n++;
      }
      setShown(words[i].slice(0, Math.max(0, n)));
      let wait = deleting ? 28 : 55 + Math.random() * 45;
      if (!deleting && n >= words[i].length) { deleting = true; wait = 1700; }
      if (deleting && n === 0) wait = 350;
      timer = setTimeout(step, wait);
    };
    timer = setTimeout(step, 1700); // the first topic is on screen from the start, then it begins
    return () => clearTimeout(timer);
  }, [on, words]);
  return shown;
}

/** "or type a prompt": a topic instead of a file. Unspool researches it and makes the reels. */
/** Whether a box on this page already answered ?start=1. */
let startClaimed = false;

export function PromptBox({ className = "mt-4", topics = EXAMPLE_TOPICS, divider = true }: { className?: string; topics?: string[]; /** The "or type a topic" rule above the box. */ divider?: boolean }) {
  const [text, setText, clearText] = useDraft("go-topic");
  // What was just sent, shown (read-only, at the same height) until the "Unspooling" card takes over: the box used to
  // empty the moment it was sent and sit there greyed out for a second or two with nothing happening.
  const [sending, setSending] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // Sent: the box starts empty next time (the upload itself survives a closed tab on its own). If it didn't start (an
  // error, or the sign-up card), the text comes back to edit or send again.
  const send = () => {
    if (!ready) return;
    const sent = text;
    setSending(sent);
    clearText();
    void upload(promptFile(sent)).then((outcome) => {
      if (!alive.current) return;
      setSending(null);
      if (outcome !== "started" && outcome !== "queued") setText(sent);
    });
  };
  const upload = useUploader();
  const pending = usePendingUpload();
  const busy = sending !== null || Boolean(pending);
  const shown = sending ?? text;
  const ready = text.trim().length >= 3 && !busy;
  const multi = shown.includes("\n") || shown.length > 60;
  const pasted = isPastedDocument(text);
  const [focused, setFocused] = useState(false);
  // Memoised: a new array each render restarted the typewriter on every keystroke (it stuck on the first word).
  const short = useMemo(() => topics.filter((t) => t.length <= MAX_TOPIC), [topics]);
  const example = useTypewriter(short.length ? short : EXAMPLE_TOPICS, !text && !focused);
  const camera = useRef<HTMLInputElement>(null);
  // Arriving from a topic page's "Try it free" (/?start=1): the cursor goes in the box. Only the first box on the page
  // takes it. Never scrolled to: it's already on the first screen, and scrolling slid the "Pull up" sheet over it and
  // the Upload button.
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (startClaimed || new URLSearchParams(window.location.search).get("start") !== "1") return;
    startClaimed = true;
    box.current?.focus({ preventScroll: true });
  }, []);
  return (
    <form
      className={`w-full ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {divider && (
        <div className="mb-2 flex items-center gap-3 text-[13px] text-muted" aria-hidden>
          <span className="h-px flex-1 rounded-full bg-white/[0.06]" />
          or type a topic or paste notes
          <span className="h-px flex-1 rounded-full bg-white/[0.06]" />
        </div>
      )}
      <div className="flex items-end gap-2">
      <div className={`flex min-w-0 flex-1 items-end gap-2 border border-line bg-surface py-1.5 pl-5 pr-1.5 focus-within:border-thread ${multi ? "rounded-[22px]" : "rounded-full"}`}>
        <div className="relative flex min-w-0 flex-1 self-center">
        {/* While empty and not focused, an example topic types itself out behind the box (the real placeholder stays for screen readers). */}
        {!shown && !focused && (
          // Bounded on both sides and clipped, so a long example never runs under the arrow button. Muted at 90% (5.1:1 on
          // the box): at 70% it was 3.6:1, under the 4.5:1 minimum for text.
          <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center overflow-hidden pr-1 text-[16px] leading-snug text-muted/90">
            <span className="min-w-0 truncate">e.g. {example}</span>
            <span className="typing-caret ml-px inline-block h-[1.1em] w-[2px] shrink-0 translate-y-[1px] bg-thread" />
          </span>
        )}
        {/* A textarea, not an input: an input flattens a pasted study guide's line breaks into one run-on line. */}
        <textarea
          ref={box}
          value={shown}
          readOnly={sending !== null}
          aria-busy={sending !== null}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          rows={multi ? 4 : 1}
          maxLength={PROMPT_MAX_CHARS}
          enterKeyHint="go"
          aria-label="Type a topic, or paste your notes"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={focused ? `e.g. ${short[0] ?? EXAMPLE_TOPICS[0]}` : ""}
          className="min-w-0 flex-1 resize-none self-center bg-transparent py-2 text-[16px] leading-snug text-ink outline-none placeholder:text-muted/90"
        />
        </div>
        <input
          ref={camera}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
        <button
          type="submit"
          disabled={!ready}
          aria-label={sending !== null ? "Starting your reels" : "Make reels from this topic"}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-thread text-paper transition-opacity ${sending !== null ? "" : "disabled:opacity-35"}`}
        >
          {sending !== null ? (
            // Sending: a spinning ring in place of the arrow, at full strength so it reads as "working", not "off".
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="animate-spin">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
              <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
        {/* Snap a page, beside the box: opens the camera on phones (a photo picker elsewhere), then makes reels from the photo */}
        <button
          type="button"
          onClick={() => camera.current?.click()}
          disabled={!!pending}
          aria-label="Snap a photo of a page"
          title="Snap a photo of a page"
          className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full bg-thread text-paper transition-opacity hover:opacity-90 disabled:opacity-40"
          data-testid="snap-photo"
        >
          {/* drawn so the whole camera (bump included) is centred in its 24 x 24 box */}
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3.5 9A2 2 0 0 1 5.5 7h2.2l1.6-2.3h5.4L16.3 7h2.2a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
            <circle cx="12" cy="13.2" r="3.4" />
          </svg>
        </button>
      </div>
      <p className="mt-2 text-center text-[12.5px] text-muted">{pasted ? "We turn your pasted notes into TikToks." : "Type a topic, paste your notes, or snap a photo of a page."}</p>
    </form>
  );
}

/** What changes between ad landing pages: the students' /go and the corporate-training /teams. */
export type GoCopy = {
  headline: ReactNode;
  subline: string;
  docTitle: string;
  topics?: string[];
  ticks: string[];
  /** the three cards in the animation: left, right, centre (jpgs in public/, no extension) */
  reels?: string[];
  /** the + button's label and the line under it */
  plus?: { label: string; sub: string };
  /** replaces the plain wordmark at the top (e.g. "unspool teams") */
  brand?: ReactNode;
  /** a call to action for the top bar and under the hero, e.g. /teams' "Request a demo" */
  cta?: { label: string; href: string; /** shorter label for narrow phones */ short?: string };
  /** sales-led hero (/teams): one big call to action and a "see how it works" cue instead of the upload and topic box,
   *  with the rest of the page sliding up over the pinned hero like the main site */
  demoHero?: boolean;
};

/** Scroll whatever actually scrolls here (the app shell's <main>, or the window) down most of a screen. */
const scrollDown = () => {
  const main = document.querySelector("main");
  const target = main && main.scrollHeight > main.clientHeight + 4 ? main : null;
  (target ?? window).scrollBy({ top: window.innerHeight * 0.9, behavior: "smooth" });
};

/** The main site's scroll cue: a spinning "see how it works" ring around a bouncing arrow. */
function SeeHowItWorks() {
  return (
    // tabIndex -1: whileTap would otherwise make motion give the badge tabindex 0, an unnamed tab stop before the button.
    <motion.div className="shrink-0" tabIndex={-1}
      initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3, type: "spring", stiffness: 320, damping: 16 }} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }}>
      <span className="relative flex h-[124px] w-[124px] items-center justify-center lg:[@media(min-height:860px)]:h-[144px] lg:[@media(min-height:860px)]:w-[144px]">
        {/* The ring (the label twice over) is decoration beside the button, not inside it: inside, the button's visible
            text was "see how it works" twice, which its name ("See how it works") didn't contain. */}
        <motion.svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: "linear" }}>
          <defs><path id="go-cue-ring" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" /></defs>
          <text className="fill-ink font-mono uppercase" style={{ fontSize: 9.6 }}>
            <textPath href="#go-cue-ring" textLength="236" lengthAdjust="spacing">see how it works ✦ see how it works ✦</textPath>
          </text>
        </motion.svg>
        <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-thread text-paper lg:[@media(min-height:860px)]:h-20 lg:[@media(min-height:860px)]:w-20">
          <motion.svg width="26" height="26" viewBox="0 0 24 24" className="lg:[@media(min-height:860px)]:h-8 lg:[@media(min-height:860px)]:w-8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" animate={{ y: [-3, 4, -3] }} transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}>
            <path d="M12 4v15M5 12l7 7 7-7" />
          </motion.svg>
        </span>
        {/* The button itself: the whole badge, over the ring and the arrow. */}
        <button type="button" aria-label="See how it works" onClick={scrollDown} className="absolute inset-0 rounded-full" />
      </span>
    </motion.div>
  );
}

const STUDENT_COPY: GoCopy = {
  headline: <>Snap a photo. Get study <span className="text-thread">TikToks.</span></>,
  subline: "Short TikToks with a voiceover, captions and a quiz.",
  docTitle: "My notes",
  ticks: ["First reel free", "Free plan, no card", "Your files stay private"],
};

/**
 * Exactly the main site's top bar: hidden only at the very top of the page; it slides down as soon as you scroll (or
 * wheel down while still at the top) and stays down until you're back at the top.
 */
function usePullDownBar() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 12);
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 4) setShown(true);
      else if (e.deltaY < -4 && window.scrollY <= 12) setShown(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("wheel", onWheel); };
  }, []);
  return shown;
}

/**
 * /go (and /teams): the landing page for TikTok and ads. Same look and animation as the videos, one job, no exits.
 * Phones get one narrow column (it has to fit above in-app browser toolbars). Desktops get the main site's spacing: the
 * logo top-left in an 80px header bar, then a centred headline, the animation large, and the upload controls under it.
 * `children` renders below the hero (the /teams page adds sections for desktop readers).
 */
export function GoHero({ copy = STUDENT_COPY, children }: { copy?: GoCopy; children?: ReactNode }) {
  const brand = copy.brand ?? <Wordmark size={24} />;
  const swiped = useRef(0);
  // /teams keeps its bar from the start, at every size (with a way back to the main site on phones), and has no other
  // header: a second one in the hero showed under the bar on iPads and laptops. /go shows the bar once you scroll.
  const scrolled = usePullDownBar();
  const barShown = scrolled || Boolean(copy.demoHero);
  const ctaButton = (extra = "") =>
    copy.cta && (
      <Link href={copy.cta.href} className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-ink px-3.5 py-2 text-[13.5px] sm:px-5 sm:py-2.5 sm:text-[15px] font-semibold text-paper transition-opacity hover:opacity-90 ${extra}`}>
        {/* narrow phones get a shorter label so it never runs into the logo */}
        {copy.cta.short ? (
          <>
            <span className="sm:hidden">{copy.cta.short}</span>
            <span className="hidden sm:inline">{copy.cta.label}</span>
          </>
        ) : (
          copy.cta.label
        )}
      </Link>
    );
  return (
    <div className={copy.demoHero ? "bg-paper text-ink" : "flex min-h-[100dvh] flex-col items-center bg-paper px-4 pb-24 pt-3 text-ink lg:px-0 lg:pb-16 lg:pt-0"}>
      {/* the pull-down bar: comes down when you scroll back up, like the main site's */}
      <div
        className={`fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-3 border-b border-line bg-paper px-4 transition-transform duration-300 sm:px-5 lg:h-20 lg:px-10 ${barShown ? "translate-y-0" : "-translate-y-full"}`}
        aria-hidden={!barShown}
      >
        {copy.demoHero && (
          <Link href="/" aria-label="Back to Unspool" className="-ml-2 flex h-10 w-8 shrink-0 items-center justify-center text-muted hover:text-ink lg:hidden" data-testid="teams-back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
          </Link>
        )}
        <Link href="/" aria-label="unspool home" tabIndex={barShown ? 0 : -1} className="inline-block min-w-0 shrink origin-left transition-opacity hover:opacity-80 max-[440px]:[zoom:0.84] max-[359px]:[zoom:0.68] lg:scale-[1.3]">{brand}</Link>
        {ctaButton("ml-auto")}
      </div>
      {/* The hero fills the screen, so the card and its Pull up tab start at the bottom edge, not mid-page. It's pinned
          (the card slides up over it) only where everything in it fits the window: on desktops and iPads the headline and
          the animation shrink with the window's height, and a window too short even for that scrolls normally. */}
      <div className={copy.demoHero ? "relative z-0 flex min-h-[100svh] flex-col items-center justify-start px-4 pb-14 pt-[100px] max-lg:[@media(min-height:620px)]:justify-center max-lg:[@media(min-height:620px)]:pb-[47px] max-lg:[@media(min-height:620px)]:pt-[64px] max-lg:[@media(min-height:620px)]:sticky max-lg:[@media(min-height:620px)]:top-0 max-lg:[@media(min-height:620px)]:h-[100svh] max-lg:[@media(min-height:620px)]:overflow-hidden lg:min-h-[100dvh] lg:justify-center-safe lg:px-0 lg:pb-8 lg:pt-[96px] lg:[@media(min-height:600px)]:sticky lg:[@media(min-height:600px)]:top-0 lg:[@media(min-height:600px)]:h-[100svh] lg:[@media(min-height:600px)]:overflow-hidden" : "contents"}>
      {!copy.demoHero && (
        <header className="hidden h-20 w-full items-center self-stretch px-10 lg:flex">
          <Link href="/" aria-label="unspool home" className="inline-block origin-left scale-[1.3] transition-opacity hover:opacity-80">{brand}</Link>
          {ctaButton("ml-auto")}
        </header>
      )}
      <div className={`flex w-full max-w-[460px] flex-col items-center lg:max-w-[880px] lg:px-10 ${copy.demoHero ? "" : "lg:mt-8"}`}>
        {!copy.demoHero && <Link href="/" aria-label="unspool home" className="lg:hidden">{brand}</Link>}
        <h1 className={`mt-3 text-center font-headline text-[30px] ${copy.demoHero ? "max-lg:[@media(min-height:800px)]:text-[34px]" : ""} font-bold leading-[1.05] tracking-[-0.02em] lg:mt-0 ${copy.demoHero ? "lg:max-w-[13em] lg:text-[clamp(40px,6.8svh,62px)]" : "lg:text-[62px]"} lg:leading-[1.02]`}>
          {copy.headline}
        </h1>
        <p className={`mt-2 text-center text-[14.5px] ${copy.demoHero ? "max-lg:[@media(min-height:800px)]:mt-[calc(12px+(100svh-800px)*0.05)] max-lg:[@media(min-height:800px)]:text-[15.5px]" : ""} leading-[1.4] text-muted ${copy.demoHero ? "lg:mt-[clamp(10px,2svh,20px)] lg:max-w-[33em] lg:text-[clamp(16px,2.3svh,19px)]" : "lg:mt-5 lg:max-w-[620px] lg:text-[19px]"} lg:leading-[1.45]`}>
          {copy.subline}
        </p>
        {/* Phones: kept small so the + and the topic box fit above in-app browser toolbars (TikTok, Instagram) */}
        <div className={`mt-1 w-full ${copy.demoHero ? "max-w-[340px] max-lg:[@media(min-height:740px)]:max-w-[380px] max-lg:[@media(min-height:800px)]:mt-[calc(20px+(100svh-800px)*0.2)] max-lg:[@media(min-height:800px)]:max-w-[410px] lg:mt-[clamp(8px,2.5svh,32px)] lg:max-w-[min(560px,max(240px,calc((100svh-520px)*1.8)))]" : "max-w-[300px] lg:mt-8 lg:max-w-[560px]"}`}>
          <AdAnimation docTitle={copy.docTitle} reels={copy.reels} />
        </div>
        {copy.demoHero && copy.cta ? (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 max-lg:[@media(min-height:800px)]:mt-[calc(40px+(100svh-800px)*0.3)] lg:mt-[clamp(12px,3svh,32px)]">
            <Link href={copy.cta.href} className="flex items-center justify-center whitespace-nowrap rounded-full bg-thread px-12 py-5 text-[19px] max-lg:[@media(min-height:880px)]:py-6 max-lg:[@media(min-height:880px)]:text-[21px] font-semibold text-paper transition-opacity hover:opacity-90 lg:px-20 lg:text-[22px] lg:[@media(min-height:860px)]:py-7">
              {copy.cta.label}
            </Link>
            <div className="hidden sm:block"><SeeHowItWorks /></div>
          </div>
        ) : (
          <>
            <PlusUpload label={copy.plus?.label} sub={copy.plus?.sub} />
            <PromptBox topics={copy.topics} className="mt-4 lg:mt-8 lg:max-w-[520px]" />
            <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13.5px] text-muted lg:text-[14.5px]">
              {copy.ticks.map((t) => <li key={t}>✓ {t}</li>)}
            </ul>
          </>
        )}
        <div className={`mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14.5px] ${copy.demoHero ? "max-lg:[@media(min-height:800px)]:mt-[calc(32px+(100svh-800px)*0.2)]" : ""}`}>
          <Link href="/s/demo" className="text-muted underline underline-offset-4 hover:text-ink">
            Watch a sample reel first
          </Link>
          {copy.demoHero && (
            <TeamCode />
          )}
          {copy.cta && !copy.demoHero && (
            <Link href={copy.cta.href} className="font-semibold text-thread underline underline-offset-4 hover:opacity-80">
              {copy.cta.label}
            </Link>
          )}
        </div>
      </div>
      </div>
      <div className={copy.demoHero ? "relative z-10 flex flex-col items-center rounded-t-[32px] border-t border-line bg-paper px-4 shadow-[0_-24px_60px_rgba(0,0,0,0.45)]" : "contents"}>
        {copy.demoHero && (
          // the main site's slim tab riding on the card's top edge
          <button
            type="button"
            onClick={() => {
              // A swipe already pulled it up: don't scroll a second time on the click that follows
              if (Date.now() - swiped.current < 600) return;
              scrollDown();
            }}
            // Swiping up on the tab pulls the card up too
            onPointerDown={(e) => {
              const y0 = e.clientY;
              const up = (ev: PointerEvent) => {
                window.removeEventListener("pointerup", up);
                if (y0 - ev.clientY > 12) {
                  swiped.current = Date.now();
                  scrollDown();
                }
              };
              window.addEventListener("pointerup", up);
            }}
            className="absolute -top-9 left-5 z-20 flex h-9 touch-none items-center gap-1.5 rounded-t-[10px] bg-ink px-4 text-[13px] font-medium text-paper lg:left-10"
            data-testid="teams-pull-up"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            Pull up
          </button>
        )}
        {children}
        {copy.demoHero ? (
          <div className="mt-20 w-full">
            <SiteFooter />
          </div>
        ) : (
          <footer className="mt-auto flex gap-4 pt-10 text-[12px] text-muted">
            <Link href="/terms" className="hover:text-ink">Terms</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <span>unspool.cc</span>
          </footer>
        )}
      </div>
    </div>
  );
}
