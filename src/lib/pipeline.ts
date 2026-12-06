import { ContentBlockedError, enforceContentRules } from "./moderation";
import { researchTopic, writeReelScript, planSpool, type KeptReels } from "./claude";
import { LIMITS } from "./config";
import { fundPlannedDocument, ownerEntitlement, refundReel } from "./credits";
import { PLANS, maxWordsFor } from "./plans";
import type { DocumentRow, ReelRow } from "./db-types";
import { ExtractionError, extractDocument } from "./extract";
import { isPastedDocument, tidyPrompt } from "./prompt-text";
import { dispatch } from "./jobs";
import type { AudioMap, Plan, ReelScript } from "./schema";
import { buildSegments } from "./segments";
import { adminClient } from "./supabase/admin";
import { estimateDuration, estimateWordFractions } from "./timing";
import { seedFor, synthesizeReel } from "./tts";
import { renderReelVideo, videoRenderEnabled, type ReelVideo } from "./video/reel-video";
import { refundUnreadableUpload } from "./usage";
import { notifyFirstReelReady } from "./ready-email";
import { alertOnFailureStreak } from "./failure-alert";
import { alertIfVoiceDown, fullyVoiced, kickVoiceRepair } from "./voice-repair";
import { copyReelFiles, familyReel, findReusableTopic, reusable, topicKey } from "./topic-reuse";
import { draftFits, startReelOne, type ReelOneDraft } from "./reel-one";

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
 * How long one step of making reel 1 took, for the runtime logs (Vercel): `[pipeline] timing plan=5321ms doc=…`.
 * Stages: extract, check (content rules), research (and research_quick), plan, then reel 1's write, voice, video,
 * save and ready (upload to saved).
 */
function logTiming(documentId: string, stage: string, ms: number, note = "") {
  console.info(`[pipeline] timing ${stage}=${Math.round(ms)}ms doc=${documentId}${note ? ` ${note}` : ""}`);
}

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
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status ?? 0;
  if (/declined/i.test(msg)) return "We couldn't turn this document into reels.";
  // Say what actually happened, in plain words (the raw error stays in error_detail for the owner).
  if (status === 429 || status === 529 || /overloaded|rate.?limit/i.test(msg)) return "Unspool was too busy right then. Tap retry in a minute.";
  if (status === 401 || status === 403 || /api.?key|authentication|not scoped/i.test(msg)) return "Our reel writer had a problem on our end, not yours. Tap retry.";
  if (/timed? ?out|timeout|deadline|aborted/i.test(msg)) return "This one took too long to make. Tap retry, or try a shorter document.";
  if (status >= 500) return "Our reel writer hit a hiccup. Tap retry.";
  return "Something went wrong while unspooling. Tap retry.";
}

/**
 * A hiccup worth trying again (a storage or network timeout, a 5xx, the model being overloaded), as opposed to a
 * real failure (the document can't be read, the model declined it).
 */
function transient(err: unknown): boolean {
  if (err instanceof ExtractionError) return false;
  const e = err as { status?: number; statusCode?: number | string; message?: string; name?: string };
  const status = Number(e?.status ?? e?.statusCode);
  if (status === 408 || status === 429 || status >= 500) return true;
  return /timeout|timed out|gateway|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|socket hang up|network|overloaded|rate limit|temporarily/i.test(`${e?.name ?? ""} ${e?.message ?? String(err)}`);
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

/** A typed prompt is stored as `<id>/prompt.txt`: its reels come from web research, not from the file. */
export const PROMPT_FILE = "prompt.txt";
const isPromptDocument = (path: string | null) => Boolean(path?.endsWith(`/${PROMPT_FILE}`));

/**
 * What a typed prompt becomes: a pasted document (a study guide copied from a school portal) is used as it is, up to
 * the tier's word limit; only a topic or question is researched. (Seen in a real session: a full pasted study guide
 * was sent to web research, which added about a minute before reel 1.)
 */
async function promptSource(request: string, maxWords: number) {
  const text = tidyPrompt(request);
  if (!isPastedDocument(text)) return researchedNotes(text);
  const words = text.split(/\s+/).filter(Boolean);
  const kept = words.length > maxWords ? words.slice(0, maxWords).join(" ") : text;
  return { text: kept, pageCount: null, wordCount: Math.min(words.length, maxWords), truncated: words.length > maxWords, method: "text" as const, researched: false };
}

async function researchedNotes(request: string) {
  const ask = request.trim();
  const first = await withRetry(() => researchTopic(ask), 2);
  let notes = first.notes;
  // A short bare name ("unspool.cc", "Notion", "Kahoot") can come back empty where "what is unspool.cc" works: ask
  // that way once more before calling it too vague. Not when the researcher said it isn't a topic at all: asking
  // again only paid for a second research run with the same answer.
  const thin = (n: string | null) => !n || n.split(/\s+/).length < 150;
  if (!first.notATopic && thin(notes) && ask.split(/\s+/).length <= 6 && !/^(what|who|how|why|when|where|explain)\b/i.test(ask)) {
    notes = (await withRetry(() => researchTopic(`What is ${ask}? Explain it.`), 1).catch(() => null))?.notes ?? notes;
  }
  if (!notes || thin(notes)) {
    throw new ExtractionError("That's not specific enough to study. Try naming the topic, class or chapter, like \u201cPhotosynthesis, AP Bio\u201d.");
  }
  const text = `Topic requested: ${request.trim()}\n\n${notes}`;
  return { text, pageCount: null, wordCount: text.split(/\s+/).filter(Boolean).length, truncated: false, method: "text" as const, researched: true };
}

type QuickStart = {
  /** Reel 1's draft and the reels the full plan must keep for it, if the quick pass got that far by now; else null (and it stops). */
  take(): { draft: ReelOneDraft; keep: KeptReels } | null;
  /** Stop the quick pass and drop anything it started. */
  cancel(): void;
};

/**
 * A free account's typed topic: while the full research runs, a quick research pass (fewer searches, notes on the
 * first ideas only) is checked against the content rules, its first two reels are planned from it, and reel 1 is
 * written from it. The full notes then plan the whole topic around that reel 1 (and the reel 2 it promises) and write
 * every later reel. Anything that fails here only means reel 1 is made the usual way, from the full research.
 */
function quickFirstReel(request: string, doc: { id: string; user_id: string | null; ip_hash: string | null; file_name: string }): QuickStart {
  const stop = new AbortController();
  let head: { draft: ReelOneDraft; keep: KeptReels } | null = null;
  let taken = false;
  const run = async () => {
    const ask = request.trim();
    const t0 = Date.now();
    const { notes } = await researchTopic(ask, { quick: true, signal: stop.signal });
    if (stop.signal.aborted || !notes || notes.split(/\s+/).length < 120) return;
    logTiming(doc.id, "research_quick", Date.now() - t0);
    const text = cleanText(`Topic requested: ${ask}\n\n${notes}`);
    // The writer only ever reads checked text: the quick notes get the same check as the full ones (no strike: the
    // person only typed the topic, which passed).
    const t1 = Date.now();
    await enforceContentRules(text, doc, { strike: false });
    logTiming(doc.id, "check_quick", Date.now() - t1);
    if (stop.signal.aborted) return;
    const planning = new AbortController();
    const t2 = Date.now();
    const begin = (p: Plan, partial: boolean) => {
      if (head || stop.signal.aborted || p.reels.length < 2) return;
      const [first, next] = p.reels;
      const draft = startReelOne({ fileName: doc.file_name, text, plan: p, quick: true, partial, fromQuickNotes: true });
      head = { draft, keep: { language: p.language, first: { title: first.title, hook: first.hook, section: first.section }, next: { title: next.title, hook: next.hook } } };
      logTiming(doc.id, "plan_quick", Date.now() - t2, `reels=${p.reels.length}`);
      // Only its first two reels are used: the full notes plan the rest.
      planning.abort();
    };
    const plan = await planSpool(doc.file_name, text, { onProgress: (p) => begin(p, true), signal: planning.signal }).catch(() => null);
    if (plan) begin(plan, false);
  };
  run().catch((err) => {
    if (!stop.signal.aborted) console.warn("[pipeline] quick research for reel 1 skipped", doc.id, errorDetail(err));
  });
  return {
    take() {
      taken = true;
      const h = head;
      if (!h) stop.abort();
      return h;
    },
    cancel() {
      stop.abort();
      if (!taken) head?.draft.drop();
    },
  };
}

export async function processDocument(documentId: string) {
  const processStart = Date.now();
  const db = adminClient();
  const { data: doc } = await db
    .from("documents")
    .update({ status: "extracting", error: null })
    .eq("id", documentId)
    .in("status", ["uploaded", "failed"])
    .eq("no_retry", false)
    .select("id,user_id,ip_hash,file_name,file_path,unlocked,test_mode,process_attempts")
    .maybeSingle<Pick<DocumentRow, "id" | "user_id" | "ip_hash" | "file_name" | "file_path" | "unlocked" | "test_mode" | "process_attempts">>();
  if (!doc) return; // already being processed (or can't be: see no_retry)
  // Every start reads the file again (OCR, research and planning are paid per run). A document that keeps dying
  // part way (the job timing out on a huge scan, say) used to be reset and re-run by the self-healer forever.
  const runs = (doc.process_attempts ?? 0) + 1;
  if (runs > MAX_PROCESS_ATTEMPTS) {
    await db.from("documents").update({ status: "failed", error: "This one took too long to make. Try a shorter document.", no_retry: true }).eq("id", documentId);
    return;
  }
  await db.from("documents").update({ process_attempts: runs }).eq("id", documentId);

  // Reel 1 written ahead (from the plan's first entries, or a typed topic's quick research): dropped on any failure.
  const lead: { draft: ReelOneDraft | null; quick: QuickStart | null } = { draft: null, quick: null };
  try {
    // The owner's tier sets the page limit, and is frozen onto the document at plan time.
    const ent = await ownerEntitlement(doc);
    const plan_ = PLANS[ent.tier];
    // Reel 1's `quick` as generateReel will work it out from the saved document (a free account's short reel 1).
    const quickFirst = Boolean(plan_.watermark && !doc.unlocked && !plan_.longReels);
    let t0 = Date.now();
    const file = await withRetry(async () => {
      const { data, error } = await db.storage.from("documents").download(doc.file_path!);
      if (error) throw error;
      return data;
    }).catch(() => null);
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
    if (topic !== null && quickFirst && !isPastedDocument(topic)) lead.quick = quickFirstReel(topic, doc);
    // A file's read is timed from its download; a typed topic's research from here.
    if (typed !== null) t0 = Date.now();
    const extracted = typed !== null
      ? await promptSource(typed, maxWordsFor(ent.tier))
      : await extractDocument(Buffer.from(await file.arrayBuffer()), doc.file_name, {
          maxPages: plan_.maxPages,
          maxWords: maxWordsFor(ent.tier),
        });
    const researched = "researched" in extracted && extracted.researched;
    logTiming(documentId, researched ? "research" : "extract", Date.now() - t0, extracted.method ? `method=${extracted.method}` : "");
    t0 = Date.now();
    if (typed === null) await enforceContentRules(extracted.text, doc);
    // A researched topic: the notes came from the web, not from the user, and go to the writer and the voice, so they
    // are checked too (without a strike: the user only typed the topic, which passed above).
    else if (researched) await enforceContentRules(extracted.text, doc, { strike: false });
    logTiming(documentId, "check", Date.now() - t0);

    // Postgres refuses text with NUL characters or broken surrogate pairs (PDFs are full of them). The save failed
    // silently, planning carried on, and every reel then failed with "document text missing".
    const text = cleanText(extracted.text);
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

    // Reel 1 starts as soon as the plan's first two entries are in (its outro teases reel 2), not when the whole plan
    // is: same plan, same reel 1. generateReel only adopts it if the saved plan's reels 1 and 2 match it.
    const streamFirst = (p: Plan) => {
      if (lead.draft || p.reels.length < 2) return;
      lead.draft = startReelOne({ fileName: doc.file_name, text, plan: p, quick: quickFirst, partial: true });
      logTiming(documentId, "plan_first", Date.now() - t0, `reels=${p.reels.length}`);
    };
    // A typed topic's reel 1 already written from the quick research (if it's ready by now): the plan keeps it.
    const head = lead.quick?.take() ?? null;
    if (head) lead.draft = head.draft;
    let kept = Boolean(head);
    t0 = Date.now();
    const plan = head
      ? await withRetry(() => planSpool(doc.file_name, text, { keep: head.keep }), 2).catch((err) => {
          // The plan wouldn't keep that reel 1: plan afresh, and reel 1 is written from the full notes.
          console.warn("[pipeline] the plan couldn't keep the quick reel 1, planning afresh", documentId, errorDetail(err));
          head.draft.drop();
          lead.draft = null;
          kept = false;
          return withRetry(() => planSpool(doc.file_name, text, { onProgress: streamFirst }), 2);
        })
      : await withRetry(() => planSpool(doc.file_name, text, { onProgress: streamFirst }), 2);
    logTiming(documentId, "plan", Date.now() - t0, `reels=${plan.reels.length}${kept ? " kept=quick-reel-1" : ""}`);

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
      else if (first) await generateReel(first.id);
    }
  } catch (err) {
    lead.quick?.cancel();
    lead.draft?.drop();
    console.error("[pipeline] processDocument failed", documentId, err);
    // An unreadable file or one that broke the content rules fails the same way every time: retrying it would only
    // pay for the same OCR and moderation again, so it's marked as done for good.
    const final = err instanceof ExtractionError;
    await db.from("documents").update({ status: "failed", error: friendlyError(err), error_detail: errorDetail(err), ...(final ? { no_retry: true } : {}) }).eq("id", documentId);
    // The file couldn't be read, so nothing was made: don't let it count as the free document.
    if (final && !(err instanceof ContentBlockedError) && doc.user_id) await refundUnreadableUpload(documentId, doc.user_id).catch(() => {});
    // A server-side failure (not an unreadable file): tell the owner if uploads are now failing in a row.
    if (!(err instanceof ExtractionError) && !doc.test_mode) await alertOnFailureStreak(documentId).catch((e) => console.error("[pipeline] failure alert failed", e));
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
      title: plan.title,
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
  return true;
}

/**
 * Fill this (claimed, generating) reel from its topic family, when another member already made it: copy its script and
 * files and save it as ready. False when it isn't part of a family, no member has it yet, or the copy didn't work.
 */
async function copyFamilyReel(reel: ReelRow, doc: Pick<DocumentRow, "id" | "long_reels" | "watermark">) {
  const db = adminClient();
  // On its own (an older database without the column must still make reels).
  const { data: fam, error } = await db.from("documents").select("reused_from").eq("id", doc.id).maybeSingle<{ reused_from: string | null }>();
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

/** Queue every reel that isn't done or in flight (used after reel 1, after each reel, after unlocking, and for retries). */
export async function queueRemainingReels(documentId: string, opts: { includeFirst?: boolean; pendingOnly?: boolean } = {}) {
  const db = adminClient();
  const [{ data: reels }, { data: doc }] = await Promise.all([
    db.from("reels").select("id,index,status,started_at,attempts").eq("document_id", documentId).order("index"),
    db.from("documents").select("credit_reels,unlocked,priority").eq("id", documentId).maybeSingle<Pick<DocumentRow, "credit_reels" | "unlocked" | "priority">>(),
  ]);
  const funded = doc?.unlocked ? Infinity : doc?.credit_reels ?? 0;
  const rows = (reels ?? []) as Pick<ReelRow, "id" | "index" | "status" | "started_at" | "attempts">[];
  // The priority queue: standard documents keep a few reels in flight and the rest wait their turn.
  let slots = doc?.priority ? Infinity : STANDARD_IN_FLIGHT - rows.filter((r) => r.status === "generating" && !isStale(r)).length;
  const picked: string[] = [];
  for (const r of rows) {
    if (slots <= 0) break;
    if (r.index === 1 && !opts.includeFirst) continue;
    if (r.index > funded || r.attempts >= LIMITS.maxReelAttempts) continue; // unpaid, or failed for good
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
    .update({ status: "generating", started_at: runStart, attempts: reel.attempts + 1, error: null })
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

  try {
    const { data: doc } = await db
      .from("documents")
      .select("id,user_id,ip_hash,file_name,extracted_text,doc_type,sensitive,language,unlocked,title,long_reels,watermark,created_at")
      .eq("id", reel.document_id)
      .single<Pick<DocumentRow, "id" | "user_id" | "ip_hash" | "file_name" | "extracted_text" | "doc_type" | "sensitive" | "language" | "unlocked" | "title" | "long_reels" | "watermark" | "created_at">>();
    if (!doc?.extracted_text) throw new Error("document text missing");
    // The paid look (long reels, no watermark) is decided by the plan the account has NOW, not the one it had when the
    // document was planned: reels dripped after a trial or a lapsed week used to keep the paid settings for good.
    const nowPlan = PLANS[(await ownerEntitlement(doc)).tier];
    if (!doc.unlocked) {
      doc.long_reels = doc.long_reels && nowPlan.longReels;
      doc.watermark = doc.watermark || nowPlan.watermark;
    }

    // A typed topic that shares its plan with others (src/lib/topic-reuse.ts): if one of them already made this reel,
    // copy it instead of writing it again, so everyone who typed the topic gets the same reel.
    if (!edit && (await copyFamilyReel(reel, doc))) {
      if (reel.index === 1) await notifyFirstReelReady(reel.document_id).catch((e) => console.error("[pipeline] ready email failed", reelId, e));
      if (!(await settleDocument(reel.document_id))) await queueRemainingReels(reel.document_id, { pendingOnly: true });
      return;
    }

    const { data: siblings } = await db
      .from("reels")
      .select("index,title,hook,section")
      .eq("document_id", reel.document_id)
      .order("index");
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
    const draft = firstReel ? opts.draft : undefined;
    const fits = Boolean(draft && draftFits(draft, { fileName: doc.file_name, text: doc.extracted_text, plan, quick }));
    if (draft && !fits) {
      console.info("[pipeline] reel 1 written ahead no longer fits the saved plan, writing it again", reelId);
      draft.drop();
    }
    const ahead = draft && fits ? await draft.result : null;
    const used = ahead && "script" in ahead ? ahead : null;
    // Reel 1 is the one being waited on: always the standard length (long reels start from reel 2), so it's quick.
    const script: ReelScript = used
      ? used.script
      : await writeReelScript({ fileName: doc.file_name, text: doc.extracted_text, plan, index: reel.index, long: doc.long_reels && reel.index !== 1, edit, quick });
    if (firstReel) {
      const note = used ? " written-ahead" : draft ? " written-ahead-unused" : "";
      logTiming(doc.id, "write", used ? used.ms : Date.now() - writeStart, `reel=1 waited=${Date.now() - writeStart}ms${note}`);
    }

    // Then the rest of the reels that are paid for (none on free: the drip generates on demand), sent off alongside
    // reel 1's voice rather than before it.
    if (reel.index === 1 && !edit) queued = queueRemainingReels(reel.document_id).catch((err) => console.error("[pipeline] queueing the other reels failed", reelId, err));
    if (!(await stillOurs())) return;

    const voiceStart = Date.now();
    const segments = buildSegments(script);
    const clips = new Map<string, Buffer>();
    // The whole reel's voice in one go (one take where the provider allows it), then each line's clip uploaded.
    const voiced = await synthesizeReel(
      segments.map((s) => s.speech),
      { language: doc.language, seed: seedFor(reelId) },
    );
    const stamp = edit ? `e${Date.now()}` : `${reel.attempts + 1}`;
    const entries = await mapLimit(segments, 8, async (seg, i) => {
      const tts = voiced[i];
      if (!tts) {
        return [seg.key, { duration: estimateDuration(seg.speech), words: estimateWordFractions(seg.speech) }] as const;
      }
      const path = `${reel.document_id}/${reel.index}/${seg.key}-${stamp}.mp3`;
      // Storage sometimes times out (a 504): retry the upload rather than failing the whole reel.
      await withRetry(async () => {
        const { error } = await db.storage.from("audio").upload(path, tts.audio, { contentType: "audio/mpeg", upsert: true });
        if (error) throw error;
      });
      clips.set(seg.key, tts.audio);
      return [seg.key, { path, duration: tts.duration, words: tts.words, exact: tts.exact }] as const;
    });
    const audio: AudioMap = Object.fromEntries(entries);
    if (firstReel) logTiming(doc.id, "voice", Date.now() - voiceStart, `reel=1 lines=${segments.length} voiced=${clips.size}`);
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
        if (firstReel) logTiming(doc.id, "video", Date.now() - videoStart, `reel=1 ${video ? "rendered" : "skipped"}`);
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
      const { error } = await db.from("reels").update({ ...ready, video_path: null, video_meta: null }).eq("id", reelId).eq("status", "generating");
      // Before the video columns exist (migration not applied yet), save without them.
      if (error) await db.from("reels").update(ready).eq("id", reelId).eq("status", "generating");
    }
    if (firstReel) {
      logTiming(doc.id, "save", Date.now() - saveStart, "reel=1");
      const since = Date.parse(doc.created_at);
      if (Number.isFinite(since)) logTiming(doc.id, "ready", Date.now() - since, `reel=1 job=${Date.now() - startedAt}ms`);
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
    // A temporary hiccup (storage timeout, network, overloaded model): put the reel back in the queue and try again
    // straight away, so the user keeps seeing it being made instead of "That didn't work".
    if (transient(err) && reel.attempts + 1 < LIMITS.maxReelAttempts) {
      await db.from("reels").update({ status: "pending", error: null, error_detail: errorDetail(err) }).eq("id", reelId).eq("status", "generating");
      await dispatch({ name: "reel", reelId }).catch((e) => console.error("[pipeline] re-queue failed", e));
      return;
    }
    await db.from("reels").update({ status: "failed", error: friendlyError(err), error_detail: errorDetail(err) }).eq("id", reelId);
    // Out of attempts: this reel failed for good, so give its credit back.
    if (reel.attempts + 1 >= LIMITS.maxReelAttempts) await refundReel(reelId);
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
 * unlocked, which puts the document back to "scripting"), so only paid ones are counted. True when settled.
 */
export async function settleDocument(documentId: string) {
  const db = adminClient();
  const { data: paid } = await db.from("documents").select("credit_reels,unlocked").eq("id", documentId).maybeSingle<Pick<DocumentRow, "credit_reels" | "unlocked">>();
  let waiting = db
    .from("reels")
    .select("id", { count: "exact", head: true })
    .eq("document_id", documentId)
    .in("status", ["pending", "generating"]);
  if (paid && !paid.unlocked) waiting = waiting.lte("index", paid.credit_reels ?? 0);
  const { count, error } = await waiting;
  if (error || count !== 0) return false;
  await db.from("documents").update({ status: "ready" }).eq("id", documentId).eq("status", "scripting");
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
  if (doc.status !== "scripting") return;
  // Every paid reel already settled (ready or failed) but the document never flipped: finish it now.
  if (await settleDocument(doc.id)) return;
  const firstReady = reels.find((r) => r.index === 1)?.status === "ready";
  // Reels waiting their turn in the standard queue aren't orphans: only refill the in-flight slots.
  let slots = doc.priority ? Infinity : STANDARD_IN_FLIGHT - reels.filter((r) => r.status === "generating" && !isStale(r)).length;
  for (const r of reels) {
    if (r.index > playable) continue; // not paid for: never generated
    const orphaned = r.status === "pending" && age > 60_000 && (r.index === 1 || firstReady);
    if (isStale(r)) await dispatch({ name: "reel", reelId: r.id });
    else if (orphaned && slots > 0) {
      slots--;
      await dispatch({ name: "reel", reelId: r.id });
    }
  }
}
