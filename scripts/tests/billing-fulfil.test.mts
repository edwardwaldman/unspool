// Money in and money back (lib/stripe.ts fulfillCheckout and revokePayment) for top-ups: a paid pack's credits land
// once however often Stripe retries the webhook, only for a completed and paid session, and a refund or chargeback
// takes them back (a partial refund its share, rounded up). The ledger and purchase tables are in-memory with the
// same unique keys as the database; Stripe and email are the mocks in helpers/app.mts.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mail, src, stripeState, supabase, uuid } from "./helpers/app.mts";

const { fulfillCheckout, revokePayment } = await import(src("lib/stripe.ts"));
const { TOPUP } = await import(src("lib/plans.ts"));

type Session = Parameters<typeof fulfillCheckout>[0];
type Charge = Parameters<typeof revokePayment>[0];
let user: string;
const topup = (changes: Record<string, unknown> = {}, metadata: Record<string, string> = {}) =>
  ({ id: "cs_topup_1", object: "checkout.session", mode: "payment", status: "complete", payment_status: "paid", amount_total: 2999, currency: "usd", client_reference_id: user, metadata: { kind: "topup", user_id: user, credits: "400", pack: "xl", document_id: "", ...metadata }, ...changes }) as unknown as Session;
const ledger = () => supabase.rows("credit_events");

beforeEach(() => {
  supabase.reset();
  stripeState.reset();
  mail.reset();
  supabase.unique.set("credit_events", ["stripe_session_id"]);
  supabase.unique.set("thank_you_emails", ["key"]);
  user = uuid();
  supabase.insert("profiles", { id: user, email: "student@example.test", plan: "free" });
  supabase.users.set(user, { id: user, email: "student@example.test" });
});

describe("a paid top-up", () => {
  test("adds the pack's credits to the account's ledger, records the purchase and thanks them", async () => {
    const r = await fulfillCheckout(topup());
    assert.equal(r.fulfilled, true);
    assert.deepEqual(ledger().map((e) => [e.subject, e.kind, e.topup_delta, e.stripe_session_id]), [[`u:${user}`, "topup", 400, "cs_topup_1"]]);
    assert.deepEqual(supabase.rows("purchases").map((p) => [p.user_id, p.kind, p.amount]), [[user, "topup", 2999]]);
    assert.equal(mail.sent.length, 1, "one thank-you");
  });
  test("a retried or duplicated webhook adds nothing more", async () => {
    await fulfillCheckout(topup());
    await fulfillCheckout(topup());
    await Promise.all([fulfillCheckout(topup()), fulfillCheckout(topup())]);
    assert.equal(ledger().length, 1);
    assert.equal(supabase.rows("purchases").length, 1);
    assert.equal(mail.sent.length, 1);
  });
  test("an unfinished or unpaid session grants nothing", async () => {
    for (const changes of [{ status: "open" }, { status: "expired" }, { payment_status: "unpaid" }]) {
      assert.deepEqual(await fulfillCheckout(topup(changes)), { fulfilled: false }, JSON.stringify(changes));
    }
    assert.equal(ledger().length, 0);
    assert.equal(supabase.calls.length, 0);
  });
  test("a session without the pack's credits recorded gets the smallest pack, never more", async () => {
    await fulfillCheckout(topup({}, { credits: "" }));
    assert.equal(ledger()[0].topup_delta, TOPUP.credits);
  });
});

describe("refunds and chargebacks of a top-up", () => {
  const charge = (changes: Record<string, unknown> = {}) => ({ id: "ch_1", object: "charge", amount: 2999, amount_refunded: 2999, payment_intent: "pi_1", customer: "cus_1", ...changes }) as unknown as Charge;
  beforeEach(() => {
    stripeState.sessions.push({ id: "cs_topup_1", customer: "cus_1", payment_intent: "pi_1", metadata: { kind: "topup", user_id: user, credits: "400" } });
  });
  test("a full refund takes the whole pack back, once", async () => {
    await revokePayment(charge(), "refund");
    await revokePayment(charge(), "refund");
    assert.deepEqual(ledger().map((e) => [e.subject, e.topup_delta, e.stripe_session_id]), [[`u:${user}`, -400, "cs_topup_1:refund"]]);
  });
  test("a partial refund takes back its share, rounded up", async () => {
    await revokePayment(charge({ amount_refunded: 1000 }), "refund");
    assert.equal(ledger()[0].topup_delta, -Math.ceil((400 * 1000) / 2999));
  });
  test("a chargeback takes back the whole pack, whatever was refunded", async () => {
    await revokePayment(charge({ amount_refunded: 0 }), "dispute");
    assert.deepEqual(ledger().map((e) => [e.topup_delta, e.stripe_session_id]), [[-400, "cs_topup_1:dispute"]]);
  });
  test("a charge Stripe can't match to a top-up session changes no credits", async () => {
    await revokePayment(charge({ payment_intent: "pi_unknown", customer: null }), "refund");
    assert.equal(ledger().length, 0);
  });
});
