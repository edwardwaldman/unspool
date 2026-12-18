// Upload inputs that used to fail for the wrong reason, offline (no database, no reading call). Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/upload-inputs-test.mts
// 1. A PDF with an open password, or a damaged one: a final ExtractionError with its own message (so it isn't retried,
//    is refunded and isn't counted as a server fault), not pdf.js's PasswordException / InvalidPDFException.
// 2. A .txt saved as UTF-16 (with or without a byte order mark): read, not refused as "not a real .txt file".
// 3. A file name over 200 characters: cut with its extension kept, so it's still an accepted file.
// 4. The Studio's badge for a typed topic or a paste: TOPIC / TEXT, not the title's "extension". 4b: a big upload on a
//    slow connection isn't failed at 15 minutes while it's still on its way.
// 5. The sign-in return URL's one-time resume code: read before it comes off the address bar.
import { PDFDocument, StandardFonts } from "pdf-lib";
import { ExtractionError, extractDocument, unopenablePdf } from "../src/lib/extract";
import { MAX_FILE_NAME, SENDING_UPLOAD_MS, badgeType, fitFileName, uploadGivenUpAfterMs } from "../src/lib/upload-rules";
import { isAccepted } from "../src/lib/config";
import { fileLabel } from "../src/components/reel/accent";
import { RESUME_PARAM, readResumeParam } from "../src/components/upload/file-stash";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const noReading = async () => {
  throw new Error("the reading call must not be used here");
};
const read = (buf: Buffer, name: string) => extractDocument(buf, name, { transcribe: noReading as never });
const failure = async (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

const SENTENCE = "Photosynthesis converts light energy into chemical energy stored in glucose inside the chloroplasts of green plant cells.";
const NOTES = Array.from({ length: 8 }, () => SENTENCE).join(" ");

// ---- 1. PDFs
async function plainPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  const words = NOTES.split(" ");
  for (let i = 0, y = 740; i < words.length; i += 10, y -= 16) page.drawText(words.slice(i, i + 10).join(" "), { x: 40, y, size: 11, font });
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}
// The same one-page text as plain.pdf, AES-128 encrypted with an open (user) password by pypdf: it can't be opened without it.
const LOCKED = Buffer.from(
  [
  "JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPDQxZTVjZmQ1NjI+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQg",
  "MQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9D",
  "b250ZW50cyA1IDAgUgovTWVkaWFCb3ggWyAwIDAgNjEyIDc5MiBdCi9SZXNvdXJjZXMgPDwKL0ZvbnQgNiAwIFIKL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9J",
  "bWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4KL1JvdGF0ZSAwCi9UcmFucyA8PAo+PgovVHlwZSAvUGFnZQovUGFyZW50IDIgMCBSCj4+CmVuZG9iago1IDAg",
  "b2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXQovTGVuZ3RoIDM0NAo+PgpzdHJlYW0KMrbRAo9+V397H8wzgSS9aN5bFpF6",
  "/jhwUyx3rofnAhgim2wotMdkIWft3m/FF/z2ceL2IIRA09lEBjyBYU6HTaaoPsKVQL6blEZAwx+cIXknzrG93dKfYBa+M5Ad2BbkK8r38ptlJ57cXjgZUths",
  "s4pT4hwROFqP0yKQU4prmfq8XdBWzWkdZkTXpPxvIE2po+3IN04xtGymOO5KmXNGaPCApoA8/IiwLTSRt2bqJhq+BQdnCLwpX2NG0cBEiz3H74K0nrPJ9+ai",
  "bpJXzUFpSvDMJ3EgcR9qLeA4aTeuk9ALdQoTRQO4OwnWUjXTLlf5N+gCW6MmioMH/GKEV002TlXTtQ2EgdW5nPp4wLiRaZKF6QRJZ1y0uB7979zLvBLcQucb",
  "skwjZWqfLsGZzevOsnHhX+jIZaN90indU++1nFS6BetuSU2B93yhI6IQaNci4/JSFIH3+10KZW5kc3RyZWFtCmVuZG9iago2IDAgb2JqCjw8Ci9GMSA3IDAg",
  "Ugo+PgplbmRvYmoKNyAwIG9iago8PAovQmFzZUZvbnQgL0hlbHZldGljYQovRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZwovTmFtZSAvRjEKL1N1YnR5cGUg",
  "L1R5cGUxCi9UeXBlIC9Gb250Cj4+CmVuZG9iago4IDAgb2JqCjw8Ci9WIDIKL1IgMwovTGVuZ3RoIDEyOAovUCA0Mjk0OTY3MjkyCi9GaWx0ZXIgL1N0YW5k",
  "YXJkCi9PIDwwZGI1ODU1ZmM1MzI2NTY5ZTc2NTkwNmNhZjY0ZTQ0MjlhNGMyMGQ2ZTk5NmZkZWY5NjNlOWI1MDgwZjllMDgzPgovVSA8ZDNhM2Y0ZDA3YWFh",
  "MGE0MDNhMDg5NmEyNmNiNWU5NDMyOGJmNGU1ZTRlNzU4YTQxNjQwMDRlNTZmZmZhMDEwOD4KPj4KZW5kb2JqCnhyZWYKMCA5CjAwMDAwMDAwMDAgNjU1MzUg",
  "ZiAKMDAwMDAwMDAxNSAwMDAwMCBuIAowMDAwMDAwMDU5IDAwMDAwIG4gCjAwMDAwMDAxMTggMDAwMDAgbiAKMDAwMDAwMDE2NyAwMDAwMCBuIAowMDAwMDAw",
  "MzU2IDAwMDAwIG4gCjAwMDAwMDA3OTEgMDAwMDAgbiAKMDAwMDAwMDgyMiAwMDAwMCBuIAowMDAwMDAwOTI5IDAwMDAwIG4gCnRyYWlsZXIKPDwKL1NpemUg",
  "OQovUm9vdCAzIDAgUgovSW5mbyAxIDAgUgovSUQgWyA8MzU2MzM2MzMzMzMwMzU2MTMwMzYzNzYxMzYzMjMxNjEzNzM5NjMzMjMyNjUzNTY1MzkzNzM4MzQ2",
  "MjYxNjQ2Mj4gPDM1NjMzNjMzMzMzMDM1NjEzMDM2Mzc2MTM2MzIzMTYxMzczOTYzMzIzMjY1MzU2NTM5MzczODM0NjI2MTY0NjI+IF0KL0VuY3J5cHQgOCAw",
  "IFIKPj4Kc3RhcnR4cmVmCjExNDQKJSVFT0YK",
  ].join(""),
  "base64",
);
const plain = await plainPdf();
const ok = await read(plain, "notes.pdf");
check(ok.wordCount >= 100 && ok.text.includes("chloroplasts"), `a plain PDF still reads (${ok.wordCount} words)`);

const locked = await failure(read(LOCKED, "locked.pdf"));
check(locked instanceof ExtractionError, `a password-protected PDF fails as an ExtractionError (got ${(locked as Error)?.name}: ${(locked as Error)?.message})`);
check(/password-protected/i.test((locked as Error)?.message ?? ""), "  ...saying it's password-protected");

const truncated = await failure(read(plain.subarray(0, Math.floor(plain.length / 2)), "cut-off.pdf"));
check(truncated instanceof ExtractionError && /couldn't open this PDF/i.test((truncated as Error).message), `a cut-off PDF fails as an ExtractionError (got ${(truncated as Error)?.name}: ${(truncated as Error)?.message})`);
const garbage = await failure(read(Buffer.from("%PDF-1.4\nthis is not really a pdf at all\n"), "broken.pdf"));
check(garbage instanceof ExtractionError && /couldn't open this PDF/i.test((garbage as Error).message), `a PDF that is only a header fails as an ExtractionError (got ${(garbage as Error)?.name}: ${(garbage as Error)?.message})`);
const other = Object.assign(new Error("worker crashed"), { name: "UnknownErrorException" });
check(unopenablePdf(other) === null, "any other pdf.js error is left as it is (still a retryable fault)");

// ---- 2. UTF-16 text files
const utf8 = await read(Buffer.from(NOTES, "utf8"), "notes.txt");
check(utf8.text === NOTES, "a UTF-8 .txt still reads the same");
const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(NOTES, "utf16le")]);
const be = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(NOTES, "utf16le").swap16()]);
for (const [buf, name, what] of [
  [le, "notes.txt", "UTF-16LE with a byte order mark (Notepad's Unicode, Excel's Unicode Text)"],
  [be, "notes.md", "UTF-16BE with a byte order mark (.md)"],
  [Buffer.from(NOTES, "utf16le"), "notes.txt", "UTF-16LE without a byte order mark"],
] as const) {
  const got = await read(buf, name).catch((e: Error) => e);
  const text = got instanceof Error ? null : got.text;
  check(text === NOTES, `${what}: read as the same text (${got instanceof Error ? got.message : `${text?.length} chars`})`);
}
const binary = Buffer.alloc(4096);
for (let i = 0; i < binary.length; i++) binary[i] = i % 3 === 0 ? 0 : (i * 37) & 0xff;
const bin = await failure(read(binary, "program.txt"));
check(bin instanceof ExtractionError && /real \.txt file/.test((bin as Error).message), "a binary file named .txt is still refused");

// ---- 3. Long file names
const long = `Lecture 07 - Cellular Respiration, Glycolysis, the Krebs Cycle and Oxidative Phosphorylation (annotated slides with the speaker notes, the worked examples and the practice questions from the Thursday review session) final v2.pdf`;
check(long.length > MAX_FILE_NAME, `the long name is ${long.length} characters`);
const fitted = fitFileName(long);
check(fitted.length <= MAX_FILE_NAME && fitted.endsWith(".pdf") && isAccepted(fitted), `cut to ${fitted.length} characters, still .pdf: "...${fitted.slice(-30)}"`);
check(!isAccepted(long.trim().slice(0, 200)), "  (the old cut lost the .pdf: refused as an unsupported file)");
check(fitFileName("  chapter 3.docx  ") === "chapter 3.docx", "a short name is only trimmed");
const noExt = "x".repeat(250);
check(fitFileName(noExt) === noExt.slice(0, 200), "a long name without an extension is cut as before (and still refused)");
check(!isAccepted(fitFileName(`${"a".repeat(240)}.exe`)), "a long name with an unsupported extension is still refused");

// ---- 4. The Studio badge
check(fileLabel(badgeType("prompt", "Photosynthesis, AP Bio")) === "TOPIC", `a typed topic shows TOPIC (was ${fileLabel("")})`);
check(fileLabel(badgeType("prompt", "Intro to Node.js")) === "TOPIC", "a topic with a dot in it shows TOPIC (was JS)");
check(fileLabel(badgeType("prompt", "AP Calc unit 3.2")) === "TOPIC", "a topic ending in a number shows TOPIC (was 2)");
check(fileLabel(badgeType("paste", "My notes on the cell cycle")) === "TEXT", "a paste shows TEXT");
check(fileLabel(badgeType("pdf", "Unit 4.pdf")) === "PDF" && fileLabel(badgeType(null, "slides.pptx")) === "PPT", "a file still shows its type");

// ---- 4b. How long an upload may take before it's given up on (spool.ts settleUploads)
const MIN = 60e3;
check(uploadGivenUpAfterMs(2 * 1024 * 1024) === 15 * MIN, "a 2 MB upload: 15 minutes, as before");
check(uploadGivenUpAfterMs(null) === 15 * MIN, "no declared size: 15 minutes");
const big = uploadGivenUpAfterMs(50 * 1024 * 1024);
// 50 MB at 0.45 Mbps (about 56 KB/s, the speed under which the old 15 minutes failed it) takes about 15.5 minutes.
check(big > (50 * 1024 * 1024) / (56 * 1024) * 1000 && Math.round(big / MIN) === 53, `a 50 MB upload: ${Math.round(big / MIN)} minutes (at 16 KB/s; it was 15)`);
check(uploadGivenUpAfterMs(500 * 1024 * 1024) === SENDING_UPLOAD_MS && SENDING_UPLOAD_MS < 120 * MIN, "never past the 110 minutes the browser keeps the file (inside the 2-hour upload slot)");

// ---- 5. The resume code
const back = readResumeParam(`https://www.unspool.cc/studio?${RESUME_PARAM}=3f9a0c1d2e4b5a69&ref=abc`);
check(back.flagged && back.code === "3f9a0c1d2e4b5a69", `the code is read (${back.code})`);
check(back.rest === "https://www.unspool.cc/studio?ref=abc", `and the address bar loses only the flag (${back.rest})`);
const old = readResumeParam(`https://www.unspool.cc/studio?${RESUME_PARAM}=1`);
check(old.flagged && old.code === "1", "an old ?resume=1 link: flagged, its code is no file's code (so it asks first)");
const none = readResumeParam("https://www.unspool.cc/studio");
check(!none.flagged && none.code === null && none.rest === "https://www.unspool.cc/studio", "no flag: nothing to resume from the URL");
// What the old order did: delete, then read.
const before = new URL(`https://www.unspool.cc/studio?${RESUME_PARAM}=3f9a0c1d2e4b5a69`);
before.searchParams.delete(RESUME_PARAM);
check(before.searchParams.get(RESUME_PARAM) === null, "  (the old order, delete then read, always read null)");

console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
