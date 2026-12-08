// The player's waiting rules for a reel whose voice is still streaming in (pipeline flag stream_reel_one,
// src/components/reel/stream-wait.ts), run on a frame-by-frame model of the reel: each line plays for its length once
// its voice has landed, and the reel follows the same two rules the player does (hold at the end of a line for the next
// line's voice; start a line the moment its voice lands). Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/stream-player-test.mts
// (part of `npm run test:voice`).
import { BUFFER_CUE_MS, PENDING_HOLD_MS, awaitLine, holdBeforeNext } from "../src/components/reel/stream-wait.ts";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

type Line = { seconds: number; landsAt: number; quiz?: boolean };
type Result = { voiced: boolean[]; held: number; cueShown: number; endedAt: number; order: number[] };

/** Play `lines` (voice landing at `landsAt` ms, Infinity = never) on 16 ms frames, as the player's frame loop does. */
function play(lines: Line[], answerAfterMs = 1500): Result {
  const FRAME = 16;
  let now = 0;
  let seg = 0;
  let t = 0; // ms into the current line
  let holdSince = 0;
  let awaiting = lines[0].landsAt <= 0 ? -1 : 0;
  let waited = -1;
  let quizSince = -1;
  const voiced = lines.map(() => false);
  const order: number[] = [];
  let held = 0;
  let cue = 0;
  const has = (i: number) => lines[i].landsAt <= now;
  const start = (i: number) => {
    seg = i;
    t = 0;
    awaiting = !has(i) && waited !== i ? i : -1;
    holdSince = awaiting >= 0 ? now : 0;
    waited = -1;
    if (has(i)) {
      voiced[i] = true;
      order.push(i);
    }
  };
  start(0);
  while (now < 120_000) {
    now += FRAME;
    if (awaiting === seg) {
      const a = awaitLine({ now, holdSince, hasClip: has(seg), stillPending: !has(seg) });
      if (a === "play") {
        awaiting = -1;
        holdSince = 0;
        voiced[seg] = true;
        order.push(seg);
        continue;
      }
      if (a === "hold") {
        held += FRAME;
        if (now - holdSince > BUFFER_CUE_MS) cue += FRAME;
        continue;
      }
      awaiting = -1;
      holdSince = 0;
    }
    t += FRAME;
    if (t < lines[seg].seconds * 1000) continue;
    // The line has been said.
    if (lines[seg].quiz) {
      if (quizSince < 0) quizSince = now;
      if (now - quizSince < answerAfterMs) {
        // The quiz waits for its answer: never a hold for the next line's voice here.
        const w = holdBeforeNext({ now, holdSince, nextPending: seg + 1 < lines.length && !has(seg + 1), quizWaiting: true });
        if (w.hold) held += 100_000; // would be a bug
        continue;
      }
    }
    const next = seg + 1;
    if (next >= lines.length) return { voiced, held, cueShown: cue, endedAt: now, order };
    const nextPending = !has(next);
    const w = holdBeforeNext({ now, holdSince, nextPending, quizWaiting: false });
    if (w.hold) {
      holdSince = w.holdSince;
      held += FRAME;
      if (w.buffering) cue += FRAME;
      continue;
    }
    if (nextPending && holdSince) waited = next;
    holdSince = 0;
    start(next);
  }
  return { voiced, held, cueShown: cue, endedAt: now, order };
}

const L = (seconds: number, landsAt: number, quiz = false): Line => ({ seconds, landsAt, quiz });

// Every line lands ahead of playback (what the live take did: ~28 s of voice made in ~3 s on turbo).
{
  const r = play([L(4, 0), L(5, 400), L(5, 800), L(4, 1200), L(6, 1600), L(5, 2000)]);
  check(r.voiced.every(Boolean) && r.held === 0, "lines landing ahead of playback: every line voiced, never a hold");
  check(r.order.join(",") === "0,1,2,3,4,5", "in order");
}
// One line late: the reel holds at the end of the line before, then plays it with its voice.
{
  const r = play([L(3, 0), L(3, 1000), L(3, 8000), L(3, 8100)]);
  check(r.voiced.every(Boolean), "a line landing 2 s after it's due is still voiced");
  check(Math.abs(r.held - 2000) <= 48, `the reel held about 2 s for it (${r.held} ms)`);
  check(r.cueShown > 0 && r.cueShown < r.held, `the loading cue showed only after ${BUFFER_CUE_MS} ms of holding (${r.cueShown} ms of ${r.held})`);
}
// A line that never lands: held PENDING_HOLD_MS once, then the reel goes on without it, and the next voiced line plays.
{
  const r = play([L(3, 0), L(3, 500), L(3, Infinity), L(3, 1000)]);
  check(!r.voiced[2] && r.voiced[3], "a line that never lands is skipped silently after the wait, the next one is voiced");
  check(r.held >= PENDING_HOLD_MS - 32 && r.held <= PENDING_HOLD_MS + 32, `held once, ${r.held} ms (limit ${PENDING_HOLD_MS} ms), not waited for again at its own start`);
}
// It lands during the hold limit but after the reel started waiting at the line itself (e.g. after the quiz).
{
  const r = play([L(3, 0), L(2, 0, true), L(3, 6000)], 1000);
  check(r.voiced.every(Boolean), "after the quiz, the explanation's voice landing late is waited for and played");
  check(r.held < 100_000, "the quiz waiting for its answer never counts as a hold");
}
// Nothing pending: the rules never hold.
check(!holdBeforeNext({ now: 5000, holdSince: 0, nextPending: false, quizWaiting: false }).hold, "no pending line: no hold");
check(awaitLine({ now: 5000, holdSince: 4000, hasClip: true, stillPending: false }) === "play", "a clip that's there plays");
check(awaitLine({ now: 5000, holdSince: 4000, hasClip: false, stillPending: false }) === "go_on", "a line that will never have a clip (it failed): go on at once");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
