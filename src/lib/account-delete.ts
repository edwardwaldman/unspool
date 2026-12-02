import "server-only";
import { deleteDocument } from "./spool";
import { getStripe, stripeConfigured } from "./stripe";
import { adminClient } from "./supabase/admin";

/**
 * Delete an account and what it left behind: the subscription, its documents and files, its email and IP in the visit
 * log, then the auth user (profiles and other rows cascade). Usage rows are unlinked and flagged account_deleted
 * rather than deleted, so delete-and-sign-up-again doesn't hand out free documents. Used by the account's own
 * "Delete account" and by the owner panel, which used to skip the visit-log scrub and the account_deleted flag.
 */
export async function deleteAccount(userId: string, email: string | null): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const db = adminClient();
  // The stored profile: an owner test view masks the real subscription, which must still be cancelled.
  const { data: stored } = await db.from("profiles").select("stripe_subscription_id,subscription_status").eq("id", userId).maybeSingle();
  const subId = stored?.stripe_subscription_id as string | null | undefined;
  if (subId && stripeConfigured() && stored?.subscription_status !== "canceled") {
    try {
      await getStripe().subscriptions.cancel(subId);
    } catch (err) {
      // Already gone in Stripe is fine; anything else would leave a live subscription billing a deleted account.
      if ((err as { code?: string }).code !== "resource_missing") {
        console.error("[account] couldn't cancel subscription", err);
        return { ok: false, status: 502, message: "Couldn't cancel the subscription, so the account wasn't deleted. Try again." };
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
  const { error: delErr } = await db.auth.admin.deleteUser(userId);
  if (delErr) return { ok: false, status: 500, message: "Couldn't delete the account. Try again." };
  return { ok: true };
}
