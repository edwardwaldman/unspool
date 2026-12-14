"use client";

import { useState } from "react";
import { PAID_TIERS, PLANS, TRIAL, approxMonthly, formatCents, priceFor, yearlySavingsPct, type Billing, type Tier } from "@/lib/plans";
import { track } from "../analytics/track";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { startCheckout } from "./checkout";
import { usePlusWeekCents } from "./plus-price";

const PERKS: Record<Exclude<Tier, "free">, string> = {
  plus: "reel style, no watermark, up to 60 pages",
  pro: "priority, longer reels, up to 150 pages",
  ultra: `everything in Pro, up to ${PLANS.ultra.maxPages.toLocaleString("en-US")} pages, early features`,
};

/**
 * Every paid plan in one sheet: weekly or yearly, Plus / Pro / Ultra, each straight to Stripe checkout.
 * Opened from "See all plans" next to the one-tap trial button, so the default path stays one tap.
 */
/** The small "See all plans" link that opens the picker, for under a one-tap trial button. */
export function SeeAllPlans({ returnTo, trialEligible, inline = false }: { returnTo?: "/studio"; /** Plus weekly then starts the free trial, as the main button does. */ trialEligible?: boolean; /** A small underlined link inside a line of text (the paywall's terms), not its own row. */ inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const eligible = Boolean(trialEligible);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          track("plans_opened");
          setOpen(true);
        }}
        className={inline ? "font-medium text-ink underline underline-offset-2 hover:text-thread" : "mt-2 w-full py-2 text-center text-[13.5px] font-medium text-muted underline-offset-4 hover:text-ink hover:underline"}
        data-testid="see-all-plans"
      >
        See all plans
      </button>
      <PlanPicker open={open} onClose={() => setOpen(false)} returnTo={returnTo} trialEligible={eligible} />
    </>
  );
}

/**
 * With the trial still unused, weekly Plus starts the free trial (as the one-tap button does): "See all plans" used to
 * send people who still had the trial to a pay-now checkout without it (Dec 2026 friction audit).
 */
export function PlanPicker({ open, onClose, returnTo, trialEligible = false }: { open: boolean; onClose: () => void; returnTo?: "/studio"; trialEligible?: boolean }) {
  const [billing, setBilling] = useState<Billing>("week");
  const [busy, setBusy] = useState<Tier | null>(null);
  // Plus's weekly price follows this visitor's price_week arm (the same one the checkout charges).
  const plus = usePlusWeekCents();
  const weeklyOf = (t: Tier) => (t === "plus" ? (plus ?? undefined) : undefined);
  const pick = async (tier: Exclude<Tier, "free">) => {
    setBusy(tier);
    const trial = trialEligible && tier === TRIAL.tier && billing === "week";
    track("plan_picked", `${tier} ${billing}${trial ? " trial" : ""}`);
    const err = await startCheckout(trial ? { kind: "trial", returnTo } : { kind: "subscription", tier, billing, returnTo });
    if (err) {
      toast(err, 4000);
      setBusy(null);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="All plans" z={90}>
      <div className="max-h-[78dvh] overflow-y-auto px-5 pb-6 pt-2" data-testid="plan-picker">
        <div className="font-display text-[22px] text-ink">Pick a plan</div>
        <div className="mt-3 inline-flex rounded-full border border-line p-1" role="tablist" aria-label="Billing">
          {(["week", "year"] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="tab"
              aria-selected={billing === b}
              onClick={() => setBilling(b)}
              className={`rounded-full px-4 py-1.5 text-[13.5px] font-semibold ${billing === b ? "bg-ink text-paper" : "text-muted"}`}
            >
              {b === "week" ? "Weekly" : `Yearly (save up to ${Math.max(...PAID_TIERS.map((t) => yearlySavingsPct(t, weeklyOf(t))))}%)`}
            </button>
          ))}
        </div>
        <ul className="mt-4 space-y-2.5">
          {PAID_TIERS.map((tier) => {
            const p = PLANS[tier];
            const cents = priceFor(tier, billing, weeklyOf(tier));
            const unknown = tier === "plus" && billing === "week" && plus === null;
            return (
              <li key={tier}>
                <button
                  type="button"
                  onClick={() => pick(tier)}
                  disabled={busy !== null}
                  className="flex w-full items-center gap-3 rounded-[18px] border border-line px-4 py-4 text-left transition-colors hover:border-thread disabled:opacity-60"
                  data-testid={`plan-${tier}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[17px] font-semibold text-ink">{p.name}</span>
                      {trialEligible && tier === TRIAL.tier && billing === "week" && (
                        <span className="rounded-full bg-thread px-2 py-0.5 text-[11px] font-semibold text-paper">{TRIAL.days === 1 ? "1 day" : `${TRIAL.days} days`} of Ultra free</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] text-muted">
                      {p.credits} reels a week, {PERKS[tier]}
                    </div>
                  </div>
                  <div className={`shrink-0 text-right ${unknown ? "invisible" : ""}`}>
                    <div className="font-mono text-[17px] font-bold text-ink">{busy === tier ? "…" : formatCents(cents)}</div>
                    <div className="text-[11.5px] text-muted">{billing === "week" ? `/week (${approxMonthly(cents)})` : "/year"}</div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[12px] text-muted">
          {trialEligible ? `Weekly ${PLANS[TRIAL.tier].name} starts with ${TRIAL.days === 1 ? "a day" : `${TRIAL.days} days`} of Ultra free: card needed, $0 today, and we email you before it's charged. ` : ""}
          Cancel any time from Plan & billing. Secure checkout by Stripe.
        </p>
      </div>
    </Sheet>
  );
}
