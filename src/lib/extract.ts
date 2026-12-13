import { MAX_PAGES, MAX_WORDS, extensionOf } from "./config";
import type { JSZipObject } from "jszip";
import { transcribeWithClaude, type CallReport } from "./claude";

export type Extracted = {
  text: string;
  pageCount: number | null;
  wordCount: number;
  truncated: boolean;
  method: "text" | "ocr";
};

export class ExtractionError extends Error {}

const IMAGE_TYPES: Record<string, "image/png" | "image/jpeg" | "image/webp"> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

function clean(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractPdf(buf: Buffer, maxPages: number) {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const totalPages = pdf.numPages;
  // Only parse the pages this tier reads, one at a time: unpdf's extractText() parses every page at once,
  // so a small file declaring tens of thousands of pages could exhaust the function's memory and time.
  const pages: string[] = [];
  try {
    for (let n = 1; n <= Math.min(totalPages, maxPages); n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
    }
  } finally {
    await pdf.loadingTask.destroy().catch(() => undefined);
  }
  return {
    text: pages.map((p, i) => `[Page ${i + 1}]\n${p}`).join("\n\n"),
    pageCount: totalPages,
    pagesTruncated: totalPages > maxPages,
    plainWords: countWords(pages.join(" ")),
  };
}

async function extractDocx(buf: Buffer) {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return value;
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");
}

async function extractPptx(buf: Buffer, maxSlides: number) {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buf);
  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)![1]) - Number(/(\d+)\.xml$/.exec(b)![1]));
  const slides: string[] = [];
  // Only the slides this plan reads (like PDF pages), and a linear scan: the old lazy `<a:t>([\s\S]*?)<\/a:t>` went
  // quadratic on a slide full of unclosed <a:t> tags, so one small file could hold the job for minutes.
  for (const [i, f] of slideFiles.slice(0, maxSlides).entries()) {
    const xml = await zip.files[f].async("string");
    if (xml.length > 8 * 1024 * 1024) throw new ExtractionError("One of these slides is too large to read. Try exporting it again.");
    const paragraphs = xml.split("</a:p>").map((p) =>
      [...p.matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(""),
    );
    slides.push(`[Slide ${i + 1}]\n${paragraphs.filter((p) => p.trim()).join("\n")}`);
  }
  return { text: slides.join("\n\n"), pageCount: slideFiles.length, truncated: slideFiles.length > maxSlides };
}

function capWords(text: string, maxWords: number) {
  const words = countWords(text);
  if (words <= maxWords) return { text, words, truncated: false };
  // Cut on a word boundary, keeping original whitespace.
  let count = 0;
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  let end = text.length;
  while ((m = re.exec(text))) {
    count++;
    if (count === maxWords) {
      end = m.index + m[0].length;
      break;
    }
  }
  return { text: text.slice(0, end), words: maxWords, truncated: true };
}

/** What an Office file may hold once unpacked. Real documents are a few MB of XML; mammoth builds a full DOM of it. */
const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 5000;

const startsWith = (buf: Buffer, bytes: number[], offset = 0) => bytes.every((b, i) => buf[offset + i] === b);

/**
 * Check the file's bytes match its extension before any parser or paid model sees it: the extension is
 * whatever the uploader typed. Text files must not be binary.
 */
function assertContentMatches(buf: Buffer, ext: string) {
  const ok =
    ext === "pdf"
      ? buf.subarray(0, 1024).includes("%PDF-")
      : ext === "docx" || ext === "pptx"
        ? startsWith(buf, [0x50, 0x4b, 0x03, 0x04])
        : ext === "png"
          ? startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
          : ext === "jpg" || ext === "jpeg"
            ? startsWith(buf, [0xff, 0xd8, 0xff])
            : ext === "webp"
              ? startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)
              : ext === "txt" || ext === "md"
                ? !buf.subarray(0, 64 * 1024).includes(0)
                : true; // unknown extensions are refused below

  if (!ok) throw new ExtractionError(`This file doesn't look like a real .${ext} file. Try exporting it again.`);
}

/** Refuse zip bombs: Office files are zips, and the parsers inflate entries fully into memory. */
async function assertSafeZip(buf: Buffer) {
  const JSZip = (await import("jszip")).default;
  let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch {
    throw new ExtractionError("We couldn't open this file. Try exporting it again.");
  }
  let entries = 0;
  let total = 0;
  const files: JSZipObject[] = [];
  zip.forEach((_, file) => {
    entries++;
    if (!file.dir) files.push(file);
    // JSZip keeps the central directory's declared size on the (internal) _data field.
    total += (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
  });
  const tooBig = () => new ExtractionError("This file is too large to unpack. Try a smaller file.");
  if (entries > MAX_ZIP_ENTRIES || total > MAX_UNZIPPED_BYTES) throw tooBig();
  // The declared sizes are written by whoever made the file and can lie (a 1 KB entry that inflates to gigabytes):
  // inflate for real, a chunk at a time, and stop at the budget, before any parser loads it whole.
  let inflated = 0;
  for (const file of files) {
    await new Promise<void>((resolve, reject) => {
      const stream = file.nodeStream("nodebuffer");
      stream
        .on("data", (chunk: Buffer) => {
          inflated += chunk.length;
          if (inflated > MAX_UNZIPPED_BYTES) {
            stream.pause();
            reject(tooBig());
          }
        })
        .on("error", () => reject(new ExtractionError("We couldn't open this file. Try exporting it again.")))
        .on("end", () => resolve());
    });
  }
}

/** Give up on a parser that runs too long (a crafted PDF can make it spin): the job fails cleanly instead of timing out. */
function withinTime<T>(work: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ExtractionError(message)), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/**
 * Load the reader a file of this name needs (pdf.js for a PDF, sharp for a photo, the Office readers), so it's ready
 * when the file has downloaded instead of loading after it: on a fresh server instance pdf.js took ~0.1-0.4 s to set up
 * and sharp up to ~1 s to load, one after the other with the download on reel 1's path. Nothing is read; never rejects.
 */
export function warmReader(fileName: string): Promise<void> {
  const ext = extensionOf(fileName);
  const loading =
    ext === "pdf"
      ? import("unpdf").then((m) => m.getResolvedPDFJS())
      : IMAGE_TYPES[ext]
        ? import("sharp")
        : ext === "docx"
          ? Promise.all([import("jszip"), import("mammoth")])
          : ext === "pptx"
            ? import("jszip")
            : Promise.resolve();
  return loading.then(() => undefined, () => undefined);
}

/** Pull readable text out of an uploaded file. Falls back to OCR (via Claude vision) for scans and images. */
export async function extractDocument(
  buf: Buffer,
  fileName: string,
  limits: {
    maxPages?: number;
    maxWords?: number;
    /** The reading model for scans and photos (pipeline flag ocr_model); the default reader when not given. */
    ocrModel?: string;
    /** Pipeline flag ocr_no_thinking: the reading request with thinking off. */
    ocrNoThinking?: boolean;
    /** The reading call's requests, time and token usage. */
    onOcr?: (r: CallReport) => void;
  } = {},
): Promise<Extracted> {
  const ocr = { ...(limits.ocrModel ? { model: limits.ocrModel } : {}), ...(limits.ocrNoThinking ? { noThinking: true } : {}), ...(limits.onOcr ? { report: limits.onOcr } : {}) };
  const maxPages = Math.min(limits.maxPages ?? 20, MAX_PAGES);
  const ext = extensionOf(fileName);
  let text = "";
  let pageCount: number | null = null;
  let truncated = false;
  let method: Extracted["method"] = "text";

  assertContentMatches(buf, ext);
  if (ext === "docx" || ext === "pptx") await assertSafeZip(buf);

  if (ext === "pdf") {
    const pdf = await withinTime(extractPdf(buf, maxPages), 90_000, "This PDF took too long to read. Try exporting it again, or a smaller file.");
    pageCount = pdf.pageCount;
    truncated = pdf.pagesTruncated;
    text = pdf.text;
    // Scanned PDFs have little or no text layer.
    const expected = Math.max(40, Math.min(pdf.pageCount, maxPages) * 25);
    if (pdf.plainWords < expected) {
      // The reader is paid per page it reads and per word it writes, and it reads the WHOLE file: a scan is only sent
      // when every page is one this plan reads (it used to send up to 100 pages on any plan, the free one too).
      const ocrPages = Math.min(maxPages, 100);
      if (buf.length > 30 * 1024 * 1024 || pdf.pageCount > ocrPages) {
        if (pdf.plainWords < 40) {
          throw new ExtractionError(
            pdf.pageCount > ocrPages
              ? `This PDF looks scanned (photos of pages), and scans can be up to ${ocrPages} pages on your plan. Try a PDF of just the pages you need.`
              : "This PDF looks scanned and is too large to read. Try a smaller file.",
          );
        }
      } else {
        const read = await transcribeWithClaude({ kind: "pdf", data: buf.toString("base64"), pages: pdf.pageCount }, ocr);
        if (countWords(read) > pdf.plainWords) {
          text = read;
          method = "ocr";
        }
      }
    }
  } else if (ext === "docx") {
    text = await withinTime(extractDocx(buf), 90_000, "This document took too long to read. Try exporting it again.");
  } else if (ext === "pptx") {
    const pptx = await extractPptx(buf, maxPages);
    text = pptx.text;
    pageCount = pptx.pageCount;
    truncated = pptx.truncated;
  } else if (ext === "txt" || ext === "md") {
    // Only as much as the word limit can use (a 50 MB text file used to be decoded and run through every regex whole).
    const room = Math.min(buf.length, (limits.maxWords ?? MAX_WORDS) * 20);
    text = buf.subarray(0, room).toString("utf8");
  } else if (IMAGE_TYPES[ext]) {
    // Phone photos are often 6-15 MB, over what the reader takes (about 5 MB): shrink them instead of refusing.
    const img = await fitImage(buf, IMAGE_TYPES[ext]);
    text = await transcribeWithClaude({ kind: "image", mediaType: img.mediaType, data: img.data.toString("base64") }, ocr);
    // An unreadable photo: the reader says so (UNREADABLE), or it slipped and wrote about the photo instead of its
    // contents ("the photo is too blurry"), which once got made into reels titled "Your Photo Needs a Retake".
    const t = text.trim();
    const aboutThePhoto = /\b(too blurry|blurry|out of focus|not legible|illegible|unreadable|can(?:no|')t (?:be )?(?:read|made out|make out)|unable to (?:read|transcribe|make out)|retake|no readable text|not clear enough)\b/i;
    if (/^UNREADABLE\b/i.test(t) || (t.split(/\s+/).length < 120 && aboutThePhoto.test(t))) {
      throw new ExtractionError("We couldn't read enough in this photo. Try a closer, well-lit shot of the page, with the text in focus.");
    }
    pageCount = 1;
    method = "ocr";
  } else {
    throw new ExtractionError("Unsupported file type. Try PDF, DOCX, PPTX, TXT, MD or an image.");
  }

  const capped = capWords(clean(text), limits.maxWords ?? MAX_WORDS);
  // A photo is often one handout, diagram or a few lines of notes: a lower bar than a whole file.
  const isImage = Boolean(IMAGE_TYPES[ext]);
  if (capped.words < (isImage ? 15 : 40)) {
    throw new ExtractionError(
      isImage
        ? "We couldn't read enough in this photo. Try a closer, well-lit shot of the page, with the text in focus."
        : "We couldn't find enough readable text in this file.",
    );
  }
  return {
    text: capped.text,
    pageCount,
    wordCount: capped.words,
    truncated: truncated || capped.truncated,
    method,
  };
}

/**
 * A photo the reader can take: under ~3.5 MB (base64 adds a third, the limit is 5 MB) and at most 2400 px on its long
 * side, which keeps text sharp. Bigger ones are turned upright, resized and saved as JPEG; small ones go as they are.
 */
async function fitImage(buf: Buffer, mediaType: "image/png" | "image/jpeg" | "image/webp") {
  const MAX_BYTES = 3.5 * 1024 * 1024;
  try {
    const sharpLib = (await import("sharp")).default;
    // A photo is at most a few tens of megapixels: a tiny file declaring a huge canvas is refused before it's decoded
    // (sharp's own default allows 268 MP, decoded up to three times here).
    const sharp = (input: Buffer) => sharpLib(input, { limitInputPixels: 60_000_000 });
    const meta = await sharp(buf).metadata();
    const long = Math.max(meta.width ?? 0, meta.height ?? 0);
    if (buf.length <= MAX_BYTES && long <= 2400) return { data: buf, mediaType };
    for (const [size, quality] of [[2400, 82], [2000, 75], [1600, 70]] as const) {
      // Transparent areas go white, not black (dark notes exported on a transparent background came out unreadable).
      const out = await sharp(buf).rotate().resize({ width: size, height: size, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toBuffer();
      if (out.length <= MAX_BYTES) return { data: out, mediaType: "image/jpeg" as const };
    }
  } catch (err) {
    console.error("[extract] image resize failed", err);
  }
  // Resizing failed: send it as it is only if it fits the AI service's 5 MB image limit once base64-encoded.
  if (buf.length <= 3.75 * 1024 * 1024) return { data: buf, mediaType };
  throw new ExtractionError("We couldn't use this photo. Try a smaller or clearer one.");
}
