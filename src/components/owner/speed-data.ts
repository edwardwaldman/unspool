"use client";

import { useCallback, useEffect, useState } from "react";

// Reel 1's speed on real uploads (api/owner/speed), shared by the owner panel's card and the terminal view.

export type SpeedRange = 1 | 7 | 30;
export type SpeedSummary = { count: number; mean: number | null; median: number | null; p90: number | null; fastest: number | null; slowest: number | null; underTarget: number | null };
export type SpeedUpload = { at: string; kind: string; pages: number | null; ms: number | null; outlier: boolean; state: "playable" | "failed" | "making" | "no reel"; quick: boolean; steps: { name: string; ms: number }[] };
export type Speed = {
  range: SpeedRange;
  target: number;
  outlierMs: number;
  now: SpeedSummary;
  before: SpeedSummary;
  uploads: number;
  failed: number;
  noReel: number;
  outliers: { at: string; kind: string; ms: number | null }[];
  last: SpeedUpload | null;
  recent: SpeedUpload[];
  series: { label: string; start: string; count: number; mean: number | null; median: number | null }[];
  kinds: (SpeedSummary & { kind: string; failed: number })[];
  steps: { name: string; count: number; mean: number | null; median: number | null }[];
  paths: (SpeedSummary & { path: string })[];
};

export const sec = (ms: number | null | undefined) => (ms === null || ms === undefined ? "–" : `${(ms / 1000).toFixed(1)}s`);
export const pct = (x: number | null | undefined) => (x === null || x === undefined ? "–" : `${Math.round(x * 100)}%`);

/** The speed numbers for a window, reloaded when the window changes or `tick` moves on. */
export function useSpeed(range: SpeedRange, tick = 0) {
  const [s, setS] = useState<Speed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/owner/speed?range=${range}`, { cache: "no-store" }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setLoading(false);
    if (!res || !res.ok) return setErr(body.error ?? "Couldn't read reel speed");
    setErr(null);
    setS(body);
  }, [range]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, tick]);
  return { s, err, loading, load };
}
