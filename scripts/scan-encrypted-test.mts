// Pipeline flag scan_first_pages on an encrypted scan, offline (the reading call is a stand-in). Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/scan-encrypted-test.mts
// scripts/fixtures/encrypted-scan.pdf: 5 scanned pages (grey JPEG, colour JPEG, grey, 1-bit CCITT, colour), AES
// encrypted with a permissions password only, as many school PDFs are; encrypted-scan-1bit.pdf opens on a 1-bit page,
// which pdf.js can't decode here (its CCITT/JBIG2 decoder is a wasm file unpdf doesn't ship): read whole, as before. pdf-lib refuses it, so it can't be split. Each
// page has a black band at the top and a black bar at the bottom whose length says which page it is (80 px a page).
// Checks: the opening 3 pages' scans are taken out (decrypted, right way round, in order) and read as photos, handed on
// marked encrypted before the whole file's read is done; the whole file is read exactly once, and its text is the result.
import fs from "node:fs";
import sharp from "sharp";
import { extractDocument, openingScans, type FirstPages } from "../src/lib/extract";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const buf = fs.readFileSync("scripts/fixtures/encrypted-scan.pdf");

/** Which page a taken-out scan is (its bottom bar's length), and whether the top band is black (not inverted). */
async function look(jpeg: Buffer) {
  const { data, info } = await sharp(jpeg).greyscale().raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => data[Math.round(y * info.height) * info.width + Math.round(x * info.width)];
  let bar = 0;
  for (let x = 0; x < info.width; x++) if (data[Math.round(0.9125 * info.height) * info.width + x] < 128) bar++;
  return { page: Math.round(bar / (info.width * (80 / 600))), bandBlack: at(0.5, 0.1125) < 128, paperWhite: at(0.5, 0.5) > 200 };
}

// 1. The scans themselves.
const scans = await openingScans(buf, 3);
check(scans?.length === 3, "three opening scans taken out of the encrypted file");
const looks = await Promise.all((scans ?? []).map(look));
check(looks.map((l) => l.page).join(",") === "1,2,3", `in page order (bars say ${looks.map((l) => l.page).join(",")})`);
check(looks.every((l) => l.bandBlack && l.paperWhite), "black on white (not inverted)");
const oneBit = fs.readFileSync("scripts/fixtures/encrypted-scan-1bit.pdf");
check((await openingScans(oneBit, 3)) === null, "a 1-bit opening page: no scans (read whole instead)");

// 2. Through extractDocument with scan_first_pages.
const reads: { kind: string; at: number; done?: number }[] = [];
const transcribe = async (file: { kind: string; data: string }) => {
  const r = { kind: file.kind, at: Date.now() } as { kind: string; at: number; done?: number };
  reads.push(r);
  if (file.kind === "image") {
    await sleep(30);
    const { page } = await look(Buffer.from(file.data, "base64"));
    r.done = Date.now();
    return `Opening page ${page}. ` + Array.from({ length: 60 }, (_, i) => `o${page}x${i}`).join(" ");
  }
  await sleep(300);
  r.done = Date.now();
  return Array.from({ length: 5 }, (_, p) => `Whole page ${p + 1}. ` + Array.from({ length: 60 }, (_, i) => `w${p + 1}x${i}`).join(" ")).join("\n\n");
};
let first: (FirstPages & { at: number }) | null = null;
let done: { pages: number; parts: number } | null = null;
const out = await extractDocument(buf, "notes.pdf", {
  maxPages: 20,
  transcribe: transcribe as never,
  scanFirst: { pages: 3, onFirst: (fp) => (first = { ...fp, at: Date.now() }), onDone: (r) => (done = r) },
});
const whole = reads.filter((r) => r.kind === "pdf");
const images = reads.filter((r) => r.kind === "image");
check(images.length === 3, `the opening pages read as 3 photos (${images.length})`);
check(whole.length === 1, `the whole file read once (${whole.length})`);
const fp = first as (FirstPages & { at: number }) | null;
check(fp?.encrypted === true && fp.pages === 3 && fp.pageCount === 5, "handed on as the opening 3 of 5 pages, marked encrypted");
check(/Opening page 1\.[\s\S]*Opening page 2\.[\s\S]*Opening page 3\./.test(fp?.text ?? ""), "opening text in page order");
check(Boolean(fp && whole[0]?.done && fp.at < whole[0].done), "reel 1's pages handed on before the whole read finished");
check(Boolean(whole[0] && images[0] && whole[0].at - images[0].at < 100), "the whole read sent alongside, not after");
check(out.scanEncrypted === "first", "marked scan_encrypted=first");
check(out.method === "ocr" && out.text.startsWith("Whole page 1.") && /Whole page 5\./.test(out.text), "the document's text is the whole read");
check((done as { parts: number } | null)?.parts === 1, "onDone told");

// 3. The 1-bit file through extractDocument: read whole once, nothing handed on early, nothing broken.
reads.length = 0;
first = null;
const oneBitOut = await extractDocument(oneBit, "scan.pdf", { maxPages: 20, transcribe: transcribe as never, scanFirst: { pages: 3, onFirst: (fp) => (first = { ...fp, at: Date.now() }) } });
check(reads.length === 1 && reads[0].kind === "pdf" && first === null && oneBitOut.method === "ocr" && oneBitOut.scanEncrypted === "whole", "a 1-bit encrypted scan is read whole, as before (marked scan_encrypted=whole)");

// 4. Not encrypted: unchanged (split as before, no photo reads).
reads.length = 0;
const { PDFDocument } = await import("pdf-lib");
const plain = await PDFDocument.create();
for (let n = 0; n < 5; n++) plain.addPage([300 + n, 400]);
await extractDocument(Buffer.from(await plain.save()), "plain.pdf", { maxPages: 20, transcribe: (async (f: { kind: string }) => (reads.push({ kind: f.kind, at: Date.now() }), Array.from({ length: 200 }, (_, i) => `w${i}`).join(" "))) as never, scanFirst: { pages: 3, onFirst: () => undefined } });
check(reads.every((r) => r.kind === "pdf") && reads.length === 2, `an unencrypted scan is still split (${reads.length} part reads, no photos)`);

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
