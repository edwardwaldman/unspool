// How long the end-of-reel quiz waits for an answer, and the switch that lengthens it (quiz_wait_seconds in
// app_settings.pipeline_flags, src/lib/settings.ts). Pure and free of imports, so the server (the switch's route), the
// player (src/components/reel/use-playback.ts), the quiz card and the plain-node test (scripts/quiz-wait-test.mts) all
// run the same rules.

/**
 * The switch off (as before it existed): the answer shows this long after the question's last word if nobody taps. It
 * came down from 7 s in steps on Dec 11-13, when the owner asked for a shorter quiz.
 */
export const QUIZ_WAIT_MS = 1500;
/** Recording (the download recorder): how long the quiz question shows before the right answer is picked. */
export const RECORD_QUIZ_MS = 2200;
/** The switch's wait is kept within these seconds: under 3 there's no time to read the options, over 30 a phone left on a table holds the feed. */
export const QUIZ_WAIT_MIN_S = 3;
export const QUIZ_WAIT_MAX_S = 30;
/** With the switch on, the ring is calm until its last seconds: coral (and pulsing) only for this many. */
export const CALM_URGENT_S = 2;

/** The switch's stored value as whole seconds: 0 is off (a missing key, 0, a negative, anything not a number); else 3-30. */
export function quizWaitSeconds(raw: unknown): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(QUIZ_WAIT_MAX_S, Math.max(QUIZ_WAIT_MIN_S, Math.round(n)));
}

export type QuizWaitPlan = {
  /** How long the quiz waits for a tap once the question has been read. */
  ms: number;
  /** The switch's wait: a calm ring and a "Show answer" button. False: the quiz exactly as before the switch. */
  calm: boolean;
};

/**
 * What a reel's quiz waits with. Silent previews keep the quiz as it was, whatever the switch says; a recording's
 * countdown runs for RECORD_QUIZ_MS, the moment its right answer is picked (quizStep), so its ring ends on the pick.
 */
export function quizWaitPlan(o: { seconds: number; record?: boolean; silent?: boolean }): QuizWaitPlan {
  if (o.record) return { ms: RECORD_QUIZ_MS, calm: false };
  const s = quizWaitSeconds(o.seconds);
  return s > 0 && !o.silent ? { ms: s * 1000, calm: true } : { ms: QUIZ_WAIT_MS, calm: false };
}

/**
 * One frame of a quiz that is waiting for an answer: keep waiting, "pick" the right answer (recordings, after
 * RECORD_QUIZ_MS) or "timeout" (show the answer with nothing picked). A recording never times out: the timeout used to be
 * checked after the recording's own pick, so once the wait (1.5 s) was shorter than RECORD_QUIZ_MS (2.2 s), every
 * recorded quiz ended on "Time's up" instead of the right answer being picked.
 */
export function quizStep(o: { waitedMs: number; waitMs: number; record?: boolean }): "wait" | "pick" | "timeout" {
  if (o.record) return o.waitedMs > RECORD_QUIZ_MS ? "pick" : "wait";
  return o.waitedMs > o.waitMs ? "timeout" : "wait";
}

/**
 * The countdown ring: whole seconds left, and whether it shows as urgent (coral and pulsing). As before, urgent from 3 s
 * left, which is all of a 1.5 s wait; the calm ring only for its last CALM_URGENT_S seconds.
 */
export function quizRing(o: { left: number; waitMs: number; calm: boolean; waiting: boolean }): { secs: number; urgent: boolean } {
  const secs = Math.ceil((o.left * o.waitMs) / 1000);
  return { secs, urgent: o.waiting && secs <= (o.calm ? CALM_URGENT_S : 3) };
}

/** "Show answer" in the quiz card's languages (PlayerLang in src/components/reel/text.ts), English for any other. */
const SHOW_ANSWER: Record<string, string> = {
  en: "Show answer",
  sk: "Ukáž odpoveď",
  cs: "Ukaž odpověď",
  pl: "Pokaż odpowiedź",
  es: "Ver respuesta",
  pt: "Ver resposta",
  fr: "Voir la réponse",
  it: "Mostra la risposta",
  de: "Antwort zeigen",
  nl: "Toon antwoord",
};
export const showAnswerLabel = (lang: string) => SHOW_ANSWER[lang] ?? SHOW_ANSWER.en;

/** How a quiz ended: an answer picked (right or wrong), or the answer shown by the "Show answer" tap or the timer. */
export type QuizOutcome = "right" | "wrong" | "tap" | "timer";

/**
 * The visit-log detail for quiz_answered / quiz_revealed: the reel's number, what happened, how long after the question
 * was read ("early": while it was still being read; left out for the timer, which is always the whole wait) and the wait
 * in force ("wait 1.5s" is the switch off). E.g. "3 right +2.4s wait 7s", "3 tap +1.1s wait 7s", "3 timer wait 1.5s".
 * Nothing about the question, the options or the pick itself.
 */
export function quizEventDetail(o: { reel: number; outcome: QuizOutcome; afterMs: number | null; waitMs: number }): string {
  const after = o.outcome === "timer" ? "" : o.afterMs === null ? " early" : ` +${(Math.max(0, o.afterMs) / 1000).toFixed(1)}s`;
  return `${o.reel} ${o.outcome}${after} wait ${Math.round(o.waitMs / 100) / 10}s`;
}
