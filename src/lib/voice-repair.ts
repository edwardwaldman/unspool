import "server-only";
import type { ReelRow } from "./db-types";
import { sendAlertText, textAlertsConfigured } from "./alert-text";
import { siteUrl } from "./config";
import { compose, emailConfigured, sendEmail } from "./email";
import { ownerEmails } from "./owner";
import type { AudioMap, ReelScript } from "./schema";
import { buildSegments } from "./segments";
import { adminClient } from "./supabase/admin";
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
  const mail = compose(
    "⚠️ Unspool: reels are being made without a voiceover",
    `New reels are coming out silent.\n\n${fix}\n\nLast error: ${lastTtsError || "unknown"}\n\nOnce it works again, silent reels get their voiceover added automatically (daily), or right away from ${siteUrl()}/api/jobs/revoice.`,
    "Automatic alert from Unspool.",
  );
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
  const since = new Date(Date.now() - 45 * 864e5).toISOString();
  const { data } = await db.from("reels").select("id,document_id,index,script_json,audio_paths,attempts").eq("status", "ready").gte("updated_at", since).order("updated_at", { ascending: false }).limit(400);
  const todo = ((data ?? []) as (Pick<ReelRow, "id" | "document_id" | "index" | "audio_paths"> & { script_json: ReelScript | null; attempts: number | null })[]).filter((r) => r.script_json && voiceless(r.audio_paths)).slice(0, limit);
  let fixed = 0;
  for (const reel of todo) {
    if (Date.now() > stopAt) break;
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
    if (!ok) return { fixed, checked: todo.length, down: true };
    await db.from("reels").update({ audio_paths: audio, video_path: null, video_meta: null }).eq("id", reel.id);
    fixed++;
  }
  return { fixed, checked: todo.length, down: false };
}
