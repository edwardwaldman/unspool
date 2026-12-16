import "server-only";
import type Stripe from "stripe";
import { siteUrl } from "./config";
import { emailConfigured, sendEmail } from "./email";
import { nudgeLetter } from "./checkout-nudge-letter";
import { excludedFromResults } from "./experiments";
import { getStripe } from "./stripe";
import { adminClient } from "./supabase/admin";
import { unsubscribeUrl } from "./unsubscribe";

// "No charge was made": one email to someone who opened the free-trial checkout and left without finishing (owner,
// Dec 16 2026: 8 checkout taps in a day, 6 of them never came back to the site, so the in-app exit question never
// reached them). Sent when Stripe expires the unfinished session. Once per account, ever; never to anyone who has
// unsubscribed, already has a trial or plan, or has another checkout open (a newer checkout expires the older one).

/** Called from the Stripe webhook on checkout.session.expired. Never throws. */
export async function sendCheckoutNudge(session: Stripe.Checkout.Session): Promise<void> {
  try {
    if (!emailConfigured() || session.mode !== "subscription") return;
    const userId = session.metadata?.user_id;
    if (!userId) return;
    const db = adminClient();
    const { data: p } = await db
      .from("profiles")
      .select("email, trial_used, stripe_subscription_id, checkout_nudge_sent_at")
      .eq("id", userId)
      .maybeSingle<{ email: string | null; trial_used: boolean | null; stripe_subscription_id: string | null; checkout_nudge_sent_at: string | null }>();
    if (!p || p.checkout_nudge_sent_at || p.trial_used || p.stripe_subscription_id) return;
    // A newer checkout is open (ours expires the older one when a new one starts): they're not gone.
    const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
    if (customer) {
      const open = await getStripe().checkout.sessions.list({ customer, status: "open", limit: 3 }).catch(() => null);
      if (open?.data.some((s) => s.mode === "subscription")) return;
      const subs = await getStripe().subscriptions.list({ customer, status: "all", limit: 1 }).catch(() => null);
      if (subs?.data.length) return;
    }
    const { data: u } = await db.auth.admin.getUserById(userId);
    const to = u?.user?.email ?? p.email;
    if (!to || excludedFromResults(to)) return;
    const { data: unsub } = await db.from("email_unsubscribes").select("email").eq("email", to.toLowerCase().trim()).maybeSingle();
    if (unsub) return;
    // Claim first, so retried or duplicate webhooks send it once.
    const { data: claimed } = await db
      .from("profiles")
      .update({ checkout_nudge_sent_at: new Date().toISOString() })
      .eq("id", userId)
      .is("checkout_nudge_sent_at", null)
      .select("id");
    if (!claimed?.length) return;
    const doc = session.metadata?.document_id;
    const link = /^[0-9a-f-]{36}$/.test(doc ?? "") ? `${siteUrl()}/s/${doc}` : `${siteUrl()}/studio`;
    const err = await sendEmail({ to, ...nudgeLetter(link, unsubscribeUrl(to)) }).catch((e: unknown) => String(e));
    if (err) {
      console.error("[checkout-nudge] send failed", userId, err);
      await db.from("profiles").update({ checkout_nudge_sent_at: null }).eq("id", userId);
    }
  } catch (err) {
    console.error("[checkout-nudge] failed", err);
  }
}
