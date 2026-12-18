// The end-of-reel quiz's wait for an answer and its switch, quiz_wait_seconds (src/lib/quiz-wait.ts): the switch's
// value, what each kind of reel waits with, each frame's decision, the countdown ring, the analytics detail, and a
// frame-by-frame model of a quiz played the way the player's frame loop plays it (src/components/reel/use-playback.ts).
// Offline: no network, no database. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs --test scripts/quiz-wait-test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CALM_URGENT_S,
  QUIZ_WAIT_MAX_S,
  QUIZ_WAIT_MIN_S,
  QUIZ_WAIT_MS,
  RECORD_QUIZ_MS,
  quizEventDetail,
  quizRing,
  quizStep,
  quizWaitPlan,
  quizWaitSeconds,
  showAnswerLabel,
} from "../src/lib/quiz-wait.ts";
import { playerWords } from "../src/components/reel/text.ts";

test("the switch off is today's quiz: 1.5 s, recordings 2.2 s", () => {
  assert.equal(QUIZ_WAIT_MS, 1500);
  assert.equal(RECORD_QUIZ_MS, 2200);
});

test("the switch's value: 0 is off, a number of seconds is kept to 3-30", () => {
  for (const off of [undefined, null, 0, -1, -7, Number.NaN, Infinity, "", " ", "abc", true, false, {}, [], [7]]) assert.equal(quizWaitSeconds(off), 0, `off: ${JSON.stringify(off)}`);
  assert.equal(quizWaitSeconds(7), 7);
  assert.equal(quizWaitSeconds("7"), 7, "a number written as a string still counts");
  assert.equal(quizWaitSeconds(6.6), 7, "whole seconds");
  assert.equal(quizWaitSeconds(1), QUIZ_WAIT_MIN_S, "too short to read three options: 3 s");
  assert.equal(quizWaitSeconds(0.2), QUIZ_WAIT_MIN_S);
  assert.equal(quizWaitSeconds(120), QUIZ_WAIT_MAX_S, "a phone left on a table can't hold the feed for minutes");
});

test("what each reel waits with", () => {
  assert.deepEqual(quizWaitPlan({ seconds: 0 }), { ms: QUIZ_WAIT_MS, calm: false }, "switch off: exactly as before");
  assert.deepEqual(quizWaitPlan({ seconds: 7 }), { ms: 7000, calm: true });
  assert.deepEqual(quizWaitPlan({ seconds: 7, silent: true }), { ms: QUIZ_WAIT_MS, calm: false }, "silent previews never change");
  assert.deepEqual(quizWaitPlan({ seconds: 0, record: true }), { ms: RECORD_QUIZ_MS, calm: false }, "recordings keep their own timing");
  assert.deepEqual(quizWaitPlan({ seconds: 7, record: true }), { ms: RECORD_QUIZ_MS, calm: false }, "...whatever the switch says");
});

test("each frame: wait, then time out (or, recording, pick the right answer)", () => {
  assert.equal(quizStep({ waitedMs: 1500, waitMs: QUIZ_WAIT_MS }), "wait");
  assert.equal(quizStep({ waitedMs: 1501, waitMs: QUIZ_WAIT_MS }), "timeout");
  assert.equal(quizStep({ waitedMs: 6999, waitMs: 7000 }), "wait");
  assert.equal(quizStep({ waitedMs: 7001, waitMs: 7000 }), "timeout");
  assert.equal(quizStep({ waitedMs: 1800, waitMs: RECORD_QUIZ_MS, record: true }), "wait");
  assert.equal(quizStep({ waitedMs: 2201, waitMs: RECORD_QUIZ_MS, record: true }), "pick");
});

test("a recording's quiz is answered (it used to end on Time's up)", () => {
  // The frame loop's old decision, verbatim from before this change: the recording's pick came first, the timeout second.
  const before = (waited: number, record: boolean) => (record && waited > RECORD_QUIZ_MS ? "pick" : waited > QUIZ_WAIT_MS ? "timeout" : "wait");
  const firstEnd = (decide: (w: number) => string) => {
    for (let w = 0; w < 10_000; w += 1000 / 30) if (decide(w) !== "wait") return decide(w);
    return "never";
  };
  assert.equal(firstEnd((w) => before(w, true)), "timeout", "before: every recorded quiz timed out at 1.5 s, before its pick at 2.2 s");
  assert.equal(firstEnd((w) => quizStep({ waitedMs: w, waitMs: RECORD_QUIZ_MS, record: true })), "pick");
  // Off the recorder, the decision is the old one, frame for frame.
  for (let w = 0; w < 5000; w += 7) assert.equal(quizStep({ waitedMs: w, waitMs: QUIZ_WAIT_MS }), before(w, false), `switch off at ${w} ms`);
});

test("the ring with the switch off is the old ring, value for value", () => {
  for (let i = 0; i <= 1000; i++) {
    const left = i / 1000;
    for (const waiting of [true, false]) {
      const secs = Math.ceil((left * QUIZ_WAIT_MS) / 1000);
      assert.deepEqual(quizRing({ left, waitMs: QUIZ_WAIT_MS, calm: false, waiting }), { secs, urgent: waiting && secs <= 3 });
    }
  }
  // Which is why it was red from its first frame: a 1.5 s wait never shows more than 2.
  assert.equal(quizRing({ left: 1, waitMs: QUIZ_WAIT_MS, calm: false, waiting: true }).urgent, true);
});

test("the calm ring: 7 s counting down, coral only for the last 2 s", () => {
  const seen: { at: number; secs: number; urgent: boolean }[] = [];
  for (let at = 0; at <= 7000; at += 10) {
    const r = quizRing({ left: Math.max(0, 1 - at / 7000), waitMs: 7000, calm: true, waiting: true });
    seen.push({ at, ...r });
    assert.equal(r.urgent, 7000 - at <= CALM_URGENT_S * 1000, `urgent at ${at} ms`);
  }
  assert.equal(seen[0].secs, 7, "starts at 7");
  assert.deepEqual([...new Set(seen.map((s) => s.secs))], [7, 6, 5, 4, 3, 2, 1, 0]);
  assert.equal(seen.filter((s) => s.urgent).length * 10, 2010, "coral for 2 s of the 7");
  assert.equal(quizRing({ left: 1, waitMs: 7000, calm: true, waiting: false }).urgent, false, "never before the countdown starts");
});

/**
 * A quiz played on 16 ms frames the way the frame loop plays it: the question is read for `questionMs`, then the
 * countdown runs (it stops while paused, and a resume gives the time back), until a tap, the timer or a recording's pick.
 */
function play(o: { seconds: number; record?: boolean; questionMs?: number; tapAt?: number; answerAt?: number; pause?: [number, number] }) {
  const plan = quizWaitPlan({ seconds: o.seconds, record: o.record });
  const FRAME = 16;
  const questionMs = o.questionMs ?? 1600;
  let waitingSince = -1;
  let pausedAt = 0;
  const ring: { at: number; secs: number; urgent: boolean }[] = [];
  for (let now = 0; now < 60_000; now += FRAME) {
    const paused = o.pause && now >= o.pause[0] && now < o.pause[1];
    if (paused) {
      pausedAt ||= now;
      continue;
    }
    if (pausedAt) {
      if (waitingSince >= 0) waitingSince += now - pausedAt;
      pausedAt = 0;
    }
    if (o.answerAt !== undefined && now >= o.answerAt) return { end: "answered", at: now, ring, plan };
    if (o.tapAt !== undefined && plan.calm && now >= o.tapAt) return { end: "shown by tap", at: now, ring, plan };
    if (waitingSince < 0) {
      if (now >= questionMs) waitingSince = now;
      continue;
    }
    const step = quizStep({ waitedMs: now - waitingSince, waitMs: plan.ms, record: o.record });
    if (step === "pick") return { end: "picked", at: now, ring, plan };
    if (step === "timeout") return { end: "timed out", at: now, ring, plan };
    ring.push({ at: now, ...quizRing({ left: Math.max(0, 1 - (now - waitingSince) / plan.ms), waitMs: plan.ms, calm: plan.calm, waiting: true }) });
  }
  return { end: "stuck", at: Infinity, ring, plan };
}

test("model: switch off, nobody taps: the answer 1.5 s after the question, under a red ring all the way", () => {
  const r = play({ seconds: 0 });
  assert.equal(r.end, "timed out");
  assert.ok(r.at - 1600 >= 1500 && r.at - 1600 <= 1500 + 16, `at ${r.at}`);
  assert.ok(r.ring.every((x) => x.urgent));
});

test("model: switch on (7 s), nobody taps: the answer 7 s after the question, then the reel carries on", () => {
  const r = play({ seconds: 7 });
  assert.equal(r.end, "timed out", "the timer still ends it, so the reel moves on by itself");
  assert.ok(r.at - 1600 >= 7000 && r.at - 1600 <= 7000 + 16, `at ${r.at}`);
  const calm = r.ring.filter((x) => !x.urgent);
  assert.ok(calm.length > 0 && calm.every((x) => x.secs > CALM_URGENT_S), "calm until the last 2 s");
  assert.ok(r.ring.at(-1)!.urgent);
});

test("model: switch on, Show answer tapped 2 s in: shown at once, no wait", () => {
  const r = play({ seconds: 7, tapAt: 3600 });
  assert.equal(r.end, "shown by tap");
  assert.equal(r.at, 3600);
  assert.equal(play({ seconds: 0, tapAt: 3600 }).end, "timed out", "switch off: there's no Show answer");
});

test("model: a pause stops the countdown and a resume gives the time back", () => {
  const r = play({ seconds: 7, pause: [3000, 13000] });
  assert.equal(r.end, "timed out");
  assert.ok(r.at - 1600 - 10_000 >= 7000 && r.at - 1600 - 10_000 <= 7000 + 32, `at ${r.at}`);
});

test("model: recordings pick the right answer at 2.2 s, switch on or off", () => {
  for (const seconds of [0, 7]) {
    const r = play({ seconds, record: true });
    assert.equal(r.end, "picked", `switch ${seconds}`);
    assert.ok(r.at - 1600 >= 2200 && r.at - 1600 <= 2200 + 16, `at ${r.at}`);
    assert.equal(r.ring.at(-1)!.secs, 1, "the ring runs out on the pick, not before it");
  }
});

test("the analytics detail: reel, outcome, seconds after the question, the wait in force", () => {
  assert.equal(quizEventDetail({ reel: 3, outcome: "right", afterMs: 2400, waitMs: 7000 }), "3 right +2.4s wait 7s");
  assert.equal(quizEventDetail({ reel: 3, outcome: "wrong", afterMs: null, waitMs: QUIZ_WAIT_MS }), "3 wrong early wait 1.5s");
  assert.equal(quizEventDetail({ reel: 1, outcome: "tap", afterMs: 1149, waitMs: 7000 }), "1 tap +1.1s wait 7s");
  assert.equal(quizEventDetail({ reel: 12, outcome: "timer", afterMs: 7016, waitMs: 7000 }), "12 timer wait 7s");
  assert.equal(quizEventDetail({ reel: 2, outcome: "timer", afterMs: null, waitMs: QUIZ_WAIT_MS }), "2 timer wait 1.5s");
  assert.equal(quizEventDetail({ reel: 2, outcome: "right", afterMs: -5, waitMs: 7000 }), "2 right +0.0s wait 7s");
  assert.ok(quizEventDetail({ reel: 99, outcome: "wrong", afterMs: 29_999, waitMs: 30_000 }).length <= 160, "fits the visit log's detail");
});

test("Show answer speaks every language the quiz card does", () => {
  const langs = ["en", "sk", "cs", "pl", "es", "pt", "fr", "it", "de", "nl"] as const;
  for (const l of langs) {
    assert.ok(playerWords(l).tap, `${l} is a card language`);
    const label = showAnswerLabel(l);
    assert.ok(label.length > 0 && label.length <= 20, `${l}: ${label}`);
    if (l !== "en") assert.notEqual(label, "Show answer", `${l} is translated`);
  }
  assert.equal(showAnswerLabel("xx"), "Show answer");
});

test("the visit log accepts both events, and the client may send them", () => {
  const server = readFileSync(new URL("../src/app/api/track/route.ts", import.meta.url), "utf8");
  const client = readFileSync(new URL("../src/components/analytics/track.ts", import.meta.url), "utf8");
  for (const name of ["quiz_answered", "quiz_revealed"]) {
    assert.ok(server.includes(`"${name}"`), `server allow-list has ${name}`);
    assert.ok(client.includes(`| "${name}"`), `client TrackName has ${name}`);
  }
});

const dbConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
test("with no database the switch reads as off, and the route says 0", { skip: dbConfigured && "offline only: unset the Supabase variables" }, async () => {
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    const { quizWaitSetting } = await import("../src/lib/settings.ts");
    assert.equal(await quizWaitSetting(), 0);
    const { GET } = await import("../src/app/api/quiz-wait/route.ts");
    const res = await GET();
    assert.deepEqual(await res.json(), { seconds: 0 });
    assert.match(res.headers.get("cache-control") ?? "", /s-maxage=60/);
  } finally {
    console.warn = warn;
  }
});
