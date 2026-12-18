import { createHash } from "node:crypto";
import { freeReelLimit, isUnlocked } from "./access";
import { DOCUMENT_COLUMNS, type DocumentRow, type ReelRow } from "./db-types";
import { extensionOf, LIMITS } from "./config";
import { dispatch } from "./jobs";
import { healIfStuck } from "./pipeline";
import { styleForViewer } from "./studio";
import type { ReelDTO, SpoolDTO } from "./spool-types";
import { adminClient } from "./supabase/admin";
import { removeDownloads } from "./reel-download";
import { streamingMap } from "./reel-stream";
import { refundUnreadableUpload } from "./usage";
import { uploadGivenUpAfterMs } from "./upload-rules";
import { VIDEO_BUCKET } from "./video/types";
import type { Viewer } from "./viewer";

/**
 * How long signed audio/video links work. The app swaps a reel it keeps for a freshly signed one after 30 minutes and
 * fetches the whole spool at least every 15 while it is open (use-spool), so an hour is enough; six hours kept media
 * playable long after access ended (a lapsed plan, a removed team member, a deletion).
 */
const SIGNED_URL_TTL = 60 * 60;

/**
 * A link signed in the last 10 minutes is handed out again instead of being signed anew. The spool is fetched every
 * 0.5-2 s while reels are made, and every fetch re-signed every clip of every playable reel (a Storage call per bucket
 * with all the paths again), only for the browser to keep the links it had. Reused, a link still has at least 50 of its
 * 60 minutes left, which covers the client's 30 + 15 above. It only ever goes to someone this request already allowed
 * to play that reel, exactly as a freshly signed one would.
 * Only where buildSpool is asked to (`reuseLinks`: the document route, whose page renews its links as above). Pages that
 * load a spool once and keep it (All spools, a team's training) get freshly signed links, the full hour, as before.
 */
const SIGNED_REUSE_MS = 10 * 60e3;
const SIGNED_CACHE_MAX = 5000;
const signedCache = new Map<string, { url: string; at: number }>();

/**
 * Signed links for `paths` in `bucket`, reusing recent ones when `reuse`; a path whose signing failed is left out (as
 * before). Every link signed here is remembered, for a later caller that reuses.
 */
async function signedUrls(bucket: string, paths: string[], reuse: boolean): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const now = Date.now();
  const missing: string[] = [];
  for (const path of new Set(paths)) {
    const hit = reuse ? signedCache.get(`${bucket}/${path}`) : undefined;
    if (hit && now - hit.at < SIGNED_REUSE_MS) out.set(path, hit.url);
    else missing.push(path);
  }
  if (!missing.length) return out;
  const { data: signed } = await adminClient().storage.from(bucket).createSignedUrls(missing, SIGNED_URL_TTL);
  for (const s of signed ?? []) {
    if (!s.path || !s.signedUrl) continue;
    out.set(s.path, s.signedUrl);
    // Re-inserted, so the Map stays oldest first and the trim below drops the oldest.
    signedCache.delete(`${bucket}/${s.path}`);
    signedCache.set(`${bucket}/${s.path}`, { url: s.signedUrl, at: now });
  }
  for (const key of signedCache.keys()) {
    if (signedCache.size <= SIGNED_CACHE_MAX) break;
    signedCache.delete(key);
  }
  return out;
}

type ReelLite = Pick<
  ReelRow,
  "id" | "index" | "title" | "hook" | "status" | "error" | "attempts" | "script_json" | "audio_paths" | "started_at" | "video_path" | "video_meta"
>;

/** A document still "uploading" this long after it was created gets checked against storage. */
const CHECK_UPLOAD_MS = 20e3;

/**
 * Settle documents stuck on "uploading". The browser uploads the file, then calls /start; if that call never
 * lands (tab closed or reloaded, a dropped connection), the file is in storage but nothing starts it. So:
 * file there -> start unspooling it now; still no file once uploadGivenUpAfterMs has passed (15 minutes, longer for a
 * big file) -> mark the upload failed.
 */
async function settleUploads(docs: DocumentRow[]) {
  const waiting = docs.filter((d) => d.status === "uploading" && Date.now() - Date.parse(d.created_at) > CHECK_UPLOAD_MS);
  if (!waiting.length) return;
  const db = adminClient();
  for (const d of waiting) {
    const { data: files } = await db.storage.from("documents").list(d.id);
    if (d.file_path && files?.some((f) => `${d.id}/${f.name}` === d.file_path)) {
      // A queued upload (free account past its free document) waits its turn, as /start would have made it.
      if (d.queued) {
        await db.from("documents").update({ status: "queued" }).eq("id", d.id).eq("status", "uploading");
        Object.assign(d, { status: "queued" });
        continue;
      }
      const { data: moved } = await db.from("documents").update({ status: "uploaded" }).eq("id", d.id).eq("status", "uploading").select("id").maybeSingle();
      Object.assign(d, { status: "uploaded" });
      if (moved) await dispatch({ name: "process", documentId: d.id });
    } else if (Date.now() - Date.parse(d.created_at) > uploadGivenUpAfterMs(d.file_size)) {
      const error = "The upload didn't finish. Please upload the file again.";
      // no_retry: the upload slot is given back below, so a file sent later through the old signed URL must not be
      // processed through /retry for free (it was: retry re-ran a document whose upload had been refunded).
      const { data: failed } = await db.from("documents").update({ status: "failed", error, no_retry: true }).eq("id", d.id).eq("status", "uploading").select("id").maybeSingle();
      Object.assign(d, { status: "failed", error });
      // Nothing was made from it (the battery died or the tab closed mid-upload): give back the upload it used, so a
      // free account doesn't lose its one document to a dropped connection.
      if (failed && d.user_id) await refundUnreadableUpload(d.id, d.user_id).catch(() => undefined);
    }
  }
}

/** Build the client view of a document: titles/hooks for all reels, full script + audio only where unlocked. */
export async function buildSpool(doc: DocumentRow, viewer: Viewer, opts: { heal?: boolean; reuseLinks?: boolean } = {}): Promise<SpoolDTO> {
  await settleUploads([doc]);
  const db = adminClient();
  const unlocked = isUnlocked(doc, viewer);
  const style = styleForViewer(viewer);
  const { data } = await db
    .from("reels")
    .select("id,index,title,hook,status,error,attempts,script_json,audio_paths,started_at,video_path,video_meta")
    .eq("document_id", doc.id)
    .order("index");
  const rows = (data ?? []) as ReelLite[];
  // Free accounts: reel 1, then one more every hour (the drip). Only playable reels get scripts and audio.
  const limit = freeReelLimit(doc, viewer, { reelRows: rows.length });
  // Owner test mode: only the reels made so far are playable; the rest wait for "Make next reel".
  // The plan's reels are saved a moment before they're paid for (savePlanAndFund), and in that gap credit_reels is still
  // empty, so every reel read as locked: the loading screen dropped out and the paywall (the sign-up box when signed
  // out) slid up over it. Reel 1 is funded for anyone whose document got this far, so it waits as "being made" instead.
  // A failed funding settles the document as ready, which locks it again; recent documents only, so a job that died
  // in that gap can't leave reel 1 spinning forever.
  const funding =
    doc.credit_reels == null &&
    !doc.unlocked &&
    !doc.test_mode &&
    (doc.status === "planning" || doc.status === "scripting") &&
    Date.now() - Date.parse(doc.created_at) < 10 * 60_000;
  const playable = doc.test_mode ? Math.min(limit.playable, doc.credit_reels ?? 1) : funding ? Math.max(limit.playable, 1) : limit.playable;
  const nextFreeAt = limit.nextFreeAt;

  if (opts.heal) await healIfStuck(doc, rows, playable);

  const visible = rows.filter((r) => r.index <= playable);
  // Reel 1 whose voice is still streaming in (pipeline flag stream_reel_one, src/lib/reel-stream.ts): playable with the
  // lines voiced so far, the rest marked pending until they land.
  const live = (r: ReelLite) => r.status === "generating" && Boolean(r.script_json) && streamingMap(r.audio_paths);
  const paths = visible.flatMap((r) =>
    r.status === "ready" || live(r) ? Object.values(r.audio_paths ?? {}).flatMap((a) => (a.path ? [a.path] : [])) : [],
  );
  // Rendered videos: signed only for playable (unlocked or free) reels; locked reels never get one.
  const videoPaths = visible.flatMap((r) => (r.status === "ready" && r.video_path && r.video_meta ? [r.video_path] : []));
  // Side by side (they were one after the other); with `reuseLinks`, only the links not signed in the last 10 minutes.
  const reuse = Boolean(opts.reuseLinks);
  const [urls, videoUrls] = await Promise.all([
    paths.length ? signedUrls("audio", paths, reuse) : new Map<string, string>(),
    videoPaths.length ? signedUrls(VIDEO_BUCKET, videoPaths, reuse) : new Map<string, string>(),
  ]);

  const reels: ReelDTO[] = rows.map((r) => {
    const locked = r.index > playable;
    // A playable reel still pending in a settled document waits for the viewer to get closer (just-in-time reels).
    const later = !locked && r.status === "pending" && doc.status === "ready";
    // Failed with every attempt used: /retry refuses it (retry_limit), so the card mustn't offer Try again.
    const outOfTries = r.status === "failed" && r.attempts >= LIMITS.maxReelAttempts;
    const base: ReelDTO = { id: r.id, index: r.index, title: r.title, hook: r.hook, status: r.status, locked, ...(later ? { later: true } : {}), ...(outOfTries ? { outOfTries: true } : {}), error: r.error };
    const streaming = !locked && live(r);
    if (locked || (r.status !== "ready" && !streaming) || !r.script_json) return base;
    const audio = Object.fromEntries(
      Object.entries(r.audio_paths ?? {}).map(([k, a]) => [
        k,
        { url: a.path ? urls.get(a.path) : undefined, duration: a.duration, words: a.words, ...(streaming && a.pending ? { pending: true } : {}) },
      ]),
    );
    if (streaming) return { ...base, status: "ready", streaming: true, script: r.script_json, audio };
    const videoUrl = r.video_path ? videoUrls.get(r.video_path) : undefined;
    return { ...base, script: r.script_json, audio, ...(videoUrl && r.video_meta ? { videoUrl, video: r.video_meta } : {}) };
  });

  return {
    id: doc.id,
    fileName: doc.file_name,
    fileType: doc.file_type === "prompt" || doc.file_type === "paste" ? doc.file_type : extensionOf(doc.file_name),
    title: doc.title,
    docType: doc.doc_type,
    sensitive: doc.sensitive,
    status: doc.status,
    error: doc.error,
    unlocked,
    totalReels: doc.reel_count || rows.length || null,
    freeReels: playable,
    nextFreeUnlockAt: nextFreeAt,
    pageCount: doc.page_count,
    wordCount: doc.word_count,
    truncated: doc.truncated,
    createdAt: doc.created_at,
    reels,
    // Failed for good with nothing planned: /retry refuses it (409), as it would every time.
    ...(doc.status === "failed" && doc.no_retry && rows.length === 0 ? { noRetry: true } : {}),
    ...(doc.user_id && doc.user_id === viewer.userId && style ? { style } : {}),
  };
}

/**
 * A version of a spool: the same whenever the spool is the same, apart from its media links being signed again. The
 * polling client sends it back (use-spool), and while it matches, the document route answers "unchanged" in a few
 * bytes instead of the whole spool (every reel's script and every clip's link, up to twice a second).
 */
export function spoolVersion(spool: SpoolDTO): string {
  const unsigned = (u: string | undefined) => u?.split("?")[0];
  const reels = spool.reels.map((r) => ({
    ...r,
    ...(r.videoUrl ? { videoUrl: unsigned(r.videoUrl) } : {}),
    ...(r.audio ? { audio: Object.fromEntries(Object.entries(r.audio).map(([k, a]) => [k, { ...a, url: unsigned(a.url) }])) } : {}),
  }));
  return createHash("sha256").update(JSON.stringify({ ...spool, reels })).digest("base64url").slice(0, 22);
}

/** Documents visible to the viewer, newest first. */
export async function listDocuments(viewer: Viewer, limit = 50): Promise<DocumentRow[]> {
  const db = adminClient();
  if (viewer.userId) {
    const { data } = await db
      .from("documents")
      .select(DOCUMENT_COLUMNS)
      .eq("user_id", viewer.userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    const docs = (data ?? []) as DocumentRow[];
    await settleUploads(docs);
    return docs;
  }
  if (!viewer.anonToken) return [];
  const { data } = await db
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .is("user_id", null)
    .eq("anon_token", viewer.anonToken)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as DocumentRow[];
}

export async function deleteDocument(doc: Pick<DocumentRow, "id" | "file_path">) {
  const db = adminClient();
  // Recorded MP4 downloads live at videos/downloads/<reel>.mp4, outside the document's folder: they were left behind.
  const { data: reelRows } = await db.from("reels").select("id").eq("document_id", doc.id);
  await removeDownloads((reelRows ?? []).map((r) => r.id as string));
  const { data: audio } = await db.storage.from("audio").list(doc.id, { limit: 100 });
  // Audio is stored as {docId}/{reelIndex}/{segment}.mp3
  const audioPaths: string[] = [];
  for (const folder of audio ?? []) {
    const { data: files } = await db.storage.from("audio").list(`${doc.id}/${folder.name}`, { limit: 200 });
    for (const f of files ?? []) audioPaths.push(`${doc.id}/${folder.name}/${f.name}`);
  }
  if (audioPaths.length) await db.storage.from("audio").remove(audioPaths);
  // Videos are stored as {docId}/{reelIndex}/reel-{attempt}.mp4
  const { data: videoFolders } = await db.storage.from(VIDEO_BUCKET).list(doc.id, { limit: 100 });
  const videoPaths: string[] = [];
  for (const folder of videoFolders ?? []) {
    const { data: files } = await db.storage.from(VIDEO_BUCKET).list(`${doc.id}/${folder.name}`, { limit: 100 });
    for (const f of files ?? []) videoPaths.push(`${doc.id}/${folder.name}/${f.name}`);
  }
  if (videoPaths.length) await db.storage.from(VIDEO_BUCKET).remove(videoPaths);
  if (doc.file_path) await db.storage.from("documents").remove([doc.file_path]);
  await db.from("documents").delete().eq("id", doc.id);
}
