"use client";

import { useState } from "react";
import type { Billing, Tier } from "@/lib/plans";
import { goToStripe, NO_CONNECTION, requestCheckout, type CheckoutRequest } from "../billing/checkout";
import { openAuth } from "../auth/auth-store";

type Mode = "portal" | "subscribe" | "trial" | "topup";

/**
 * Checkouts go through requestCheckout (billing/checkout.ts), like every other buy button: a dropped connection used to
 * leave this one disabled on "Opening" for good, a booked plan change showed its "Continue?" question as an error with
 * no way to answer it, and a back-button return from Stripe came back still on "Opening".
 */
export function BillingButton({ mode, label, tier = "plus", billing = "week", secondary = false }: { mode: Mode; label?: string; tier?: Exclude<Tier, "free">; billing?: Billing; secondary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const req: CheckoutRequest | null = mode === "subscribe" ? { kind: "subscription", tier, billing } : mode === "trial" ? { kind: "trial" } : mode === "topup" ? { kind: "topup" } : null;
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async function go() {
          setBusy(true);
          setErr(null);
          let failure: { error: string; code?: string } | null;
          if (req) failure = await requestCheckout(req);
          else {
            const res = await fetch("/api/billing/portal", { method: "POST", headers: { "Content-Type": "application/json" } }).catch(() => null);
            const b = res ? ((await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string }) : {};
            if (res?.ok && b.url) {
              goToStripe(b.url);
              failure = null;
            } else failure = res ? { error: b.error ?? "Something went wrong.", code: b.code } : { error: NO_CONNECTION };
          }
          if (!failure) return; // on its way to Stripe
          setBusy(false);
          if (failure.code === "auth") openAuth(mode === "portal" ? "login" : "signup", { onDone: () => void go() });
          else setErr(failure.error);
        }}
        className={`w-full py-3.5 text-[15px] ${secondary || mode === "portal" || mode === "topup" ? "btn-secondary" : "btn-primary"}`}
      >
        {busy ? "Opening" : label ?? (mode === "portal" ? "Manage subscription" : "Upgrade")}
      </button>
      {err && <p className="mt-2 text-center text-[13px] text-coral">{err}</p>}
    </div>
  );
}
