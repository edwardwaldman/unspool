import "server-only";
import type { ReelRow } from "./db-types";
import { sendAlertText, textAlertsConfigured } from "./alert-text";
import { siteUrl } from "./config";
import { emailConfigured, letter, sendEmail } from "./email";
import { dispatch } from "./jobs";
import { ownerEmails } from "./owner";
import type { AudioMap, ReelScript } from "./schema";
import { buildSegments } from "./segments";
import { adminClient } from "./supabase/admin";
import { claimRate } from "./rate";
import { dropDownload } from "./reel-download";
import { lastTtsError, seedFor, synthesize, synthesizeReel, voiceModelFrom } from "./tts";
import { pipelineFlags } from "./settings";

// Reels saved without all of their voiceover (the voice service failed: on Nov 29 the OpenAI account ran out of
// credits and every reel that day came out silent; a timeout can also drop a line or two). Two jobs here: tell the
// owner the moment it starts, and once the voice service works again, voice those reels so nobody is left with
// silent lines.

/** Some line of the reel has no clip: the whole reel is silent, or a line or two are. */
export const needsVoice = (a: AudioMap | null) => {
  const entries = Object.values(a ?? {});
  return entries.length > 0 && entries.some((e) => !e?.path);
};
/** Every line has a clip. */
export const fullyVoiced = (a: AudioMap | null) => Object.keys(a ?? {}).length > 0 && !needsVoice(a);

/**
 * Called after a reel is saved with any line missing its voice: alerts when it starts, and again every hour it stays
 * down, and queues the repair for when the service answers again.
 *
 * Once an hour by a shared claim, whichever reel gets there first. It used to alert only when this reel was the newest
 * ready reel and the silent streak was exactly 1 or 5, which a burst of silent reels finishing together (a document's
 * reels are made in parallel, each after a health check of 1.5 s or more) never satisfied: the newest one already
 * counted 2 or more, and with 6 rows read the streak never came back to 5. Any other update to a ready reel (a
 * download, an edit) took over the newest row too.
 */
export async function alertIfVoiceDown(reelId: string) {
  // A reel can come out short of a line because of its own text (a line the voice service refuses), which any user
  // can cause: only alert when the service also fails a plain test line, so nobody can set off false alerts.
  if (await synthesize("Quick voice check.", { source: "health" }).catch(() => null)) {
    // The service answers: it was a blip (a timeout, a busy minute). Voice the reel now rather than tomorrow.
    await kickVoiceRepair({ force: true });
    return;
  }
  const to = emailConfigured() ? ownerEmails() : [];
  if (!to.length && !textAlertsConfigured()) return;
  // Null (the claim itself failed) counts as no: an alert per silent reel would be a flood.
  if ((await claimRate("voice-down-alert", 1, 3600)) !== true) return;
  console.warn("[voice] reels are coming out silent: alerting the owner", reelId);
  const credits = /credit|quota|billing|insufficient/i.test(lastTtsError);
  const fix = credits
    ? "The voice account is out of credits. Add credits to the voice provider named in the error below (ElevenLabs: https://elevenlabs.io/app/subscription, OpenAI: https://platform.openai.com/settings/organization/billing)."
    : "The voice service is failing. Check TTS_PROVIDER, ELEVENLABS_API_KEY and OPENAI_API_KEY in Vercel.";
  const mail = letter({
    subject: "⚠️ Unspool: reels are being made without a voiceover",
    tone: "alert",
    hero: "alert",
    heroAlt: "Unspool needs a look",
    headline: "New reels are coming out silent",
    body: [fix, `Last error: ${lastTtsError || "unknown"}`],
    button: { label: "Open the owner panel", url: `${siteUrl()}/owner` },
    after: ["Once it works again, silent reels get their voiceover added automatically: right after the next reel that voices fine, and in the daily cleanup run."],
    footer: "Automatic alert from Unspool.",
  });
  for (const addr of to) await sendEmail({ to: addr, ...mail }).catch(() => undefined);
  await sendAlertText("Unspool: reels have no voice", credits ? "Voice account out of credits. Top it up." : "Voice service failing. Check the keys in Vercel.").catch(() => undefined);
}

/**
 * Start a repair run in its own invocation when there are recently saved reels missing voice. Called after a reel
 * voices fine (the service is back) and after a blip; at most once every 10 minutes unless forced.
 */
export async function kickVoiceRepair(opts: { force?: boolean } = {}) {
  if (!opts.force && (await claimRate("revoice:kick", 1, 600)) !== true) return;
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const { data } = await adminClient().from("reels").select("audio_paths").eq("status", "ready").gte("updated_at", since).order("updated_at", { ascending: false }).limit(300);
  if (!(data ?? []).some((r) => needsVoice(r.audio_paths as AudioMap | null))) return;
  await dispatch({ name: "revoice" });
}

type RepairRow = Pick<ReelRow, "id" | "document_id" | "index" | "audio_paths" | "updated_at"> & { script_json: ReelScript | null };

/**
 * Ids of ready reels with any line missing its voice, newest first. The SQL function (migration
 * 20261206120000_reels_needing_voice) checks every reel; until it's applied, pages back through ready reels.
 * (Repair used to take the newest 400 reels updated in 45 days and filter those, so an older silent reel was never
 * even looked at.)
 */
async function reelsNeedingVoice(want: number): Promise<string[]> {
  const db = adminClient();
  const { data, error } = await db.rpc("reels_needing_voice", { p_limit: want });
  if (!error && Array.isArray(data)) return (data as ({ id: string } | string)[]).map((r) => (typeof r === "string" ? r : r.id));
  const ids: string[] = [];
  let before: string | null = null;
  for (let page = 0; page < 10 && ids.length < want; page++) {
    let q = db.from("reels").select("id,audio_paths,updated_at").eq("status", "ready").not("script_json", "is", null).order("updated_at", { ascending: false }).limit(500);
    if (before) q = q.lt("updated_at", before);
    const { data: rows, error: pageErr } = await q;
    if (pageErr || !rows?.length) break;
    for (const r of rows) if (needsVoice(r.audio_paths as AudioMap | null)) ids.push(r.id as string);
    if (rows.length < 500) break;
    before = rows[rows.length - 1].updated_at as string;
  }
  return ids.slice(0, want);
}

/** Voice one reel again, whole, as one take (so it sounds like one read). True when saved. */
async function repairOne(reel: RepairRow): Promise<boolean> {
  const db = adminClient();
  const segments = buildSegments(reel.script_json!);
  const doc = await db.from("documents").select("language").eq("id", reel.document_id).maybeSingle<{ language: string | null }>();
  // Pipeline flag voice_model: the same ElevenLabs model the pipeline voices reels with, so a spool keeps one voice.
  const model = voiceModelFrom((await pipelineFlags()).voice_model);
  const voiced = await synthesizeReel(segments.map((s) => s.speech), { language: doc.data?.language, seed: seedFor(reel.id), ...(model ? { model } : {}), log: { source: "repair", documentId: reel.document_id, reelId: reel.id } });
  if (voiced.some((v) => !v)) return false;
  // An edited reel keeps its edit marker in the file names too (topic-reuse.ts reads it from older reels).
  const edited = reel.script_json!.edited || Object.values(reel.audio_paths ?? {}).some((a) => /-e\d+\.mp3$/.test(a.path ?? ""));
  const stamp = `${edited ? "e" : "v"}${Date.now()}`;
  const audio: AudioMap = {};
  const uploaded: string[] = [];
  for (const [i, seg] of segments.entries()) {
    const tts = voiced[i]!;
    const path = `${reel.document_id}/${reel.index}/${seg.key}-${stamp}.mp3`;
    const { error } = await db.storage.from("audio").upload(path, tts.audio, { contentType: "audio/mpeg", upsert: true });
    if (error) {
      if (uploaded.length) await db.storage.from("audio").remove(uploaded);
      return false;
    }
    uploaded.push(path);
    audio[seg.key] = { path, duration: tts.duration, words: tts.words, exact: tts.exact };
  }
  // Only if the reel hasn't changed meanwhile (an edit saved while this ran keeps its own, newer voice).
  const { data: saved } = await db.from("reels").update({ audio_paths: audio, video_path: null, video_meta: null }).eq("id", reel.id).eq("updated_at", reel.updated_at).select("id").maybeSingle();
  if (!saved) {
    await db.storage.from("audio").remove(uploaded);
    return true; // not a voice failure
  }
  // The clips the reel had (the lines that did voice) are replaced by the new take.
  const old = Object.values(reel.audio_paths ?? {}).map((a) => a.path).filter((p): p is string => Boolean(p));
  if (old.length) await db.storage.from("audio").remove(old).catch(() => undefined);
  await dropDownload(reel.id);
  return true;
}

/**
 * Voice ready reels that are missing any of their voiceover, newest first, a few at a time, until `budgetMs` is used.
 * Stops when two different reels fail in a row (the service is still down). Drops any rendered video for those reels,
 * since it was made silent; the player then uses the clips.
 */
export async function repairVoiceless(limit = 20, budgetMs = 200_000): Promise<{ fixed: number; checked: number; down: boolean }> {
  const db = adminClient();
  // A voice take takes up to ~60 s on a slow day: start no reel that can't finish inside the budget.
  const stopAt = Date.now() + budgetMs - 60_000;
  if (budgetMs < 70_000) return { fixed: 0, checked: 0, down: false };
  // One run at a time: overlapping runs (the cron, the owner's button, a kick) voiced the same reels twice.
  if ((await claimRate("revoice:run", 1, Math.ceil(budgetMs / 1000))) !== true) return { fixed: 0, checked: 0, down: false };
  // No age limit: a reel stays silent until it's fixed, however old. Each reel is tried at most twice a day, so one
  // the voice always refuses can't use up every run.
  const ids = await reelsNeedingVoice(Math.min(500, limit * 4));
  let fixed = 0;
  let checked = 0;
  let failedInARow = 0;
  let down = false;
  let next = 0;
  // Two reels at a time: one request per reel (the whole take), well inside a voice plan's concurrency.
  const worker = async () => {
    while (!down && next < ids.length && checked < limit && Date.now() < stopAt) {
      const id = ids[next++];
      if ((await claimRate(`revoice:${id}`, 2, 86400)) !== true) continue;
      const { data } = await db.from("reels").select("id,document_id,index,script_json,audio_paths,updated_at").eq("id", id).eq("status", "ready").maybeSingle();
      const reel = data as RepairRow | null;
      if (!reel?.script_json || !needsVoice(reel.audio_paths)) continue;
      checked++;
      const ok = await repairOne(reel).catch((err) => {
        console.error("[voice-repair] reel failed", id, (err as Error).message);
        return false;
      });
      if (ok) {
        fixed++;
        failedInARow = 0;
      } else if (++failedInARow >= 2) down = true; // two different reels: the service itself is down
    }
  };
  await Promise.all([worker(), worker()]);
  return { fixed, checked, down };
}
