// Central place for product knobs and environment lookups.

/** A document gets as many reels as it has distinct key ideas, within these bounds (the planner decides). */
export const MIN_REELS = 3;
export const MAX_REELS = 15;
export const FREE_REELS = 1;

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_WORDS = 40_000;
/** The largest page limit of any tier (per-tier limits live in src/lib/plans.ts). */
export const MAX_PAGES = 1200;

export const ACCEPTED_EXTENSIONS = ["pdf", "docx", "pptx", "txt", "md", "png", "jpg", "jpeg", "webp"] as const;
export type AcceptedExtension = (typeof ACCEPTED_EXTENSIONS)[number];

/**
 * A whole-number limit from the environment, or the default when it's missing or isn't a sensible number. A bare
 * Number() turned a typo into NaN, and `used >= NaN` is always false: the limit silently switched off.
 */
export function envLimit(name: string, fallback: number, max = 1_000_000) {
  const raw = typeof process !== "undefined" ? process.env[name]?.trim() : undefined;
  if (!raw || !/^\d+$/.test(raw)) return fallback;
  const v = Number(raw);
  return Number.isSafeInteger(v) && v <= max ? v : fallback;
}

export const LIMITS = {
  freeUploadsPerDay: envLimit("FREE_UPLOADS_PER_DAY", 3, 1000),
  /** New free accounts' first documents per network a day (schools and carriers put many students on one address). */
  freeFirstDocsPerNetwork: envLimit("FREE_FIRST_DOCS_PER_NETWORK", 6, 1000),
  subscriberUploadsPerDay: envLimit("SUBSCRIBER_UPLOADS_PER_DAY", 40, 10_000),
  /** Free reels a day across all accounts on one network (signed-out previews and free accounts together). */
  freeReelsPerNetwork: envLimit("FREE_REELS_PER_NETWORK", 30, 100_000),
  /** Queued free uploads a day across all accounts on one network. */
  freeQueuedPerNetwork: envLimit("FREE_QUEUED_PER_NETWORK", 30, 100_000),
  /** Uploads a day during the free trial. */
  trialUploadsPerDay: envLimit("TRIAL_UPLOADS_PER_DAY", 8, 1000),
  anonymousRetentionDays: 7,
  /** Retries (re-plan or re-generate) one document may trigger per 24 hours. */
  retriesPerDocumentPerDay: envLimit("RETRIES_PER_DOCUMENT_PER_DAY", 10, 1000),
  /** A reel that has failed this many generation attempts is not re-queued by a retry. */
  maxReelAttempts: Math.max(1, envLimit("MAX_REEL_ATTEMPTS", 5, 20)),
};

// Reels are generated only once paid for (credits or the free drip); see src/lib/plans.ts.

export const ANON_COOKIE = "unspool_anon";
// Where to send someone after sign-in, kept for 15 minutes in case Supabase drops the ?next= on the way back.
export const NEXT_COOKIE = "unspool_next";
/** Which share link (slug) brought this browser here, for signup attribution. */
export const REF_COOKIE = "unspool_ref";

export function formatPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function siteUrl(fallbackOrigin?: string) {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (fallbackOrigin) return fallbackOrigin;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/**
 * siteUrl() on the host the site is served from. NEXT_PUBLIC_SITE_URL is the bare domain in production, and Vercel
 * answers https://unspool.cc with a 308 to https://www.unspool.cc before the app sees the request. A browser follows
 * that, but a link that is POSTed to (mail apps' one-click unsubscribe, RFC 8058) must not redirect. Previews and local
 * runs keep their own host.
 */
export function canonicalSiteUrl(fallbackOrigin?: string) {
  return siteUrl(fallbackOrigin).replace(/^https?:\/\/unspool\.cc(?=$|[/:?#])/i, "https://www.unspool.cc");
}

/**
 * A same-origin path to redirect to after sign-in, or `fallback`. Resolves the value the way a browser
 * would, so "/\t/evil.com", "/\\evil.com" and similar tricks that normalise to "//evil.com" are refused.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/")) return fallback;
  const base = "https://same-origin.invalid";
  try {
    const url = new URL(next, base);
    const path = `${url.pathname}${url.search}${url.hash}`;
    if (url.origin !== base || path.startsWith("//") || path.startsWith("/\\")) return fallback;
    return path;
  } catch {
    return fallback;
  }
}

export function extensionOf(fileName: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(fileName);
  return m ? m[1].toLowerCase() : "";
}

export function isAccepted(fileName: string): fileName is string {
  return (ACCEPTED_EXTENSIONS as readonly string[]).includes(extensionOf(fileName));
}

export const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
