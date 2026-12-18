import { loadDocument } from "@/lib/access";
import { tierOf } from "@/lib/credits";
import { MAX_REELS, siteUrl, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { CURRENCY, DEAL, dealActive, isBilling, isTier, TIERS, TRIAL, topupPack } from "@/lib/plans";
import { ensureCustomer, logBillingEvent, planSwitchConfiguration, getStripe, priceIdFor, stripeConfigured, TAX_CODE, wrongStripeAccount } from "@/lib/stripe";
import { resolveExperiments } from "@/lib/experiments";
import { plusWeekCents } from "@/lib/experiments-shared";
import { claimRate } from "@/lib/rate";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * kind "subscription" + tier: subscribe, or switch an existing subscription in the billing portal (upgrades charge the
 * difference at once, downgrades wait for the end of the paid period; see planSwitchConfiguration). kind "trial": the one free trial (TRIAL.days with Ultra's features, card required, then Plus).
 * kind "topup": a one-time pack of reel credits that never expire.
 */
export async function POST(req: Request) {
  try {
    return await checkout(req);
  } catch (err) {
    // Stripe's own message ("Your account cannot currently make live charges", "No such price", ...) says what to
    // fix; show it instead of a bare 500 the page can only call "Couldn't open checkout".
    // Stripe's own message stays in the server log (the owner panel's checks show what to fix). It used to be shown to
    // whoever pressed the button, along with the account's details on a wrong-account error.
    const e = err as { type?: string; code?: string; message?: string };
    console.error("[checkout] failed", e?.type, e?.code, e?.message);
    return error(502, "Couldn't open checkout. Try again in a minute.", { code: "checkout_failed" });
  }
}

async function checkout(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  // Who's asking first: nothing about the payment setup is shown to someone who isn't signed in.
  const viewer = await getViewer();
  if (!viewer.userId || !viewer.profile) return error(401, "Sign in to continue.", { code: "auth" });
  if (!stripeConfigured()) return error(503, "Payments aren't available right now.");
  // Every call makes Stripe requests (customers, sessions, portal links): a person gets 20 an hour.
  if ((await claimRate(`checkout:${viewer.userId}`, 20, 3600)) !== true) return error(429, "Too many tries. Try again in a few minutes.");
  const wrong = await wrongStripeAccount();
  if (wrong) {
    console.error("[checkout] refused:", wrong);
    return error(503, "Payments aren't available right now. Try again later.", { code: "payments_unavailable" });
  }
  const body = (await req.json().catch(() => ({}))) as { kind?: string; tier?: string; documentId?: string; reel?: number; billing?: string; pack?: string; returnTo?: string; releaseSchedule?: boolean };
  const kind = body.kind === "topup" ? "topup" : body.kind === "trial" ? "trial" : "subscription";
  const tier = kind === "trial" ? TRIAL.tier : isTier(body.tier) && body.tier !== "free" ? body.tier : "plus";
  const billing = kind === "subscription" && isBilling(body.billing) ? body.billing : "week";
  // The price_week A/B test, read here on the server (never from the request): weekly Plus, the trial included, is
  // charged at this visitor's arm, the same price their paywall and /pricing showed. Other tiers and yearly never change.
  const { variants } = await resolveExperiments(viewer);
  const cents = tier === "plus" && billing === "week" ? plusWeekCents(variants.price_week) : undefined;
  const planPrice = () => priceIdFor(tier, billing, cents);

  const origin = siteUrl(new URL(req.url).origin);
  const asked = Number(body.reel ?? 2);
  const reel = Math.max(1, Math.min(MAX_REELS, Number.isFinite(asked) ? Math.round(asked) : 2));
  // Only known pages: never an arbitrary redirect target.
  let returnPath = body.returnTo === "/studio" ? "/studio" : kind === "topup" ? "/profile" : "/studio";
  if (body.documentId) {
    const doc = await loadDocument(body.documentId, viewer);
    if (!doc) return error(404, "Document not found");
    returnPath = `/s/${doc.id}?reel=${reel}`;
  }
  const sep = returnPath.includes("?") ? "&" : "?";
  const success_url = `${origin}${returnPath}${sep}checkout_session={CHECKOUT_SESSION_ID}`;
  // Tagged so the visit log records who backed out of Stripe (and on which kind of checkout), with what was picked, so
  // the "No charge was made" sheet's Try again opens that same checkout (it used to open weekly Plus or the smallest pack).
  const picked = kind === "subscription" ? `&tier=${tier}&billing=${billing}` : kind === "topup" ? `&pack=${topupPack(body.pack).id}` : "";
  const cancel_url = `${origin}${returnPath}${sep}checkout=cancelled&kind=${kind}${picked}`;
  const stripe = getStripe();
  const current = tierOf(viewer.profile);

  // Already subscribed: switching tiers happens on the existing subscription, prorated by Stripe. A plan the owner
  // granted (no Stripe subscription) can still buy a higher tier: it goes through a new checkout below (it used to
  // land silently on /profile).
  const stripeSub = Boolean(viewer.profile.stripe_subscription_id && viewer.profile.stripe_customer_id);
  const compOnly = !stripeSub && Boolean(viewer.profile.comp_tier);
  const higher = TIERS.indexOf(tier) > TIERS.indexOf(current);
  if (kind !== "topup" && current !== "free" && !(compOnly && kind === "subscription" && higher)) {
    if (kind === "trial" || (current === tier && (viewer.profile.billing_interval ?? "week") === billing) || !viewer.profile.stripe_subscription_id || !viewer.profile.stripe_customer_id) {
      return json({ url: `${origin}/profile` });
    }
    const sub = await stripe.subscriptions.retrieve(viewer.profile.stripe_subscription_id);
    const item = sub.items.data[0];
    // A switch already scheduled for the end of the period (an earlier downgrade) is dropped first, so the plan they pick
    // now is the one that counts and the portal can change the subscription.
    const scheduled = typeof sub.schedule === "string" ? sub.schedule : sub.schedule?.id;
    // Only once they've said yes: releasing it as soon as the switch page opened cancelled a booked downgrade even if
    // they then closed the page, so they renewed at the price they had opted out of.
    if (scheduled && body.releaseSchedule !== true) {
      return error(409, "You have a plan change booked for the end of this period. Switching now cancels it. Continue?", { code: "scheduled_change" });
    }
    // Upgrades charge the difference at once, downgrades wait for the end of the paid period, no refunds or credits.
    const configuration = await planSwitchConfiguration(origin);
    // The standard price (no A/B cents): the switch configuration lists one price per interval per product.
    const price = await priceIdFor(tier, billing);
    // Released only once the switch page's setup is ready: it used to be released first, so a setup that then failed
    // (Dec 16 2026, "price must have unique billing intervals") cancelled the booked change and switched nothing.
    if (scheduled) await stripe.subscriptionSchedules.release(scheduled).catch((err) => console.warn("[checkout] schedule not released", err));
    const portal = await stripe.billingPortal.sessions.create({
      customer: viewer.profile.stripe_customer_id,
      configuration,
      return_url: `${origin}${returnPath}`,
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: { subscription: sub.id, items: [{ id: item.id, price, quantity: 1 }] },
        after_completion: { type: "redirect", redirect: { return_url: `${origin}${returnPath}` } },
      },
    });
    return json({ url: portal.url });
  }

  // A plan whose last renewal failed (past due): fix the card and pay what's owed in the billing portal, rather than
  // starting a second subscription next to the failing one (both could end up charging).
  if (kind !== "topup" && viewer.profile.stripe_subscription_id && viewer.profile.stripe_customer_id) {
    const old = await stripe.subscriptions.retrieve(viewer.profile.stripe_subscription_id).catch(() => null);
    if (old && (old.status === "past_due" || old.status === "unpaid")) {
      const portal = await stripe.billingPortal.sessions.create({ customer: viewer.profile.stripe_customer_id, return_url: `${origin}${returnPath}` });
      return json({ url: portal.url });
    }
  }

  const customer = await ensureCustomer(viewer.profile, viewer.email);
  // `trial`: the free-trial checkout, told apart from a pay-now one (both are kind "subscription"): only the trial's
  // unfinished checkout gets the "No charge was made" email (lib/checkout-nudge.ts).
  const metadata = { kind: kind === "trial" ? "subscription" : kind, tier, user_id: viewer.userId, document_id: body.documentId ?? "", ...(kind === "trial" ? { trial: "1" } : {}) };

  if (kind === "topup") {
    // The pack (and so the credits granted) is chosen from the server's list, never from the request's numbers.
    const pack = topupPack(body.pack);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer,
      client_reference_id: viewer.userId,
      metadata: { ...metadata, credits: String(pack.credits), pack: pack.id },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY,
            unit_amount: pack.priceCents,
            product_data: { name: `${pack.credits} reel credits`, description: "Unspool top-up. Credits never expire.", tax_code: TAX_CODE },
          },
        },
      ],
      success_url,
      cancel_url,
    });
    return json({ url: session.url });
  }

  if (kind === "trial") {
    // One trial per account: the profile flag, and any earlier subscription on this Stripe customer.
    const earlier = await stripe.subscriptions.list({ customer, status: "all", limit: 1 });
    if (viewer.profile.trial_used || viewer.profile.stripe_subscription_id || earlier.data.length) {
      return error(409, "You've already used your free trial. Upgrade to keep going.", { code: "trial_used" });
    }
  }
  // Only one open checkout per customer: older ones are closed first. Several trial checkouts opened before any was
  // finished each turned into its own trial (the webhook's one-trial-per-account check catches any that slip by).
  {
    const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 10 }).catch(() => null);
    for (const old of open?.data ?? []) if (old.mode === "subscription") await stripe.checkout.sessions.expire(old.id).catch(() => undefined);
  }

  const deal = dealActive();
  const price = await planPrice();
  await logBillingEvent({ user_id: viewer.userId, event: "checkout_started", amount: cents ?? 0, ref: null });
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: viewer.userId,
    metadata,
    subscription_data: {
      metadata: { user_id: viewer.userId, tier, billing, ...(cents !== undefined ? { price_week: variants.price_week } : {}) },
      // The trial: TRIAL.days with Ultra's features in the app, on the Pro price it turns into.
      ...(kind === "trial" ? { trial_period_days: TRIAL.days } : {}),
    },
    ...(kind === "trial" ? { payment_method_collection: "always" as const } : {}),
    // No custom_text here: Stripe refuses it on accounts with Managed Payments ("custom_text cannot be used with
    // Managed Payments"), and that refusal broke every trial checkout from Nov 25. The "nothing charged today" line
    // lives on our own paywall, right under the button, instead.
    line_items: [{ price, quantity: 1 }],
    // Black Friday: the discount rides on the new subscription (after the trial, if there is one). Stripe refuses
    // promotion codes alongside a discount, so the code box is hidden while the deal runs.
    ...(deal ? { discounts: [{ coupon: DEAL.coupon[billing] }] } : { allow_promotion_codes: kind !== "trial" }),
    success_url,
    cancel_url,
  });
  return json({ url: session.url });
}
