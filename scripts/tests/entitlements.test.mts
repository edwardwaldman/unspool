// Who gets what: tiers, the trial, credits per period and who may open a document (lib/credits.ts tierOf and
// entitlementFor, lib/access.ts, lib/drip.ts). These decide what a paying customer gets, so they must not drift.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { profileRow, signedIn, signedOut, src, uuid } from "./helpers/app.mts";

const { tierOf, entitlementFor, subjectForDoc } = await import(src("lib/credits.ts"));
const { canAccess, isUnlocked, freeReelLimit, reelTotal } = await import(src("lib/access.ts"));
const { nextDripAt, DRIP_INTERVAL_MS } = await import(src("lib/drip.ts"));
const { asTier, isSubscribed } = await import(src("lib/viewer.ts"));
const { PLANS, TRIAL } = await import(src("lib/plans.ts"));
const { MAX_REELS } = await import(src("lib/config.ts"));

type Profile = Parameters<typeof tierOf>[0] & object;
const DAY = 864e5;
const iso = (ms: number) => new Date(ms).toISOString();
const now = Date.now();
const sub = (changes: Partial<Profile> = {}) =>
  profileRow({ id: uuid(), plan: "sub", tier: "plus", subscription_status: "active", stripe_subscription_id: "sub_1", current_period_start: iso(now - DAY), current_period_end: iso(now + 6 * DAY), ...changes });
const OWNER = "owner@unspool.test";

describe("tierOf", () => {
  test("nobody, a free account and a lapsed subscription are free", () => {
    assert.equal(tierOf(null), "free");
    assert.equal(tierOf(profileRow({ id: uuid() })), "free");
    assert.equal(tierOf(sub({ current_period_end: iso(now - 4 * DAY) })), "free", "period ended over 3 days ago without a renewal");
    assert.equal(tierOf(sub({ current_period_end: iso(now - 2 * DAY) })), "plus", "a renewal a little late (webhook grace) keeps the plan");
  });
  test("a subscription is its tier; the old single plan (no tier) is Plus", () => {
    assert.equal(tierOf(sub({ tier: "pro" })), "pro");
    assert.equal(tierOf(sub({ tier: "ultra" })), "ultra");
    assert.equal(tierOf(sub({ tier: null })), "plus");
    assert.equal(tierOf(sub({ tier: "free" })), "plus");
  });
  test("a comp plan counts when it is higher than what they pay for, never lower", () => {
    assert.equal(tierOf(profileRow({ id: uuid(), comp_tier: "pro" })), "pro");
    assert.equal(tierOf(sub({ tier: "plus", comp_tier: "ultra" })), "ultra");
    assert.equal(tierOf(sub({ tier: "ultra", comp_tier: "plus" })), "ultra");
  });
  test("the owner is Ultra, except while viewing the site as another tier", () => {
    const owner = profileRow({ id: uuid(), email: OWNER });
    assert.equal(tierOf(owner), "ultra");
    assert.equal(tierOf(asTier(owner, "free")), "free");
    assert.equal(tierOf(asTier(owner, "plus")), "plus");
    assert.equal(tierOf(profileRow({ id: uuid(), email: ` ${OWNER.toUpperCase()} ` })), "ultra", "owner match ignores case and spaces");
    assert.equal(tierOf(profileRow({ id: uuid(), email: `x${OWNER}` })), "free");
  });
  test("isSubscribed follows the same rules", () => {
    assert.equal(isSubscribed(null), false);
    assert.equal(isSubscribed(sub()), true);
    assert.equal(isSubscribed(sub({ plan: "free" })), false);
    assert.equal(isSubscribed(profileRow({ id: uuid(), comp_tier: "plus" })), true);
  });
});

describe("entitlementFor", () => {
  test("free: no weekly credits, a monthly period, the account's own ledger", () => {
    const p = profileRow({ id: uuid() });
    const e = entitlementFor(p);
    assert.equal(e.tier, "free");
    assert.equal(e.allowance, 0);
    assert.equal(e.trialing, false);
    assert.equal(e.subject, `u:${p.id}`);
    assert.equal(new Date(e.periodStart).getUTCDate(), 1, "starts on the 1st of the month");
    assert.ok(Date.parse(e.resetsAt) > now);
  });
  test("signed out pays from the document's network ledger", () => {
    assert.equal(entitlementFor(null, "ip:abc").subject, "ip:abc");
    assert.equal(entitlementFor(null).subject, "ip:unknown");
  });
  test("paid weekly: the plan's credits for the Stripe period", () => {
    for (const tier of ["plus", "pro", "ultra"] as const) {
      const p = sub({ tier });
      const e = entitlementFor(p);
      assert.equal(e.tier, tier);
      assert.equal(e.allowance, PLANS[tier].credits);
      assert.equal(e.periodStart, p.current_period_start);
      assert.equal(e.resetsAt, p.current_period_end);
    }
  });
  test("the trial gets Ultra's features, capped at TRIAL.maxReels, and says when it ends", () => {
    const p = sub({ tier: "plus", subscription_status: "trialing", current_period_end: iso(now + DAY) });
    const e = entitlementFor(p);
    assert.equal(e.tier, TRIAL.features);
    assert.equal(e.trialing, true);
    assert.equal(e.allowance, TRIAL.maxReels);
    assert.equal(e.trialEndsAt, p.current_period_end);
  });
  test("a comp plan is never a trial", () => {
    const e = entitlementFor(sub({ tier: "plus", subscription_status: "trialing", comp_tier: "pro" }));
    assert.equal(e.trialing, false);
    assert.equal(e.tier, "pro");
    assert.equal(e.allowance, PLANS.pro.credits);
  });
  test("a mid-week upgrade's pro-rata allowance applies to its own period only, never above the plan", () => {
    const start = iso(now - DAY);
    assert.equal(entitlementFor(sub({ tier: "pro", current_period_start: start, allowance_override: 60, allowance_period: start })).allowance, 60);
    assert.equal(entitlementFor(sub({ tier: "pro", current_period_start: start, allowance_override: 60, allowance_period: iso(now - 8 * DAY) })).allowance, PLANS.pro.credits);
    assert.equal(entitlementFor(sub({ tier: "plus", current_period_start: start, allowance_override: 999, allowance_period: start })).allowance, PLANS.plus.credits);
  });
  test("yearly plans reset credits every 7 days from the start date", () => {
    const start = now - 17 * DAY - 3_600_000; // two full weeks and a bit ago
    const e = entitlementFor(sub({ tier: "pro", billing_interval: "year", current_period_start: iso(start), current_period_end: iso(start + 365 * DAY) }));
    assert.equal(e.allowance, PLANS.pro.credits);
    assert.equal(Date.parse(e.periodStart), start + 14 * DAY);
    assert.equal(Date.parse(e.resetsAt), start + 21 * DAY);
  });
  test("the owner tests without limits; an owner test view gets its own ledger and the tier's limits", () => {
    const owner = profileRow({ id: uuid(), email: OWNER });
    const e = entitlementFor(owner);
    assert.equal(e.tier, "ultra");
    assert.equal(e.allowance, 1_000_000);
    const view = entitlementFor(asTier(owner, "plus"));
    assert.equal(view.subject, `u:${owner.id}:view:plus`);
    assert.equal(view.allowance, PLANS.plus.credits);
  });
});

describe("documents: who may open them and how many reels play", () => {
  const userDoc = { user_id: "u1", anon_token: null };
  const anonDoc = { user_id: null, anon_token: "tok-1" };
  test("an account's document is only theirs", () => {
    assert.equal(canAccess(userDoc, signedIn(profileRow({ id: "u1" }))), true);
    assert.equal(canAccess(userDoc, signedIn(profileRow({ id: "u2" }))), false);
    assert.equal(canAccess(userDoc, signedOut("tok-1")), false);
  });
  test("a signed-out preview is only the browser that made it", () => {
    assert.equal(canAccess(anonDoc, signedOut("tok-1")), true);
    assert.equal(canAccess(anonDoc, signedOut("tok-2")), false);
    assert.equal(canAccess(anonDoc, signedOut(null)), false);
    assert.equal(canAccess({ user_id: null, anon_token: null }, signedOut(null)), false, "no token on either side is not a match");
  });
  test("unlocked: bought outright, or every planned reel paid with credits", () => {
    assert.equal(isUnlocked({ unlocked: true, credit_reels: 0, reel_count: 5 }), true);
    assert.equal(isUnlocked({ unlocked: false, credit_reels: 5, reel_count: 5 }), true);
    assert.equal(isUnlocked({ unlocked: false, credit_reels: 4, reel_count: 5 }), false);
    assert.equal(isUnlocked({ unlocked: false, credit_reels: 3, reel_count: 0 }), false, "not planned yet");
  });
  test("playable reels are the paid ones; free owners see when the next free reel unlocks", () => {
    const doc = { unlocked: false, user_id: "u1", created_at: iso(now), reel_count: 6, credit_reels: 2, free_unlocked_at: iso(now - 60_000) };
    const free = freeReelLimit(doc, signedIn(profileRow({ id: "u1" })));
    assert.equal(free.playable, 2);
    assert.equal(free.nextFreeAt, iso(now - 60_000 + DRIP_INTERVAL_MS));
    const plus = freeReelLimit(doc, signedIn(sub({ id: "u1" })));
    assert.equal(plus.playable, 2);
    assert.equal(plus.nextFreeAt, null, "paid tiers don't drip");
    assert.equal(freeReelLimit({ ...doc, credit_reels: 99 }, signedIn(profileRow({ id: "u1" }))).playable, 6, "never more than planned");
    assert.equal(freeReelLimit({ ...doc, unlocked: true }, signedIn(profileRow({ id: "u1" }))).playable, 6);
  });
  test("the drip: next free reel FREE_REEL_INTERVAL_MIN after the last, none when all are open", () => {
    assert.equal(DRIP_INTERVAL_MS, 5 * 60_000);
    assert.equal(nextDripAt(null, 1, 5), null);
    assert.equal(nextDripAt(iso(now), 5, 5), null);
    assert.equal(nextDripAt("not a date", 1, 5), null);
    assert.equal(nextDripAt(iso(now), 1, 5), iso(now + DRIP_INTERVAL_MS));
  });
  test("reelTotal falls back to MAX_REELS until the plan exists; ledger subjects", () => {
    assert.equal(reelTotal({ reel_count: 0 }), MAX_REELS);
    assert.equal(reelTotal({ reel_count: 0 }, 4), 4);
    assert.equal(reelTotal({ reel_count: 7 }, 4), 7);
    assert.equal(subjectForDoc({ user_id: "u1", ip_hash: "h" }), "u:u1");
    assert.equal(subjectForDoc({ user_id: null, ip_hash: "h" }), "ip:h");
    assert.equal(subjectForDoc({ user_id: null, ip_hash: null }), "ip:unknown");
  });
});
