// Reel lab: the reader (photos and scanned PDFs) as it is now and with a switch on, on the same files, compared word
// by word. For pipeline flags ocr_no_thinking and ocr_model.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/ocr-compare.ts <photo-or-scan>...
// Needs ANTHROPIC_API_KEY (and ANTHROPIC_WORKSPACE_ID for org-level keys). Real requests: about $0.02-0.05 a photo for
// the three reads. Use made-up notes or public-domain pages only, never a customer's file.
//
// Each file goes through the production reader (src/lib/extract.ts) three ways:
//   A  as now (the reader the owner set: OCR_MODEL below, thinking as usual)
//   B  the same model with thinking off (ocr_no_thinking)
//   C  the script model (Haiku-class) with thinking off (ocr_model "haiku" + ocr_no_thinking)
// Printed per file: time, output tokens and words of each, and B's and C's word-level differences from A (words left
// out, added and changed; case and punctuation ignored), with the first changes listed. The texts are saved under
// scripts/reel-lab/out/ocr/<file>/A.txt, B.txt, C.txt to read side by side. A is a reading too, not the truth: for
// handwriting, check the changes against the photo itself.
import fs from "node:fs";
import path from "node:path";
import { modelFor, type CallReport } from "../../src/lib/claude";
import { extractDocument } from "../../src/lib/extract";

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set: the comparison runs the real reader");
const files = process.argv.slice(2);
if (!files.length) throw new Error("usage: ocr-compare.ts <photo-or-scan>...");
/** The model production reads with now (pipeline flag ocr_model, "sonnet" on Dec 11): change it here if that changes. */
const OCR_MODEL = process.env.OCR_MODEL ?? "sonnet";

const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, " ").split(/\s+/).filter(Boolean);

/** Word-level edit operations from a to b (left out of b, added in b, changed). */
function wordDiff(a: string[], b: string[]) {
  const n = a.length, m = b.length;
  const d = Array.from({ length: n + 1 }, (_, i) => new Uint32Array(m + 1).fill(0).map((_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const changes: string[] = [];
  let missing = 0, added = 0, changed = 0;
  for (let i = n, j = m; i > 0 || j > 0; ) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j--; continue; }
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) { changed++; changes.push(`${a[i - 1]} -> ${b[j - 1]}`); i--; j--; continue; }
    if (i > 0 && d[i][j] === d[i - 1][j] + 1) { missing++; changes.push(`-${a[i - 1]}`); i--; continue; }
    added++; changes.push(`+${b[j - 1]}`); j--;
  }
  return { missing, added, changed, total: missing + added + changed, changes: changes.reverse() };
}

const variants = [
  { label: "A", what: `${OCR_MODEL}, as now`, opts: { ocrModel: modelFor(OCR_MODEL, "") || undefined } },
  { label: "B", what: `${OCR_MODEL}, thinking off`, opts: { ocrModel: modelFor(OCR_MODEL, "") || undefined, ocrNoThinking: true } },
  { label: "C", what: "haiku, thinking off", opts: { ocrModel: modelFor("haiku", ""), ocrNoThinking: true } },
];

for (const file of files) {
  const buf = fs.readFileSync(file);
  const out = path.join("scripts/reel-lab/out/ocr", path.basename(file).replace(/[^\w.-]+/g, "_"));
  fs.mkdirSync(out, { recursive: true });
  const texts: Record<string, string> = {};
  console.log(`\n${path.basename(file)}`);
  for (const v of variants) {
    let report: CallReport | null = null;
    const t0 = Date.now();
    const text = await extractDocument(buf, path.basename(file), { ...v.opts, onOcr: (r) => (report = r) }).then((x) => x.text, (err: Error) => `[failed: ${err.message}]`);
    texts[v.label] = text;
    fs.writeFileSync(path.join(out, `${v.label}.txt`), text);
    const r = report as CallReport | null;
    console.log(`  ${v.label} (${v.what}): ${((Date.now() - t0) / 1000).toFixed(1)} s, ${r?.output_tokens ?? "?"} output tokens, ${words(text).length} words${r?.why ? `, ${r.why}` : ""}`);
  }
  for (const label of ["B", "C"]) {
    const diff = wordDiff(words(texts.A), words(texts[label]));
    const pct = ((100 * diff.total) / Math.max(1, words(texts.A).length)).toFixed(1);
    console.log(`  ${label} vs A: ${diff.total} words differ (${pct}%): ${diff.missing} left out, ${diff.added} added, ${diff.changed} changed${diff.changes.length ? `\n     ${diff.changes.slice(0, 25).join(" | ")}` : ""}`);
  }
}
