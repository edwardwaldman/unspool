"use client";

import { useExperiments } from "@/components/analytics/experiments";
import type { ExperimentKey } from "@/lib/experiments-shared";
import { formatCents, PLANS } from "@/lib/plans";

const EXPOSE: ExperimentKey[] = ["price_week"];

/** Plus's weekly price for this visitor (the price_week A/B test), or null until the server has said. */
export function usePlusWeekCents(): number | null {
  return useExperiments(EXPOSE)?.plusWeekCents ?? null;
}

/** "$3.99" (or this visitor's test price). Invisible until known, so it never shows one price and then another. */
export function PlusWeekPrice({ format = formatCents }: { format?: (cents: number) => string }) {
  const cents = usePlusWeekCents();
  if (cents === null) return <span className="invisible">{format(PLANS.plus.priceCents)}</span>;
  return <>{format(cents)}</>;
}
