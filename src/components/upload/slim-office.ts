// Word and PowerPoint files go up without their pictures, videos and embedded files: the reader only ever uses their
// text (src/lib/extract.ts reads ppt/slides/slideN.xml for a deck and word/document.xml through mammoth for a
// document), and the pictures are most of the bytes. A 1.1 MB deck took 2.6-3.5 s to upload and a 1.5 MB one 5.8 s
// before reading could start (Dec 13); its text is tens of KB. Every other part of the file is kept as it is (its XML,
// relationships, notes, charts), so what the reader gets out of it is the same text, word for word (tested in
// scripts/slim-office-test.mts). Anything that goes wrong, or a file that wouldn't get much smaller, sends the original.

/** Smaller than this goes as it is: quick to upload already. */
export const SLIM_MIN_BYTES = 300_000;
/** The slim copy is only sent when it's at most this share of the original. */
export const SLIM_KEEP_RATIO = 0.7;
/** A slow phone gives up and sends the original. */
export const SLIM_TIMEOUT_MS = 4000;

/** A Word or PowerPoint file (by name). */
export const isOfficeFile = (name: string) => /\.(docx|pptx)$/i.test(name);

/**
 * The parts left out: pictures, audio and video (word/media, ppt/media), embedded files (word/embeddings,
 * ppt/embeddings: an Excel sheet in a slide, say) and the file's thumbnail. None of them is text the reader uses.
 */
export function droppablePart(path: string): boolean {
  return /^(word|ppt)\/(media|embeddings)\//i.test(path) || /^docProps\/thumbnail\.[a-z0-9]+$/i.test(path);
}

type ZipLike = {
  files: Record<string, { dir: boolean }>;
  remove(path: string): unknown;
  generateAsync(opts: { type: "uint8array"; compression: "DEFLATE"; compressionOptions: { level: number } }): Promise<Uint8Array>;
};

/** The file's bytes without the droppable parts, or null when there's nothing worth dropping. */
export async function slimOfficeBytes(bytes: ArrayBuffer | Uint8Array, load: (b: ArrayBuffer | Uint8Array) => Promise<ZipLike>): Promise<Uint8Array | null> {
  const zip = await load(bytes);
  const drop = Object.keys(zip.files).filter((p) => !zip.files[p].dir && droppablePart(p));
  if (!drop.length) return null;
  for (const p of drop) zip.remove(p);
  // The parts kept are copied as they were compressed (JSZip reuses an unchanged entry's compressed bytes).
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

async function slim(file: File): Promise<File> {
  if (!isOfficeFile(file.name) || file.size < SLIM_MIN_BYTES) return file;
  const JSZip = (await import("jszip")).default;
  const out = await slimOfficeBytes(await file.arrayBuffer(), (b) => JSZip.loadAsync(b) as unknown as Promise<ZipLike>);
  if (!out || out.byteLength > file.size * SLIM_KEEP_RATIO || out.byteLength < 22) return file;
  // A zip starts with a local file header ("PK\x03\x04"), which the server checks before reading.
  if (out[0] !== 0x50 || out[1] !== 0x4b || out[2] !== 0x03 || out[3] !== 0x04) return file;
  return new File([out as BlobPart], file.name, { type: file.type, lastModified: file.lastModified });
}

/** `file` without its pictures when it's a big Word or PowerPoint file, or `file` itself. Never throws. */
export async function slimOffice(file: File): Promise<File> {
  if (typeof window === "undefined" || !isOfficeFile(file.name) || file.size < SLIM_MIN_BYTES) return file;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([slim(file), new Promise<File>((resolve) => (timer = setTimeout(() => resolve(file), SLIM_TIMEOUT_MS)))]);
  } catch {
    return file;
  } finally {
    clearTimeout(timer);
  }
}
