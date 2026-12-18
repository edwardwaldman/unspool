"use client";

import Link from "next/link";
import { motion, useInView, useMotionValueEvent, useSpring, useTransform } from "motion/react";
import { track as trackEvent } from "../analytics/track";
import { Suspense, useEffect, useRef, useState } from "react";
import { ProcessDemo } from "./process-demo";
import { useMainScroll } from "./use-main-scroll";
import { useRouter } from "next/navigation";
import { useSessionUser } from "../auth/use-session";
import { FILE_ACCEPT, useUploader } from "../upload/use-uploader";
import { PlayIcon, UploadIcon } from "../ui/icons";
import { PromptBox } from "../go/go-hero";

const ease = [0.22, 1, 0.36, 1] as const;
// The "start here" arrow off screen: undrawn, set at once (no animation left running).
const ARROW_HIDDEN = { pathLength: 0, opacity: 0 };
const ARROW_STOP = { duration: 0 };

/**
 * Scroll-scrubbed section: a tall track with a pinned stage. Scrolling through the track plays the
 * product flow frame by frame (and rewinds when you scroll back up).
 */
export function InfoSlide({ toStudio = true }: { toStudio?: boolean } = {}) {
  const track = useRef<HTMLDivElement>(null);
  const scrollY = useMainScroll();
  const [range, setRange] = useState<[number, number]>([0, 1]);

  useEffect(() => {
    const measure = () => {
      const el = track.current;
      const main = document.querySelector("main");
      if (!el || !main) return;
      const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
      setRange([top, top + el.offsetHeight - main.clientHeight]);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const raw = useTransform(scrollY, range, [0, 1], { clamp: true });
  // Analytics: how far people get through the scrolling animation (each step once per page view).
  const seen = useRef(new Set<string>());
  useMotionValueEvent(raw, "change", (v) => {
    for (const [at, step] of [[0.02, "started"], [0.4, "half"], [0.8, "finished"]] as const) {
      if (v >= at && !seen.current.has(step)) {
        seen.current.add(step);
        trackEvent("scroll_demo", step);
      }
    }
  });
  // Smooth the scrub so fast flicks still play out gently.
  const smooth = useSpring(raw, { stiffness: 60, damping: 22, mass: 0.6 });
  // The demo plays over the first 80% of the track; the rest holds the last frame and eases it out.
  const progress = useTransform(smooth, [0, 0.8], [0, 1], { clamp: true });
  // Then the demo slides up and away, handing off to the upload section below.
  // The exit follows the raw scroll position (not the spring) so a fast flick can't leave the demo
  // lagging on screen while the upload section arrives over it.
  // It slides up in step with the upload block rising from below, so there is no empty screen between them.
  const exitOpacity = useTransform(raw, [0.86, 0.97], [1, 0]);
  const exitScale = useTransform(raw, [0.82, 1], [1, 0.96]);
  const exitY = useTransform(raw, [0.82, 1], ["0dvh", "-70dvh"]);

  return (
    <>
      <section ref={track} className="relative" style={{ height: "650dvh" }}>
        <div className="sticky top-0 flex h-[100dvh] items-center justify-center px-4 pt-16 lg:px-6 lg:pt-0">
          <motion.div style={{ opacity: exitOpacity, scale: exitScale, y: exitY }}>
            {/* Below the fold: its own Suspense boundary, so the page hydrates (and commits) it in a later, separate
                pass once the first screen is done, instead of inside the first screen's one long task. The server's
                HTML is on screen meanwhile. */}
            <Suspense>
              <ProcessDemo progress={progress} />
            </Suspense>
          </motion.div>
        </div>
      </section>
      {/* Rises in as the demo slides away, then holds on screen for a while before scrolling on */}
      <section className="relative -mt-[100dvh]" style={{ height: "190dvh" }}>
        {/* Centred in the space under the top bar, so the "start here" arrow is never hidden behind it */}
        <div className="sticky top-0 flex h-[100dvh] items-center px-6 pt-16 ipad:pt-20">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.3, ease }}
          className="mx-auto w-full max-w-[1280px]"
        >
          {/* Several screens down: hydrated in its own later pass, like the demo above. */}
          <Suspense>
            <BigUpload big studioIfSignedIn={toStudio} />
          </Suspense>
        </motion.div>
        </div>
      </section>
    </>
  );
}

/**
 * The big "Upload a document" button with the hand-drawn "start here" arrow and floating tags.
 * Used at the bottom of the landing page, on the demo's sign-up gate and on a new account's empty page.
 * `onClick` replaces the file picker (the demo gate signs people up first).
 */
export function BigUpload({ onClick, demoLink = true, wideTags = true, big = false, studioIfSignedIn = false }: { onClick?: () => void; demoLink?: boolean; /** The two tags that sit far out to the sides (hide them in narrow columns). */ wideTags?: boolean; /** The landing page's closing block: larger button and tags on desktop. */ big?: boolean; /** On the landing: a signed-in visitor is taken to their Studio instead of the file picker. */ studioIfSignedIn?: boolean } = {}) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploader();
  const user = useSessionUser();
  const router = useRouter();
  // The arrow draws itself in a loop only while it's on screen. It looped from the moment the page loaded, a JavaScript
  // animation every frame for something several screens down (on the landing) that most visitors never reach.
  const arrow = useRef<SVGSVGElement>(null);
  const drawing = useInView(arrow, { amount: 0 });
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      {/* Side padding only where it fits: on narrower screens the box must not stick out past the viewport (iPad / small laptops could swipe sideways). */}
      <div className={`relative mx-auto w-fit max-w-full py-24 md:px-16 md:py-16 lg:px-40 ${big ? "xl:px-56 xl:py-24" : ""}`}>
        <Float mobile className="left-0 top-4 -rotate-6 md:top-2" big={big} delay={0}>.pdf</Float>
        <Float mobile className="right-2 top-10 rotate-3 md:right-4 md:top-0" big={big} delay={0.08}>.docx</Float>
        <Float mobile className="bottom-4 right-2 -rotate-3 md:bottom-0 md:right-6" big={big} delay={0.24}>captions on</Float>
        <Float mobile className="bottom-9 left-3 rotate-2 md:bottom-2 md:left-8" big={big} delay={0.16}>.pptx</Float>
        {wideTags && (
          <>
            <Float big={big} show={big ? "2xl:block" : "lg:block"} className={`top-1/2 -translate-y-1/2 -rotate-3 ${big ? "-left-16" : "-left-24"}`} delay={0.12}>♪ voiceover</Float>
            <Float big={big} show={big ? "2xl:block" : "lg:block"} className={`top-[46%] rotate-2 border-thread/60 text-thread ${big ? "-right-36" : "-right-40"}`} delay={0.2}>✓ quiz in every reel</Float>
          </>
        )}
        {/* hand-drawn "start here" arrow */}
        <div aria-hidden className="pointer-events-none absolute -top-[22px] left-1/2 flex origin-bottom-left -translate-x-[66px] scale-[0.8] items-start gap-1 md:-top-12 md:translate-x-[70px] md:scale-100">
          <span className="-rotate-6 font-hook text-[20px] text-thread">start here</span>
          <svg ref={arrow} width="88" height="99" viewBox="0 0 80 90" className="-ml-1 mt-2 overflow-visible">
            <motion.path
              d="M4 10 C 40 0, 70 20, 60 79"
              fill="none"
              stroke="var(--thread)"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={ARROW_HIDDEN}
              animate={drawing ? { pathLength: [0, 1, 1, 1], opacity: [0, 1, 1, 1, 0] } : ARROW_HIDDEN}
              transition={
                drawing
                  ? {
                      pathLength: { duration: 3.4, times: [0, 0.35, 0.85, 1], ease: "easeInOut", repeat: Infinity, repeatDelay: 0.4 },
                      opacity: { duration: 3.4, times: [0, 0.03, 0.35, 0.85, 1], repeat: Infinity, repeatDelay: 0.4 },
                    }
                  : ARROW_STOP
              }
            />
            <motion.path
              d="M55 68 L 60 80 L 69 71"
              fill="none"
              stroke="var(--thread)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={ARROW_HIDDEN}
              animate={drawing ? { pathLength: [0, 0, 1, 1, 1], opacity: [0, 0, 1, 1, 0] } : ARROW_HIDDEN}
              transition={
                drawing
                  ? {
                      pathLength: { duration: 3.4, times: [0, 0.35, 0.45, 0.85, 1], ease: "easeOut", repeat: Infinity, repeatDelay: 0.4 },
                      opacity: { duration: 3.4, times: [0, 0.36, 0.38, 0.85, 1], repeat: Infinity, repeatDelay: 0.4 },
                    }
                  : ARROW_STOP
              }
            />
          </svg>
        </div>
        <button
          type="button"
          onClick={() => (onClick ? onClick() : studioIfSignedIn && user ? router.push("/studio") : input.current?.click())}
          className={`relative z-10 mx-auto flex items-center justify-center gap-3 whitespace-nowrap bg-thread px-8 py-6 text-[20px] md:gap-4 md:px-24 md:py-10 md:text-[36px] ${big ? "xl:gap-5 xl:px-32 xl:py-14 xl:text-[50px]" : ""} font-medium text-paper transition-opacity hover:opacity-90`}
        >
          <UploadIcon size={big ? 40 : 28} /> Upload a document
        </button>
        {/* Type a topic too, as at the top of the page (not on the demo's gate, where the button signs people up first) */}
        {/* Type a topic or snap a page, under the upload button, everywhere it appears (the end of the demo too) */}
        <PromptBox divider={false} className="relative z-10 mx-auto mt-5 max-w-[420px] md:max-w-[560px]" />
          {demoLink && <Link href="/s/demo" onClick={() => trackEvent("demo_click", "lower")} className="rounded-[16px] group relative z-10 mx-auto mt-6 flex w-fit items-center justify-center gap-3 border border-line bg-paper px-6 py-3 text-[17px] font-medium text-ink transition-colors hover:border-thread md:px-8 md:py-4 md:text-[22px]">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-thread text-paper transition-transform group-hover:scale-110 md:h-10 md:w-10">
              <PlayIcon size={15} />
            </span>
            Watch a demo
          </Link>}
      </div>
    </>
  );
}

function Float({ children, className, delay, mobile = false, big = false, show = "md:block" }: { children: React.ReactNode; className: string; delay: number; mobile?: boolean; big?: boolean; /** Breakpoint class that shows a desktop-only tag (it sits outside the box, so it needs room). */ show?: "md:block" | "lg:block" | "2xl:block" }) {
  return (
    <motion.span
      aria-hidden
      className={`rounded-[8px] absolute border border-line bg-paper px-2.5 py-1 font-mono text-[12px] text-muted md:px-4 md:py-2 md:text-[17px] ${big ? "xl:px-5 xl:py-2.5 xl:text-[22px]" : ""} ${mobile ? "block" : `hidden ${show}`} ${className}`}
      initial={{ opacity: 0, y: 8, scale: 0.85 }}
      whileInView={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
      viewport={{ once: true, amount: 0 }}
      transition={{ opacity: { delay, duration: 0.2 }, scale: { delay, type: "spring", stiffness: 500, damping: 22 }, y: { delay, duration: 4, repeat: Infinity, ease: "easeInOut" } }}
    >
      {children}
    </motion.span>
  );
}
