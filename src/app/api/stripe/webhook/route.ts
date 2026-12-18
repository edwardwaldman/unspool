import type Stripe from "stripe";
import { error } from "@/lib/http";
import { logCheckoutEvent } from "@/lib/checkout-events";
import { sendCheckoutNudge } from "@/lib/checkout-nudge";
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
    case "checkout.session.expired":
      await sendCheckoutNudge(event.data.object);
      break;
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfillCheckout(event.data.object);
      break;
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
