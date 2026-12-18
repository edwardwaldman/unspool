import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type Stripe from "stripe";
import { siteUrl } from "./config";
import { tierOf } from "./credits";
import { resolveExperiments } from "./experiments";
import { isVariant, plusWeekCents, type Variant } from "./experiments-shared";
import { isOwnerEmail } from "./owner";
import { CODE_BYTES, firstNameFrom, isParentCode, maskEmail, PARENT_LINK_DAYS, type ParentKind } from "./parent-pay-shared";
import { DEAL, dealActive, TRIAL } from "./plans";
import { claimRate } from "./rate";
import { fulfillCheckout, getStripe, priceIdFor, stripeConfigured, wrongStripeAccount } from "./stripe";
import { adminClient } from "./supabase/admin";
import type { Profile, Viewer } from "./viewer";

// "Ask a parent to pay" (owner's switch, off by default): a student without a card answers "No card" when they back
// out of checkout and gets a link to send to a parent, who pays on their own phone. The link opens /pay/<code>, which
// says what Unspool is, what's being bought and the price for this student; its button opens a Stripe Checkout that
// subscribes the STUDENT's account (their id in the session and subscription metadata, the same fields the student's
// own checkout sets), so the webhook's usual path (lib/stripe.ts fulfillCheckout, syncSubscription) attaches it.
// The payer types their own email at Stripe; Unspool never asks for it, keeps it or writes to it.
//
// Links: 144 random bits, only their SHA-256 kept (public.parent_pay_links), 7 days, spent once paid, rate limited,
// and they show the student only by first name (or a masked email).

/** The owner's switch: public.app_settings.parent_pay_enabled. A failed read, or the column not there yet, is off. */
export async function parentPayEnabled(): Promise<boolean> {
  try {
    const { data, error } = await adminClient().from("app_settings").select("parent_pay_enabled").eq("id", true).maybeSingle<{ parent_pay_enabled: boolean | null }>();
    return !error && data?.parent_pay_enabled === true;
  } catch {
    return false;
  }
}

export const newParentCode = () => randomBytes(CODE_BYTES).toString("base64url");
export const hashParentCode = (code: string) => createHash("sha256").update(`unspool-parent-pay:${code}`).digest("hex");

export type ParentLink = {
  id: string;
  user_id: string;
  shown_name: string;
  kind: ParentKind;
  price_week: string | null;
  expires_at: string;
  opened_at: string | null;
  checkout_session_id: string | null;
  paid_at: string | null;
};
const LINK_COLUMNS = "id,user_id,shown_name,kind,price_week,expires_at,opened_at,checkout_session_id,paid_at";
/** What a payer buys: weekly Plus (after the free trial, when that's the checkout the student left). */
const TIER = "plus" as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Fail = { ok: false; status: number; error: string; code: string };

/** The name the payer sees: the sign-in provider's first name, else a masked email. Never the address itself. */
async function shownNameFor(userId: string, fallbackEmail: string | null): Promise<string> {
  try {
    const { data } = await adminClient().auth.admin.getUserById(userId);
    return firstNameFrom(data?.user?.user_metadata) ?? maskEmail(data?.user?.email ?? fallbackEmail);
  } catch {
    return maskEmail(fallbackEmail);
  }
}

/** A new link for the signed-in student. `kind` is the checkout they backed out of (the parent's mirrors it). */
export async function createParentLink(viewer: Viewer, kind: ParentKind, origin: string): Promise<{ ok: true; url: string; shownName: string; expiresAt: string } | Fail> {
  if (!(await parentPayEnabled())) return { ok: false, status: 404, error: "This isn't available.", code: "off" };
  if (!viewer.userId || !viewer.profile) return { ok: false, status: 401, error: "Sign in to continue.", code: "auth" };
  if (tierOf(viewer.profile) !== "free") return { ok: false, status: 409, error: "You already have a plan.", code: "has_plan" };
  // A handful a day is plenty (one per parent); each link stays valid for its 7 days.
  if ((await claimRate(`parentpay:new:${viewer.userId}`, 6, 86400)) !== true) return { ok: false, status: 429, error: "That's a lot of links today. Send one you already made.", code: "rate" };
  if (await failingPlan(viewer.profile)) return { ok: false, status: 409, error: "Your plan has a payment due. Update the card in Profile, Manage subscription.", code: "has_plan" };
  // The price arm read exactly as checkout reads it (and kept on the account the same way), for the payer's page.
  const { variants } = await resolveExperiments(viewer);
  const shownName = await shownNameFor(viewer.userId, viewer.realEmail ?? viewer.email ?? viewer.profile.email);
  const code = newParentCode();
  const expiresAt = new Date(Date.now() + PARENT_LINK_DAYS * 864e5).toISOString();
  const { error } = await adminClient()
    .from("parent_pay_links")
    .insert({ code_hash: hashParentCode(code), user_id: viewer.userId, shown_name: shownName, kind, price_week: variants.price_week, expires_at: expiresAt });
  if (error) {
    console.error("[parent-pay] link insert failed", error.code, error.message);
    return { ok: false, status: 503, error: "Couldn't make a link. Try again in a minute.", code: "failed" };
  }
  return { ok: true, url: `${siteUrl(origin)}/pay/${code}`, shownName, expiresAt };
}

/** The link a code opens, or null (bad format, unknown). */
export async function loadParentLink(code: string): Promise<ParentLink | null> {
  if (!isParentCode(code)) return null;
  const { data, error } = await adminClient().from("parent_pay_links").select(LINK_COLUMNS).eq("code_hash", hashParentCode(code)).maybeSingle<ParentLink>();
  if (error) console.error("[parent-pay] link read failed", error.code, error.message);
  return data ?? null;
}

export function linkStatus(link: Pick<ParentLink, "paid_at" | "expires_at">, now = Date.now()): "ok" | "paid" | "expired" {
  if (link.paid_at) return "paid";
  return now >= Date.parse(link.expires_at) ? "expired" : "ok";
}

async function loadStudent(userId: string): Promise<Profile | null> {
  const { data } = await adminClient().from("profiles").select("*").eq("id", userId).maybeSingle<Profile>();
  return data ?? null;
}

/**
 * A plan whose renewal couldn't be paid (past due, unpaid): the account counts as free until it is, but the
 * subscription is still there and Stripe keeps retrying it. The student's own checkout sends them to fix the card
 * rather than start a second subscription beside it (app/api/checkout/route.ts), so a payer isn't offered one either:
 * both could end up charging.
 */
export async function failingPlan(student: Pick<Profile, "stripe_subscription_id" | "subscription_status">): Promise<boolean> {
  if (student.subscription_status === "past_due" || student.subscription_status === "unpaid") return true;
  if (!student.stripe_subscription_id || !stripeConfigured()) return false;
  const sub = await getStripe()
    .subscriptions.retrieve(student.stripe_subscription_id)
    .catch(() => null);
  return sub?.status === "past_due" || sub?.status === "unpaid";
}

/**
 * The student's price_week arm, from the same function checkout uses (lib/experiments.ts resolveExperiments), asked
 * about the student rather than whoever opened the link: the arm kept on their account (else the one they had when the
 * link was made) is theirs, and the payer's own browser never picks one or has one saved onto the account. A test
 * that's off, ended or forced comes out exactly as it does at checkout.
 */
export async function studentArm(link: Pick<ParentLink, "price_week">, student: Pick<Profile, "id" | "email" | "experiments">): Promise<Variant> {
  const stored = (student.experiments as Record<string, unknown> | null | undefined)?.price_week;
  const arm = isVariant(stored) ? stored : isVariant(link.price_week) ? link.price_week : undefined;
  const { variants } = await resolveExperiments({
    userId: null,
    profile: { id: student.id, email: student.email, experiments: arm ? { price_week: arm } : {} },
    isOwner: isOwnerEmail(student.email),
    realEmail: student.email,
  });
  return variants.price_week;
}

/**
 * Whether the free trial is still open to this account: checkout's own rules (the profile flag, a subscription, any
 * earlier subscription on its Stripe customer) and the webhook's (one trial per account, public.trial_users), so the
 * payer is never told "$0 today" and then charged at once. A Stripe lookup that fails means no trial.
 */
async function trialEligible(student: Profile): Promise<boolean> {
  if (student.trial_used || student.stripe_subscription_id) return false;
  const { data: had } = await adminClient().from("trial_users").select("user_id").eq("user_id", student.id).maybeSingle();
  if (had) return false;
  if (!student.stripe_customer_id) return true;
  const earlier = await getStripe()
    .subscriptions.list({ customer: student.stripe_customer_id, status: "all", limit: 1 })
    .catch(() => null);
  return Boolean(earlier && !earlier.data.length);
}

/** What the payer is offered: Plus weekly at the student's price, after the free trial when theirs was the trial and it's still open. */
export async function offerFor(link: Pick<ParentLink, "kind" | "price_week">, student: Profile): Promise<{ trial: boolean; cents: number; arm: Variant }> {
  const arm = await studentArm(link, student);
  const trial = link.kind === "trial" && stripeConfigured() && (await trialEligible(student));
  return { trial, cents: plusWeekCents(arm), arm };
}

export type ParentState = "off" | "busy" | "invalid" | "expired" | "paid" | "has_plan";
export type ParentView = { state: ParentState } | { state: "ok"; name: string; trial: boolean; cents: number; expiresAt: string };

/** What /pay/<code> shows. Nothing about the student unless the link is live. */
export async function parentView(code: string, ipHash: string): Promise<ParentView> {
  if (!(await parentPayEnabled())) return { state: "off" };
  // Codes can't be guessed, but each address still gets only so many looks an hour.
  if ((await claimRate(`parentpay:view:${ipHash}`, 60, 3600)) === false) return { state: "busy" };
  const link = await loadParentLink(code);
  if (!link) return { state: "invalid" };
  const status = linkStatus(link);
  if (status !== "ok") return { state: status };
  const student = await loadStudent(link.user_id);
  if (!student) return { state: "invalid" };
  if (tierOf(student) !== "free" || (await failingPlan(student))) return { state: "has_plan" };
  const offer = await offerFor(link, student);
  if (!link.opened_at) await adminClient().from("parent_pay_links").update({ opened_at: new Date().toISOString() }).eq("id", link.id).is("opened_at", null);
  return { state: "ok", name: link.shown_name, trial: offer.trial, cents: offer.cents, expiresAt: link.expires_at };
}

/**
 * Before a payer's checkout opens: any other checkout still open for this student is closed (an earlier one from a
 * link, or the student's own), so two people paying at once can't both start a plan. "paid" when one of them already
 * went through and the webhook hasn't caught up yet.
 */
async function closeOpenCheckouts(student: Profile): Promise<"paid" | null> {
  const stripe = getStripe();
  const { data } = await adminClient()
    .from("parent_pay_links")
    .select("checkout_session_id")
    .eq("user_id", student.id)
    .is("paid_at", null)
    .not("checkout_session_id", "is", null)
    .gt("expires_at", new Date(Date.now() - 864e5).toISOString())
    .limit(10);
  for (const row of (data ?? []) as { checkout_session_id: string }[]) {
    const s = await stripe.checkout.sessions.retrieve(row.checkout_session_id).catch(() => null);
    if (s?.status === "complete") return "paid";
    if (s?.status === "open") await stripe.checkout.sessions.expire(s.id).catch(() => undefined);
  }
  if (student.stripe_customer_id) {
    const open = await stripe.checkout.sessions.list({ customer: student.stripe_customer_id, status: "open", limit: 10 }).catch(() => null);
    for (const old of open?.data ?? []) if (old.mode === "subscription") await stripe.checkout.sessions.expire(old.id).catch(() => undefined);
  }
  return null;
}

/** The payer pressed the button: a Stripe Checkout for the student's account, or why not. */
export async function startParentCheckout(code: string, origin: string, ipHash: string): Promise<{ url: string } | { fail: ParentState | "unavailable" }> {
  if (!(await parentPayEnabled())) return { fail: "off" };
  if (!stripeConfigured()) return { fail: "unavailable" };
  // Each press makes Stripe requests: an address gets 10 an hour, and so does a link.
  if ((await claimRate(`parentpay:pay:${ipHash}`, 10, 3600)) !== true) return { fail: "busy" };
  const link = await loadParentLink(code);
  if (!link) return { fail: "invalid" };
  if ((await claimRate(`parentpay:link:${link.id}`, 10, 3600)) !== true) return { fail: "busy" };
  const status = linkStatus(link);
  if (status !== "ok") return { fail: status };
  const student = await loadStudent(link.user_id);
  if (!student) return { fail: "invalid" };
  if (tierOf(student) !== "free" || (await failingPlan(student))) return { fail: "has_plan" };
  const wrong = await wrongStripeAccount();
  if (wrong) {
    console.error("[parent-pay] refused:", wrong);
    return { fail: "unavailable" };
  }
  if ((await closeOpenCheckouts(student)) === "paid") return { fail: "paid" };
  const offer = await offerFor(link, student);
  const price = await priceIdFor(TIER, "week", offer.cents);
  const site = siteUrl(origin);
  // The same session the student's own checkout makes for weekly Plus (app/api/checkout/route.ts), minus the student's
  // Stripe customer: Stripe asks the payer for their own email, and the receipts and card are theirs.
  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    client_reference_id: student.id,
    metadata: { kind: "subscription", tier: TIER, user_id: student.id, document_id: "", parent_link: link.id },
    subscription_data: {
      metadata: { user_id: student.id, tier: TIER, billing: "week", price_week: offer.arm, parent_link: link.id },
      ...(offer.trial ? { trial_period_days: TRIAL.days } : {}),
    },
    ...(offer.trial ? { payment_method_collection: "always" as const } : {}),
    line_items: [{ price, quantity: 1 }],
    ...(dealActive() ? { discounts: [{ coupon: DEAL.coupon.week }] } : { allow_promotion_codes: !offer.trial }),
    success_url: `${site}/pay/done?cs={CHECKOUT_SESSION_ID}`,
    // Not checkout=cancelled: that brings up the student's "What stopped you?" sheet (components/billing/checkout-return.tsx).
    cancel_url: `${site}/pay/${code}`,
  });
  await adminClient().from("parent_pay_links").update({ checkout_session_id: session.id }).eq("id", link.id);
  return session.url ? { url: session.url } : { fail: "unavailable" };
}

export const isParentPaySession = (s: Pick<Stripe.Checkout.Session, "metadata">) => Boolean(s.metadata?.parent_link);

/** checkout.session.completed for a payer's checkout: the link is spent (the subscription itself is attached by fulfillCheckout). */
export async function markParentLinkPaid(session: Stripe.Checkout.Session): Promise<void> {
  const id = session.metadata?.parent_link;
  const userId = session.metadata?.user_id;
  if (!id || !UUID.test(id) || !userId || !UUID.test(userId)) return;
  const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  if (session.status !== "complete" || !paid) return;
  const sub = typeof session.subscription === "string" ? session.subscription : (session.subscription?.id ?? null);
  const { error } = await adminClient()
    .from("parent_pay_links")
    .update({ paid_at: new Date().toISOString(), subscription_id: sub })
    .eq("id", id)
    .eq("user_id", userId)
    .is("paid_at", null);
  if (error) console.error("[parent-pay] mark paid failed", id, error.code, error.message);
}

/**
 * For a payer's checkout: the student's own Stripe customer, read before the checkout is fulfilled, because fulfilment
 * makes the payer's customer the account's (lib/stripe.ts syncSubscription). A checkout the student opened on their own
 * customer after the payer pressed the button can then still be closed. Null for any other checkout.
 */
export async function ownCustomerBefore(session: Pick<Stripe.Checkout.Session, "metadata" | "customer">): Promise<string | null> {
  const userId = session.metadata?.user_id;
  if (!isParentPaySession(session) || !userId || !UUID.test(userId)) return null;
  try {
    const { data } = await adminClient().from("profiles").select("stripe_customer_id").eq("id", userId).maybeSingle<{ stripe_customer_id: string | null }>();
    const payer = typeof session.customer === "string" ? session.customer : (session.customer?.id ?? null);
    return data?.stripe_customer_id && data.stripe_customer_id !== payer ? data.stripe_customer_id : null;
  } catch {
    return null;
  }
}

/**
 * A subscription checkout for this student went through (their own, or a payer's): every other checkout still open for
 * them is closed, so it can't start a second plan beside the first. Pressing a link's button closes what's open at that
 * moment, but not a checkout opened afterwards: a second payer's opened in the same instant, or the student's own
 * (which only closes those on their Stripe customer, and a payer's has none). `ownCustomer` (ownCustomerBefore): the
 * student's own customer, whose open checkouts are closed too when a payer's checkout is the one that went through.
 * Never throws; until the table exists there are no payers' checkouts to close.
 */
export async function closeParentCheckouts(session: Pick<Stripe.Checkout.Session, "id" | "mode" | "status" | "metadata">, ownCustomer?: string | null): Promise<void> {
  const userId = session.metadata?.user_id;
  if (session.mode !== "subscription" || session.status !== "complete" || !userId || !UUID.test(userId)) return;
  try {
    const { data, error } = await adminClient()
      .from("parent_pay_links")
      .select("checkout_session_id")
      .eq("user_id", userId)
      .is("paid_at", null)
      .not("checkout_session_id", "is", null)
      .gt("expires_at", new Date(Date.now() - 864e5).toISOString())
      .limit(10);
    const open = error ? [] : ((data ?? []) as { checkout_session_id: string }[]).map((r) => r.checkout_session_id);
    if (ownCustomer) {
      const own = await getStripe().checkout.sessions.list({ customer: ownCustomer, status: "open", limit: 10 }).catch(() => null);
      for (const s of own?.data ?? []) if (s.mode === "subscription") open.push(s.id);
    }
    for (const id of open) if (id !== session.id) await getStripe().checkout.sessions.expire(id).catch(() => undefined);
  } catch (err) {
    console.error("[parent-pay] closing other checkouts failed", session.id, (err as Error)?.message);
  }
}

/**
 * The payer is back from Stripe (/pay/done): the same fulfilment the webhook runs, so the student's plan is on even if
 * the webhook is late. Only for a payer's checkout.
 */
export async function finishParentCheckout(sessionId: string, ipHash: string): Promise<"done" | "processing" | "invalid" | "busy"> {
  if (!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(sessionId) || !stripeConfigured()) return "invalid";
  if ((await claimRate(`parentpay:done:${ipHash}`, 30, 3600)) !== true) return "busy";
  const session = await getStripe().checkout.sessions.retrieve(sessionId).catch(() => null);
  if (!session || !isParentPaySession(session)) return "invalid";
  try {
    const own = await ownCustomerBefore(session);
    const { fulfilled } = await fulfillCheckout(session);
    await markParentLinkPaid(session);
    await closeParentCheckouts(session, own);
    return fulfilled ? "done" : "processing";
  } catch (err) {
    console.error("[parent-pay] finish failed", session.id, (err as Error)?.message);
    return "processing";
  }
}
