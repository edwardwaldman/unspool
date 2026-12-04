import "server-only";
import type Stripe from "stripe";
import { compose, emailConfigured, sendTracked } from "./email";
import { PLANS, type Tier } from "./plans";
import { adminClient } from "./supabase/admin";

// Thank-you emails after someone pays: a new paid subscription (paid at checkout, or a free trial's first charge), a
// plan change that was charged (an upgrade, or weekly to yearly), and a top-up pack. Renewals don't get one. Each says
// what the person now has and where to manage it, and nothing else: it's about a purchase they just made, so it goes
// even to addresses that unsubscribed from announcements, and it carries no promotion.
//
// Several events can reach one payment (the checkout return, checkout.session.completed, invoice.paid), so each email
// is claimed in thank_you_emails by a key first (sub:<subscription>, change:<invoice>, topup:<checkout session>) and
// goes out once. A send that fails gives the claim back, so the next event for that payment tries again.

const SITE = "https://www.unspool.cc";
const REPLY = "Questions, or something you'd like Unspool to do better? Just reply to this email: we read every one.";

export type ThankYouResult = "sent" | "skipped" | "failed";

type Kind = "subscription" | "change" | "topup";

/** What a plan includes, in one sentence, from the plan itself (so it can't drift from the pricing page). */
function perks(tier: Exclude<Tier, "free">, yearly: boolean): string {
  const p = PLANS[tier];
  const parts = [
    `${p.credits} reel credits every week`,
    `documents up to ${p.maxPages} pages`,
    ...(p.longReels ? ["longer reels"] : []),
    ...(p.priority ? ["priority in the queue"] : []),
    ...(p.earlyAccess ? ["early access to new features"] : []),
    "no watermark",
  ];
  const resets = yearly ? "Your credits reset every 7 days from the day you subscribed." : "Your credits reset at the start of each billing week.";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}. ${resets}`;
}

const planName = (tier: Exclude<Tier, "free">, yearly: boolean) => `Unspool ${PLANS[tier].name}${yearly ? " (yearly)" : ""}`;
const footer = (what: string) => `You're getting this because you paid for ${what} at unspool.cc. It's about your purchase, not marketing.`;
const MANAGE = `To see your plan, invoices and receipts, or to cancel, go to ${SITE}/profile and tap Manage subscription.`;

export function subscriptionThanks(tier: Exclude<Tier, "free">, yearly: boolean, afterTrial: boolean) {
  const name = planName(tier, yearly);
  const message = [
    afterTrial
      ? `Thank you for staying with ${name} after your free trial. Your first payment went through, and your subscription is active.`
      : `Thank you for subscribing to ${name}. Your payment went through, and your subscription is active.`,
    `Here's what you have now: ${perks(tier, yearly)}`,
    `Turn your next notes into reels at ${SITE}`,
    MANAGE,
    REPLY,
  ].join("\n\n");
  return compose(`Thank you for subscribing to Unspool ${PLANS[tier].name}`, message, footer(name));
}

export function changeThanks(tier: Exclude<Tier, "free">, yearly: boolean) {
  const name = planName(tier, yearly);
  const message = [
    `Thank you for upgrading. You're now on ${name}, and the change is already active.`,
    `Here's what you have now: ${perks(tier, yearly)}${yearly ? "" : " This week you get the extra credits for the days left in it, and the full amount from your next billing week."}`,
    `Turn your next notes into reels at ${SITE}`,
    MANAGE,
    REPLY,
  ].join("\n\n");
  return compose(`Thank you for upgrading to Unspool ${PLANS[tier].name}`, message, footer(name));
}

export function topupThanks(credits: number) {
  const message = [
    `Thank you for buying ${credits} reel credits. They're in your account now.`,
    "Top-up credits never expire: Unspool uses them whenever you don't have weekly credits left.",
    `Turn your next notes into reels at ${SITE}`,
    REPLY,
  ].join("\n\n");
  return compose(`Thank you for your Unspool top-up`, message, footer(`${credits} reel credits`));
}

async function emailOf(userId: string): Promise<string | null> {
  const { data } = await adminClient().auth.admin.getUserById(userId);
  return data?.user?.email ?? null;
}

/** Claim the key, send, and give the claim back if the send fails. Never throws. */
async function sendOnce(key: string, kind: Kind, userId: string, mail: ReturnType<typeof compose>): Promise<ThankYouResult> {
  try {
    if (!emailConfigured()) return "skipped";
    const db = adminClient();
    const { error: claimErr } = await db.from("thank_you_emails").insert({ key, kind, user_id: userId });
    if (claimErr) {
      if (claimErr.code === "23505") return "skipped"; // already sent (or being sent) for this payment
      console.error("[thank-you] claim failed", key, claimErr);
      return "failed";
    }
    const to = await emailOf(userId);
    if (!to) return "skipped"; // no address on the account: nothing to send, and nothing to retry
    const sent = await sendTracked({ to, ...mail });
    if ("error" in sent) {
      console.error("[thank-you] send failed", key, sent.error);
      await db.from("thank_you_emails").delete().eq("key", key);
      return "failed";
    }
    await db.from("thank_you_emails").update({ email_id: sent.id, sent_at: new Date().toISOString() }).eq("key", key);
    return "sent";
  } catch (err) {
    console.error("[thank-you] failed", key, err);
    return "failed";
  }
}

/** A top-up pack was paid for. */
export const thankForTopup = (userId: string, sessionId: string, credits: number) => sendOnce(`topup:${sessionId}`, "topup", userId, topupThanks(credits));

/**
 * A subscription invoice was paid (more than zero). The first such payment on a subscription gets the welcome thank-you
 * (after a trial, it says so); a later one only when it paid for a plan change (an upgrade or a move to yearly).
 * Renewals get nothing. `firstPayment` is whether no earlier invoice of this subscription took money.
 */
export async function thankForInvoice(
  inv: Stripe.Invoice,
  sub: Stripe.Subscription,
  tier: Exclude<Tier, "free">,
  userId: string,
  firstPayment: boolean,
): Promise<ThankYouResult> {
  if (!(inv.amount_paid > 0)) return "skipped";
  const yearly = sub.items.data[0]?.price?.recurring?.interval === "year";
  if (firstPayment) {
    const afterTrial = sub.trial_end != null && inv.billing_reason === "subscription_cycle";
    return sendOnce(`sub:${sub.id}`, "subscription", userId, subscriptionThanks(tier, yearly, afterTrial));
  }
  if (inv.billing_reason === "subscription_update") return sendOnce(`change:${inv.id}`, "change", userId, changeThanks(tier, yearly));
  return "skipped";
}
