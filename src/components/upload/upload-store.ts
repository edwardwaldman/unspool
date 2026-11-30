"use client";

import { useSyncExternalStore } from "react";
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, extensionOf } from "@/lib/config";
import { PROMPT_MAX_CHARS, isPastedDocument, promptTitle, tidyPrompt } from "@/lib/prompt-text";
import { supabaseBrowser } from "../auth/supabase-browser";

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
  if (file.size > MAX_FILE_BYTES) return "That file is over 25 MB. Try a smaller one (or the chapter you need).";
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
export async function startUpload(file: File, onCreated: (documentId: string) => void, opts: { testOne?: boolean } = {}): Promise<{ error?: string; code?: string; queued?: boolean }> {
  const invalid = validateFile(file);
  if (invalid) return { error: invalid };
  pending = { phase: "creating", fileName: file.name };
  emit();

  let res: Response;
  try {
    res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, size: file.size, type: file.type, ...(opts.testOne ? { testOne: true } : {}) }),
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
  uploads.set(id, { phase: "uploading", fileName: file.name });
  emit();
  // A queued upload (free account past its free document) has no feed to open yet: it finishes uploading here and
  // the uploader sends them to the Studio, where it waits its turn.
  if (!body.queued) onCreated(id);

  // Any throw here (the client chunk failing to load, a dropped connection) must surface as an error the
  // person can retry, never leave the feed sitting on "Uploading your file" forever.
  let error: unknown = null;
  try {
    const supabase = await supabaseBrowser();
    ({ error } = await supabase.storage
      .from("documents")
      .uploadToSignedUrl(body.path, body.token, file, { contentType: MIME[extensionOf(file.name)] ?? file.type }));
  } catch (err) {
    error = err ?? new Error("upload failed");
  }
  if (error) {
    uploads.set(id, { phase: "error", fileName: file.name, error: "Upload failed. Check your connection and try again." });
    emit();
    return { error: "Upload failed." };
  }
  uploads.set(id, { phase: "starting", fileName: file.name });
  emit();
  const start = await fetch(`/api/documents/${id}/start`, { method: "POST" }).catch(() => null);
  if (!start?.ok) {
    uploads.set(id, { phase: "error", fileName: file.name, error: "Couldn't start unspooling. Tap retry." });
    emit();
    return { error: "start failed" };
  }
  uploads.set(id, { phase: "done", fileName: file.name });
  emit();
  return body.queued ? { queued: true } : {};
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
