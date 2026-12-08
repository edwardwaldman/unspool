import { formatCents, PLANS, TRIAL } from "@/lib/plans";

/**
 * The trial's terms in one line, under every button that starts the free trial: that Stripe will ask for a card but
 * charges nothing today, how long it lasts, what it costs afterwards, that it renews until cancelled, and that we email
 * a day before the first charge (lib/trial-notice.ts does). Dec 2026: 22 of 24 who tapped the trial left Stripe's card
 * form within seconds, and nothing in the app had said a card was needed.
 */
export function TrialTerms({ className = "" }: { className?: string }) {
  return (
    <p className={className} data-testid="trial-terms">
      Card needed, $0 today. {TRIAL.days}-day free trial, then {formatCents(PLANS[TRIAL.tier].priceCents)}/week until you cancel. We&apos;ll email you a day before you&apos;re charged.
    </p>
  );
}
