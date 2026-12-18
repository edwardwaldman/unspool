import { PLANS } from "./plans";

// The A/B tests, safe for the browser too (no secrets, no server calls). The server (lib/experiments.ts) decides who
// gets which variant; anything about money (the price at checkout) is only ever read from there.
//
// Traffic is small (about 20 paywall visitors and 1-3 trials a day), so: at most 3 tests at once, each on its own
// step, every one split 50/50 between "control" (the site as it was) and "test".

export const EXPERIMENT_KEYS = ["price_week", "card_note", "paywall_once", "loading_5s", "paywall_headline", "referrals", "paywall_terms"] as const;
export type ExperimentKey = (typeof EXPERIMENT_KEYS)[number];
export type Variant = "control" | "test";
export type Assignments = Record<ExperimentKey, Variant>;

export const isExperimentKey = (v: unknown): v is ExperimentKey => typeof v === "string" && (EXPERIMENT_KEYS as readonly string[]).includes(v);
export const isVariant = (v: unknown): v is Variant => v === "control" || v === "test";

/** What each arm is, in the owner's words (the owner panel shows these). */
export const EXPERIMENT_INFO: Record<ExperimentKey, { name: string; control: string; test: string; decides: string }> = {
  price_week: { name: "Plus price after the trial", control: "$3.99/week", test: "$5.99/week", decides: "revenue per exposed visitor" },
  card_note: { name: "Card line under the trial button", control: "no card line", test: "“Card needed · $0 today, cancel anytime”", decides: "trials started per paywall visitor" },
  paywall_once: { name: "Wait paywall frequency", control: "reopens on every locked reel", test: "each reason at most once a minute", decides: "trials started per exposed visitor" },
  loading_5s: { name: "Loading card at 5 seconds", control: "steps tick for 8 s, as before", test: "at 5 s: reel 1's real title and hook, else “almost there”", decides: "loading screens that turn into a watched reel" },
  paywall_headline: { name: "Paywall headline", control: "“N reels locked in this document”", test: "“Don't stop now: N more reels in this document”", decides: "trials started per paywall visitor" },
  referrals: { name: "Invite a friend", control: "no invite card", test: "Studio invite card: “you both get N free reels”", decides: "accounts that brought a friend who signed up, per exposed account" },
  paywall_terms: { name: "Dated trial terms on the paywall", control: "the paywall as it is", test: "“$0 today. Cancel by [date, time]. First charge $X a week on [date]…”, a bigger Wait link, no 1.1 s loader", decides: "trials started per paywall visitor" },
};

/**
 * Which funnel decides a test: the paywall one (trials, revenue), the loading one (watched reel after loading) or the
 * referral one (a friend who made an account through the person's invite link, with trials and payments as guardrails).
 */
export type ExperimentKind = "paywall" | "loading" | "referral";
export const EXPERIMENT_KIND: Record<ExperimentKey, ExperimentKind> = { price_week: "paywall", card_note: "paywall", paywall_once: "paywall", loading_5s: "loading", paywall_headline: "paywall", referrals: "referral", paywall_terms: "paywall" };

/**
 * People per arm before a test can be called. The owner's rule for the A/B tests from his design PDF (card 14, invite a
 * friend; card 16, dated trial terms): decide after 50 visitors per arm. The older paywall and loading tests keep 100 people (and 10 trials).
 */
export const MIN_EXPOSED_FOR: Record<ExperimentKey, number> = { price_week: 100, card_note: 100, paywall_once: 100, loading_5s: 100, paywall_headline: 100, referrals: 50, paywall_terms: 50 };

/** loading_5s: when the card changes. */
export const LOADING_SWITCH_MS = 5000;

/** paywall_headline's test wording. Only counts of the visitor's own locked reels: nothing claimed that isn't true. */
export const headlineTest = (n: number) => (n > 0 ? `Don't stop now: ${n} more ${n === 1 ? "reel" : "reels"} in this document` : "Don't stop now: keep watching");

/** The experiments still to try (owner's queue, shown on /owner/experiments). At most 3 run at once, on separate steps. */
export const NEXT_EXPERIMENTS = [
  { key: "trial_no_card", what: "A free trial with no card (a capped sample) vs the card trial", step: "paywall" },
  { key: "trial_length", what: "Trial length: 1 day vs 3 days", step: "paywall" },
  { key: "paywall_timing", what: "Paywall after reel 1 vs after the first free-reel wait", step: "paywall" },
] as const;

/** Everyone outside a test (or before it starts) sees the site as it was. */
export const CONTROL: Assignments = { price_week: "control", card_note: "control", paywall_once: "control", loading_5s: "control", paywall_headline: "control", referrals: "control", paywall_terms: "control" };

/** Plus's weekly price (cents) for a price_week variant. Yearly Plus and the other tiers never change. */
export const PLUS_TEST_CENTS = 599;
export const plusWeekCents = (v: Variant | null | undefined) => (v === "test" ? PLUS_TEST_CENTS : PLANS.plus.priceCents);

/** card_note's line under "Unlock My A+ Free". True with TRIAL (card required, 1 day, $0 today, cancel in Plan & billing). */
export const CARD_NOTE = "Card needed · $0 today, cancel anytime";

/** paywall_once: one paywall reason shows at most once in this long. */
export const PAYWALL_ONCE_MS = 60_000;

/**
 * paywall_terms' test line (card 16 of the owner's design PDF): the trial's real terms, dated, at this visitor's price.
 * `cents`: the weekly Plus price this visitor is charged after the trial (the server's plusWeekCents(price_week), the
 * same number the checkout charges); unknown (null, 0, not a number) gives null, so nothing shows rather than a wrong
 * price. Cancel-by and the first charge are now + the trial length (TRIAL.days): Stripe's trial starts when the
 * checkout completes, a little after this moment, so the real deadline is never earlier than the one shown.
 * Cancelling is true in both places: Profile > Manage subscription (Stripe's portal, cancel at the end of the trial: no
 * charge), and link.com (Stripe Managed Payments customers manage their subscriptions in Link).
 * `timeZone`: for tests; the browser leaves it out and gets the visitor's own zone.
 */
export function trialTermsLine({ now, trialDays, cents, timeZone }: { now: number; trialDays: number; cents: number | null | undefined; timeZone?: string }): string | null {
  if (typeof cents !== "number" || !Number.isFinite(cents) || cents <= 0 || !Number.isFinite(now) || !(trialDays > 0)) return null;
  const at = new Date(now + trialDays * 864e5);
  const part = (opts: Intl.DateTimeFormatOptions, locale = "en-GB") => {
    const f = new Intl.DateTimeFormat(locale, { ...opts, timeZone });
    return Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value])) as Record<string, string>;
  };
  const d = part({ weekday: "short", day: "numeric", month: "short" });
  const t = part({ hour: "numeric", minute: "2-digit", hour12: true }, "en-US");
  const date = `${d.weekday} ${d.day} ${d.month}`;
  const price = `$${(cents / 100).toFixed(2)}`;
  return `$0 today. Cancel by ${date}, ${t.hour}:${t.minute} ${(t.dayPeriod ?? "").toUpperCase()}. First charge ${price} a week (plus tax where it applies) on ${date}. Cancel online in Profile or at link.com.`;
}
