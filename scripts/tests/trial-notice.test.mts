// The free-trial emails (lib/trial-notice.ts): a confirmation once, and a reminder scheduled before the first charge
// (3 hours before for the 1-day trial, a day before for longer ones), never twice for the duplicate webhooks Stripe
// sends, none for the no-card sample, and called off when the trial is cancelled. Email sending is the mock in
// helpers/app.mts; the trial_users table is the in-memory one.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mail, src, supabase, uuid } from "./helpers/app.mts";

const { trialNotices } = await import(src("lib/trial-notice.ts"));

const HOUR = 3_600_000;
type Sub = Parameters<typeof trialNotices>[0];
const sec = (ms: number) => Math.floor(ms / 1000);

/** A trialing Stripe subscription that started `startedAgoMs` ago and lasts `lengthMs`. */
function trial(lengthMs: number, startedAgoMs = 60_000, changes: Record<string, unknown> = {}, cents = 399) {
  const start = Date.now() - startedAgoMs;
  return {
    id: `sub_${uuid().slice(0, 8)}`,
    status: "trialing",
    trial_start: sec(start),
    trial_end: sec(start + lengthMs),
    cancel_at_period_end: false,
    cancel_at: null,
    default_payment_method: "pm_card",
    metadata: { tier: "plus" },
    discounts: [],
    items: { data: [{ price: { unit_amount: cents, currency: "usd", recurring: { interval: "week", interval_count: 1 } } }] },
    ...changes,
  } as unknown as Sub & { id: string; trial_end: number };
}

let user: string;
beforeEach(() => {
  supabase.reset();
  mail.reset();
  user = uuid();
  supabase.users.set(user, { id: user, email: "student@example.test" });
});
const track = (s: { id: string }, changes: Record<string, unknown> = {}) => supabase.insert("trial_users", { user_id: user, subscription_id: s.id, confirmation_sent_at: null, reminder_email_id: null, ...changes })[0];

describe("when the trial emails go out", () => {
  test("the 1-day trial: a confirmation now and a reminder 3 hours before it ends", async () => {
    const s = trial(24 * HOUR);
    const r = track(s);
    await trialNotices(s, user);
    assert.equal(mail.sent.length, 2);
    const [confirmation, reminder] = mail.sent;
    assert.equal(confirmation.to, "student@example.test");
    assert.equal(confirmation.at, undefined, "the confirmation is sent at once");
    assert.equal(reminder.at?.getTime(), s.trial_end * 1000 - 3 * HOUR);
    assert.equal(r.reminder_email_id, "em_2", "the scheduled email's id is kept so it can be called off");
    assert.ok(r.confirmation_sent_at);
  });
  test("a 3-day trial is reminded a day before", async () => {
    const s = trial(72 * HOUR);
    track(s);
    await trialNotices(s, user);
    assert.equal(mail.sent[1].at?.getTime(), s.trial_end * 1000 - 24 * HOUR);
  });
  test("the emails state the subscription's own price ($5.99 in the price test)", async () => {
    const s = trial(24 * HOUR, 60_000, {}, 599);
    track(s);
    await trialNotices(s, user);
    for (const m of mail.sent) assert.match(m.text, /\$5\.99 per week plus any tax/, m.subject);
  });
  test("duplicate webhooks send nothing more", async () => {
    const s = trial(24 * HOUR);
    track(s);
    await trialNotices(s, user);
    await trialNotices(s, user);
    await Promise.all([trialNotices(s, user), trialNotices(s, user)]);
    assert.equal(mail.sent.length, 2);
  });
  test("too close to the end for a reminder: only the confirmation", async () => {
    const s = trial(24 * HOUR, 22 * HOUR); // ends in 2 hours, the reminder time has passed
    const r = track(s);
    await trialNotices(s, user);
    assert.equal(mail.sent.length, 1);
    assert.equal(r.reminder_email_id, null);
  });
  test("no emails for the no-card sample, a trial set to cancel, or an ended trial", async () => {
    for (const changes of [{ default_payment_method: null }, { cancel_at_period_end: true }, { cancel_at: sec(Date.now() + HOUR) }, { status: "active" }]) {
      const s = trial(24 * HOUR, 60_000, changes);
      track(s);
      await trialNotices(s, user);
      assert.equal(mail.sent.length, 0, JSON.stringify(changes));
    }
  });
  test("no address on the account: nothing is sent and the reminder slot is closed", async () => {
    supabase.users.clear();
    const s = trial(24 * HOUR);
    const r = track(s);
    await trialNotices(s, user);
    assert.equal(mail.sent.length, 0);
    assert.equal(r.reminder_email_id, "none");
  });
  test("email not configured: nothing at all", async () => {
    mail.configured = false;
    const s = trial(24 * HOUR);
    track(s);
    await trialNotices(s, user);
    assert.equal(mail.sent.length, 0);
    assert.equal(supabase.calls.length, 0);
  });
});

describe("calling the reminder off", () => {
  test("cancelling the trial cancels the scheduled reminder once", async () => {
    const s = trial(72 * HOUR, 60_000, { cancel_at_period_end: true });
    const r = track(s, { confirmation_sent_at: new Date().toISOString(), reminder_email_id: "em_scheduled_1" });
    await trialNotices(s, user);
    assert.deepEqual(mail.cancelled, ["em_scheduled_1"]);
    assert.equal(r.reminder_email_id, "cancelled");
    await trialNotices(s, user);
    assert.deepEqual(mail.cancelled, ["em_scheduled_1"], "not cancelled twice");
  });
  test("a reminder that already went out (or is going now) is left alone", async () => {
    const s = trial(24 * HOUR, 22 * HOUR, { cancel_at_period_end: true });
    track(s, { reminder_email_id: "em_sent_1" });
    await trialNotices(s, user);
    assert.deepEqual(mail.cancelled, []);
  });
  test("resuming a cancelled trial schedules a fresh reminder", async () => {
    const s = trial(72 * HOUR);
    const r = track(s, { confirmation_sent_at: new Date().toISOString(), reminder_email_id: "cancelled" });
    await trialNotices(s, user);
    assert.equal(mail.sent.length, 1, "no second confirmation");
    assert.equal(mail.sent[0].at?.getTime(), s.trial_end * 1000 - 24 * HOUR);
    assert.match(String(r.reminder_email_id), /^em_/);
  });
});
