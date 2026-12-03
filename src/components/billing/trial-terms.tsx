import { formatCents, PLANS, TRIAL } from "@/lib/plans";

/**
 * The trial's terms in one line, under every button that starts the free trial: how long it lasts, what it costs
 * afterwards, that it renews until cancelled, and that we email before the first charge (lib/trial-notice.ts does).
 */
export function TrialTerms({ className = "" }: { className?: string }) {
  return (
    <p className={className} data-testid="trial-terms">
      {TRIAL.days}-day free trial, then {formatCents(PLANS[TRIAL.tier].priceCents)}/week until you cancel. We&apos;ll email you before you&apos;re charged.
    </p>
  );
}
