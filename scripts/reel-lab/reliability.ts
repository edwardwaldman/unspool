// Reel lab: reliability run. Each fixture is read by the production reader and reel 1 is written in one shot with the
// production writer settings (as the pipeline does for an upload). Logs read and write times, words read, beats, words
// spoken, quiz validity and any error, per file. Fixtures only (made-up or the repo's own files), never customer content.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/reliability.ts <file>...
import fs from "node:fs";
import path from "node:path";
import { modelFor, writeReelScript, type CallReport } from "../../src/lib/claude";
import { extractDocument } from "../../src/lib/extract";
import { openingWords, openingWordsNotes } from "../../src/lib/opening-words";

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
const production = { lean: true, noThinking: true, plausibleDistractors: true, quizRepair: true, compactJson: true, cleanTrim: true, shortHeader: true } as const;
const out = "scripts/reel-lab/out/reliability";
fs.mkdirSync(out, { recursive: true });
const rows: Record<string, unknown>[] = [];
for (const file of process.argv.slice(2)) {
  const name = path.basename(file);
  const row: Record<string, unknown> = { file: name };
  const t0 = Date.now();
  try {
    const { text } = await extractDocument(fs.readFileSync(file), name, { ocrModel: modelFor("haiku", ""), ocrNoThinking: true });
    row.read_ms = Date.now() - t0;
    row.words = text.split(/\s+/).filter(Boolean).length;
    const opening = openingWords(text, 1500);
    const t1 = Date.now();
    let rep: CallReport | null = null;
    let header: unknown = null;
    const s = await writeReelScript({ fileName: name, text: opening ? openingWordsNotes(opening) : text, plan: { language: "", title: "", doc_type: "other", sensitive: false, reels: [] }, index: 1, quick: true, partial: true, ...production, oneShot: { onHeader: (h) => (header = h) }, report: (r) => (rep = r) });
    row.write_ms = Date.now() - t1;
    const r = rep as CallReport | null;
    row.tries = r?.tries;
    row.why = r?.why;
    row.beats = s.beats.length;
    row.spoken = s.beats.map((b) => b.say).join(" ").split(/\s+/).filter(Boolean).length;
    row.empty_beats = s.beats.filter((b) => !b.say?.trim()).length;
    const q = s.quiz;
    row.quiz_ok = Boolean(q && q.options?.length >= 2 && q.answer >= 0 && q.answer < q.options.length && new Set(q.options).size === q.options.length);
    row.language = (header as { language?: string } | null)?.language;
    fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(s, null, 2));
  } catch (err) {
    row.error = `${(err as Error).name}: ${(err as Error).message}`.slice(0, 200);
    row.ms = Date.now() - t0;
  }
  rows.push(row);
  console.log(JSON.stringify(row));
}
fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(rows, null, 2));
