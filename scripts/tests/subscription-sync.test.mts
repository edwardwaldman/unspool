// Mirroring Stripe subscriptions onto accounts (lib/stripe.ts syncSubscription) and taking access back on a refund or
// chargeback (revokePayment): the profile follows Stripe's state, a late event for an old subscription never downgrades
// the newer one, a mid-week upgrade gets only the pro-rata share of the bigger allowance, and a disputed subscription
// payment ends the subscription at once. Stripe is the in-memory fake.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { src, stripeState, supabase, uuid } from "./helpers/app.mts";

const { syncSubscription, revokePayment } = await import(src("lib/stripe.ts"));
const { PLANS } = await import(src("lib/plans.ts"));

type Sub = Parameters<typeof syncSubscription>[0];
type Charge = Parameters<typeof revokePayment>[0];
const sec = (ms: number) => Math.floor(ms / 1000);
const DAY = 864e5;
let user: string;
let start: number;
let end: number;
const sub = (id: string, tier: "plus" | "pro" | "ultra", status = "active", changes: Record<string, unknown> = {}) =>
  ({ id, object: "subscription", status, customer: "cus_1", metadata: { user_id: user, tier }, trial_start: null, trial_end: null, cancel_at_period_end: false, cancel_at: null, items: { data: [{ id: "si_1", price: { id: `price_${tier}`, unit_amount: PLANS[tier].priceCents, metadata: { tier }, lookup_key: `unspool_${tier}_${PLANS[tier].priceCents}_week`, recurring: { interval: "week", interval_count: 1 } }, current_period_start: sec(start), current_period_end: sec(end) }] }, ...changes }) as unknown as Sub;
const profile = () => supabase.rows("profiles")[0];

beforeEach(() => {
  supabase.reset();
  stripeState.reset();
  user = uuid();
  // The current week is half over.
  start = Date.now() - 3.5 * DAY;
  end = start + 7 * DAY;
  supabase.insert("profiles", { id: user, email: "student@example.test", plan: "free", tier: "free", stripe_customer_id: "cus_1", stripe_subscription_id: null, subscription_status: null, current_period_start: null, billing_interval: null, allowance_override: null, allowance_period: null });
});

describe("syncSubscription", () => {
  test("an active subscription makes the account that tier for Stripe's period", async () => {
    await syncSubscription(sub("sub_1", "pro"));
    const p = profile();
    assert.deepEqual([p.plan, p.tier, p.subscription_status, p.stripe_subscription_id, p.billing_interval], ["sub", "pro", "active", "sub_1", "week"]);
    assert.equal(p.current_period_start, new Date(sec(start) * 1000).toISOString());
    assert.equal(p.current_period_end, new Date(sec(end) * 1000).toISOString());
  });
  test("a failed renewal (past_due) or a cancellation makes it free", async () => {
    await syncSubscription(sub("sub_1", "ultra"));
    await syncSubscription(sub("sub_1", "ultra", "past_due"));
    assert.deepEqual([profile().plan, profile().tier], ["free", "free"]);
    await syncSubscription(sub("sub_1", "ultra", "active"));
    await syncSubscription(sub("sub_1", "ultra", "canceled"));
    assert.deepEqual([profile().plan, profile().tier, profile().subscription_status], ["free", "free", "canceled"]);
  });
  test("a late event for an old, ended subscription doesn't downgrade the newer one", async () => {
    await syncSubscription(sub("sub_new", "pro"));
    await syncSubscription(sub("sub_old", "plus", "canceled"));
    assert.deepEqual([profile().plan, profile().tier, profile().stripe_subscription_id], ["sub", "pro", "sub_new"]);
  });
  test("a mid-week upgrade gets the old allowance plus the pro-rata share of the new one", async () => {
    await syncSubscription(sub("sub_1", "plus"));
    assert.equal(profile().allowance_override, null);
    await syncSubscription(sub("sub_1", "ultra"));
    const left = (sec(end) * 1000 - Date.now()) / ((sec(end) - sec(start)) * 1000);
    const want = Math.round(PLANS.plus.credits + (PLANS.ultra.credits - PLANS.plus.credits) * left);
    assert.ok(Math.abs(Number(profile().allowance_override) - want) <= 1, `${profile().allowance_override} ≈ ${want}`);
    assert.ok(Number(profile().allowance_override) < PLANS.ultra.credits, "not the whole Ultra week");
    assert.equal(profile().allowance_period, profile().current_period_start);
    // A new week: the plan's own allowance again.
    start = end;
    end = start + 7 * DAY;
    await syncSubscription(sub("sub_1", "ultra"));
    assert.equal(profile().allowance_override, null);
  });
});

describe("a disputed or refunded subscription payment", () => {
  test("ends the subscription at once and the account goes free", async () => {
    const active = sub("sub_1", "pro") as unknown as Record<string, unknown>;
    stripeState.subs.set("sub_1", active);
    await syncSubscription(active as unknown as Sub);
    stripeState.invoices.set("in_1", { id: "in_1", parent: { subscription_details: { subscription: "sub_1" } } });
    await revokePayment({ id: "ch_1", amount: 599, amount_refunded: 0, payment_intent: "pi_sub", invoice: "in_1", customer: "cus_1" } as unknown as Charge, "dispute");
    assert.ok(stripeState.calls.includes("subscriptions.cancel"));
    assert.equal(stripeState.subs.get("sub_1")?.status, "canceled");
    assert.deepEqual([profile().plan, profile().tier], ["free", "free"]);
  });
  test("an already-cancelled subscription isn't cancelled again", async () => {
    stripeState.subs.set("sub_1", sub("sub_1", "pro", "canceled") as unknown as Record<string, unknown>);
    supabase.rows("profiles")[0].stripe_subscription_id = "sub_1";
    await revokePayment({ id: "ch_1", amount: 599, amount_refunded: 599, payment_intent: "pi_sub", customer: "cus_1" } as unknown as Charge, "refund");
    assert.ok(!stripeState.calls.includes("subscriptions.cancel"));
  });
});
