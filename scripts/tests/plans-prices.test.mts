// Plans and prices (lib/plans.ts, lib/experiments-shared.ts) and how a tier becomes a Stripe price (lib/stripe.ts
// priceIdFor, tierForPrice, subscriptionProfile). Stripe is the in-memory fake: nothing is created or charged.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { src, stripeState } from "./helpers/app.mts";

const plans = await import(src("lib/plans.ts"));
const { plusWeekCents, PLUS_TEST_CENTS } = await import(src("lib/experiments-shared.ts"));
const stripe = await import(src("lib/stripe.ts"));
const { PLANS, TRIAL, TOPUP_PACKS } = plans;

describe("the price table", () => {
  test("weekly prices, credits and page limits per tier", () => {
    const table = Object.fromEntries(plans.TIERS.map((t: keyof typeof PLANS) => [t, [PLANS[t].priceCents, PLANS[t].yearlyCents, PLANS[t].credits, PLANS[t].maxPages]]));
    assert.deepEqual(table, {
      free: [0, 0, 0, 20],
      plus: [399, 15999, 40, 60],
      pro: [599, 24999, 125, 150],
      ultra: [2999, 149999, 1200, 1200],
    });
    assert.equal(plans.BILLING_INTERVAL, "week");
    assert.equal(plans.CURRENCY, "usd");
  });
  test("only free has the watermark; Pro and Ultra are priority with longer reels", () => {
    assert.deepEqual(plans.TIERS.filter((t: keyof typeof PLANS) => PLANS[t].watermark), ["free"]);
    assert.deepEqual(plans.TIERS.filter((t: keyof typeof PLANS) => PLANS[t].priority && PLANS[t].longReels), ["pro", "ultra"]);
  });
  test("the trial: 1 day with Ultra's features, then Plus, capped at 30 reels and 150 pages", () => {
    assert.deepEqual({ ...TRIAL }, { tier: "plus", features: "ultra", days: 1, maxReels: 30, maxPages: 150 });
    assert.match(plans.TRIAL_PAGES_MESSAGE, /150 pages/);
  });
  test("the free drip: reel 1 up front, then one every 5 minutes, 3 a day", () => {
    assert.equal(plans.FREE_FIRST_REELS, 1);
    assert.equal(plans.FREE_REEL_INTERVAL_MIN, 5);
    assert.equal(plans.FREE_REELS_PER_DAY, 3);
  });
  test("the Black Friday deal is switched off", () => {
    assert.equal(plans.dealActive(Date.parse("2026-11-28T12:00:00Z")), false);
    assert.equal(plans.dealActive(), false);
  });
});

describe("priceFor and the price_week test", () => {
  test("weekly is the plan's price unless the A/B arm sets one; yearly never changes", () => {
    assert.equal(plans.priceFor("plus", "week"), 399);
    assert.equal(plans.priceFor("plus", "week", 599), 599);
    assert.equal(plans.priceFor("plus", "year", 599), 15999);
    assert.equal(plans.priceFor("ultra", "year"), 149999);
  });
  test("Plus is $5.99 in the test arm and $3.99 otherwise", () => {
    assert.equal(PLUS_TEST_CENTS, 599);
    assert.equal(plusWeekCents("test"), 599);
    assert.equal(plusWeekCents("control"), 399);
    assert.equal(plusWeekCents(null), 399);
    assert.equal(plusWeekCents(undefined), 399);
  });
  test("yearly savings and the monthly estimate", () => {
    assert.equal(plans.yearlySavingsPct("plus"), 23); // 15999 vs 52 x 399
    assert.equal(plans.yearlySavingsPct("plus", 599), 49);
    assert.equal(plans.yearlySavingsPct("free"), 0);
    assert.equal(plans.approxMonthly(399), "≈ $17/month");
    assert.equal(plans.formatCents(399), "$3.99");
    assert.equal(plans.formatCents(149999), "$1499.99");
  });
});

describe("top-ups and the first-payment bonus", () => {
  test("packs get cheaper per credit as they grow; unknown ids get the smallest", () => {
    assert.deepEqual(TOPUP_PACKS.map((p: { id: string; credits: number; priceCents: number }) => [p.id, p.credits, p.priceCents]), [["s", 20, 249], ["m", 60, 649], ["l", 150, 1399], ["xl", 400, 2999]]);
    const savings = TOPUP_PACKS.map(plans.topupSavingsPct);
    assert.deepEqual(savings, [0, 13, 25, 40]);
    assert.equal(plans.topupPack("xl").credits, 400);
    assert.equal(plans.topupPack("free-credits"), plans.TOPUP);
    assert.equal(plans.topupPack(undefined), plans.TOPUP);
  });
  test("the bonus is at least $50 of pay-as-you-go credits", () => {
    assert.equal(plans.FIRST_PAYMENT_BONUS.credits, 402);
    assert.ok((plans.FIRST_PAYMENT_BONUS.credits * plans.TOPUP.priceCents) / plans.TOPUP.credits >= 5000);
  });
});

describe("tier helpers", () => {
  test("isTier, isBilling and nextTier", () => {
    assert.ok(plans.isTier("pro") && !plans.isTier("enterprise") && !plans.isTier(undefined));
    assert.ok(plans.isBilling("year") && !plans.isBilling("month"));
    assert.deepEqual(plans.TIERS.map(plans.nextTier), ["plus", "pro", "ultra", null]);
  });
  test("words read per tier: at least 40k, never over 120k", () => {
    assert.deepEqual(plans.TIERS.map(plans.maxWordsFor), [40_000, 40_000, 60_000, 120_000]);
  });
  test("a bad price override in the environment falls back to the built-in price", async () => {
    const saved = process.env.PRICE_PLUS_CENTS;
    for (const bad of ["abc", "0", "-5", ""]) {
      process.env.PRICE_PLUS_CENTS = bad;
      const fresh = await import(`${src("lib/plans.ts")}?env=${encodeURIComponent(bad || "empty")}`);
      assert.equal(fresh.PLANS.plus.priceCents, 399, `PRICE_PLUS_CENTS=${JSON.stringify(bad)}`);
    }
    process.env.PRICE_PLUS_CENTS = "449";
    assert.equal((await import(`${src("lib/plans.ts")}?env=449`)).PLANS.plus.priceCents, 449);
    if (saved === undefined) delete process.env.PRICE_PLUS_CENTS;
    else process.env.PRICE_PLUS_CENTS = saved;
  });
});

type Price = Parameters<typeof stripe.tierForPrice>[0];
const price = (p: Record<string, unknown>) => ({ id: "price_x", unit_amount: 0, lookup_key: null, metadata: {}, recurring: { interval: "week" }, ...p }) as unknown as Price;

describe("tierForPrice", () => {
  test("metadata, then the lookup key, then the amount on the current interval", () => {
    assert.equal(stripe.tierForPrice(price({ metadata: { tier: "ultra" }, unit_amount: 399 })), "ultra");
    assert.equal(stripe.tierForPrice(price({ lookup_key: "unspool_pro_599_week" })), "pro");
    assert.equal(stripe.tierForPrice(price({ unit_amount: 2999 })), "ultra");
    assert.equal(stripe.tierForPrice(price({ unit_amount: 24999, recurring: { interval: "year" } })), "pro");
  });
  test("the $5.99 Plus test price is Plus, not Pro (its metadata and lookup key say so)", () => {
    assert.equal(stripe.tierForPrice(price({ unit_amount: 599, lookup_key: "unspool_plus_599_week", metadata: { tier: "plus", experiment: "price_week" } })), "plus");
  });
  test("unknown and legacy prices are Plus", () => {
    assert.equal(stripe.tierForPrice(null), "plus");
    assert.equal(stripe.tierForPrice(price({ unit_amount: 799, recurring: { interval: "month" } })), "plus");
    assert.equal(stripe.tierForPrice(price({ metadata: { tier: "free" }, unit_amount: 12345 })), "plus");
  });
  test("a price pinned by STRIPE_PRICE_<TIER> is that tier", () => {
    process.env.STRIPE_PRICE_PRO_YEARLY = "price_pinned_pro_year";
    try {
      assert.equal(stripe.tierForPrice(price({ id: "price_pinned_pro_year", unit_amount: 1 })), "pro");
    } finally {
      delete process.env.STRIPE_PRICE_PRO_YEARLY;
    }
  });
});

type Sub = Parameters<typeof stripe.subscriptionProfile>[0];
const sub = (status: string, p: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  ({ id: "sub_1", status, trial_start: null, items: { data: [{ price: price(p), current_period_start: 1_797_000_000, current_period_end: 1_797_604_800 }] }, ...extra }) as unknown as Sub;

describe("subscriptionProfile", () => {
  test("active and trialing are premium at the price's tier", () => {
    for (const status of ["active", "trialing"]) {
      const { active, update } = stripe.subscriptionProfile(sub(status, { metadata: { tier: "pro" } }));
      assert.equal(active, true);
      assert.equal(update.plan, "sub");
      assert.equal(update.tier, "pro");
    }
  });
  test("past_due, unpaid, canceled and incomplete are free (no paid features while a card fails)", () => {
    for (const status of ["past_due", "unpaid", "canceled", "incomplete", "incomplete_expired", "paused"]) {
      const { active, update } = stripe.subscriptionProfile(sub(status, { metadata: { tier: "ultra" } }));
      assert.equal(active, false, status);
      assert.equal(update.plan, "free", status);
      assert.equal(update.tier, "free", status);
      assert.equal(update.subscription_status, status);
    }
  });
  test("the period comes from the subscription items; yearly prices mark the account yearly; a trial marks it used", () => {
    const { update } = stripe.subscriptionProfile(sub("trialing", { recurring: { interval: "year" }, unit_amount: 15999 }, { trial_start: 1_797_000_000 }));
    assert.equal(update.current_period_start, new Date(1_797_000_000_000).toISOString());
    assert.equal(update.current_period_end, new Date(1_797_604_800_000).toISOString());
    assert.equal(update.billing_interval, "year");
    assert.equal(update.trial_used, true);
    assert.equal(stripe.subscriptionProfile(sub("active")).update.trial_used, undefined, "an ordinary subscription doesn't touch trial_used");
  });
});

describe("priceIdFor (Stripe prices by lookup key)", () => {
  beforeEach(() => stripeState.reset());

  test("creates the weekly price once, with the tax code, then finds it by lookup key", async () => {
    const id = await stripe.priceIdFor("plus", "week");
    assert.equal(stripeState.created.prices.length, 1);
    const p = stripeState.created.prices[0];
    assert.equal(p.unit_amount, 399);
    assert.equal(p.lookup_key, "unspool_plus_399_week");
    assert.equal(p.recurring?.interval, "week");
    assert.equal(p.metadata.tier, "plus");
    assert.equal(stripeState.products.get(p.product)?.tax_code, stripe.TAX_CODE);
    assert.equal(stripe.TAX_CODE, "txcd_10103000");
    assert.equal(await stripe.priceIdFor("plus", "week"), id);
    assert.equal(stripeState.created.prices.length, 1, "no second price");
  });
  test("the A/B price is its own lookup key on the same product, marked as the experiment", async () => {
    const base = await stripe.priceIdFor("plus", "week");
    const test599 = await stripe.priceIdFor("plus", "week", 599);
    assert.notEqual(test599, base);
    const [b, t] = [stripeState.prices.find((p) => p.id === base)!, stripeState.prices.find((p) => p.id === test599)!];
    assert.equal(t.unit_amount, 599);
    assert.equal(t.lookup_key, "unspool_plus_599_week");
    assert.equal(t.product, b.product);
    assert.equal(t.metadata.experiment, "price_week");
    assert.equal(stripe.tierForPrice(t as unknown as Price), "plus");
  });
  test("yearly prices recur yearly at the yearly amount", async () => {
    const id = await stripe.priceIdFor("ultra", "year");
    const p = stripeState.prices.find((x) => x.id === id)!;
    assert.deepEqual([p.unit_amount, p.recurring?.interval, p.lookup_key], [149999, "year", "unspool_ultra_149999_year"]);
  });
  test("STRIPE_PRICE_<TIER> is used as is (its product gets the tax code), but never for an A/B amount", async () => {
    stripeState.prices.push({ id: "price_fixed_plus", unit_amount: 399, currency: "usd", lookup_key: null, recurring: { interval: "week", interval_count: 1 }, product: "prod_fixed", active: true, metadata: {} });
    stripeState.products.set("prod_fixed", { id: "prod_fixed", tax_code: null });
    process.env.STRIPE_PRICE_PLUS = "price_fixed_plus";
    try {
      assert.equal(await stripe.priceIdFor("plus", "week"), "price_fixed_plus");
      assert.equal(stripeState.products.get("prod_fixed")?.tax_code, stripe.TAX_CODE, "the fixed price's product got the tax code");
      const variant = await stripe.priceIdFor("plus", "week", 599);
      assert.notEqual(variant, "price_fixed_plus");
      assert.equal(stripeState.prices.find((p) => p.id === variant)?.product, "prod_fixed", "on the fixed price's product");
    } finally {
      delete process.env.STRIPE_PRICE_PLUS;
    }
  });
});
