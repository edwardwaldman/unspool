// How credits are spent (lib/credits.ts): the SQL functions do the atomic accounting, so these tests pin what the app
// asks them for. A paid plan spends its weekly allowance for the right period; a free account spends bought top-ups
// first, then one free reel under the daily cap and the 5-minute timer; a network that used its free reels gets none;
// a failed claim is an error, never a free unlock.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { profileRow, src, supabase, uuid, type Row } from "./helpers/app.mts";

const { entitlementFor, fundPlannedDocument, unlockWithCredits, unlockFreeReel, topupBalance } = await import(src("lib/credits.ts"));
const { PLANS } = await import(src("lib/plans.ts"));
const { LIMITS } = await import(src("lib/config.ts"));

const DAY = 864e5;
const args = (fn: string) => supabase.callsTo(`rpc/${fn}`).map((c) => c.body as Row);
let answers: Record<string, unknown>;
beforeEach(() => {
  supabase.reset();
  answers = { claim_rate: true, credit_balance: [{ used: 0, topup: 0 }], claim_credits: 0, claim_free_reel: "ok" };
  for (const fn of Object.keys(answers)) supabase.rpcs.set(fn, () => answers[fn]);
});

const free = () => profileRow({ id: uuid() });
const paid = (tier: "plus" | "pro" | "ultra") => profileRow({ id: uuid(), plan: "sub", tier, subscription_status: "active", stripe_subscription_id: "sub_1", current_period_start: new Date(Date.now() - DAY).toISOString(), current_period_end: new Date(Date.now() + 6 * DAY).toISOString() });
const doc = (changes: Row = {}) => ({ id: uuid(), reel_count: 6, credit_reels: 1, ip_hash: "net-1", ...changes }) as never;

describe("funding a newly planned document", () => {
  test("a paid plan reserves one credit per planned reel from this period's allowance", async () => {
    const p = paid("pro");
    const ent = entitlementFor(p);
    answers.claim_credits = 6;
    assert.equal(await fundPlannedDocument("doc-1", ent, 6), 6);
    assert.deepEqual(args("claim_credits"), [{ p_subject: `u:${p.id}`, p_document_id: "doc-1", p_requested: 6, p_allowance: PLANS.pro.credits, p_period_start: p.current_period_start }]);
    assert.equal(args("claim_free_reel").length, 0);
  });
  test("a free account with bought top-ups spends them first (no weekly allowance)", async () => {
    const ent = entitlementFor(free());
    answers.credit_balance = [{ used: 0, topup: 12 }];
    answers.claim_credits = 5;
    assert.equal(await fundPlannedDocument("doc-1", ent, 5, "net-1"), 5);
    assert.equal(args("claim_credits")[0].p_allowance, 0);
    assert.equal(args("claim_free_reel").length, 0, "no free reel spent as well");
  });
  test("otherwise a free account gets reel 1 from the daily free allowance: 3 a day, 5 minutes apart", async () => {
    const ent = entitlementFor(free());
    assert.equal(await fundPlannedDocument("doc-1", ent, 5, "net-1"), 1);
    const [a] = args("claim_free_reel");
    assert.deepEqual([a.p_daily_limit, a.p_interval_min, a.p_first], [3, 5, true]);
    answers.claim_free_reel = "cap";
    assert.equal(await fundPlannedDocument("doc-2", ent, 5, "net-1"), 0, "over the daily cap: nothing funded");
  });
  test("signed out, the network's limit applies instead of an account's", async () => {
    const ent = entitlementFor(null, "ip:net-1");
    await fundPlannedDocument("doc-1", ent, 5, "net-1");
    assert.equal(args("claim_free_reel")[0].p_daily_limit, LIMITS.freeReelsPerNetwork);
  });
  test("a network that used up its free reels gets none, without asking for one", async () => {
    answers.claim_rate = false;
    assert.equal(await fundPlannedDocument("doc-1", entitlementFor(free()), 5, "net-1"), 0);
    assert.equal(args("claim_free_reel").length, 0);
    assert.match(String(args("claim_rate")[0].p_key), /^freereel:net-1$/);
  });
});

describe("unlocking more reels", () => {
  test("with credits: asks for exactly the locked reels; nothing locked asks for nothing", async () => {
    const ent = entitlementFor(paid("plus"));
    assert.deepEqual(await unlockWithCredits(doc(), ent), { status: "none", granted: 0 });
    assert.equal(args("claim_credits")[0].p_requested, 5);
    assert.equal(args("claim_credits")[0].p_allowance, PLANS.plus.credits);
    assert.deepEqual(await unlockWithCredits(doc({ credit_reels: 6 }), ent), { status: "done", granted: 0 });
    assert.equal(args("claim_credits").length, 1);
  });
  test("a free account unlocking with credits can only spend top-ups", async () => {
    await unlockWithCredits(doc(), entitlementFor(free()));
    assert.equal(args("claim_credits")[0].p_allowance, 0);
  });
  test("a failed claim is an error, never a free unlock", async () => {
    answers.claim_credits = null;
    assert.deepEqual(await unlockWithCredits(doc(), entitlementFor(paid("ultra"))), { status: "error", granted: 0 });
    answers.claim_free_reel = null;
    assert.deepEqual(await unlockFreeReel(doc(), entitlementFor(free())), { status: "error", granted: 0 });
  });
  test("the next free reel: the timer and daily cap are checked in SQL, and a wait is passed on", async () => {
    answers.claim_free_reel = "wait";
    assert.deepEqual(await unlockFreeReel(doc(), entitlementFor(free())), { status: "wait", granted: 0 });
    const [a] = args("claim_free_reel");
    assert.deepEqual([a.p_daily_limit, a.p_interval_min, a.p_first], [3, 5, false]);
  });
  test("the network cap applies to free unlocks too (but not to the owner testing, who passes no network)", async () => {
    answers.claim_rate = false;
    assert.deepEqual(await unlockFreeReel(doc(), entitlementFor(free())), { status: "cap", granted: 0 });
    answers.claim_free_reel = "wait";
    assert.equal((await unlockFreeReel(doc(), entitlementFor(free()), null)).status, "wait");
  });
});

describe("top-up balance", () => {
  test("read for this week's period; never negative; missing reads as 0", async () => {
    answers.credit_balance = [{ used: 3, topup: 40 }];
    assert.equal(await topupBalance("u:1"), 40);
    answers.credit_balance = { topup: -5 };
    assert.equal(await topupBalance("u:1"), 0);
    answers.credit_balance = null;
    assert.equal(await topupBalance("u:1"), 0);
    const monday = new Date(String(args("credit_balance")[0].p_period_start));
    assert.equal(monday.getUTCDay(), 1, "the week starts on Monday (UTC)");
    assert.equal(monday.getUTCHours() + monday.getUTCMinutes(), 0);
  });
});
