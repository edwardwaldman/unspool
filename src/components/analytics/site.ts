import type { Metadata } from "next";

/**
 * The address the site is served from, for search engines and link previews: robots.txt, the sitemap, canonical
 * links and Open Graph URLs. It is www because Vercel redirects the bare domain (unspool.cc) to www.unspool.cc with
 * a 308, and a canonical or sitemap entry that redirects sends search engines mixed signals.
 *
 * Deliberately not NEXT_PUBLIC_SITE_URL: that is set to the bare domain in production and also feeds email links,
 * Stripe's return URLs and push links, which all work through the redirect. If the bare domain is ever made the
 * primary domain in Vercel instead, change this one line.
 */
export const SITE_URL = "https://www.unspool.cc";

const SITE_BASE = new URL(SITE_URL);

/**
 * A public page's metadata, ready for search engines and link previews:
 * - its relative canonical, Open Graph and image URLs resolve on SITE_URL (the root layout's metadataBase is the
 *   bare domain, which redirects);
 * - its X card repeats the page's own Open Graph title, description and image. Without one, X (and anything else that
 *   reads twitter: tags first) showed the home page's title and description for every page.
 * Anything the page sets itself wins.
 */
export function onSite(m: Metadata): Metadata {
  const og = m.openGraph;
  const card: Metadata["twitter"] = og
    ? { card: "summary_large_image", title: og.title ?? undefined, description: og.description ?? undefined, images: og.images ?? undefined }
    : undefined;
  const twitter = m.twitter ?? card;
  // No card of its own and no Open Graph to copy: leave the key out so the root layout's card still applies.
  return { metadataBase: SITE_BASE, ...m, ...(twitter ? { twitter } : {}) };
}
