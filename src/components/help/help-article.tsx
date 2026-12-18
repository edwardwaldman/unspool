import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/learn/json-ld";
import { MarketingPage } from "@/components/shell/marketing-page";
import { faqJsonLd, HELP_ARTICLES, said, TERMS_SECTIONS, type Article, type Block } from "./articles";
import { RichText } from "./rich-text";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://unspool.cc";
const EMAIL = "hello@unspool.cc";

export function helpMetadata(a: Article): Metadata {
  const url = `/help/${a.slug}`;
  const title = `${a.title} · Unspool Help`;
  return {
    title: a.title,
    description: a.description,
    alternates: { canonical: url },
    openGraph: { url, title, description: a.description, siteName: "Unspool", type: "article", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool — One document into reels" }] },
    // Its own X card: without one, X shows the root layout's (the home page's title and description).
    twitter: { card: "summary_large_image", title, description: a.description, images: ["/og-image.png"] },
  };
}

function Answer({ block }: { block: Block }) {
  if ("p" in block) {
    return (
      <p className="mt-3 text-[15.5px] leading-[1.65] text-ink/80">
        <RichText text={block.p} />
      </p>
    );
  }
  if ("steps" in block) {
    return (
      <ol className="mt-4 grid gap-2.5">
        {block.steps.map((s, i) => (
          <li key={s} className="flex gap-3.5 rounded-[16px] border border-line px-4 py-3.5">
            <span className="w-4 shrink-0 font-mono text-[16px] leading-[1.6] text-thread" aria-hidden>
              {i + 1}
            </span>
            <span className="text-[15.5px] leading-[1.6] text-ink/85">
              <RichText text={s} />
            </span>
          </li>
        ))}
      </ol>
    );
  }
  if ("list" in block) {
    return (
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15.5px] leading-[1.6] text-ink/80 marker:text-muted">
        {block.list.map((s) => (
          <li key={s}>
            <RichText text={s} />
          </li>
        ))}
      </ul>
    );
  }
  if ("quote" in block) {
    return (
      <figure className="mt-3 rounded-[14px] border-l-2 border-thread bg-surface px-4 py-3">
        <blockquote className="text-[15px] leading-[1.6] text-ink/90">{block.quote}</blockquote>
        <figcaption className="mt-2 text-[12.5px] text-muted">
          <Link href={`/terms#${block.terms}`} className="underline underline-offset-[3px] hover:text-ink">
            Terms of Service: {TERMS_SECTIONS[block.terms]}
          </Link>
        </figcaption>
      </figure>
    );
  }
  if ("says" in block) {
    return (
      <div className="mt-4 rounded-[14px] border border-line bg-surface px-4 py-3">
        <div className="label">The app says</div>
        <p className="mt-1 text-[15px] leading-[1.55] text-ink">“{said(block.says)}”</p>
      </div>
    );
  }
  const { head, rows } = block.table;
  return (
    <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
      <table className="w-full border-collapse text-left text-[14px] leading-[1.5]">
        <thead>
          <tr className="border-b border-line bg-surface">
            {head.map((h) => (
              <th key={h} scope="col" className="label px-3 py-2.5 align-bottom !text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-line last:border-b-0">
              {row.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row" className="px-3 py-2.5 align-top font-medium text-ink">
                    {cell}
                  </th>
                ) : (
                  <td key={c} className="px-3 py-2.5 align-top text-ink/80">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Still need help?": the one contact address, at the foot of every help page. */
export function HelpContact() {
  return (
    <section className="mt-14 rounded-[22px] border border-line p-6" aria-labelledby="help-contact">
      <div className="label">Still need help?</div>
      <h2 id="help-contact" className="mt-2 font-display text-[26px] leading-tight">
        Email us
      </h2>
      <p className="mt-2 text-[15px] leading-[1.6] text-ink/80">
        Write to{" "}
        <a href={`mailto:${EMAIL}`} className="text-thread underline underline-offset-[3px] hover:text-ink">
          {EMAIL}
        </a>{" "}
        from the email address on your Unspool account, so we can find it.
      </p>
      <a href={`mailto:${EMAIL}`} className="btn-primary mt-5 inline-flex min-h-[46px] items-center px-6 text-[15px]">
        Email {EMAIL}
      </a>
    </section>
  );
}

/** The other help pages, as chips. */
function MoreHelp({ current }: { current: string }) {
  return (
    <nav aria-labelledby="more-help" className="mt-12">
      <h2 id="more-help" className="font-display text-[22px]">
        More help
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {HELP_ARTICLES.filter((x) => x.slug !== current).map((x) => (
          <li key={x.slug}>
            <Link href={`/help/${x.slug}`} className="inline-flex min-h-[40px] items-center rounded-full border border-line px-3.5 text-[13.5px] text-muted hover:border-ink hover:text-ink">
              {x.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** One help page: its questions, each answered in full on the page, with FAQPage and breadcrumb structured data. */
export function HelpArticle({ article: a }: { article: Article }) {
  const url = `${SITE}/help/${a.slug}`;
  const ld = [
    faqJsonLd(a),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Help center", item: `${SITE}/help` },
        { "@type": "ListItem", position: 2, name: a.title, item: url },
      ],
    },
  ];
  return (
    <MarketingPage>
      <JsonLd data={ld} />
      <article className="mx-auto max-w-[760px] pt-10" data-testid="help-article">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href="/help" className="inline-flex min-h-[32px] items-center hover:text-ink">
            Help center
          </Link>
          <span aria-hidden className="mx-2">
            /
          </span>
          <span aria-current="page">{a.title}</span>
        </nav>
        <div className="label mt-6">{a.label}</div>
        <h1 className="mt-3 font-display text-[40px] leading-[1] sm:text-[52px]">{a.title}</h1>
        <p className="mt-5 max-w-[680px] text-[17px] leading-[1.6] text-ink/80">
          <RichText text={a.intro} />
        </p>

        {a.questions.length > 3 && (
          <nav aria-label="On this page" className="mt-8 rounded-[18px] border border-line px-5 py-4">
            <div className="label">On this page</div>
            <ul className="mt-2">
              {a.questions.map((q) => (
                <li key={q.id}>
                  <a href={`#${q.id}`} className="flex min-h-[36px] items-center py-1 text-[14.5px] text-ink/85 hover:text-thread">
                    {q.q}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="mt-8 border-t border-line">
          {a.questions.map((q) => (
            <section key={q.id} id={q.id} aria-labelledby={`${q.id}-q`} className="scroll-mt-6 border-b border-line py-7">
              <h2 id={`${q.id}-q`} className="text-[20px] font-semibold leading-snug text-ink">
                {q.q}
              </h2>
              {q.a.map((b, i) => (
                <Answer key={i} block={b} />
              ))}
            </section>
          ))}
        </div>

        <HelpContact />
        <MoreHelp current={a.slug} />
      </article>
    </MarketingPage>
  );
}
