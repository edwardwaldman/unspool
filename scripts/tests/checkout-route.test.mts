// The checkout route (app/api/checkout/route.ts) against the fake Stripe: one trial per account, the price and pack
// always chosen on the server (never from the request), return links that only ever point back at this site, the
// rate limit and the wrong-account guard refusing before any session is made, and subscribers sent to their profile
// instead of a second subscription.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, body, profileRow, request, signedIn, src, stripeState, supabase, uuid } from "./helpers/app.mts";

const { POST } = await import(src("app/api/checkout/route.ts"));
const { clearExperimentCache } = await import(src("lib/experiments.ts"));

type Session = { mode: string; customer: string; client_reference_id: string; metadata: Record<string, string>; line_items: { price?: string; price_data?: { unit_amount: number; product_data: { tax_code?: string } } }[]; subscription_data?: { trial_period_days?: number; metadata: Record<string, string> }; payment_method_collection?: string; allow_promotion_codes?: boolean; success_url: string; cancel_url: string };
const sessions = () => stripeState.created.sessions as unknown as Session[];
const priceOf = (s: Session) => stripeState.prices.find((p) => p.id === s.line_items[0].price);
const ORIGIN = "https://www.unspool.test";

let student: ReturnType<typeof profileRow>;
const checkout = (json: Record<string, unknown>) => POST(request("/api/checkout", { method: "POST", json }));

beforeEach(() => {
  supabase.reset();
  supabase.rpcs.set("claim_rate", () => true);
  stripeState.reset();
  clearExperimentCache();
  student = profileRow({ id: uuid() });
  supabase.insert("profiles", { ...student });
  actAs(signedIn(student));
});

describe("the free trial", () => {
  test("an eligible account gets one Stripe checkout: 1 day, card collected, then weekly Plus at $3.99", async () => {
    const res = await checkout({ kind: "trial", price: 1, cents: 1, tier: "ultra", user_id: "someone-else" });
    assert.equal(res.status, 200);
    assert.equal((await body(res)).url, "https://checkout.stripe.test/1");
    assert.equal(sessions().length, 1);
    const s = sessions()[0];
    assert.equal(s.mode, "subscription");
    assert.equal(s.subscription_data?.trial_period_days, 1);
    assert.equal(s.payment_method_collection, "always");
    assert.equal(s.allow_promotion_codes, false, "no promotion codes on the trial");
    assert.equal(s.client_reference_id, student.id);
    assert.equal(s.metadata.user_id, student.id, "the account comes from the session, not the body");
    assert.equal(s.metadata.tier, "plus");
    const p = priceOf(s)!;
    assert.deepEqual([p.unit_amount, p.recurring?.interval, p.metadata.tier], [399, "week", "plus"]);
    assert.equal(supabase.rows("billing_events").filter((e) => e.event === "checkout_started").length, 1);
  });
  test("while the $5.99 price test is forced on, the trial turns into Plus at $5.99", async () => {
    supabase.insert("experiments", { key: "price_week", name: "price_week", variants: ["control", "test"], enabled: true, forced_variant: "test", forced_until: new Date(Date.now() + 864e5).toISOString(), started_at: null, note: null, updated_at: new Date().toISOString() });
    await checkout({ kind: "trial" });
    const s = sessions()[0];
    assert.equal(priceOf(s)?.unit_amount, 599);
    assert.equal(s.subscription_data?.metadata.price_week, "test");
  });
  test("one trial per account: a used trial, or an earlier subscription on the customer, is 409", async () => {
    supabase.rows("profiles")[0].trial_used = true;
    actAs(signedIn({ ...student, trial_used: true }));
    const used = await checkout({ kind: "trial" });
    assert.equal(used.status, 409);
    assert.equal((await body(used)).code, "trial_used");

    actAs(signedIn({ ...student, stripe_customer_id: "cus_old" }));
    stripeState.subscriptions.push({ id: "sub_old", customer: "cus_old", status: "canceled" });
    const earlier = await checkout({ kind: "trial" });
    assert.equal(earlier.status, 409);
    assert.equal(sessions().length, 0, "no checkout was opened");
  });
  test("older open trial checkouts are closed before a new one opens", async () => {
    actAs(signedIn({ ...student, stripe_customer_id: "cus_1" }));
    stripeState.sessions.push({ id: "cs_old", customer: "cus_1", mode: "subscription", status: "open" });
    await checkout({ kind: "trial" });
    assert.ok(stripeState.calls.includes("checkout.sessions.expire"));
    assert.equal(sessions().length, 1);
  });
  test("someone already on a plan is sent to their profile, not into a second subscription", async () => {
    const paid = profileRow({ id: student.id, plan: "sub", tier: "plus", subscription_status: "active", stripe_customer_id: "cus_1", stripe_subscription_id: "sub_1", current_period_start: new Date().toISOString(), current_period_end: new Date(Date.now() + 6 * 864e5).toISOString() });
    actAs(signedIn(paid));
    const res = await checkout({ kind: "trial" });
    assert.equal(res.status, 200);
    assert.equal((await body(res)).url, `${ORIGIN}/profile`);
    assert.equal(sessions().length, 0);
  });
});

describe("return links", () => {
  test("only this site's pages, whatever the request asks for", async () => {
    for (const returnTo of ["https://evil.example/", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/profile?x=1"]) {
      stripeState.reset();
      await checkout({ kind: "subscription", tier: "pro", returnTo });
      const s = sessions()[0];
      for (const url of [s.success_url, s.cancel_url]) assert.ok(url.startsWith(`${ORIGIN}/studio?`), `${returnTo} -> ${url}`);
    }
  });
  test("a document return link is checked: someone else's document is 404", async () => {
    const mine = uuid(), theirs = uuid();
    supabase.insert("documents", { id: mine, user_id: student.id, anon_token: null }, { id: theirs, user_id: uuid(), anon_token: null });
    await checkout({ kind: "subscription", tier: "plus", documentId: mine, reel: 3 });
    assert.ok(sessions()[0].success_url.startsWith(`${ORIGIN}/s/${mine}?reel=3&checkout_session=`));
    const res = await checkout({ kind: "subscription", tier: "plus", documentId: theirs });
    assert.equal(res.status, 404);
    assert.equal(sessions().length, 1);
  });
});

describe("top-ups", () => {
  test("the pack, price and credits come from the server's list", async () => {
    await checkout({ kind: "topup", pack: "xl", credits: 100000, priceCents: 1 });
    const s = sessions()[0];
    assert.equal(s.mode, "payment");
    assert.equal(s.line_items[0].price_data?.unit_amount, 2999);
    assert.equal(s.metadata.credits, "400");
    assert.equal(s.line_items[0].price_data?.product_data.tax_code, "txcd_10103000");
    stripeState.reset();
    await checkout({ kind: "topup", pack: "huge" });
    assert.deepEqual([sessions()[0].line_items[0].price_data?.unit_amount, sessions()[0].metadata.credits], [249, "20"], "an unknown pack is the smallest one");
  });
});

describe("refusals before any Stripe session", () => {
  test("over the hourly limit: 429", async () => {
    supabase.rpcs.set("claim_rate", () => false);
    const res = await checkout({ kind: "trial" });
    assert.equal(res.status, 429);
    assert.deepEqual(stripeState.calls, []);
  });
  test("the rate limit can't be read: refused too (fails closed)", async () => {
    supabase.rpcs.set("claim_rate", () => "not a boolean");
    assert.equal((await checkout({ kind: "trial" })).status, 429);
    assert.equal(sessions().length, 0);
  });
  test("the wrong Stripe account: 503, and the account's details are not shown", async () => {
    const saved = process.env.STRIPE_ACCOUNT_ID;
    process.env.STRIPE_ACCOUNT_ID = "acct_someone_else";
    try {
      const res = await checkout({ kind: "trial" });
      assert.equal(res.status, 503);
      const b = await body(res);
      assert.equal(b.code, "payments_unavailable");
      assert.ok(!JSON.stringify(b).includes("acct_"), "no account id in the answer");
      assert.equal(sessions().length, 0);
    } finally {
      process.env.STRIPE_ACCOUNT_ID = saved;
    }
  });
});
