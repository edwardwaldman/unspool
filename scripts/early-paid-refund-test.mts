// Pipeline flag early_reel_one_paid, offline: which reels paid for early are refunded when the plan ends with fewer
// reels than were claimed (overClaimedReels). Nothing is called or charged. Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/early-paid-refund-test.mts
import { register } from "node:module";

const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

const { overClaimedReels } = await import("../src/lib/pipeline.ts");

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

check(same(overClaimedReels(2, 10), []), "2 paid early, plan of 10: nothing refunded");
check(same(overClaimedReels(10, 10), []), "whole plan paid: nothing refunded");
check(same(overClaimedReels(2, 2), []), "plan cut to the 2 streamed reels: nothing refunded");
check(same(overClaimedReels(2, 1), [2]), "2 paid early, plan ended with 1: reel 2 refunded");
check(same(overClaimedReels(2, 0), [1, 2]), "2 paid early, no reels kept: both refunded");
check(same(overClaimedReels(0, 0), []), "nothing paid: nothing refunded");

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
