import type { ReelRow } from "./db-types";
import type { AudioMap } from "./schema";
import { adminClient } from "./supabase/admin";
import { VIDEO_BUCKET } from "./video/types";

// The same typed topic gets the same reels. "Photosynthesis" typed again (by anyone, with any capitalisation or
// punctuation, or with a typo the title clean-up fixes) reuses the reels already made for it: they're ready in
// seconds instead of a minute or two of research and writing, and everyone studying it sees the same reels.
// Only typed topics (researched from the web) are reused, never uploaded files or pasted notes.

/**
 * What separates the words of a key: anything but a letter, a number or a script's own vowel sign or tone mark.
 * Thai and Indic vowel signs and tone marks are marks (\p{M}), not letters, and counting them as separators made
 * different topics one key ("ข้าว", rice, and "ข่าว", news, were both "ข าว"; "जेल" and "जाल" both "ज ल"), so the
 * second was handed the first one's reels. Marks shared by every script (combining accents, Script=Inherited, and
 * the few in Common) still separate as before, so every key for Latin text is exactly what it was.
 */
const KEY_SEPARATORS = /(?:[^\p{L}\p{M}\p{N}]|(?=\p{M})[\p{Script=Inherited}\p{Script=Common}])+/gu;

/** Typed text as a lookup key: the same letters and numbers, ignoring case, punctuation and spacing. */
export function topicKey(text: string | null | undefined): string | null {
  if (!text) return null;
  const k = text.normalize("NFKC").toLowerCase().replace(KEY_SEPARATORS, " ").trim().slice(0, 300);
  return k.length >= 2 ? k : null;
}

export type ReusableReel = Pick<ReelRow, "index" | "title" | "hook" | "section" | "status" | "script_json" | "audio_paths" | "video_path" | "video_meta" | "edit_request">;

export type ReusableTopic = {
  id: string;
  /** The first document of this topic's family (itself, when it wasn't reused from another). */
  root: string;
  title: string | null;
  doc_type: "study" | "work" | "other" | null;
  sensitive: boolean;
  language: string | null;
  word_count: number | null;
  text: string;
  reels: ReusableReel[];
};

/** A reel edited on request ("make it simpler") is that person's version: it is made fresh instead. Marked on the
 * script now; older edits only by their clips' names. */
const edited = (r: Pick<ReelRow, "script_json" | "audio_paths">) => Boolean(r.script_json?.edited) || Object.values(r.audio_paths ?? {}).some((a) => /-e\d+\.mp3$/.test(a.path ?? ""));

/** Every line has its voice clip: a reel saved during a voice outage would hand its silent lines on to the copy. */
const voiced = (audio: AudioMap | null) => Object.keys(audio ?? {}).length > 0 && Object.values(audio ?? {}).every((a) => Boolean(a?.path));

/** A reel that can be handed on as it is: finished, with a script and its full voice, and not someone's edited version. */
export const reusable = (r: Pick<ReelRow, "status" | "script_json" | "edit_request" | "audio_paths">) => r.status === "ready" && Boolean(r.script_json) && !r.edit_request && !edited(r) && voiced(r.audio_paths);

/**
 * The best earlier document for the same typed topic, made with the same reel settings (reel length and the free
 * watermark, so a free account never gets paid-length reels and the other way round), whose first reel is ready.
 * Among those, the one with the most finished reels, then the newest. Null when there is none.
 */
export async function findReusableTopic(docId: string, keys: { prompt: string | null; topic: string | null }, profile: { long: boolean; watermark: boolean }): Promise<ReusableTopic | null> {
  // Keys hold only letters, their marks, numbers and single spaces (topicKey), so quoting them is enough for the filter.
  const match = [keys.prompt && `prompt_key.eq."${keys.prompt}"`, keys.topic && `topic_key.eq."${keys.topic}"`].filter(Boolean).join(",");
  if (!match) return null;
  const db = adminClient();
  const { data: docs, error } = await db
    .from("documents")
    .select("id")
    .eq("file_type", "prompt")
    .neq("id", docId)
    .in("status", ["scripting", "ready"])
    .eq("sensitive", false)
    .eq("long_reels", profile.long)
    .eq("watermark", profile.watermark)
    .not("extracted_text", "is", null)
    .or(match)
    .order("created_at", { ascending: false })
    .limit(8);
  if (error || !docs?.length) return null;
  const ids = docs.map((d) => d.id as string);
  const { data: all } = await db.from("reels").select("document_id,index,status,script_json,edit_request,audio_paths").in("document_id", ids);
  let best: { id: string; score: number } | null = null;
  for (const id of ids) {
    const rows = (all ?? []).filter((r) => r.document_id === id) as (Pick<ReelRow, "index" | "status" | "script_json" | "edit_request" | "audio_paths"> & { document_id: string })[];
    if (!rows.some((r) => r.index === 1 && reusable(r))) continue;
    const score = rows.filter(reusable).length;
    if (!best || score > best.score) best = { id, score };
  }
  if (!best) return null;
  const [{ data: doc }, { data: reels }] = await Promise.all([
    db.from("documents").select("id,title,doc_type,sensitive,language,word_count,extracted_text,reused_from").eq("id", best.id).maybeSingle(),
    db.from("reels").select(REEL_COLUMNS).eq("document_id", best.id).order("index"),
  ]);
  if (!doc?.extracted_text || !reels?.length) return null;
  return { id: doc.id, root: doc.reused_from ?? doc.id, title: doc.title, doc_type: doc.doc_type, sensitive: doc.sensitive, language: doc.language ?? null, word_count: doc.word_count, text: doc.extracted_text, reels: reels as ReusableReel[] };
}

const REEL_COLUMNS = "index,title,hook,section,status,script_json,audio_paths,video_path,video_meta,edit_request";

/**
 * Reel `index` as already made by another document of the same topic family (same plan, same reel settings), or null.
 * So a reel unlocked later is the same for everyone who typed the topic, and is only written once.
 */
export async function familyReel(doc: { id: string; root: string }, index: number, profile: { long: boolean; watermark: boolean }): Promise<ReusableReel | null> {
  const db = adminClient();
  const { data: kin, error } = await db
    .from("documents")
    .select("id")
    .or(`id.eq.${doc.root},reused_from.eq.${doc.root}`)
    .neq("id", doc.id)
    .eq("long_reels", profile.long)
    .eq("watermark", profile.watermark)
    .limit(50);
  if (error || !kin?.length) return null;
  const { data: reels } = await db
    .from("reels")
    .select(REEL_COLUMNS)
    .in("document_id", kin.map((k) => k.id as string))
    .eq("index", index)
    .eq("status", "ready");
  return ((reels ?? []) as ReusableReel[]).find(reusable) ?? null;
}

/**
 * Copy a finished reel's voiceover clips (and its rendered video, if it has one) into the new document's own folders,
 * so each document owns its files: deleting the earlier document (or its account) deletes only its own copies.
 * Null if a voice clip couldn't be copied (the reel is then made fresh). The video is optional: without it the reel
 * plays in the animated player.
 */
export async function copyReelFiles(reel: ReusableReel, toDocId: string): Promise<{ audio: AudioMap; videoPath: string | null } | null> {
  const db = adminClient();
  const audio: AudioMap = {};
  const ok = await Promise.all(
    Object.entries(reel.audio_paths ?? {}).map(async ([key, a]) => {
      if (!a.path) return ((audio[key] = a), true);
      const to = `${toDocId}/${reel.index}/${a.path.split("/").pop()}`;
      const { error } = await db.storage.from("audio").copy(a.path, to);
      if (error) return false;
      audio[key] = { ...a, path: to };
      return true;
    }),
  );
  if (ok.includes(false)) return null;
  let videoPath: string | null = null;
  if (reel.video_path) {
    const to = `${toDocId}/${reel.index}/${reel.video_path.split("/").pop()}`;
    const { error } = await db.storage.from(VIDEO_BUCKET).copy(reel.video_path, to);
    if (!error) videoPath = to;
  }
  return { audio, videoPath };
}
