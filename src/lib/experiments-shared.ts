import { PLANS } from "./plans";

// The A/B tests, safe for the browser too (no secrets, no server calls). The server (lib/experiments.ts) decides who
// gets which variant; anything about money (the price at checkout) is only ever read from there.
//
// Traffic is small (about 20 paywall visitors and 1-3 trials a day), so: at most 3 tests at once, each on its own
// step, every one split 50/50 between "control" (the site as it was) and "test".

export const EXPERIMENT_KEYS = ["price_week", "card_note", "paywall_once"] as const;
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
};

/** Everyone outside a test (or before it starts) sees the site as it was. */
export const CONTROL: Assignments = { price_week: "control", card_note: "control", paywall_once: "control" };

/** Plus's weekly price (cents) for a price_week variant. Yearly Plus and the other tiers never change. */
export const PLUS_TEST_CENTS = 599;
export const plusWeekCents = (v: Variant | null | undefined) => (v === "test" ? PLUS_TEST_CENTS : PLANS.plus.priceCents);

/** card_note's line under "Unlock My A+ Free". True with TRIAL (card required, 1 day, $0 today, cancel in Plan & billing). */
export const CARD_NOTE = "Card needed · $0 today, cancel anytime";

/** paywall_once: one paywall reason shows at most once in this long. */
export const PAYWALL_ONCE_MS = 60_000;
