"use client";

import { useSyncExternalStore } from "react";
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, extensionOf } from "@/lib/config";
import { PROMPT_MAX_CHARS, isPastedDocument, promptTitle, tidyPrompt } from "@/lib/prompt-text";
import { supabaseBrowser } from "../auth/supabase-browser";
import { dropUpload, stashUpload, takeUpload } from "./file-stash";
import { shrinkImage, shrunkName } from "./shrink-image";
import { isOfficeFile, slimOffice } from "./slim-office";

// Uploads live in a module-level store so they keep going while we navigate straight into the feed.

export type UploadPhase = "creating" | "uploading" | "starting" | "done" | "error";
export type UploadState = { phase: UploadPhase; fileName: string; error?: string; code?: string };

const uploads = new Map<string, UploadState>();
let pending: UploadState | null = null;
const listeners = new Set<() => void>();
let version = 0;
const emit = () => {
  version++;
  listeners.forEach((l) => l());
};

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useUpload(documentId: string | null) {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return documentId ? uploads.get(documentId) ?? null : null;
}

export function usePendingUpload() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return pending;
}

// A file picked while signed out waits here (in memory) until the visitor has an account.
let held: File | null = null;

export function holdFile(file: File | null) {
  if (held === file) return;
  held = file;
  emit();
}

export function useHeldFile() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return held;
}

export function validateFile(file: File): string | null {
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(extensionOf(file.name))) {
    return "That file type isn't supported yet. Try PDF, DOCX, PPTX, TXT, MD or a photo of your notes.";
  }
  if (file.size > MAX_FILE_BYTES) return "That file is over 50 MB. Try a smaller one (or the chapter you need).";
  if (file.size === 0) return "That file is empty.";
  return null;
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  md: "text/markdown",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/**
 * Create the document, hand its id to `onCreated` (so the caller can route into the feed immediately),
 * then upload the file and kick off generation.
 */
export async function startUpload(picked: File, onCreated: (documentId: string) => void, opts: { testOne?: boolean } = {}): Promise<{ error?: string; code?: string; queued?: boolean }> {
  const invalid = validateFile(picked);
  if (invalid) return { error: invalid };
  pending = { phase: "creating", fileName: picked.name };
  emit();
  // The file goes up with the storage client, which a signed-out page no longer loads up front: fetch it now, alongside
  // the request that creates the document, so the upload doesn't wait for it afterwards.
  void supabaseBrowser().catch(() => undefined);
  // A big photo goes up at the size the reader needs (about 1600 x 1200 px, JPEG): seconds less on a phone connection. The original
  // when it's small already or anything fails. Checked again: the smaller copy is what's declared and sent.
  // A JPEG keeps its name whether it's made smaller or not (shrunkName), so its document is created while it shrinks
  // (Dec 8-11, tap to document: photos 0.9-11.6 s, PDFs 0.7-2.7 s, the difference mostly the shrink). It's
  // declared at the original's size, the larger of the two: the server only checks that against the 50 MB limit, and
  // /start saves the size that actually arrived. Any other photo is renamed .jpg when it shrinks, so it's shrunk first.
  // A big Word or PowerPoint file goes up without its pictures (slim-office.ts: the reader only uses its text, and the
  // pictures are most of the bytes), under the same name, so its document is created meanwhile too.
  const office = isOfficeFile(picked.name);
  const sameName = office || shrunkName(picked.name) === picked.name;
  const shrinking = (office ? slimOffice(picked) : shrinkImage(picked)).then((shrunk) => (shrunk !== picked && !validateFile(shrunk) ? shrunk : picked));
  const declared = sameName ? picked : await shrinking;

  let res: Response;
  try {
    res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: declared.name, size: declared.size, type: declared.type, ...(opts.testOne ? { testOne: true } : {}) }),
    });
  } catch {
    pending = null;
    emit();
    return { error: "You're offline. Check your connection and try again." };
  }
  const body = (await res.json().catch(() => ({}))) as { documentId?: string; path?: string; token?: string; error?: string; code?: string; queued?: boolean };
  pending = null;
  if (!res.ok || !body.documentId || !body.path || !body.token) {
    emit();
    return { error: body.error ?? "Couldn't start the upload.", code: body.code };
  }

  const id = body.documentId;
  // A queued upload (free account past its free document) has no feed to open yet: it finishes uploading here and
  // the uploader sends them to the Studio, where it waits its turn.
  if (!body.queued) onCreated(id);
  // The JPEG still shrinking (see above): the feed is open meanwhile. Never rejects (the original on any failure).
  const file = await shrinking;
  const job: Job = { id, file, path: body.path, token: body.token, tries: 0 };
  jobs.set(id, job);
  // Kept in the browser's storage until it has started, so it can carry on if the phone closes the tab mid-upload.
  void stashUpload(id, file, body.path, body.token);
  const result = await sendFile(job);
  if (!result.error) return body.queued ? { queued: true } : {};
  if (!body.queued) return result; // its feed shows the failure, with a retry
  return settleQueued(job, result);
}

/**
 * A queued upload that failed has no feed to show it: decide here, without saying "failed" about an upload that still
 * goes through. It used to be reported failed while the retry (retryWhenBack) sent it anyway, and picking the file again
 * made a second queued copy. Only the start failed: the file is there and the server queues it (spool.ts settleUploads).
 * Otherwise each retry's answer is waited for (a blip on screen: a moment; away or offline: until they're back). Still
 * failing with no retry left: given up here, so nothing carries on in the background and picking the file again can't
 * make a second copy (the empty document is failed and its upload given back later).
 */
async function settleQueued(job: Job, result: { error?: string }): Promise<{ error?: string; queued?: boolean }> {
  let last = result;
  while (!job.uploaded && job.retrying) {
    const again = await job.retrying;
    if (!again) break;
    if (!again.error) return { queued: true };
    last = again;
  }
  if (job.uploaded) return { queued: true };
  jobs.delete(job.id);
  void dropUpload(job.id);
  return last;
}

/** An upload in flight: what's needed to send the file again (a retry, or coming back to the app). */
type Job = {
  id: string;
  file: File;
  path: string;
  token: string;
  tries: number;
  uploaded?: boolean;
  /** The retry waiting or running (retryWhenBack): its answer, or null if it didn't send. */
  retrying?: Promise<{ error?: string } | null>;
};
const jobs = new Map<string, Job>();

/** Send the file to its signed slot and start unspooling it. Safe to run again after a failure. */
async function sendFile(job: Job): Promise<{ error?: string }> {
  const { id, file } = job;
  job.tries++;
  uploads.set(id, { phase: "uploading", fileName: file.name });
  emit();
  // Any throw here (the client chunk failing to load, a dropped connection) must surface as an error the
  // person can retry, never leave the feed sitting on "Uploading your file" forever.
  let error: unknown = null;
  // Already sent on an earlier try (only the start failed): don't send it again.
  if (!job.uploaded) {
    try {
      const supabase = await supabaseBrowser();
      ({ error } = await supabase.storage.from("documents").uploadToSignedUrl(job.path, job.token, file, { contentType: MIME[extensionOf(file.name)] ?? file.type }));
    } catch (err) {
      error = err ?? new Error("upload failed");
    }
    // The file got there on an earlier try whose answer was lost: it's there, carry on.
    if (error && /already exists|duplicate|409/i.test(String((error as { message?: string })?.message ?? error))) error = null;
    if (!error) job.uploaded = true;
  }
  if (error) {
    // Too big for storage is not a connection problem: say so (and don't retry it).
    const tooBig = /exceeded|too large|payload|413/i.test(String((error as { message?: string })?.message ?? error));
    uploads.set(id, { phase: "error", fileName: file.name, error: tooBig ? "That file is too big. Try a smaller one (under 50 MB)." : "Upload failed. Check your connection and try again." });
    emit();
    if (!tooBig) retryWhenBack(job);
    return { error: "Upload failed." };
  }
  uploads.set(id, { phase: "starting", fileName: file.name });
  emit();
  const start = await fetch(`/api/documents/${id}/start`, { method: "POST" }).catch(() => null);
  if (!start?.ok) {
    uploads.set(id, { phase: "error", fileName: file.name, error: "Couldn't start unspooling. Tap retry." });
    emit();
    retryWhenBack(job);
    return { error: "start failed" };
  }
  uploads.set(id, { phase: "done", fileName: file.name });
  jobs.delete(id);
  void dropUpload(id);
  emit();
  return {};
}

/**
 * The upload failed while they were away (switched apps to copy something, locked the phone) or offline: try again
 * by itself as soon as the page is back on screen and online, a couple of times, instead of leaving it failed.
 */
function retryWhenBack(job: Job) {
  job.retrying = undefined;
  if (job.tries > 3 || typeof window === "undefined") return;
  const away = document.hidden || !navigator.onLine;
  // On screen, one quiet retry only.
  if (!away && job.tries >= 2) return;
  let answer: (r: { error?: string } | null) => void = () => {};
  job.retrying = new Promise((resolve) => (answer = resolve));
  const go = () => {
    if (document.hidden || !navigator.onLine) {
      // Away (or gone away before the quiet retry): when they're back.
      document.addEventListener("visibilitychange", go);
      window.addEventListener("online", go);
      return;
    }
    document.removeEventListener("visibilitychange", go);
    window.removeEventListener("online", go);
    if (jobs.get(job.id) === job && uploads.get(job.id)?.phase === "error") void sendFile(job).then(answer, () => answer(null));
    else answer(null);
  };
  // A blip while on screen: the quiet retry after a moment.
  if (away) go();
  else window.setTimeout(go, 2500);
}

/** The retry button on a failed upload: send the file again if we still have it. False if it isn't here any more. */
export function retryUpload(documentId: string): boolean {
  const job = jobs.get(documentId);
  if (!job) return false;
  job.tries = 0;
  void sendFile(job);
  return true;
}

/**
 * The page was reloaded (the phone closed the tab mid-upload, or they refreshed): if this document's file is still
 * in the browser's storage, carry on uploading it. True when it picked the upload back up.
 */
export async function resumeUpload(documentId: string): Promise<boolean> {
  if (jobs.has(documentId)) return true;
  const saved = await takeUpload(documentId);
  if (!saved) return false;
  const job: Job = { id: documentId, file: saved.file, path: saved.path, token: saved.token, tries: 0 };
  jobs.set(documentId, job);
  void stashUpload(documentId, saved.file, saved.path, saved.token);
  void sendFile(job);
  return true;
}

/**
 * Warm the upload routes before they're needed: the tap that starts an unspool used to wait 1-5 s for the document to
 * be created (visit log, Dec 10-13: tap to document 1.0-5.3 s, while the server's own checks took 0.1-0.5 s), most of
 * it a server instance starting up after a quiet spell. Asked for when someone starts choosing a file or typing a topic
 * (any tap, key or focus on a page with an uploader), at most once every 90 s. Nothing is read or written.
 */
const WARM_EVERY_MS = 90_000;
let warmedAt = 0;
export function warmUploads() {
  if (typeof window === "undefined" || Date.now() - warmedAt < WARM_EVERY_MS) return;
  warmedAt = Date.now();
  for (const url of ["/api/uploads", "/api/documents/warm", "/api/documents/warm/start"]) {
    void fetch(url, { method: "GET", cache: "no-store" }).catch(() => undefined);
  }
}

// A typed topic travels as a small text "file" named <topic>.prompt, so it can wait through sign-up
// (and Google's redirect) exactly like a picked file. The server researches it instead of reading it.
const PROMPT_EXT = "prompt";
const PASTE_EXT = "paste";

export function promptFile(text: string): File {
  const clean = tidyPrompt(text);
  // A pasted document travels as .paste (labelled TEXT), a topic as .prompt (labelled TOPIC).
  return new File([clean], `${promptTitle(clean).replace(/[\\/.]/g, " ").trim() || "Topic"}.${isPastedDocument(clean) ? PASTE_EXT : PROMPT_EXT}`, { type: "text/plain" });
}

export const isPromptFile = (file: File) => [PROMPT_EXT, PASTE_EXT].includes(extensionOf(file.name));
export const displayName = (file: File) => (isPromptFile(file) ? file.name.replace(/\.[^.]+$/, "") : file.name);

/** Start reels from a typed topic: one request creates the document and starts the research. */
export async function startPrompt(text: string, onCreated: (documentId: string) => void, opts: { testOne?: boolean } = {}): Promise<{ error?: string; code?: string; queued?: boolean }> {
  const prompt = tidyPrompt(text);
  if (prompt.length < 3) return { error: "Type a topic to study." };
  pending = { phase: "creating", fileName: promptTitle(prompt) };
  emit();
  let res: Response;
  try {
    res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: prompt.slice(0, PROMPT_MAX_CHARS), ...(opts.testOne ? { testOne: true } : {}) }),
    });
  } catch {
    pending = null;
    emit();
    return { error: "You're offline. Check your connection and try again." };
  }
  const body = (await res.json().catch(() => ({}))) as { documentId?: string; error?: string; code?: string; queued?: boolean };
  pending = null;
  if (!res.ok || !body.documentId) {
    emit();
    return { error: body.error ?? "Couldn't start. Try again.", code: body.code };
  }
  uploads.set(body.documentId, { phase: "done", fileName: promptTitle(prompt) });
  emit();
  if (body.queued) return { queued: true };
  onCreated(body.documentId);
  return {};
}

// The instant "starting" card: on screen from the tap that starts an unspool until its feed (the real loading
// screen) mounts, so there's never a dead moment while the server creates the document and the page changes.
export type LaunchKind = "topic" | "file" | "photo";
type Launch = { title: string; since: number; kind: LaunchKind };
let launching: Launch | null = null;
let launchTimer: ReturnType<typeof setTimeout> | undefined;
/** How long the card stays at least, so its steps (searching, reading...) can actually be seen. */
const LAUNCH_MIN_MS: Record<LaunchKind, number> = { topic: 20000, file: 12000, photo: 12000 };

// Kept in sessionStorage too: if the page changes with a full reload (a new version of the site went live while
// the tab was open, so Next.js reloads instead of navigating), the card picks up where it was instead of
// vanishing after a second.
const LAUNCH_KEY = "unspool:launch";
function saveLaunch() {
  try {
    if (launching) sessionStorage.setItem(LAUNCH_KEY, JSON.stringify(launching));
    else sessionStorage.removeItem(LAUNCH_KEY);
  } catch {}
}
if (typeof window !== "undefined") {
  try {
    const saved = JSON.parse(sessionStorage.getItem(LAUNCH_KEY) ?? "null") as Launch | null;
    if (saved && saved.kind in LAUNCH_MIN_MS && Date.now() - saved.since < LAUNCH_MIN_MS[saved.kind]) {
      // After hydration (the server never renders the card), then the feed ends it as usual.
      setTimeout(() => {
        launching = saved;
        launchTimer = setTimeout(() => endLaunch(true), Math.max(0, LAUNCH_MIN_MS[saved.kind] - (Date.now() - saved.since)));
        emit();
      }, 0);
    } else sessionStorage.removeItem(LAUNCH_KEY);
  } catch {}
}

export function beginLaunch(title: string, kind: LaunchKind = "file") {
  launching = { title, since: Date.now(), kind };
  saveLaunch();
  clearTimeout(launchTimer);
  // Never strand it: if nothing ends it (a slow page, an error path we didn't see), it goes after 30 s.
  launchTimer = setTimeout(endLaunch, 30_000);
  emit();
}

/** The feed is in: let the card go once it has had its minimum time. `now` skips that (errors, the queue). */
export function endLaunch(now = false) {
  if (!launching) return;
  const left = now ? 0 : LAUNCH_MIN_MS[launching.kind] - (Date.now() - launching.since);
  clearTimeout(launchTimer);
  if (left > 0) {
    launchTimer = setTimeout(() => endLaunch(true), left);
    return;
  }
  launching = null;
  saveLaunch();
  emit();
}

const noSubscribe = () => () => {};
export function useLaunching() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  // Null while hydrating (the server never renders the card), so a card restored after a reload can't mismatch.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated ? launching : null;
}
