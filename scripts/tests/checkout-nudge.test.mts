// "No charge was made" (lib/checkout-nudge.ts): one email, ever, to someone who opened the trial checkout and left.
// Never to anyone who unsubscribed, already has a trial or plan, has another checkout open, or is the owner or an
// owner test account; never twice for a retried webhook; and a failed send can be retried. Stripe and Resend are the
// mocks in helpers/app.mts, the profiles table is the in-memory one.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mail, src, stripeState, supabase, uuid } from "./helpers/app.mts";

const { sendCheckoutNudge } = await import(src("lib/checkout-nudge.ts"));
const { checkUnsubscribe } = await import(src("lib/unsubscribe.ts"));

type Session = Parameters<typeof sendCheckoutNudge>[0];
let user: string;
let doc: string;
const session = (changes: Record<string, unknown> = {}, metadata: Record<string, unknown> = {}) =>
  ({ id: "cs_1", mode: "subscription", customer: "cus_1", metadata: { user_id: user, document_id: doc, ...metadata }, ...changes }) as unknown as Session;
const profile = () => supabase.rows("profiles")[0];

beforeEach(() => {
  supabase.reset();
  stripeState.reset();
  mail.reset();
  user = uuid();
  doc = uuid();
  supabase.insert("profiles", { id: user, email: "student@example.test", trial_used: false, stripe_subscription_id: null, checkout_nudge_sent_at: null });
  supabase.users.set(user, { id: user, email: "student@example.test" });
});

describe("who gets the nudge", () => {
  test("someone who left the trial checkout gets one email, linking back to their document", async () => {
    await sendCheckoutNudge(session());
    assert.equal(mail.sent.length, 1);
    const m = mail.sent[0];
    assert.equal(m.to, "student@example.test");
    assert.equal(m.subject, "No charge was made");
    assert.ok(m.html.includes(`https://www.unspool.test/s/${doc}`), "the button goes back to their document");
    assert.ok(profile().checkout_nudge_sent_at, "marked as sent");
    const u = new URL(m.unsubscribe!);
    assert.equal(checkUnsubscribe(u.searchParams.get("e"), u.searchParams.get("t")), "student@example.test", "a working unsubscribe link");
  });
  test("a retried or duplicate webhook sends nothing more", async () => {
    await sendCheckoutNudge(session());
    await sendCheckoutNudge(session());
    await Promise.all([sendCheckoutNudge(session()), sendCheckoutNudge(session())]);
    assert.equal(mail.sent.length, 1);
  });
  test("a document id that isn't one links to the studio instead", async () => {
    await sendCheckoutNudge(session({}, { document_id: "../../evil" }));
    assert.ok(mail.sent[0].html.includes("https://www.unspool.test/studio"));
    assert.ok(!mail.sent[0].html.includes("evil"));
  });
  const skipped: [string, () => void, Record<string, unknown>?][] = [
    ["already has a trial", () => (profile().trial_used = true)],
    ["already has a subscription", () => (profile().stripe_subscription_id = "sub_1")],
    ["was already nudged", () => (profile().checkout_nudge_sent_at = new Date().toISOString())],
    ["unsubscribed (any case)", () => {
      supabase.insert("email_unsubscribes", { email: "student@example.test" });
      supabase.users.set(user, { id: user, email: "Student@Example.TEST" });
    }],
    ["is the owner", () => supabase.users.set(user, { id: user, email: "owner@unspool.test" })],
    ["is an owner test account", () => supabase.users.set(user, { id: user, email: "owner-test-7@unspool.cc" })],
    ["has another checkout open", () => stripeState.sessions.push({ id: "cs_2", customer: "cus_1", mode: "subscription", status: "open" })],
    ["has a subscription in Stripe", () => stripeState.subscriptions.push({ id: "sub_2", customer: "cus_1", status: "canceled" })],
    ["left a top-up checkout, not the trial", () => {}, { mode: "payment" }],
    ["has no account on the session", () => {}, { metadata: {} }],
    ["has no email address", () => {
      supabase.users.clear();
      profile().email = null;
    }],
    ["(email isn't configured)", () => (mail.configured = false)],
  ];
  for (const [who, setup, changes] of skipped) {
    test(`no email for someone who ${who}`, async () => {
      setup();
      await sendCheckoutNudge(session(changes ?? {}));
      assert.equal(mail.sent.length, 0);
    });
  }
  test("a failed send is released so a later retry can send it", async () => {
    mail.failWith = "Resend is down";
    await sendCheckoutNudge(session());
    assert.equal(mail.sent.length, 0);
    assert.equal(profile().checkout_nudge_sent_at, null, "the claim was given back");
    mail.failWith = null;
    await sendCheckoutNudge(session());
    assert.equal(mail.sent.length, 1);
  });
  test("never throws, even when the database is unreachable (and sends nothing)", async () => {
    supabase.down = true;
    await assert.doesNotReject(sendCheckoutNudge(session()));
    assert.equal(mail.sent.length, 0);
  });
});
