"use client";

// Google sign-in leaves the page, which drops a file held in memory. Before that redirect we park the
// file in IndexedDB and pick it back up when the visitor returns (see ResumeStashedUpload).

const DB = "unspool";
const STORE = "pending-upload";
const KEY = "file";
const MAX_AGE_MS = 30 * 60 * 1000;

type Stashed = { bytes: ArrayBuffer; name: string; type: string; lastModified: number; at: number };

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

/** Park a file across a full-page redirect. Resolves false if the browser won't store it. */
export async function stashFile(file: File): Promise<boolean> {
  if (!canStashFiles()) return false;
  try {
    const value: Stashed = { bytes: await file.arrayBuffer(), name: file.name, type: file.type, lastModified: file.lastModified, at: Date.now() };
    await run("readwrite", (s) => s.put(value, KEY));
    return true;
  } catch {
    return false;
  }
}

/** Take the parked file back out (removing it). Null if there is none or it's stale. */
export async function takeStashedFile(): Promise<File | null> {
  if (!canStashFiles()) return null;
  try {
    const value = (await run("readonly", (s) => s.get(KEY))) as Stashed | undefined;
    if (!value) return null;
    await run("readwrite", (s) => s.delete(KEY));
    if (!value.bytes || Date.now() - value.at > MAX_AGE_MS) return null;
    return new File([value.bytes], value.name, { type: value.type, lastModified: value.lastModified });
  } catch {
    return null;
  }
}

/** Query flag on the OAuth return URL (`/?resume=1`) so the page knows to resume the parked upload. */
export const RESUME_PARAM = "resume";
export const RESUME_VALUE = "1";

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
