import Link from "next/link";
import { notFound } from "next/navigation";
import { Brain, Camera, Captions, ChevronDown, ListChecks, Mic, Play, Repeat, Shapes, Sparkles } from "lucide-react";
import { MarketingPage } from "@/components/shell/marketing-page";
import { AdAnimation, PlusUpload, PromptBox } from "@/components/go/go-hero";
import { ResumeStashedUpload } from "@/components/upload/use-uploader";
import { guideBySlug } from "@/lib/guides";
import { GuideLinks, guideLd } from "./guide-page";
import { JsonLd } from "./json-ld";
import { StickyStart } from "./sticky-start";

// /notes-to-video is where ChatGPT sends students (40 of 42 landings in the 30 days to Dec 8 2026, 41 of them on
// phones), and about half used to leave within 15 s. So the first screen does the job itself: snap or upload the
// notes right here, instead of a page of text and a button to another page. The words and FAQ still come from
// guides.ts, so search engines and the structured data see the same guide as before.

/** Same three reels the ads use (kept outside the component so the animation isn't restarted on every render). */
const HERO_REELS = ["/go/mito", "/go/dna", "/go/r1"];

/** Real reels Unspool made, as stills; each opens the sample feed. */
const SAMPLES = [
  { src: "/go/mito.jpg", subject: "Biology", title: "What mitochondria do" },
  { src: "/demo/reel-1.jpg", subject: "AP Stats", title: "Population vs sample" },
  { src: "/go/dna.jpg", subject: "Biology", title: "DNA to mRNA" },
  { src: "/demo/reel-2.jpg", subject: "AP Stats", title: "Parameter vs statistic" },
  { src: "/go/r1.jpg", subject: "AP Stats", title: "Why samples work" },
];

const IN_EVERY_REEL = [
  { icon: Mic, title: "A natural voice", body: "It explains the idea out loud, like a tutor would." },
  { icon: Captions, title: "Word-by-word captions", body: "Follow along even with the sound off." },
  { icon: Shapes, title: "A visual for every point", body: "Diagrams and graphics that make it click." },
  { icon: ListChecks, title: "A quiz at the end", body: "One quick question to check it stuck." },
];

const WORKS_WITH = ["Photos of handwritten notes", "Typed notes", "PDF", "Word (.docx)", "PowerPoint (.pptx)", "Text or Markdown", "Pasted text"];

const STEP_ICONS = [Camera, Sparkles, Play];

/** A notebook page, drawn: what the student has. The reel beside it is what they get. */
function NotebookPage() {
  const lines = ["Mitochondria → ATP", "Glucose + O₂ → ATP", "3 stages of respiration", "Stage 3 = most ATP"];
  return (
    <div
      className="relative w-[172px] shrink-0 -rotate-3 rounded-[10px] pb-5 pl-3 pr-3 pt-4 min-[400px]:w-[190px] sm:w-[240px] sm:px-5 sm:pb-6 sm:pt-5 text-[#1f2a37] shadow-[0_18px_40px_rgba(0,0,0,0.45)] "
      style={{
        background: "#fbfaf6",
        backgroundImage: "linear-gradient(to right, transparent 26px, #f3a6a0 26px, #f3a6a0 27.5px, transparent 27.5px), repeating-linear-gradient(to bottom, transparent 0 27px, #cfe0f2 27px 28px)",
        backgroundPosition: "0 0, 0 14px",
      }}
      aria-hidden
    >
      <div className="whitespace-nowrap pl-5 font-hook text-[14px] font-extrabold leading-[28px] sm:text-[16px]">Bio: cell energy</div>
      <ul className="pl-5">
        {lines.map((l) => (
          <li key={l} className="whitespace-nowrap text-[11.5px] italic leading-[28px] min-[400px]:text-[12.5px] sm:text-[14px]">{"•"} {l}</li>
        ))}
      </ul>
    </div>
  );
}

/** /notes-to-video: start right in the hero, then show what the notes become and answer the usual questions. */
export function NotesToVideoPage({ slug = "notes-to-video" }: { slug?: string }) {
  const g = guideBySlug(slug);
  if (!g) notFound();
  return (
    <MarketingPage>
      <JsonLd data={guideLd(g)} />
      <ResumeStashedUpload />

      {/* Hero: the whole job on the first screen of a phone */}
      <section className="mx-auto flex max-w-[460px] flex-col items-center pt-5 text-center lg:max-w-[880px] lg:pt-12">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[12.5px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-thread" aria-hidden />
          {g.label}
        </div>
        <h1 className="mt-3 font-headline text-[32px] font-bold leading-[1.04] tracking-[-0.02em] min-[400px]:text-[35px] lg:text-[64px] lg:leading-[1.02]">
          Turn your notes into <span className="text-thread">study videos</span>
        </h1>
        <p className="mt-2.5 max-w-[34em] text-[15px] leading-[1.45] text-muted lg:mt-5 lg:text-[19px]">
          Snap a photo of your notes or upload them. Get short videos with a voiceover, captions and a quiz.
        </p>
        <div className="mt-1 w-full max-w-[300px] lg:mt-6 lg:max-w-[540px]">
          <AdAnimation docTitle="Bio notes" badge="NOTES" reels={HERO_REELS} />
        </div>
        <div id="start" className="flex w-full flex-col items-center">
          <PlusUpload label="Snap your notes" sub="or upload a PDF, Word doc or slides" />
          <PromptBox className="mt-4 lg:mt-7 lg:max-w-[520px]" />
        </div>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13.5px] text-muted lg:text-[14.5px]">
          <li>{"✓"} First reel free</li>
          <li>{"✓"} Free plan, no card</li>
          <li>{"✓"} Your notes stay private</li>
        </ul>
      </section>

      <div className="mx-auto max-w-[880px]">
        {/* Before and after: a page of notes becomes a reel */}
        <section className="mt-20 overflow-hidden rounded-[28px] border border-line bg-surface px-3 py-10 sm:px-10 lg:mt-28 lg:py-14">
          <div className="text-center">
            <h2 className="font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">One page of notes. A reel for every idea.</h2>
            {g.intro.map((para) => (
              <p key={para.slice(0, 24)} className="mx-auto mt-3 max-w-[36em] text-[15.5px] leading-[1.55] text-muted lg:text-[17px]">{para}</p>
            ))}
          </div>
          <div className="mt-9 flex items-center justify-center gap-2 sm:gap-8">
            <NotebookPage />
            <div className="flex shrink-0 flex-col items-center gap-1 text-thread" aria-hidden>
              <svg className="w-7 sm:w-11" width="44" height="24" viewBox="0 0 44 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h38M31 4l9 8-9 8" /></svg>
            </div>
            <div className="relative w-[96px] shrink-0 rotate-2 min-[400px]:w-[108px] rounded-[18px] border border-ink/25 bg-black p-[4px] shadow-[0_18px_40px_rgba(0,0,0,0.5)] sm:w-[160px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/go/mito.jpg" alt="The reel Unspool made from that page: what mitochondria do" width={540} height={960} loading="lazy" className="aspect-[9/16] w-full rounded-[14px] object-cover" />
            </div>
          </div>
        </section>

        {/* What's in every reel */}
        <section className="mt-20 lg:mt-28">
          <h2 className="text-center font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">What&apos;s in every reel</h2>
          <ul className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {IN_EVERY_REEL.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-[20px] border border-line bg-surface p-4 lg:p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-thread/15 text-thread">
                  <Icon size={20} strokeWidth={2.2} aria-hidden />
                </span>
                <div className="mt-3 text-[15.5px] font-semibold leading-snug lg:text-[16.5px]">{title}</div>
                <p className="mt-1 text-[13.5px] leading-[1.45] text-muted lg:text-[14.5px]">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Sample reels, swipeable */}
        <section className="mt-20 lg:mt-28">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">See what you get</h2>
            <Link href="/s/demo" className="shrink-0 pb-1 text-[14px] font-semibold text-thread underline underline-offset-4 hover:opacity-80">
              Watch a sample
            </Link>
          </div>
          <ul className="-mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
            {SAMPLES.map((s) => (
              <li key={s.src} className="w-[150px] shrink-0 snap-start lg:w-auto">
                {/* Named by its own text (subject and title) after a hidden "Watch a sample reel:", so what a voice-control
                    user reads on screen is part of the name (WCAG 2.5.3); the aria-label left the subject out. */}
                <Link href="/s/demo" className="group block">
                  <span className="sr-only">Watch a sample reel: </span>
                  <div className="relative overflow-hidden rounded-[18px] border border-line bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.src} alt="" width={540} height={960} loading="lazy" className="aspect-[9/16] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                        <Play size={18} fill="currentColor" strokeWidth={0} className="translate-x-[1px]" />
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-[11px] text-muted">{s.subject}</div>
                  <div className="text-[14px] font-semibold leading-snug">{s.title}</div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section className="mt-20 lg:mt-28">
          <h2 className="text-center font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">How it works</h2>
          <ol className="mt-8 grid gap-3 lg:grid-cols-3 lg:gap-4">
            {g.steps.map(([name, text], i) => {
              const Icon = STEP_ICONS[i] ?? Sparkles;
              return (
                <li key={name} className="flex gap-4 rounded-[20px] border border-line bg-surface p-5 lg:flex-col lg:gap-3 lg:p-6">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-thread text-paper">
                    <Icon size={22} strokeWidth={2.3} aria-hidden />
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-paper font-mono text-[11px] text-ink">{i + 1}</span>
                  </span>
                  <div>
                    <div className="text-[17px] font-semibold">{name}</div>
                    <p className="mt-1 text-[14.5px] leading-[1.5] text-muted">{text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="mt-6">
            <div className="text-center text-[13px] text-muted">Works with</div>
            <ul className="mt-2.5 flex flex-wrap justify-center gap-2">
              {WORKS_WITH.map((w) => (
                <li key={w} className="rounded-full border border-line px-3 py-1.5 text-[13px] text-ink/85">{w}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Why it works */}
        <section className="mt-20 lg:mt-28">
          <h2 className="text-center font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">{g.why.heading}</h2>
          <div className="mt-8 grid gap-3 lg:grid-cols-2 lg:gap-4">
            {g.why.body.map((p, i) => {
              const Icon = i === 0 ? Repeat : Brain;
              return (
                <div key={p.slice(0, 24)} className="rounded-[20px] border border-line bg-surface p-5 lg:p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-coral/15 text-coral">
                    <Icon size={20} strokeWidth={2.2} aria-hidden />
                  </span>
                  <div className="mt-3 text-[16.5px] font-semibold">{i === 0 ? "Short reviews, spread out" : "Answering beats rereading"}</div>
                  <p className="mt-1.5 text-[14.5px] leading-[1.55] text-muted">{p}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Questions */}
        <section className="mt-20 lg:mt-28">
          <h2 className="text-center font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">Questions</h2>
          <div className="mx-auto mt-8 max-w-[720px] divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
            {g.faqs.map(([q, a], i) => (
              <details key={q} className="group px-5" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="-mt-1 pb-4 text-[14.5px] leading-[1.55] text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Last call to action */}
        <section id="start-again" className="mt-20 flex flex-col items-center rounded-[28px] border border-line bg-surface px-5 py-12 text-center lg:mt-28 lg:py-16">
          <h2 className="font-headline text-[26px] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[40px]">Got notes from today&apos;s class?</h2>
          <p className="mt-3 max-w-[30em] text-[15.5px] leading-[1.5] text-muted lg:text-[17px]">Turn them into reels and review them in a few minutes tonight.</p>
          <PlusUpload className="mt-8" label="Snap your notes" sub="Your first reel is free" />
        </section>

        <div className="mt-6">
          <GuideLinks g={g} />
        </div>
      </div>

      <StickyStart watch="start" until="start-again" />
    </MarketingPage>
  );
}
