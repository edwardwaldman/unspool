/**
 * The help pages' addresses (/help/<slug>), with nothing else imported: for the sitemap and links elsewhere, which
 * shouldn't pull in the articles' sources. help-content.test.mts checks they match HELP_ARTICLES.
 */
export const HELP_SLUGS = ["free-trial", "cancel", "refunds", "files", "reel-failed", "privacy", "parents", "contact"] as const;
export type HelpSlug = (typeof HELP_SLUGS)[number];
