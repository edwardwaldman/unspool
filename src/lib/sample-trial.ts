import type Stripe from "stripe";
import type { Entitlement } from "./credits";
import { adminClient } from "./supabase/admin";
import { getStripe, syncSubscription } from "./stripe";

/**
 * The free sample ends itself once its reels are used (lib/plans.ts TRIAL): a no-card Plus trial whose allowance is
 * spent is cancelled on the spot, nothing charged, so the account is back on the free plan and the next locked reel
 * shows the paywall (now offering Plus with a card, the sample being used). A trial with a card on file (from before
 * Dec 8 2026) is left to run as agreed. Never throws.
 */
export async function endSampleIfUsed(ent: Entitlement): Promise<void> {
  try {
    if (!ent.trialing || !ent.subject.startsWith("u:") || ent.subject.includes(":view:")) return;
    const db = adminClient();
    const { data: bal } = await db.rpc("credit_balance", { p_subject: ent.subject, p_period_start: ent.periodStart });
    const row = (Array.isArray(bal) ? bal[0] : bal) as { used?: number } | null;
    if (ent.allowance - Math.max(0, row?.used ?? 0) > 0) return;
    const userId = ent.subject.slice(2);
    const { data: profile } = await db.from("profiles").select("stripe_subscription_id").eq("id", userId).maybeSingle<{ stripe_subscription_id: string | null }>();
    if (!profile?.stripe_subscription_id) return;
    const stripe = getStripe();
    const sub = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
    if (sub.status !== "trialing" || (await hasCard(sub))) return;
    const ended = await stripe.subscriptions.cancel(sub.id);
    console.info("[sample] used up: trial ended", sub.id);
    await syncSubscription(ended);
  } catch (err) {
    console.error("[sample] ending the used sample failed", err);
  }
}

/** A payment method on the subscription or as the customer's default. */
async function hasCard(sub: Stripe.Subscription): Promise<boolean> {
  if (sub.default_payment_method) return true;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const c = await getStripe().customers.retrieve(customerId);
  return !("deleted" in c && c.deleted) && Boolean(c.invoice_settings?.default_payment_method);
}
