// Small rules about uploads, kept free of server imports so they can be checked on their own (scripts/upload-inputs-test.mts).
import { extensionOf } from "./config";

/** The longest file name a document keeps. */
export const MAX_FILE_NAME = 200;

/**
 * A file's name cut to `max` characters with its extension kept. Cutting the end off a long name ("... speaker notes
 * final v2.pdf", 209 characters) took its ".pdf" with it, so the upload was refused as an unsupported file.
 */
export function fitFileName(name: string, max = MAX_FILE_NAME): string {
  const t = name.trim();
  if (t.length <= max) return t;
  const ext = extensionOf(t);
  // No extension worth keeping (none, or one too long to be real): a plain cut, as before.
  if (!ext || ext.length + 2 > max / 2) return t.slice(0, max);
  return `${t.slice(0, max - ext.length - 1).trimEnd()}.${ext}`;
}

/**
 * The type a document's badge shows: a typed topic or a paste by what it is ("prompt" / "paste": TOPIC / TEXT), a file by
 * its extension. A topic's file name is its title, so by extension "Photosynthesis, AP Bio" read as DOC, "Intro to
 * Node.js" as JS and "AP Calc unit 3.2" as 2.
 */
export function badgeType(fileType: string | null | undefined, fileName: string): string {
  return fileType === "prompt" || fileType === "paste" ? fileType : extensionOf(fileName);
}

/** An upload whose file never arrived (tab closed, connection dropped) is failed instead of "Uploading" forever. */
const STALE_UPLOAD_MS = 15 * 60e3;
/** A slow phone connection's upload speed (about 0.13 Mbps): a big file gets as long as it needs at this speed. */
const SLOW_UPLOAD_BYTES_PER_S = 16 * 1024;
/** The browser keeps a file it's sending 110 minutes (file-stash.ts), inside the signed upload slot's 2 hours. */
export const SENDING_UPLOAD_MS = 110 * 60e3;

/**
 * How long after its document was made an upload is given up on (failed, and the upload given back; spool.ts
 * settleUploads): 15 minutes, or as long as the declared size takes at a slow phone connection's speed (50 MB: 53
 * minutes), never past the time the browser keeps the file. A fixed 15 minutes failed a big file on a slow connection
 * every time, while it was still being sent, and the file that arrived later was never used.
 */
export function uploadGivenUpAfterMs(fileSize: number | null): number {
  const bytes = Number(fileSize) > 0 ? Number(fileSize) : 0;
  return Math.min(SENDING_UPLOAD_MS, Math.max(STALE_UPLOAD_MS, (bytes / SLOW_UPLOAD_BYTES_PER_S) * 1000));
}
