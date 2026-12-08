import { formatCents, PLANS, TRIAL } from "@/lib/plans";

/**
 * The free sample's terms in one line, under every button that starts it: no card, the next TRIAL.maxReels reels free
 * once, then Plus at its weekly price (lib/plans.ts TRIAL, lib/sample-trial.ts). Until Dec 8 2026 this was a card trial.
 */
export function TrialTerms({ className = "" }: { className?: string }) {
  return (
    <p className={className} data-testid="trial-terms">
      No card needed. Your next {TRIAL.maxReels} reels unlock free, once per account. After that, Plus is {formatCents(PLANS[TRIAL.tier].priceCents)}/week.
    </p>
  );
}
