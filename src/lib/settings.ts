import { cache } from "react";
import { quizWaitSeconds } from "./quiz-wait";
import { adminClient } from "./supabase/admin";

/** Site-wide switches from the owner panel (public.app_settings, one row). */
export type AppSettings = { openAccess: boolean; ownerNetworks: string[]; ownerSeen: { hash: string; at: number }[] };

/** Read once per request. A failed read means normal limits, so a database hiccup never lifts them. */
export const appSettings = cache(async (): Promise<AppSettings> => {
  const { data, error } = await adminClient().from("app_settings").select("open_access,owner_ip_hashes").eq("id", true).maybeSingle();
  if (error) console.error("[settings] read failed", error);
  const seen = parseNetworks((data?.owner_ip_hashes as string[] | null) ?? []);
  return { openAccess: Boolean(data?.open_access), ownerNetworks: seen.filter((n) => Date.now() - n.at < OWNER_NETWORK_TTL).map((n) => n.hash), ownerSeen: seen };
});

/**
 * How long a network stays trusted after the owner was last seen on it. Trust used to be forever, so signing in once
 * on school or café wifi lifted the limits for everyone on it for good.
 */
const OWNER_NETWORK_TTL = 7 * 24 * 3600e3;

/** Stored as "hash@lastSeenMs"; a bare hash (stored before expiry existed) counts as long expired. */
function parseNetworks(raw: string[]) {
  return raw.map((r) => {
    const [hash, at] = r.split("@");
    return { hash, at: Number(at) || 0 };
  });
}

/**
 * Switches for the reel pipeline, kept in public.app_settings.pipeline_flags (jsonb) so they can be flipped in the
 * database without a deploy, e.g.
 *   update app_settings set pipeline_flags = pipeline_flags || '{"lean_writer": true}' where id;
 * A missing column, a missing key or a failed read means the default (the behaviour before the flag existed).
 */
export type PipelineFlags = {
  /** Writer skips image_prompt and the 3D scene (and the 3D parts of its guide) when reels are flat and no video is rendered. Default off. */
  lean_writer?: boolean;
  /** Writer runs without thinking (Haiku-class writer only). Default off. */
  writer_no_thinking?: boolean;
  /** Model for photo and scanned-PDF reading: "sonnet", "haiku" or "opus". Default Opus. */
  ocr_model?: string;
  /** Model for typed-topic research (the quick pass too): "sonnet", "haiku" or "opus". Default Opus. */
  research_model?: string;
  /** Content check and topic title at low effort with room to answer; "no_thinking" also turns thinking off. Default off. */
  content_check_low_effort?: boolean | "no_thinking";
  /** Paid reels past the first few are made just ahead of the viewer, not all at once. Default on (false = off). */
  jit_reels?: boolean;
  /** Just-in-time reels: how many reels to keep made ahead of the furthest one reached (default 3). */
  jit_ahead?: number;
  /** Just-in-time reels: reels made straight away, before anything is watched (default 3). */
  jit_first?: number;
  /** Stage timings and token usage saved to public.pipeline_timings. Default on (false = off). */
  durable_timings?: boolean;
  /**
   * Reel 1 written ahead (a typed topic's quick draft, or a file's draft from the streaming plan) is voiced as soon as
   * its script is written, while the full research and plan carry on, instead of once its reel is saved and paid for.
   * Same lines, voice, model and settings; the take's seed comes from the document instead of the reel (the reel row
   * doesn't exist yet), so it's a different take of the same read. Used only if the saved reel 1 is that same script;
   * a draft that's dropped wastes its voice (one take). Default off.
   */
  prevoice_reel_one?: boolean;
  /**
   * A typed topic's reel 1 written from the quick research is kept even when the full plan judged doc_type or
   * sensitive differently from the quick plan (it was rewritten from scratch, about 30 s). Default off.
   */
  quick_draft_loose_fit?: boolean;
  /**
   * A free typed topic's reel 1, written ahead from the quick research, is saved and paid for as soon as the full
   * plan's title, type, language and first two reels have streamed in, instead of once the whole plan is (a 13-reel
   * plan took 16 s, while reel 1 and its voice were already done). Same script, same voice, same plan; the document
   * stays "planning" (so it keeps polling and isn't reused) until the whole plan is saved. Only when the draft fits
   * those first entries and its funding doesn't depend on the reel count (not with top-up credits). If the plan fails
   * after reel 1 was paid for, the reels planned so far are kept (and the topic isn't offered for reuse) instead of
   * failing a document whose reel 1 is playing. "quick" goes further: reel 1 is saved from the quick plan itself as soon
   * as the quick pass has written it, without waiting for the full research (about 25-35 s), and the quick notes stand in
   * as the document's text until the full notes replace them (or for good, if the full research fails). Reel 1 then rests
   * on the quick plan's sensitive / doc_type judgement (the owner's call, 2026-12-07: "Yes quick first look"); the
   * document and the rest of the plan follow the full research. Default off.
   */
  early_reel_one?: boolean | "quick";
  /**
   * early_reel_one for reel 1 written from the plan as it streams in (a file, a paste, or a typed topic whose quick pass
   * missed): the free reel 1 is saved, paid for and made as soon as its script is written, while the rest of the plan is
   * still streaming, instead of once the whole plan is saved. Same script, same voice, same plan entries (reels 1 and 2
   * are what it was written from), same funding; only the order changes. Measured before (Dec 8-10): on 7 of 25 free
   * files the whole plan (12-15 reels) was still streaming after reel 1 was written, holding it back 0.3-10 s (a plan sent
   * back for its reel count: 10 s), and reel 1's shorter script (Dec 10) makes that more common. As with early_reel_one,
   * the document stays "planning" until the whole plan is saved, a plan sent again keeps reels 1 and 2, and if the plan
   * fails after reel 1 was paid for, the reels planned so far stand (the document isn't failed under a playing reel 1).
   * Only for the free reel and owner test mode. Default off.
   */
  early_reel_one_files?: boolean;
  /** The planner runs without thinking (Haiku-class planner only): its first reels stream in sooner. Default off. */
  planner_no_thinking?: boolean;
  /**
   * Reel 1's voice (the one being waited on) in two ElevenLabs takes made at the same time instead of one, each given
   * the other half's text as context (previous_text / next_text): about 6 s instead of 10. true = split just before
   * the quiz question (a natural new section); "half" = at the line nearest half the characters (a little faster, but
   * the lines after the seam came out 8-16% slower than in one take). Same voice, settings, seed and characters billed;
   * a failed half is voiced line by line as before. Later reels keep one take. Default off.
   */
  voice_split_take?: boolean | "half";
  /**
   * The ElevenLabs model every reel is voiced with (reel 1 voiced ahead, each reel's own take and its line-by-line
   * fallback, and voice repair), e.g. "eleven_v4_turbo": v4's low-latency sibling, same voice, settings and seed.
   * Measured 2026-12-07 on six made-up reel-1 scripts: a take in 5.3-7.1 s instead of 8.6-16.0 s (reel 1 about 4.5 s
   * sooner, for files and topics alike), half the characters billed, the same words heard back by speech-to-text and
   * exact word timings on every line; but it is a different read (each line's pace and pitch differ from v4's by up to
   * about 25%), so the owner's ear decides. Only ElevenLabs model ids ("eleven_..."); anything else, or unset, keeps
   * ELEVENLABS_MODEL (else eleven_v4). Only matters while ElevenLabs is the voice (TTS_PROVIDER). Default off.
   */
  voice_model?: string;
  /**
   * Reel 1 (the one being waited on) plays once its first lines are voiced instead of after its whole take: the take is
   * read through ElevenLabs' streaming endpoint (/stream/with-timestamps, same request, voice, model, seed and
   * characters billed), each line is cut and saved as soon as the pause after it has arrived, and the reel is shown
   * with the lines voiced so far while the rest land (src/lib/reel-stream.ts). The player holds on a line whose voice
   * hasn't landed yet for a few seconds, then carries on without it. A stream that breaks part-way has its remaining
   * lines read by the ordinary take, then line by line, as before. Works with voice_split_take, voice_model and
   * prevoice_reel_one. true = playable from the first voiced line; a number = from that many lines. Not while reels are
   * rendered as video. Measured on the wire 2026-12-07: a v4 take's first line complete at ~2.1 s of ~11.6 s (turbo
   * ~1.1 s), every line ahead of playback. Default off.
   */
  stream_reel_one?: boolean | number;
  /**
   * The writer is told, right before it writes, that each wrong quiz option must be a mistake a real student would
   * make, and a quiz with a throwaway option ("none of the above", "I don't know") is sent back once. Default off.
   */
  quiz_plausible_distractors?: boolean;
  /**
   * A plan sent back only because it had too few or too many reels is asked again with its own reels 1 and 2 kept word
   * for word (title, hook and reel 1's section, as a typed topic's quick reel 1 is kept), so reel 1, already being
   * written from them (and maybe voiced), still fits instead of being written and voiced again (seen live: +15 s).
   * Default off.
   */
  plan_retry_keeps_reel_one?: boolean;
  /**
   * The content check runs alongside planning and writing instead of before them: nothing is saved, shown, paid for or
   * voiced until it has passed (the document's text, its planned reels, reel 1 and its voice all wait for it), and a
   * blocked document fails exactly as before (same error, same strike) with the plan and any draft stopped. Applies to
   * a file's text, a typed topic's full notes (not with early_reel_one "quick", which needs their verdict to choose its
   * notes) and its quick notes; what someone types is still checked before it is researched. About 0.5 s sooner.
   * Default off.
   */
  content_check_alongside?: boolean;
  /**
   * A written reel that fails only the quiz rules gets just its quiz rewritten (a small call on the same model, then
   * once on the stronger one) instead of the whole reel, with the same rules checked on the result. Only if both fail
   * is the whole reel rewritten on the stronger model, as before. Seen live: a typed reel 1 at 76 s instead of ~37 s
   * after two full rewrites for its quiz. Default off.
   */
  quiz_repair?: boolean;
  /**
   * Not the pipeline: the player. The end-of-reel quiz waits this many seconds (3-30, suggested 7) for a tap once the
   * question has been read, instead of showing the answer after 1.5 s: the ring stays calm (coral only for its last 2 s)
   * and a "Show answer" button reveals it at once. Recordings keep their own timing; the reel still moves on by itself
   * once the answer is shown. A reel whose quiz nobody answers runs up to that many seconds longer. The player reads it
   * once per page load (GET /api/quiz-wait, cached for a minute), via quizWaitSetting below. 0, unset or not a number =
   * the 1.5 s countdown, as before. Default off, e.g.
   *   update app_settings set pipeline_flags = pipeline_flags || '{"quiz_wait_seconds": 7}' where id;
   */
  quiz_wait_seconds?: number;
  /**
   * A free typed topic's quick research (reel 1's notes) asks for shorter notes (200-300 words on the first idea or
   * two), one direct web search (no second search, no filtering the results with code) and no thinking before it
   * searches (it still thinks once the results are in); "no_thinking" turns thinking off altogether. Measured live
   * without it: 10.5 s with one search, 14.8 s with a second. The full research is unchanged. Default off.
   */
  quick_research_lean?: boolean | "no_thinking";
  /**
   * The writer asks for structured output first, as it did before: the API refuses the reel schema ("The compiled grammar
   * is too large") and the write is sent again as prompted JSON, a wasted request on every reel a fresh server instance
   * writes. Off (the default), the writer goes straight to that same prompted request. Set true to try structured output
   * again (e.g. once the API accepts the schema). Default off.
   */
  writer_structured_json?: boolean;
  /**
   * A document's processing (reading, research, planning, reel 1) runs after the response of the request that started
   * it (the upload's start, or a typed topic's upload), instead of in a job invocation of its own reached by a second
   * HTTP request: the job's dispatch round trip and the new invocation's start-up are skipped. Same work, same code,
   * same 300 s limit (those routes allow it); later reels are still dispatched as jobs of their own. Measured in the
   * "start" timing (note inline=1). Default off.
   */
  inline_process_start?: boolean;
  /**
   * The model for a free typed topic's quick research pass only (reel 1's notes): "haiku", "sonnet" or "opus". Unset
   * keeps research_model's (else the default). The full research is unchanged. Haiku writes about twice as fast as
   * Sonnet (Dec 11: reel 1's writer ~4.5 ms per output token; the Sonnet quick pass ~8 ms), and the quick pass was 4.5-8.7 s
   * of every typed reel 1's wait. Untested on the web search tool's lean settings: a refused request makes the quick pass
   * fail, and reel 1 then waits for the full research (about 30 s), so try it on a few topics first. Default off.
   */
  quick_research_model?: string;
  /**
   * A free typed topic's quick notes (reel 1's) are written from what the model already knows, with no web search, in
   * the lean quick pass's length (200-300 words): true = the script model (Haiku-class), or "sonnet" / "opus". A topic it
   * doesn't know well (recent, niche, local, a particular site, app, product, company or person) comes back asking for a
   * search, and the web quick pass, started alongside, is used as before; when it isn't needed it's stopped (its search
   * and input are usually paid for by then: about $0.03 a topic). Reel 1's facts then rest on the model's knowledge, not
   * on sources it read, so the owner's A/B decides (scripts/reel-lab/ab-quick-notes.ts). The full research, the plan and
   * every later reel are unchanged. Expected: reel 1 about 5 s sooner for typed topics. Default off.
   */
  quick_notes_from_knowledge?: boolean | string;
  /**
   * The writer and the planner are asked for their JSON on one line (no indentation or line breaks): the same fields in
   * fewer output tokens, and both are on reel 1's path (the writer is ~4.5 ms per output token, 690-1000 tokens). Only
   * the layout of the JSON is asked for, but it is a prompt change, so the owner's A/B decides (scripts/reel-lab/ab.ts).
   * Timing notes say compact=1. Default off.
   */
  compact_json?: boolean;
  /**
   * Photos and scanned PDFs are read with thinking off. Reading is copying text out, with nothing to reason about, yet
   * dense pages came back at ~3 output tokens a word (a 651-word photo: 1,938 tokens, 10.1 s; 859 words: 2,532 tokens,
   * 12.6 s; Dec 10), about twice what the words themselves take, and a photo's reading is all on reel 1's path.
   * Expected: dense photos about 4-6 s sooner. It changes what the reader writes, so compare first (word-level diffs on
   * the same photos: scripts/reel-lab/ocr-compare.ts). Timing notes say nothink=1. Default off.
   */
  ocr_no_thinking?: boolean;
  /**
   * Reel 1's beats (the hook and body lines, voice_split_take's first take) are voiced as soon as the writer has written
   * them, while it is still writing the quiz and outro (the writer's reply is streamed for it), instead of once the whole
   * script is done. Same lines, voice, model, seed and characters billed; the one difference is that take is read
   * without the quiz and outro as what follows (ElevenLabs next_text), as they aren't written yet. The quiz and outro
   * take is the same request as before. Used only when the finished script's beats are those exact lines (a rewrite,
   * say, makes them differ: then voiced as usual and the early take is wasted). Needs prevoice_reel_one and
   * voice_split_take true; ElevenLabs only. Expected: reel 1 about 0.5 s sooner, every input type. Timing notes say
   * early=1 head_start=..ms (or early=unused). Default off.
   */
  voice_while_writing?: boolean;
  /**
   * Reel 1 is written straight from the text instead of waiting for the plan's first two entries (2.0-3.5 s, Dec 10-11),
   * or for a typed topic, the quick plan's (about 2.2 s): its writer first decides reel 1 and reel 2 itself, in fields it
   * writes before the reel (the planner's own rules for the language, document type, sensitivity, titles, hooks and
   * sections), then writes reel 1 to them. The plan is asked for as soon as those fields are in (about 1 s), keeping the
   * two reels word for word (and, for a file, the document type and sensitivity), exactly as a typed topic's quick
   * reel 1 is kept. For files only where reel 1 is saved early (early_reel_one_files: the free reel, owner test mode).
   * If the fields don't come within 5 s, planning goes on as before. What changes is who picks reel 1 and reel 2 (the
   * writer, with the whole text in view, instead of the planner), so the owner's A/B decides. Expected: reel 1 about
   * 2 s sooner for files and typed topics. Timing rows: one_shot_header / one_shot_missed, plan "kept=one-shot".
   * Default off.
   */
  one_shot_reel_one?: boolean;
  /**
   * Reel 1's writer isn't asked for "index", "title" or "summary" (fewer output tokens on the reel being waited on).
   * index and title were already overwritten in code with the plan's (writeReelScript), so those two change nothing the
   * player shows; summary (the caption under the reel and the summary sheet) is built in code from the lesson's own
   * spoken lines instead of written by the model. Expected: ~40-60 output tokens less, ~0.2 s off reel 1's writer.
   * Timing rows: call_write notes carry "lf=1". Default off (the caption text changes).
   */
  reel_one_lean_fields?: boolean;
  /** Reel 1 written with 3 beats (the hook and 2) like the reels after it, instead of 4. Timing notes say b3=1. Default off. */
  reel_one_three_beats?: boolean;
  /**
   * Reel 2's writer is shown everything reel 1 (already made) says, line by line, and told not to teach it again. With
   * one_shot_reel_one, reel 1's writer picks its own part of the text and the plan only knows that part by a one-line
   * section note, so reel 2 sometimes retaught reel 1 (Dec 13 audit). Reel 2 only, never an edit, and only when reel 1
   * is ready. A prompt change to reel 2: the owner's blind A/B decides. Timing notes say saw_r1=1. Default off.
   */
  reel_two_sees_reel_one?: boolean;
  /**
   * A scanned PDF longer than this many pages (true: 3; a number: 1-10) has its opening pages read first, on their own,
   * and reel 1 made from them (the quick pass a typed topic gets), while the rest of the file is read at the same time
   * in parts (scan_chunk_pages each). The plan for the other reels waits for the whole text and keeps reel 1 and the
   * reel 2 it promises. Same reader, same pages read; owner's request (Dec 13). Timing rows: extract (the opening
   * pages), call_ocr / call_ocr_rest, ocr_rest (the whole text). Default off.
   */
  scan_first_pages?: boolean | number;
  /** scan_first_pages: pages per read for the rest of the scan (default 8, 2-30). */
  scan_chunk_pages?: number;
  /**
   * A text file (PDF with text, DOCX, PPTX, TXT, MD, paste) much longer than this many words (true: 1500; a number:
   * 500-5000) has reel 1 written (one_shot_reel_one) from its opening words only, told it is the opening of a longer
   * document; the plan and every later reel still read the whole text. src/lib/opening-words.ts. Timing note on
   * call_write: first_words=<n>/<total>. Default off.
   */
  text_first_words?: boolean | number;
  /**
   * A short reel's spoken lines and outro, when over their word caps, are cut only where a sentence or clause ends;
   * a line with no clean cut is kept whole (a few words over the cap) instead of being cut mid-phrase (~1 beat in 10
   * and ~1 outro in 3 read "…that can still do all." in the Dec 14 reel-lab run). Timing note on call_write: ct=1.
   */
  clean_trim?: boolean;
  /**
   * The writer's fixed rules (~14.6k tokens, the same for every document) sent in the system prompt before the
   * document, cached, instead of uncached after it: a new upload reads them from the cache. true: 5-minute cache;
   * "1h": an hour (dearer to write). Timing note rules_first=1|1h on call_write; compare cache_read. Default off.
   */
  writer_rules_first?: boolean | "1h";
  /**
   * A typed topic's known notes (quick_notes_from_knowledge) get a lower output cap (true: 480 tokens; a number:
   * 250-1200) instead of 1500: they ran ~600 tokens (2.6 s p50) though 200-300 words are asked, and reel 1 only teaches
   * their first idea. A reply that hits the cap keeps its whole paragraphs (keepWholeParagraphs); under 120 words left
   * means the web pass, as before. Timing note on call_research_known: cap=<n>. Default off.
   */
  known_notes_cap?: boolean | number;
  /**
   * A typed topic's known notes treat everyday science, how-things-work, history, life skills and general advice as
   * known instead of asking for a web search (which adds 5-7 s before reel 1); anything recent, priced, ranked, local,
   * niche, about a named product/company/person/course unit, or asking what is current still searches. Lab: 28/28
   * topics routed as expected vs 26/28. Timing note on call_research_known: len=1. Default off.
   */
  known_notes_lenient?: boolean;
  /**
   * A short reel's writer is told its exact beat count and word limit once more, last (lengthReminder in claude.ts):
   * it wrote ~5 beats and ~90 words where 4 and 42 were asked, and the extra was output paid for and then cut. Timing
   * note on call_write: len=1. Default off.
   */
  reel_length_reminder?: boolean;
  /**
   * One-shot reel 1 (one_shot_reel_one): the header's two section notes, read only by the plan and reel 2's writer,
   * asked for in at most 12 words each (they ran ~20-25). Timing note on call_write: sh=1. Default off.
   */
  short_header?: boolean;
  /**
   * The planner's third try stays on its own model for a plan with too many reels (which is then cut to 15, as
   * before) instead of moving to the strongest model (12-52 s; 7 of 143 plans in a week). Too few reels still
   * escalates. Reel 1 never waits for the plan; reel 2 onwards does. Default off.
   */
  plan_no_escalate?: boolean;
  /**
   * A paid account's reel 1 (not unlocked, not test mode) is saved, paid for and made as soon as the plan's first two
   * reels stream in, as a free account's is, instead of after the whole plan (one PDF waited 47 s for its plan with reel
   * 1 voiced at 8 s, a typed topic 17 s). Credits: the reels known so far are claimed then, the rest once the plan's
   * reel count is saved (claim_credits adds up to reel_count, never past it). Timing row early_paid_rest. Default off.
   */
  early_reel_one_paid?: boolean;
};

const FLAGS_TTL = 30_000;
let flagsCache: { at: number; flags: PipelineFlags } | null = null;
let flagsWarned = false;

/** The pipeline switches, read at most every 30 s per server instance. Never throws. */
export async function pipelineFlags(): Promise<PipelineFlags> {
  if (flagsCache && Date.now() - flagsCache.at < FLAGS_TTL) return flagsCache.flags;
  let flags: PipelineFlags = {};
  try {
    const { data, error } = await adminClient().from("app_settings").select("pipeline_flags").eq("id", true).maybeSingle();
    // Before the migration adds the column the read fails: defaults, said once per instance rather than every 30 s.
    if (error) {
      if (!flagsWarned) console.warn("[settings] pipeline flags unavailable, using defaults:", error.message);
      flagsWarned = true;
    }
    const raw = (data as { pipeline_flags?: unknown } | null)?.pipeline_flags;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) flags = raw as PipelineFlags;
  } catch (err) {
    if (!flagsWarned) console.warn("[settings] pipeline flags unavailable, using defaults:", (err as Error)?.message);
    flagsWarned = true;
  }
  flagsCache = { at: Date.now(), flags };
  return flags;
}

/** The quiz wait switch (pipeline flag quiz_wait_seconds) in whole seconds: 0 is off. Never throws. */
export async function quizWaitSetting(): Promise<number> {
  return quizWaitSeconds((await pipelineFlags()).quiz_wait_seconds);
}

export async function setOpenAccess(on: boolean) {
  const { error } = await adminClient().from("app_settings").upsert({ id: true, open_access: on, updated_at: new Date().toISOString() }, { onConflict: "id" });
  return !error;
}

/** How many of the owner's recent networks stay trusted (home, phone, school...). */
const OWNER_NETWORKS = 5;

/**
 * Remember the network (salted IP hash) the verified owner is using, so test accounts made on it skip the
 * per-network free limits, for OWNER_NETWORK_TTL after the owner was last seen there. Only called for the verified
 * owner.
 */
export async function rememberOwnerNetwork(ipHash: string) {
  const { ownerSeen } = await appSettings();
  if (!ipHash) return;
  // Seen here in the last hour: nothing to update (this runs on every owner request).
  if (ownerSeen.some((n) => n.hash === ipHash && Date.now() - n.at < 3600e3)) return;
  const next = [`${ipHash}@${Date.now()}`, ...ownerSeen.filter((n) => n.hash !== ipHash && Date.now() - n.at < OWNER_NETWORK_TTL).map((n) => `${n.hash}@${n.at}`)].slice(0, OWNER_NETWORKS);
  const { error } = await adminClient().from("app_settings").update({ owner_ip_hashes: next, updated_at: new Date().toISOString() }).eq("id", true);
  if (error) console.error("[settings] remember owner network failed", error);
}

/**
 * The lifecycle emails switch ("Your reels are waiting", "Pick up where you left off": src/lib/lifecycle.ts), read by
 * the daily cleanup cron. Off unless public.app_settings.lifecycle_emails is true: a missing column (before its
 * migration), a missing row or a failed read all mean off, so nothing is ever sent by accident.
 *   update app_settings set lifecycle_emails = true where id;
 */
export async function lifecycleEmailsOn(): Promise<boolean> {
  try {
    const { data, error } = await adminClient().from("app_settings").select("lifecycle_emails").eq("id", true).maybeSingle();
    if (error) return false;
    return (data as { lifecycle_emails?: unknown } | null)?.lifecycle_emails === true;
  } catch {
    return false;
  }
}
