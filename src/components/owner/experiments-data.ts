"use client";

import { useCallback, useEffect, useState } from "react";
import type { ExperimentResult, ResultRange } from "@/lib/experiment-results";
import type { PreviewCompare } from "@/lib/preview-results";

// The A/B results (api/owner/experiments), shared by the owner panel's card and the terminal view.

export type StripePriceCheck = { variant: string; expected: number; unitAmount: number | null; interval: string | null; active: boolean; ok: boolean };
export type Experiments = { range: ResultRange; results: ExperimentResult[]; prices: StripePriceCheck[] | null; /** The signed-out preview, before vs after its launch. */ signedOut: PreviewCompare | null; preview: Record<string, string>; at: string };

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const rate = (x: number, n: number) => (n ? `${Math.round((x / n) * 100)}%` : "–");

/** Running tests, and those whose result is in (enough data to call). */
export const summary = (d: Experiments | null) => ({
  running: d?.results.filter((r) => r.enabled && !r.forced).length ?? 0,
  called: d?.results.filter((r) => r.enabled && !r.forced && r.call.ready).length ?? 0,
  winners: d?.results.filter((r) => r.forced).map((r) => `${r.key}: ${r.forced}`) ?? [],
});

export function useExperimentResults(tick = 0, range: ResultRange = "start") {
  const [d, setD] = useState<Experiments | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await fetch(`/api/owner/experiments?range=${range}`, { cache: "no-store" }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) return setErr(body.error ?? "Couldn't read experiments");
    setErr(null);
    setD(body);
  }, [range]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, tick]);
  const change = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await fetch("/api/owner/experiments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      if (!res?.ok) setErr("Couldn't save the change");
      await load();
    },
    [load],
  );
  return { d, err, load, change };
}
