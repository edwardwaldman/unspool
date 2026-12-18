import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY } from "@/lib/plans";
import type { SeoPage } from "./pages";

/**
 * The host the site is served from. The bare domain (unspool.cc) answers with a 308 to www, so canonical and
 * structured-data URLs use www. Same value as SITE_URL in the open qa/growth branch
 * (src/components/analytics/site.ts); once that is merged, import it from there instead.
 */
export const SEO_SITE = "https://www.unspool.cc";

// Ids for Unspool, the site and the app. The organization and the site are also described here, not only referenced:
// the root layout's sitewide graph names them with ids on the bare domain today and on www once qa/growth is merged,
// and a reference to an id that no node on the page defines would dangle. With the same ids (www), they merge.
const ORG_ID = `${SEO_SITE}/#org`;
const SITE_ID = `${SEO_SITE}/#site`;
const APP_ID = `${SEO_SITE}/#webapp`;

const FEATURES = [
  "Turns a PDF, Word document, PowerPoint deck, text file or photo of a page into short study videos",
  "One reel per key idea, in the order of the document",
  "A voiceover, word-by-word captions and a visual for each point",
  "A quiz question at the end of every reel",
  "Make reels from a typed topic",
];

/**
 * A page's structured data, as one @graph:
 * - the page itself, typed FAQPage: every page here shows its questions, and mainEntity is built from that same list;
 * - its BreadcrumbList (Unspool, then the page), matching the breadcrumb shown at the top;
 * - Unspool as a WebApplication, with the free plan as a $0 offer (no paid prices: they change, see /pricing);
 * - on a comparison page, the other product as the thing the page also mentions;
 * - the Organization and WebSite those nodes point to.
 * scripts/seo-check.mts checks the result against the schema.org vocabulary and the page's visible text.
 */
export function seoLd(p: SeoPage) {
  const url = `${SEO_SITE}/${p.slug}`;
  const page = {
    "@type": "FAQPage",
    "@id": `${url}#page`,
    url,
    name: p.title,
    description: p.description,
    inLanguage: "en-US",
    isPartOf: { "@id": SITE_ID },
    publisher: { "@id": ORG_ID },
    about: { "@id": APP_ID },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    ...(p.kind === "compare" ? { mentions: { "@type": "SoftwareApplication", name: p.rival, ...(p.rivalUrl ? { url: p.rivalUrl } : {}) } } : {}),
    mainEntity: p.faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Unspool", item: `${SEO_SITE}/` },
      { "@type": "ListItem", position: 2, name: p.h1, item: url },
    ],
  };
  const app = {
    "@type": "WebApplication",
    "@id": APP_ID,
    name: "Unspool",
    url: `${SEO_SITE}/`,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web browser",
    browserRequirements: "A current web browser on a phone or computer",
    description: "Turns your notes, PDFs, slides or a photo of a page into short study videos, one per key idea, each with a voiceover, captions, visuals and a quiz question.",
    featureList: FEATURES,
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      url: `${SEO_SITE}/pricing`,
      description: `Free plan, no card: the first reel of every document is free, then 1 more free reel every ${FREE_REEL_INTERVAL_MIN} minutes, up to ${FREE_REELS_PER_DAY} a day. Paid plans are on the pricing page.`,
    },
    publisher: { "@id": ORG_ID },
  };
  const org = { "@type": "Organization", "@id": ORG_ID, name: "Unspool", url: `${SEO_SITE}/`, logo: `${SEO_SITE}/android-chrome-512.png` };
  const site = { "@type": "WebSite", "@id": SITE_ID, name: "Unspool", url: `${SEO_SITE}/`, publisher: { "@id": ORG_ID }, inLanguage: "en-US" };
  return { "@context": "https://schema.org", "@graph": [page, breadcrumb, app, org, site] };
}
