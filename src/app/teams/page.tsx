import type { Metadata } from "next";
import Link from "next/link";
import { AuthModal } from "@/components/auth/auth-modal";
import { GoHero, type GoCopy } from "@/components/go/go-hero";
import { ReducedMotion } from "@/components/ui/reduced-motion";
import { Wordmark } from "@/components/ui/icons";
import { TeamsFlow } from "@/components/go/teams-flow";
import { DemoRequestForm } from "@/components/go/demo-request";
import { Toaster } from "@/components/ui/toast";
import { ResumeStashedUpload } from "@/components/upload/use-uploader";
import { onSite, SITE_URL } from "@/components/analytics/site";

// The landing page for the corporate-training ads (link it as /teams?utm_source=tiktok-teams).
// Same one-job hero as /go, worded for training managers, plus a few sections below it for the people who open it on a
// laptop and want to know what they'd be buying. Indexed for training-video searches (title, FAQ, structured data).
export const metadata: Metadata = onSite({
  title: { absolute: "Turn training documents into short training videos | Unspool Teams" },
  description:
    "Unspool Teams turns employee handbooks, SOPs, policies and compliance docs into short training videos with a voiceover, captions and a quiz at the end of each one. Request a demo.",
  alternates: { canonical: "/teams" },
  openGraph: {
    url: "/teams",
    title: "Unspool Teams: training documents into short videos",
    description: "Handbooks, SOPs and policy PDFs become short training videos with a voiceover, captions and a quiz.",
    siteName: "Unspool",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool Teams" }],
  },
  twitter: { card: "summary_large_image", title: "Unspool Teams", description: "Training documents into short videos with a voiceover, captions and a quiz." },
});

// Shown on the page and mirrored in the FAQPage structured data (Google only credits questions visible on the page).
const FAQ: [string, string][] = [
  ["What can we turn into training videos?", "Employee handbooks, SOPs, policies, onboarding guides, safety procedures and slide decks: PDF, Word, PowerPoint, plain text, or a photo of a page. You can also type a topic and Unspool researches it."],
  ["What does each video include?", "Each short video covers one key idea, with a hook, a voiceover, word-by-word captions, a visual for every beat and a quiz question at the end, sized for a phone."],
  ["How does the team watch them?", "Every reel has a share link anyone can open, so you can send it in chat, email or your LMS."],
  ["Are our documents private?", "Yes. Your files stay private and are never used to train AI."],
  ["How much does it cost?", "The first reel of a document is free with no card. Plans for more reels are on the pricing page, and Enterprise has custom pricing with invoiced billing."],
];
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Unspool Teams",
      url: `${SITE_URL}/teams`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: "Turns training documents (handbooks, SOPs, policies) into short videos with a voiceover, captions and a quiz.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "First reel of a document free" },
      publisher: { "@id": `${SITE_URL}/#org` },
    },
    { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
};

const TEAMS_COPY: GoCopy = {
  headline: <>Turn training docs into <span className="text-thread">short videos.</span></>,
  subline: "Upload a handbook, SOP or policy PDF. Get short videos with a voiceover, captions and a quiz.",
  docTitle: "Handbook.pdf",
  topics: [
    "Fire safety",
    "Phishing emails",
    "Expense policy",
    "Data privacy",
    "Forklift checks",
    "Complaints",
    "Lifting safely",
    "Security basics",
  ],  ticks: ["First reel free", "No card needed", "Your files stay private"],
  reels: ["/go/phish", "/go/lift", "/go/fire"],
  plus: { label: "Upload a training PDF", sub: "a handbook, SOP, policy or slides" },
  cta: { label: "Request a demo", short: "Get a demo", href: "#enterprise" },
  demoHero: true,
  // "unspool Teams", the way Google writes "Google Docs": the wordmark, then the product name in the plain UI sans,
  // bold, in the Unspool lime
  brand: (
    <span className="inline-flex items-baseline gap-[7px]" aria-label="unspool Teams">
      <Wordmark size={24} />
      <span className="font-sans text-[23px] font-semibold leading-none tracking-[-0.01em] text-thread">Teams</span>
    </span>
  ),
};

const USES = [
  ["Safety procedures", "Fire safety, lifting, equipment checks"],
  ["Security awareness", "Phishing, passwords, data handling"],
  ["HR policies", "Handbooks, expenses, leave, conduct"],
  ["Onboarding", "The first-week reading new hires skip"],
  ["Process SOPs", "Step-by-step how-tos for the floor or the desk"],
  ["Compliance refreshers", "The yearly policy re-read, in minutes"],
];
const ENTERPRISE = ["Everything in Ultra: longer documents, every reel at once, no watermark", "A reel volume agreed with you for your whole team", "Billed by invoice, monthly or yearly", "A walkthrough with us before you roll it out"];
const IN_A_REEL = ["A hook that says why it matters", "Voiceover and word-by-word captions", "A visual for every beat", "A quiz question at the end", "A share link anyone can open", "Your document stays private"];

/** Below the hero: what a training manager on a laptop wants to know. Stacks on phones, rows on desktop. */
function TeamsSections() {
  return (
    <div className="mt-16 w-full max-w-[1160px] lg:mt-20 lg:px-10">
      <TeamsFlow />

      <section aria-labelledby="uses" className="mt-20">
        <h2 id="uses" className="max-w-[640px] font-headline text-[30px] font-bold leading-[1.05] tracking-[-0.02em] lg:text-[40px]">
          The training everyone is supposed to have read.
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {USES.map(([t, d]) => (
            <li key={t} className="rounded-[20px] border border-line bg-surface p-6">
              <div className="text-[17px] font-semibold">{t}</div>
              <div className="mt-1.5 text-[14.5px] text-muted">{d}</div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="inside" className="mt-20 grid gap-10 rounded-[26px] border border-line p-8 lg:grid-cols-[1fr_1fr] lg:items-center lg:p-12">
        <div>
          <h2 id="inside" className="font-headline text-[28px] font-bold leading-[1.05] tracking-[-0.02em] lg:text-[36px]">Built for a phone, made from your document.</h2>
          <p className="mt-4 max-w-[460px] text-[15.5px] leading-relaxed text-muted">
            Start with one document. The first reel is free and needs no card; plans for more reels are on the{" "}
            <Link href="/pricing" className="text-ink underline underline-offset-4">pricing page</Link>.
          </p>
          <Link href="/" className="mt-7 inline-flex min-h-[50px] items-center rounded-full bg-thread px-7 text-[16px] font-semibold text-paper hover:opacity-90">
            Upload a training PDF
          </Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {IN_A_REEL.map((x) => (
            <li key={x} className="flex items-start gap-3 text-[15px]">
              <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-thread text-[12px] font-bold text-paper" aria-hidden>✓</span>
              {x}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="faq" className="mt-20">
        <h2 id="faq" className="max-w-[640px] font-headline text-[30px] font-bold leading-[1.05] tracking-[-0.02em] lg:text-[40px]">Questions teams ask</h2>
        <div className="mt-8 border-t border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group border-b border-line py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-semibold">
                {q}
                <span className="text-[22px] leading-none text-thread transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-3 max-w-[760px] text-[15.5px] leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="enterprise" aria-labelledby="ent" className="mt-20 scroll-mt-28 grid gap-10 rounded-[26px] border border-thread p-8 lg:grid-cols-[1fr_1.1fr] lg:p-12">
        <div>
          <h2 id="ent" className="font-headline text-[28px] font-bold leading-[1.05] tracking-[-0.02em] lg:text-[36px]">
            Enterprise
          </h2>
          <p className="mt-3 text-[16px] text-muted">For teams rolling training out to a lot of people. Custom pricing.</p>
          <ul className="mt-6 grid gap-3">
            {ENTERPRISE.map((x) => (
              <li key={x} className="flex items-start gap-3 text-[15px]">
                <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-thread text-[12px] font-bold text-paper" aria-hidden>✓</span>
                {x}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-4 text-[15px] text-ink/85">Tell us a little about your team and we&apos;ll set up a demo.</p>
          <DemoRequestForm />
        </div>
      </section>
    </div>
  );
}

export default function TeamsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ReducedMotion>
        <GoHero copy={TEAMS_COPY}>
          <TeamsSections />
        </GoHero>
      </ReducedMotion>
      <AuthModal />
      <ResumeStashedUpload />
      <Toaster />
    </>
  );
}
