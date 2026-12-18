import "server-only";
import type Stripe from "stripe";
import { cancelScheduled, emailConfigured, letter, sendTracked } from "./email";
import { adminClient } from "./supabase/admin";
import { PLANS, TRIAL } from "./plans";

// The free-trial emails. When a trial starts we send a confirmation (what happens when it ends, the price, how to
// cancel) and schedule a reminder with Resend for shortly before the first charge; if the trial is cancelled or
// ends early, we try to call the scheduled reminder off. That can fail: an API key with sending access only can't
// cancel a scheduled email (Dec 16 2026, production), and then the reminder goes out anyway. So the reminder never
// depends on being called off: it reads true whether or not the trial was cancelled since (see reminder()).
// These are notices about the subscription the person just started, so they go out even to addresses that
// unsubscribed from announcements.
//
// Runs from syncSubscription, which several events reach at once (checkout return, subscription.created, .updated):
// each email is claimed in the database first, so it goes out once.

// A day before (Dec 8 2026; it was 3 hours): the paywall now promises "we email you a day before", and Indian cards need
// 24 hours' notice of a recurring charge anyway.
const REMIND_BEFORE_MS = 24 * 60 * 60 * 1000;
/** A one-day trial (Dec 8 2026) is reminded 3 hours before instead: a day before would be the moment it starts. */
const SHORT_REMIND_MS = 3 * 60 * 60 * 1000;
const remindBefore = (sub: Stripe.Subscription, endMs = (sub.trial_end ?? 0) * 1000) =>
  sub.trial_start && endMs && endMs - sub.trial_start * 1000 <= 36 * 3_600_000 ? SHORT_REMIND_MS : REMIND_BEFORE_MS;
/**
 * When the trial was set to end, which is when its reminder was scheduled from. A trial ended early by a plan switch
 * (the switch portal's trial_update_behavior "end_trial") has its trial_end moved to that moment, so the reminder's
 * time worked out from it was already past and the reminder was never called off: someone who had just paid for Ultra
 * was told hours later that their trial ends soon and Plus would be charged.
 */
const plannedEnd = (sub: Stripe.Subscription) => Math.max((sub.trial_end ?? 0) * 1000, sub.trial_start ? (sub.trial_start + TRIAL.days * 86_400) * 1000 : 0);
/** The plan the trial turns into (its price's tier), and the plan its features come from while it runs. */
const planName = (sub: Stripe.Subscription) => PLANS[(sub.metadata?.tier as keyof typeof PLANS) in PLANS ? (sub.metadata.tier as keyof typeof PLANS) : TRIAL.tier].name;
const trialName = () => PLANS[TRIAL.features].name;
const SITE = "https://www.unspool.cc";
const FOOTER = "You're getting this because you started a free trial at unspool.cc. It's a notice about your subscription, not marketing.";
// reminder_email_id values that aren't a Resend id.
const NOT_AN_ID = new Set(["pending", "cancelled", "none"]);

const when = (ms: number) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(ms));

/** "$4.99 per week" from the subscription's own price, so the email says what Stripe will actually charge. */
function priceLine(sub: Stripe.Subscription): string {
  const price = sub.items.data[0]?.price;
  const cents = price?.unit_amount;
  if (!price || cents == null) return "the price shown at checkout";
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: (price.currency || "usd").toUpperCase() }).format(cents / 100);
  const rec = price.recurring;
  const per = !rec ? "" : rec.interval_count > 1 ? ` every ${rec.interval_count} ${rec.interval}s` : ` per ${rec.interval}`;
  const discounted = Array.isArray(sub.discounts) && sub.discounts.length > 0;
  return `${money}${per} plus any tax${discounted ? " (less the discount applied at checkout)" : ""}`;
}

function renewsEvery(sub: Stripe.Subscription): string {
  const rec = sub.items.data[0]?.price?.recurring;
  if (!rec) return "each billing period";
  return rec.interval_count > 1 ? `every ${rec.interval_count} ${rec.interval}s` : `every ${rec.interval}`;
}

export function confirmation(sub: Stripe.Subscription, endMs: number) {
  const hours = Math.max(1, Math.round((endMs - Date.now()) / 3_600_000));
  const days = Math.round(hours / 24);
  const left = hours >= 36 ? `${days} days` : `${hours} hour${hours === 1 ? "" : "s"}`;
  return letter({
    subject: `Your Unspool ${trialName()} trial has started`,
    hero: "trial",
    heroAlt: "Your free trial has started",
    headline: "Your free trial has started",
    body: [
      `Thanks for trying Unspool! Your free trial of Unspool ${trialName()} has started.`,
      `It ends on ${when(endMs)} (in about ${left}). Unless you cancel before then, it becomes Unspool ${planName(sub)} automatically: we'll charge ${priceLine(sub)} to the card you gave us, and it renews ${renewsEvery(sub)} until you cancel.`,
      remindBefore(sub) === SHORT_REMIND_MS ? "We'll email you again about 3 hours before your trial ends." : "We'll email you again a day before your trial ends.",
    ],
    button: { label: `Make a reel with ${trialName()}`, url: SITE },
    after: [`To cancel, go to ${SITE}/profile and tap Manage subscription. If you cancel before the trial ends, you won't be charged anything.`, "Questions? Just reply to this email or write to hello@unspool.cc."],
    footer: FOOTER,
  });
}

export function reminder(sub: Stripe.Subscription, endMs: number) {
  // The banners say "1 day" and "3 hours" (public/email/reminder.gif and reminder-3h.gif, scripts/email-heroes): redraw
  // them if the reminder times change.
  const short = remindBefore(sub) === SHORT_REMIND_MS;
  const when_ = short ? "in about 3 hours" : "tomorrow";
  // Written when the trial starts and sent hours later by Resend, whatever happened in between: a trial cancelled since
  // still gets it whenever the scheduled email can't be called off (a sending-only API key, Dec 16 2026: someone who had
  // cancelled was told "we'll charge" your card). So it says what happens either way, and never says the card will be
  // charged without "if you haven't cancelled" (scripts/billing-trial-notice-test.mts checks this).
  return letter({
    subject: `Your Unspool trial ends ${when_}`,
    hero: short ? "reminder-3h" : "reminder",
    heroAlt: short ? "3 hours left on your trial" : "1 day left on your trial",
    headline: `Your trial ends ${when_}`,
    preview: `Your free trial of Unspool ${trialName()} ends ${when_}. Already cancelled? You won't be charged.`,
    body: [
      `Your free trial of Unspool ${trialName()} ends ${short ? "in about 3 hours" : "in about 24 hours"}, on ${when(endMs)}.`,
      "Already cancelled? Then you're all set: you won't be charged, and there's nothing more to do.",
      `If you haven't cancelled, it becomes Unspool ${planName(sub)} when the trial ends: we'll charge ${priceLine(sub)} to the card you gave us, and it renews ${renewsEvery(sub)} until you cancel. To keep going with ${planName(sub)}, you don't need to do anything.`,
    ],
    button: { label: "Keep or cancel your trial", url: `${SITE}/profile` },
    after: [`To cancel, go to ${SITE}/profile and tap Manage subscription. Cancel before the trial ends and you won't be charged anything.`, "Questions? Just reply to this email or write to hello@unspool.cc."],
    footer: FOOTER,
  });
}

async function emailOf(userId: string): Promise<string | null> {
  const { data } = await adminClient().auth.admin.getUserById(userId);
  return data?.user?.email ?? null;
}

/** Send or cancel the trial emails for this subscription's current state. Never throws. */
export async function trialNotices(sub: Stripe.Subscription, userId: string): Promise<void> {
  try {
    if (!emailConfigured()) return;
    const endMs = (sub.trial_end ?? 0) * 1000;
    // The no-card sample (Dec 8 2026) gets no trial emails: nothing will ever be charged, and it ends on its own.
    const live = sub.status === "trialing" && !sub.cancel_at_period_end && !sub.cancel_at && endMs > Date.now() && Boolean(sub.default_payment_method);
    if (!live) return await cancelReminder(sub.id, plannedEnd(sub) - remindBefore(sub, plannedEnd(sub)));
    const db = adminClient();
    let to: string | null | undefined;
    const address = async () => (to === undefined ? (to = await emailOf(userId)) : to);

    // The confirmation, once.
    const { data: claimed } = await db
      .from("trial_users")
      .update({ confirmation_sent_at: new Date().toISOString() })
      .eq("subscription_id", sub.id)
      .is("confirmation_sent_at", null)
      .select("user_id")
      .maybeSingle();
    if (claimed && (await address())) {
      const sent = await sendTracked({ to: to!, ...confirmation(sub, endMs) });
      if ("error" in sent) {
        console.error("[trial] confirmation email failed", sub.id, sent.error);
        await db.from("trial_users").update({ confirmation_sent_at: null }).eq("subscription_id", sub.id);
      }
    }

    // The reminder, scheduled once (again if the trial was cancelled and then resumed).
    const remindAt = endMs - remindBefore(sub);
    if (remindAt < Date.now() + 5 * 60_000) return; // too close to the end: the confirmation already says when it ends
    const { data: slot } = await db
      .from("trial_users")
      .update({ reminder_email_id: "pending" })
      .eq("subscription_id", sub.id)
      .or("reminder_email_id.is.null,reminder_email_id.eq.cancelled")
      .select("user_id")
      .maybeSingle();
    if (!slot) return;
    if (!(await address())) {
      await db.from("trial_users").update({ reminder_email_id: "none" }).eq("subscription_id", sub.id);
      return;
    }
    const scheduled = await sendTracked({ to: to!, ...reminder(sub, endMs) }, new Date(remindAt));
    if ("error" in scheduled) console.error("[trial] scheduling the reminder failed", sub.id, scheduled.error);
    // On failure the slot is released, so the next event for this subscription tries again.
    await db
      .from("trial_users")
      .update({ reminder_email_id: "id" in scheduled ? scheduled.id : null })
      .eq("subscription_id", sub.id)
      .eq("reminder_email_id", "pending");
  } catch (err) {
    console.error("[trial] notices failed", sub.id, err);
  }
}

/** The trial was cancelled or ended early: call off the reminder if it hasn't gone out yet. */
async function cancelReminder(subscriptionId: string, remindAt: number) {
  if (remindAt <= Date.now()) return; // already sent (or going out now)
  const db = adminClient();
  const { data } = await db.from("trial_users").select("reminder_email_id").eq("subscription_id", subscriptionId).maybeSingle<{ reminder_email_id: string | null }>();
  const id = data?.reminder_email_id;
  if (!id || NOT_AN_ID.has(id)) return;
  const { data: took } = await db.from("trial_users").update({ reminder_email_id: "cancelled" }).eq("subscription_id", subscriptionId).eq("reminder_email_id", id).select("user_id").maybeSingle();
  if (!took) return;
  const err = await cancelScheduled(id);
  if (!err) return;
  console.error("[trial] cancelling the reminder failed", subscriptionId, err);
  // Resend still has it scheduled, so the row keeps its id instead of saying "cancelled": a trial that's resumed then
  // doesn't get a second reminder next to this one, and the next event for this subscription tries the cancel again.
  // (It used to stay "cancelled", so every reminder that went out anyway looked called off.)
  await db.from("trial_users").update({ reminder_email_id: id }).eq("subscription_id", subscriptionId).eq("reminder_email_id", "cancelled");
}
