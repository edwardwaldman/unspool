// paywall_terms (card 16 of the owner's design PDF): the dated trial line under "Unlock My A+ Free", offline. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/paywall-terms-test.mts
// Checks:
// - the line shows the price this visitor is charged after the trial (both price_week arms), never a fixed number;
// - cancel-by and the first charge are now + the trial length (TRIAL.days), in the visitor's own time zone;
// - an unknown price shows nothing (null), not a wrong number;
// - paywall_terms is split 50/50 and crosses price_week independently (a hash of key + visitor).
import { register } from "node:module";
import { plusWeekCents, trialTermsLine } from "../src/lib/experiments-shared.ts";
import { TRIAL } from "../src/lib/plans.ts";

// lib/experiments.ts imports next/headers (request-only); bucket() never calls it, so a bare stub will do.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,export const cookies = async () => { throw new Error('no request'); };", shortCircuit: true }; return next(s, c); }`)}`);
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "service-role-test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// Fri 18 Dec 2026, 16:40 UTC.
const now = Date.parse("2026-12-18T16:40:00Z");

// 1. Both prices, from the price_week arm (the same function the checkout charges by)
{
  const ctl = trialTermsLine({ now, trialDays: TRIAL.days, cents: plusWeekCents("control"), timeZone: "UTC" });
  const tst = trialTermsLine({ now, trialDays: TRIAL.days, cents: plusWeekCents("test"), timeZone: "UTC" });
  check(ctl === "$0 today. Cancel by Sat 19 Dec, 4:40 PM. First charge $3.99 a week (plus tax where it applies) on Sat 19 Dec. Cancel online in Profile or at link.com.", `control price: "${ctl}"`);
  check(tst === "$0 today. Cancel by Sat 19 Dec, 4:40 PM. First charge $5.99 a week (plus tax where it applies) on Sat 19 Dec. Cancel online in Profile or at link.com.", `test price: "${tst}"`);
  check(TRIAL.days === 1, "the trial is 1 day (lib/plans.ts TRIAL)");
  const three = trialTermsLine({ now, trialDays: 3, cents: 399, timeZone: "UTC" });
  check(Boolean(three?.includes("Cancel by Mon 21 Dec, 4:40 PM")) && Boolean(three?.includes("on Mon 21 Dec")), `a longer trial moves both dates ("${three}")`);
}

// 2. Time zones: the visitor's own clock and date
{
  const ny = trialTermsLine({ now, trialDays: 1, cents: 399, timeZone: "America/New_York" });
  check(Boolean(ny?.includes("Cancel by Sat 19 Dec, 11:40 AM")), `New York: "${ny}"`);
  const la = trialTermsLine({ now: Date.parse("2026-12-19T04:30:00Z"), trialDays: 1, cents: 399, timeZone: "America/Los_Angeles" });
  check(Boolean(la?.includes("Cancel by Sat 19 Dec, 8:30 PM")) && Boolean(la?.includes("on Sat 19 Dec")), `Los Angeles keeps its own date (UTC would already say Sun 20 Dec): "${la}"`);
  const tokyo = trialTermsLine({ now, trialDays: 1, cents: 599, timeZone: "Asia/Tokyo" });
  check(Boolean(tokyo?.includes("Cancel by Sun 20 Dec, 1:40 AM")) && Boolean(tokyo?.includes("on Sun 20 Dec")), `Tokyo, past midnight: "${tokyo}"`);
  const kolkata = trialTermsLine({ now, trialDays: 1, cents: 399, timeZone: "Asia/Kolkata" });
  check(Boolean(kolkata?.includes("Cancel by Sat 19 Dec, 10:10 PM")), `a half-hour zone: "${kolkata}"`);
  const local = trialTermsLine({ now, trialDays: 1, cents: 399 });
  check(typeof local === "string" && local.startsWith("$0 today. Cancel by "), "no time zone given: the runtime's own (the browser's)");
}

// 3. Unknown price: nothing, not a guess
for (const cents of [null, undefined, 0, Number.NaN, -399]) check(trialTermsLine({ now, trialDays: 1, cents: cents as number | null }) === null, `cents ${String(cents)}: no line`);
check(trialTermsLine({ now: Number.NaN, trialDays: 1, cents: 399 }) === null, "an unknown clock: no line");

// 4. Assignment: 50/50, independent of price_week (lib/experiments.ts bucket)
{
  const { bucket } = await import("../src/lib/experiments.ts");
  const n = 20_000;
  const cells: Record<string, number> = {};
  let terms = 0;
  for (let i = 0; i < n; i++) {
    const id = crypto.randomUUID();
    const t = bucket("paywall_terms", id);
    if (t === "test") terms++;
    const k = `${bucket("price_week", id)}/${t}`;
    cells[k] = (cells[k] ?? 0) + 1;
  }
  check(Math.abs(terms / n - 0.5) < 0.015, `paywall_terms: ${((terms / n) * 100).toFixed(1)}% in test`);
  for (const k of ["control/control", "control/test", "test/control", "test/test"]) check(Math.abs((cells[k] ?? 0) / n - 0.25) < 0.015, `price_week/paywall_terms ${k}: ${(((cells[k] ?? 0) / n) * 100).toFixed(1)}% (~25%)`);
  const id = crypto.randomUUID();
  check(bucket("paywall_terms", id) === bucket("paywall_terms", id), "the same visitor always gets the same arm");
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
