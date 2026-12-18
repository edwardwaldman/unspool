"use client";

// Google sign-in leaves the page, which drops a file held in memory. Before that redirect we park the
// file in IndexedDB and pick it back up when the visitor returns (see ResumeStashedUpload).

const DB = "unspool";
const STORE = "pending-upload";
const KEY = "file";
const MAX_AGE_MS = 30 * 60 * 1000;

type Stashed = { bytes: ArrayBuffer; name: string; type: string; lastModified: number; at: number; nonce?: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

export const canStashFiles = () => typeof window !== "undefined" && "indexedDB" in window;

/**
 * Park a file across a full-page redirect. Resolves to a one-time code for the return URL (?resume=<code>), or null if
 * the browser won't store it. Only a return carrying that code picks the file up without asking.
 */
export async function stashFile(file: File): Promise<string | null> {
  if (!canStashFiles()) return null;
  try {
    const nonce = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const value: Stashed = { bytes: await file.arrayBuffer(), name: file.name, type: file.type, lastModified: file.lastModified, at: Date.now(), nonce };
    await run("readwrite", (s) => s.put(value, KEY));
    return nonce;
  } catch {
    return null;
  }
}

/**
 * Take the parked file back out (removing it). Null if there is none or it's stale. `sure` is true when the return
 * URL carried this file's code (the same sign-in that parked it); otherwise the caller must ask before uploading it,
 * since it may have been parked by someone else on this browser.
 */
export async function takeStashedFile(code?: string | null): Promise<{ file: File; sure: boolean } | null> {
  if (!canStashFiles()) return null;
  try {
    const value = (await run("readonly", (s) => s.get(KEY))) as Stashed | undefined;
    if (!value) return null;
    await run("readwrite", (s) => s.delete(KEY));
    if (!value.bytes || Date.now() - value.at > MAX_AGE_MS) return null;
    const file = new File([value.bytes], value.name, { type: value.type, lastModified: value.lastModified });
    return { file, sure: Boolean(code && value.nonce && code === value.nonce) };
  } catch {
    return null;
  }
}

/**
 * Everything this browser parked: the sign-in file and any uploads in flight (with their signed upload tokens). Called
 * at sign-out and account deletion, so the next person on the device gets none of it.
 */
export async function clearStash() {
  if (!canStashFiles()) return;
  try {
    await run("readwrite", (s) => s.clear());
  } catch {}
}

/** Drop parked entries past their use-by time (they were kept until that same document happened to be resumed). */
export async function sweepStash() {
  if (!canStashFiles()) return;
  try {
    const keys = (await run("readonly", (s) => s.getAllKeys())) as IDBValidKey[];
    for (const k of keys) {
      const v = (await run("readonly", (s) => s.get(k))) as Stashed | undefined;
      const max = String(k).startsWith("upload:") ? UPLOAD_MAX_AGE_MS : MAX_AGE_MS;
      if (!v?.at || Date.now() - v.at > max) await run("readwrite", (s) => s.delete(k));
    }
  } catch {}
}

/** Query flag on the OAuth return URL (`/?resume=1`) so the page knows to resume the parked upload. */
export const RESUME_PARAM = "resume";
/** Old return links (?resume=1) carry no code: their file is offered, not uploaded straight away. */
export const RESUME_VALUE = "1";

/**
 * The return URL's resume flag: whether it has one, its one-time code, and the same URL without it (for the address bar).
 * The code is read before the flag comes off: read after, it was always null, so every Google or Apple sign-in that
 * parked a file asked "Upload ... to this account?" instead of uploading it straight away.
 */
export function readResumeParam(href: string): { flagged: boolean; code: string | null; rest: string } {
  const url = new URL(href);
  const flagged = url.searchParams.has(RESUME_PARAM);
  const code = url.searchParams.get(RESUME_PARAM) || null;
  url.searchParams.delete(RESUME_PARAM);
  return { flagged, code, rest: url.toString() };
}

// ---- Uploads in flight, one per document: kept until the upload has started, so it can carry on after the phone
// closes the tab mid-upload (iOS does that to a backgrounded tab). Same store, keyed "upload:<documentId>".

type StashedUpload = Stashed & { path: string; token: string };
/** Signed upload slots last two hours; older ones can't be resumed. */
const UPLOAD_MAX_AGE_MS = 110 * 60 * 1000;

export async function stashUpload(documentId: string, file: File, path: string, token: string) {
  if (!canStashFiles()) return;
  try {
    const value: StashedUpload = { bytes: await file.arrayBuffer(), name: file.name, type: file.type, lastModified: file.lastModified, at: Date.now(), path, token };
    await run("readwrite", (s) => s.put(value, `upload:${documentId}`));
  } catch {
    // Storage full or blocked (private mode): the upload just can't be resumed after a reload.
  }
}

export async function takeUpload(documentId: string): Promise<{ file: File; path: string; token: string } | null> {
  if (!canStashFiles()) return null;
  try {
    const value = (await run("readonly", (s) => s.get(`upload:${documentId}`))) as StashedUpload | undefined;
    if (!value?.bytes) return null;
    if (Date.now() - value.at > UPLOAD_MAX_AGE_MS) {
      await dropUpload(documentId);
      return null;
    }
    return { file: new File([value.bytes], value.name, { type: value.type, lastModified: value.lastModified }), path: value.path, token: value.token };
  } catch {
    return null;
  }
}

export async function dropUpload(documentId: string) {
  if (!canStashFiles()) return;
  try {
    await run("readwrite", (s) => s.delete(`upload:${documentId}`));
  } catch {}
}

/** Throw away the parked sign-in file without using it (the visitor closed the sign-up, or it was used in place). */
export async function dropStashedFile() {
  if (!canStashFiles()) return;
  try {
    await run("readwrite", (s) => s.delete(KEY));
  } catch {}
}
