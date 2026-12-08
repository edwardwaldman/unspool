import type Stripe from "stripe";
import { adminClient } from "./supabase/admin";

/**
 * The steps inside Stripe's checkout that the app can't see, from its webhooks, into public.checkout_events: a form
 * submitted (Stripe makes a SetupIntent only once the card form passes its checks), a card declined, a session expired
 * unfinished, a session completed. Dec 2026: 31 trial taps opened 31 checkouts and 2 finished, and nobody could tell
 * whether the other 22 people ever pressed the button. Never stores card details. Never throws.
 */
export async function logCheckoutEvent(event: Stripe.Event): Promise<void> {
  try {
    const row = rowFor(event);
    if (!row) return;
    const db = adminClient();
    let userId = row.userId ?? null;
    if (!userId && row.customer) {
      const { data } = await db.from("profiles").select("id").eq("stripe_customer_id", row.customer).maybeSingle<{ id: string }>();
      userId = data?.id ?? null;
    }
    await db.from("checkout_events").insert({ event: row.event, kind: row.kind ?? null, user_id: userId, session_id: row.sessionId ?? null, detail: row.detail?.slice(0, 80) ?? null });
  } catch (err) {
    console.error("[stripe] checkout event log failed", event.type, err);
  }
}

type Row = { event: "submitted" | "declined" | "expired" | "completed"; kind?: string; userId?: string; customer?: string; sessionId?: string; detail?: string };

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id);

/** The session's own kind: the trial is a subscription with trial days (its metadata says "subscription"). */
const kindOf = (s: Stripe.Checkout.Session) => (s.metadata?.kind === "subscription" && s.payment_status === "no_payment_required" ? "trial" : (s.metadata?.kind ?? undefined));

function rowFor(event: Stripe.Event): Row | null {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      return { event: "completed", kind: kindOf(s), userId: s.metadata?.user_id || undefined, customer: idOf(s.customer), sessionId: s.id, detail: s.payment_status };
    }
    case "checkout.session.expired": {
      const s = event.data.object;
      return { event: "expired", kind: s.metadata?.kind ?? undefined, userId: s.metadata?.user_id || undefined, customer: idOf(s.customer), sessionId: s.id };
    }
    // A card saved for later (the free trial): Stripe makes the SetupIntent when the form is submitted.
    case "setup_intent.created": {
      const si = event.data.object;
      return { event: "submitted", kind: "trial", customer: idOf(si.customer), detail: si.status };
    }
    case "setup_intent.setup_failed": {
      const si = event.data.object;
      const e = si.last_setup_error;
      return { event: "declined", kind: "trial", customer: idOf(si.customer), detail: e?.decline_code ?? e?.code ?? e?.type };
    }
    case "payment_intent.payment_failed": {
      const pi = event.data.object;
      const e = pi.last_payment_error;
      return { event: "declined", customer: idOf(pi.customer), detail: e?.decline_code ?? e?.code ?? e?.type };
    }
    default:
      return null;
  }
}
