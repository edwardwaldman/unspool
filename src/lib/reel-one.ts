import { oneShotPlan, writeReelScript, type CallReport, type OneShotHeader } from "./claude";
import type { Plan, ReelScript } from "./schema";
import type { TtsResult } from "./tts";

/**
 * Reel 1's script, written ahead: started from the first entries of a plan that is still streaming in (a file), or
 * from the quick research while the full research runs (a free account's typed topic), before its reel row is saved
 * or paid for. generateReel adopts it only if the saved plan and settings still match what it was written from;
 * otherwise it is dropped and reel 1 is written exactly as before. Only the script is written ahead: the voice is
 * made by generateReel once the reel is claimed and paid for, as before, unless the pipeline flag prevoice_reel_one
 * voices the finished script straight away (`voiced`), which generateReel uses when its lines and language still match.
 */
export type ReelOneDraft = {
  /** What it was written from. */
  basis: { fileName: string; text: string; plan: Plan; quick: boolean; fromQuickNotes: boolean };
  startedAt: number;
  /** The script and how long it took, or what stopped it. Never rejects. */
  result: Promise<{ script: ReelScript; ms: number } | { error: unknown }>;
  /** Not wanted (or done with): stop writing. */
  drop(): void;
  /** The script voiced as soon as it was written (pipeline flag prevoice_reel_one); null when not asked for. */
  voiced: Promise<ReelOneVoice | null> | null;
  /** That voice's lines as they're made (pipeline flag stream_reel_one); null otherwise. */
  voiceFeed: VoiceFeed | null;
  /**
   * Pipeline flag one_shot_reel_one: the reels 1 and 2 the writer decided (its header), as soon as it has written them;
   * null if the writing stopped first. `basis.plan` is those two reels from then on.
   */
  header?: Promise<OneShotHeader | null>;
};

/** A written-ahead script's voice: the lines and language it was made for, one result per line (null: that line failed). */
export type ReelOneVoice = { lines: string[]; language: string | null; results: (TtsResult | null)[]; ms: number };

/**
 * The written-ahead voice's lines as they're made (pipeline flag stream_reel_one), so generateReel can save each one as
 * it lands instead of waiting for the whole take. `lines` and `language` are set when voicing starts; a listener gets
 * the lines already made at once, then each new one.
 */
export class VoiceFeed {
  lines: string[] | null = null;
  language: string | null = null;
  private got = new Map<number, TtsResult>();
  private listeners = new Set<(i: number, r: TtsResult) => void>();

  begin(lines: string[], language: string | null) {
    this.lines = lines;
    this.language = language;
  }

  push = (i: number, r: TtsResult) => {
    if (this.got.get(i) === r) return;
    this.got.set(i, r);
    for (const l of this.listeners) l(i, r);
  };

  listen(cb: (i: number, r: TtsResult) => void): () => void {
    for (const [i, r] of this.got) cb(i, r);
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}

/**
 * Voices a written-ahead script; `feed` (stream_reel_one) carries its lines as they're made. `early` (pipeline flag
 * voice_while_writing): told the beats' spoken lines as soon as the writer has written them, before the script is done,
 * so their voice can start then; the voicer still decides from the finished script whether to use it.
 */
export type ReelOneVoicer = ((script: ReelScript) => Promise<ReelOneVoice | null>) & { feed?: VoiceFeed; early?: (lines: string[]) => void };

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
  /** writeReelScript's lean writer, no-thinking and quiz settings (pipeline flags). */
  lean?: boolean;
  noThinking?: boolean;
  plausibleDistractors?: boolean;
  quizRepair?: boolean;
  structuredJson?: boolean;
  compactJson?: boolean;
  /** writeReelScript's leanFields (pipeline flag reel_one_lean_fields). */
  leanFields?: boolean;
  /** writeReelScript's rulesFirst (pipeline flag writer_rules_first). */
  rulesFirst?: boolean | "1h";
  /** The writing call's requests, time and token usage. */
  report?: (r: CallReport) => void;
  /** Voice the script as soon as it's written (pipeline flag prevoice_reel_one). Never started once dropped. */
  voice?: ReelOneVoicer;
  /**
   * Pipeline flag one_shot_reel_one: written without a plan (writeReelScript's oneShot); `plan` is only a stand-in
   * until the writer's header arrives (draft.header).
   */
  oneShot?: boolean;
  /** A stand-in for tests. */
  write?: typeof writeReelScript;
}): ReelOneDraft {
  const write = input.write ?? writeReelScript;
  const startedAt = Date.now();
  const stop = new AbortController();
  const basis = { fileName: input.fileName, text: input.text, plan: input.plan, quick: input.quick, fromQuickNotes: Boolean(input.fromQuickNotes) };
  let announce: (h: OneShotHeader | null) => void = () => undefined;
  const header = input.oneShot ? new Promise<OneShotHeader | null>((ok) => (announce = ok)) : undefined;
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
    ...(input.plausibleDistractors ? { plausibleDistractors: true } : {}),
    ...(input.quizRepair ? { quizRepair: true } : {}),
    ...(input.structuredJson ? { structuredJson: true } : {}),
    ...(input.compactJson ? { compactJson: true } : {}),
    ...(input.leanFields ? { leanFields: true } : {}),
    ...(input.rulesFirst ? { rulesFirst: input.rulesFirst } : {}),
    ...(input.voice?.early ? { onBeats: (lines: string[]) => !stop.signal.aborted && input.voice?.early?.(lines) } : {}),
    ...(input.report ? { report: input.report } : {}),
    ...(input.oneShot
      ? {
          oneShot: {
            onHeader: (h: OneShotHeader) => {
              basis.plan = oneShotPlan(h);
              announce(h);
            },
          },
        }
      : {}),
  }).then(
    (script) => ({ script, ms: Date.now() - startedAt }),
    (error: unknown) => {
      if (!stop.signal.aborted) console.warn("[pipeline] reel 1 written ahead failed", (error as Error)?.message?.slice(0, 200));
      return { error };
    },
  );
  // Written (or failed) without a header: nothing to wait for. A no-op once it has come.
  void result.then(() => announce(null));
  const voice = input.voice;
  const voiced = voice
    ? result.then((r) => ("script" in r && !stop.signal.aborted ? voice(r.script).catch(() => null) : null))
    : null;
  return {
    basis,
    startedAt,
    result,
    drop: () => stop.abort(),
    voiced,
    voiceFeed: (voice && voice.feed) || null,
    ...(header ? { header } : {}),
  };
}

const languageOf = (x: string | null | undefined) => (x ?? "").trim().slice(0, 40);

/**
 * What differs between what a draft was written from and what reel 1 would be written from now (field names only, for
 * the timing log): the file name, notes and settings, and the saved plan's reel 1 (title, hook, section) and reel 2
 * (title, hook: the outro promises it), word for word. Empty when it fits.
 *
 * `looseQuick` (pipeline flag quick_draft_loose_fit): a draft written from a typed topic's quick research is kept even
 * when the full plan judged doc_type or sensitive differently from the quick plan it was written with.
 */
export function draftMismatch(draft: Pick<ReelOneDraft, "basis">, now: { fileName: string; text: string; plan: Plan; quick: boolean }, opts: { looseQuick?: boolean } = {}): string[] {
  const b = draft.basis;
  const [r1, r2] = b.plan.reels;
  const [n1, n2] = now.plan.reels;
  if (!r1 || !n1) return ["reel_1"];
  const loose = Boolean(opts.looseQuick && b.fromQuickNotes);
  const off: [string, boolean][] = [
    ["file_name", b.fileName !== now.fileName],
    ["quick", b.quick !== now.quick],
    ["text", !b.fromQuickNotes && b.text !== now.text],
    ["language", languageOf(b.plan.language) !== languageOf(now.plan.language)],
    ["doc_type", !loose && b.plan.doc_type !== now.plan.doc_type],
    ["sensitive", !loose && Boolean(b.plan.sensitive) !== Boolean(now.plan.sensitive)],
    ["reel_1_title", r1.title !== n1.title],
    ["reel_1_hook", r1.hook !== n1.hook],
    ["reel_1_section", (r1.section ?? "") !== (n1.section ?? "")],
    ["reel_2", r2 ? !n2 || r2.title !== n2.title || r2.hook !== n2.hook : Boolean(n2)],
  ];
  return off.filter(([, differs]) => differs).map(([name]) => name);
}

/** True when a draft was written from what reel 1 would be written from now (see draftMismatch). */
export function draftFits(draft: Pick<ReelOneDraft, "basis">, now: { fileName: string; text: string; plan: Plan; quick: boolean }, opts: { looseQuick?: boolean } = {}): boolean {
  return draftMismatch(draft, now, opts).length === 0;
}
