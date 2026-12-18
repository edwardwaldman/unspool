import type Stripe from "stripe";
import { error } from "@/lib/http";
import { logCheckoutEvent } from "@/lib/checkout-events";
import { sendCheckoutNudge } from "@/lib/checkout-nudge";
import { closeParentCheckouts, isParentPaySession, markParentLinkPaid, ownCustomerBefore } from "@/lib/parent-pay";
import { fulfillCheckout, getStripe, invoicePaid, revokePayment, syncSubscription } from "@/lib/stripe";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return error(400, "Missing webhook secret or signature");

  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch (err) {
    console.warn("[stripe] webhook signature verification failed", (err as Error).message);
    return error(400, "Webhook signature verification failed");
  }

  // The checkout funnel's inside steps (submitted, declined, expired, completed), for the owner's funnel numbers.
  await logCheckoutEvent(event);

  switch (event.type) {
    // A trial checkout left unfinished: one "No charge was made" email (lib/checkout-nudge.ts decides who gets it).
    // Not for a parent's checkout from an "Ask a parent to pay" link (lib/parent-pay.ts): the student never opened it.
    case "checkout.session.expired":
      if (!isParentPaySession(event.data.object)) await sendCheckoutNudge(event.data.object);
      break;
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      // A payer's checkout: the student's own Stripe customer, read before fulfilment makes the payer's the account's.
      const own = await ownCustomerBefore(event.data.object);
      // A parent's checkout carries the student's id like the student's own, so this attaches the plan to the student.
      await fulfillCheckout(event.data.object);
      // ...and its link is spent.
      if (isParentPaySession(event.data.object)) await markParentLinkPaid(event.data.object);
      // Whoever paid, any other checkout still open for the same student is closed: one plan, not two.
      await closeParentCheckouts(event.data.object, own);
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      // Events can arrive out of order or be retried late: mirror Stripe's current state, not the payload's.
      await syncSubscription(await getStripe().subscriptions.retrieve(event.data.object.id));
      break;
    // A subscription payment went through: the thank-you email, if it's the first charge or a charged plan change.
    case "invoice.paid":
      await invoicePaid(event.data.object);
      break;
    // A renewal (or the first charge after a trial) couldn't be paid: the subscription is read again so paid access stops
    // now (past_due is free until the payment goes through), even when its own update event is late or never comes.
    case "invoice.payment_failed": {
      const ref = event.data.object.parent?.subscription_details?.subscription;
      const subId = typeof ref === "string" ? ref : ref?.id;
      if (subId) await syncSubscription(await getStripe().subscriptions.retrieve(subId));
      break;
    }
    // Money taken back (a refund from the dashboard, or a chargeback): what it paid for stops.
    case "charge.refunded":
      await revokePayment(event.data.object, "refund", { previouslyRefunded: event.data.previous_attributes?.amount_refunded ?? 0 });
      break;
    case "charge.dispute.created": {
      const d = event.data.object;
      const charge = typeof d.charge === "string" ? await getStripe().charges.retrieve(d.charge) : d.charge;
      await revokePayment(charge, "dispute");
      break;
    }
  }
  return Response.json({ received: true });
}
