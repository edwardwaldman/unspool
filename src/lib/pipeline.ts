import { ContentBlockedError, enforceContentRules } from "./moderation";
import { researchTopic, writeReelScript, planSpool } from "./claude";
import { LIMITS } from "./config";
import { fundPlannedDocument, ownerEntitlement, refundReel } from "./credits";
import { PLANS, maxWordsFor } from "./plans";
import type { DocumentRow, ReelRow } from "./db-types";
import { ExtractionError, extractDocument } from "./extract";
import { isPastedDocument, tidyPrompt } from "./prompt-text";
import { dispatch } from "./jobs";
import type { AudioMap, Plan } from "./schema";
import { buildSegments } from "./segments";
import { adminClient } from "./supabase/admin";
import { estimateDuration, estimateWordFractions } from "./timing";
import { synthesize } from "./tts";
import { renderReelVideo, videoRenderEnabled, type ReelVideo } from "./video/reel-video";
import { refundUnreadableUpload } from "./usage";
import { notifyFirstReelReady } from "./ready-email";
import { alertOnFailureStreak } from "./failure-alert";
import { alertIfVoiceDown } from "./voice-repair";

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

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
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
  let notes = await withRetry(() => researchTopic(ask), 2);
  // A short bare name ("unspool.cc", "Notion", "Kahoot") can come back empty where "what is unspool.cc" works: ask
  // that way once more before calling it too vague.
  const thin = (n: string | null) => !n || n.split(/\s+/).length < 150;
  if (thin(notes) && ask.split(/\s+/).length <= 6 && !/^(what|who|how|why|when|where|explain)\b/i.test(ask)) {
    notes = (await withRetry(() => researchTopic(`What is ${ask}? Explain it.`), 1).catch(() => null)) ?? notes;
  }
  if (!notes || thin(notes)) {
    throw new ExtractionError("That's not specific enough to study. Try naming the topic, class or chapter, like \u201cPhotosynthesis, AP Bio\u201d.");
  }
  const text = `Topic requested: ${request.trim()}\n\n${notes}`;
  return { text, pageCount: null, wordCount: text.split(/\s+/).filter(Boolean).length, truncated: false, method: "text" as const, researched: true };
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

  try {
    // The owner's tier sets the page limit, and is frozen onto the document at plan time.
    const ent = await ownerEntitlement(doc);
    const plan_ = PLANS[ent.tier];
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
    if (typed !== null) await enforceContentRules(typed, doc);
    const extracted = typed !== null
      ? await promptSource(typed, maxWordsFor(ent.tier))
      : await extractDocument(Buffer.from(await file.arrayBuffer()), doc.file_name, {
          maxPages: plan_.maxPages,
          maxWords: maxWordsFor(ent.tier),
        });
    if (typed === null) await enforceContentRules(extracted.text, doc);
    // A researched topic: the notes came from the web, not from the user, and go to the writer and the voice, so they
    // are checked too (without a strike: the user only typed the topic, which passed above).
    else if ("researched" in extracted && extracted.researched) await enforceContentRules(extracted.text, doc, { strike: false });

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

    const plan = await withRetry(() => planSpool(doc.file_name, text), 2);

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

    await db
      .from("documents")
      .update({
        status: "scripting",
        title: plan.title,
        doc_type: plan.doc_type,
        sensitive: plan.sensitive,
        language: plan.language?.trim().slice(0, 40) || null,
        reel_count: plan.reels.length,
        priority: plan_.priority,
        long_reels: plan_.longReels,
        // The trial gets Plus limits, so no watermark either.
        watermark: plan_.watermark && !doc.unlocked,
      })
      .eq("id", documentId);

    // Pay for it: one credit per planned reel on paid tiers (as many as are left), reel 1 on free.
    // Reels past what was paid for stay locked and are never generated until unlocked.
    // Owner test mode: reel 1 only (no credits spent); "Make next reel" in the owner panel funds one more at a time.
    const funded = doc.test_mode ? 1 : doc.unlocked ? plan.reels.length : await fundPlannedDocument(documentId, ent, plan.reels.length, doc.ip_hash);
    if (doc.test_mode) await db.from("documents").update({ credit_reels: 1, unlocked: false }).eq("id", documentId);
    if (doc.unlocked) await db.from("documents").update({ credit_reels: funded }).eq("id", documentId);
    if (funded === 0) {
      await db.from("documents").update({ status: "ready" }).eq("id", documentId);
      return;
    }

    // Reel 1 first, right here in this job (no second invocation to spin up: the first reel is what the user is
    // waiting on); it queues the rest once its script is written (so they reuse the warm prompt cache).
    // Research can take a minute; if it did, give reel 1 its own job so it gets a full time budget.
    const first = reels.find((r) => r.index === 1);
    if (first && Date.now() - processStart > 60_000) await dispatch({ name: "reel", reelId: first.id });
    else if (first) await generateReel(first.id);
  } catch (err) {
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
  for (const r of rows) {
    if (slots <= 0) break;
    if (r.index === 1 && !opts.includeFirst) continue;
    if (r.index > funded || r.attempts >= LIMITS.maxReelAttempts) continue; // unpaid, or failed for good
    if (r.status === "pending" || (!opts.pendingOnly && (r.status === "failed" || isStale(r)))) {
      await dispatch({ name: "reel", reelId: r.id });
      slots--;
    }
  }
}

export async function generateReel(reelId: string) {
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
      .select("id,user_id,ip_hash,file_name,extracted_text,doc_type,sensitive,language,unlocked,title,long_reels,watermark")
      .eq("id", reel.document_id)
      .single<Pick<DocumentRow, "id" | "user_id" | "ip_hash" | "file_name" | "extracted_text" | "doc_type" | "sensitive" | "language" | "unlocked" | "title" | "long_reels" | "watermark">>();
    if (!doc?.extracted_text) throw new Error("document text missing");
    // The paid look (long reels, no watermark) is decided by the plan the account has NOW, not the one it had when the
    // document was planned: reels dripped after a trial or a lapsed week used to keep the paid settings for good.
    const nowPlan = PLANS[(await ownerEntitlement(doc)).tier];
    if (!doc.unlocked) {
      doc.long_reels = doc.long_reels && nowPlan.longReels;
      doc.watermark = doc.watermark || nowPlan.watermark;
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
    // Reel 1 is the one being waited on: always the standard length (long reels start from reel 2), so it's quick.
    const script = await writeReelScript({ fileName: doc.file_name, text: doc.extracted_text, plan, index: reel.index, long: doc.long_reels && reel.index !== 1, edit, quick });

    // Then the rest of the reels that are paid for (none on free: the drip generates on demand).
    if (reel.index === 1 && !edit) await queueRemainingReels(reel.document_id);
    if (!(await stillOurs())) return;

    const segments = buildSegments(script);
    const clips = new Map<string, Buffer>();
    const entries = await mapLimit(segments, 8, async (seg) => {
      const tts = await synthesize(seg.speech);
      if (!tts) {
        return [seg.key, { duration: estimateDuration(seg.speech), words: estimateWordFractions(seg.speech) }] as const;
      }
      const path = `${reel.document_id}/${reel.index}/${seg.key}-${edit ? `e${Date.now()}` : reel.attempts + 1}.mp3`;
      // Storage sometimes times out (a 504): retry the upload rather than failing the whole reel.
      await withRetry(async () => {
        const { error } = await db.storage.from("audio").upload(path, tts.audio, { contentType: "audio/mpeg", upsert: true });
        if (error) throw error;
      });
      clips.set(seg.key, tts.audio);
      return [seg.key, { path, duration: tts.duration, words: tts.words, exact: tts.exact }] as const;
    });
    const audio: AudioMap = Object.fromEntries(entries);

    // Video (images + ffmpeg). Best effort: any failure keeps the animated player for this reel.
    let video: ReelVideo | null = null;
    // No voice at all (the voice service is down): no video either, it would be silent for good. The clips get
    // added later by repairVoiceless, and the animated player uses them.
    const voiced = clips.size > 0;
    if (videoRenderEnabled() && voiced && (await stillOurs())) {
      try {
        // Free tier: burn in a small watermark (frozen on the document at plan time from the owner's tier).
        const watermark = doc.watermark && !doc.unlocked;
        video = await renderReelVideo({ reel, script, segments, audio, clips, deadline: startedAt + REEL_BUDGET_MS, watermark });
      } catch (err) {
        console.error("[pipeline] video render failed, keeping the animated player", reelId, err);
      }
    }

    const ready = { status: "ready" as const, script_json: script, audio_paths: audio, error: null, error_detail: null, ...(edit ? { edit_request: null } : {}) };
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

    if (!voiced && segments.length) await alertIfVoiceDown(reelId).catch((err) => console.error("[pipeline] voice alert failed", err));

    // The first reel of a document just finished (only once: a ready reel is never generated again): email the owner a link.
    if (reel.index === 1 && !edit) {
      const { data: now } = await db.from("reels").select("status").eq("id", reelId).maybeSingle<{ status: string }>();
      if (now?.status === "ready") await notifyFirstReelReady(reel.document_id).catch((e) => console.error("[pipeline] ready email failed", reelId, e));
    }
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
