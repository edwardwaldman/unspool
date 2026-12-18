"use client";

import { isBilling, PAID_TIERS, TOPUP_PACKS, type Billing, type Tier, type TopupPack } from "@/lib/plans";
import { track } from "../analytics/track";

export type CheckoutRequest =
  | { kind: "subscription"; tier: Exclude<Tier, "free">; billing?: Billing; returnTo?: "/studio" }
  | { kind: "trial"; returnTo?: "/studio" }
  | { kind: "topup"; pack?: TopupPack["id"]; returnTo?: "/studio" };

/** Why a checkout didn't open: the message to show, and the server's code ("auth": sign in first). */
export type CheckoutFailure = { error: string; code?: string };

export const NO_CONNECTION = "No connection. Check your internet and try again.";

/**
 * Off to Stripe (Checkout or the billing portal). Coming back with the back button (a call came in, they changed their
 * mind) restores the page from the browser's cache with its button still on "Opening...": it's loaded fresh instead.
 */
export function goToStripe(url: string) {
  window.addEventListener("pageshow", (e) => e.persisted && window.location.reload(), { once: true });
  window.location.href = url;
}

/**
 * Open Stripe Checkout (or the billing portal for a plan switch). Returns why it didn't open, or null once it's on its
 * way. Never throws: a dropped connection comes back as a failure, so no button is left on its spinner.
 */
export async function requestCheckout(req: CheckoutRequest, documentId?: string, reel?: number, releaseSchedule = false): Promise<CheckoutFailure | null> {
  if (!releaseSchedule) track("checkout_clicked", req.kind === "subscription" ? `${req.tier} ${req.billing ?? "week"}` : req.kind);
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...req, documentId, reel, releaseSchedule }),
  }).catch(() => null);
  if (!res) return { error: NO_CONNECTION };
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
  // A plan change already booked for the end of the period: switching now cancels it, so ask first.
  if (body.code === "scheduled_change" && !releaseSchedule) {
    if (window.confirm(body.error ?? "You have a plan change booked. Switching now cancels it. Continue?")) return requestCheckout(req, documentId, reel, true);
    // A "no" changes nothing. (It used to count as on its way to Stripe, so the button stayed on its spinner.)
    return { error: "Nothing changed: your booked plan change stays.", code: "declined" };
  }
  if (res.ok && body.url) {
    // So a back-button return (no cancel link) is noticed too: see CheckoutReturn.
    try {
      window.sessionStorage.setItem("unspool_checkout_out", JSON.stringify({ kind: req.kind, at: Date.now() }));
    } catch {
      // storage blocked: only the cancel link's return is noticed
    }
    goToStripe(body.url);
    return null;
  }
  if (body.code === "auth") return { error: "Sign in first.", code: "auth" };
  return { error: body.error ?? "Couldn't open checkout.", code: body.code };
}

/** Open Stripe Checkout (or the billing portal for a plan switch). Returns an error message, or null after redirecting. */
export async function startCheckout(req: CheckoutRequest, documentId?: string, reel?: number): Promise<string | null> {
  return (await requestCheckout(req, documentId, reel))?.error ?? null;
}

/**
 * The checkout someone backed out of, rebuilt from its cancel link (api/checkout puts the plan or the pack there), so
 * "Try again" opens that same checkout. It used to open weekly Plus, or the smallest pack, whatever had been picked.
 */
export function checkoutAgain(kind: string, q: URLSearchParams, returnTo?: "/studio"): CheckoutRequest {
  if (kind === "trial") return { kind: "trial", returnTo };
  if (kind === "topup") {
    const pack = TOPUP_PACKS.find((p) => p.id === q.get("pack"))?.id;
    return { kind: "topup", ...(pack ? { pack } : {}), returnTo };
  }
  const tier = PAID_TIERS.find((t) => t === q.get("tier")) ?? "plus";
  const billing = q.get("billing");
  return { kind: "subscription", tier, ...(isBilling(billing) ? { billing } : {}), returnTo };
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
  if (!res) return { status: "error", granted: 0, error: NO_CONNECTION };
  const body = (await res.json().catch(() => ({}))) as { status?: string; granted?: number; error?: string };
  window.dispatchEvent(new Event("unspool:reload"));
  return res.ok ? body : { status: "error", granted: 0, error: body.error };
}
