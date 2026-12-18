// Lifecycle emails (src/lib/lifecycle*.ts), offline: no database and no Resend. The network is switched off for the
// whole file (any fetch fails the test), the store and the sender are node:test mocks, and the letters are rendered to
// files only. Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/lifecycle-test.mts
// Set LIFECYCLE_PREVIEWS=<folder> to also write each letter's HTML there (for screenshots).
// Checks:
// - who qualifies: "Your reels are waiting" (24-48 h after the document, fewer than half its reels watched, once per
//   document) and "Pick up where you left off" (3 days without a visit, once per 14 days, at most twice until they
//   come back), the 3-day limit across kinds, and the addresses never written to (Apple relay, owner and owner test
//   accounts, unsubscribed, unconfirmed, banned);
// - the send window: 14:00-20:00 in the recipient's time zone when known (whole, half and quarter-hour offsets and a
//   daylight-saving change), else UTC;
// - over many simulated daily runs: each document gets its "waiting" email from exactly one run, and an idle account
//   gets two "pick up" emails, then none until it visits again;
// - the letters: the document's real title and reel count, escaped; the one-click unsubscribe link in the footer and
//   as the List-Unsubscribe headers; no invented progress;
// - the run: off by default (nothing is read or sent), claim before send, a failed send gives its claim back, and two
//   runs at once send each email once.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import path from "node:path";
import { mock, test } from "node:test";

// lib/experiments.ts (the owner exclusion) imports next/headers; nothing here reads a request.
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.OWNER_EMAILS = "owner@example.test";
delete process.env.RESEND_API_KEY;

// No network: Supabase and Resend can't be reached from this file. One test swaps in a recorder for Resend's URL.
const offline = (async (input: RequestInfo | URL) => {
  throw new Error(`network is off in this test (${String(input instanceof Request ? input.url : input)})`);
}) as typeof fetch;
globalThis.fetch = offline;

const rules = await import("../src/lib/lifecycle-rules.ts");
const letters = await import("../src/lib/lifecycle-letters.ts");
const { runLifecycle, mailFor } = await import("../src/lib/lifecycle.ts");
type AccountFacts = import("../src/lib/lifecycle-rules.ts").AccountFacts;
type DocFacts = import("../src/lib/lifecycle-rules.ts").DocFacts;
type PlannedEmail = import("../src/lib/lifecycle-rules.ts").PlannedEmail;
type LifecycleStore = import("../src/lib/lifecycle.ts").LifecycleStore;

const H = 3_600_000, D = 24 * H;
const at = (s: string) => new Date(s);
const iso = (ms: number) => new Date(ms).toISOString();
/** 04:17 UTC, when the daily cleanup cron runs (vercel.json). */
const RUN = at("2026-12-17T04:17:00Z");

const doc = (over: Partial<DocFacts> = {}): DocFacts => ({ id: "11111111-1111-4111-8111-111111111111", title: "Cell biology: the mitochondria", createdAt: iso(RUN.getTime() - 20 * H), reelCount: 12, readyReels: 3, watched: 1, ...over });
const account = (over: Partial<AccountFacts> = {}): AccountFacts => ({
  userId: "aaaaaaaa-0000-4000-8000-000000000001",
  email: "student@example.test",
  confirmed: true,
  banned: false,
  unsubscribed: false,
  excluded: false,
  timeZone: null,
  lastSeenAt: iso(RUN.getTime() - 20 * H),
  docs: [doc()],
  sent: [],
  ...over,
});

// ---------------------------------------------------------------- addresses
test("addresses never written to", () => {
  assert.equal(rules.isAppleRelay("abc123@privaterelay.appleid.com"), true);
  assert.equal(rules.isAppleRelay(" X@PrivateRelay.AppleID.com "), true);
  assert.equal(rules.isAppleRelay("abc123@private.icloud.com"), true, "Apple's newer relay domain");
  assert.equal(rules.isAppleRelay("someone@icloud.com"), false, "a person's own iCloud inbox");
  assert.equal(rules.isAppleRelay("privaterelay.appleid.com@example.test"), false);
  assert.equal(rules.addressSkip(account({ email: "abc@privaterelay.appleid.com" })), "apple_relay");
  assert.equal(rules.addressSkip(account({ email: null })), "no_address");
  assert.equal(rules.addressSkip(account({ excluded: true })), "excluded");
  assert.equal(rules.addressSkip(account({ unsubscribed: true })), "unsubscribed");
  assert.equal(rules.addressSkip(account({ confirmed: false })), "unconfirmed");
  assert.equal(rules.addressSkip(account({ banned: true })), "banned");
  assert.equal(rules.addressSkip(account()), null);
  // Even when everything else qualifies.
  const due = account({ docs: [doc({ createdAt: iso(RUN.getTime() - 20 * H) })] });
  assert.equal(typeof rules.planFor(due, RUN), "object");
  for (const over of [{ email: "abc@privaterelay.appleid.com" }, { excluded: true }, { unsubscribed: true }, { confirmed: false }, { banned: true }]) assert.equal(typeof rules.planFor({ ...due, ...over }, RUN), "string");
});

test("owner and owner test accounts are excluded the way the other emails exclude them", async () => {
  const { excludedFromResults } = await import("../src/lib/experiments.ts");
  assert.equal(excludedFromResults("owner@example.test"), true, "OWNER_EMAILS");
  assert.equal(excludedFromResults("Owner-Test-7@unspool.cc"), true, "owner-test-*@unspool.cc");
  assert.equal(excludedFromResults("student@example.test"), false);
});

// ---------------------------------------------------------------- send window
test("send window: recipient's zone when known, else 14:00-20:00 UTC", () => {
  const t = (now: string, zone: string | null) => rules.sendTimeFor(at(now), zone).toISOString();
  assert.equal(t("2026-12-17T04:17:00Z", null), "2026-12-17T14:00:00.000Z", "UTC fallback: 04:17 run waits for 14:00");
  assert.equal(t("2026-12-17T15:30:00Z", null), "2026-12-17T15:30:00.000Z", "inside the window: now");
  assert.equal(t("2026-12-17T20:00:00Z", null), "2026-12-18T14:00:00.000Z", "20:00 is past the window");
  assert.equal(t("2026-12-17T19:59:00Z", null), "2026-12-17T19:59:00.000Z");
  assert.equal(t("2026-12-17T04:17:00Z", "America/New_York"), "2026-12-17T19:00:00.000Z", "New York, UTC-5: 14:00 local");
  assert.equal(t("2026-12-17T04:17:00Z", "America/Los_Angeles"), "2026-12-17T22:00:00.000Z", "Los Angeles, UTC-8");
  assert.equal(t("2026-12-17T04:17:00Z", "Asia/Kolkata"), "2026-12-17T08:30:00.000Z", "India, UTC+5:30");
  assert.equal(t("2026-12-17T04:17:00Z", "Asia/Kathmandu"), "2026-12-17T08:15:00.000Z", "Nepal, UTC+5:45");
  assert.equal(t("2026-12-17T04:17:00Z", "Australia/Sydney"), "2026-12-17T04:17:00.000Z", "Sydney, 15:17 local: now");
  assert.equal(t("2026-12-17T04:17:00Z", "Mars/Olympus_Mons"), "2026-12-17T14:00:00.000Z", "unknown zone: UTC");
  assert.equal(t("2026-12-17T04:17:00Z", ""), "2026-12-17T14:00:00.000Z", "empty zone: UTC");
  // Daylight saving starts in New York at 2:00 on 14 March 2027: 14:00 that day is UTC-4.
  assert.equal(t("2027-03-14T04:17:00Z", "America/New_York"), "2027-03-14T18:00:00.000Z", "DST day: 14:00 EDT");
  assert.equal(t("2027-03-13T04:17:00Z", "America/New_York"), "2027-03-13T19:00:00.000Z", "day before: 14:00 EST");
  // Never outside the window, from any minute of a day, in any of these zones.
  for (const zone of [null, "America/New_York", "Asia/Kolkata", "Asia/Kathmandu", "Australia/Sydney", "Pacific/Chatham", "Europe/London"]) {
    for (let m = 0; m < 24 * 60; m += 7) {
      const now = new Date(Date.parse("2026-12-17T00:00:00Z") + m * 60_000);
      const s = rules.sendTimeFor(now, zone);
      assert.ok(rules.inSendWindow(s, zone), `${zone} ${now.toISOString()} -> ${s.toISOString()} is in the window`);
      assert.ok(s.getTime() >= now.getTime() && s.getTime() - now.getTime() <= D, "never in the past, never over a day ahead");
    }
  }
});

// ---------------------------------------------------------------- "Your reels are waiting"
test("reels waiting: 24-48 h after the document, fewer than half watched, once per document", () => {
  const send = at("2026-12-17T14:00:00Z");
  const made = (h: number) => iso(send.getTime() - h * H);
  const a = (d: Partial<DocFacts>, over: Partial<AccountFacts> = {}) => account({ docs: [doc(d)], ...over });
  assert.ok(rules.reelsWaitingDoc(a({ createdAt: made(30), watched: 2 }), send), "30 h, 2 of 12 watched");
  assert.ok(rules.reelsWaitingDoc(a({ createdAt: made(24) }), send), "exactly 24 h");
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(23.9) }), send), null, "under 24 h");
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(48) }), send), null, "48 h is past it");
  assert.ok(rules.reelsWaitingDoc(a({ createdAt: made(30), watched: 5 }), send), "5 of 12 is under half");
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(30), watched: 6 }), send), null, "6 of 12 is half");
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(30), reelCount: 3, watched: 2 }), send), null, "2 of 3");
  assert.ok(rules.reelsWaitingDoc(a({ createdAt: made(30), reelCount: 3, watched: 1 }), send), "1 of 3");
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(30), readyReels: 0 }), send), null, "nothing ready to watch");
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(30), reelCount: 0 }), send), null, "no reels planned");
  const sentFor = (id: string) => [{ kind: "reels_waiting" as const, sendAt: iso(send.getTime() - 5 * D), documentId: id }];
  assert.equal(rules.reelsWaitingDoc(a({ createdAt: made(30) }, { sent: sentFor(doc().id) }), send), null, "already sent for this document");
  assert.ok(rules.reelsWaitingDoc(a({ createdAt: made(30) }, { sent: sentFor("another-doc") }), send), "another document's email doesn't count");
  // The newest of two that qualify.
  const two = account({ docs: [doc({ id: "new", createdAt: made(26) }), doc({ id: "old", createdAt: made(40) })] });
  assert.equal(rules.reelsWaitingDoc(two, send)?.id, "new");
});

test("reels waiting: over daily runs, each document is picked by exactly one run", () => {
  const zones = [null, "America/New_York", "America/Los_Angeles", "Asia/Kolkata", "Australia/Sydney", "Europe/London"];
  let checked = 0;
  for (const zone of zones) {
    for (let k = 0; k < 120; k++) {
      // Documents made at spread-out moments over two December days (no daylight-saving change here).
      const made = Date.parse("2026-12-10T00:00:00Z") + Math.round(((k * 997) % 2880) * 60_000);
      let picks = 0;
      for (let day = 0; day < 5; day++) {
        const run = new Date(Date.parse("2026-12-10T04:17:00Z") + day * D);
        const a = account({ timeZone: zone, lastSeenAt: iso(made), docs: [doc({ createdAt: iso(made) })] });
        const p = rules.planFor(a, run);
        if (typeof p === "object" && p.kind === "reels_waiting") {
          picks++;
          const age = p.sendAt.getTime() - made;
          assert.ok(age >= 24 * H && age < 48 * H, "sent 24-48 h after the document");
          assert.ok(rules.inSendWindow(p.sendAt, zone), "inside the window");
        }
      }
      assert.equal(picks, 1, `${zone ?? "UTC"}: document made ${iso(made)} picked once`);
      checked++;
    }
  }
  assert.equal(checked, zones.length * 120);
});

// ---------------------------------------------------------------- "Pick up where you left off"
test("pick up: 3 days without a visit, once per 14 days, at most twice until they come back", () => {
  const send = at("2026-12-17T14:00:00Z");
  const ago = (days: number) => iso(send.getTime() - days * D);
  const old = [doc({ createdAt: ago(20) })];
  const a = (over: Partial<AccountFacts>) => account({ docs: old, ...over });
  assert.ok(rules.pickUpDoc(a({ lastSeenAt: ago(4) }), send), "4 days away");
  assert.ok(rules.pickUpDoc(a({ lastSeenAt: ago(3) }), send), "exactly 3 days");
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: ago(2.9) }), send), null, "under 3 days");
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: null }), send), null, "no visit on record");
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: ago(91) }), send), null, "past the 90 days the visit log keeps");
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: ago(5), docs: [] }), send), null, "no document to go back to");
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: ago(5), docs: [doc({ readyReels: 0 })] }), send), null, "nothing ready");
  const pu = (days: number) => ({ kind: "pick_up" as const, sendAt: ago(days), documentId: old[0].id });
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: ago(30), sent: [pu(10)] }), send), null, "one 10 days ago: within 14 days");
  assert.ok(rules.pickUpDoc(a({ lastSeenAt: ago(30), sent: [pu(15)] }), send), "one 15 days ago: allowed");
  assert.equal(rules.pickUpDoc(a({ lastSeenAt: ago(40), sent: [pu(15), pu(30)] }), send), null, "two since the last visit: stop");
  assert.ok(rules.pickUpDoc(a({ lastSeenAt: ago(5), sent: [pu(15), pu(30)] }), send), "they came back after those two: allowed again");
  // It links to their latest document.
  const two = a({ lastSeenAt: ago(5), docs: [doc({ id: "latest", createdAt: ago(6) }), doc({ id: "older", createdAt: ago(9) })] });
  assert.equal(rules.pickUpDoc(two, send)?.id, "latest");
});

test("pick up: an idle account over 60 daily runs gets two, then none until it visits", () => {
  const first = Date.parse("2026-12-01T04:17:00Z");
  let a = account({ lastSeenAt: "2026-11-30T18:00:00Z", docs: [doc({ createdAt: "2026-11-25T17:00:00Z" })] });
  const sent: string[] = [];
  for (let day = 0; day < 60; day++) {
    const run = new Date(first + day * D);
    if (day === 40) a = { ...a, lastSeenAt: iso(run.getTime() - H) }; // they come back on day 40
    const p = rules.planFor(a, run);
    if (typeof p === "object") {
      assert.equal(p.kind, "pick_up");
      sent.push(p.sendAt.toISOString().slice(0, 10));
      a = { ...a, sent: [...a.sent, { kind: p.kind, sendAt: p.sendAt.toISOString(), documentId: p.doc.id }] };
    }
  }
  // The first 14:00 UTC window at least 3 days after the last visit (Nov 30 18:00 -> Dec 4), 14 days later, then nothing
  // until the visit on day 40 (Jan 10); after it, the same again: 3 days later and 14 days after that.
  assert.deepEqual(sent, ["2026-12-04", "2026-12-18", "2027-01-13", "2027-01-27"]);
});

test("at most one lifecycle email per account in 3 days, whatever the kind", () => {
  const send = at("2026-12-17T14:00:00Z");
  const waited = (days: number) => [{ kind: "reels_waiting" as const, sendAt: iso(send.getTime() - days * D), documentId: "x" }];
  const idle = account({ lastSeenAt: iso(send.getTime() - 5 * D), docs: [doc({ createdAt: iso(send.getTime() - 9 * D) })] });
  assert.equal(rules.planFor({ ...idle, sent: waited(2) }, RUN), "recently_emailed");
  assert.equal(rules.planFor({ ...idle, sent: waited(2.99) }, RUN), "recently_emailed");
  assert.equal(typeof rules.planFor({ ...idle, sent: waited(3.1) }, RUN), "object");
  // A scheduled one still to go out counts too.
  assert.equal(rules.planFor({ ...idle, sent: [{ kind: "pick_up", sendAt: iso(send.getTime() + 2 * D), documentId: "x" }] }, RUN), "recently_emailed");
});

test("planLifecycle: one email per account, time-bound ones first, capped", () => {
  const waiting = account({ userId: "u-wait", docs: [doc({ createdAt: iso(RUN.getTime() - 20 * H) })] });
  const idleRecent = account({ userId: "u-idle-1", lastSeenAt: iso(RUN.getTime() - 4 * D), docs: [doc({ createdAt: iso(RUN.getTime() - 10 * D) })] });
  const idleLong = account({ userId: "u-idle-2", lastSeenAt: iso(RUN.getTime() - 30 * D), docs: [doc({ createdAt: iso(RUN.getTime() - 31 * D) })] });
  const relay = account({ userId: "u-relay", email: "z@privaterelay.appleid.com" });
  const { planned, skipped, overCap } = rules.planLifecycle([idleLong, relay, idleRecent, waiting], RUN);
  assert.deepEqual(planned.map((p) => p.userId), ["u-wait", "u-idle-1", "u-idle-2"]);
  assert.deepEqual(skipped, { apple_relay: 1 });
  assert.equal(overCap, 0);
  assert.equal(new Set(planned.map((p) => p.userId)).size, planned.length);
  const capped = rules.planLifecycle([idleLong, idleRecent, waiting], RUN, 2);
  assert.deepEqual(capped.planned.map((p) => p.userId), ["u-wait", "u-idle-1"]);
  assert.equal(capped.overCap, 1);
  // Claim parameters: "waiting" is unique per document; "pick up" carries its own limits for the claim to re-check.
  const w = planned[0], p = planned[1];
  assert.equal(w.dedupeKey, `reels_waiting:${w.doc.id}`);
  assert.deepEqual([p.kindGapHours, p.kindMax, p.kindSince], [14 * 24, 2, idleRecent.lastSeenAt]);
  assert.equal(p.dedupeKey, "pick_up:u-idle-1:2026-12-17");
});

test("exam season: a template helper only", () => {
  assert.equal(rules.examSeasonFor(at("2027-01-10T12:00:00Z")), "mocks");
  assert.equal(rules.examSeasonFor(at("2027-04-20T12:00:00Z")), "ap");
  assert.equal(rules.examSeasonFor(at("2027-05-15T12:00:00Z")), "ap");
  assert.equal(rules.examSeasonFor(at("2027-05-16T12:00:00Z")), null);
  assert.equal(rules.examSeasonFor(at("2026-12-17T12:00:00Z")), null);
});

// ---------------------------------------------------------------- letters
const UNSUB = "https://www.unspool.test/api/unsubscribe?e=abc&t=def";
const URL_ = "https://www.unspool.test/s/11111111-1111-4111-8111-111111111111";
const STUDIO = "https://www.unspool.test/studio";

test("letters use the document's real title and reel count, escaped, and nothing made up", () => {
  const w = letters.reelsWaitingLetter({ title: "Cell biology: the mitochondria", reelCount: 12, readyReels: 3, url: URL_, unsubscribe: UNSUB });
  assert.equal(w.subject, "Your reels of “Cell biology: the mitochondria” are waiting");
  assert.match(w.text, /You turned “Cell biology: the mitochondria” into 12 reels on Unspool\. 3 of them are ready to watch now\./);
  assert.match(w.text, /utm_source=lifecycle_reels_waiting/);
  assert.equal(letters.reelsWaitingLetter({ title: "x", reelCount: 5, readyReels: 5, url: URL_ }).text.includes("They're all ready to watch."), true);
  assert.equal(letters.reelsWaitingLetter({ title: "x", reelCount: 5, readyReels: 1, url: URL_ }).text.includes("The first one is ready to watch now."), true);
  assert.equal(letters.reelsWaitingLetter({ title: "x", reelCount: 1, readyReels: 1, url: URL_ }).text.includes("into 1 reel on Unspool. It's ready to watch."), true);
  const untitled = letters.reelsWaitingLetter({ title: "  ", reelCount: 4, readyReels: 2, url: URL_ });
  assert.equal(untitled.subject, "Your reels are waiting");
  assert.match(untitled.text, /You turned a document into 4 reels/);
  const long = letters.reelsWaitingLetter({ title: "A".repeat(300), reelCount: 4, readyReels: 2, url: URL_ });
  assert.equal(long.subject, "Your reels are waiting".replace("reels", "reels of “" + "A".repeat(47) + "…”"));
  const evil = letters.reelsWaitingLetter({ title: '<img src=x onerror="alert(1)">\nNext', reelCount: 4, readyReels: 2, url: URL_ });
  assert.equal(evil.html.includes("<img src=x"), false, "title is escaped");
  assert.match(evil.html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt; Next/);
  const p = letters.pickUpLetter({ title: "The French Revolution", reelCount: 9, url: URL_, studioUrl: STUDIO, unsubscribe: UNSUB });
  assert.equal(p.subject, "Pick up where you left off");
  assert.match(p.text, /Your 9 reels of “The French Revolution” are right where you left them\./);
  assert.match(p.text, /utm_source=lifecycle_pick_up/);
  assert.match(p.text, /https:\/\/www\.unspool\.test\/studio/);
  for (const season of ["mocks", "ap"] as const) {
    const e = letters.examSeasonLetter(season, { studioUrl: STUDIO, unsubscribe: UNSUB });
    assert.match(e.text, new RegExp(`utm_source=lifecycle_exam_${season}`));
    if (season === "ap") assert.match(e.text, /AP is a trademark registered by the College Board, which is not affiliated with, and does not endorse, Unspool\./);
  }
  // No invented progress: no percentages, streaks, scores or watched counts in any of them, and not the brand banner,
  // whose picture has a made-up "73%" quiz score in it.
  for (const m of [w, p, letters.examSeasonLetter("mocks", { studioUrl: STUDIO }), letters.examSeasonLetter("ap", { studioUrl: STUDIO })]) {
    assert.doesNotMatch(m.text, /\d+\s?%|streak|score|you('ve| have) watched/i);
    assert.equal(m.html.includes("/email/brand.gif"), false);
  }
  assert.ok(w.html.includes("/email/ready.gif") && p.html.includes("/email/ready.gif"), "the 'ready' banner: one is ready at least");
});

test("every lifecycle letter carries the one-click unsubscribe link, and the send adds List-Unsubscribe headers", async () => {
  const all = [
    letters.reelsWaitingLetter({ title: "T", reelCount: 4, readyReels: 1, url: URL_, unsubscribe: UNSUB }),
    letters.pickUpLetter({ title: "T", reelCount: 4, url: URL_, studioUrl: STUDIO, unsubscribe: UNSUB }),
    letters.examSeasonLetter("mocks", { studioUrl: STUDIO, unsubscribe: UNSUB }),
    letters.examSeasonLetter("ap", { studioUrl: STUDIO, unsubscribe: UNSUB }),
  ];
  for (const m of all) {
    assert.equal(m.unsubscribe, UNSUB);
    assert.ok(m.html.includes(`href="${UNSUB.replace(/&/g, "&amp;")}"`), "footer link");
    assert.match(m.text, /Unsubscribe: https:\/\/www\.unspool\.test\/api\/unsubscribe/);
  }
  // What email.ts hands Resend for one of them, caught before it leaves (fetch is a recorder here, never the network).
  const { sendTracked } = await import("../src/lib/email.ts");
  const bodies: Record<string, unknown>[] = [];
  process.env.RESEND_API_KEY = "re_offline_test";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(String(input), "https://api.resend.com/emails");
    bodies.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ id: "em_offline" }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const res = await sendTracked({ to: "student@example.test", ...all[0] }, at("2026-12-17T14:00:00Z"));
    assert.deepEqual(res, { id: "em_offline" });
  } finally {
    globalThis.fetch = offline;
    delete process.env.RESEND_API_KEY;
  }
  assert.equal(bodies.length, 1);
  assert.deepEqual(bodies[0].headers, { "List-Unsubscribe": `<${UNSUB}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
  assert.equal(bodies[0].scheduled_at, "2026-12-17T14:00:00.000Z");
  assert.equal(bodies[0].from, "Unspool <hello@unspool.cc>");
});

// ---------------------------------------------------------------- the run
type Claim = { id: number; userId: string; kind: string; key: string; sendAt: number; resendId: string | null };

/** An in-memory stand-in for public.lifecycle_emails and claim_lifecycle_email (same rules, one account at a time). */
function memoryStore(accounts: AccountFacts[]) {
  const rows: Claim[] = [];
  const locks = new Map<string, Promise<void>>();
  let next = 1;
  const store: LifecycleStore = {
    load: mock.fn(async () => structuredClone(accounts)),
    claim: mock.fn(async (p: PlannedEmail) => {
      // The profile row lock: claims for one account take turns.
      const before = locks.get(p.userId) ?? Promise.resolve();
      let done!: () => void;
      locks.set(p.userId, new Promise<void>((r) => (done = r)));
      await before;
      try {
        await new Promise((r) => setTimeout(r, 1)); // let the other run interleave
        const mine = rows.filter((r) => r.userId === p.userId);
        const t = p.sendAt.getTime();
        if (mine.some((r) => Math.abs(r.sendAt - t) < rules.ANY_KIND_GAP_HOURS * H)) return null;
        if (p.kindGapHours > 0 && mine.some((r) => r.kind === p.kind && Math.abs(r.sendAt - t) < p.kindGapHours * H)) return null;
        if (p.kindMax != null && mine.filter((r) => r.kind === p.kind && (!p.kindSince || r.sendAt > Date.parse(p.kindSince))).length >= p.kindMax) return null;
        if (rows.some((r) => r.key === p.dedupeKey)) return null;
        const row = { id: next++, userId: p.userId, kind: p.kind, key: p.dedupeKey, sendAt: t, resendId: null };
        rows.push(row);
        return row.id;
      } finally {
        done();
      }
    }),
    release: mock.fn(async (id: number) => {
      const i = rows.findIndex((r) => r.id === id && !r.resendId);
      if (i >= 0) rows.splice(i, 1);
    }),
    sent: mock.fn(async (id: number, resendId: string) => {
      const r = rows.find((x) => x.id === id);
      if (r) r.resendId = resendId;
    }),
  };
  return { store, rows };
}

const sender = (fail?: (to: string) => boolean) =>
  mock.fn(async (m: { to: string }) => (fail?.(m.to) ? { error: "Resend said 500" } : { id: `em_${Math.random().toString(36).slice(2)}` }));

const people = () => [
  account({ userId: "u1", email: "one@example.test", docs: [doc({ id: "d1", createdAt: iso(RUN.getTime() - 20 * H) })] }),
  account({ userId: "u2", email: "two@example.test", lastSeenAt: iso(RUN.getTime() - 6 * D), docs: [doc({ id: "d2", createdAt: iso(RUN.getTime() - 8 * D) })] }),
  account({ userId: "u3", email: "three@example.test", unsubscribed: true, docs: [doc({ id: "d3", createdAt: iso(RUN.getTime() - 20 * H) })] }),
  account({ userId: "u4", email: "four@privaterelay.appleid.com", docs: [doc({ id: "d4", createdAt: iso(RUN.getTime() - 20 * H) })] }),
];
const base = { site: "https://www.unspool.test", unsubscribeUrl: (e: string) => `https://www.unspool.test/api/unsubscribe?e=${Buffer.from(e).toString("base64url")}&t=sig`, now: () => RUN, pauseMs: 0, configured: () => true };

test("off by default: nothing is read and nothing is sent", async () => {
  const { store } = memoryStore(people());
  const send = sender();
  const res = await runLifecycle({ ...base, on: async () => false, store, send });
  assert.equal(res.on, false);
  assert.equal((store.load as ReturnType<typeof mock.fn>).mock.callCount(), 0);
  assert.equal(send.mock.callCount(), 0);
  // The real switch reads app_settings, and any failure means off: here the database can't even be reached.
  const { lifecycleEmailsOn } = await import("../src/lib/settings.ts");
  assert.equal(await lifecycleEmailsOn(), false);
  // Email not set up: nothing either.
  const res2 = await runLifecycle({ ...base, configured: () => false, on: async () => true, store, send });
  assert.equal(send.mock.callCount() + (store.load as ReturnType<typeof mock.fn>).mock.callCount(), 0);
  assert.equal(res2.planned, 0);
  // No time left in the cron: nothing.
  const res3 = await runLifecycle({ ...base, budgetMs: 0, on: async () => true, store, send });
  assert.equal(res3.noTime, true);
  assert.equal(send.mock.callCount(), 0);
});

test("on: claims before each send, schedules for the window, skips the unsubscribed and Apple relay", async () => {
  const { store, rows } = memoryStore(people());
  const send = sender();
  const res = await runLifecycle({ ...base, on: async () => true, store, send });
  assert.equal(send.mock.callCount(), 2);
  const claims = (store.claim as ReturnType<typeof mock.fn>).mock.calls;
  assert.equal(claims.length, 2);
  const mails = send.mock.calls.map((c) => c.arguments[0] as { to: string; subject: string; unsubscribe?: string; text: string });
  assert.deepEqual(mails.map((m) => m.to).sort(), ["one@example.test", "two@example.test"]);
  for (const c of send.mock.calls) assert.equal((c.arguments[1] as Date).toISOString(), "2026-12-17T14:00:00.000Z", "scheduled for 14:00 UTC");
  for (const m of mails) assert.ok(m.unsubscribe?.startsWith("https://www.unspool.test/api/unsubscribe?e="), "one-click link");
  assert.ok(mails.some((m) => m.subject === "Your reels of “Cell biology: the mitochondria” are waiting" && m.text.includes("/s/d1?utm_source=lifecycle_reels_waiting")));
  assert.ok(mails.some((m) => m.subject === "Pick up where you left off" && m.text.includes("/s/d2?utm_source=lifecycle_pick_up")));
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.resendId?.startsWith("em_")), "Resend's id kept on each claim");
  assert.deepEqual({ sent: res.sent, scheduled: res.scheduled, failed: res.failed, byKind: res.byKind, skipped: res.skipped }, { sent: 0, scheduled: 2, failed: 0, byKind: { reels_waiting: 1, pick_up: 1 }, skipped: { unsubscribed: 1, apple_relay: 1 } });
  // The cron's response carries counts only: no address and no account.
  const json = JSON.stringify(res);
  assert.equal(/@|u1|u2|d1|d2/.test(json), false, json);
  // Run again the same day: everything is claimed already, nothing more goes out.
  const again = await runLifecycle({ ...base, on: async () => true, store: { ...store, load: async () => people().map((a) => ({ ...a, sent: rows.filter((r) => r.userId === a.userId).map((r) => ({ kind: r.kind as "reels_waiting", sendAt: iso(r.sendAt), documentId: a.docs[0].id })) })) }, send });
  assert.equal(send.mock.callCount(), 2);
  assert.equal(again.planned, 0);
});

test("inside the window it sends at once; a failed send gives the claim back", async () => {
  const { store, rows } = memoryStore(people().slice(0, 2));
  const send = sender((to) => to === "two@example.test");
  const inWindow = () => at("2026-12-17T15:00:00Z");
  const res = await runLifecycle({ ...base, now: inWindow, on: async () => true, store, send });
  assert.equal(send.mock.calls[0].arguments[1], undefined, "no scheduled_at inside the window");
  assert.equal(res.sent, 1);
  assert.equal(res.failed, 1);
  assert.equal((store.release as ReturnType<typeof mock.fn>).mock.callCount(), 1);
  assert.deepEqual(rows.map((r) => r.userId), ["u1"], "the failed one's claim is gone, so a later run can try again");
});

test("two runs at once send each email once", async () => {
  const { store, rows } = memoryStore(people());
  const send = sender();
  const [a, b] = await Promise.all([runLifecycle({ ...base, on: async () => true, store, send }), runLifecycle({ ...base, on: async () => true, store, send })]);
  assert.equal(send.mock.callCount(), 2, "two emails in all, not four");
  assert.equal(a.notClaimed + b.notClaimed, 2);
  assert.equal(new Set(send.mock.calls.map((c) => (c.arguments[0] as { to: string }).to)).size, 2);
  assert.equal(rows.length, 2);
});

test("a claim that errors (no migration yet) sends nothing", async () => {
  const send = sender();
  const store: LifecycleStore = { load: async () => people(), claim: async () => Promise.reject(new Error('function public.claim_lifecycle_email does not exist')), release: async () => undefined, sent: async () => undefined };
  const res = await runLifecycle({ ...base, on: async () => true, store, send });
  assert.equal(send.mock.callCount(), 0);
  assert.equal(res.notClaimed, 2);
});

test("mailFor: the link goes straight to the document", () => {
  const plan = rules.planLifecycle(people(), RUN).planned;
  const m = mailFor(plan[0], "https://www.unspool.test", UNSUB);
  assert.equal(m.to, "one@example.test");
  assert.match(m.html, /href="https:\/\/www\.unspool\.test\/s\/d1\?utm_source=lifecycle_reels_waiting"/);
});

// ---------------------------------------------------------------- the database side, against a stand-in
// supabaseStore's real queries, answered by an in-memory PostgREST and auth admin API (fetch is swapped for this test
// only; nothing leaves the process).
test("supabaseStore reads the right rows and claims through the RPC", async () => {
  const { supabaseStore } = await import("../src/lib/lifecycle.ts");
  const now = RUN.getTime();
  const ago = (h: number) => iso(now - h * H);
  const u = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const d = (n: number) => `d0000000-0000-4000-8000-00000000000${n}`;
  type Row = Record<string, unknown>;
  const tables: Record<string, Row[]> = {
    profiles: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: u(n), time_zone: n === 2 ? "America/New_York" : null })),
    documents: [
      { id: d(1), user_id: u(1), title: "Photosynthesis", reel_count: 10, created_at: ago(20), reached_reel: 2, test_mode: false, status: "ready" },
      { id: d(2), user_id: u(2), title: "The French Revolution", reel_count: 9, created_at: ago(10 * 24), reached_reel: null, test_mode: false, status: "ready" },
      { id: d(3), user_id: u(3), title: "Unsubscribed", reel_count: 5, created_at: ago(20), reached_reel: null, test_mode: false, status: "ready" },
      { id: d(4), user_id: u(4), title: "Relay", reel_count: 5, created_at: ago(20), reached_reel: null, test_mode: false, status: "ready" },
      { id: d(5), user_id: u(5), title: "Owner test", reel_count: 5, created_at: ago(20), reached_reel: null, test_mode: false, status: "ready" },
      { id: d(7), user_id: u(7), title: "Unconfirmed", reel_count: 5, created_at: ago(20), reached_reel: null, test_mode: false, status: "ready" },
      { id: d(8), user_id: u(1), title: "Owner test mode", reel_count: 5, created_at: ago(21), reached_reel: null, test_mode: true, status: "ready" },
      { id: d(9), user_id: u(8), title: "Back yesterday", reel_count: 5, created_at: ago(10 * 24), reached_reel: null, test_mode: false, status: "ready" },
    ],
    reels: [
      ...Array.from({ length: 10 }, (_, i) => ({ document_id: d(1), status: i < 4 ? "ready" : "pending" })),
      ...Array.from({ length: 9 }, () => ({ document_id: d(2), status: "ready" })),
      ...[3, 4, 5, 7, 9].flatMap((n) => Array.from({ length: 5 }, () => ({ document_id: d(n), status: "ready" }))),
    ],
    // u1 watched 1 reel of d1; a team member (u6) watched 6 more of it, which isn't u1's progress. u8 watched a reel
    // 20 hours ago that the visit log missed (its last logged visit is 6 days old).
    reel_progress: [
      { user_id: u(1), document_id: d(1), reel_id: "r1" },
      ...["r2", "r3", "r4", "r5", "r6", "r7"].map((r) => ({ user_id: u(6), document_id: d(1), reel_id: r })),
      { user_id: u(8), document_id: d(9), reel_id: "r9", updated_at: ago(20) },
    ],
    visits: [
      { user_id: u(1), last_seen_at: ago(19) },
      { user_id: u(2), last_seen_at: ago(5 * 24) },
      { user_id: u(2), last_seen_at: ago(9 * 24) },
      { user_id: u(6), last_seen_at: ago(1) },
      { user_id: u(8), last_seen_at: ago(6 * 24) },
      { user_id: null, last_seen_at: ago(4 * 24) },
      // 1,200 newer visits first: u2's rows are only on the second page of 1000.
      ...Array.from({ length: 1200 }, (_, i) => ({ id: `v${String(i).padStart(4, "0")}`, user_id: u(6), last_seen_at: ago(2 + i / 100) })),
    ],
    lifecycle_emails: [],
    email_unsubscribes: [{ email: "three@example.test" }],
  };
  const users = [
    { id: u(1), email: "One@Example.test", email_confirmed_at: ago(100) },
    { id: u(2), email: "two@example.test", email_confirmed_at: ago(500) },
    { id: u(3), email: "Three@example.test", email_confirmed_at: ago(100) },
    { id: u(4), email: "four@privaterelay.appleid.com", email_confirmed_at: ago(100) },
    { id: u(5), email: "owner-test-3@unspool.cc", email_confirmed_at: ago(100) },
    { id: u(6), email: "six@example.test", email_confirmed_at: ago(100) },
    { id: u(7), email: "seven@example.test", email_confirmed_at: null },
    { id: u(8), email: "eight@example.test", email_confirmed_at: ago(100) },
  ];
  const values = (f: string) => f.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, ""));
  const match = (row: Row, params: URLSearchParams) => {
    for (const [col, f] of params) {
      if (["select", "order", "limit", "offset"].includes(col)) continue;
      const v = row[col] == null ? null : String(row[col]);
      if (f === "is.null" ? v !== null : f === "not.is.null" ? v === null : f.startsWith("eq.") ? v !== f.slice(3) : f.startsWith("in.(") ? !values(f).includes(v ?? "") : f.startsWith("gte.") ? !(v !== null && v >= f.slice(4)) : true) return false;
    }
    return true;
  };
  const requests: string[] = [];
  const rpcs: Row[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    assert.equal(url.host, "supabase.test", `only the stand-in database: ${url.host}`);
    requests.push(`${method} ${url.pathname}${url.search}`);
    const ok = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    if (url.pathname === "/auth/v1/admin/users") return ok({ users: url.searchParams.get("page") === "1" ? users : [] });
    if (url.pathname === "/rest/v1/rpc/claim_lifecycle_email") {
      const body = JSON.parse(String(init?.body));
      rpcs.push(body);
      tables.lifecycle_emails.push({ id: rpcs.length, user_id: body.p_user, kind: body.p_kind, send_at: body.p_send_at, document_id: body.p_document, resend_id: null });
      return ok(rpcs.length);
    }
    const name = url.pathname.replace("/rest/v1/", "");
    const rows = tables[name];
    assert.ok(rows, `known table ${name}`);
    if (method === "GET") {
      let out = rows.filter((r) => match(r, url.searchParams));
      const keys = (url.searchParams.get("order") ?? "").split(",").filter(Boolean).map((k) => k.split("."));
      out = [...out].sort((a, b) => {
        for (const [col, dir] of keys) {
          const c = String(a[col] ?? "").localeCompare(String(b[col] ?? ""));
          if (c) return dir === "desc" ? -c : c;
        }
        return 0;
      });
      const offset = Number(url.searchParams.get("offset") ?? 0), limit = Number(url.searchParams.get("limit") ?? 1000);
      return ok(out.slice(offset, offset + Math.min(limit, 1000)));
    }
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    for (const r of rows.filter((x) => match(x, url.searchParams))) {
      if (method === "PATCH") Object.assign(r, body);
      if (method === "DELETE") rows.splice(rows.indexOf(r), 1);
    }
    return ok(null, 204);
  }) as typeof fetch;
  try {
    const facts = await supabaseStore.load(RUN);
    const by = new Map(facts.map((a) => [a.userId, a]));
    assert.deepEqual([...by.keys()].sort(), [u(1), u(2), u(3), u(4), u(5), u(7), u(8)].sort(), "doc owners of the last 2 days and accounts idle 2+ days; not the active team member");
    const one = by.get(u(1))!;
    assert.equal(one.email, "One@Example.test");
    assert.deepEqual(one.docs.map((x) => x.id), [d(1)], "test-mode documents left out");
    assert.deepEqual({ reelCount: one.docs[0].reelCount, readyReels: one.docs[0].readyReels, watched: one.docs[0].watched }, { reelCount: 10, readyReels: 4, watched: 2 }, "watched: the owner's own (1) or the furthest opened (2), never the team member's");
    assert.equal(by.get(u(2))!.timeZone, "America/New_York");
    assert.equal(by.get(u(2))!.lastSeenAt, ago(5 * 24), "the latest visit, found on the second page");
    assert.equal(by.get(u(8))!.lastSeenAt, ago(20), "a reel watched after the last logged visit counts as a visit");
    assert.equal(by.get(u(3))!.lastSeenAt, null, "no visit on record stays unknown, whatever else the account did");
    assert.ok(requests.some((r) => r.startsWith("GET /rest/v1/visits?") && r.includes("offset=1000")), "visits read past the API's 1000-row cap");
    assert.equal(by.get(u(3))!.unsubscribed, true, "matched lower-cased");
    assert.equal(by.get(u(5))!.excluded, true, "owner test account");
    assert.equal(by.get(u(7))!.confirmed, false);
    // The whole run on these rows: u1 "waiting" (14:00 UTC), u2 "pick up" (14:00 New York = 19:00 UTC).
    const send = sender();
    const res = await runLifecycle({ ...base, on: async () => true, store: supabaseStore, send });
    assert.deepEqual(send.mock.calls.map((c) => [(c.arguments[0] as { to: string }).to, (c.arguments[1] as Date).toISOString()]), [
      ["One@Example.test", "2026-12-17T14:00:00.000Z"],
      ["two@example.test", "2026-12-17T19:00:00.000Z"],
    ]);
    assert.deepEqual(res.skipped, { unsubscribed: 1, apple_relay: 1, excluded: 1, unconfirmed: 1, nothing_due: 1 }, "u8 was here 20 hours ago: no 'pick up'");
    assert.deepEqual(rpcs.map((r) => [r.p_kind, r.p_key, r.p_gap_hours, r.p_kind_gap_hours, r.p_kind_max]), [
      ["reels_waiting", `reels_waiting:${d(1)}`, 72, 0, null],
      ["pick_up", `pick_up:${u(2)}:2026-12-17`, 72, 336, 2],
    ]);
    assert.ok(tables.lifecycle_emails.every((r) => typeof r.resend_id === "string" && (r.resend_id as string).startsWith("em_")), "Resend's id saved on each claim");
    await supabaseStore.release(1);
    assert.equal(tables.lifecycle_emails.length, 2, "a sent email's claim is never released");
    assert.ok(requests.some((r) => r.startsWith("DELETE /rest/v1/lifecycle_emails?id=eq.1&resend_id=is.null")));
  } finally {
    globalThis.fetch = offline;
  }
});

// ---------------------------------------------------------------- previews (files only)
test("previews", () => {
  const dir = process.env.LIFECYCLE_PREVIEWS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  const out: [string, { html: string; subject: string }][] = [
    ["reels-waiting", letters.reelsWaitingLetter({ title: "Cell biology: the mitochondria", reelCount: 12, readyReels: 3, url: URL_, unsubscribe: UNSUB })],
    ["pick-up", letters.pickUpLetter({ title: "The French Revolution", reelCount: 9, url: URL_, studioUrl: STUDIO, unsubscribe: UNSUB })],
    ["exam-mocks", letters.examSeasonLetter("mocks", { studioUrl: STUDIO, unsubscribe: UNSUB })],
    ["exam-ap", letters.examSeasonLetter("ap", { studioUrl: STUDIO, unsubscribe: UNSUB })],
  ];
  for (const [name, m] of out) writeFileSync(path.join(dir, `${name}.html`), m.html);
  writeFileSync(path.join(dir, "subjects.txt"), out.map(([n, m]) => `${n}: ${m.subject}`).join("\n") + "\n");
});
