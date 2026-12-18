"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PLANS, TRIAL, formatCents } from "@/lib/plans";
import { track } from "../analytics/track";
import { AskParent, parentPayOn } from "./ask-parent";
import { startCheckout, type CheckoutRequest } from "./checkout";
import { usePlusWeekCents } from "./plus-price";
import { checkoutAgain } from "./checkout";

/** Set when a checkout opens (startCheckout), cleared on a successful return: tells a back-button return apart. */
export const CHECKOUT_OUT_KEY = "unspool_checkout_out";
/** A note left more than this long ago is stale (they finished somewhere else, or closed the tab). */
const FRESH_MS = 30 * 60_000;

type Out = { kind: string; at: number };

/** Three one-tap answers, and one is required before the sheet goes away (Dec 2026: 4 of 4 skipped the old five). */
const REASONS = [
  ["nocard", "No card"],
  ["price", "Too expensive"],
  ["looking", "Just looking"],
] as const;

function readOut(): Out | null {
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_OUT_KEY);
    window.sessionStorage.removeItem(CHECKOUT_OUT_KEY);
    const o = raw ? (JSON.parse(raw) as Out) : null;
    return o && typeof o.kind === "string" && Date.now() - o.at < FRESH_MS ? o : null;
  } catch {
    return null;
  }
}

/**
 * Back from Stripe without starting (its cancel link, or the browser's back button: 16 of 26 returns in Dec 2026 came
 * back that way and nothing in the app noticed). Says plainly that nothing was charged, offers one tap to try again,
 * and asks what stopped them, so the next change can go after the real reason. Mounted once in the root layout.
 * Also logs checkout_cancelled once (it used to be logged again on every reload, because the address kept
 * ?checkout=cancelled), with "back" when it was the back button.
 */
export function CheckoutReturn() {
  const [kind, setKind] = useState<string | null>(null);
  // The cancel link's query (the plan or pack that was picked), so Try again opens that same checkout.
  const cancelled = useRef(new URLSearchParams());
  const [answered, setAnswered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // "Ask a parent to pay" (lib/parent-pay.ts): only after a "No card" answer, and only while the owner's switch is on.
  const [askParent, setAskParent] = useState(false);
  // Plus's price for this visitor (price_week A/B test): left out of the sentence until it's known.
  const plusCents = usePlusWeekCents();

  useEffect(() => {
    const url = new URL(window.location.href);
    const q = url.searchParams;
    const out = readOut();
    if (q.has("checkout_session")) return; // it went through
    let k: string | null = null;
    let how = "";
    if (q.get("checkout") === "cancelled") {
      k = (q.get("kind") ?? "").replace(/[^a-z]/g, "").slice(0, 20) || "subscription";
      cancelled.current = new URLSearchParams(q);
      for (const p of ["checkout", "kind", "tier", "billing", "pack"]) q.delete(p);
      window.history.replaceState(window.history.state, "", url);
    } else if (out?.kind === "trial") {
      // Only the trial: a plan switch goes to Stripe's billing portal, whose way back carries no marker of its own.
      k = "trial";
      how = " back";
    }
    if (!k) return;
    track("checkout_cancelled", `${k}${how}`);
    const kk = k;
    // A back-button return could also be someone who finished in another tab: only ask while the trial is still unused.
    const confirm = how && kk === "trial"
      ? fetch("/api/credits", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((b: { usage?: { trialEligible?: boolean } } | null) => Boolean(b?.usage?.trialEligible))
          .catch(() => false)
      : Promise.resolve(true);
    void confirm.then((ok) => ok && setKind(kk));
  }, []);

  if (!kind || typeof document === "undefined") return null;
  const trial = kind === "trial";
  // Closing waits for an answer: no close button, tap-outside or Escape until one of the three is picked.
  const close = () => answered && setKind(null);
  const retry = async () => {
    setBusy(true);
    setErr(null);
    track("checkout_retry", kind);
    // Back on a document (/s/<id>?reel=N): the new checkout returns to the same reel.
    const m = window.location.pathname.match(/^\/s\/([0-9a-f-]{36})/);
    const reel = Number(new URLSearchParams(window.location.search).get("reel")) || undefined;
    const returnTo = window.location.pathname.startsWith("/studio") ? ("/studio" as const) : undefined;
    const req: CheckoutRequest = checkoutAgain(kind, cancelled.current, returnTo);
    const e = await startCheckout(req, m?.[1], reel);
    if (e) {
      setErr(e);
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/55 sm:items-center sm:px-4" role="dialog" aria-modal aria-label="No charge was made" data-testid="checkout-return">
      <div className={`relative w-full max-w-[400px] rounded-t-[22px] border border-line bg-surface p-6 pb-[max(24px,env(safe-area-inset-bottom))] sm:rounded-[20px]${askParent ? " max-h-[100dvh] overflow-y-auto" : ""}`}>
        <h2 className="font-display text-[24px] leading-[1.1]">No charge was made</h2>
        <p className="mt-2 text-[14.5px] leading-snug text-muted">
          {trial
            ? `Your free reels are still here. The Ultra trial is $0 today: Stripe asks for a card only so ${PLANS[TRIAL.tier].name} can carry on after ${TRIAL.days === 1 ? "a day" : `${TRIAL.days} days`}${plusCents !== null ? `, at ${formatCents(plusCents)}/week,` : ""} if you don't cancel. We email you before you're charged.`
            : "Your free reels are still here, and nothing was charged."}
        </p>

        {!answered ? (
          <div className="mt-5">
            <div className="text-[13px] font-semibold text-ink">What stopped you?</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {REASONS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    track("checkout_reason", id);
                    setAnswered(true);
                    if (id === "nocard" && kind !== "topup") {
                      void parentPayOn().then((on) => {
                        if (!on) return;
                        track("parent_pay_offered", kind);
                        setAskParent(true);
                      });
                    }
                  }}
                  className="min-h-[44px] rounded-full border border-line px-2 text-[13.5px] font-medium text-ink hover:border-thread"
                  data-testid={`reason-${id}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-5 text-[13px] text-thread" data-testid="reason-thanks">Thanks, that helps.</p>
        )}
        {answered && askParent && <AskParent kind={trial ? "trial" : "subscription"} />}

        <button type="button" onClick={retry} disabled={busy} className="mt-5 min-h-[50px] w-full rounded-full bg-thread px-4 text-[15.5px] font-semibold text-paper hover:opacity-90 disabled:opacity-60" data-testid="checkout-retry">
          {busy ? "Loading..." : trial ? "Try Ultra free" : "Try again"}
        </button>
        {answered && (
          <button type="button" onClick={close} className="mt-2 w-full py-2 text-center text-[14px] font-medium text-muted hover:text-ink" data-testid="checkout-return-close">
            Not now, keep it free
          </button>
        )}
        {err && (
          <p role="alert" className="mt-1 text-center text-[13px] text-coral">
            {err}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
