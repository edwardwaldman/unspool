import "server-only";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { adminClient } from "@/lib/supabase/admin";
import { VIDEO_BUCKET } from "@/lib/video/types";
import { buildAss, findCaption, guessSwitch, pictureSeries, plateFor, probe, renderEdit, sceneCuts, soundSeries, MediaError, type Probe } from "./media";
import { cleanSpec, DEFAULT_SPEC, MAX_SECONDS, type ClipInfo, type ReelSpec } from "./spec";

// Files for the before/after reel maker live in the private `videos` bucket under owner-reel-maker/<id>/: the
// downloaded or uploaded clip (source.mp4) and each export (edit-<time>.mp4). The folder name isn't a document id, so
// the daily orphan sweep (which only looks at document-id folders) leaves it alone. Reached only through the
// owner-only API, with short-lived signed links.

const ROOT = "owner-reel-maker";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isClipId = (id: unknown): id is string => typeof id === "string" && ID.test(id);
export const newClipId = () => randomUUID();
const sourcePath = (id: string) => `${ROOT}/${id}/source.mp4`;

export async function saveSource(id: string, mp4: Buffer) {
  const { error } = await adminClient().storage.from(VIDEO_BUCKET).upload(sourcePath(id), mp4, { contentType: "video/mp4", upsert: true });
  if (error) throw new MediaError(`Couldn't store the clip: ${error.message}`);
}

/** A one-time link the browser uploads a file straight to (Vercel functions can't take a request over 4.5 MB). */
export async function sourceUploadLink(id: string) {
  const { data, error } = await adminClient().storage.from(VIDEO_BUCKET).createSignedUploadUrl(sourcePath(id), { upsert: true });
  if (error || !data) throw new MediaError(`Couldn't make an upload link: ${error?.message ?? "no link"}`);
  return { path: data.path, token: data.token };
}

export async function sourceLink(id: string) {
  const { data, error } = await adminClient().storage.from(VIDEO_BUCKET).createSignedUrl(sourcePath(id), 6 * 3600);
  if (error || !data) throw new MediaError("That clip is gone (it may have been deleted). Paste the link again.");
  return data.signedUrl;
}

/** The clip, copied to a temp folder the caller removes. */
async function localSource(id: string) {
  const { data, error } = await adminClient().storage.from(VIDEO_BUCKET).download(sourcePath(id));
  if (error || !data) throw new MediaError("That clip is gone (it may have been deleted). Paste the link again.");
  const dir = await mkdtemp(path.join(tmpdir(), "reel-maker-"));
  const file = path.join(dir, "source.mp4");
  await writeFile(file, Buffer.from(await data.arrayBuffer()));
  return { dir, file };
}

function checkProbe(p: Probe) {
  if (p.duration < 1) throw new MediaError("That clip is too short.");
  if (p.duration > MAX_SECONDS) throw new MediaError(`That clip is ${Math.round(p.duration)} s long; the maker takes up to ${MAX_SECONDS} s.`);
}

/** Reads a stored clip: its facts, cuts, the old caption and the switch moment, and a first edit for it. */
export async function analyzeClip(id: string, meta: Pick<ClipInfo, "source" | "sourceUrl">, start: Partial<ReelSpec> = {}): Promise<{ clip: ClipInfo; spec: ReelSpec }> {
  const { dir, file } = await localSource(id);
  try {
    return await analyzeFile(file, id, meta, start);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** The same, for a clip on disk. */
export async function analyzeFile(file: string, id: string, meta: Pick<ClipInfo, "source" | "sourceUrl">, start: Partial<ReelSpec> = {}): Promise<{ clip: ClipInfo; spec: ReelSpec }> {
  const p = await probe(file);
  checkProbe(p);
  const cuts = await sceneCuts(file);
  const [caption, series] = await Promise.all([
    findCaption(file, p, cuts).catch((err) => {
      console.warn("[reel-maker] caption finder failed", (err as Error)?.message);
      return { box: null, changeAt: null };
    }),
    Promise.all([soundSeries(file), pictureSeries(file)]).then(([a, b]) => [...a, ...b]),
  ]);
  const guess = caption.changeAt !== null ? { at: caption.changeAt, why: "where the clip's own caption changes" } : guessSwitch(p.duration, cuts, series);
  const base = { ...DEFAULT_SPEC, ...start };
  const box = plateFor(caption.box, p, [base.before, base.after], base.textSize);
  const clip: ClipInfo = {
    id,
    duration: p.duration,
    width: p.width,
    height: p.height,
    fps: p.fps,
    hasAudio: p.hasAudio,
    cuts,
    suggestedSwitch: guess.at,
    switchWhy: guess.why,
    captionBox: caption.box,
    captionText: [],
    ...meta,
  };
  return { clip, spec: cleanSpec({ ...base, switchAt: guess.at, box }, p.duration) };
}

/** Renders an edit of a stored clip and stores the MP4. Returns its storage path. */
export async function renderClip(id: string, rawSpec: unknown) {
  const { dir, file } = await localSource(id);
  try {
    const p = await probe(file);
    checkProbe(p);
    const spec = cleanSpec(rawSpec, p.duration);
    const assPath = path.join(dir, "caption.ass");
    await writeFile(assPath, buildAss(spec, p.duration));
    const out = path.join(dir, "edit.mp4");
    const started = Date.now();
    await renderEdit({ file, out, assPath, spec, probe: p });
    const mp4 = await readFile(out);
    const storePath = `${ROOT}/${id}/edit-${new Date().toISOString().replace(/[:.]/g, "-")}.mp4`;
    const { error } = await adminClient().storage.from(VIDEO_BUCKET).upload(storePath, mp4, { contentType: "video/mp4", upsert: true });
    if (error) throw new MediaError(`Couldn't store the video: ${error.message}`);
    return { videoPath: storePath, ms: Date.now() - started, spec };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Links to play and to download a stored export (good for a day). Only paths under this tool's folder. */
export async function videoLinks(videoPath: string) {
  if (!videoPath.startsWith(`${ROOT}/`) || videoPath.includes("..")) return null;
  const db = adminClient();
  const [dl, view] = await Promise.all([
    db.storage.from(VIDEO_BUCKET).createSignedUrl(videoPath, 24 * 3600, { download: "unspool-before-after.mp4" }),
    db.storage.from(VIDEO_BUCKET).createSignedUrl(videoPath, 24 * 3600),
  ]);
  if (!dl.data || !view.data) return null;
  return { downloadUrl: dl.data.signedUrl, viewUrl: view.data.signedUrl };
}
