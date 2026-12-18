import { envLimit } from "./config";
// Every pricing tier in one place. Prices can be overridden with env vars (cents); Stripe price ids
// with STRIPE_PRICE_PLUS / STRIPE_PRICE_PRO / STRIPE_PRICE_ULTRA, and the yearly ones with
// STRIPE_PRICE_<TIER>_YEARLY / PRICE_<TIER>_YEARLY_CENTS (else prices are created on demand).
// Yearly plans are paid once a year but still get weekly credits, reset every 7 days from the start date.
//
// Paid tiers bill weekly and are measured in weekly reel credits (reset on the Stripe subscription period): 1 credit = 1 generated reel, and a document reserves
// as many credits as reels planned. Free accounts don't get credits: reel 1 of each document is free,
// then the next reel unlocks every FREE_REEL_INTERVAL_MIN minutes, up to FREE_REELS_PER_DAY a day.

export type Tier = "free" | "plus" | "pro" | "ultra";
export const TIERS: Tier[] = ["free", "plus", "pro", "ultra"];
export const PAID_TIERS: Exclude<Tier, "free">[] = ["plus", "pro", "ultra"];

const cents = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : fallback;
};

export type PlanDef = {
  tier: Tier;
  name: string;
  /** Price per billing period (BILLING_INTERVAL) in cents (0 for free). */
  priceCents: number;
  /** Reel credits per billing period (0 for free: free reels come from the drip instead). */
  credits: number;
  maxPages: number;
  watermark: boolean;
  priority: boolean;
  /** Longer reels (~45-90 s instead of ~30-60 s). */
  longReels: boolean;
  /** Early access to new features. */
  earlyAccess?: boolean;
  /** Env var holding a fixed Stripe price id for this tier, if any. */
  priceEnv?: string;
  /** Yearly price in cents (paid once a year; same weekly credits). */
  yearlyCents: number;
};

export const PLANS: Record<Tier, PlanDef> = {
  free: { tier: "free", name: "Free", priceCents: 0, yearlyCents: 0, credits: 0, maxPages: 20, watermark: true, priority: false, longReels: false },
  plus: {
    tier: "plus",
    name: "Plus",
    priceCents: cents("PRICE_PLUS_CENTS", 399),
    yearlyCents: cents("PRICE_PLUS_YEARLY_CENTS", 15999),
    credits: 40,
    maxPages: 60,
    watermark: false,
    priority: false,
    longReels: false,
    priceEnv: "STRIPE_PRICE_PLUS",
  },
  pro: {
    tier: "pro",
    name: "Pro",
    priceCents: cents("PRICE_PRO_CENTS", 599),
    yearlyCents: cents("PRICE_PRO_YEARLY_CENTS", 24999),
    credits: 125,
    maxPages: 150,
    watermark: false,
    priority: true,
    longReels: true,
    priceEnv: "STRIPE_PRICE_PRO",
  },
  ultra: {
    tier: "ultra",
    name: "Ultra",
    priceCents: cents("PRICE_ULTRA_CENTS", 2999),
    yearlyCents: cents("PRICE_ULTRA_YEARLY_CENTS", 149999),
    // Raised Dec 8 2026 (owner's call): the paywall says "1,000+" reels a week and pages.
    credits: 1200,
    maxPages: 1200,
    watermark: false,
    priority: true,
    longReels: true,
    earlyAccess: true,
    priceEnv: "STRIPE_PRICE_ULTRA",
  },
};

/** The free drip. */
export const FREE_FIRST_REELS = 1;
// 5 minutes (was 30): the early free users watched reel 1, hit a 30-minute wait and left. The daily cap below still
// limits how many free reels anyone gets, so this only lets people reach the cap (and the upgrade prompt) while they're still here.
export const FREE_REEL_INTERVAL_MIN = envLimit("FREE_REEL_INTERVAL_MIN", 5, 1440);
// 3 a day (was 5): engaged free users watched the whole day's free reels without ever seeing the trial offer; the
// cap is where the upgrade sheet appears, so a lower cap shows the free trial sooner. Env override still works.
export const FREE_REELS_PER_DAY = envLimit("FREE_REELS_PER_DAY", 3, 100);

/**
 * One-time top-up packs, any tier. Credits never expire. The smallest pack is the full rate; bigger packs
 * cost less per credit (the discount is computed against the smallest pack's per-credit price).
 */
export type TopupPack = { id: "s" | "m" | "l" | "xl"; credits: number; priceCents: number };
export const TOPUP_PACKS: TopupPack[] = [
  { id: "s", credits: 20, priceCents: cents("PRICE_TOPUP_CENTS", 249) },
  { id: "m", credits: 60, priceCents: cents("PRICE_TOPUP_M_CENTS", 649) },
  { id: "l", credits: 150, priceCents: cents("PRICE_TOPUP_L_CENTS", 1399) },
  { id: "xl", credits: 400, priceCents: cents("PRICE_TOPUP_XL_CENTS", 2999) },
];
/** The smallest pack (the one most pages quote). */
export const TOPUP = TOPUP_PACKS[0];
/**
 * The first-payment bonus (owner's call, Dec 8 2026), like a store's gift-card bonus: the first time an account pays
 * for a plan (a trial turning paid, or buying one), it gets $50 worth of top-up credits at the pay-as-you-go price
 * (TOPUP: $2.49 for 20), rounded up so it's at least $50. Once per account; top-up credits never expire.
 */
export const FIRST_PAYMENT_BONUS = { dollars: 50, credits: Math.ceil((50 * 100) / (TOPUP.priceCents / TOPUP.credits)) };
export const topupPack = (id: unknown) => TOPUP_PACKS.find((p) => p.id === id) ?? TOPUP;
/** Percent saved per credit vs the smallest pack. */
export function topupSavingsPct(pack: TopupPack) {
  const base = TOPUP.priceCents / TOPUP.credits;
  return Math.max(0, Math.round((1 - pack.priceCents / pack.credits / base) * 100));
}

/**
 * The free trial (owner's call, Dec 8 2026 evening): card needed, one day with Ultra's features (`features`), then it
 * becomes a paid weekly `tier` subscription unless cancelled: Plus at $3.99/week since Dec 9 2026 (owner's call; Pro at
 * $5.99 before that). Capped at `maxReels` so a day can't be farmed.
 * History: until Dec 7 a 1-day Plus card trial (30 reels); Dec 7-8 3 days; Dec 8 for a few hours a no-card 3-reel
 * sample (lib/sample-trial.ts, which still ends any such sample once used).
 */
export const TRIAL = { tier: "plus" as const, features: "ultra" as const, days: 1, maxReels: 30, maxPages: 150 };
/**
 * What a trial upload past TRIAL.maxPages is told (it's turned down, not cut short). It names Ultra, the only plan whose
 * page limit is above the trial's: Pro also stops at 150 pages, and longer files are cut to it. Shown on the failed
 * upload (loading card, Studio), not on the paywall.
 */
export const TRIAL_PAGES_MESSAGE = `Free trial mode doesn't support documents this long (over ${TRIAL.maxPages} pages). Upload a shorter part, or keep going with ${longDocumentPlan().name} to use longer documents.`;

/** The cheapest paid plan that takes documents longer than the trial does (Ultra today). */
export function longDocumentPlan(): PlanDef {
  return PAID_TIERS.map((t) => PLANS[t]).find((p) => p.maxPages > TRIAL.maxPages) ?? PLANS.ultra;
}

/**
 * Black Friday 2026: a real, time-boxed discount on new subscriptions (trial included: it applies once the trial ends).
 * Weekly plans: 50% off the first month. Yearly plans: 40% off the first year. Ends Monday Dec 1, 11:59 PM Pacific;
 * the Stripe coupons carry the same redeem_by, so Stripe itself refuses them afterwards. The countdown on the site
 * counts to this one fixed moment and never resets.
 */
export const DEAL = {
  name: "Black Friday",
  startsAt: "2026-11-26T00:00:00Z",
  endsAt: "2026-12-02T07:59:59Z",
  weekPct: 50,
  yearPct: 40,
  coupon: { week: "unspool_bf2026_week", year: "unspool_bf2026_year" } as const,
};
/** Switched off by the owner (Nov 30): no banner, no discount at checkout; Plus is its normal $3.99 a week. */
const DEAL_ON = false;
export const dealActive = (now = Date.now()) => DEAL_ON && now >= Date.parse(DEAL.startsAt) && now < Date.parse(DEAL.endsAt);
/** The deal in one line, for the billing interval being bought. */
export const dealLine = (billing: "week" | "year" = "week") => (billing === "year" ? `${DEAL.yearPct}% off your first year` : `${DEAL.weekPct}% off your first month`);

export const CURRENCY = "usd";

/** Every paid tier bills on this Stripe recurring interval; credits reset on the subscription period. */
export const BILLING_INTERVAL = "week" as const;

/** How a paid tier is billed: weekly, or once a year (cheaper; credits still reset weekly). */
export type Billing = "week" | "year";
export const isBilling = (v: unknown): v is Billing => v === "week" || v === "year";

/** `weekly`: this visitor's weekly price when an A/B test sets one (Plus, lib/experiments-shared.ts); else the plan's. */
export function priceFor(tier: Tier, billing: Billing, weekly?: number) {
  return billing === "year" ? PLANS[tier].yearlyCents : (weekly ?? PLANS[tier].priceCents);
}

/** How much a year costs on the yearly plan vs 52 weekly payments, in whole percent. */
export function yearlySavingsPct(tier: Tier, weeklyCents?: number) {
  const weekly = (weeklyCents ?? PLANS[tier].priceCents) * 52;
  return weekly ? Math.round((1 - PLANS[tier].yearlyCents / weekly) * 100) : 0;
}

/** "≈ $17/month" for a weekly price (52 weeks / 12 months). */
export function approxMonthly(c: number) {
  return `≈ $${Math.round((c * 52) / 12 / 100)}/month`;
}

export function isTier(v: unknown): v is Tier {
  return typeof v === "string" && (TIERS as string[]).includes(v);
}

/** The tier above this one, or null at the top. */
export function nextTier(tier: Tier): Exclude<Tier, "free"> | null {
  const i = TIERS.indexOf(tier);
  return i >= 0 && i < TIERS.length - 1 ? (TIERS[i + 1] as Exclude<Tier, "free">) : null;
}

/** Words the planner reads for a tier: the old 40k cap, more for bigger page limits. */
export function maxWordsFor(tier: Tier) {
  // Never more than 120k words (what 300 pages gave before Dec 8 2026): the planner reads the whole text in one call,
  // and a 1,000-page textbook (~400k words) would overflow it. Longer documents are cut there, and we say so.
  return Math.min(120_000, Math.max(40_000, PLANS[tier].maxPages * 400));
}

export function formatCents(c: number) {
  return `$${(c / 100).toFixed(2)}`;
}
