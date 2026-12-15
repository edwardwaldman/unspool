import { NextResponse } from "next/server";
import { supabaseConfigured } from "@/lib/config";
import { experimentResults, type ExperimentResult } from "@/lib/experiment-results";
import { experimentConfig } from "@/lib/experiments";
import { EXPERIMENT_KEYS } from "@/lib/experiments-shared";

export const dynamic = "force-dynamic";

// Public, read-only feed for the owner's iPhone Home Screen widget: for each A/B test its name, on/off, days running and
// the plain verdict with a short reason. Deliberately nothing else: no revenue, sales, trial or visitor counts, no
// percentages, no user data, no keys. Cached for 5 minutes (in this instance and at the CDN) so it costs nothing to poll.

type WidgetTest = { name: string; on: boolean; daysRunning: number | null; verdict: string; reason: string };

/** A short reason with no numbers in it (the owner page's reasons carry counts and revenue). */
function publicReason(r: ExperimentResult): string {
  const v = r.verdict;
  const lead = /: (test|control)\b/.exec(v.label)?.[1] ?? /\((test|control) slightly ahead\)/.exec(v.label)?.[1];
  const arm = lead ? (lead === "test" ? "the new version" : "the original") : null;
  switch (v.tone) {
    case "paused":
      return "Paused: everyone sees the original.";
    case "winner":
      if (r.forced && r.forcedUntil) return `Everyone sees ${r.forced === "test" ? "the new version" : "the original"} for now, then it switches back on its own.`;
      return r.forced ? `You picked ${arm ?? "a winner"}; everyone sees it now.` : `${arm ? `${arm[0].toUpperCase()}${arm.slice(1)}` : "One version"} does clearly better, and it's unlikely to be chance.`;
    case "leading":
      return `${arm ? `${arm[0].toUpperCase()}${arm.slice(1)} is ahead so far` : "One version is ahead so far"}, but there isn't enough data yet.`;
    case "even":
      return "Both versions are close; the gap could still be chance.";
    default:
      return "Not enough data yet.";
  }
}

let cache: { at: number; body: { updatedAt: string; tests: WidgetTest[] } } | null = null;
const TTL_MS = 5 * 60_000;

export async function GET() {
  const headers = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600", "Access-Control-Allow-Origin": "*" };
  if (!supabaseConfigured) return NextResponse.json({ updatedAt: new Date().toISOString(), tests: [] }, { headers });
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      const cfg = await experimentConfig();
      const rows = EXPERIMENT_KEYS.map((k) => cfg.get(k)).filter((r): r is NonNullable<typeof r> => Boolean(r));
      const results = await experimentResults(rows, "start");
      const tests = results
        .map((r) => ({
          name: r.name,
          on: r.enabled,
          daysRunning: r.enabled && r.startedAt ? Math.max(0, Math.floor((Date.now() - Date.parse(r.startedAt)) / 864e5)) : null,
          verdict: r.verdict.label.replace(/ \(set by you\)$/, ""),
          reason: publicReason(r),
        }))
        .sort((a, b) => Number(b.on) - Number(a.on));
      cache = { at: Date.now(), body: { updatedAt: new Date().toISOString(), tests } };
    } catch (err) {
      console.error("[experiments/widget] failed", err);
      if (!cache) return NextResponse.json({ error: "Unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  return NextResponse.json(cache!.body, { headers });
}
