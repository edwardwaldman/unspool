"use client";

import type { Billing, Tier, TopupPack } from "@/lib/plans";
import { track } from "../analytics/track";

export type CheckoutRequest =
  | { kind: "subscription"; tier: Exclude<Tier, "free">; billing?: Billing; returnTo?: "/studio" }
  | { kind: "trial"; returnTo?: "/studio" }
  | { kind: "topup"; pack?: TopupPack["id"]; returnTo?: "/studio" };

/** Open Stripe Checkout (or the billing portal for a plan switch). Returns an error message, or null after redirecting. */
export async function startCheckout(req: CheckoutRequest, documentId?: string, reel?: number, releaseSchedule = false): Promise<string | null> {
  if (!releaseSchedule) track("checkout_clicked", req.kind === "subscription" ? `${req.tier} ${req.billing ?? "week"}` : req.kind);
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...req, documentId, reel, releaseSchedule }),
  }).catch(() => null);
  if (!res) return "No connection. Check your internet and try again.";
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
  // A plan change already booked for the end of the period: switching now cancels it, so ask first.
  if (body.code === "scheduled_change" && !releaseSchedule) {
    return window.confirm(body.error ?? "You have a plan change booked. Switching now cancels it. Continue?") ? startCheckout(req, documentId, reel, true) : null;
  }
  if (res.ok && body.url) {
    // Coming back from Stripe with the back button (a call came in, they changed their mind) restores this page from
    // the browser's cache with its button still on "Opening...": load it fresh instead.
    window.addEventListener("pageshow", (e) => e.persisted && window.location.reload(), { once: true });
    // So a back-button return (no cancel link) is noticed too: see CheckoutReturn.
    try {
      window.sessionStorage.setItem("unspool_checkout_out", JSON.stringify({ kind: req.kind, at: Date.now() }));
    } catch {
      // storage blocked: only the cancel link's return is noticed
    }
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
