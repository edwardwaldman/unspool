import "server-only";
import Stripe from "stripe";
import { entitlementFor, unlockWithCredits } from "./credits";
import { DOCUMENT_COLUMNS, type DocumentRow } from "./db-types";
import { BILLING_INTERVAL, CURRENCY, FIRST_PAYMENT_BONUS, isTier, PAID_TIERS, PLANS, priceFor, TIERS, TOPUP, type Billing, type Tier } from "./plans";
import { adminClient } from "./supabase/admin";
import { thankForInvoice, thankForTopup } from "./thank-you";
import { trialNotices } from "./trial-notice";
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
      if (!("deleted" in c && c.deleted)) {
        await syncCustomerEmail(profile.id, profile.stripe_customer_id, c);
        return profile.stripe_customer_id;
      }
    } catch (err) {
      if ((err as { code?: string }).code !== "resource_missing") throw err;
    }
  }
  const address = email ?? profile.email ?? undefined;
  const customer = await getStripe().customers.create({
    email: address,
    metadata: { user_id: profile.id, ...(address ? { account_email: address } : {}) },
  });
  await adminClient().from("profiles").update({ stripe_customer_id: customer.id }).eq("id", profile.id);
  return customer.id;
}

/**
 * What to change on a Stripe customer so it follows the account's email (null: nothing). Checkout shows the customer's
 * email locked and Stripe sends its receipts there, and an email change in Manage account never reached it. The
 * customer's email follows the account's unless it was changed in the billing portal since we last set it: the account
 * email last seen is kept in the customer's metadata (account_email). Customers from before this have none: theirs follows.
 */
export function customerEmailUpdate(
  c: { email?: string | null; metadata?: Record<string, string> | null },
  accountEmail: string | null | undefined,
): { email?: string; metadata: { account_email: string } } | null {
  const email = accountEmail?.trim();
  if (!email) return null;
  const same = (a?: string | null, b?: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  const seen = c.metadata?.account_email;
  if (seen && same(seen, email)) return null;
  const follows = !seen || !c.email || same(c.email, seen);
  return follows && !same(c.email, email) ? { email, metadata: { account_email: email } } : { metadata: { account_email: email } };
}

/**
 * Keep the account's Stripe customer on the account's current email: Supabase Auth's own, not a sign-in token's,
 * which can be an hour old. Called at checkout and after every email-link sign-in (an email change ends with one).
 * Never throws.
 */
export async function syncCustomerEmail(userId: string, customerId?: string | null, known?: Stripe.Customer | Stripe.DeletedCustomer): Promise<void> {
  try {
    if (!stripeConfigured() || !userId) return;
    const db = adminClient();
    let id = customerId ?? null;
    if (!id) {
      const { data } = await db.from("profiles").select("stripe_customer_id").eq("id", userId).maybeSingle<{ stripe_customer_id: string | null }>();
      id = data?.stripe_customer_id ?? null;
    }
    if (!id) return;
    const { data: auth } = await db.auth.admin.getUserById(userId);
    const c = known ?? (await getStripe().customers.retrieve(id));
    if ("deleted" in c && c.deleted) return;
    // Only a customer this app made for this account (ensureCustomer has always tagged it with metadata.user_id). One
    // that reached the profile another way, such as the customer Stripe made for someone else who paid the plan, keeps
    // its own email.
    if (c.metadata?.user_id !== userId) return;
    const update = customerEmailUpdate(c, auth?.user?.email);
    if (update) await getStripe().customers.update(id, update);
  } catch (err) {
    console.error("[stripe] couldn't update the customer's email", err);
  }
}

function periodEnd(sub: Stripe.Subscription): string | null {
  const ends = sub.items.data.map((i) => i.current_period_end).filter(Boolean);
  return ends.length ? new Date(Math.max(...ends) * 1000).toISOString() : null;
}

/**
 * The owner panel's "next payment" for one subscription, read live from Stripe: when the next charge is due (the end of
 * the trial while trialing, else the end of the period), how much, and whether it is set to cancel instead. Null when
 * the subscription can't be read.
 */
export async function nextCharge(subscriptionId: string): Promise<{ at: string | null; cents: number | null; currency: string; cancels: boolean; trial: boolean; started: string | null; canceledAt: string | null; why: string | null } | null> {
  try {
    const sub = await getStripe().subscriptions.retrieve(subscriptionId);
    const trial = sub.status === "trialing";
    const at = trial && sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : periodEnd(sub);
    const cents = sub.items.data.reduce((n, i) => n + (i.price.unit_amount ?? 0) * (i.quantity ?? 1), 0);
    return { at, cents: cents || null, currency: sub.currency ?? "usd", cancels: Boolean(sub.cancel_at_period_end || sub.cancel_at), trial,
      // When they signed up and when they pressed cancel, so the owner panel can say how soon they cancelled.
      started: sub.start_date ? new Date(sub.start_date * 1000).toISOString() : null,
      canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000).toISOString() : null,
      // What they picked (and typed) when Stripe asked why they were cancelling.
      why: [CANCEL_WHY[sub.cancellation_details?.feedback ?? ""], sub.cancellation_details?.comment?.trim() ? `"${sub.cancellation_details.comment.trim().slice(0, 300)}"` : ""].filter(Boolean).join(": ") || null };
  } catch {
    return null;
  }
}

const CANCEL_WHY: Record<string, string> = {
  too_expensive: "Too expensive",
  unused: "Not using it enough",
  low_quality: "Quality wasn't good enough",
  missing_features: "Missing features",
  too_complex: "Too complicated",
  switched_service: "Switched to something else",
  customer_service: "Customer service",
  other: "Other",
};

function periodStart(sub: Stripe.Subscription): string | null {
  const starts = sub.items.data.map((i) => i.current_period_start).filter(Boolean);
  return starts.length ? new Date(Math.max(...starts) * 1000).toISOString() : null;
}

const lookupKey = (tier: Exclude<Tier, "free">, billing: Billing, cents: number) => `unspool_${tier}_${cents}_${billing}`;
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
export async function priceIdFor(tier: Exclude<Tier, "free">, billing: Billing = "week", cents?: number): Promise<string> {
  const env = envFor(tier, billing);
  const stripe = getStripe();
  // An A/B test price (lib/experiments-shared.ts: Plus at $5.99/week) is its own price on the plan's usual product.
  const amount = cents ?? priceFor(tier, billing);
  const variant = amount !== priceFor(tier, billing);
  if (!variant && env && process.env[env]) {
    const fixed = process.env[env]!;
    await ensureTaxCode((await stripe.prices.retrieve(fixed)).product);
    return fixed;
  }
  const key = lookupKey(tier, billing, amount);
  const found = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) {
    await ensureTaxCode(found.data[0].product);
    return found.data[0].id;
  }
  let product: string | null = null;
  if (variant) {
    const base = await stripe.prices.retrieve(await priceIdFor(tier, billing));
    product = typeof base.product === "string" ? base.product : base.product.id;
  }
  const price = await stripe.prices.create({
    currency: CURRENCY,
    unit_amount: amount,
    recurring: { interval: billing },
    lookup_key: key,
    metadata: { tier, billing, ...(variant ? { experiment: "price_week" } : {}) },
    ...(product ? { product } : { product_data: { name: `Unspool ${PLANS[tier].name}${billing === "year" ? " (yearly)" : ""}`, metadata: { tier }, tax_code: TAX_CODE } }),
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

type SyncedProfile = { stripe_subscription_id: string | null; tier: string | null; plan: string | null; subscription_status: string | null; current_period_start: string | null; current_period_end?: string | null; billing_interval: string | null; allowance_override: number | null; allowance_period: string | null };

/**
 * A period Stripe has started but not charged for yet. At a renewal, and when a trial turns paid, the subscription
 * reads active with the new period about an hour before its invoice (a draft until then) is charged. That period used
 * to open at once: a new week's full allowance (1,200 credits on Ultra) to reserve reels with, kept after the charge
 * failed. Now the account stays on the period it had (its allowance, or the trial's limits) until the invoice is paid:
 * invoicePaid syncs again then, and the stale-subscription healer catches a missed event. True only for the same
 * subscription moving on from an active or trial period to a later one whose latest invoice is a draft or open with
 * money due; when the invoice can't be read, the new period opens as before.
 */
async function unpaidNewPeriod(sub: Stripe.Subscription, cur: SyncedProfile | null, start: string | null): Promise<boolean> {
  if (sub.status !== "active" || !start || !cur?.current_period_start) return false;
  if (cur.stripe_subscription_id !== sub.id || !["active", "trialing"].includes(cur.subscription_status ?? "")) return false;
  if (!(Date.parse(start) > Date.parse(cur.current_period_start))) return false;
  const ref = sub.latest_invoice;
  if (!ref) return false;
  try {
    const inv = typeof ref === "string" ? await getStripe().invoices.retrieve(ref) : ref;
    return (inv.status === "draft" || inv.status === "open") && inv.amount_due > 0;
  } catch (err) {
    console.error("[stripe] couldn't read the latest invoice; opening the new period", sub.id, err);
    return false;
  }
}

/**
 * A weekly plan upgraded part way through its week: Stripe charges only the difference for the days left, so the new
 * allowance is the old one plus the extra reels pro rata for those days (it used to be the higher plan's whole week
 * straight away: upgrade with a day left, use the full Ultra week, switch back down). Null keeps the plan's normal
 * allowance (a new period, a downgrade, a yearly plan, a trial).
 */
function upgradeAllowance(before: SyncedProfile | null, after: Record<string, unknown>, sub: Stripe.Subscription): { override: number | null; period: string | null } {
  const start = (after.current_period_start as string | null) ?? null;
  const end = (after.current_period_end as string | null) ?? null;
  const newTier = after.tier as Tier;
  const samePeriod = Boolean(before?.current_period_start && start && Date.parse(before.current_period_start) === Date.parse(start));
  // Still this period's earlier override (several upgrades in one week stack on it).
  const carried = samePeriod && before?.allowance_override != null && before.allowance_period && Date.parse(before.allowance_period) === Date.parse(start!) ? before.allowance_override : null;
  const wasPaid = before?.plan === "sub" && before?.subscription_status === "active" && before.tier && before.tier !== "free";
  const weekly = after.billing_interval === "week";
  if (!samePeriod || !weekly || sub.status !== "active" || !wasPaid || !start || !end) return { override: null, period: null };
  const oldTier = before!.tier as Tier;
  if (TIERS.indexOf(newTier) <= TIERS.indexOf(oldTier)) return { override: carried, period: carried == null ? null : start };
  const oldAllowance = carried ?? PLANS[oldTier].credits;
  const left = Math.min(1, Math.max(0, (Date.parse(end) - Date.now()) / (Date.parse(end) - Date.parse(start))));
  return { override: Math.round(oldAllowance + (PLANS[newTier].credits - oldAllowance) * left), period: start };
}

/**
 * Subscriptions whose paid (or trial) period ended a while ago with no update from Stripe: a webhook was missed (the
 * Dec 3 trial that converted while the endpoint still pointed at a redirecting address sat on "trial" for hours).
 * Re-read each from Stripe and sync it. Run daily by the cleanup cron; getViewer heals one account on its next visit.
 */
export async function reconcileStaleSubscriptions(limit = 100): Promise<number> {
  const { data } = await adminClient()
    .from("profiles")
    .select("stripe_subscription_id")
    .eq("plan", "sub")
    .not("stripe_subscription_id", "is", null)
    .lt("current_period_end", new Date(Date.now() - 15 * 60_000).toISOString())
    .limit(limit);
  let fixed = 0;
  for (const row of data ?? []) {
    try {
      await syncSubscription(await getStripe().subscriptions.retrieve(row.stripe_subscription_id as string));
      fixed++;
    } catch (err) {
      console.error("[stripe] reconcile failed", row.stripe_subscription_id, err);
    }
  }
  return fixed;
}

/** Mirror a Stripe subscription onto the user's profile: status, tier and current period. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const { active, update } = subscriptionProfile(sub);
  const db = adminClient();
  const userId = sub.metadata?.user_id;
  const q = db.from("profiles").select("stripe_subscription_id,tier,plan,subscription_status,current_period_start,current_period_end,billing_interval,allowance_override,allowance_period");
  const { data: cur } = await (userId ? q.eq("id", userId) : q.eq("stripe_customer_id", customerId)).maybeSingle<SyncedProfile>();
  // A late or retried event for an old, ended subscription must not downgrade the account's newer one.
  if (!active && cur?.stripe_subscription_id && cur.stripe_subscription_id !== sub.id) {
    if (userId) await trialNotices(sub, userId); // still call off its trial reminder, if one is waiting
    return;
  }
  // A second trial on one account (several trial checkouts opened before any finished) is charged now instead.
  if (sub.status === "trialing" && userId && (await guardTrial(sub, userId))) return;
  const sameSub = !cur?.stripe_subscription_id || cur.stripe_subscription_id === sub.id;
  const { override, period } = sameSub ? upgradeAllowance(cur, update, sub) : { override: null, period: null };
  Object.assign(update, { allowance_override: override, allowance_period: period });
  // The new period isn't paid for yet: the account keeps the one it had (and a trial its trial limits) until it is.
  // The interval too: the period's length comes from it, so a yearly plan switching to weekly at its renewal stays on
  // its last yearly week, not on a "week" that began a year ago.
  if (cur && (await unpaidNewPeriod(sub, cur, update.current_period_start as string | null))) {
    console.warn("[stripe] new period not paid yet; keeping the current one", sub.id);
    Object.assign(update, {
      current_period_start: cur.current_period_start,
      current_period_end: cur.current_period_end ?? null,
      subscription_status: cur.subscription_status,
      billing_interval: cur.billing_interval,
      allowance_override: cur.allowance_override,
      allowance_period: cur.allowance_period,
    });
  }
  if (userId) await db.from("profiles").update({ ...update, stripe_customer_id: customerId }).eq("id", userId);
  else await db.from("profiles").update(update).eq("stripe_customer_id", customerId);
  // The trial emails: a confirmation and a reminder before the first charge, or calling the reminder off.
  if (userId && (sub.trial_end || sub.status === "trialing")) await trialNotices(sub, userId);
  // For the A/B results: a trial called off before it turned paid (cancelled in the portal, or ended unpaid).
  if (userId && sub.trial_end && sub.trial_end * 1000 > Date.now() - 60_000 && (sub.cancel_at_period_end || sub.cancel_at || sub.status === "canceled")) {
    await logBillingEvent({ user_id: userId, event: "trial_cancelled", ref: `trial_cancel:${sub.id}` });
  }
}

/** One row of public.billing_events (A/B results). `ref` makes a retried webhook a no-op. Never throws. */
export async function logBillingEvent(row: { user_id: string; event: "paid" | "trial_cancelled" | "checkout_started"; amount?: number; currency?: string | null; ref?: string | null }) {
  try {
    const { error } = await adminClient().from("billing_events").insert({ amount: 0, ...row });
    if (error && error.code !== "23505") console.error("[stripe] billing event failed", row.event, error);
  } catch (err) {
    console.error("[stripe] billing event failed", row.event, err);
  }
}

/**
 * The trial rules, checked whenever a trialing subscription is synced (webhook or checkout return, whichever comes
 * first): one trial per account and one per card. A trial that breaks either is ended on the spot, so the first week
 * is charged now (and gets nothing if the card can't pay). True when it ended the trial (the caller stops: the change
 * comes back as its own update). It used to run only at checkout return, fail open when the card couldn't be looked up,
 * and let any non-card method through.
 */
async function guardTrial(sub: Stripe.Subscription, userId: string): Promise<boolean> {
  const db = adminClient();
  const end = async (why: string) => {
    console.warn(`[stripe] ending trial now (${why})`, sub.id);
    await getStripe().subscriptions.update(sub.id, { trial_end: "now", proration_behavior: "none" });
    return true;
  };
  const { error: acctErr } = await db.from("trial_users").insert({ user_id: userId, subscription_id: sub.id });
  if (acctErr) {
    if (acctErr.code !== "23505") return end("trial check failed");
    const { data: first } = await db.from("trial_users").select("subscription_id").eq("user_id", userId).maybeSingle<{ subscription_id: string }>();
    if (!first || first.subscription_id !== sub.id) return end("second trial on this account");
  }
  const card = await cardFingerprint(sub);
  if (card === undefined) return end("couldn't check the card");
  // Nothing to fingerprint (no Cash App buyer ID yet, or another method): the trial runs, and one per account still
  // holds. Checkout offers Cash App Pay as well as cards, and ending those trials on the spot charged people the
  // moment they started a "free" trial.
  if (!card) return false;
  const { error } = await db.from("trial_cards").insert({ fingerprint: card, user_id: userId, subscription_id: sub.id });
  if (!error) return false;
  if (error.code !== "23505") return end("card check failed");
  const { data: first } = await db.from("trial_cards").select("user_id").eq("fingerprint", card).maybeSingle<{ user_id: string }>();
  return !first || first.user_id !== userId ? end("second trial on this card") : false;
}

/**
 * What identifies the payer across accounts: the card's fingerprint, or Cash App's buyer ID for Cash App Pay (kept in
 * the same one-trial table, prefixed). Null when there's neither, undefined when it couldn't be looked up.
 */
async function cardFingerprint(sub: Stripe.Subscription, tries = 2): Promise<string | null | undefined> {
  const stripe = getStripe();
  try {
    const ref = sub.default_payment_method;
    let pm = typeof ref === "string" ? await stripe.paymentMethods.retrieve(ref) : ref;
    if (!pm) {
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      const c = await stripe.customers.retrieve(customerId, { expand: ["invoice_settings.default_payment_method"] });
      const def = "deleted" in c && c.deleted ? null : c.invoice_settings?.default_payment_method;
      pm = typeof def === "string" ? await stripe.paymentMethods.retrieve(def) : (def ?? null);
    }
    if (pm?.card?.fingerprint) return pm.card.fingerprint;
    return pm?.cashapp?.buyer_id ? `cashapp:${pm.cashapp.buyer_id}` : null;
  } catch (err) {
    // One more try before failing closed: a blip at Stripe mustn't end someone's honest trial.
    if (tries > 1) return cardFingerprint(sub, tries - 1);
    console.error("[stripe] trial card check failed", sub.id, err);
    return undefined;
  }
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
    // The free sample (a no-card Ultra trial): the document it was started from gets Ultra's longer reels and priority
    // for the reels it unlocks (later reels check the plan again when they're made, so they go back to free).
    if (sub.status === "trialing" && documentId && userId) {
      await db.from("documents").update({ long_reels: true, priority: true }).eq("id", documentId).eq("user_id", userId);
    }
    await db.from("purchases").upsert(
      { user_id: userId, document_id: documentId, kind, stripe_session_id: session.id, amount: session.amount_total, currency: session.currency },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    );
    // Paid at checkout (no trial): the thank-you, from the subscription's first invoice. invoice.paid sends it too; it
    // goes once. A trial's $0 invoice is skipped: its thank-you comes with the first charge.
    const invoiceId = typeof session.invoice === "string" ? session.invoice : session.invoice?.id;
    if (invoiceId && (session.amount_total ?? 0) > 0) {
      await getStripe()
        .invoices.retrieve(invoiceId)
        .then((inv) => invoicePaid(inv))
        .catch((err) => console.error("[stripe] thank-you from checkout failed", session.id, err));
    }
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
    await thankForTopup(userId, session.id, credits);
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
 * A subscription invoice was paid: send the thank-you if this payment earns one (the subscription's first charge, or a
 * charged plan change; never a renewal). Throws when the email failed to send, so Stripe retries the event.
 */
export async function invoicePaid(inv: Stripe.Invoice) {
  if (!(inv.amount_paid > 0)) return;
  const ref = inv.parent?.subscription_details?.subscription;
  const subId = typeof ref === "string" ? ref : ref?.id;
  if (!subId || !["subscription_create", "subscription_cycle", "subscription_update"].includes(inv.billing_reason ?? "")) return;
  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(subId);
  // Paid: a new period held back until now (syncSubscription, unpaidNewPeriod) opens with the money in.
  await syncSubscription(sub);
  let userId = sub.metadata?.user_id || null;
  if (!userId) {
    const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    const { data } = await adminClient().from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle<{ id: string }>();
    userId = data?.id ?? null;
  }
  if (!userId) return;
  // For the A/B results (revenue per arm): every subscription payment, once per invoice.
  await logBillingEvent({ user_id: userId, event: "paid", amount: inv.amount_paid, currency: inv.currency, ref: `inv:${inv.id}` });
  // First payment: no earlier invoice on this subscription took money (a trial's $0 invoice doesn't count).
  const paid = await stripe.invoices.list({ subscription: subId, status: "paid", limit: 20 });
  const earlier = paid.has_more || paid.data.some((i) => i.id !== inv.id && i.amount_paid > 0 && i.created <= inv.created);
  // The first-payment bonus, once per account (the ledger's one-row-per-key index makes a retry a no-op).
  if (!earlier) {
    const { error: bonusErr } = await adminClient()
      .from("credit_events")
      .insert({ subject: await topupSubject(userId), kind: "topup", topup_delta: FIRST_PAYMENT_BONUS.credits, stripe_session_id: `bonus:${userId}` });
    if (bonusErr && bonusErr.code !== "23505") console.error("[stripe] first-payment bonus failed", inv.id, bonusErr);
  }
  const result = await thankForInvoice(inv, sub, tierForPrice(sub.items.data[0]?.price), userId, !earlier);
  if (result === "failed") throw new Error(`thank-you email for ${inv.id} failed`);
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

/**
 * Cancelling in either portal asks why (owner's call, Dec 13 2026): Stripe shows these choices plus an optional comment,
 * and saves the answer on the subscription (cancellation_details), which the owner panel shows.
 */
const CANCEL_REASON = {
  enabled: true,
  options: ["too_expensive", "unused", "low_quality", "missing_features", "too_complex", "switched_service", "customer_service", "other"] as ("too_expensive" | "unused" | "low_quality" | "missing_features" | "too_complex" | "switched_service" | "customer_service" | "other")[],
};
const PLAN_SWITCH_VERSION = "3";
let planSwitch: Promise<string> | null = null;
export function planSwitchConfiguration(origin: string): Promise<string> {
  planSwitch ??= (async () => {
    const stripe = getStripe();
    // Every paid plan, weekly and yearly (missing prices are created, as checkout would). Not Plus's A/B test price:
    // Stripe allows one price per billing interval per product here, and listing it beside Plus's own weekly price
    // made every plan switch fail ("its price must have unique billing intervals", Dec 16 2026). Someone already on the
    // test price can still switch away from it; switching onto Plus weekly lands on the standard price.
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
        subscription_cancel: { enabled: true, mode: "at_period_end" as const, proration_behavior: "none" as const, cancellation_reason: CANCEL_REASON },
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

/**
 * A payment was refunded or disputed: what it paid for stops. A subscription payment cancels the subscription at once
 * (the account goes back to free through the usual sync); a top-up takes its credits back off the balance. Refunds and
 * chargebacks used to leave access and credits in place, so pay, use, then dispute was free.
 *
 * `previouslyRefunded`: how much of the charge had been refunded before this refund (the charge.refunded event's
 * previous_attributes.amount_refunded), so a second partial refund takes back its own share of a top-up.
 */
export async function revokePayment(charge: Stripe.Charge, why: "refund" | "dispute", opts: { previouslyRefunded?: number | null } = {}) {
  const stripe = getStripe();
  const db = adminClient();
  const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  // A top-up: its Checkout Session (mode payment) names the pack.
  if (pi) {
    const sessions = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 }).catch(() => null);
    const session = sessions?.data[0];
    if (session?.metadata?.kind === "topup") {
      const userId = session.metadata.user_id ?? session.client_reference_id;
      const credits = Number(session.metadata.credits) || 0;
      // A partial refund takes back that share of the pack (rounded up), a dispute the whole pack.
      const share = why === "dispute" || !charge.amount ? 1 : Math.min(1, (charge.amount_refunded ?? 0) / charge.amount);
      // What earlier refunds of this charge already took back. A second partial refund used to take back nothing (its
      // ledger key was the first one's), and a dispute after a partial refund took the whole pack again.
      let taken = 0;
      if (why === "refund") {
        const before = charge.amount ? Math.min(1, Math.max(0, opts.previouslyRefunded ?? 0) / charge.amount) : 0;
        taken = Math.ceil(credits * before);
        // A dispute already took back the whole pack, less the refunds handled before it. A disputed charge can't be
        // refunded, so a refund handled after the dispute (its delivery retried late) has nothing left to take.
        const { data: disputed } = await db.from("credit_events").select("id").eq("kind", "topup").eq("stripe_session_id", `${session.id}:dispute`).maybeSingle();
        if (disputed) return;
      } else {
        const { data: prior } = await db.from("credit_events").select("topup_delta").eq("kind", "topup").like("stripe_session_id", `${session.id.replace(/[\\%_]/g, "\\$&")}:refund%`);
        taken = -(prior ?? []).reduce((n, r) => n + Math.min(0, Number((r as { topup_delta?: unknown }).topup_delta) || 0), 0);
      }
      const back = Math.max(0, Math.ceil(credits * share) - taken);
      // The first refund keeps its key (a retried event stays a no-op); a later partial refund is keyed by the running
      // refunded amount, so each one is taken back once, in whatever order the events come.
      const key = why === "refund" && taken > 0 ? `${session.id}:refund:${charge.amount_refunded ?? 0}` : `${session.id}:${why}`;
      if (userId && back > 0) {
        const { error } = await db
          .from("credit_events")
          .insert({ subject: await topupSubject(userId), kind: "topup", topup_delta: -back, stripe_session_id: key });
        if (error && error.code !== "23505") console.error("[stripe] couldn't take back top-up credits", error);
      }
      return;
    }
  }
  // The first-payment bonus goes back with the payment that earned it (also when the subscription has ended since).
  await takeBackBonus(charge, why);
  // A subscription payment: end the subscription now.
  const invoiceId = (charge as unknown as { invoice?: string | { id: string } | null }).invoice;
  const invId = typeof invoiceId === "string" ? invoiceId : invoiceId?.id;
  let subId: string | null = null;
  if (invId) {
    const inv = await stripe.invoices.retrieve(invId).catch(() => null);
    const raw = (inv as unknown as { subscription?: string | { id: string } | null; parent?: { subscription_details?: { subscription?: string | { id: string } } } } | null) ?? null;
    const ref = raw?.subscription ?? raw?.parent?.subscription_details?.subscription ?? null;
    subId = typeof ref === "string" ? ref : ref?.id ?? null;
  }
  if (!subId) {
    const customerId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id;
    if (!customerId) return;
    const { data: p } = await db.from("profiles").select("stripe_subscription_id").eq("stripe_customer_id", customerId).maybeSingle<{ stripe_subscription_id: string | null }>();
    subId = p?.stripe_subscription_id ?? null;
  }
  if (!subId) return;
  const sub = await stripe.subscriptions.retrieve(subId).catch(() => null);
  if (!sub || sub.status === "canceled") return;
  console.warn(`[stripe] ${why}: cancelling subscription`, subId);
  const ended = await stripe.subscriptions.cancel(subId, { prorate: false, invoice_now: false });
  await syncSubscription(ended);
}

/**
 * The first-payment bonus (top-up credits given with an account's first plan payment, invoicePaid) is taken back when
 * that payment is refunded or disputed: pay, get the bonus, then take the money back used to keep the bonus. Only the
 * payment that earned it: the bonus is written once that charge is paid, so a charge made after the bonus was given (a
 * renewal) leaves it. Once per account (the ledger's one-row-per-key index).
 */
async function takeBackBonus(charge: Stripe.Charge, why: "refund" | "dispute") {
  const customerId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id;
  if (!customerId) return;
  const db = adminClient();
  const { data: p } = await db.from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle<{ id: string }>();
  if (!p) return;
  const { data: bonus } = await db
    .from("credit_events")
    .select("subject,topup_delta,created_at")
    .eq("kind", "topup")
    .eq("stripe_session_id", `bonus:${p.id}`)
    .maybeSingle<{ subject: string; topup_delta: number; created_at: string }>();
  if (!bonus || !(bonus.topup_delta > 0)) return;
  // Ten minutes' slack for the two clocks; renewals come a week or more after the bonus.
  if (Date.parse(bonus.created_at) < charge.created * 1000 - 10 * 60e3) return;
  console.warn(`[stripe] ${why}: taking back the first-payment bonus`, charge.id);
  const { error } = await db.from("credit_events").insert({ subject: bonus.subject, kind: "topup", topup_delta: -bonus.topup_delta, stripe_session_id: `bonus:${p.id}:revoked` });
  if (error && error.code !== "23505") console.error("[stripe] couldn't take back the first-payment bonus", error);
}

/**
 * The portal behind "Manage subscription" / "Billing and receipts": pinned in code (cards, invoices, cancel at the
 * end of the period; no plan changes, which go through the plan-switch portal with its own rules). It used to open the
 * dashboard's default setup, which can be changed by anyone with dashboard access and allowed whatever it allowed.
 */
const MANAGE = "unspool_manage";
const MANAGE_VERSION = "2";
let manage: Promise<string> | null = null;
export function manageConfiguration(origin: string): Promise<string> {
  manage ??= (async () => {
    const stripe = getStripe();
    const params = {
      name: "Unspool manage billing",
      business_profile: { privacy_policy_url: `${origin}/privacy`, terms_of_service_url: `${origin}/terms` },
      features: {
        subscription_update: { enabled: false },
        subscription_cancel: { enabled: true, mode: "at_period_end" as const, proration_behavior: "none" as const, cancellation_reason: CANCEL_REASON },
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
        customer_update: { enabled: true, allowed_updates: ["email" as const, "address" as const, "tax_id" as const] },
      },
      metadata: { purpose: MANAGE, version: MANAGE_VERSION },
    };
    const list = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
    const found = list.data.find((c) => c.metadata?.purpose === MANAGE);
    if (found) return found.metadata?.version === MANAGE_VERSION ? found.id : (await stripe.billingPortal.configurations.update(found.id, params)).id;
    return (await stripe.billingPortal.configurations.create(params)).id;
  })().catch((err) => {
    manage = null;
    throw err;
  });
  return manage;
}
