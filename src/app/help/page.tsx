import type { Metadata } from "next";
import Link from "next/link";
import { HELP_ARTICLES } from "@/components/help/articles";
import { HelpContact } from "@/components/help/help-article";
import { JsonLd } from "@/components/learn/json-ld";
import { MarketingPage } from "@/components/shell/marketing-page";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://unspool.cc";
const DESCRIPTION = "Answers for students and parents: how the free trial works, how to cancel, refunds, what Unspool can read, why a reel failed, privacy and how a parent can pay.";

export const metadata: Metadata = {
  title: "Help center",
  description: DESCRIPTION,
  alternates: { canonical: "/help" },
  openGraph: { url: "/help", title: "Unspool Help center", description: DESCRIPTION, siteName: "Unspool", type: "website", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool — One document into reels" }] },
  // Its own X card: without one, X shows the root layout's (the home page's title and description).
  twitter: { card: "summary_large_image", title: "Unspool Help center", description: DESCRIPTION, images: ["/og-image.png"] },
};

/** The help center's front page: every help page, with its first questions as shortcuts. */
export default function HelpPage() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Unspool Help center",
    description: DESCRIPTION,
    url: `${SITE}/help`,
    hasPart: HELP_ARTICLES.map((a) => ({ "@type": "WebPage", name: a.title, url: `${SITE}/help/${a.slug}` })),
  };
  return (
    <MarketingPage>
      <JsonLd data={ld} />
      <section className="max-w-[760px] pt-14">
        <div className="label">Help</div>
        <h1 className="mt-3 font-display text-[44px] leading-[0.98] sm:text-[58px]">
          Help <em className="text-thread">center.</em>
        </h1>
        <p className="mt-5 max-w-[600px] text-[17px] leading-[1.6] text-ink/80">
          Straight answers about the free trial, billing, uploads and privacy, for students and parents. Every answer matches what the app does today.
        </p>
      </section>

      <ul className="mt-10 grid gap-3 md:grid-cols-2" data-testid="help-index">
        {HELP_ARTICLES.map((a) => (
          <li key={a.slug} className="flex flex-col rounded-[22px] border border-line p-5 transition-colors hover:border-ink/60">
            <div className="label">{a.label}</div>
            <h2 className="mt-2 font-display text-[24px] leading-tight">
              <Link href={`/help/${a.slug}`} className="hover:text-thread">
                {a.title}
              </Link>
            </h2>
            <p className="mt-1.5 text-[14.5px] leading-[1.55] text-muted">{a.summary}</p>
            <ul className="mt-3 border-t border-line pt-2">
              {a.questions.slice(0, 3).map((q) => (
                <li key={q.id}>
                  <Link href={`/help/${a.slug}#${q.id}`} className="flex min-h-[36px] items-center gap-2 text-[14px] text-ink/85 hover:text-thread">
                    <span aria-hidden className="font-mono text-[12px] text-muted">
                      →
                    </span>
                    {q.q}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="max-w-[760px]">
        <HelpContact />
      </div>
    </MarketingPage>
  );
}
