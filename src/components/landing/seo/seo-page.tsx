import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/learn/json-ld";
import { MarketingPage } from "@/components/shell/marketing-page";
import { guideBySlug } from "@/lib/guides";
import { topicBySlug } from "@/lib/topics";
import { CHECKED, seoPageBySlug, type ComparePage, type SeoPage, type UsePage } from "./pages";
import { seoLd, SEO_SITE } from "./structured-data";

/**
 * Metadata for a comparison or use-case page. Canonical and Open Graph URLs resolve on SEO_SITE (www), the host the
 * site is served from; the link-preview image comes from the page's own opengraph-image route.
 */
export function seoMetadata(slug: string): Metadata {
  const p = seoPageBySlug(slug);
  if (!p) return {};
  return {
    metadataBase: new URL(SEO_SITE),
    title: p.title,
    description: p.description,
    alternates: { canonical: `/${p.slug}` },
    openGraph: { url: `/${p.slug}`, title: p.title, description: p.description, siteName: "Unspool", type: "website", locale: "en_US" },
    twitter: { card: "summary_large_image", title: p.title, description: p.description },
  };
}

const HOW: [string, string][] = [
  ["Upload your material", "A PDF, lecture slides, a Word doc, a photo of your notes, or just type a topic."],
  ["Unspool plans the reels", "It reads the whole thing and makes one short reel per key idea, in order."],
  ["Watch and quiz yourself", "Each reel has a voiceover, word-by-word captions and a visual for each point, then a quiz question."],
];

/** A comparison (/unspool-vs-quizlet…) or use-case (/lecture-slides-to-video…) page, in the guide pages' layout. */
export function SeoLandingPage({ slug }: { slug: string }) {
  const p = seoPageBySlug(slug);
  if (!p) notFound();
  return (
    <MarketingPage>
      <JsonLd data={seoLd(p)} />
      <article className="mx-auto max-w-[760px]">
        <nav className="mt-8 font-mono text-[12px] text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-ink">Unspool</Link> / {p.h1}
        </nav>
        <div className="label mt-6">{p.label}</div>
        <h1 className="mt-3 font-display text-[40px] leading-[1] sm:text-[56px]">{p.h1}</h1>
        <div className="mt-6 space-y-4 text-[17px] leading-[1.6]">
          {p.intro.map((t) => (
            <p key={t.slice(0, 32)}>{t}</p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link href="/?start=1" className="btn-primary inline-block px-5 py-3 text-[15px]">Try it free</Link>
          <Link href="/s/demo" className="text-[15px] text-muted underline hover:text-ink">Watch a sample reel</Link>
        </div>

        {p.kind === "compare" ? <CompareBody p={p} /> : <UseBody p={p} />}

        <h2 className="mt-14 font-display text-[28px]">Questions</h2>
        <dl className="mt-4 divide-y divide-line border-y border-line">
          {p.faqs.map(([q, a]) => (
            <div key={q} className="py-4">
              <dt className="text-[16px] font-semibold">{q}</dt>
              <dd className="mt-1 text-[15px] text-muted">{a}</dd>
            </div>
          ))}
        </dl>
        {p.kind === "use" && p.note && <p className="mt-4 text-[13px] text-muted">{p.note}</p>}
        {p.kind === "compare" && <Sources p={p} />}

        <section className="mt-14 rounded-[22px] border border-line p-6">
          <div className="label">Try it on your own material</div>
          <p className="mt-2 text-[17px]">Upload a chapter, a slide deck or a photo of your notes. Your first reel is free, with no card.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Link href="/?start=1" className="btn-primary inline-block px-5 py-3 text-[15px]">Make my first reel</Link>
            <Link href="/pricing" className="text-[15px] text-muted underline hover:text-ink">See plans and pricing</Link>
          </div>
        </section>

        <Related p={p} />
      </article>
    </MarketingPage>
  );
}

function CompareBody({ p }: { p: ComparePage }) {
  return (
    <>
      <h2 className="mt-14 font-display text-[30px]">At a glance</h2>
      <div className="mt-5 overflow-hidden rounded-[18px] border border-line">
        <table className="w-full table-fixed border-collapse text-left text-[13.5px] leading-[1.45] sm:text-[15px]">
          <caption className="sr-only">{`Unspool and ${p.rival} compared`}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="w-[26%] p-3 font-mono text-[11.5px] font-normal text-muted sm:p-4">&nbsp;</th>
              <th scope="col" className="p-3 text-[14px] font-semibold text-thread sm:p-4 sm:text-[15px]">Unspool</th>
              <th scope="col" className="p-3 text-[14px] font-semibold sm:p-4 sm:text-[15px]">{p.rival}</th>
            </tr>
          </thead>
          <tbody>
            {p.table.map(([what, u, r]) => (
              <tr key={what} className="border-b border-line last:border-b-0 align-top">
                <th scope="row" className="p-3 font-mono text-[11.5px] font-normal uppercase tracking-[0.04em] text-muted sm:p-4">{what}</th>
                <td className="p-3 sm:p-4">{u}</td>
                <td className="p-3 text-muted sm:p-4">{r}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-14 font-display text-[28px]">{`What ${p.rival} does well`}</h2>
      <Dashes items={p.rivalGood} />

      <section className="mt-12 grid items-center gap-6 sm:grid-cols-[1fr_160px]">
        <div>
          <h2 className="font-display text-[28px]">Where Unspool is different</h2>
          <Dashes items={p.unspoolDiff} />
        </div>
        <SampleReel />
      </section>

      <h2 className="mt-14 font-display text-[28px]">Which one to pick</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[18px] border border-line p-5">
          <div className="text-[17px] font-semibold">Pick Unspool if…</div>
          <p className="mt-1 text-[15px] text-muted">{p.pick[0]}</p>
        </div>
        <div className="rounded-[18px] border border-line p-5">
          <div className="text-[17px] font-semibold">{`Pick ${p.rival} if…`}</div>
          <p className="mt-1 text-[15px] text-muted">{p.pick[1]}</p>
        </div>
      </div>

      <Steps heading="How Unspool works" steps={HOW} />
    </>
  );
}

function UseBody({ p }: { p: UsePage }) {
  const topics = p.topics.map(topicBySlug).filter((t) => !!t);
  return (
    <>
      <Steps heading="How it works" steps={p.steps} />

      <section className="mt-12 grid items-start gap-6 sm:grid-cols-[1fr_160px]">
        <div>
          <h2 className="font-display text-[28px]">{p.tips.heading}</h2>
          <dl className="mt-4 space-y-4 text-[16px] leading-[1.6]">
            {p.tips.items.map(([name, text]) => (
              <div key={name}>
                <dt className="font-semibold">{name}</dt>
                <dd className="text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <SampleReel />
      </section>

      {topics.length > 0 && (
        <>
          <h2 className="mt-14 font-display text-[24px]">Free topic explainers</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {topics.map((t) => (
              <li key={t.slug}>
                <Link href={`/learn/${t.slug}`} className="block rounded-[16px] border border-line p-4 hover:border-ink">
                  <div className="font-mono text-[11.5px] text-muted">{t.subject}</div>
                  <div className="mt-1 text-[16px] font-semibold">{t.title}, explained</div>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/learn" className="mt-3 inline-block text-[14px] text-muted underline hover:text-ink">All topics</Link>
        </>
      )}
    </>
  );
}

function Steps({ heading, steps }: { heading: string; steps: [string, string][] }) {
  return (
    <>
      <h2 className="mt-14 font-display text-[30px]">{heading}</h2>
      <ol className="mt-5 grid gap-3">
        {steps.map(([name, text], i) => (
          <li key={name} className="flex gap-4 rounded-[18px] border border-line p-5">
            <span className="font-mono text-[22px] text-thread">{i + 1}</span>
            <div>
              <div className="text-[17px] font-semibold">{name}</div>
              <p className="mt-1 text-[15px] text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

function Dashes({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-3 text-[16px] leading-[1.55]">
      {items.map((t) => (
        <li key={t.slice(0, 32)} className="flex gap-3">
          <span className="text-thread" aria-hidden>—</span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function SampleReel() {
  return (
    <Link href="/s/demo" className="block" aria-label="Watch a sample study reel">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/demo/reel-2.jpg" alt="A sample Unspool study reel" width={160} height={284} className="h-[284px] w-[160px] rounded-[16px] border border-line object-cover" loading="lazy" />
      <span className="mt-2 block font-mono text-[12px] text-muted sm:text-center">Watch a sample →</span>
    </Link>
  );
}

function Sources({ p }: { p: ComparePage }) {
  return (
    <p className="mt-6 text-[13px] leading-[1.55] text-muted">
      {`What this page says about ${p.rival} comes from its own pages, checked on ${CHECKED}: `}
      {p.sources.map((s, i) => (
        <span key={s.url}>
          {i > 0 && ", "}
          <a href={s.url} rel="nofollow noopener" className="underline hover:text-ink">{s.label}</a>
        </span>
      ))}
      {`. Products change, so check ${p.rival} for the latest.`}
    </p>
  );
}

/** Links to the other comparison and use-case pages, and to the existing guides. */
function Related({ p }: { p: SeoPage }) {
  const links = p.related
    .map((slug) => {
      const page = seoPageBySlug(slug);
      if (page) return { slug, title: page.kind === "compare" ? page.h1 : page.title };
      const guide = guideBySlug(slug);
      return guide ? { slug, title: guide.title } : null;
    })
    .filter((l) => !!l);
  return (
    <>
      <h2 className="mt-14 font-display text-[22px]">Related</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.slug}>
            <Link href={`/${l.slug}`} className="block rounded-full border border-line px-3.5 py-1.5 text-[13.5px] text-muted hover:text-ink">{l.title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
