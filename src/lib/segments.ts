import { stripMarkup } from "./markup";
import type { ReelScript, Visual } from "./schema";

// A reel plays as a sequence of segments, each with one voiceover clip.
// Body beats come from the script; quiz and outro beats are derived from it.
// Invariant: speech === stripMarkup(text), so caption words line up with audio word timings.

export type SegmentKind = "beat" | "quiz" | "explain" | "outro";

export type Segment = {
  key: string;
  kind: SegmentKind;
  /** Caption text with highlight markup. */
  text: string;
  /** Plain text sent to TTS. */
  speech: string;
  visual: Visual | { type: "quiz" } | { type: "outro" };
  beatIndex: number;
};

const LETTERS = ["A", "B", "C", "D"];

/** "A, x; B, y; or C, z?" in English. In other languages the writer's options stand on their own: "A, x; B, y; C, z?". */
function joinOptions(options: string[], english: boolean) {
  const named = options.map((o, i) => `${LETTERS[i]}, ${stripMarkup(o)}`);
  if (named.length <= 1) return named.join("");
  return `${named.slice(0, -1).join("; ")}; ${english ? "or " : ""}${named[named.length - 1]}?`;
}

export function buildSegments(script: ReelScript): Segment[] {
  const segs: Segment[] = script.beats.map((b, i) => ({
    key: `b${i}`,
    kind: "beat",
    text: b.say,
    speech: stripMarkup(b.say),
    visual: b.visual,
    beatIndex: i,
  }));
  const quizBeat = script.beats.length;
  // Non-English reels (marked by the writer step) have no English lead-in; older reels keep the line their clip says.
  const english = !script.plain_quiz;
  const lead = english && !script.answer_only ? "Quick check: " : "";
  // A short reel's quiz line is just the question (quiet_options): the options are on screen.
  const options = script.quiet_options ? "" : joinOptions(script.quiz.options, english);
  segs.push({
    key: "quiz_q",
    kind: "quiz",
    text: `${lead}${script.quiz.question}${options ? ` ${options}` : ""}`,
    speech: `${lead}${stripMarkup(script.quiz.question)}${options ? ` ${options}` : ""}`,
    visual: { type: "quiz" },
    beatIndex: quizBeat,
  });
  segs.push({
    key: "quiz_a",
    kind: "explain",
    text: script.quiz.explain,
    // ~15 s reels speak only the right answer; the explanation stays on screen.
    speech: script.answer_only && script.quiz.options[script.quiz.answer] ? `${stripMarkup(script.quiz.options[script.quiz.answer])}.` : stripMarkup(script.quiz.explain),
    visual: { type: "quiz" },
    beatIndex: quizBeat,
  });
  segs.push({
    key: "outro",
    kind: "outro",
    text: script.outro.say,
    speech: stripMarkup(script.outro.say),
    visual: { type: "outro" },
    beatIndex: quizBeat + 1,
  });
  return segs;
}
