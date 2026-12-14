"use client";

import { PLANS, TRIAL } from "@/lib/plans";
import { PlusWeekPrice } from "./plus-price";

/**
 * The trial's terms in one line, under every button that starts it: card needed but $0 today, TRIAL.days with Ultra's
 * features, then the weekly plan it becomes (lib/plans.ts TRIAL), until cancelled, with an email before the charge.
 */
export function TrialTerms({ className = "" }: { className?: string }) {
  return (
    <p className={className} data-testid="trial-terms">
      Card needed, $0 today. {TRIAL.days === 1 ? "1 day" : `${TRIAL.days} days`} of Ultra free, then {PLANS[TRIAL.tier].name} at <PlusWeekPrice />/week until you cancel. We&apos;ll email you before you&apos;re charged.
    </p>
  );
}
