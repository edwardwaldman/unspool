// Word and PowerPoint files sent without their pictures (src/components/upload/slim-office.ts) must read the same:
// the reader's text from the slim copy is compared with the original's, word for word.
// node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/slim-office-test.mts [files...]
// With no files given: mammoth's own test documents (node_modules/mammoth/test/test-data).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { droppablePart, slimOfficeBytes } from "../src/components/upload/slim-office.ts";
import { extractDocument } from "../src/lib/extract.ts";

const given = process.argv.slice(2);
const dir = "node_modules/mammoth/test/test-data";
const files = given.length ? given : existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".docx")).map((f) => join(dir, f)) : [];
if (!files.length) throw new Error("no files to test");

// The parts dropped and kept.
const cases: [string, boolean][] = [
  ["word/media/image1.png", true],
  ["ppt/media/media3.mp4", true],
  ["ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx", true],
  ["docProps/thumbnail.jpeg", true],
  ["word/document.xml", false],
  ["ppt/slides/slide1.xml", false],
  ["ppt/notesSlides/notesSlide1.xml", false],
  ["word/_rels/document.xml.rels", false],
  ["ppt/charts/chart1.xml", false],
];
for (const [p, want] of cases) if (droppablePart(p) !== want) throw new Error(`droppablePart(${p}) should be ${want}`);

let failed = 0;
for (const f of files) {
  const buf = readFileSync(f);
  const slim = await slimOfficeBytes(buf, (b) => JSZip.loadAsync(b));
  const name = f.split("/").pop()!;
  const read = (b: Buffer) => extractDocument(b, name, { maxPages: 100 }).then((r) => JSON.stringify(r), (e: Error) => `error: ${e.message}`);
  const before = await read(buf);
  if (!slim) {
    console.log(`same file (nothing to drop): ${name}`);
    continue;
  }
  const after = await read(Buffer.from(slim));
  const same = before === after;
  if (!same) failed++;
  console.log(`${same ? "same text" : "DIFFERENT"}: ${name} ${buf.length} -> ${slim.byteLength} bytes`);
  if (!same) console.log(`  before: ${before.slice(0, 300)}\n  after:  ${after.slice(0, 300)}`);
}
if (failed) {
  console.error(`${failed} file(s) read differently`);
  process.exit(1);
}
console.log("ok");
