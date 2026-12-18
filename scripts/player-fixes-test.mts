// The reel player's pure rules behind the Dec 18 2026 player fixes. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/player-fixes-test.mts
// - shouldPublish: a playing reel hands its clock to React about 30 times a second, never a frame where nothing
//   changed, and anything else (the beat, play / pause, the quiz) at once.
// - quizAfterSeek: jumping past a question nobody answered passes it over (it can't be answered during its explanation).
// - keepStableFeed: an All spools refetch that only re-signed the links keeps every reel object, so nothing restarts.
import { quizAfterSeek, shouldPublish, type QuizState } from "../src/components/reel/use-playback.ts";
import { keepStableFeed } from "../src/components/spool/use-spool.ts";
import type { ReelDTO, SpoolDTO } from "../src/lib/spool-types.ts";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---- shouldPublish
const quiz: QuizState = { selected: null, revealed: false, waiting: false };
const snap = (over: Record<string, unknown> = {}) => ({ seg: 2, t: 1.2, duration: 3, progress: 0.4, total: 9, elapsed: 3.6, playing: true, ended: false, blocked: false, buffering: false, lineWaiting: false, quiz, quizWaitLeft: 1, ...over });
const last = snap();
check(shouldPublish(snap(), null, 0, true), "the first snapshot is always handed over");
check(!shouldPublish(snap(), last, 500, false), "nothing changed: not handed over, even from outside the frame loop");
check(!shouldPublish(snap(), last, 500, true), "nothing changed: not handed over from the frame loop");
check(!shouldPublish(snap({ t: 1.22, progress: 0.41, elapsed: 3.62 }), last, 16, true), "the clock alone, 16 ms after the last one: waits (about 30 a second)");
check(shouldPublish(snap({ t: 1.25, progress: 0.42, elapsed: 3.65 }), last, 33, true), "the clock alone, 33 ms after the last one: handed over");
check(shouldPublish(snap({ t: 1.22 }), last, 5, false), "the clock alone from outside the frame loop (a seek, a pause): handed over at once");
check(shouldPublish(snap({ seg: 3, t: 0 }), last, 5, true), "a new beat: handed over at once");
check(shouldPublish(snap({ playing: false }), last, 5, true), "a pause: handed over at once");
check(shouldPublish(snap({ quiz: { selected: 1, revealed: true, waiting: false } }), last, 5, true), "the quiz answered: handed over at once");
check(!shouldPublish(snap({ quizWaitLeft: 0.98 }), last, 10, true), "the quiz countdown alone, 10 ms on: waits");
check(shouldPublish(snap({ quizWaitLeft: 0.96 }), last, 31, true), "the quiz countdown alone, 31 ms on: handed over");
check(shouldPublish({ ...snap(), quizWaitMs: 12000 }, { ...last, quizWaitMs: 1500 }, 5, true), "a field added later (not the clock) counts as a change, at once");

// ---- quizAfterSeek (segments: b0 b1 b2 quiz_q(3) quiz_a(4) outro(5))
const open: QuizState = { selected: null, revealed: false, waiting: true };
const answered: QuizState = { selected: 2, revealed: true, waiting: false };
const past = quizAfterSeek(open, 4, 3);
check(past.revealed && past.selected === null && !past.waiting, "past an unanswered question: passed over (answer shown, nothing picked, no countdown)");
check(quizAfterSeek(quiz, 5, 3).revealed, "to the outro past an unanswered question: passed over too");
check(quizAfterSeek(answered, 4, 3) === answered, "past an answered question: the answer stays as it was");
const again = quizAfterSeek(answered, 3, 3);
check(!again.revealed && again.selected === null, "back to the question: asked again");
check(!quizAfterSeek(answered, 1, 3).revealed, "back before the question: asked again");
check(!quizAfterSeek(quiz, 2, -1).revealed, "a reel without a quiz: nothing to pass over");

// ---- keepStableFeed
const reel = (id: string, index: number, token: string, title = `Reel ${id}`): ReelDTO =>
  ({ id, index, title, hook: "", status: "ready", locked: false, videoUrl: `https://x.supabase.co/storage/v1/object/sign/videos/${id}.mp4?token=${token}`, audio: { b0: { url: `https://x.supabase.co/storage/v1/object/sign/audio/${id}-b0.mp3?token=${token}`, duration: 2, words: [] } } }) as unknown as ReelDTO;
const doc = (id: string, reels: ReelDTO[], status = "ready"): SpoolDTO => ({ id, status, title: `Doc ${id}`, reels }) as unknown as SpoolDTO;
const first = { spools: [doc("A", [reel("a1", 1, "t1")], "scripting"), doc("B", [reel("b1", 1, "t1"), reel("b2", 2, "t1")])], viewer: { signedIn: true } };
const shown = keepStableFeed(null, first);
check(shown.spools.every((s, i) => s === first.spools[i]), "the first load: its documents are taken as they are");
const resigned = { spools: [doc("A", [reel("a1", 1, "t2")], "scripting"), doc("B", [reel("b1", 1, "t2"), reel("b2", 2, "t2")])], viewer: { signedIn: true } };
const kept = keepStableFeed(shown, resigned);
check(kept.spools[1].reels[0] === first.spools[1].reels[0] && kept.spools[1].reels[1] === first.spools[1].reels[1], "re-signed links only: every reel stays the object on screen");
check(kept.spools[1] === first.spools[1], "re-signed links only: an unchanged document stays the same object");
check(kept.viewer === resigned.viewer, "the viewer is the new one");
const grown = { spools: [doc("A", [reel("a1", 1, "t3"), reel("a2", 2, "t3")], "scripting"), doc("B", [reel("b1", 1, "t3"), reel("b2", 2, "t3", "Reel b2, rewritten")])], viewer: { signedIn: true } };
const kept2 = keepStableFeed(kept, grown);
check(kept2.spools[0].reels.length === 2 && kept2.spools[0].reels[0] === first.spools[0].reels[0], "a document gaining a reel keeps its finished one");
check(kept2.spools[1].reels[0] === first.spools[1].reels[0], "an untouched reel beside a changed one is kept");
check(kept2.spools[1].reels[1] !== first.spools[1].reels[1] && kept2.spools[1].reels[1].title === "Reel b2, rewritten", "a reel whose content changed is the new one");
const newDoc = { spools: [doc("C", [reel("c1", 1, "t4")]), ...grown.spools], viewer: { signedIn: true } };
const kept3 = keepStableFeed(kept2, newDoc);
check(kept3.spools.map((s) => s.id).join() === "C,A,B" && kept3.spools[1].reels[0] === first.spools[0].reels[0], "a new document on top: the others keep their reels, in the new order");

if (failures) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nall player-fixes checks passed");
