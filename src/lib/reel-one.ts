import { writeReelScript, type CallReport } from "./claude";
import type { Plan, ReelScript } from "./schema";

/**
 * Reel 1's script, written ahead: started from the first entries of a plan that is still streaming in (a file), or
 * from the quick research while the full research runs (a free account's typed topic), before its reel row is saved
 * or paid for. generateReel adopts it only if the saved plan and settings still match what it was written from;
 * otherwise it is dropped and reel 1 is written exactly as before. Only the script is written ahead: the voice is
 * made by generateReel once the reel is claimed and paid for, as before.
 */
export type ReelOneDraft = {
  /** What it was written from. */
  basis: { fileName: string; text: string; plan: Plan; quick: boolean; fromQuickNotes: boolean };
  startedAt: number;
  /** The script and how long it took, or what stopped it. Never rejects. */
  result: Promise<{ script: ReelScript; ms: number } | { error: unknown }>;
  /** Not wanted (or done with): stop writing. */
  drop(): void;
};

export function startReelOne(input: {
  fileName: string;
  text: string;
  plan: Plan;
  /** writeReelScript's `quick` (a free account's short reel 1), as generateReel would set it. */
  quick: boolean;
  /** Only the plan's first reels are known yet. */
  partial: boolean;
  /** Written from the quick research, not from the document's saved text. */
  fromQuickNotes?: boolean;
  /** writeReelScript's lean writer and no-thinking settings (pipeline flags). */
  lean?: boolean;
  noThinking?: boolean;
  /** The writing call's requests, time and token usage. */
  report?: (r: CallReport) => void;
  /** A stand-in for tests. */
  write?: typeof writeReelScript;
}): ReelOneDraft {
  const write = input.write ?? writeReelScript;
  const startedAt = Date.now();
  const stop = new AbortController();
  const result = write({
    fileName: input.fileName,
    text: input.text,
    plan: input.plan,
    index: 1,
    long: false,
    quick: input.quick,
    partial: input.partial,
    signal: stop.signal,
    ...(input.lean ? { lean: true } : {}),
    ...(input.noThinking ? { noThinking: true } : {}),
    ...(input.report ? { report: input.report } : {}),
  }).then(
    (script) => ({ script, ms: Date.now() - startedAt }),
    (error: unknown) => {
      if (!stop.signal.aborted) console.warn("[pipeline] reel 1 written ahead failed", (error as Error)?.message?.slice(0, 200));
      return { error };
    },
  );
  return {
    basis: { fileName: input.fileName, text: input.text, plan: input.plan, quick: input.quick, fromQuickNotes: Boolean(input.fromQuickNotes) },
    startedAt,
    result,
    drop: () => stop.abort(),
  };
}

const languageOf = (x: string | null | undefined) => (x ?? "").trim().slice(0, 40);

/**
 * True when a draft was written from what reel 1 would be written from now: the same file name, notes and settings,
 * and the saved plan's reel 1 (title, hook, section) and reel 2 (title, hook: the outro promises it) word for word.
 */
export function draftFits(draft: Pick<ReelOneDraft, "basis">, now: { fileName: string; text: string; plan: Plan; quick: boolean }): boolean {
  const b = draft.basis;
  const [r1, r2] = b.plan.reels;
  const [n1, n2] = now.plan.reels;
  if (!r1 || !n1) return false;
  return (
    b.fileName === now.fileName &&
    b.quick === now.quick &&
    (b.fromQuickNotes || b.text === now.text) &&
    languageOf(b.plan.language) === languageOf(now.plan.language) &&
    b.plan.doc_type === now.plan.doc_type &&
    Boolean(b.plan.sensitive) === Boolean(now.plan.sensitive) &&
    r1.title === n1.title &&
    r1.hook === n1.hook &&
    (r1.section ?? "") === (n1.section ?? "") &&
    (r2 ? Boolean(n2) && r2.title === n2.title && r2.hook === n2.hook : !n2)
  );
}
