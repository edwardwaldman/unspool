import "server-only";
import { deleteDocument } from "./spool";
import { getStripe, stripeConfigured } from "./stripe";
import { adminClient } from "./supabase/admin";

/** Stripe statuses that can still charge the card: a trial that turns paid, a live plan, or a payment being retried. */
const LIVE = new Set(["trialing", "active", "past_due", "unpaid"]);

export type DeleteResult = { ok: true } | { ok: false; status: number; message: string; code?: string };

/**
 * Whether the account still has a subscription or trial that will charge it: asked of Stripe itself (the profile
 * doesn't store a scheduled cancel). One already set to end at the period's close doesn't count. Null when Stripe
 * couldn't be asked, so the caller fails closed.
 */
async function liveSubscription(customerId: string | null, subId: string | null): Promise<boolean | null> {
  if (!stripeConfigured() || (!customerId && !subId)) return false;
  const stripe = getStripe();
  try {
    const subs = customerId
      ? (await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 })).data
      : [await stripe.subscriptions.retrieve(subId!)];
    return subs.some((s) => LIVE.has(s.status) && !s.cancel_at_period_end && !s.cancel_at);
  } catch (err) {
    if ((err as { code?: string }).code === "resource_missing") return false;
    console.error("[account] couldn't check the subscription", err);
    return null;
  }
}

/**
 * Delete an account and what it left behind: its documents and files, its email and IP in the visit log, then the
 * auth user (profiles and other rows cascade). Usage rows are unlinked and flagged account_deleted rather than
 * deleted, so delete-and-sign-up-again doesn't hand out free documents. Used by the account's own "Delete account"
 * and by the owner panel.
 *
 * The account's own delete never cancels a subscription: while a trial or plan can still charge, it refuses
 * (code "subscription_active") and the person cancels in Stripe's billing page first. Deleting an account that
 * keeps billing would charge someone with no way back in to cancel. The owner panel (cancelSubscription: true) still
 * cancels, because the owner is deleting someone else's account.
 */
export async function deleteAccount(userId: string, email: string | null, opts: { cancelSubscription?: boolean } = {}): Promise<DeleteResult> {
  const db = adminClient();
  // The stored profile: an owner test view masks the real subscription.
  const { data: stored } = await db.from("profiles").select("stripe_customer_id,stripe_subscription_id,subscription_status").eq("id", userId).maybeSingle();
  const customerId = (stored?.stripe_customer_id as string | null | undefined) ?? null;
  const subId = (stored?.stripe_subscription_id as string | null | undefined) ?? null;
  if (opts.cancelSubscription) {
    if (subId && stripeConfigured() && stored?.subscription_status !== "canceled") {
      try {
        await getStripe().subscriptions.cancel(subId);
      } catch (err) {
        if ((err as { code?: string }).code !== "resource_missing") {
          console.error("[account] couldn't cancel subscription", err);
          return { ok: false, status: 502, message: "Couldn't cancel the subscription, so the account wasn't deleted. Try again." };
        }
      }
    }
  } else {
    const live = await liveSubscription(customerId, subId);
    if (live === null) return { ok: false, status: 502, message: "Couldn't check your subscription, so the account wasn't deleted. Try again in a minute." };
    if (live) {
      return {
        ok: false,
        status: 409,
        code: "subscription_active",
        message: "You still have an active subscription or trial. Cancel it in Stripe first, then delete your account.",
      };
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
  const { error: delErr } = await db.auth.admin.deleteUser(userId);
  if (delErr) return { ok: false, status: 500, message: "Couldn't delete the account. Try again." };
  return { ok: true };
}
