// A reel playing while its voice streams in (pipeline flag stream_reel_one): when to wait for a line whose voice hasn't
// landed yet. Pure, so the plain-node test (scripts/stream-player-test.mts) checks the same rules the player runs.

/** How long the reel holds for a line's voice (it normally lands seconds ahead of playback) before going on without it. */
export const PENDING_HOLD_MS = 7000;
/** How long the voice may be late before the reel shows that it's loading. */
export const BUFFER_CUE_MS = 600;

export type Wait = { hold: boolean; holdSince: number; buffering: boolean };

/**
 * A line has been said and the next one's voice is still on its way: hold on this line (its caption stays) until it
 * lands, for PENDING_HOLD_MS at most. `holdSince` is 0 until the hold starts. Never while the quiz waits for an answer.
 */
export function holdBeforeNext(o: { now: number; holdSince: number; nextPending: boolean; quizWaiting: boolean }): Wait {
  if (!o.nextPending || o.quizWaiting) return { hold: false, holdSince: 0, buffering: false };
  const since = o.holdSince || o.now;
  const held = o.now - since;
  return held < PENDING_HOLD_MS ? { hold: true, holdSince: since, buffering: held > BUFFER_CUE_MS } : { hold: false, holdSince: 0, buffering: false };
}

/**
 * The reel is on a line whose voice it's waiting for: "play" the moment the clip is there, "hold" while it's still on
 * its way (up to PENDING_HOLD_MS), else "go_on" without it.
 */
export function awaitLine(o: { now: number; holdSince: number; hasClip: boolean; stillPending: boolean }): "play" | "hold" | "go_on" {
  if (o.hasClip) return "play";
  return o.stillPending && o.now - o.holdSince < PENDING_HOLD_MS ? "hold" : "go_on";
}
