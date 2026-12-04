import "server-only";
import type { ReelRow } from "./db-types";
import { sendAlertText, textAlertsConfigured } from "./alert-text";
import { siteUrl } from "./config";
import { emailConfigured, letter, sendEmail } from "./email";
import { ownerEmails } from "./owner";
import type { AudioMap, ReelScript } from "./schema";
import { buildSegments } from "./segments";
import { adminClient } from "./supabase/admin";
import { claimRate } from "./rate";
import { dropDownload } from "./reel-download";
import { lastTtsError, synthesize } from "./tts";

// Reels saved without a voiceover (the voice service failed: on Nov 29 the OpenAI account ran out of credits and
// every reel that day came out silent). Two jobs here: tell the owner the moment it starts, and once the voice
// service works again, add the voiceover to those reels so nobody is left with silent ones.

const voiceless = (a: AudioMap | null) => {
  const entries = Object.values(a ?? {});
  return entries.length > 0 && entries.every((e) => !(e as { path?: string }).path);
};

/** Called after a reel is saved without any voice: alerts once when it starts (and again at 5 in a row). */
export async function alertIfVoiceDown(reelId: string) {
  const to = emailConfigured() ? ownerEmails() : [];
  if (!to.length && !textAlertsConfigured()) return;
  // A reel can come out silent because of its own text (a line the voice service refuses), which any user can cause:
  // only alert when the service also fails a plain test line, so nobody can set off false "voice is down" alerts.
  if (await synthesize("Quick voice check.").catch(() => null)) return;
  const { data } = await adminClient().from("reels").select("id,audio_paths").eq("status", "ready").order("updated_at", { ascending: false }).limit(6);
  const rows = (data ?? []) as Pick<ReelRow, "id" | "audio_paths">[];
  if (rows[0]?.id !== reelId) return;
  let streak = 0;
  while (streak < rows.length && voiceless(rows[streak].audio_paths)) streak++;
  if (streak !== 1 && streak !== 5) return;
  const credits = /credit|quota|billing|insufficient/i.test(lastTtsError);
  const fix = credits
    ? "The voice account is out of credits. Add credits (OpenAI billing: https://platform.openai.com/settings/organization/billing) or set ELEVENLABS_API_KEY in Vercel to use ElevenLabs instead."
    : "The voice service is failing. Check OPENAI_API_KEY / ELEVENLABS_API_KEY in Vercel.";
  const mail = letter({
    subject: "⚠️ Unspool: reels are being made without a voiceover",
    tone: "alert",
    hero: "alert",
    heroAlt: "Unspool needs a look",
    headline: "New reels are coming out silent",
    body: [fix, `Last error: ${lastTtsError || "unknown"}`],
    button: { label: "Open the owner panel", url: `${siteUrl()}/owner` },
    after: ["Once it works again, silent reels get their voiceover added automatically by the daily cleanup run."],
    footer: "Automatic alert from Unspool.",
  });
  for (const addr of to) await sendEmail({ to: addr, ...mail }).catch(() => undefined);
  await sendAlertText("Unspool: reels have no voice", credits ? "Voice account out of credits. Top up OpenAI or add ELEVENLABS_API_KEY." : "Voice service failing. Check the keys in Vercel.").catch(() => undefined);
}

/**
 * Add the voiceover to ready reels that were saved without one. Stops at the first failure (the service is still
 * down). Drops any rendered video for those reels, since it was made silent; the player then uses the clips.
 */
export async function repairVoiceless(limit = 20, budgetMs = 200_000): Promise<{ fixed: number; checked: number; down: boolean }> {
  const db = adminClient();
  const stopAt = Date.now() + budgetMs; // well inside the route's 300s
  // One run at a time: overlapping runs (the daily cron and the owner's button) voiced the same reels twice.
  if ((await claimRate("revoice:run", 1, 280)) !== true) return { fixed: 0, checked: 0, down: false };
  const since = new Date(Date.now() - 45 * 864e5).toISOString();
  const { data } = await db.from("reels").select("id,document_id,index,script_json,audio_paths,attempts,updated_at").eq("status", "ready").gte("updated_at", since).order("updated_at", { ascending: false }).limit(400);
  const todo = ((data ?? []) as (Pick<ReelRow, "id" | "document_id" | "index" | "audio_paths" | "updated_at"> & { script_json: ReelScript | null; attempts: number | null })[]).filter((r) => r.script_json && voiceless(r.audio_paths)).slice(0, limit);
  let fixed = 0;
  let failedInARow = 0;
  for (const reel of todo) {
    if (Date.now() > stopAt) break;
    // Twice a day per reel at most: one reel the voice always refuses used to stop every repair behind it, every run.
    if ((await claimRate(`revoice:${reel.id}`, 2, 86400)) !== true) continue;
    const audio: AudioMap = {};
    let ok = true;
    for (const seg of buildSegments(reel.script_json!)) {
      const tts = await synthesize(seg.speech);
      if (!tts) {
        ok = false;
        break;
      }
      const path = `${reel.document_id}/${reel.index}/${seg.key}-v${Date.now()}.mp3`;
      const { error } = await db.storage.from("audio").upload(path, tts.audio, { contentType: "audio/mpeg", upsert: true });
      if (error) {
        ok = false;
        break;
      }
      audio[seg.key] = { path, duration: tts.duration, words: tts.words, exact: tts.exact };
    }
    if (!ok) {
      // Two different reels failing in a row: the service itself is down, stop here. One: it may just be that reel.
      if (++failedInARow >= 2) return { fixed, checked: todo.length, down: true };
      continue;
    }
    failedInARow = 0;
    // Only if the reel hasn't changed meanwhile (an edit saved while this ran keeps its own, newer voice).
    const { data: saved } = await db.from("reels").update({ audio_paths: audio, video_path: null, video_meta: null }).eq("id", reel.id).eq("updated_at", reel.updated_at).select("id").maybeSingle();
    if (!saved) continue;
    await dropDownload(reel.id);
    fixed++;
  }
  return { fixed, checked: todo.length, down: false };
}
