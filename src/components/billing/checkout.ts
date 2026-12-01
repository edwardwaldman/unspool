"use client";

import type { Billing, Tier, TopupPack } from "@/lib/plans";
import { track } from "../analytics/track";

export type CheckoutRequest =
  | { kind: "subscription"; tier: Exclude<Tier, "free">; billing?: Billing; returnTo?: "/studio" }
  | { kind: "trial"; returnTo?: "/studio" }
  | { kind: "topup"; pack?: TopupPack["id"]; returnTo?: "/studio" };

/** Open Stripe Checkout (or the billing portal for a plan switch). Returns an error message, or null after redirecting. */
export async function startCheckout(req: CheckoutRequest, documentId?: string, reel?: number): Promise<string | null> {
  track("checkout_clicked", req.kind === "subscription" ? `${req.tier} ${req.billing ?? "week"}` : req.kind);
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...req, documentId, reel }),
  });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
  if (res.ok && body.url) {
    // Coming back from Stripe with the back button (a call came in, they changed their mind) restores this page from
    // the browser's cache with its button still on "Opening...": load it fresh instead.
    window.addEventListener("pageshow", (e) => e.persisted && window.location.reload(), { once: true });
    window.location.href = body.url;
    return null;
  }
  if (body.code === "auth") return "Sign in first.";
  return body.error ?? "Couldn't open checkout.";
}

/**
 * Ask the server to unlock more reels of a document, then tell open spools to refetch. Never throws: a dropped
 * connection comes back as an error result, so no caller is left on its spinner.
 */
export async function unlockReels(documentId: string, mode: "free" | "credits"): Promise<{ status?: string; granted?: number; error?: string }> {
  const res = await fetch(`/api/documents/${documentId}/unlock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  }).catch(() => null);
  if (!res) return { status: "error", granted: 0, error: "No connection. Check your internet and try again." };
  const body = (await res.json().catch(() => ({}))) as { status?: string; granted?: number; error?: string };
  window.dispatchEvent(new Event("unspool:reload"));
  return res.ok ? body : { status: "error", granted: 0, error: body.error };
}

/** Intent carried through sign-in in ?checkout=. */
export function checkoutFromIntent(intent: string | null): CheckoutRequest | null {
  if (intent === "trial") return { kind: "trial" };
  if (intent === "topup") return { kind: "topup" };
  if (intent === "plus" || intent === "pro" || intent === "ultra") return { kind: "subscription", tier: intent };
  const yearly = /^(plus|pro|ultra)_year$/.exec(intent ?? "")?.[1];
  if (yearly === "plus" || yearly === "pro" || yearly === "ultra") return { kind: "subscription", tier: yearly, billing: "year" };
  if (intent === "sub") return { kind: "subscription", tier: "plus" };
  return null;
}
