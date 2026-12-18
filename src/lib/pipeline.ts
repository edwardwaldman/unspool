import { ContentBlockedError, enforceContentRules } from "./moderation";
import { knownTopicNotes, modelFor, oneShotPlan, researchTopic, writeReelScript, planSpool, type CallReport, type KeptReels } from "./claude";
import { LIMITS } from "./config";
import { fundPlannedDocument, ownerEntitlement, refundReel, topupBalance } from "./credits";
import { SPEND_LIMIT_DOCUMENT_ERROR, SPEND_LIMIT_REEL_ERROR, spendLimitError } from "./spend-limit";
import { PLANS, TRIAL, TRIAL_PAGES_MESSAGE, maxWordsFor } from "./plans";
import type { DocumentRow, ReelRow } from "./db-types";
import { ExtractionError, extractDocument, warmReader, type FirstPages } from "./extract";
import { isPastedDocument, tidyPrompt } from "./prompt-text";
import { openingWords, openingWordsNotes, textFirstWordsFrom } from "./opening-words";
import { dispatch } from "./jobs";
import type { AudioMap, Plan, ReelScript } from "./schema";
import { plainTitle } from "./schema";
import { buildSegments } from "./segments";
import { warmVoiceSoon, warmWriter } from "./warm";
import { adminClient } from "./supabase/admin";
import { estimateDuration, estimateWordFractions } from "./timing";
import { seedFor, synthesizeReel, ttsProvider, voiceModelFrom, type TtsResult } from "./tts";
import { renderReelVideo, videoRenderEnabled, type ReelVideo } from "./video/reel-video";
import { refundUnreadableUpload } from "./usage";
import { notifyFirstReelReady } from "./ready-email";
import { rewardReferralForDocument } from "./referral";
import { alertOnFailureStreak } from "./failure-alert";
import { alertIfVoiceDown, fullyVoiced, kickVoiceRepair } from "./voice-repair";
import { copyReelFiles, familyReel, findReusableTopic, reusable, topicKey } from "./topic-reuse";
import { draftMismatch, startReelOne, VoiceFeed, type ReelOneDraft, type ReelOneVoice, type ReelOneVoicer } from "./reel-one";
import { ReelStream, streamingMap, streamLines } from "./reel-stream";
import { pipelineFlags, type PipelineFlags } from "./settings";
import { afterCheck, passed } from "./check-gate";
import { clearQuizAnswersAfterEdit } from "./teams";

/** Text the database accepts: no NUL or other control characters (tabs and newlines stay), no lone surrogate halves. */
function cleanText(t: string) {
  return t
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}

const STALE_MS = 6 * 60 * 1000;
/** How many times one document may be read and planned (first try, retries and self-healing all count). */
const MAX_PROCESS_ATTEMPTS = 3;
/** The per-reel job route's maxDuration is 300s; finish (and save) the reel well inside it. */
const REEL_BUDGET_MS = 285_000;
/**
 * Reel 1 written ahead (src/lib/reel-one.ts) is finished in the planning job itself when planning took no longer than
 * this, with that job's own deadline; later, reel 1 gets its own job as before and the head start is dropped.
 */
const HEAD_START_INLINE_MS = 90_000;
/**
 * one_shot_reel_one: how long reel 1's writer may take to write the reels 1 and 2 it decides (about 150-200 tokens, so
 * ~1 s) before planning goes ahead the usual way without them (the one-shot draft dropped).
 */
const ONE_SHOT_HEADER_MS = 5000;
/** one_shot_reel_one: what a one-shot draft is written from until its writer's header arrives (no reels: fits nothing). */
const ONE_SHOT_BASIS: Plan = { language: "", title: "", doc_type: "other", sensitive: false, reels: [] };

/** early_reel_one: once reel 1 is paid for, the rest of the plan gets until here, then the reels planned so far stand. */
const PLAN_CUTOFF_MS = 240_000;

/**
 * How long one step of making reel 1 took, for the runtime logs (Vercel): `[pipeline] timing plan=5321ms doc=…`.
 * Stages: extract, check (content rules), research (and research_quick), plan, then reel 1's write, voice, video,
 * save and ready (upload to saved). Model calls (call_plan, call_write, call_research, call_ocr...) add their model,
 * requests sent and token usage.
 *
 * Also saved to public.pipeline_timings (the runtime logs only keep an hour on the Hobby plan), unless the pipeline
 * flag durable_timings is false. Best effort: a missing table or a failed write never touches the reel.
 */
function logTiming(documentId: string, stage: string, ms: number, note = "", extra: { reelId?: string; call?: CallReport } = {}) {
  console.info(`[pipeline] timing ${stage}=${Math.round(ms)}ms doc=${documentId}${note ? ` ${note}` : ""}`);
  saveTiming(documentId, stage, ms, note, extra);
}

/**
 * A stage timed outside the pipeline (the upload route's checks, "accept"), saved like the pipeline's own; the caller
 * keeps its invocation alive until it's written (after(flushTimings)).
 */
export function recordTiming(documentId: string, stage: string, ms: number, note = "") {
  logTiming(documentId, stage, ms, note);
}

const pendingTimings = new Set<Promise<void>>();
let timingsWarned = false;

function saveTiming(documentId: string, stage: string, ms: number, note: string, extra: { reelId?: string; call?: CallReport }) {
  const c = extra.call;
  const save = (async () => {
    if ((await pipelineFlags()).durable_timings === false) return;
    const row = {
      document_id: documentId,
      reel_id: extra.reelId ?? null,
      stage: stage.slice(0, 40),
      ms: Math.round(ms),
      note: note ? note.slice(0, 300) : null,
      ...(c ? { model: c.model, tries: c.tries, ok: c.ok, input_tokens: c.input_tokens, output_tokens: c.output_tokens, cache_read_tokens: c.cache_read_tokens, cache_write_tokens: c.cache_write_tokens } : {}),
    };
    const { error } = await adminClient().from("pipeline_timings").insert(row);
    // Before the migration adds the table the write fails: said once per instance, never retried or thrown.
    if (error && !timingsWarned) {
      timingsWarned = true;
      console.warn("[pipeline] timing not saved (table missing?):", error.message);
    }
  })().catch(() => undefined);
  pendingTimings.add(save);
  void save.finally(() => pendingTimings.delete(save));
}

/** Wait for the timing rows still being written, so a job doesn't end before they're saved. Never throws. */
export async function flushTimings() {
  // At most 3 s: a slow database must not keep a finished job running up to its time limit.
  await Promise.race([Promise.all([...pendingTimings]), new Promise((done) => setTimeout(done, 3000))]);
}

/**
 * A model call's report, logged as stage `stage` (model, requests sent, tokens). "json=prompted" when the reply was
 * asked for as prompted JSON; "why=" says why each further request was sent and how a failed call ended (codes only,
 * see CallReport.why).
 */
function callTiming(documentId: string, stage: string, opts: { reelId?: string; note?: string } = {}) {
  return (r: CallReport) =>
    logTiming(
      documentId,
      stage,
      r.ms,
      `${opts.note ? `${opts.note} ` : ""}model=${r.model} tries=${r.tries} ok=${r.ok}${r.json === "prompted" ? " json=prompted" : ""}${r.why ? ` why=${r.why.slice(0, 140)}` : ""} in=${r.input_tokens} out=${r.output_tokens} cache_read=${r.cache_read_tokens} cache_write=${r.cache_write_tokens}`,
      { reelId: opts.reelId, call: r },
    );
}

/**
 * Pipeline flag prevoice_reel_one: the voice for reel 1's written-ahead script, made as soon as the script is written
 * (src/lib/reel-one.ts). The same lines, language and voice settings generateReel would use; the seed comes from the
 * document, as the reel row doesn't exist yet. Undefined (nothing voiced ahead) with the flag off.
 *
 * `checked` (content_check_alongside): the content check of the text the script was written from, still running when
 * the writing started. Nothing is voiced until it has passed, and nothing at all if it fails.
 */
function prevoiceFor(documentId: string, language: string | null | undefined | (() => string | null | undefined), flags: PipelineFlags, checked?: Promise<unknown>): ReelOneVoicer | undefined {
  if (flags.prevoice_reel_one !== true) return undefined;
  // The voice's connection, opened as the writer gets near the beats (it writes for ~4-5 s; the beats' take starts
  // ~0.4 s before the end): the first take then doesn't open it on reel 1's path.
  if (ttsProvider() === "elevenlabs") warmVoiceSoon(2000);
  // As savePlanAndFund stores it (documents.language), which is what generateReel voices with. A function
  // (one_shot_reel_one): the language the writer decides, read when the voicing starts.
  const langOf = () => ((typeof language === "function" ? language() : language) ?? "").trim().slice(0, 40) || null;
  // Pipeline flag stream_reel_one: each line handed on as it's made, for generateReel to save as it lands.
  const feed = streamLinesFor(flags) ? new VoiceFeed() : undefined;
  const seed = seedFor(`${documentId}:reel-1`);
  const model = voiceModel(flags);
  // Pipeline flag voice_while_writing: the beats' take (voice_split_take's first take, everything before the quiz)
  // started as soon as the writer has written the beats, while it writes the quiz and outro. Same lines, voice, model,
  // seed and characters; only the context differs (the quiz and outro, not written yet, aren't read as what follows).
  // Used only if the finished script's beats are those same lines, split at the same line; otherwise wasted (one take).
  const whileWriting = flags.voice_while_writing === true && flags.voice_split_take === true && ttsProvider() === "elevenlabs";
  type Head = { lines: string[]; at: number; got: Map<number, TtsResult>; use: boolean; done: Promise<(TtsResult | null)[]>; firstAt?: number };
  let head: Head | null = null;
  const early = whileWriting
    ? (beats: string[]) => {
        if (head || beats.length < 2) return;
        const h: Head = { lines: beats, at: Date.now(), got: new Map(), use: false, done: Promise.resolve([]) };
        const lang = langOf();
        head = h;
        const streamed = feed ? { stream: true, onLine: (i: number, r: TtsResult) => ((h.firstAt ??= Date.now()), h.got.set(i, r), h.use && feed.push(i, r)) } : {};
        h.done = (async () => {
          // Nothing is voiced before the text's content check has passed (content_check_alongside), as below.
          if (checked && !(await passed(checked))) return beats.map(() => null);
          return synthesizeReel(beats, { language: lang, seed, ...model, ...streamed, log: { source: "prevoice", documentId } });
        })().catch(() => beats.map(() => null));
      }
    : undefined;
  const voicer = async (script: ReelScript): Promise<ReelOneVoice | null> => {
    if (checked && !(await passed(checked))) return null;
    const t0 = Date.now();
    const lang = langOf();
    const segments = buildSegments(script);
    const lines = segments.map((s) => s.speech);
    if (!lines.length) return null;
    const split = voiceSplit(segments, flags);
    feed?.begin(lines, lang);
    let first = 0;
    const h = head as Head | null;
    const fits = Boolean(h && split.split === h.lines.length && h.lines.every((l, i) => l === lines[i]));
    let results: (TtsResult | null)[];
    if (h && fits) {
      // The beats' take, started while the script was being written: its lines so far handed on now, the rest as they
      // land; the quiz and outro voiced as the split take's second take is (reading on from the beats).
      h.use = true;
      if (feed) for (const [i, r] of h.got) feed.push(i, r);
      const at = h.lines.length;
      const rest = synthesizeReel(lines.slice(at), { language: lang, seed, ...model, around: { before: h.lines }, ...(feed ? { stream: true, onLine: (i: number, r: TtsResult) => feed.push(at + i, r) } : {}), log: { source: "prevoice", documentId } });
      const [a, b] = await Promise.all([h.done, rest]);
      results = [...a, ...b];
      // Negative: its first line was in before the script was done.
      first = (h.firstAt ?? Date.now()) - t0;
    } else {
      const streamed = feed ? { stream: true, onLine: (i: number, r: TtsResult) => ((first ||= Date.now() - t0), feed.push(i, r)) } : {};
      results = await synthesizeReel(lines, { language: lang, seed, ...split, ...model, ...streamed, log: { source: "prevoice", documentId } });
    }
    const earlyNote = h ? (fits ? ` early=1 head_start=${t0 - h.at}ms` : " early=unused") : "";
    logTiming(documentId, "prevoice", Date.now() - t0, `reel=1 lines=${lines.length} voiced=${results.filter(Boolean).length}${split.split ? ` split=${split.split}` : ""}${voiceModelNote(model)}${feed ? ` stream=1 first_line=${first}ms` : ""}${earlyNote}`);
    return { lines, language: lang, results, ms: Date.now() - t0 };
  };
  return Object.assign(voicer, { feed, ...(early ? { early } : {}) });
}

/**
 * Pipeline flag stream_reel_one: how many of reel 1's lines must be voiced before it's shown (src/lib/reel-stream.ts),
 * or 0 (off). Not while reels are rendered as video (the video needs every line) or while ElevenLabs isn't the voice
 * (the other voices aren't streamed).
 */
function streamLinesFor(flags: PipelineFlags): number {
  if (videoRenderEnabled() || ttsProvider() !== "elevenlabs") return 0;
  return streamLines(flags.stream_reel_one);
}

/** The writer settings the pipeline flags ask for (lean_writer only while no video is rendered: the video reads image prompts). */
function writerFlags(flags: PipelineFlags) {
  return {
    ...(flags.lean_writer === true && !videoRenderEnabled() ? { lean: true } : {}),
    ...(flags.writer_no_thinking === true ? { noThinking: true } : {}),
    ...(flags.quiz_plausible_distractors === true ? { plausibleDistractors: true } : {}),
    ...(flags.quiz_repair === true ? { quizRepair: true } : {}),
    ...(flags.writer_structured_json === true ? { structuredJson: true } : {}),
    ...(flags.compact_json === true ? { compactJson: true } : {}),
    ...(flags.reel_one_lean_fields === true ? { leanFields: true } : {}),
    ...(flags.reel_one_three_beats === true ? { threeBeats: true } : {}),
    ...(flags.clean_trim === true ? { cleanTrim: true } : {}),
    ...(flags.reel_length_reminder === true ? { lengthReminder: true } : {}),
    ...(flags.short_header === true ? { shortHeader: true } : {}),
    ...(flags.writer_rules_first === true || flags.writer_rules_first === "1h" ? { rulesFirst: flags.writer_rules_first } : {}),
  };
}

/** The writer flags in a timing note (" lean=1 nothink=1"), so timings can be compared with a flag on and off. */
function writerNote(w: ReturnType<typeof writerFlags>) {
  return `${w.lean ? " lean=1" : ""}${w.noThinking ? " nothink=1" : ""}${w.plausibleDistractors ? " quiz=1" : ""}${w.quizRepair ? " qfix=1" : ""}${w.compactJson ? " compact=1" : ""}${w.leanFields ? " lf=1" : ""}${w.threeBeats ? " b3=1" : ""}${w.cleanTrim ? " ct=1" : ""}${w.lengthReminder ? " len=1" : ""}${w.shortHeader ? " sh=1" : ""}${w.rulesFirst ? ` rules_first=${w.rulesFirst === true ? 1 : w.rulesFirst}` : ""}`;
}

/** The planner settings the pipeline flags ask for (planner_no_thinking, compact_json). */
const plannerFlags = (flags: PipelineFlags) => ({ ...(flags.planner_no_thinking === true ? { noThinking: true } : {}), ...(flags.compact_json === true ? { compact: true } : {}), ...(flags.plan_no_escalate === true ? { noEscalate: true } : {}) });
const plannerNote = (flags: PipelineFlags) => [flags.planner_no_thinking === true ? "nothink=1" : "", flags.compact_json === true ? "compact=1" : "", flags.plan_no_escalate === true ? "noesc=1" : ""].filter(Boolean).join(" ");

/**
 * Pipeline flag voice_split_take: the line reel 1's second voice take starts at. true: the quiz question (the reel's
 * own new section); "half": the line nearest half the spoken characters. Nothing (one take) with the flag off or a
 * reel too short to split.
 */
function voiceSplit(segments: { kind: string; speech: string }[], flags: PipelineFlags): { split?: number } {
  const mode = flags.voice_split_take;
  if ((mode !== true && mode !== "half") || segments.length < 4) return {};
  if (mode === true) {
    const quiz = segments.findIndex((s) => s.kind === "quiz");
    return quiz >= 2 && quiz < segments.length ? { split: quiz } : {};
  }
  // Characters before line i (each line plus the blank line the take puts after it).
  const before = segments.map((_, i) => segments.slice(0, i).reduce((n, s) => n + s.speech.length + 2, 0));
  const half = (before[segments.length - 1] + segments[segments.length - 1].speech.length) / 2;
  let best = 1;
  for (let i = 2; i < segments.length; i++) if (Math.abs(before[i] - half) < Math.abs(before[best] - half)) best = i;
  return { split: best };
}

/**
 * Pipeline flag voice_model: the ElevenLabs model the pipeline's voicing asks for ({ model }), or {} (unset or not an
 * ElevenLabs model id), which keeps ELEVENLABS_MODEL / eleven_v4. Applies to every reel, so a spool keeps one voice.
 */
function voiceModel(flags: PipelineFlags): { model?: string } {
  const model = voiceModelFrom(flags.voice_model);
  return model ? { model } : {};
}
/** The voice model in a timing note (" tts=eleven_v4_turbo", while ElevenLabs is the voice), so timings can be compared with the flag on and off. */
const voiceModelNote = (m: { model?: string }) => (m.model && ttsProvider() === "elevenlabs" ? ` tts=${m.model}` : "");

/**
 * Pipeline flag quick_notes_from_knowledge: false (off), true (the script model, Haiku-class) or the model a name asks
 * for ("haiku", "sonnet", "opus").
 */
function knownNotesModel(flags: PipelineFlags): string | true | false {
  const v = flags.quick_notes_from_knowledge;
  if (v === true) return true;
  return (typeof v === "string" && modelFor(v, "")) || false;
}

/**
 * Pipeline flag scan_first_pages: true (the first 3 pages) or how many opening pages (1-10) a long scan's reel 1 is made
 * from; scan_chunk_pages: how many pages each of the rest's reads gets (default 8, 2-30). Null (off) by default.
 */
export function scanFirstPagesFrom(flags: PipelineFlags): { pages: number; chunkPages: number } | null {
  const v = flags.scan_first_pages;
  const pages = v === true ? 3 : typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0;
  if (pages < 1 || pages > 10) return null;
  const c = flags.scan_chunk_pages;
  const chunkPages = typeof c === "number" && Number.isFinite(c) ? Math.min(30, Math.max(2, Math.round(c))) : 8;
  return { pages, chunkPages };
}

/**
 * scan_first_pages: what reel 1's planner and writer read while the rest of a long scan is still being read: the opening
 * pages, told they are only the opening of a longer document, so reel 1 teaches what they say and never claims to cover
 * the whole of it (the plan for the other reels is made from the whole text, around reel 1).
 */
export function openingPagesNotes(fp: Pick<FirstPages, "text" | "pages" | "pageCount">) {
  return `[The opening pages (${fp.pages} of ${fp.pageCount}) of a longer document; the rest is still being read. Teach what these pages say: never suggest they are the whole document or that you have seen what comes later, and never mention pages, excerpts or this note. If they are mostly a cover, contents or other front matter, teach the real content they show (such as what the contents say the document covers).]\n\n${fp.text}`;
}

/** The research model a pipeline flag asks for; undefined keeps the default. */
const researchModelFrom = (flags: PipelineFlags) => modelFor(flags.research_model, "") || undefined;

/** The raw error for debugging: server-only column, never sent to the browser. Secrets are masked. */
function errorDetail(err: unknown): string {
  const e = err as { status?: number; message?: string; name?: string };
  const raw = `${e?.name ?? "Error"}${e?.status ? ` ${e.status}` : ""}: ${e?.message ?? String(err)}`;
  return raw
    .replace(/(sk-|sk_|rk_|re_|whsec_|sb_secret_|eyJ)[A-Za-z0-9._-]{6,}/g, "$1***")
    .replace(/((?:Bearer|Key|Token)\s+)[^\s"',]{6,}/gi, "$1***")
    .slice(0, 1000);
}

function friendlyError(err: unknown): string {
  if (err instanceof ExtractionError) return err.message;
  // A spend limit on the AI account: not "too busy", and not fixed in a minute (src/lib/spend-limit.ts).
  if (spendLimitError(err)) return SPEND_LIMIT_DOCUMENT_ERROR;
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status ?? 0;
  if (/declined/i.test(msg)) return "We couldn't turn this document into reels.";
  // Say what actually happened, in plain words (the raw error stays in error_detail for the owner).
  if (status === 429 || status === 529 || /overloaded|rate.?limit/i.test(msg)) return "Unspool was too busy right then. Tap retry in a minute.";
  // An account problem on our side (a refused key, or the AI provider's credit balance running out: a 400, Dec 15) is ours, not the file's.
  if (status === 401 || status === 403 || /api.?key|authentication|not scoped|credit balance|billing|quota/i.test(msg)) return "Our reel writer had a problem on our end, not yours. Tap retry in a few minutes.";
  if (/timed? ?out|timeout|deadline|aborted/i.test(msg)) return "This one took too long to make. Tap retry, or try a shorter document.";
  if (status >= 500) return "Our reel writer hit a hiccup. Tap retry.";
  return "Something went wrong while unspooling. Tap retry.";
}

/**
 * A reel stopped at a spend limit on the AI account (src/lib/spend-limit.ts) would fail the same way on every try until
 * the owner acts, so it fails for good at once: its own message, and its attempts used up, so neither Retry nor the
 * queue sends it again. True when it was one (the caller gives its credit back); false for any other error.
 */
async function failedAtSpendLimit(reelId: string, err: unknown) {
  if (!spendLimitError(err)) return false;
  const { error } = await adminClient().from("reels").update({ error: SPEND_LIMIT_REEL_ERROR, attempts: LIMITS.maxReelAttempts }).eq("id", reelId).eq("status", "failed");
  if (error) console.error("[pipeline] marking a spend-limited reel failed for good failed", reelId, error);
  return true;
}

/**
 * A hiccup worth trying again (a storage or network timeout, a 5xx, the model being overloaded), as opposed to a
 * real failure (the document can't be read, the model declined it).
 */
function transient(err: unknown): boolean {
  if (err instanceof ExtractionError) return false;
  // A spend limit is a 429 (the tier's monthly cap) or a 400 that keeps failing until the owner acts: never retried.
  if (spendLimitError(err)) return false;
  const e = err as { status?: number; statusCode?: number | string; message?: string; name?: string };
  const status = Number(e?.status ?? e?.statusCode);
  if (status === 408 || status === 429 || status >= 500) return true;
  // "Connection error.": the model API's SDK once its own retries are spent (APIConnectionError, no status).
  return /timeout|timed out|gateway|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|socket hang up|network|overloaded|rate limit|temporarily|connection error/i.test(`${e?.name ?? ""} ${e?.message ?? String(err)}`);
}

/** Run `fn`, retrying transient failures with a short backoff (1 s, then 3 s). */
async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= tries - 1 || !transient(err)) throw err;
      await new Promise((r) => setTimeout(r, i === 0 ? 1000 : 3000));
    }
  }
}

/**
 * A reel's transient failures are retried after a pause that grows (the model answering 529 "overloaded" fails a whole
 * attempt in ~4-8 s, SDK retries included, so five attempts sent straight back to back were spent in well under a
 * minute and the reel failed for good). Up to TRANSIENT_FREE of them don't count against LIMITS.maxReelAttempts: busy,
 * overloaded or down (429, 5xx, the network) before the script was written, so nothing paid for is made twice.
 * The count is kept at the front of error_detail ("transient 3: ..."), read back from the reel row.
 */
const TRANSIENT_FREE = 8;
const TRANSIENT_PAUSE_S = [5, 15, 45, 60];
export const transientPause = (failuresBefore: number) => TRANSIENT_PAUSE_S[Math.min(failuresBefore, TRANSIENT_PAUSE_S.length - 1)] * 1000;
export const transientCount = (detail: string | null | undefined) => Number(/^transient (\d+): /.exec(detail ?? "")?.[1] ?? 0);
/** Transient and over in a moment (busy, overloaded, a 5xx, the network), not a request that ran out of time. */
function busyOrDown(err: unknown): boolean {
  const e = err as { status?: number; statusCode?: number | string; message?: string; name?: string };
  const status = Number(e?.status ?? e?.statusCode);
  if (status === 408) return false;
  if (status === 429 || status >= 500) return true;
  return !/timeout|timed out|ETIMEDOUT/i.test(`${e?.name ?? ""} ${e?.message ?? String(err)}`);
}
/** The job's room for writing: the writer is stopped this long before the job's end, so the voice and save still fit. */
const WRITE_RESERVE_MS = 30_000;
/** No voice request starts this close to the job's end: the clips' uploads and the final save still fit. */
const VOICE_RESERVE_MS = 20_000;

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

// ---------------------------------------------------------------------------
// Stage 1: extract + plan
// ---------------------------------------------------------------------------

/**
 * The uploaded file didn't download. Not there (404): it can't be read, as before (final, the upload given back).
 * Anything else (a storage timeout or 5xx that outlasted the retries) is ours: a plain error with its cause, so the
 * document can be retried, the cause lands in error_detail and the failure alert counts it. It used to be reported as
 * an unreadable file in every case: no retry, cause lost, owner never told.
 */
export function downloadFailure(err: unknown): Error {
  const e = err as { status?: number; statusCode?: number | string; message?: string } | null;
  if (!e || Number(e.statusCode) === 404 || Number(e.status) === 404 || /not.?found/i.test(e.message ?? "")) return new ExtractionError("We couldn't read the uploaded file. Try uploading it again.");
  return Object.assign(new Error(`downloading the uploaded file failed: ${e.message ?? String(err)}`), { status: Number(e.status ?? e.statusCode) || undefined });
}

/** A typed prompt is stored as `<id>/prompt.txt`: its reels come from web research, not from the file. */
export const PROMPT_FILE = "prompt.txt";
const isPromptDocument = (path: string | null) => Boolean(path?.endsWith(`/${PROMPT_FILE}`));

/**
 * What a typed prompt becomes: a pasted document (a study guide copied from a school portal) is used as it is, up to
 * the tier's word limit; only a topic or question is researched. (Seen in a real session: a full pasted study guide
 * was sent to web research, which added about a minute before reel 1.)
 */
type ResearchOpts = { model?: string; report?: (r: CallReport) => void };

async function promptSource(request: string, maxWords: number, research: ResearchOpts = {}) {
  const text = tidyPrompt(request);
  if (!isPastedDocument(text)) return researchedNotes(text, research);
  const words = text.split(/\s+/).filter(Boolean);
  const kept = words.length > maxWords ? words.slice(0, maxWords).join(" ") : text;
  return { text: kept, pageCount: null, wordCount: Math.min(words.length, maxWords), truncated: words.length > maxWords, method: "text" as const, researched: false };
}

async function researchedNotes(request: string, research: ResearchOpts = {}) {
  const ask = request.trim();
  const first = await withRetry(() => researchTopic(ask, research), 2);
  let notes = first.notes;
  // A short bare name ("unspool.cc", "Notion", "Kahoot") can come back empty where "what is unspool.cc" works: ask
  // that way once more before calling it too vague. Not when the researcher said it isn't a topic at all: asking
  // again only paid for a second research run with the same answer.
  const thin = (n: string | null) => !n || n.split(/\s+/).length < 150;
  if (!first.notATopic && thin(notes) && ask.split(/\s+/).length <= 6 && !/^(what|who|how|why|when|where|explain)\b/i.test(ask)) {
    notes = (await withRetry(() => researchTopic(`What is ${ask}? Explain it.`, research), 1).catch(() => null))?.notes ?? notes;
  }
  if (!notes || thin(notes)) {
    throw new ExtractionError("That's not specific enough to study. Try naming the topic, class or chapter, like \u201cPhotosynthesis, AP Bio\u201d.");
  }
  const text = `Topic requested: ${request.trim()}\n\n${notes}`;
  return { text, pageCount: null, wordCount: text.split(/\s+/).filter(Boolean).length, truncated: false, method: "text" as const, researched: true };
}

type QuickStart = {
  /**
   * Reel 1's draft and the reels the full plan must keep for it, if the quick pass got that far by now; else null (and
   * it stops). Waits for the quick notes' content check if it's still running (content_check_alongside): null if it fails.
   */
  take(): Promise<{ draft: ReelOneDraft; keep: KeptReels } | null>;
  /** Stop the quick pass and drop anything it started. */
  cancel(): void;
  /** Reel 1's draft is in use elsewhere (saved from the quick plan, early_reel_one "quick"): cancel() leaves it be. */
  claim(): void;
  /** How far it got, for the timing log: research, check, plan, written, thin, failed. */
  state(): string;
  startedAt: number;
};

/**
 * A free account's typed topic: while the full research runs, a quick research pass (fewer searches, notes on the
 * first ideas only) is checked against the content rules, its first two reels are planned from it, and reel 1 is
 * written from it. The full notes then plan the whole topic around that reel 1 (and the reel 2 it promises) and write
 * every later reel. Anything that fails here only means reel 1 is made the usual way, from the full research.
 */
/** Reel 1 written from the quick pass, with the plan and the checked notes it was written from. */
type QuickHead = { draft: ReelOneDraft; plan: Plan; text: string };

/**
 * Where the quick pass's notes come from: a typed topic's quick research (`request`), or notes already in hand
 * (`notes`: a long scan's opening pages, pipeline flag scan_first_pages), which are checked, planned and written from
 * the same way. `quick`: writeReelScript's quick (a free account's short reel 1), as generateReel will set it; a typed
 * topic's quick pass only ever runs for those.
 */
type QuickSource = { request: string } | { notes: string; label: string };

function quickFirstReel(source: QuickSource, doc: { id: string; user_id: string | null; ip_hash: string | null; file_name: string }, flags: PipelineFlags = {}, onHead?: (h: QuickHead) => void, opts: { quick?: boolean } = {}): QuickStart {
  const quick = opts.quick ?? true;
  const fromLabel = "label" in source ? ` from=${source.label}` : "";
  const stop = new AbortController();
  let head: { draft: ReelOneDraft; keep: KeptReels } | null = null;
  let taken = false;
  let stage = "research";
  const startedAt = Date.now();
  // The quick notes' content check (content_check_alongside: still running while reel 1 is planned and written).
  let checked: Promise<boolean> = Promise.resolve(true);
  const alongside = flags.content_check_alongside === true;
  /** The quick research's notes (a typed topic), or null when it stopped, came back thin or failed (stage says which). */
  const research = async (request: string): Promise<string | null> => {
    const ask = request.trim();
    const t0 = Date.now();
    // Pipeline flag quick_research_model: the quick pass on its own model (else research_model's, else the default).
    const model = modelFor(flags.quick_research_model, "") || researchModelFrom(flags);
    const lean = flags.quick_research_lean === true || flags.quick_research_lean === "no_thinking" ? flags.quick_research_lean : undefined;
    const leanNote = lean ? `lean=${lean === true ? 1 : lean}` : "";
    // Pipeline flag quick_notes_from_knowledge: notes written without a search first; the web quick pass runs alongside
    // and is used (as before) when those come back asking for a search, thin or failed, and stopped when they don't.
    const known = knownNotesModel(flags);
    const web = new AbortController();
    const fromWeb = researchTopic(ask, { quick: true, signal: AbortSignal.any([stop.signal, web.signal]), ...(model ? { model } : {}), ...(lean ? { lean } : {}), report: callTiming(doc.id, "call_research_quick", leanNote ? { note: leanNote } : {}) });
    fromWeb.catch(() => undefined);
    let notes: string | null = null;
    let from = "";
    if (known) {
      // Pipeline flag known_notes_cap: a lower output cap on the known notes (true: 480 tokens; a number: 250-1200).
      const capV = flags.known_notes_cap;
      const cap = capV === true ? 480 : typeof capV === "number" && capV >= 250 && capV <= 1200 ? Math.round(capV) : 0;
      // Pipeline flag known_notes_lenient: everyday science, how-things-work and general advice count as known.
      const lenient = flags.known_notes_lenient === true;
      const knownNote = [cap ? `cap=${cap}` : "", lenient ? "len=1" : ""].filter(Boolean).join(" ");
      const k = await knownTopicNotes(ask, { ...(known === true ? {} : { model: known }), ...(cap ? { maxTokens: cap } : {}), ...(lenient ? { lenient } : {}), signal: stop.signal, report: callTiming(doc.id, "call_research_known", knownNote ? { note: knownNote } : {}) }).catch(() => null);
      if (stop.signal.aborted) return null;
      if (k?.notes && k.notes.split(/\s+/).length >= 120) {
        notes = k.notes;
        from = "known";
        web.abort();
      } else from = `web(known=${k?.why ?? "failed"})`;
    }
    if (notes === null) ({ notes } = await fromWeb);
    if (stop.signal.aborted) return null;
    if (!notes || notes.split(/\s+/).length < 120) {
      stage = "thin";
      return null;
    }
    logTiming(doc.id, "research_quick", Date.now() - t0, [leanNote, from ? `from=${from}` : ""].filter(Boolean).join(" "));
    return `Topic requested: ${ask}\n\n${notes}`;
  };
  const run = async () => {
    let notes: string | null;
    if ("request" in source) notes = await research(source.request);
    else {
      // Too little to make a reel from (a cover, a blank page): reel 1 waits for the whole text, as before.
      notes = source.notes.split(/\s+/).filter(Boolean).length >= 120 ? source.notes : null;
      if (notes === null) stage = "thin";
    }
    if (notes === null || stop.signal.aborted) return;
    stage = "check";
    const text = cleanText(notes);
    const planning = new AbortController();
    // The writer only ever reads checked text: the quick notes get the same check as the full ones (no strike: the
    // person only typed the topic, which passed). Alongside: reel 1 is planned and written meanwhile, but nothing is
    // voiced, handed over or saved until it passes; if it fails, the quick pass stops as it did when it failed here.
    const t1 = Date.now();
    const check = enforceContentRules(text, doc, { strike: false }).then(() => logTiming(doc.id, "check_quick", Date.now() - t1, alongside ? "alongside=1" : ""));
    if (!alongside) await check;
    else {
      checked = passed(check);
      check.catch((err) => {
        if (!stop.signal.aborted) console.warn("[pipeline] quick research for reel 1 skipped", doc.id, errorDetail(err));
        stage = "failed";
        stop.abort();
        planning.abort();
        // Not handed over (take() and the listener wait for the check), so nothing else holds it.
        head?.draft.drop();
      });
    }
    if (stop.signal.aborted) return;
    stage = "plan";
    const t2 = Date.now();
    /** `given`: reel 1 already being written in one shot (one_shot_reel_one), its header `p`. */
    const begin = (p: Plan, partial: boolean, given?: ReelOneDraft) => {
      if (head || stop.signal.aborted || p.reels.length < 2) return;
      const [first, next] = p.reels;
      const wf = writerFlags(flags);
      const draft = given ?? startReelOne({ fileName: doc.file_name, text, plan: p, quick, partial, fromQuickNotes: true, ...wf, voice: prevoiceFor(doc.id, p.language, flags, alongside ? check : undefined), report: callTiming(doc.id, "call_write", { note: `reel=1 ahead=quick${fromLabel}${writerNote(wf)}` }) });
      head = { draft, keep: { language: p.language, first: { title: first.title, hook: first.hook, section: first.section }, next: { title: next.title, hook: next.hook } } };
      stage = "written";
      logTiming(doc.id, "plan_quick", Date.now() - t2, `reels=${p.reels.length}${given ? " one_shot=1" : ""}${fromLabel}`);
      const hand = () => {
        try {
          onHead?.({ draft, plan: p, text });
        } catch (err) {
          console.warn("[pipeline] quick reel 1 listener failed", doc.id, errorDetail(err));
        }
      };
      // Alongside: handed over (to be saved and paid for) only once the notes have passed.
      if (!alongside) hand();
      else if (onHead) void checked.then((ok) => ok && !stop.signal.aborted && hand());
      // Only its first two reels are used: the full notes plan the rest.
      planning.abort();
    };
    // Pipeline flag one_shot_reel_one: reel 1 written straight from the quick notes, its writer deciding reels 1 and 2
    // (the quick plan's job) in the first fields it writes; the quick plan only if that header never comes.
    if (flags.one_shot_reel_one === true) {
      const wf = writerFlags(flags);
      const shot: { draft: ReelOneDraft | null } = { draft: null };
      shot.draft = startReelOne({ fileName: doc.file_name, text, plan: ONE_SHOT_BASIS, quick, partial: true, fromQuickNotes: true, oneShot: true, ...wf, voice: prevoiceFor(doc.id, () => shot.draft?.basis.plan.language, flags, alongside ? check : undefined), report: callTiming(doc.id, "call_write", { note: `reel=1 ahead=quick one_shot=1${fromLabel}${writerNote(wf)}` }) });
      const draft = shot.draft;
      // Stopped before its header was handed over: nothing else holds it.
      stop.signal.addEventListener("abort", () => head?.draft !== draft && draft.drop(), { once: true });
      const h = await Promise.race([draft.header ?? Promise.resolve(null), new Promise<null>((ok) => setTimeout(() => ok(null), ONE_SHOT_HEADER_MS))]);
      if (stop.signal.aborted) return;
      if (h) return begin(oneShotPlan(h), true, draft);
      draft.drop();
      logTiming(doc.id, "one_shot_missed", Date.now() - t2);
    }
    const plan = await planSpool(doc.file_name, text, { onProgress: (p) => begin(p, true), signal: planning.signal, report: plannerNote(flags) ? callTiming(doc.id, "call_plan_quick", { note: plannerNote(flags) }) : callTiming(doc.id, "call_plan_quick"), ...plannerFlags(flags) }).catch(() => null);
    if (plan) begin(plan, false);
  };
  run().catch((err) => {
    if (stop.signal.aborted) return;
    stage = "failed";
    console.warn("[pipeline] quick research for reel 1 skipped", doc.id, errorDetail(err));
  });
  return {
    async take() {
      taken = true;
      const h = head;
      if (!h) {
        stop.abort();
        return null;
      }
      // Its notes' check still running (alongside): waited for; failed, and the draft was dropped with the pass.
      return (await checked) ? h : null;
    },
    cancel() {
      stop.abort();
      if (!taken) head?.draft.drop();
    },
    claim() {
      taken = true;
    },
    state: () => stage,
    startedAt,
  };
}

type EarlyReelOne = {
  /** planSpool's onProgress (the plan so far, its kept reels in place). */
  onPlan(p: Plan): void;
  /**
   * early_reel_one "quick": reel 1 saved and paid for from the quick plan as soon as the quick pass has written it,
   * without waiting for the full research. Its notes stand in as the document's text until the full notes arrive.
   */
  fromQuick(h: QuickHead, claim: () => void): void;
  /** Saved from the quick plan (see fromQuick); waits for a save under way. */
  quickCommitted(): Promise<boolean>;
  /** The quick notes reel 1 was written from, for when the full research fails after it was saved from them. */
  quickText(): string | null;
  /** The run is failing: a save not yet under way never starts (a commit already saving still finishes). */
  abandon(): void;
  /**
   * True once reel 1 was paid for while the plan streamed in (or its funding said no), so this run now follows it
   * through; false when that didn't happen, and the plan is saved and paid for as usual. Waits for a save under way.
   */
  committed(): Promise<boolean>;
  /** The whole plan failed after reel 1 was paid for: the reels planned so far stand as the plan. */
  planSoFar(err: unknown): Plan;
  /** For planSpool: stops the plan once reel 1 is paid for and the job's time is running out (planSoFar takes over). */
  signal: AbortSignal;
  /** Save the rest of the plan beside reel 1, wait for reel 1, and settle the document. Never throws. */
  finish(plan: Plan): Promise<void>;
  /** Reels 1 and 2 as saved with reel 1 (for a plan sent again to keep), once it was paid for; else undefined. */
  keptReels(): KeptReels | undefined;
};

/**
 * Pipeline flag early_reel_one (a free account's typed topic). Its quick reel 1, and the voice made early for it, are
 * usually done well before the full plan of a long topic is (a 13-reel plan took 16 s after reel 1 was voiced). As soon
 * as the plan's title, type, language and first two reels have streamed in and the draft still fits them (draftMismatch,
 * as generateReel checks it), reels 1 and 2 are saved, reel 1 is paid for and made in this job, and the rest of the plan
 * joins them when it's done. Same draft, voice, plan and funding as without the flag; only the order changes.
 *
 * The document stays "planning" until the whole plan is saved: the client keeps polling for the rest of the reels, the
 * topic isn't offered for reuse half-planned (topic-reuse.ts only takes "scripting"/"ready"), and reel 1 finishing
 * doesn't settle it (settleDocument only moves "scripting"). Only when funding doesn't depend on the plan's reel count:
 * the free reel or owner test mode, never top-up credits (claim_credits is asked for every planned reel).
 */
function earlyReelOne(ctx: {
  documentId: string;
  doc: Pick<DocumentRow, "file_name" | "ip_hash" | "unlocked" | "test_mode">;
  ent: Awaited<ReturnType<typeof ownerEntitlement>>;
  plan_: PlanTier;
  /**
   * Pipeline flag early_reel_one_paid: funding that depends on the plan's reel count (a paid account, or a free one
   * with top-up credits) no longer stops reel 1 being saved early. Its reels known so far are paid for then, from those
   * credits (claim_credits: one each, capped at what's left), and the rest in finish() once the plan's reel count is
   * saved (claim_credits adds up to reel_count minus what the document already has, never past it).
   */
  paid?: boolean;
  text: string;
  /** processDocument's written-ahead reel 1 (handed to generateReel once paid for). */
  lead: { draft: ReelOneDraft | null };
  quick: boolean;
  looseQuick: boolean;
  planStart: number;
  /** Past this, reel 1 gets its own job as usual (HEAD_START_INLINE_MS) and nothing is saved early. */
  inlineUntil: number;
  deadline: number;
  /** Once reel 1 is paid for, the plan is stopped here (its reels so far kept), leaving time to save it in this job. */
  planCutoff: number;
  /**
   * content_check_alongside: the document text's content check (and its save), maybe still running. Nothing is saved or
   * paid for until it has passed; if it fails, nothing is.
   */
  checked?: Promise<unknown>;
  /**
   * early_reel_one_files: reel 1 came from the plan streaming in, not from reels the planner was told to keep. The rest
   * of the plan keeps the reel 2 saved with it (its outro promises that one), even if a plan sent again renamed it.
   */
  holdCommitted?: boolean;
}): EarlyReelOne {
  const db = adminClient();
  const { documentId, doc } = ctx;
  let attempt: Promise<boolean> | null = null;
  let funded = 0;
  // early_reel_one_paid: reel 1 paid for from count-based credits, so finish() pays for the rest of the plan.
  let fundedByCount = false;
  let saved: Plan | null = null;
  let reel: Promise<void> | null = null;
  let longest: Plan | null = null;
  let cut = false;
  // Only ever fires after the commit: a paid reel 1 must never be left in a "planning" document by a job that ran out.
  const stop = new AbortController();
  let cutoff: ReturnType<typeof setTimeout> | undefined;
  const skip = (why: string) => {
    logTiming(documentId, "early_skip", Date.now() - ctx.planStart, why);
    return false;
  };
  const rows = (reels: Plan["reels"]) => reels.map((r) => ({ document_id: documentId, index: r.index, title: r.title, hook: r.hook, section: r.section, status: "pending" as const }));

  let quick: { text: string } | null = null;
  let abandoned = false;
  const commit = async (p: Plan, fromQuick?: { draft: ReelOneDraft; text: string; claim: () => void }): Promise<boolean> => {
    if (Date.now() > ctx.inlineUntil) return skip("late");
    const draft = fromQuick?.draft ?? ctx.lead.draft;
    if (!draft) return skip("no_draft");
    // Whether funding depends on the plan's reel count (top-up credits): read while the draft is still being written
    // (it used to be read after it, one round trip on reel 1's wait). The same read and the same answer.
    const countFunded = doc.test_mode
      ? Promise.resolve(false)
      : ctx.ent.tier !== "free" || doc.unlocked
        ? Promise.resolve(true)
        : topupBalance(ctx.ent.subject).then((n) => n > 0, () => true);
    // Written from the quick notes a few seconds ago, normally; a draft that failed is written again the usual way.
    const written = await draft.result;
    const w0 = Date.now();
    if (!("script" in written)) return skip("draft_failed");
    const unfit = draftMismatch(draft, { fileName: doc.file_name, text: ctx.text, plan: p, quick: ctx.quick }, { looseQuick: ctx.looseQuick });
    if (unfit.length) return skip(`unfit=${unfit.join("+")}`);
    // early_reel_one_paid: funded by count, from the account's own credits (top-up included), instead of skipped.
    const byCount = await countFunded;
    if (byCount && !ctx.paid) return skip("count_funding");
    if (!fromQuick && ctx.lead.draft !== draft) return skip("dropped");
    // The text's content check, if it's still running (content_check_alongside): nothing is saved before it passes.
    if (ctx.checked && !(await passed(ctx.checked))) return skip("check");
    // The run failed while the draft was finishing: nothing is saved or paid for under a failed document.
    if (abandoned) return skip("abandoned");
    // Reels 1 and 2 (the outro promises reel 2), never overwriting a row already there (a re-run keeps its reel 1).
    // The rows it inserts come back, so reel 1's id needn't be read again below.
    const insert = () => db.from("reels").upsert(rows(p.reels.slice(0, 2)), { onConflict: "document_id,index", ignoreDuplicates: true }).select("id,index");
    // savePlanAndFund's details, but the status stays "planning" and reel_count waits for the whole plan. From the quick
    // plan, the document is "planning" from here (its full research still running) and the quick notes reel 1 was
    // written from are its text until the full notes replace them (reel 1's own run reads the document's text).
    const details = () =>
      db
        .from("documents")
        .update({ title: plainTitle(p.title) || null, doc_type: p.doc_type, sensitive: p.sensitive, language: p.language?.trim().slice(0, 40) || null, priority: ctx.plan_.priority, long_reels: ctx.plan_.longReels, watermark: ctx.plan_.watermark && !doc.unlocked, ...(fromQuick ? { status: "planning", extracted_text: fromQuick.text } : {}) })
        .eq("id", documentId);
    // A file's plan (not the quick notes): the two saves at once, one round trip less. Its details are what the whole
    // plan's save writes anyway, so one landing without the other changes nothing. From the quick plan they stay in turn
    // (its document becomes "planning" with the quick notes only once its reels are saved).
    let inserted: { id: string; index: number }[] | null = null;
    if (fromQuick) {
      const { data, error: insErr } = await insert();
      if (insErr) return skip("save_failed");
      inserted = data;
      const { error: docErr } = await details();
      if (docErr) return skip("save_failed");
    } else {
      const [{ data, error: insErr }, { error: docErr }] = await Promise.all([insert(), details()]);
      if (insErr || docErr) return skip("save_failed");
      inserted = data;
    }
    const saveMs = Date.now() - w0;
    try {
      // A free account with no top-up credits (checked above): its balance isn't read again.
      funded = doc.test_mode ? 1 : await fundPlannedDocument(documentId, ctx.ent, p.reels.length, doc.ip_hash, { noTopup: !byCount });
      fundedByCount = byCount;
    } catch (err) {
      console.error("[pipeline] paying for an early reel 1 failed, waiting for the whole plan", documentId, err);
      return skip("fund_failed");
    }
    // Paid for (or refused): from here on this run follows reel 1 through, whatever the plan does next.
    saved = p;
    if (fromQuick) {
      quick = { text: fromQuick.text };
      fromQuick.claim();
    }
    cutoff = setTimeout(() => stop.abort(), Math.max(0, ctx.planCutoff - Date.now()));
    if (doc.test_mode) await db.from("documents").update({ credit_reels: 1, unlocked: false }).eq("id", documentId);
    ctx.lead.draft = null;
    // Reel 1's row as just inserted, or (already there: a re-run) read.
    const firstId = inserted?.find((r) => r.index === 1)?.id;
    const { data: first } = funded > 0 ? (firstId ? { data: { id: firstId } } : await db.from("reels").select("id").eq("document_id", documentId).eq("index", 1).maybeSingle<{ id: string }>()) : { data: null };
    if (first) reel = generateReel(first.id, { draft, deadline: ctx.deadline }).catch((err) => console.error("[pipeline] early reel 1 failed", documentId, err));
    else draft.drop();
    logTiming(documentId, "early_commit", Date.now() - ctx.planStart, `funded=${funded} reels=${p.reels.length}${fromQuick ? " from=quick" : ctx.holdCommitted ? " from=stream" : ""} after_draft=${Date.now() - w0}ms save=${saveMs}ms`);
    return true;
  };

  return {
    onPlan(p) {
      if (!longest || p.reels.length >= longest.reels.length) longest = p;
      if (attempt || p.reels.length < 2) return;
      attempt = commit(p).catch((err) => {
        console.error("[pipeline] saving reel 1 early failed, waiting for the whole plan", documentId, err);
        return false;
      });
    },
    fromQuick(h, claim) {
      if (attempt) return;
      const tried: Promise<boolean> = commit(h.plan, { draft: h.draft, text: h.text, claim }).catch((err) => {
        console.error("[pipeline] saving reel 1 from the quick plan failed, waiting for the full plan", documentId, err);
        return false;
      });
      // Not saved (late, not free-reel funding, a failed save): the full plan's first entries get their own try.
      const chained: Promise<boolean> = tried.then((ok) => {
        if (!ok && attempt === chained) attempt = null;
        return ok;
      });
      attempt = chained;
    },
    quickCommitted: async () => Boolean(await (attempt ?? Promise.resolve(false))) && quick !== null,
    quickText: () => quick?.text ?? null,
    abandon() {
      abandoned = true;
    },
    committed: () => attempt ?? Promise.resolve(false),
    signal: stop.signal,
    planSoFar(err) {
      clearTimeout(cutoff);
      console.warn("[pipeline] the plan failed after reel 1 was saved early: keeping the reels planned so far", documentId, errorDetail(err));
      cut = true;
      const p = (longest ?? saved) as Plan;
      logTiming(documentId, "plan_cut_short", Date.now() - ctx.planStart, `reels=${p.reels.length}`);
      return p;
    },
    keptReels() {
      const [first, next] = saved?.reels ?? [];
      if (!saved || !first) return undefined;
      return { language: saved.language, first: { title: first.title, hook: first.hook, section: first.section }, ...(next ? { next: { title: next.title, hook: next.hook } } : {}) };
    },
    async finish(plan) {
      clearTimeout(cutoff);
      if (ctx.holdCommitted && saved) {
        const held = holdReelTwo(plan, saved);
        // Reel 1 and 2 are kept word for word by a plan sent again (keptReels), so this should never be logged.
        const firstMoved = plan.reels[0]?.title !== saved.reels[0]?.title;
        if (held !== plan || firstMoved) logTiming(documentId, "early_plan_changed", Date.now() - ctx.planStart, `${firstMoved ? "reel=1 " : ""}${held !== plan ? "reel=2" : ""}`.trim());
        plan = held;
      }
      try {
        // Reel 1 is saved (and maybe being made right now): only the reels after it are written.
        const stored = await withRetry(async () => {
          const { error } = await db.from("reels").upsert(rows(plan.reels.filter((r) => r.index > 1)), { onConflict: "document_id,index" });
          if (error) throw error;
        }).then(() => true, (err) => {
          console.error("[pipeline] saving the rest of the plan failed: keeping reels 1 and 2", documentId, err);
          return false;
        });
        const count = stored ? plan.reels.length : Math.min(2, plan.reels.length);
        if (saved && (saved.doc_type !== plan.doc_type || Boolean(saved.sensitive) !== Boolean(plan.sensitive))) logTiming(documentId, "early_header_changed", Date.now() - ctx.planStart);
        // Out of "planning" for sure (a document left there would be re-processed by the self-healer).
        await withRetry(async () => {
          const { error } = await db
            .from("documents")
            .update({
              title: plainTitle(plan.title) || null,
              doc_type: plan.doc_type,
              sensitive: plan.sensitive,
              reel_count: count,
              status: funded > 0 ? "scripting" : "ready",
              // A plan cut short is this document's only: never handed on to someone else who types the topic.
              ...(cut || !stored ? { prompt_key: null, topic_key: null } : {}),
            })
            .eq("id", documentId);
          if (error) throw error;
        }).catch((err) => console.error("[pipeline] settling the plan after an early reel 1 failed (the self-healer finishes it)", documentId, err));
        // early_reel_one_paid: the reels after the ones paid for early, now that reel_count is saved (claim_credits caps
        // it at reel_count minus what this document already has, so nothing is paid twice), before any is queued.
        if (fundedByCount && funded > 0) {
          const more = await fundPlannedDocument(documentId, ctx.ent, count, doc.ip_hash).catch((err) => {
            console.error("[pipeline] paying for the rest of an early paid plan failed", documentId, err);
            return 0;
          });
          funded += more;
          // More reels paid for early than the plan ended with (never expected: a plan has at least the 2 it streamed):
          // the extra ones are refunded (refund_reel_credit, once per reel) instead of being paid for and never shown.
          const extra = overClaimedReels(funded, count);
          if (extra.length) {
            const { data: rowsOver } = await db.from("reels").select("id,index").eq("document_id", documentId).in("index", extra);
            for (const r of (rowsOver ?? []) as { id: string; index: number }[]) await refundReel(r.id);
            funded = Math.min(funded, count);
            logTiming(documentId, "early_paid_refund", Date.now() - ctx.planStart, `refunded=${rowsOver?.length ?? 0} reels=${count}`);
          }
          if (!ctx.plan_.watermark) await db.from("documents").update({ paid_reels: Math.min(funded, 32767) }).eq("id", documentId).then(() => undefined, () => undefined);
          logTiming(documentId, "early_paid_rest", Date.now() - ctx.planStart, `funded=${funded} reels=${count}`);
        }
        await reel;
        // Reel 1's own run couldn't settle the document while it was "planning": done here, as runReel would.
        if (funded > 0 && !(await settleDocument(documentId))) await queueRemainingReels(documentId, { pendingOnly: true });
      } catch (err) {
        console.error("[pipeline] finishing after an early reel 1 failed", documentId, err);
      }
    },
  };
}

/**
 * early_reel_one_files: the finished plan with the reel 2 that was saved beside reel 1 (title and hook, as the planner's
 * own kept reels are), when a plan sent again changed it. Reel 1's row is never rewritten after it's saved. The same
 * plan object when nothing differs.
 */
/**
 * early_reel_one_paid: the reel indexes paid for early beyond the plan's final reel count (refunded in finish()).
 * Empty in every normal case (a plan keeps at least the 2 reels it streamed before reel 1 was paid for).
 */
export function overClaimedReels(funded: number, count: number): number[] {
  const out: number[] = [];
  for (let i = Math.max(count, 0) + 1; i <= funded; i++) out.push(i);
  return out;
}

function holdReelTwo(plan: Plan, saved: Plan): Plan {
  const want = saved.reels[1];
  const got = plan.reels[1];
  if (!want || !got || (got.title === want.title && got.hook === want.hook)) return plan;
  const reels = [...plan.reels];
  reels[1] = { ...got, title: want.title, hook: want.hook };
  return { ...plan, reels };
}

/**
 * `opts.inline`: started in the request that started the document (pipeline flag inline_process_start), not a job of its
 * own. `opts.ready` (inline only): that request is still saving a typed topic's cleaned-up title and reuse keys; waited
 * for before they're first read (the reuse lookup), so the download and the typed text's content check run meanwhile.
 */
export async function processDocument(documentId: string, opts: { inline?: boolean; ready?: Promise<unknown> } = {}) {
  const processStart = Date.now();
  const db = adminClient();
  const { data: doc } = await db
    .from("documents")
    .update({ status: "extracting", error: null })
    .eq("id", documentId)
    .in("status", ["uploaded", "failed"])
    .eq("no_retry", false)
    .select("id,user_id,ip_hash,file_name,file_path,unlocked,test_mode,process_attempts,created_at")
    .maybeSingle<Pick<DocumentRow, "id" | "user_id" | "ip_hash" | "file_name" | "file_path" | "unlocked" | "test_mode" | "process_attempts" | "created_at">>();
  if (!doc) return; // already being processed (or can't be: see no_retry)
  // Every start reads the file again (OCR, research and planning are paid per run). A document that keeps dying
  // part way (the job timing out on a huge scan, say) used to be reset and re-run by the self-healer forever.
  const runs = (doc.process_attempts ?? 0) + 1;
  if (runs > MAX_PROCESS_ATTEMPTS) {
    await db.from("documents").update({ status: "failed", error: "This one took too long to make. Try a shorter document.", no_retry: true }).eq("id", documentId);
    return;
  }
  // From the document's row to this job starting: the upload (a file), the start request, the job's dispatch and spin-up.
  // Unmeasured before; it was 2-13 s of every reel 1's wait (worked out from the other stages' rows).
  const createdMs = Date.parse(doc.created_at);
  if (Number.isFinite(createdMs)) logTiming(documentId, "start", processStart - createdMs, `runs=${runs}${opts.inline ? " inline=1" : ""}`);
  // The file's download, the attempt count, the switches and the owner's tier don't depend on each other: started
  // together instead of one round trip after another. The same steps and the same failures as before (the tier and the
  // download are still awaited inside the try below, where a failure was always handled).
  // The file's reader loaded while it downloads (a typed topic's ".prompt" file needs none), and the connection to the
  // model API opened for the first call that follows (the reading, the content check, the research or the writer).
  void warmReader(doc.file_name);
  warmWriter();
  const downloadStart = Date.now();
  const downloading = withRetry(async () => {
    const { data, error } = await db.storage.from("documents").download(doc.file_path!);
    if (error) throw error;
    return data;
  }).catch((err: unknown) => downloadFailure(err));
  const entitled = ownerEntitlement(doc);
  entitled.catch(() => undefined);
  const [, flags] = await Promise.all([db.from("documents").update({ process_attempts: runs }).eq("id", documentId), pipelineFlags()]);

  // Reel 1 written ahead (from the plan's first entries, or a typed topic's quick research): dropped on any failure.
  const lead: { draft: ReelOneDraft | null; quick: QuickStart | null } = { draft: null, quick: null };
  // Reel 1 saved and paid for before the whole plan (early_reel_one): a failure after that keeps what's planned.
  let anyEarly: EarlyReelOne | null = null;
  // The text's content check and save (content_check_alongside: still running while the plan is made).
  let ready: Promise<void> | null = null;
  try {
    // The owner's tier sets the page limit, and is frozen onto the document at plan time.
    const ent = await entitled;
    const plan_ = PLANS[ent.tier];
    // Reel 1's `quick` as generateReel will work it out from the saved document (a free account's short reel 1).
    const quickFirst = Boolean(plan_.watermark && !doc.unlocked && !plan_.longReels);
    // A file's read is timed from its download, as before.
    let t0 = downloadStart;
    const file = await downloading;
    if (file instanceof Error) throw file;
    if (!file) throw new ExtractionError("We couldn't read the uploaded file. Try uploading it again.");
    const fromPrompt = isPromptDocument(doc.file_path);
    // Content rules first: a typed topic or paste is checked before it's researched; a file once its text is read.
    // Nothing that breaks them goes on to research, the writer or the voice service.
    const typed = fromPrompt ? await file.text() : null;
    if (typed !== null) {
      t0 = Date.now();
      await enforceContentRules(typed, doc);
      logTiming(documentId, "check", Date.now() - t0, "typed");
    }
    // The same topic typed before: hand over the reels already made for it instead of researching and writing again.
    if (typed !== null && !isPastedDocument(tidyPrompt(typed))) {
      // Its reuse keys (and title) as the upload saves them: the lookup reads them (never rejects).
      if (opts.ready) {
        const w0 = Date.now();
        await opts.ready;
        logTiming(documentId, "keys_wait", Date.now() - w0);
      }
      const reused = await reuseEarlierTopic(documentId, doc, ent, plan_, typed).catch((err) => {
        // Past the point of copying (the reels are saved, maybe paid for): fail like any other run, never start over.
        if ((err as { committed?: boolean })?.committed) throw err;
        console.error("[pipeline] reusing an earlier topic failed, making it fresh", documentId, err);
        return false;
      });
      if (reused) return;
    }
    // A free account's typed topic (not a pasted document): reel 1 from a quick research pass, alongside the full one.
    const topic = typed !== null ? tidyPrompt(typed) : null;
    // Assigned in a callback too (scan_first_pages), so never narrowed to null below.
    let quickEarly = null as EarlyReelOne | null;
    if (topic !== null && quickFirst && !isPastedDocument(topic)) {
      // early_reel_one "quick": reel 1 is saved from the quick plan as soon as the quick pass has written it, while the
      // full research is still running.
      if (flags.early_reel_one === "quick") {
        quickEarly = earlyReelOne({ documentId, doc, ent, plan_, ...(flags.early_reel_one_paid === true ? { paid: true } : {}), text: "", lead, quick: quickFirst, looseQuick: flags.quick_draft_loose_fit === true, planStart: processStart, inlineUntil: processStart + HEAD_START_INLINE_MS, deadline: processStart + REEL_BUDGET_MS, planCutoff: processStart + PLAN_CUTOFF_MS });
        anyEarly = quickEarly;
      }
      const qe = quickEarly;
      lead.quick = quickFirstReel({ request: topic }, doc, flags, qe ? (h) => qe.fromQuick(h, () => lead.quick?.claim()) : undefined);
    }
    // The full research failing (or its notes breaking the content rules) after reel 1 was saved from the quick notes:
    // those notes, already checked, stand in for it rather than failing a document whose reel 1 is playing.
    const quickNotes = async (err: unknown) => {
      const q = quickEarly && (await quickEarly.quickCommitted()) ? quickEarly.quickText() : null;
      if (q === null) throw err;
      console.warn("[pipeline] the full research failed after reel 1 was saved from the quick notes: using those", documentId, errorDetail(err));
      logTiming(documentId, "research_quick_kept", Date.now() - processStart);
      return { text: q, pageCount: null, wordCount: q.split(/\s+/).filter(Boolean).length, truncated: false, method: "text" as const, researched: false, quickKept: true };
    };
    const researchModel = researchModelFrom(flags);
    const ocrModel = modelFor(flags.ocr_model, "") || undefined;
    // A file's read is timed from its download; a typed topic's research from here.
    if (typed !== null) t0 = Date.now();
    // Pipeline flag scan_first_pages: a long scan's opening pages are read first and reel 1 is made from them (the quick
    // pass a typed topic gets, with those pages as its notes), while the rest of the file is read; the plan for the
    // other reels waits for the whole text, keeping reel 1 and the reel 2 it promises.
    const firstPages = typed === null ? scanFirstPagesFrom(flags) : null;
    let firstAt: number | null = null;
    const readStart = t0;
    const onFirst = (fp: FirstPages) => {
      firstAt = Date.now();
      logTiming(documentId, "extract", firstAt - readStart, `method=ocr first_pages=${fp.pages} of=${fp.pageCount} words=${fp.wordCount}${fp.encrypted ? " scan_encrypted=1" : ""}`);
      // The free trial turns this file down once it's read (below): nothing is started for it.
      if (ent.trialing && fp.pageCount > TRIAL.maxPages) return;
      if (fp.wordCount < 120) return logTiming(documentId, "first_pages_thin", 0, `words=${fp.wordCount}`);
      // early_reel_one "quick": reel 1 saved and paid for as soon as it's written (the free reel or owner test mode only:
      // earlyReelOne turns anything else down), while the rest of the file is still being read.
      if (quickFirst && flags.early_reel_one === "quick") {
        quickEarly = earlyReelOne({ documentId, doc, ent, plan_, ...(flags.early_reel_one_paid === true ? { paid: true } : {}), text: "", lead, quick: quickFirst, looseQuick: flags.quick_draft_loose_fit === true, planStart: processStart, inlineUntil: processStart + HEAD_START_INLINE_MS, deadline: processStart + REEL_BUDGET_MS, planCutoff: processStart + PLAN_CUTOFF_MS });
        anyEarly = quickEarly;
      }
      const qe = quickEarly;
      lead.quick = quickFirstReel({ notes: openingPagesNotes(fp), label: "pages" }, doc, flags, qe ? (h) => qe.fromQuick(h, () => lead.quick?.claim()) : undefined, { quick: quickFirst });
    };
    let extracted = typed !== null
      ? await promptSource(typed, maxWordsFor(ent.tier), { ...(researchModel ? { model: researchModel } : {}), report: callTiming(documentId, "call_research") }).catch(quickNotes)
      : await extractDocument(Buffer.from(await file.arrayBuffer()), doc.file_name, {
          maxPages: plan_.maxPages,
          maxWords: maxWordsFor(ent.tier),
          ...(ocrModel ? { ocrModel } : {}),
          ...(flags.ocr_no_thinking === true ? { ocrNoThinking: true } : {}),
          onOcr: callTiming(documentId, "call_ocr", flags.ocr_no_thinking === true ? { note: "nothink=1" } : {}),
          ...(firstPages
            ? {
                scanFirst: {
                  ...firstPages,
                  onFirst,
                  onRest: callTiming(documentId, "call_ocr_rest", flags.ocr_no_thinking === true ? { note: "nothink=1" } : {}),
                  onDone: (r: { ms: number; pages: number; parts: number }) => logTiming(documentId, "ocr_rest", Date.now() - readStart, `pages=${r.pages} parts=${r.parts} read=${r.ms}ms`),
                },
              }
            : {}),
        });
    // The free trial turns long documents down (owner's call, Dec 8 2026): Ultra's 1,000 pages are for paying accounts.
    if (ent.trialing && typed === null && (extracted.pageCount ?? 0) > TRIAL.maxPages) throw new ExtractionError(TRIAL_PAGES_MESSAGE);
    const researched = "researched" in extracted && extracted.researched;
    // A scan read in parts logged "extract" when its opening pages were in (reel 1's wait), and ocr_rest for the rest.
    if (firstAt === null) logTiming(documentId, researched ? "research" : "extract", Date.now() - t0, `${extracted.method ? `method=${extracted.method}` : ""}${"scanEncrypted" in extracted && extracted.scanEncrypted ? ` scan_encrypted=${extracted.scanEncrypted}` : ""}`.trim());
    // Postgres refuses text with NUL characters or broken surrogate pairs (PDFs are full of them). The save failed
    // silently, planning carried on, and every reel then failed with "document text missing".
    const saveText = async (text: string) => {
      const { error: textErr } = await db
        .from("documents")
        .update({
          status: "planning",
          extracted_text: text,
          word_count: extracted.wordCount,
          page_count: extracted.pageCount,
          truncated: extracted.truncated,
        })
        .eq("id", documentId);
      if (textErr) throw new Error(`couldn't save the document text: ${textErr.message}`);
    };
    // Pipeline flag content_check_alongside: a file's text (or a typed topic's full notes) is checked while the plan
    // and reel 1 are made from it, instead of before. Not when reel 1 may already be saved from the quick notes
    // (early_reel_one "quick"): a block there means carrying on from those notes instead, which needs the verdict first.
    const alongside = flags.content_check_alongside === true && (typed === null || (researched && !quickEarly));
    // A blocked text stops the plan and reel 1's draft.
    const blocked = new AbortController();
    let text: string;
    t0 = Date.now();
    if (alongside) {
      text = cleanText(extracted.text);
      const checkStart = t0;
      const checkedText = text;
      // Same check, same strike as below; the text is saved (status "planning") once it has passed. Every step that
      // saves, shows, pays for or voices anything waits for this.
      ready = enforceContentRules(extracted.text, doc, typed === null ? {} : { strike: false }).then(() => {
        logTiming(documentId, "check", Date.now() - checkStart, "alongside=1");
        return saveText(checkedText);
      });
      ready.catch(() => blocked.abort());
    } else {
      if (typed === null) await enforceContentRules(extracted.text, doc);
      // A researched topic: the notes came from the web, not from the user, and go to the writer and the voice, so they
      // are checked too (without a strike: the user only typed the topic, which passed above).
      else if (researched) await enforceContentRules(extracted.text, doc, { strike: false }).catch(async (err) => (extracted = await quickNotes(err)));
      logTiming(documentId, "check", Date.now() - t0);
      text = cleanText(extracted.text);
      await saveText(text);
      ready = Promise.resolve();
    }
    const checked = ready;

    // Reel 1 starts as soon as the plan's first two entries are in (its outro teases reel 2), not when the whole plan
    // is: same plan, same reel 1. generateReel only adopts it if the saved plan's reels 1 and 2 match it.
    // At most one draft from the streaming plan. Only matters once reel 1 is saved early from it (early_reel_one_files):
    // that hands the draft on (lead.draft goes back to null), and a plan sent again must not write and voice another.
    let streamedDraft = false;
    const streamFirst = (p: Plan) => {
      if (lead.draft || streamedDraft || p.reels.length < 2 || blocked.signal.aborted) return;
      streamedDraft = true;
      const wf = writerFlags(flags);
      lead.draft = startReelOne({ fileName: doc.file_name, text, plan: p, quick: quickFirst, partial: true, ...wf, voice: prevoiceFor(documentId, p.language, flags, alongside ? checked : undefined), report: callTiming(documentId, "call_write", { note: `reel=1 ahead=plan${writerNote(wf)}` }) });
      logTiming(documentId, "plan_first", Date.now() - t0, `reels=${p.reels.length}`);
    };
    // A typed topic's reel 1 already written from the quick research (if it's ready by now): the plan keeps it.
    const head = (await lead.quick?.take()) ?? null;
    // Already saved from the quick plan and being made (early_reel_one "quick"): the draft is in use, never adopted again.
    const savedQuick = quickEarly ? await quickEarly.quickCommitted() : false;
    if (head && !savedQuick) lead.draft = head.draft;
    // The quick pass hadn't written reel 1 by now (still going, too thin, failed): reel 1 waits for the full plan.
    else if (!head && lead.quick) logTiming(documentId, "quick_missed", Date.now() - lead.quick.startedAt, `state=${lead.quick.state()}`);
    // A scan's opening pages whose reel 1 wasn't saved early: that pass is over, and the file goes on as any file does
    // (early_reel_one_files can still save reel 1 from the plan as it streams in).
    if (typed === null && quickEarly && !savedQuick && !head) {
      quickEarly = null;
      anyEarly = null;
    }
    let kept = Boolean(head);
    t0 = Date.now();
    const report = plannerNote(flags) ? callTiming(documentId, "call_plan", { note: plannerNote(flags) }) : callTiming(documentId, "call_plan");
    // Pipeline flag plan_retry_keeps_reel_one: a plan sent back for its reel count keeps the reels 1 and 2 reel 1 is
    // being written from.
    const planner = { ...plannerFlags(flags), ...(flags.plan_retry_keeps_reel_one === true ? { keepOnRetry: true } : {}) };
    // Pipeline flag early_reel_one_files: reel 1 written ahead from the streaming plan (a file, a paste, or a typed topic
    // whose quick pass missed) is saved, paid for and made as soon as its script is written, while the rest of the plan
    // streams in, instead of once the whole plan is saved. Only for the free reel or owner test mode (funding that doesn't
    // depend on the plan's reel count; a free account with top-up credits is turned down inside, as early_reel_one is).
    // Pipeline flag early_reel_one_paid: a paid account's reel 1 too (see earlyReelOne's ctx.paid).
    const paidEarly = flags.early_reel_one_paid === true && ent.tier !== "free" && !doc.unlocked && !doc.test_mode;
    const fromStream =
      !head && !quickEarly && flags.early_reel_one_files === true && ((quickFirst && (doc.test_mode || (ent.tier === "free" && !doc.unlocked))) || paidEarly)
        ? earlyReelOne({ documentId, doc, ent, plan_, ...(paidEarly ? { paid: true } : {}), text, lead, quick: quickFirst, looseQuick: false, planStart: t0, inlineUntil: processStart + HEAD_START_INLINE_MS, deadline: processStart + REEL_BUDGET_MS, planCutoff: processStart + PLAN_CUTOFF_MS, holdCommitted: true, ...(alongside ? { checked } : {}) })
        : null;
    // Pipeline flag early_reel_one: the kept reel 1 is saved and paid for once the plan's first two entries are in.
    const early = quickEarly ?? (head && quickFirst && (flags.early_reel_one === true || flags.early_reel_one === "quick")
      ? earlyReelOne({ documentId, doc, ent, plan_, text, lead, quick: quickFirst, looseQuick: flags.quick_draft_loose_fit === true, planStart: t0, inlineUntil: processStart + HEAD_START_INLINE_MS, deadline: processStart + REEL_BUDGET_MS, planCutoff: processStart + PLAN_CUTOFF_MS, ...(alongside ? { checked } : {}) })
      : null) ?? fromStream;
    anyEarly = early;
    // Pipeline flag one_shot_reel_one: reel 1 written straight from the text, its writer deciding reels 1 and 2 in the
    // first fields it writes, and the plan made around those two (kept word for word, with the document type and
    // sensitivity) instead of reel 1 waiting for the plan's first entries. Only where reel 1 is then saved early
    // (early_reel_one_files); if the header doesn't come in time, it's dropped and planning goes on as usual.
    let shotKeep: KeptReels | null = null;
    // Not for a paid account's reel 1 (early_reel_one_paid): it's a full-length reel, which the one-shot writer doesn't write.
    if (fromStream && !paidEarly && flags.one_shot_reel_one === true && !blocked.signal.aborted) {
      const wf = writerFlags(flags);
      const shot: { draft: ReelOneDraft | null } = { draft: null };
      // Pipeline flag text_first_words: a long text's reel 1 written from its opening words (the plan and later reels
      // read it all). Written from notes, not the saved text, so generateReel doesn't compare the two (fromQuickNotes).
      const firstWords = textFirstWordsFrom(flags.text_first_words);
      const opening = firstWords ? openingWords(text, firstWords) : null;
      const shotText = opening ? openingWordsNotes(opening) : text;
      const firstNote = opening ? ` first_words=${opening.words}/${opening.total}` : "";
      shot.draft = startReelOne({ fileName: doc.file_name, text: shotText, plan: ONE_SHOT_BASIS, quick: quickFirst, partial: true, oneShot: true, ...(opening ? { fromQuickNotes: true } : {}), ...wf, voice: prevoiceFor(documentId, () => shot.draft?.basis.plan.language, flags, alongside ? checked : undefined), report: callTiming(documentId, "call_write", { note: `reel=1 ahead=one_shot${firstNote}${writerNote(wf)}` }) });
      const draft = shot.draft;
      const h = await Promise.race([draft.header ?? Promise.resolve(null), new Promise<null>((ok) => setTimeout(() => ok(null), ONE_SHOT_HEADER_MS))]);
      if (h && !blocked.signal.aborted) {
        lead.draft = draft;
        // The plan's entries never start another draft.
        streamedDraft = true;
        shotKeep = { language: h.language, first: h.reel, next: { title: h.next.title, hook: h.next.hook }, header: { doc_type: h.doc_type, sensitive: h.sensitive } };
        logTiming(documentId, "one_shot_header", Date.now() - t0);
      } else {
        draft.drop();
        logTiming(documentId, "one_shot_missed", Date.now() - t0);
      }
      t0 = Date.now();
    }
    // The plan, while the content check may still be running (alongside): a blocked text stops it, and the block is
    // what's thrown (afterCheck), exactly as when the check ran first.
    const planning = head
      ? withRetry(() => planSpool(doc.file_name, text, { keep: head.keep, report, ...planner, ...(early ? { onProgress: early.onPlan } : {}), signal: early ? AbortSignal.any([early.signal, blocked.signal]) : blocked.signal }), 2).catch(async (err) => {
          // Blocked: never planned again.
          if (blocked.signal.aborted) throw err;
          // Reel 1 is already saved and paid for (early_reel_one): the reels planned so far are kept, never re-planned.
          if (early && (await early.committed())) return early.planSoFar(err);
          // Stopped at a spend limit: planning afresh would be refused the same way.
          if (spendLimitError(err)) throw err;
          // The plan wouldn't keep that reel 1: plan afresh, and reel 1 is written from the full notes.
          console.warn("[pipeline] the plan couldn't keep the quick reel 1, planning afresh", documentId, errorDetail(err));
          logTiming(documentId, "plan_keep_failed", Date.now() - t0);
          head.draft.drop();
          lead.draft = null;
          kept = false;
          return withRetry(() => planSpool(doc.file_name, text, { onProgress: streamFirst, report, ...planner, signal: blocked.signal }), 2);
        })
      : fromStream
        ? withRetry(() => {
            // A plan sent again after reel 1 was saved early keeps that reel 1 and the reel 2 its outro promises; a one-shot
            // reel 1 (one_shot_reel_one) is kept from the first request, with the document type and sensitivity.
            const saved = fromStream.keptReels();
            const keep = shotKeep ? { ...(saved ?? shotKeep), header: shotKeep.header } : saved;
            return planSpool(doc.file_name, text, {
              // Each streamed entry starts reel 1's draft (as before), then offers reel 1 to be saved early.
              onProgress: (p) => {
                streamFirst(p);
                fromStream.onPlan(p);
              },
              report,
              ...planner,
              ...(keep ? { keep } : {}),
              signal: AbortSignal.any([fromStream.signal, blocked.signal]),
            });
          }, 2).catch(async (err) => {
            if (blocked.signal.aborted) throw err;
            // Reel 1 is already saved and paid for: the reels planned so far are kept, never re-planned (as early_reel_one).
            if (await fromStream.committed()) return fromStream.planSoFar(err);
            throw err;
          })
        : withRetry(() => planSpool(doc.file_name, text, { onProgress: streamFirst, report, ...planner, signal: blocked.signal }), 2);
    const plan = await afterCheck(checked, planning);
    const planMs = Date.now() - t0;
    const earlyDone = early ? await early.committed() : false;
    logTiming(documentId, "plan", planMs, `reels=${plan.reels.length}${kept ? " kept=quick-reel-1" : ""}${shotKeep ? " kept=one-shot" : ""}${earlyDone ? " early=1" : ""}`);
    // Reel 1 was saved and paid for while the plan streamed in: the rest of the plan joins it, and the document settles.
    if (early && earlyDone) {
      await early.finish(plan);
      return;
    }

    const { data: reels, error: insErr } = await db
      .from("reels")
      .upsert(
        plan.reels.map((r) => ({
          document_id: documentId,
          index: r.index,
          title: r.title,
          hook: r.hook,
          section: r.section,
          status: "pending",
        })),
        { onConflict: "document_id,index" },
      )
      .select("id,index");
    if (insErr || !reels) throw insErr ?? new Error("failed to save plan");

    const funded = await savePlanAndFund(documentId, doc, ent, plan_, { ...plan, count: plan.reels.length });
    if (funded === 0) {
      lead.draft?.drop();
      return;
    }

    // Reel 1 first, right here in this job (no second invocation to spin up: the first reel is what the user is
    // waiting on); it queues the rest once its script is written (so they reuse the warm prompt cache).
    // Research can take a minute; if it did, give reel 1 its own job so it gets a full time budget.
    const first = reels.find((r) => r.index === 1);
    const elapsed = Date.now() - processStart;
    const draft = lead.draft;
    lead.draft = null;
    // Written ahead: finish it here, inside this job's own time limit (it's already written, or nearly).
    if (first && draft && elapsed <= HEAD_START_INLINE_MS) await generateReel(first.id, { draft, deadline: processStart + REEL_BUDGET_MS });
    else {
      draft?.drop();
      if (first && elapsed > 60_000) await dispatch({ name: "reel", reelId: first.id });
      // With this job's deadline: on its own budget (285 s from its start) the video could run past this job's end.
      else if (first) await generateReel(first.id, { deadline: processStart + REEL_BUDGET_MS });
    }
  } catch (err) {
    // A content check still running alongside (content_check_alongside) finishes first: its text save must never land
    // after the document is marked failed below.
    await ready?.catch(() => undefined);
    // Reel 1 already saved and paid for (early_reel_one), maybe playing: never fail the document under it. The reels
    // planned so far stand (the quick plan's two at least), and it settles as an early run's plan does.
    // First: a save that hasn't started yet never will (the quick pass could finish reel 1 under the failure).
    anyEarly?.abandon();
    if (anyEarly && (await anyEarly.committed().catch(() => false))) {
      console.error("[pipeline] processDocument failed after reel 1 was saved early: keeping what's planned", documentId, err);
      lead.quick?.cancel();
      await anyEarly.finish(anyEarly.planSoFar(err));
      return;
    }
    lead.quick?.cancel();
    lead.draft?.drop();
    console.error("[pipeline] processDocument failed", documentId, err);
    // An unreadable file or one that broke the content rules fails the same way every time: retrying it would only
    // pay for the same OCR and moderation again, so it's marked as done for good.
    const final = err instanceof ExtractionError;
    const { error: failErr } = await db.from("documents").update({ status: "failed", error: friendlyError(err), error_detail: errorDetail(err), ...(final ? { no_retry: true } : {}) }).eq("id", documentId);
    if (failErr) console.error("[pipeline] marking the document failed failed: it stays where it was until the healer looks", documentId, failErr);
    // The file couldn't be read, so nothing was made: don't let it count as the free document.
    if (final && !(err instanceof ContentBlockedError) && doc.user_id) await refundUnreadableUpload(documentId, doc.user_id).catch(() => {});
    // A server-side failure (not an unreadable file): tell the owner if uploads are now failing in a row.
    if (!(err instanceof ExtractionError) && !doc.test_mode) await alertOnFailureStreak(documentId).catch((e) => console.error("[pipeline] failure alert failed", e));
  } finally {
    await flushTimings();
  }
}

type PlanTier = (typeof PLANS)[keyof typeof PLANS];
type FundableDoc = Pick<DocumentRow, "unlocked" | "test_mode" | "ip_hash">;

/**
 * Save the plan's details on the document, then pay for its reels: one credit per planned reel on paid tiers (as many
 * as are left), reel 1 on free. Reels past what was paid for stay locked and are never generated until unlocked.
 * Owner test mode: reel 1 only (no credits spent); "Make next reel" in the owner panel funds one more at a time.
 * Returns how many reels are funded; with none, the document is settled as ready.
 */
async function savePlanAndFund(documentId: string, doc: FundableDoc, ent: Awaited<ReturnType<typeof ownerEntitlement>>, plan_: PlanTier, plan: Pick<Plan, "title" | "doc_type" | "sensitive" | "language"> & { count: number }) {
  const db = adminClient();
  await db
    .from("documents")
    .update({
      status: "scripting",
      title: plainTitle(plan.title) || null,
      doc_type: plan.doc_type,
      sensitive: plan.sensitive,
      language: plan.language?.trim().slice(0, 40) || null,
      reel_count: plan.count,
      priority: plan_.priority,
      long_reels: plan_.longReels,
      // The trial gets Plus limits, so no watermark either.
      watermark: plan_.watermark && !doc.unlocked,
    })
    .eq("id", documentId);
  const funded = doc.test_mode ? 1 : doc.unlocked ? plan.count : await fundPlannedDocument(documentId, ent, plan.count, doc.ip_hash);
  if (doc.test_mode) await db.from("documents").update({ credit_reels: 1, unlocked: false }).eq("id", documentId);
  if (doc.unlocked) await db.from("documents").update({ credit_reels: funded }).eq("id", documentId);
  // The reels this plan's credits paid for keep its look (long reels, no watermark) even when made later, after the plan
  // ended (just-in-time reels make most reels later). Not for free documents or test mode. Best effort.
  if (!doc.test_mode && funded > 0 && (doc.unlocked || !plan_.watermark)) {
    await db.from("documents").update({ paid_reels: Math.min(funded, 32767) }).eq("id", documentId).then(() => undefined, () => undefined);
  }
  if (funded === 0) await db.from("documents").update({ status: "ready" }).eq("id", documentId);
  return funded;
}

/**
 * A typed topic someone made before (src/lib/topic-reuse.ts): copy its plan and finished reels (scripts, voice clips,
 * video) into this document, then pay for it exactly as if it had just been planned. Reels that didn't come over (not
 * finished there, edited, or a clip that wouldn't copy) are made fresh from the same research notes when paid for.
 * False (nothing changed) when there's nothing to reuse, so the topic is researched and written as usual.
 */
async function reuseEarlierTopic(documentId: string, doc: FundableDoc, ent: Awaited<ReturnType<typeof ownerEntitlement>>, plan_: PlanTier, typed: string) {
  const db = adminClient();
  const { data: keys, error: keyErr } = await db.from("documents").select("prompt_key,topic_key").eq("id", documentId).maybeSingle<{ prompt_key: string | null; topic_key: string | null }>();
  if (keyErr || !keys) return false;
  const source = await findReusableTopic(documentId, { prompt: keys.prompt_key ?? topicKey(typed), topic: keys.topic_key }, { long: plan_.longReels, watermark: plan_.watermark && !doc.unlocked });
  if (!source) return false;
  const copied = await mapLimit(source.reels, 3, async (r) => ({ r, files: reusable(r) ? await copyReelFiles(r, documentId).catch(() => null) : null }));
  // Reel 1 is the one being waited on: if it can't come over, make the whole topic fresh.
  if (!copied.find((c) => c.r.index === 1)?.files) return false;

  // The research notes, headed with this person's own words (the writer reads them for any reel still to make).
  const text = source.text.replace(/^Topic requested: .*$/m, () => `Topic requested: ${tidyPrompt(typed)}`);
  const { error: textErr } = await db
    .from("documents")
    .update({ status: "planning", extracted_text: cleanText(text), word_count: source.word_count, page_count: null, truncated: false, reused_from: source.root })
    .eq("id", documentId);
  if (textErr) return false;
  const { error: insErr } = await db.from("reels").upsert(
    copied.map(({ r, files }) => ({
      document_id: documentId,
      index: r.index,
      title: r.title,
      hook: r.hook,
      section: r.section,
      ...(files
        ? { status: "ready" as const, script_json: r.script_json, audio_paths: files.audio, video_path: files.videoPath, video_meta: files.videoPath ? r.video_meta : null }
        : { status: "pending" as const }),
    })),
    { onConflict: "document_id,index" },
  );
  if (insErr) return false;
  console.log("[pipeline] reused an earlier topic's reels", documentId, "from", source.id, `${copied.filter((c) => c.files).length}/${copied.length}`);

  try {
    const title = source.title?.trim() || tidyPrompt(typed).slice(0, 80);
    const funded = await savePlanAndFund(documentId, doc, ent, plan_, { title, doc_type: source.doc_type ?? "study", sensitive: source.sensitive, language: source.language ?? "", count: copied.length });
    if (funded === 0) return true;
    // Paid-for reels that didn't come over get made now; with none to make, the document settles as ready.
    await queueRemainingReels(documentId, { includeFirst: true });
  } catch (err) {
    throw Object.assign(err instanceof Error ? err : new Error(String(err)), { committed: true });
  }
  await notifyFirstReelReady(documentId).catch((e) => console.error("[pipeline] ready email failed", documentId, e));
  await rewardReferralForDocument(documentId);
  return true;
}

/**
 * Fill this (claimed, generating) reel from its topic family, when another member already made it: copy its script and
 * files and save it as ready. False when it isn't part of a family, no member has it yet, or the copy didn't work.
 */
/** Reel 1's spoken lines (beats, then quiz and outro, as voiced), once it's ready; null otherwise. Never throws. */
async function spokenLinesOfReelOne(documentId: string): Promise<string[] | null> {
  try {
    const { data } = await adminClient().from("reels").select("script_json,status").eq("document_id", documentId).eq("index", 1).maybeSingle<{ script_json: ReelScript | null; status: string }>();
    if (data?.status !== "ready" || !data.script_json?.beats?.length) return null;
    return buildSegments(data.script_json).map((s) => s.speech).filter((l) => l.trim());
  } catch {
    return null;
  }
}

async function copyFamilyReel(
  reel: ReelRow,
  doc: Pick<DocumentRow, "id" | "long_reels" | "watermark">,
  /** The reused_from read below, already sent by the caller (the same query). */
  sent?: PromiseLike<{ data: { reused_from: string | null } | null; error: unknown }>,
) {
  const db = adminClient();
  // On its own (an older database without the column must still make reels).
  const { data: fam, error } = await (sent ?? db.from("documents").select("reused_from").eq("id", doc.id).maybeSingle<{ reused_from: string | null }>());
  if (error) return false;
  // A family's first document has no reused_from, but others may point at it: it can take their reels too.
  const root = fam?.reused_from ?? doc.id;
  const kin = await familyReel({ id: doc.id, root }, reel.index, { long: doc.long_reels, watermark: doc.watermark });
  if (!kin) return false;
  const files = await copyReelFiles(kin, doc.id).catch(() => null);
  if (!files) return false;
  const { data: saved } = await db
    .from("reels")
    .update({ status: "ready", script_json: kin.script_json, audio_paths: files.audio, video_path: files.videoPath, video_meta: files.videoPath ? kin.video_meta : null, error: null, error_detail: null })
    .eq("id", reel.id)
    .eq("status", "generating")
    .select("id")
    .maybeSingle();
  return Boolean(saved);
}

// ---------------------------------------------------------------------------
// Stage 2: script + voiceover, one reel per invocation
// ---------------------------------------------------------------------------

/** Pro and Ultra documents (priority) generate every reel at once; others this many at a time. */
const STANDARD_IN_FLIGHT = 3;

const isStale = (r: Pick<ReelRow, "status" | "started_at">) =>
  r.status === "generating" && Boolean(r.started_at) && Date.now() - new Date(r.started_at!).getTime() > STALE_MS;

// ---------------------------------------------------------------------------
// Just-in-time reels (pipeline flag jit_reels, on unless set to false)
// ---------------------------------------------------------------------------

type AheadDoc = Pick<DocumentRow, "id" | "test_mode" | "unlocked" | "watermark">;
const NOTHING_WAITS = (index: number) => index < 0;
const wholeFlag = (x: unknown, fallback: number) => (typeof x === "number" && Number.isFinite(x) && x >= 1 ? Math.min(20, Math.floor(x)) : fallback);

/**
 * Which pending paid reels wait to be made (true = not yet). Owners watched 4 of 32 paid reels past reel 3, so making
 * every paid reel up front mostly paid for reels nobody saw: reels 1..jit_first are made straight away, then each one
 * up to jit_ahead past the furthest reel the viewer has reached (watched, in reel_progress; or opened, in
 * documents.reached_reel and `at`), so the next ones are ready before a swipe gets there. Nothing waits on the free
 * drip (each reel there is unlocked by hand and made then), in owner test mode, for a team's training (members watch it
 * in a player that loads once), with the flag off, or when a read fails: a database hiccup never holds a paid reel back.
 * The credits were spent at planning as before; a waiting reel is still paid for and is made when it's due.
 */
async function reelsWaiting(doc: AheadDoc, rows?: Pick<ReelRow, "id" | "index">[], at = 0): Promise<(index: number) => boolean> {
  const flags = await pipelineFlags();
  if (flags.jit_reels === false || doc.test_mode || (doc.watermark && !doc.unlocked)) return NOTHING_WAITS;
  const db = adminClient();
  const [progress, teams, listed, opened] = await Promise.all([
    db.from("reel_progress").select("reel_id").eq("document_id", doc.id),
    db.from("team_spools").select("team_id").eq("document_id", doc.id).limit(1),
    rows ? Promise.resolve({ data: rows, error: null }) : db.from("reels").select("id,index").eq("document_id", doc.id),
    // Its own read: before the migration adds the column it fails, and only the opened reel is lost.
    db.from("documents").select("reached_reel").eq("id", doc.id).maybeSingle<{ reached_reel: number | null }>(),
  ]);
  if (progress.error || teams.error || listed.error || !listed.data) return NOTHING_WAITS;
  if (teams.data?.length) return NOTHING_WAITS;
  const watched = new Set((progress.data ?? []).map((p) => p.reel_id as string));
  const reached = Math.max(at, opened.error ? 0 : opened.data?.reached_reel ?? 0, ...(listed.data as Pick<ReelRow, "id" | "index">[]).filter((r) => watched.has(r.id)).map((r) => r.index));
  const upTo = Math.max(wholeFlag(flags.jit_first, 3), reached + wholeFlag(flags.jit_ahead, 3));
  return (index) => index > upTo;
}

/**
 * The viewer is on reel `index` (the feed and the workbench say so as they move; none: just check again, e.g. once
 * the document joins a team's training): send off the reels now due that are still waiting. Returns how many.
 */
export async function makeReelsAhead(documentId: string, index?: number): Promise<number> {
  const db = adminClient();
  const [{ data: doc }, { data: reels }] = await Promise.all([
    db.from("documents").select("id,status,test_mode,unlocked,watermark,credit_reels").eq("id", documentId).maybeSingle<AheadDoc & Pick<DocumentRow, "status" | "credit_reels">>(),
    db.from("reels").select("id,index,status").eq("document_id", documentId),
  ]);
  if (!doc || (doc.status !== "ready" && doc.status !== "scripting")) return 0;
  const at = index && Number.isInteger(index) && index > 0 ? index : 0;
  // Remembered, so the next reel to finish (and the self-healer) know how far the viewer got. Fails harmlessly
  // before the column exists: `at` still counts for this call.
  if (at) await db.from("documents").update({ reached_reel: at }).eq("id", documentId).or(`reached_reel.is.null,reached_reel.lt.${at}`).then(() => undefined, () => undefined);
  const rows = (reels ?? []) as Pick<ReelRow, "id" | "index" | "status">[];
  const funded = doc.unlocked ? Infinity : doc.credit_reels ?? 0;
  const waits = await reelsWaiting(doc, rows, at);
  if (!rows.some((r) => r.status === "pending" && r.index <= funded && !waits(r.index))) return 0;
  // Settled while these waited: making again (the self-healer only looks after documents being made).
  if (doc.status === "ready") await db.from("documents").update({ status: "scripting" }).eq("id", documentId).eq("status", "ready");
  return queueRemainingReels(documentId, { pendingOnly: true, at });
}

/** Queue every reel that isn't done or in flight (used after reel 1, after each reel, after unlocking, and for retries). */
export async function queueRemainingReels(documentId: string, opts: { includeFirst?: boolean; pendingOnly?: boolean; at?: number } = {}) {
  const db = adminClient();
  const [{ data: reels }, { data: doc }] = await Promise.all([
    db.from("reels").select("id,index,status,started_at,attempts").eq("document_id", documentId).order("index"),
    db.from("documents").select("credit_reels,unlocked,priority,test_mode,watermark").eq("id", documentId).maybeSingle<Pick<DocumentRow, "credit_reels" | "unlocked" | "priority" | "test_mode" | "watermark">>(),
  ]);
  const funded = doc?.unlocked ? Infinity : doc?.credit_reels ?? 0;
  const rows = (reels ?? []) as Pick<ReelRow, "id" | "index" | "status" | "started_at" | "attempts">[];
  // Paid reels further ahead than the viewer needs yet wait (just-in-time reels); failed and stale ones are retried.
  const waits = doc && rows.some((r) => r.status === "pending") ? await reelsWaiting({ id: documentId, ...doc }, rows, opts.at) : NOTHING_WAITS;
  // The priority queue: standard documents keep a few reels in flight and the rest wait their turn.
  let slots = doc?.priority ? Infinity : STANDARD_IN_FLIGHT - rows.filter((r) => r.status === "generating" && !isStale(r)).length;
  const picked: string[] = [];
  // From the reel the viewer is on, when known: a jump to reel 10 makes 10 first, not 4..9 before it.
  const at = opts.at ?? 0;
  const order = at > 1 ? [...rows.filter((r) => r.index >= at), ...rows.filter((r) => r.index < at)] : rows;
  for (const r of order) {
    if (slots <= 0) break;
    if (r.index === 1 && !opts.includeFirst) continue;
    if (r.index > funded || r.attempts >= LIMITS.maxReelAttempts) continue; // unpaid, or failed for good
    if (r.status === "pending" && waits(r.index)) continue; // made when the viewer gets closer
    if (r.status === "pending" || (!opts.pendingOnly && (r.status === "failed" || isStale(r)))) {
      picked.push(r.id);
      slots--;
    }
  }
  // Sent off together: one job request at a time held reel 1 up by a round trip per reel.
  await Promise.all(picked.map((reelId) => dispatch({ name: "reel", reelId })));
  // Nothing to make (the newly paid reels were already made, as with a reused topic): settle it now rather than
  // leaving it "making your reels" until the next poll heals it.
  if (!picked.length) await settleDocument(documentId);
  return picked.length;
}

type ReelRun = {
  /** Reel 1's script written ahead (src/lib/reel-one.ts): used when it still fits the saved plan. */
  draft?: ReelOneDraft;
  /** The job's own deadline when this runs inside another job (the planning job): the video stays inside it. */
  deadline?: number;
};

export async function generateReel(reelId: string, opts: ReelRun = {}) {
  try {
    await runReel(reelId, opts);
  } finally {
    // Used or not, a head start stops here (a no-op once its script is written).
    opts.draft?.drop();
    await flushTimings();
  }
}

async function runReel(reelId: string, opts: ReelRun) {
  const startedAt = Date.now();
  const db = adminClient();
  const { data: reel } = await db.from("reels").select("*").eq("id", reelId).maybeSingle<ReelRow>();
  if (!reel || reel.status === "ready") return;
  const edit = reel.edit_request ? { request: reel.edit_request, previous: reel.script_json } : undefined;
  if (reel.status === "generating" && reel.started_at && Date.now() - new Date(reel.started_at).getTime() < STALE_MS) return;
  // Stop retrying a reel that keeps failing, so stuck-healing can't spend on it forever.
  if (reel.attempts >= LIMITS.maxReelAttempts) {
    if (reel.status !== "failed") await db.from("reels").update({ status: "failed", error: "Something went wrong while unspooling." }).eq("id", reelId);
    await refundReel(reelId);
    return;
  }
  // What the run reads next (the document, its paid look, the plan's reels), asked for now, alongside the paid-for
  // check and the claim below, instead of one round trip after another once the claim is in (reel 1's wait, ~0.1-0.2 s).
  // Read-only, and nothing between here and their use writes them; unused if the reel isn't this run's to make.
  const early = <T,>(q: PromiseLike<T>) => {
    const p = Promise.resolve(q);
    p.catch(() => undefined);
    return p;
  };
  const docRead = early(
    db
      .from("documents")
      .select("id,user_id,ip_hash,file_name,extracted_text,doc_type,sensitive,language,unlocked,title,long_reels,watermark,created_at")
      .eq("id", reel.document_id)
      .single<Pick<DocumentRow, "id" | "user_id" | "ip_hash" | "file_name" | "extracted_text" | "doc_type" | "sensitive" | "language" | "unlocked" | "title" | "long_reels" | "watermark" | "created_at">>(),
  );
  const paidRead = early(db.from("documents").select("paid_reels").eq("id", reel.document_id).maybeSingle<{ paid_reels: number | null }>());
  const siblingsRead = early(db.from("reels").select("index,title,hook,section").eq("document_id", reel.document_id).order("index"));
  // The owner's tier (from the document's owner, read just above) and the topic family's root, likewise: each was its
  // own round trip after the claim, before the voice could start (reel 1's wait: 0.2-0.4 s of reads, Dec 13).
  const entRead = early(docRead.then(({ data }) => (data ? ownerEntitlement(data) : null)));
  const familyRead = edit ? undefined : early(db.from("documents").select("reused_from").eq("id", reel.document_id).maybeSingle<{ reused_from: string | null }>());
  // Only reels that have been paid for (credits or the free drip) are ever generated.
  const { data: gate } = await db
    .from("documents")
    .select("credit_reels,unlocked")
    .eq("id", reel.document_id)
    .maybeSingle<Pick<DocumentRow, "credit_reels" | "unlocked">>();
  if (!gate || (!gate.unlocked && reel.index > (gate.credit_reels ?? 0))) return;

  // Optimistic claim: only one worker wins.
  const runStart = new Date().toISOString();
  const { data: claimed } = await db
    .from("reels")
    // A half-voiced reel left by a run that died while its voice streamed in (stream_reel_one) is cleared, so the feed
    // doesn't show it while this run starts over. Never an edit's (its old, finished version stays until the edit is saved).
    .update({ status: "generating", started_at: runStart, attempts: reel.attempts + 1, error: null, ...(!edit && streamingMap(reel.audio_paths) ? { script_json: null, audio_paths: null } : {}) })
    .eq("id", reelId)
    .eq("updated_at", reel.updated_at)
    .select("id")
    .maybeSingle();
  if (!claimed) return;
  /** The other reels being sent off (reel 1 only): finished before this job ends. */
  let queued: Promise<unknown> | null = null;
  /**
   * Still this run's reel? Stop (or a newer run) changes it, and the next paid step (the voice, the video) is skipped
   * instead of spent on a reel nobody will save: stop used to only drop the final save.
   */
  const stillOurs = async () => {
    const { data } = await db.from("reels").select("status,started_at").eq("id", reelId).maybeSingle<{ status: string; started_at: string | null }>();
    return data?.status === "generating" && Boolean(data.started_at) && Date.parse(data.started_at!) === Date.parse(runStart);
  };
  /** This job's deadline (its own budget, or the planning job's when reel 1 is made inside it). */
  const jobEnd = Math.min(startedAt + REEL_BUDGET_MS, opts.deadline ?? Infinity);
  /** The script is written: from here a retry would pay for the writer (and the voice) again. */
  let wrote = false;

  try {
    const { data: doc } = await docRead;
    if (!doc?.extracted_text) throw new Error("document text missing");
    // The paid look (long reels, no watermark) is decided by the plan the account has NOW, not the one it had when the
    // document was planned: reels dripped after a trial or a lapsed week used to keep the paid settings for good.
    const nowPlan = PLANS[((await entRead) ?? (await ownerEntitlement(doc))).tier];
    // Except reels the plan's credits paid for when the document was planned (documents.paid_reels): those keep the
    // look they were paid for even when made later (just-in-time reels). Its own read, so a missing column only loses this.
    const { data: paidRow } = await paidRead;
    const paidLook = typeof paidRow?.paid_reels === "number" && reel.index <= paidRow.paid_reels;
    if (!doc.unlocked && !paidLook) {
      doc.long_reels = doc.long_reels && nowPlan.longReels;
      doc.watermark = doc.watermark || nowPlan.watermark;
    }

    // A typed topic that shares its plan with others (src/lib/topic-reuse.ts): if one of them already made this reel,
    // copy it instead of writing it again, so everyone who typed the topic gets the same reel.
    if (!edit && (await copyFamilyReel(reel, doc, familyRead))) {
      if (reel.index === 1) await notifyFirstReelReady(reel.document_id).catch((e) => console.error("[pipeline] ready email failed", reelId, e));
      if (!(await settleDocument(reel.document_id))) await queueRemainingReels(reel.document_id, { pendingOnly: true });
      await rewardReferralForDocument(reel.document_id);
      return;
    }

    const { data: siblings } = await siblingsRead;
    const plan: Plan = {
      language: doc.language ?? "",
      title: doc.title ?? doc.file_name,
      doc_type: doc.doc_type ?? "other",
      sensitive: doc.sensitive,
      reels: (siblings ?? []).map((s) => ({ index: s.index, title: s.title, hook: s.hook, section: s.section ?? "" })),
    };

    // A free account's first reel (the watermark marks a free document): short and dense, so it is ready fast.
    const quick = reel.index === 1 && !edit && Boolean(doc.watermark) && !doc.long_reels;
    // Reel 1 (the one being waited on) is timed stage by stage in the logs.
    const firstReel = reel.index === 1 && !edit;
    const writeStart = Date.now();
    // Reel 1 written ahead: used only if it was written from this same plan entry, notes and settings (and worked).
    const flags = await pipelineFlags();
    const draft = firstReel ? opts.draft : undefined;
    const unfit = draft ? draftMismatch(draft, { fileName: doc.file_name, text: doc.extracted_text, plan, quick }, { looseQuick: flags.quick_draft_loose_fit === true }) : [];
    const fits = Boolean(draft && !unfit.length);
    if (draft && !fits) {
      console.info("[pipeline] reel 1 written ahead no longer fits the saved plan, writing it again", reelId, unfit.join("+"));
      draft.drop();
    }
    const ahead = draft && fits ? await draft.result : null;
    const used = ahead && "script" in ahead ? ahead : null;
    // Pipeline flag reel_two_sees_reel_one: reel 2's writer reads what reel 1 (ready) says, so it doesn't reteach it.
    const reelOneLines = !used && !edit && reel.index === 2 && flags.reel_two_sees_reel_one === true ? await spokenLinesOfReelOne(reel.document_id) : null;
    // Reel 1 is the one being waited on: always the standard length (long reels start from reel 2), so it's quick.
    const wf = writerFlags(flags);
    // Stopped while the job can still save: a writer stream that stalled ran into the job's kill at 300 s (no timeout
    // reaches a streamed call), leaving the reel "generating" until the healer paid for it again. Stopped, it's a
    // timed-out attempt, put back in the queue below.
    const writeStop = AbortSignal.timeout(Math.max(1000, jobEnd - Date.now() - WRITE_RESERVE_MS));
    const script: ReelScript = used
      ? used.script
      : await writeReelScript({
          fileName: doc.file_name,
          text: doc.extracted_text,
          plan,
          index: reel.index,
          long: doc.long_reels && reel.index !== 1,
          edit,
          quick,
          signal: writeStop,
          ...wf,
          ...(reelOneLines?.length ? { reelOneLines } : {}),
          report: callTiming(doc.id, "call_write", { reelId, note: `reel=${reel.index}${edit ? " edit" : ""}${writerNote(wf)}${reelOneLines?.length ? " saw_r1=1" : ""}` }),
        }).catch((err: unknown) => {
          if (writeStop.aborted) throw Object.assign(new Error("the writer timed out at the reel job's deadline"), { status: 408 });
          throw err;
        });
    wrote = true;
    if (firstReel) {
      // Unused: which fields no longer fit the saved plan (names only), or the draft's write failed.
      const note = used ? " written-ahead" : draft ? ` written-ahead-unused ${fits ? "failed" : `unfit=${unfit.join("+")}`}` : "";
      logTiming(doc.id, "write", used ? used.ms : Date.now() - writeStart, `reel=1 waited=${Date.now() - writeStart}ms${note}`, { reelId });
    }

    // Then the rest of the reels that are paid for (none on free: the drip generates on demand), sent off alongside
    // reel 1's voice rather than before it.
    if (reel.index === 1 && !edit) queued = queueRemainingReels(reel.document_id).catch((err) => console.error("[pipeline] queueing the other reels failed", reelId, err));
    if (!(await stillOurs())) return;

    const voiceStart = Date.now();
    const segments = buildSegments(script);
    const clips = new Map<string, Buffer>();
    const lines = segments.map((s) => s.speech);
    const stamp = edit ? `e${Date.now()}` : `${reel.attempts + 1}`;
    const clipPath = (key: string) => `${reel.document_id}/${reel.index}/${key}-${stamp}.mp3`;
    // Pipeline flag stream_reel_one: reel 1 is saved playable once its first lines are voiced, and each further line as
    // it lands (src/lib/reel-stream.ts); the final save below then marks it ready with every line.
    const need = firstReel ? streamLinesFor(flags) : 0;
    const createdMs = Date.parse(doc.created_at);
    const live = need
      ? new ReelStream({
          segments,
          script,
          pathFor: clipPath,
          need,
          estimate: (speech) => ({ duration: estimateDuration(speech), words: estimateWordFractions(speech) }),
          store: {
            upload: (path, audio) =>
              withRetry(async () => {
                const { error } = await db.storage.from("audio").upload(path, audio, { contentType: "audio/mpeg", upsert: true });
                if (error) throw error;
              }),
            save: async (state) => {
              // Only while this run still has the reel (a stop, or a newer run, ends the saves).
              const { data, error } = await db.from("reels").update(state).eq("id", reelId).eq("status", "generating").eq("attempts", reel.attempts + 1).select("id").maybeSingle();
              if (error) throw error;
              return Boolean(data);
            },
          },
          onPlayable: (n) => logTiming(doc.id, "playable", Number.isFinite(createdMs) ? Date.now() - createdMs : 0, `reel=1 lines=${n}/${segments.length} after_voice=${Date.now() - voiceStart}ms`, { reelId }),
        })
      : null;
    // Voiced ahead with the script (pipeline flag prevoice_reel_one): used when it's every line of this same script,
    // in this language; otherwise voiced here as usual.
    const sameLines = (l: string[] | null | undefined, language: string | null | undefined) => Boolean(l) && language === (doc.language ?? null) && l!.length === lines.length && l!.every((x, i) => x === lines[i]);
    // Streaming, the lines voiced ahead are saved as they land, while that voice is still being made.
    const feed = live && used ? draft?.voiceFeed : null;
    const unlisten = feed ? feed.listen((i, r) => sameLines(feed.lines, feed.language) && live!.push(i, r)) : null;
    const pre = used && draft?.voiced ? await draft.voiced : null;
    unlisten?.();
    const preVoiced = pre && sameLines(pre.lines, pre.language) && pre.results.every(Boolean) ? pre.results : null;
    // The whole reel's voice in one go (one take where the provider allows it, or two at once: voice_split_take), then
    // each line's clip uploaded.
    // Split in two (voice_split_take) only where someone is waiting on it: reel 1. Later reels keep the single take.
    const split = preVoiced || !firstReel ? {} : voiceSplit(segments, flags);
    // Pipeline flag voice_model: every reel's voice on that ElevenLabs model (reel 1 voiced ahead used it too).
    const model = voiceModel(flags);
    const streamed = live ? { stream: true, onLine: live.push } : {};
    // No line request starts in the job's last 20 s (the uploads and the save need them): a reel short of a line is
    // saved and repaired later, where a voice fallback running into the time limit lost the whole reel.
    const voiced = preVoiced ?? (await synthesizeReel(lines, { language: doc.language, seed: seedFor(reelId), ...split, ...model, ...streamed, deadline: jobEnd - VOICE_RESERVE_MS, log: { source: "reel", documentId: doc.id, reelId } }));
    // Clips already uploaded while streaming are kept as they are (they may already be playing).
    await live?.settle();
    const entries = await mapLimit(segments, 8, async (seg, i) => {
      const kept = live?.uploaded(i);
      if (kept) {
        clips.set(seg.key, kept.audio);
        return [seg.key, { path: kept.path, duration: kept.duration, words: kept.words, exact: kept.exact }] as const;
      }
      const tts = voiced[i];
      if (!tts) {
        return [seg.key, { duration: estimateDuration(seg.speech), words: estimateWordFractions(seg.speech) }] as const;
      }
      const path = clipPath(seg.key);
      // Storage sometimes times out (a 504): retry the upload rather than failing the whole reel.
      await withRetry(async () => {
        const { error } = await db.storage.from("audio").upload(path, tts.audio, { contentType: "audio/mpeg", upsert: true });
        if (error) throw error;
      });
      clips.set(seg.key, tts.audio);
      return [seg.key, { path, duration: tts.duration, words: tts.words, exact: tts.exact }] as const;
    });
    const audio: AudioMap = Object.fromEntries(entries);
    // No more saves of the reel so far: the final save is next.
    await live?.close();
    const streamNote = live ? ` stream=1 playable=${live.playableAt ? `${live.playableAt - voiceStart}ms lines=${live.playableLines}` : "no"}` : "";
    if (firstReel) logTiming(doc.id, "voice", Date.now() - voiceStart, `reel=1 lines=${segments.length} voiced=${clips.size}${preVoiced ? " prevoiced=1" : pre ? " prevoice=unused" : ""}${split.split ? ` split=${split.split}` : ""}${voiceModelNote(model)}${streamNote}`, { reelId });
    // Every line voiced. A line missing its clip plays silent (captions only), so a reel short of any line is queued
    // for repair and counts towards the voice alert, not only a reel with no voice at all.
    const complete = segments.length > 0 && clips.size === segments.length;
    // An edit of a reel that has its full voice is only saved with its full voice: otherwise the old version stays
    // and the edit's credit comes back (the catch below), instead of swapping a voiced reel for a silent one.
    if (edit && !complete && fullyVoiced(reel.audio_paths)) {
      const made = Object.values(audio).map((a) => a.path).filter((p): p is string => Boolean(p));
      if (made.length) await db.storage.from("audio").remove(made).catch(() => undefined);
      throw new Error(`voice unavailable for the edit (${segments.length - clips.size} of ${segments.length} lines)`);
    }
    // An edit is that person's own version: marked on the script, so it isn't handed on to another person's topic
    // even when its clips aren't named as an edit's (no clips during an outage, or re-voiced by repair).
    if (edit) script.edited = true;

    // Video (images + ffmpeg). Best effort: any failure keeps the animated player for this reel.
    let video: ReelVideo | null = null;
    // Not fully voiced (the voice service is down, or a line failed): no video either, it would keep those lines
    // silent for good. The clips get added later by repairVoiceless, and the animated player uses them.
    if (videoRenderEnabled() && complete && (await stillOurs())) {
      try {
        // Free tier: burn in a small watermark (frozen on the document at plan time from the owner's tier).
        const watermark = doc.watermark && !doc.unlocked;
        const videoStart = Date.now();
        video = await renderReelVideo({ reel, script, segments, audio, clips, deadline: Math.min(startedAt + REEL_BUDGET_MS, opts.deadline ?? Infinity), watermark });
        if (firstReel) logTiming(doc.id, "video", Date.now() - videoStart, `reel=1 ${video ? "rendered" : "skipped"}`, { reelId });
      } catch (err) {
        console.error("[pipeline] video render failed, keeping the animated player", reelId, err);
      }
    }

    const ready = { status: "ready" as const, script_json: script, audio_paths: audio, error: null, error_detail: null, ...(edit ? { edit_request: null } : {}) };
    const saveStart = Date.now();
    let saved = false;
    if (video) {
      // Only while still ours: a reel the owner stopped meanwhile stays stopped.
      const { error } = await db.from("reels").update({ ...ready, video_path: video.path, video_meta: video.timeline }).eq("id", reelId).eq("status", "generating");
      if (error) console.error("[pipeline] saving the video failed, keeping the animated player", reelId, error);
      else saved = true;
    }
    if (!saved) {
      // Tried again through a database blip, and an error that stays is thrown. Ignored (supabase-js returns errors, it
      // doesn't throw), the reel sat "generating" until the healer made it again from scratch, a second paid writer
      // call and voice, while the timings below said it was saved.
      await withRetry(async () => {
        const { error, status } = await db.from("reels").update({ ...ready, video_path: null, video_meta: null }).eq("id", reelId).eq("status", "generating");
        if (error) throw Object.assign(new Error(`saving the reel failed: ${error.message}`), { status });
      });
    }
    // An edit can write a new quiz: answers to the old question are cleared (Teams progress keeps the first answer).
    if (edit) await clearQuizAnswersAfterEdit(reelId, edit.previous?.quiz, script.quiz).catch((e) => console.error("[pipeline] clearing old quiz answers failed", reelId, e));
    if (firstReel) {
      logTiming(doc.id, "save", Date.now() - saveStart, "reel=1", { reelId });
      const since = Date.parse(doc.created_at);
      if (Number.isFinite(since)) logTiming(doc.id, "ready", Date.now() - since, `reel=1 job=${Date.now() - startedAt}ms`, { reelId });
    }

    if (!complete && segments.length) await alertIfVoiceDown(reelId).catch((err) => console.error("[pipeline] voice alert failed", err));
    // The voice works again: reels saved short of their voice during the outage get it now, not at the daily run.
    else await kickVoiceRepair().catch((err) => console.error("[pipeline] voice repair kick failed", err));

    // The first reel of a document just finished (only once: a ready reel is never generated again): email the owner a link.
    if (reel.index === 1 && !edit) {
      const { data: now } = await db.from("reels").select("status").eq("id", reelId).maybeSingle<{ status: string }>();
      if (now?.status === "ready") await notifyFirstReelReady(reel.document_id).catch((e) => console.error("[pipeline] ready email failed", reelId, e));
    }
    await queued;
    if (!(await settleDocument(reel.document_id)) && !edit) await queueRemainingReels(reel.document_id, { pendingOnly: true });
    // An invited account's reel is made: the referral reward, if one is waiting (src/lib/referral.ts; off by default).
    if (!edit) await rewardReferralForDocument(reel.document_id);
  } catch (err) {
    console.error("[pipeline] generateReel failed", reelId, err);
    // A failed edit leaves the reel as it was: its old script, audio and video are untouched until success.
    if (edit && reel.script_json) {
      await db.from("reels").update({ status: "ready", edit_request: null, error: null }).eq("id", reelId);
      // The edit's credit comes back.
      const { error: refundErr } = await db.rpc("refund_edit_credit", { p_reel_id: reelId });
      if (refundErr) console.error("[pipeline] refund_edit_credit failed", reelId, refundErr);
      return;
    }
    // A temporary hiccup (an overloaded model, a 5xx, the network, a storage timeout): back in the queue to be tried
    // again, so the user keeps seeing it being made instead of "That didn't work". After a pause that grows, held as
    // "generating" meanwhile (the healer leaves it alone, Stop still stops it); a busy or down moment before the script
    // was written gives its attempt back (see TRANSIENT_FREE).
    const before = transientCount(reel.error_detail);
    const free = transient(err) && !wrote && busyOrDown(err) && before < TRANSIENT_FREE;
    if (transient(err) && (free || reel.attempts + 1 < LIMITS.maxReelAttempts)) {
      const pause = Math.min(transientPause(before), jobEnd - Date.now() - 10_000);
      if (pause > 0) await new Promise((r) => setTimeout(r, pause));
      const { data: requeued, error: requeueErr } = await db
        .from("reels")
        .update({ status: "pending", error: null, error_detail: `transient ${before + 1}: ${errorDetail(err)}`.slice(0, 1000), ...(free ? { attempts: reel.attempts } : {}) })
        .eq("id", reelId)
        .eq("status", "generating")
        .eq("started_at", runStart)
        .select("id")
        .maybeSingle();
      if (requeueErr) console.error("[pipeline] re-queue failed: the reel stays generating until the healer sends it", reelId, requeueErr);
      if (requeued) await dispatch({ name: "reel", reelId }).catch((e) => console.error("[pipeline] re-queue failed", e));
      return;
    }
    const { error: failErr } = await db.from("reels").update({ status: "failed", error: friendlyError(err), error_detail: errorDetail(err) }).eq("id", reelId);
    if (failErr) console.error("[pipeline] marking the reel failed failed: it stays generating until the healer sends it", reelId, failErr);
    // Out of attempts: this reel failed for good, so give its credit back.
    // Stopped at a spend limit: failed for good at once (failedAtSpendLimit), and its credit given back too.
    if ((await failedAtSpendLimit(reelId, err)) || reel.attempts + 1 >= LIMITS.maxReelAttempts) await refundReel(reelId);
    // A failed reel is settled too (it shows a retry button): if it was the last one in flight, the document
    // is done, instead of showing "making your reels" forever.
    await settleDocument(reel.document_id).catch((e) => console.error("[pipeline] settle failed", e));
  } finally {
    // The other reels' dispatches finish inside this job, whatever happened to this one.
    await queued;
  }
}

/**
 * Mark a document "ready" once none of its paid-for reels is still pending or generating (ready and failed
 * both count as settled). On the free drip the unpaid reels stay pending (they generate on demand when
 * unlocked, which puts the document back to "scripting"), so only paid ones are counted. Paid reels waiting for the
 * viewer to get closer (just-in-time reels) don't count either: makeReelsAhead puts the document back to "scripting"
 * when they're due. True when settled.
 */
export async function settleDocument(documentId: string) {
  const db = adminClient();
  const { data: paid } = await db.from("documents").select("credit_reels,unlocked,test_mode,watermark").eq("id", documentId).maybeSingle<Pick<DocumentRow, "credit_reels" | "unlocked" | "test_mode" | "watermark">>();
  let waiting = db
    .from("reels")
    .select("id,index,status")
    .eq("document_id", documentId)
    .in("status", ["pending", "generating"]);
  if (paid && !paid.unlocked) waiting = waiting.lte("index", paid.credit_reels ?? 0);
  const { data: left, error } = await waiting;
  if (error || !left) return false;
  if (left.length) {
    // Only pending reels can be waiting their turn; anything generating means not yet.
    if (!paid || left.some((r) => r.status !== "pending")) return false;
    const waits = await reelsWaiting({ id: documentId, ...paid });
    if (!left.every((r) => waits(r.index as number))) return false;
  }
  const { error: settleErr } = await db.from("documents").update({ status: "ready" }).eq("id", documentId).eq("status", "scripting");
  if (settleErr) {
    console.error("[pipeline] settling the document failed", documentId, settleErr);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Self-healing: called when a client polls a document
// ---------------------------------------------------------------------------

const lastHeal = new Map<string, number>();

/** `playable`: how many reels are paid for (credits or the free drip); only those are healed. */
export async function healIfStuck(doc: DocumentRow, reels: Pick<ReelRow, "id" | "index" | "status" | "started_at">[], playable: number) {
  if (Date.now() - (lastHeal.get(doc.id) ?? 0) < 20_000) return;
  lastHeal.set(doc.id, Date.now());
  const age = Date.now() - new Date(doc.updated_at).getTime();
  if (doc.status === "uploaded" && age > 30_000) {
    await dispatch({ name: "process", documentId: doc.id });
    return;
  }
  if (doc.status === "planning" && age > STALE_MS && (doc.credit_reels ?? 0) > 0 && reels.length) {
    // Reel 1 was paid for (early_reel_one, or a plan saved by a job that died before its last update): never processed
    // again (that would re-plan around the reel being watched); the reels already saved stand as the plan.
    const { data: moved } = await adminClient()
      .from("documents")
      .update({ status: "scripting", reel_count: reels.length, prompt_key: null, topic_key: null })
      .eq("id", doc.id)
      .eq("status", "planning")
      .select("id");
    if (moved?.length && !(await settleDocument(doc.id))) await queueRemainingReels(doc.id, { pendingOnly: true });
    return;
  }
  if ((doc.status === "extracting" || doc.status === "planning") && age > STALE_MS) {
    // Out of runs: settle it as failed instead of reading the file yet again (processDocument also refuses).
    if ((doc.process_attempts ?? 0) >= MAX_PROCESS_ATTEMPTS) {
      await adminClient().from("documents").update({ status: "failed", error: "This one took too long to make. Try a shorter document.", no_retry: true }).eq("id", doc.id).eq("status", doc.status);
      return;
    }
    await adminClient().from("documents").update({ status: "uploaded" }).eq("id", doc.id).eq("status", doc.status);
    await dispatch({ name: "process", documentId: doc.id });
    return;
  }
  // A settled document with a reel stuck mid-make (its job died after the document was marked ready, which
  // just-in-time reels make possible): back to "scripting" and send it again, or the player spins for good.
  if (doc.status === "ready") {
    const stale = reels.filter((r) => isStale(r));
    if (stale.length) {
      await adminClient().from("documents").update({ status: "scripting" }).eq("id", doc.id).eq("status", "ready");
      for (const r of stale) await dispatch({ name: "reel", reelId: r.id });
    }
    return;
  }
  if (doc.status !== "scripting") return;
  // Every paid reel already settled (ready or failed) but the document never flipped: finish it now.
  if (await settleDocument(doc.id)) return;
  const firstReady = reels.find((r) => r.index === 1)?.status === "ready";
  // Reels waiting their turn in the standard queue aren't orphans: only refill the in-flight slots.
  let slots = doc.priority ? Infinity : STANDARD_IN_FLIGHT - reels.filter((r) => r.status === "generating" && !isStale(r)).length;
  // Nor are paid reels waiting for the viewer to get closer (just-in-time reels).
  const waits = reels.some((r) => r.status === "pending") ? await reelsWaiting(doc, reels) : NOTHING_WAITS;
  for (const r of reels) {
    if (r.index > playable) continue; // not paid for: never generated
    const orphaned = r.status === "pending" && !waits(r.index) && age > 60_000 && (r.index === 1 || firstReady);
    if (isStale(r)) await dispatch({ name: "reel", reelId: r.id });
    else if (orphaned && slots > 0) {
      slots--;
      await dispatch({ name: "reel", reelId: r.id });
    }
  }
}
