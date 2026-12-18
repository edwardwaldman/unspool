// Tests for src/components/analytics/visit-credit.ts (run: npm run test:visits).
import { test } from "node:test";
import assert from "node:assert/strict";
import { paidVisitKinds, signupVisitIds, withSignupStep, type CreditVisit } from "../src/components/analytics/visit-credit.ts";

const T = (min: number) => new Date(Date.UTC(2026, 11, 16, 12, 0, 0) + min * 60_000).toISOString();
const visit = (id: string, user: string | null, start: number, last: number, signed = false): CreditVisit => ({ id, user_id: user, started_at: T(start), last_seen_at: T(last), signed_up: signed });

test("a Google sign-up in the same tab: the visit that was going when the account was made", () => {
  // Landed at 0, left for Google at 3, came back signed in, last event at 9; account made at 4.
  const vs = [visit("a", "u1", 0, 9)];
  assert.deepEqual([...signupVisitIds(vs, new Map([["u1", T(4)]]))], ["a"]);
});

test("the provider sent them back to a new tab: the visit that started just after counts", () => {
  const vs = [visit("b", "u1", 4.5, 12)];
  assert.deepEqual([...signupVisitIds(vs, new Map([["u1", T(4)]]))], ["b"]);
});

test("the visit already going wins over one that started just after, and only one visit counts", () => {
  const vs = [visit("a", "u1", 0, 9), visit("b", "u1", 4.5, 12), visit("c", "u1", 5, 6)];
  assert.deepEqual([...signupVisitIds(vs, new Map([["u1", T(4)]]))], ["a"]);
});

test("a login to an older account never counts", () => {
  const vs = [visit("today", "u1", 60 * 24 * 5, 60 * 24 * 5 + 10)];
  assert.equal(signupVisitIds(vs, new Map([["u1", T(0)]])).size, 0);
});

test("an account whose visit already says signup_done is left alone", () => {
  const vs = [visit("email", "u1", 0, 9, true), visit("other", "u1", 3, 20)];
  assert.equal(signupVisitIds(vs, new Map([["u1", T(4)]])).size, 0);
});

test("a visit that ended long before the account was made doesn't count", () => {
  const vs = [visit("old", "u1", 0, 5)];
  assert.equal(signupVisitIds(vs, new Map([["u1", T(30)]])).size, 0);
});

test("no account time (profile missing): nothing is credited", () => {
  assert.equal(signupVisitIds([visit("a", "u1", 0, 9)], new Map()).size, 0);
});

test("signed-out visits are never credited", () => {
  assert.equal(signupVisitIds([visit("anon", null, 0, 9)], new Map([["u1", T(4)]])).size, 0);
});

test("a completed checkout goes to the latest visit that had started and was still going", () => {
  const vs = [visit("earlier", "u1", 0, 30), visit("buying", "u1", 100, 130), visit("later", "u1", 200, 210)];
  const kinds = paidVisitKinds(vs, [{ user_id: "u1", at: T(125), kind: "trial" }]);
  assert.deepEqual([...kinds], [["buying", "trial"]]);
});

test("a checkout up to two hours after the visit's last event still counts; later than that it doesn't", () => {
  const vs = [visit("v", "u1", 0, 10)];
  assert.deepEqual([...paidVisitKinds(vs, [{ user_id: "u1", at: T(100), kind: "subscription" }])], [["v", "subscription"]]);
  assert.equal(paidVisitKinds(vs, [{ user_id: "u1", at: T(200), kind: "subscription" }]).size, 0);
});

test("a payment wins over a trial in the same visit; an unknown kind reads as completed", () => {
  const vs = [visit("v", "u1", 0, 60), visit("w", "u2", 0, 60)];
  const kinds = paidVisitKinds(vs, [
    { user_id: "u1", at: T(10), kind: "trial" },
    { user_id: "u1", at: T(20), kind: "topup" },
    { user_id: "u2", at: T(30), kind: null },
  ]);
  assert.equal(kinds.get("v"), "topup");
  assert.equal(kinds.get("w"), "completed");
});

test("checkouts without an account, or before any visit, are not credited", () => {
  const vs = [visit("v", "u1", 50, 60)];
  assert.equal(paidVisitKinds(vs, [{ user_id: null, at: T(55), kind: "trial" }, { user_id: "u1", at: T(10), kind: "trial" }]).size, 0);
});

test("the Account created step goes in where the account was made, naming the provider tapped before it", () => {
  const evs = [{ t: 0, name: "open" }, { t: 60_000, name: "auth_social", detail: "Google" }, { t: 300_000, name: "page", detail: "/studio" }];
  const out = withSignupStep(evs, T(0), T(4));
  assert.deepEqual(out.map((e) => e.name), ["open", "auth_social", "signup_done", "page"]);
  assert.deepEqual(out[2], { t: 240_000, name: "signup_done", detail: "Google" });
});

test("a trail that already has signup_done is unchanged; a new tab starts the step at 0 with no provider", () => {
  const has = [{ t: 0, name: "signup_done" }];
  assert.equal(withSignupStep(has, T(0), T(4)), has);
  assert.deepEqual(withSignupStep([{ t: 0, name: "open" }], T(5), T(4)), [{ t: 0, name: "open" }, { t: 0, name: "signup_done" }]);
});
