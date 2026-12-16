// Photos are made smaller in the browser before they're uploaded: a phone photo of notes is 2 to 4 MB, and sending it
// took 3.5 s (p50) and up to 8.7 s on a phone connection before unspooling could start. The reader only ever uses 2400
// px on the long side (src/lib/extract.ts resizes anything bigger on the server), and reads as well at ~1600 x 1200: big enough
// for small handwriting to stay legible, at a fraction of the bytes. Anything that goes wrong (a format the browser
// can't decode, a canvas too big for the device, a slow phone) sends the original instead, as before.
// The size and naming rules are plain functions (no DOM, no imports), tested in scripts/shrink-image-test.mts.

/** The long edge sent at most: the same as the server's own resize (src/lib/extract.ts), so it never resizes twice. */
export const SHRINK_LONG_EDGE = 2400;
/**
 * And at most this many pixels (1600 x 1200 for a 4:3 photo): the reader read dense handwritten pages word for word
 * the same at 1600 and even 1200 px as at 2400 (Dec 16, scripts/reel-lab/ocr-compare.ts), for less than half the
 * bytes to upload and half the image tokens to read. A long receipt or a panorama keeps its long edge up to 2400, so
 * its short side isn't squeezed unreadably narrow.
 */
export const SHRINK_MAX_PIXELS = 1600 * 1200;
export const SHRINK_QUALITY = 0.85;
/** Smaller than this is sent as it is, without even decoding it: it's quick to upload already. */
export const SHRINK_SKIP_BYTES = 600_000;
/** Within the long edge and under this, it's sent as it is too. */
export const SHRINK_KEEP_BYTES = 1_500_000;
/** A slow phone gives up on shrinking after this and sends the original. */
export const SHRINK_TIMEOUT_MS = 6000;

const EXT = /\.([a-z0-9]+)$/i;
const extOf = (name: string) => EXT.exec(name)?.[1]?.toLowerCase() ?? "";

/** HEIC / HEIF (iPhone photos): only sent after it's turned into a JPEG, as the server doesn't read it. */
export const isHeic = (name: string, type = "") => /^(heic|heif)$/.test(extOf(name)) || /^image\/hei[cf]/i.test(type);

/** A photo this can shrink: JPEG, PNG, WebP, or HEIC where the browser can decode it. */
export function canShrink(name: string, type = ""): boolean {
  return /^(jpe?g|png|webp)$/.test(extOf(name)) || isHeic(name, type);
}

/** Width and height that fit `max` on the long edge and `maxPixels` in all (never larger than the original). */
export function fitLongEdge(width: number, height: number, max = SHRINK_LONG_EDGE, maxPixels = SHRINK_MAX_PIXELS): { width: number; height: number } {
  const long = Math.max(width, height);
  const k = Math.min(1, max / long, Math.sqrt(maxPixels / (width * height)));
  if (!(k < 1)) return { width, height };
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** Whether a decoded photo is worth re-encoding: over the long edge, or big in bytes. HEIC always is. */
export function worthShrinking(bytes: number, width: number, height: number, heic = false): boolean {
  return heic || Math.max(width, height) > SHRINK_LONG_EDGE || width * height > SHRINK_MAX_PIXELS || bytes > SHRINK_KEEP_BYTES;
}

/** The name the smaller copy goes by: the same name as a JPEG ("notes.png" → "notes.jpg", "IMG_1.HEIC" → "IMG_1.jpg"). */
export function shrunkName(name: string): string {
  const ext = extOf(name);
  if (ext === "jpg" || ext === "jpeg") return name;
  const base = ext ? name.slice(0, -(ext.length + 1)) : name;
  return `${base.trim() || "photo"}.jpg`;
}

/** Keep the re-encoded copy only when it's clearly smaller (a HEIC is always swapped: the original can't be read). */
export const keepShrunk = (original: number, shrunk: number, heic = false) => shrunk > 0 && (heic || shrunk < original * 0.9);

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

/** The photo decoded the right way up (both routes apply the EXIF orientation). */
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // Some browsers decode a format only through <img> (HEIC on Safari): try that.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function canvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

/** Draw `src` at the target size: in halves while it's more than twice as big, so fine strokes don't break up. */
function draw(src: CanvasImageSource, sw: number, sh: number, width: number, height: number): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let w = sw;
  let h = sh;
  while (w / 2 > width && h / 2 > height) {
    const step = canvas(Math.round(w / 2), Math.round(h / 2));
    const sctx = step.getContext("2d");
    if (!sctx) throw new Error("no 2d context");
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(cur, 0, 0, step.width, step.height);
    cur = step;
    w = step.width;
    h = step.height;
  }
  const out = canvas(width, height);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  // JPEG has no transparency: a transparent PNG goes on white, like the server's own resize.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(cur, 0, 0, width, height);
  return out;
}

const toJpeg = (c: HTMLCanvasElement) => new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", SHRINK_QUALITY));

async function shrink(file: File): Promise<File> {
  const heic = isHeic(file.name, file.type);
  if (!heic && file.size <= SHRINK_SKIP_BYTES) return file;
  const img = await decode(file);
  try {
    if (!img.width || !img.height || !worthShrinking(file.size, img.width, img.height, heic)) return file;
    const size = fitLongEdge(img.width, img.height);
    const blob = await toJpeg(draw(img.source, img.width, img.height, size.width, size.height));
    if (!blob || blob.type !== "image/jpeg" || !keepShrunk(file.size, blob.size, heic)) return file;
    return new File([blob], shrunkName(file.name), { type: "image/jpeg", lastModified: file.lastModified });
  } finally {
    img.close();
  }
}

/**
 * `file` made smaller for upload when it's a big photo (about 1600 x 1200 px, long edge at most 2400, JPEG at 0.85), or `file` itself: not a
 * photo, already small, not decodable here, or anything failed or took too long. Never throws.
 */
export async function shrinkImage(file: File): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined" || !canShrink(file.name, file.type)) return file;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([shrink(file), new Promise<File>((resolve) => (timer = setTimeout(() => resolve(file), SHRINK_TIMEOUT_MS)))]);
  } catch {
    return file;
  } finally {
    clearTimeout(timer);
  }
}
