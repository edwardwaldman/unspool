import "server-only";
import { deleteDocument } from "./spool";
import { getStripe, stripeConfigured } from "./stripe";
import { adminClient } from "./supabase/admin";

/** Stripe statuses that can still charge the card: a trial that turns paid, a live plan, or a payment being retried. */
const LIVE = new Set(["trialing", "active", "past_due", "unpaid"]);
/** Statuses that have ended for good: nothing left to cancel. */
const ENDED = new Set(["canceled", "incomplete_expired"]);

export type DeleteResult = { ok: true } | { ok: false; status: number; message: string; code?: string };
type StripeClient = ReturnType<typeof getStripe>;
type Sub = { id: string; status: string; cancel_at_period_end?: boolean | null; cancel_at?: number | null };

/** Live and not already set to end: it will charge again. One set to end at the period's close doesn't count. */
const willCharge = (s: Sub) => LIVE.has(s.status) && !s.cancel_at_period_end && !s.cancel_at;

/**
 * Every subscription of the account, asked of Stripe itself (the profile holds only the latest one, and doesn't store a
 * scheduled cancel). Null when Stripe couldn't be asked, so the caller fails closed.
 */
async function subscriptionsOf(stripe: StripeClient, customerId: string | null, subId: string | null): Promise<Sub[] | null> {
  const missing = (err: unknown) => (err as { code?: string }).code === "resource_missing";
  try {
    const subs: Sub[] = customerId ? (await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })).data : [];
    // The profile's own subscription, if it's on another customer (one made again after the first was deleted).
    if (subId && !subs.some((s) => s.id === subId)) {
      const own = await stripe.subscriptions.retrieve(subId).catch((err) => (missing(err) ? null : Promise.reject(err)));
      if (own) subs.push(own);
    }
    return subs;
  } catch (err) {
    if (missing(err)) return [];
    console.error("[account] couldn't check the subscriptions", err);
    return null;
  }
}

/**
 * Close every Stripe Checkout page still open for the customer (a trial, a plan or a top-up), so none can be paid once
 * the account is gone: one left open in another tab stayed payable for a day, and paying it billed an account that no
 * longer existed (a trial was even charged at once). False when Stripe couldn't be asked or a page couldn't be closed.
 */
async function closeOpenCheckouts(stripe: StripeClient, customerId: string): Promise<boolean> {
  try {
    const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 });
    for (const s of open.data) {
      try {
        await stripe.checkout.sessions.expire(s.id);
      } catch (err) {
        // Paid or expired in the meantime is fine (the subscription check that follows sees what a payment made).
        const now = await stripe.checkout.sessions.retrieve(s.id).catch(() => null);
        if (!now || now.status === "open") throw err;
      }
    }
    return true;
  } catch (err) {
    // No such customer in this Stripe account (made with the other mode's keys, or deleted): nothing to close.
    if ((err as { code?: string }).code === "resource_missing") return true;
    console.error("[account] couldn't close an open checkout", err);
    return false;
  }
}

/**
 * Delete an account and what it left behind: its documents and files, its email and IP in the visit log, then the
 * auth user (profiles and other rows cascade). Usage rows are unlinked and flagged account_deleted rather than
 * deleted, so delete-and-sign-up-again doesn't hand out free documents. Used by the account's own "Delete account"
 * and by the owner panel.
 *
 * Billing first, so nothing can charge an account that's gone: every Checkout page still open for it is closed. The
 * account's own delete never cancels a subscription that would still charge: while a trial or plan can, it refuses
 * (code "subscription_active") and the person cancels in Stripe's billing page first (the Terms say the same). Deleting
 * an account that keeps billing would charge someone with no way back in to cancel. What's left (a plan already set to
 * end at the period's close, a first payment never finished) ends now, without a refund. The owner panel
 * (cancelSubscription: true) cancels every subscription of the account, because the owner is deleting someone else's
 * account: it used to cancel only the one on the profile, and a second one kept charging.
 */
export async function deleteAccount(userId: string, email: string | null, opts: { cancelSubscription?: boolean } = {}): Promise<DeleteResult> {
  const db = adminClient();
  // The stored profile: an owner test view masks the real subscription.
  const { data: stored } = await db.from("profiles").select("stripe_customer_id,stripe_subscription_id,subscription_status").eq("id", userId).maybeSingle();
  const customerId = (stored?.stripe_customer_id as string | null | undefined) ?? null;
  const subId = (stored?.stripe_subscription_id as string | null | undefined) ?? null;
  if (stripeConfigured() && (customerId || subId)) {
    const stripe = getStripe();
    if (customerId) {
      // Each page closed below fires Stripe's "expired" webhook, and its one "No charge was made" email
      // (lib/checkout-nudge.ts) would go to someone deleting their account whenever it arrived before the deletion
      // finished: mark that email as already sent first.
      await db.from("profiles").update({ checkout_nudge_sent_at: new Date().toISOString() }).eq("id", userId).is("checkout_nudge_sent_at", null);
      if (!(await closeOpenCheckouts(stripe, customerId))) {
        return { ok: false, status: 502, message: "Couldn't close a checkout page that's still open, so the account wasn't deleted. Try again in a minute." };
      }
    }
    const subs = await subscriptionsOf(stripe, customerId, subId);
    if (subs === null) return { ok: false, status: 502, message: "Couldn't check the subscription, so the account wasn't deleted. Try again in a minute." };
    if (!opts.cancelSubscription && subs.some(willCharge)) {
      return {
        ok: false,
        status: 409,
        code: "subscription_active",
        message: "You still have an active subscription or trial. Cancel it in Stripe first, then delete your account.",
      };
    }
    for (const s of subs) {
      if (ENDED.has(s.status)) continue;
      try {
        await stripe.subscriptions.cancel(s.id);
      } catch (err) {
        if ((err as { code?: string }).code !== "resource_missing") {
          console.error("[account] couldn't cancel subscription", err);
          return { ok: false, status: 502, message: "Couldn't cancel the subscription, so the account wasn't deleted. Try again." };
        }
      }
    }
  }
  const { data: docs } = await db.from("documents").select("id,file_path").eq("user_id", userId);
  for (const doc of docs ?? []) await deleteDocument(doc);
  await db.from("usage_events").update({ user_id: null, document_id: null, account_deleted: true }).eq("user_id", userId);
  // The visit log keeps the account's email and IP otherwise (it has no link to cascade from): strip both, and the
  // visitor id and referrer that could tie the anonymous rows back to the person.
  // (visitor_id can't be empty: a fresh random one, so the rows no longer match the browser's visitor cookie.)
  const scrub = { user_id: null, email: null, ip: null, visitor_id: `deleted:${crypto.randomUUID()}`, referrer: null };
  await db.from("visits").update(scrub).eq("user_id", userId);
  if (email) {
    await db.from("visits").update(scrub).eq("email", email);
    if (email !== email.toLowerCase()) await db.from("visits").update(scrub).eq("email", email.toLowerCase());
  }
  // Billing rows that would otherwise keep the account's id: the checkout-step log drops it, and the card fingerprint
  // that stops a second free trial (unlinked from the account by its foreign key) drops the subscription it came with.
  await db.from("checkout_events").update({ user_id: null }).eq("user_id", userId);
  await db.from("trial_cards").update({ subscription_id: null }).eq("user_id", userId);
  const { error: delErr } = await db.auth.admin.deleteUser(userId);
  if (delErr) return { ok: false, status: 500, message: "Couldn't delete the account. Try again." };
  return { ok: true };
}
