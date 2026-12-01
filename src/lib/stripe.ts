import "server-only";
import Stripe from "stripe";
import { entitlementFor, unlockWithCredits } from "./credits";
import { DOCUMENT_COLUMNS, type DocumentRow } from "./db-types";
import { BILLING_INTERVAL, CURRENCY, isTier, PAID_TIERS, PLANS, priceFor, TOPUP, type Billing, type Tier } from "./plans";
import { adminClient } from "./supabase/admin";
import { withStoredView, type Profile } from "./viewer";

let stripe: Stripe | null = null;

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

/** The Stripe account behind STRIPE_SECRET_KEY: id and display name (cached per instance). */
let account: Promise<{ id: string; name: string }> | null = null;
export function stripeAccount() {
  account ??= getStripe()
    .accounts.retrieveCurrent()
    .then((a) => ({ id: a.id, name: a.settings?.dashboard?.display_name || a.business_profile?.name || "" }))
    .catch((err) => {
      account = null;
      throw err;
    });
  return account;
}

/**
 * Refuse to take money on the wrong Stripe account. STRIPE_ACCOUNT_ID (acct_...) pins the account; without it,
 * an account whose name doesn't mention Unspool is refused. Returns a message when checkout must not run.
 */
export async function wrongStripeAccount(): Promise<string | null> {
  const a = await stripeAccount();
  const pinned = process.env.STRIPE_ACCOUNT_ID?.trim();
  if (pinned) return a.id === pinned ? null : `Payments are connected to the wrong Stripe account (${a.name || a.id}). Checkout is paused until STRIPE_SECRET_KEY is the Unspool account's key.`;
  return /unspool/i.test(a.name) ? null : `Payments are connected to the Stripe account "${a.name || a.id}", not Unspool's. Checkout is paused until STRIPE_SECRET_KEY is the Unspool account's key.`;
}

export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
  if (!stripe) stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripe;
}

export async function ensureCustomer(profile: Profile, email: string | null) {
  if (profile.stripe_customer_id) {
    // A customer from another Stripe account or mode (test vs live keys) or one deleted in the dashboard can't be
    // charged: make a fresh one instead of failing every checkout.
    try {
      const c = await getStripe().customers.retrieve(profile.stripe_customer_id);
      if (!("deleted" in c && c.deleted)) return profile.stripe_customer_id;
    } catch (err) {
      if ((err as { code?: string }).code !== "resource_missing") throw err;
    }
  }
  const customer = await getStripe().customers.create({
    email: email ?? profile.email ?? undefined,
    metadata: { user_id: profile.id },
  });
  await adminClient().from("profiles").update({ stripe_customer_id: customer.id }).eq("id", profile.id);
  return customer.id;
}

function periodEnd(sub: Stripe.Subscription): string | null {
  const ends = sub.items.data.map((i) => i.current_period_end).filter(Boolean);
  return ends.length ? new Date(Math.max(...ends) * 1000).toISOString() : null;
}

function periodStart(sub: Stripe.Subscription): string | null {
  const starts = sub.items.data.map((i) => i.current_period_start).filter(Boolean);
  return starts.length ? new Date(Math.max(...starts) * 1000).toISOString() : null;
}

const lookupKey = (tier: Exclude<Tier, "free">, billing: Billing) => `unspool_${tier}_${priceFor(tier, billing)}_${billing}`;
const envFor = (tier: Exclude<Tier, "free">, billing: Billing) => (billing === "year" ? `${PLANS[tier].priceEnv}_YEARLY` : PLANS[tier].priceEnv);

/**
 * Stripe tax category for everything Unspool sells: software as a service, personal use (consumer study tool).
 * Required on every product when Stripe Managed Payments is on (it is by default on new accounts).
 * Override with STRIPE_TAX_CODE.
 */
export const TAX_CODE = process.env.STRIPE_TAX_CODE?.trim() || "txcd_10103000";

const taxed = new Set<string>();
/** Give an existing product the tax code if it lacks one (prices made before this have none). Once per product per instance. */
async function ensureTaxCode(product: string | Stripe.Product | Stripe.DeletedProduct | null) {
  const id = typeof product === "string" ? product : product?.id;
  if (!id || taxed.has(id)) return;
  const stripe = getStripe();
  const p = typeof product === "object" && product && "tax_code" in product ? product : await stripe.products.retrieve(id);
  const code = typeof p.tax_code === "string" ? p.tax_code : p.tax_code?.id;
  if (!code) await stripe.products.update(id, { tax_code: TAX_CODE });
  taxed.add(id);
}

/**
 * The Stripe price id for a paid tier: STRIPE_PRICE_<TIER> when set, else a price found by lookup key,
 * else one created on the spot (same amount as PLANS, so plan switching in the portal can use it).
 */
export async function priceIdFor(tier: Exclude<Tier, "free">, billing: Billing = "week"): Promise<string> {
  const env = envFor(tier, billing);
  const stripe = getStripe();
  if (env && process.env[env]) {
    const fixed = process.env[env]!;
    await ensureTaxCode((await stripe.prices.retrieve(fixed)).product);
    return fixed;
  }
  const key = lookupKey(tier, billing);
  const found = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) {
    await ensureTaxCode(found.data[0].product);
    return found.data[0].id;
  }
  const price = await stripe.prices.create({
    currency: CURRENCY,
    unit_amount: priceFor(tier, billing),
    recurring: { interval: billing },
    lookup_key: key,
    metadata: { tier, billing },
    product_data: { name: `Unspool ${PLANS[tier].name}${billing === "year" ? " (yearly)" : ""}`, metadata: { tier }, tax_code: TAX_CODE },
  });
  return price.id;
}

/** Which tier a subscription price is. Unknown prices (the old $7.99 "Unspool Unlimited") are Plus. */
export function tierForPrice(price: Stripe.Price | null | undefined): Exclude<Tier, "free"> {
  if (!price) return "plus";
  for (const tier of PAID_TIERS) {
    for (const b of ["week", "year"] as const) {
      const env = envFor(tier, b);
      if (env && process.env[env] === price.id) return tier;
    }
  }
  const meta = price.metadata?.tier;
  if (isTier(meta) && meta !== "free") return meta;
  const key = /^unspool_(plus|pro|ultra)_/.exec(price.lookup_key ?? "")?.[1];
  if (isTier(key) && key !== "free") return key;
  // Matching amounts only count on the current interval: the legacy $7.99/month "Unspool Unlimited" is Plus.
  if (price.recurring?.interval === BILLING_INTERVAL) {
    const byAmount = PAID_TIERS.find((t) => PLANS[t].priceCents === price.unit_amount);
    if (byAmount) return byAmount;
  }
  if (price.recurring?.interval === "year") {
    const byAmount = PAID_TIERS.find((t) => PLANS[t].yearlyCents === price.unit_amount);
    if (byAmount) return byAmount;
  }
  return "plus";
}

/** The profile fields a Stripe subscription maps to (pure: what syncSubscription writes). */
export function subscriptionProfile(sub: Stripe.Subscription) {
  // Only a paid (or trialing) subscription is premium. "past_due" (a renewal that failed) used to count too, so a card
  // that couldn't pay kept every paid feature for as long as Stripe kept retrying (weeks), or for good if retries
  // never end. Access comes back on its own as soon as the payment goes through (the subscription turns active).
  const active = ["active", "trialing"].includes(sub.status);
  const tier = tierForPrice(sub.items.data[0]?.price);
  const update: Record<string, unknown> = {
    plan: active ? "sub" : "free",
    tier: active ? tier : "free",
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
    current_period_start: periodStart(sub),
    current_period_end: periodEnd(sub),
    billing_interval: sub.items.data[0]?.price?.recurring?.interval === "year" ? "year" : "week",
  };
  if (sub.trial_start) update.trial_used = true;
  return { active, update };
}

/** Mirror a Stripe subscription onto the user's profile: status, tier and current period. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const { active, update } = subscriptionProfile(sub);
  const db = adminClient();
  const userId = sub.metadata?.user_id;
  // A late or retried event for an old, ended subscription must not downgrade the account's newer one.
  if (!active) {
    const q = db.from("profiles").select("stripe_subscription_id");
    const { data: cur } = await (userId ? q.eq("id", userId) : q.eq("stripe_customer_id", customerId)).maybeSingle<{ stripe_subscription_id: string | null }>();
    if (cur?.stripe_subscription_id && cur.stripe_subscription_id !== sub.id) return;
  }
  if (userId) await db.from("profiles").update({ ...update, stripe_customer_id: customerId }).eq("id", userId);
  else await db.from("profiles").update(update).eq("stripe_customer_id", customerId);
}

/** The ledger a top-up lands in: the account's, or the owner's active test view's (so a test purchase shows up there). */
async function topupSubject(userId: string) {
  const { data } = await adminClient().from("profiles").select("*").eq("id", userId).maybeSingle<Profile>();
  return data ? entitlementFor(withStoredView(data)).subject : `u:${userId}`;
}

/** Idempotently grant whatever a completed Checkout Session paid for. */
export async function fulfillCheckout(session: Stripe.Checkout.Session) {
  const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  if (session.status !== "complete" || !paid) return { fulfilled: false };

  const db = adminClient();
  const kind = session.metadata?.kind ?? "";
  const userId = session.metadata?.user_id ?? session.client_reference_id ?? null;
  const documentId = session.metadata?.document_id || null;

  // Legacy one-document unlock sessions (before credits) still fulfil if Stripe retries them.
  if (kind === "document" && documentId && userId) {
    await db.from("documents").update({ unlocked: true }).eq("id", documentId).eq("user_id", userId);
  }

  if (kind === "subscription" && session.subscription) {
    const sub =
      typeof session.subscription === "string"
        ? await getStripe().subscriptions.retrieve(session.subscription)
        : session.subscription;
    await syncSubscription(sub);
    if (sub.status === "trialing" && userId) await oneTrialPerCard(sub, userId);
    await db.from("purchases").upsert(
      { user_id: userId, document_id: documentId, kind, stripe_session_id: session.id, amount: session.amount_total, currency: session.currency },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    );
  }

  if (kind === "topup" && userId) {
    // The ledger row is unique per Checkout Session, so a webhook retry can't add the pack twice.
    const credits = Number(session.metadata?.credits) || TOPUP.credits;
    const { error } = await db
      .from("credit_events")
      .insert({ subject: await topupSubject(userId), kind: "topup", topup_delta: credits, stripe_session_id: session.id });
    if (error && error.code !== "23505") throw error;
    await db.from("purchases").upsert(
      { user_id: userId, document_id: documentId, kind, stripe_session_id: session.id, amount: session.amount_total, currency: session.currency },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    );
  }

  // Back on a document: spend what's now available on its locked reels.
  if (documentId && userId) {
    const { data: doc } = await db
      .from("documents")
      .select(DOCUMENT_COLUMNS)
      .eq("id", documentId)
      .eq("user_id", userId)
      .maybeSingle<DocumentRow>();
    if (doc?.reel_count) {
      const { data: profile } = await db.from("profiles").select("*").eq("id", userId).maybeSingle<Profile>();
      await unlockWithCredits(doc, entitlementFor(withStoredView(profile ?? null)));
    }
  }
  return { fulfilled: true, kind, documentId };
}

/**
 * One free trial per payment card, across accounts. A new account (new email, new Stripe customer) used to get a new
 * trial with the same card, again and again, including an empty prepaid card that passes Stripe's $0 card check but
 * can never pay. The card's fingerprint (the same for the same card number, whoever adds it) is recorded with the
 * first account that trialled with it; a second account trialling with it has its trial ended on the spot, so the first
 * week is charged now - and if the card can't pay, the subscription isn't paid and the account gets nothing.
 */
async function oneTrialPerCard(sub: Stripe.Subscription, userId: string) {
  const stripe = getStripe();
  let fingerprint: string | null | undefined = null;
  try {
    const ref = sub.default_payment_method;
    let pm = typeof ref === "string" ? await stripe.paymentMethods.retrieve(ref) : ref;
    if (!pm) {
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      const c = await stripe.customers.retrieve(customerId, { expand: ["invoice_settings.default_payment_method"] });
      const def = "deleted" in c && c.deleted ? null : c.invoice_settings?.default_payment_method;
      pm = typeof def === "string" ? await stripe.paymentMethods.retrieve(def) : (def ?? null);
    }
    fingerprint = pm?.card?.fingerprint;
  } catch (err) {
    console.error("[stripe] trial card check failed", sub.id, err);
    return;
  }
  // Not a card (a wallet or bank method Stripe gives no fingerprint for): nothing to compare.
  if (!fingerprint) return;
  const db = adminClient();
  const { error } = await db.from("trial_cards").insert({ fingerprint, user_id: userId, subscription_id: sub.id });
  if (!error) return;
  if (error.code !== "23505") {
    console.error("[stripe] trial card not saved", error);
    return;
  }
  const { data: first } = await db.from("trial_cards").select("user_id").eq("fingerprint", fingerprint).maybeSingle<{ user_id: string }>();
  if (!first || first.user_id === userId) return;
  console.warn("[stripe] second trial on the same card: ending the trial now", sub.id);
  const ended = await stripe.subscriptions.update(sub.id, { trial_end: "now", proration_behavior: "none" });
  await syncSubscription(ended);
}

/**
 * The billing portal setup used for switching plans (never the account's default one, which only cancels and updates
 * cards). Upgrades take effect at once and charge the difference for the rest of the period straight away, and the
 * switch only happens once that payment goes through. Downgrades (a cheaper plan, or yearly to weekly) wait until the
 * end of the period already paid for. Switching ends a free trial (the new plan is charged then). Nothing is ever
 * refunded or credited back: cancelling stops renewal at the end of the period.
 * Made once and found again by its metadata; refreshed when the plans or prices change (PLAN_SWITCH_VERSION).
 */
const PLAN_SWITCH = "unspool_plan_switch";
const PLAN_SWITCH_VERSION = "1";
let planSwitch: Promise<string> | null = null;
export function planSwitchConfiguration(origin: string): Promise<string> {
  planSwitch ??= (async () => {
    const stripe = getStripe();
    // Every paid plan, weekly and yearly (missing prices are created, as checkout would).
    const ids = await Promise.all(PAID_TIERS.flatMap((t) => (["week", "year"] as const).map((b) => priceIdFor(t, b))));
    const byProduct = new Map<string, string[]>();
    for (const id of ids) {
      const price = await stripe.prices.retrieve(id);
      const product = typeof price.product === "string" ? price.product : price.product.id;
      byProduct.set(product, [...(byProduct.get(product) ?? []), id]);
    }
    const params = {
      name: "Unspool plan switch",
      business_profile: { privacy_policy_url: `${origin}/privacy`, terms_of_service_url: `${origin}/terms` },
      features: {
        subscription_update: {
          enabled: true,
          default_allowed_updates: ["price" as const],
          products: [...byProduct].map(([product, prices]) => ({ product, prices })),
          proration_behavior: "always_invoice" as const,
          schedule_at_period_end: { conditions: [{ type: "decreasing_item_amount" as const }, { type: "shortening_interval" as const }] },
          trial_update_behavior: "end_trial" as const,
          // (No "restrictions": Stripe rejects that field on this account's API version. Someone with a failed payment
          // isn't sent here anyway: they're free until it's paid, and checkout sends them to fix their card.)
        },
        subscription_cancel: { enabled: true, mode: "at_period_end" as const, proration_behavior: "none" as const },
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
      },
      metadata: { purpose: PLAN_SWITCH, version: PLAN_SWITCH_VERSION, prices: ids.join(",").slice(0, 490) },
    };
    const list = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
    const found = list.data.find((c) => c.metadata?.purpose === PLAN_SWITCH);
    if (found) {
      if (found.metadata?.version === PLAN_SWITCH_VERSION && found.metadata?.prices === params.metadata.prices) return found.id;
      return (await stripe.billingPortal.configurations.update(found.id, params)).id;
    }
    return (await stripe.billingPortal.configurations.create(params)).id;
  })().catch((err) => {
    planSwitch = null;
    throw err;
  });
  return planSwitch;
}
