"use client";

import { useState } from "react";

/** What the payer is told when the checkout can't open (app/api/parent-pay/checkout/route.ts codes). */
const WHY: Record<string, string> = {
  off: "Paying by link isn't available right now. Nothing has been charged.",
  busy: "Too many tries from this network. Wait a few minutes, then try again.",
  invalid: "This link doesn't work. Ask for a new one.",
  expired: "This link has expired. Ask for a new one.",
  paid: "This link has already been paid. Thank you!",
  has_plan: "This account already has a plan, so there's nothing to pay.",
  unavailable: "Payments aren't available right now. Try again in a few minutes.",
};

/**
 * The payer's button on /pay/<code>: asks the server for a Stripe Checkout for the student's account, then goes there,
 * as the student's own checkout button does (a form redirected to Stripe would be refused by the site's CSP).
 */
export function ParentPayButton({ code, label }: { code: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/parent-pay/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as { url?: string; code?: string } | undefined;
    if (res?.ok && body?.url) {
      // Back from Stripe with the back button restores this page from the browser's cache, button still on "Opening...".
      window.addEventListener("pageshow", (e) => e.persisted && window.location.reload(), { once: true });
      window.location.href = body.url;
      return;
    }
    setBusy(false);
    setErr(res ? (WHY[body?.code ?? ""] ?? WHY.unavailable) : "No connection. Check your internet and try again.");
  };
  return (
    <>
      <button type="button" onClick={go} disabled={busy} className="btn-primary min-h-[52px] w-full px-5 text-[16px]" data-testid="parent-pay-button">
        {busy ? "Opening secure checkout..." : label}
      </button>
      {err && (
        <p role="alert" className="mt-3 text-[13.5px] text-coral" data-testid="parent-pay-note">
          {err}
        </p>
      )}
    </>
  );
}
