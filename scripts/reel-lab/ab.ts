// Reel lab: a blind A/B of reel 1 with a writer switch off and on, on the lab's sample docs.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/ab.ts [--switch=compact_json|one_shot|reel_two|rules_first|first_words] [docs...]
//   (default: compact_json, every doc in scripts/reel-lab/docs/)
// Needs ANTHROPIC_API_KEY (and ANTHROPIC_WORKSPACE_ID for org-level keys). Real requests on the script model: about
// $0.05 a doc (one plan, two reel-1 writes). No voice is made.
//
// For each doc: one plan (shared), then reel 1 written twice with the production writer settings (lean, no thinking,
// quiz reminder, quiz repair, a free account's short reel 1), once without the switch and once with it, in a random
// order. compact_json: both from the plan's first two reels, the second asked for one-line JSON. one_shot
// (one_shot_reel_one): the second written without the plan, deciding its own reels 1 and 2 (its choice is in key.json).
// reel_two (reel_two_sees_reel_one): reel 1 written once in one shot (as production writes it, saved as reel1.json),
// then reel 2 written twice from the plan made around it, once shown reel 1's spoken lines; judge X and Y for overlap
// with reel1.json as well as the usual rules.
// rules_first (writer_rules_first) and first_words (text_first_words, 1500 words): reel 1 written twice in one shot, as
// production writes it, once with the switch; first_words skips docs too short to be cut (under ~1950 words). Judge
// first_words for anything reel 1 says that only the rest of the doc could tell it, and for a reel 2 tease that fits.
// The two scripts are saved as X.json and Y.json under scripts/reel-lab/out/ab/<switch>/<doc>/, with the time and output
// tokens of each in key.json (which is which). Judge X and Y first (reel-critic rules: accuracy against the doc, hook,
// clarity, captions, quiz, visuals, length), then open key.json.
import fs from "node:fs";
import path from "node:path";
import { oneShotPlan, planSpool, writeReelScript, type CallReport, type OneShotHeader } from "../../src/lib/claude";
import { buildSegments } from "../../src/lib/segments";
import { openingWords, openingWordsNotes } from "../../src/lib/opening-words";
// A copy of openingPagesNotes in src/lib/pipeline.ts (which can't load under strip-only TypeScript); keep in step.
const openingPagesNotes = (fp: { text: string; pages: number; pageCount: number }) =>
  `[The opening pages (${fp.pages} of ${fp.pageCount}) of a longer document; the rest is still being read. Teach what these pages say: never suggest they are the whole document or that you have seen what comes later, and never mention pages, excerpts or this note. If they are mostly a cover, contents or other front matter, teach the real content they show (such as what the contents say the document covers).]\n\n${fp.text}`;

if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set: the A/B runs the real writer");
const DOCS = "scripts/reel-lab/docs";
const args = process.argv.slice(2);
const SWITCHES = ["compact_json", "one_shot", "reel_two", "rules_first", "first_words", "opening3", "lean_fields", "length", "short_header", "three_beats"] as const;
const which = (args.find((a) => a.startsWith("--switch="))?.slice(9) ?? "compact_json") as (typeof SWITCHES)[number];
if (!SWITCHES.includes(which)) throw new Error(`--switch is one of ${SWITCHES.join(", ")}`);
const named = args.filter((a) => !a.startsWith("--"));
const files = named.length ? named : fs.readdirSync(DOCS).filter((f) => f.endsWith(".md")).map((f) => path.join(DOCS, f));
const production = { lean: true, noThinking: true, plausibleDistractors: true, quizRepair: true } as const;

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const name = path.basename(file).replace(/\.[^.]+$/, "");
  const out = path.join("scripts/reel-lab/out/ab", which, name);
  fs.mkdirSync(out, { recursive: true });
  if (which === "short_header") {
    // short_header: reel 1 in one shot with and without the shorter section notes, then the plan around it and reel 2
    // from that plan. Judge reel 2 for repeating reel 1, and both for the usual rules. Saved as X-/Y-reel1.json, -reel2.json.
    const runs = [{ variant: "off", opts: {} }, { variant: "short_header", opts: { shortHeader: true } }].sort(() => Math.random() - 0.5);
    const keyS: Record<string, unknown> = {};
    for (const [i, run] of runs.entries()) {
      const label = i === 0 ? "X" : "Y";
      let header: OneShotHeader | null = null;
      let rep: CallReport | null = null;
      const t0 = Date.now();
      const r1 = await writeReelScript({ fileName: path.basename(file), text, plan: { language: "", title: "", doc_type: "other", sensitive: false, reels: [] }, index: 1, quick: true, partial: true, ...production, compactJson: true, cleanTrim: true, shortHeader: true, ...run.opts, oneShot: { onHeader: (h: OneShotHeader) => (header = h) }, report: (r) => (rep = r) });
      const ms = Date.now() - t0;
      const h = header as OneShotHeader | null;
      if (!h) throw new Error("reel 1 came back without its header");
      const kept = oneShotPlan(h);
      const planned = await planSpool(path.basename(file), text, { noThinking: true, compact: true, keep: { language: h.language, first: kept.reels[0], next: { title: h.next.title, hook: h.next.hook }, header: { doc_type: h.doc_type, sensitive: h.sensitive } } });
      const r2 = await writeReelScript({ fileName: path.basename(file), text, plan: planned, index: 2, ...production, compactJson: true, cleanTrim: true, reelOneLines: buildSegments(r1).map((x) => x.speech) });
      fs.writeFileSync(path.join(out, `${label}-reel1.json`), JSON.stringify(r1, null, 2));
      fs.writeFileSync(path.join(out, `${label}-reel2.json`), JSON.stringify(r2, null, 2));
      const r = rep as CallReport | null;
      keyS[label] = { variant: run.variant, reel1_ms: ms, output_tokens: r?.output_tokens, sections: [h.reel.section, h.next.section] };
    }
    fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(keyS, null, 2));
    console.log(`${name}: X/Y reel1+reel2 written (key.json says which is which)`);
    continue;
  }
  if (which === "lean_fields" || which === "length" || which === "three_beats") {
    // reel_one_lean_fields: reel 1 in one shot, as production writes it, with and without "index", "title" and "summary"
    // asked for (summary then built from the spoken lines). Judge the summary caption and the reel as usual.
    const runs = [{ variant: "off", opts: {} }, which === "length" ? { variant: "length", opts: { lengthReminder: true } } : which === "three_beats" ? { variant: "three_beats", opts: { threeBeats: true } } : { variant: "lean_fields", opts: { leanFields: true } }].sort(() => Math.random() - 0.5);
    const keyL: Record<string, unknown> = {};
    for (const [i, run] of runs.entries()) {
      let rep: CallReport | null = null;
      const t0 = Date.now();
      const script = await writeReelScript({ fileName: path.basename(file), text, plan: { language: "", title: "", doc_type: "other", sensitive: false, reels: [] }, index: 1, quick: true, partial: true, ...production, compactJson: true, cleanTrim: true, shortHeader: true, ...run.opts, oneShot: { onHeader: () => undefined }, report: (r) => (rep = r) });
      const label = i === 0 ? "X" : "Y";
      fs.writeFileSync(path.join(out, `${label}.json`), JSON.stringify(script, null, 2));
      const r = rep as CallReport | null;
      keyL[label] = { variant: run.variant, ms: Date.now() - t0, output_tokens: r?.output_tokens };
    }
    fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(keyL, null, 2));
    console.log(`${name}: X.json, Y.json written (key.json says which is which)`);
    continue;
  }
  if (which === "opening3") {
    // opening3 (text_first_words and scan_first_pages together): reel 1 (one shot, as production writes it) from the whole text, from its
    // opening 1500 words, and from its first 3 "pages" (~450 words each, as a scan's opening pages); then the plan made
    // around each reel 1 from the whole text, and reel 2 from that plan. Saved blind as A/B/C (reel1 + reel2 each).
    const words = [...text.matchAll(/\S+/g)];
    const pageEnd = words[Math.min(words.length - 1, 3 * 450 - 1)];
    const pages = { text: text.slice(0, pageEnd.index! + pageEnd[0].length), pages: 3, pageCount: Math.ceil(words.length / 450) };
    const opening = openingWords(text, 1500);
    const variants = [
      { variant: "whole", read: text },
      { variant: "text_first_words", read: opening ? openingWordsNotes(opening) : text },
      { variant: "scan_first_pages", read: openingPagesNotes(pages) },
    ].sort(() => Math.random() - 0.5);
    const keyF: Record<string, unknown> = {};
    for (const [i, v] of variants.entries()) {
      const label = "ABC"[i];
      let header: OneShotHeader | null = null;
      let rep: CallReport | null = null;
      const t0 = Date.now();
      const r1 = await writeReelScript({ fileName: path.basename(file), text: v.read, plan: { language: "", title: "", doc_type: "other", sensitive: false, reels: [] }, index: 1, quick: true, partial: true, ...production, compactJson: true, oneShot: { onHeader: (h: OneShotHeader) => (header = h) }, report: (r) => (rep = r) });
      const ms = Date.now() - t0;
      const h = header as OneShotHeader | null;
      if (!h) throw new Error("reel 1 came back without its header");
      const kept = oneShotPlan(h);
      const planned = await planSpool(path.basename(file), text, { noThinking: true, compact: true, keep: { language: h.language, first: kept.reels[0], next: { title: h.next.title, hook: h.next.hook }, header: { doc_type: h.doc_type, sensitive: h.sensitive } } });
      const r2 = await writeReelScript({ fileName: path.basename(file), text, plan: planned, index: 2, ...production, compactJson: true });
      fs.writeFileSync(path.join(out, `${label}-reel1.json`), JSON.stringify(r1, null, 2));
      fs.writeFileSync(path.join(out, `${label}-reel2.json`), JSON.stringify(r2, null, 2));
      const r = rep as CallReport | null;
      keyF[label] = { variant: v.variant, reel1_ms: ms, input_tokens: r?.input_tokens, output_tokens: r?.output_tokens, plan: planned.reels.map((x) => `${x.index}. ${x.title} | ${x.section}`) };
    }
    fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(keyF, null, 2));
    console.log(`${name}: A/B/C reel1+reel2 written (key.json says which is which)`);
    continue;
  }
  if (which === "reel_two") {
    let header: OneShotHeader | null = null;
    const r1 = await writeReelScript({ fileName: path.basename(file), text, plan: { language: "", title: "", doc_type: "other", sensitive: false, reels: [] }, index: 1, quick: true, partial: true, ...production, compactJson: true, oneShot: { onHeader: (h: OneShotHeader) => (header = h) } });
    fs.writeFileSync(path.join(out, "reel1.json"), JSON.stringify(r1, null, 2));
    const h = header as OneShotHeader | null;
    if (!h) throw new Error("reel 1 came back without its header");
    const kept = oneShotPlan(h);
    const planned = await planSpool(path.basename(file), text, { noThinking: true, compact: true, keep: { language: h.language, first: kept.reels[0], next: { title: h.next.title, hook: h.next.hook }, header: { doc_type: h.doc_type, sensitive: h.sensitive } } });
    const lines = buildSegments(r1).map((s) => s.speech);
    const twoRuns = [
      { variant: "off", opts: {} },
      { variant: "reel_two_sees_reel_one", opts: { reelOneLines: lines } },
    ].sort(() => Math.random() - 0.5);
    const key2: Record<string, unknown> = { plan: planned.reels.map((r) => `${r.index}. ${r.title} | ${r.section}`) };
    for (const [i, run] of twoRuns.entries()) {
      let report: CallReport | null = null;
      const t0 = Date.now();
      const script = await writeReelScript({ fileName: path.basename(file), text, plan: planned, index: 2, ...production, compactJson: true, ...run.opts, report: (r) => (report = r) });
      const label = i === 0 ? "X" : "Y";
      fs.writeFileSync(path.join(out, `${label}.json`), JSON.stringify(script, null, 2));
      const r = report as CallReport | null;
      key2[label] = { variant: run.variant, ms: Date.now() - t0, output_tokens: r?.output_tokens, tries: r?.tries, why: r?.why };
    }
    fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key2, null, 2));
    console.log(`${name}: reel1.json, X.json, Y.json written (key.json says which is which)`);
    continue;
  }
  if (which === "rules_first" || which === "first_words") {
    const opening = which === "first_words" ? openingWords(text, 1500) : null;
    if (which === "first_words" && !opening) {
      console.log(`${name}: too short to cut, skipped`);
      continue;
    }
    const runs = [
      { variant: "off", text, opts: {} },
      which === "rules_first" ? { variant: "rules_first", text, opts: { rulesFirst: true } } : { variant: "first_words", text: openingWordsNotes(opening!), opts: {} },
    ].sort(() => Math.random() - 0.5);
    const key: Record<string, unknown> = opening ? { first_words: `${opening.words}/${opening.total}` } : {};
    for (const [i, run] of runs.entries()) {
      let report: CallReport | null = null;
      let header: OneShotHeader | null = null;
      const t0 = Date.now();
      const script = await writeReelScript({ fileName: path.basename(file), text: run.text, plan: { language: "", title: "", doc_type: "other", sensitive: false, reels: [] }, index: 1, quick: true, partial: true, ...production, compactJson: true, ...run.opts, oneShot: { onHeader: (h: OneShotHeader) => (header = h) }, report: (r) => (report = r) });
      const label = i === 0 ? "X" : "Y";
      fs.writeFileSync(path.join(out, `${label}.json`), JSON.stringify(script, null, 2));
      const r = report as CallReport | null;
      key[label] = { variant: run.variant, ms: Date.now() - t0, report: r, its_reels_1_2: header };
    }
    fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
    console.log(`${name}: X.json, Y.json written (key.json says which is which)`);
    continue;
  }
  const t = Date.now();
  const full = await planSpool(path.basename(file), text, { noThinking: true });
  const planMs = Date.now() - t;
  // As reel 1 is written in production: from the plan's first two reels, while the rest streams in.
  const plan = { ...full, reels: full.reels.slice(0, 2) };
  let picked: OneShotHeader | null = null;
  const runs = [
    { variant: "off", opts: {} },
    which === "compact_json" ? { variant: "compact_json", opts: { compactJson: true } } : { variant: "one_shot", opts: { oneShot: { onHeader: (h: OneShotHeader) => (picked = h) } } },
  ].sort(() => Math.random() - 0.5);
  const key: Record<string, unknown> = { plan_reels_1_2: plan.reels, plan_ms: planMs };
  for (const [i, run] of runs.entries()) {
    let report: CallReport | null = null;
    const t0 = Date.now();
    const script = await writeReelScript({ fileName: path.basename(file), text, plan, index: 1, quick: true, partial: true, ...production, ...run.opts, report: (r) => (report = r) });
    const label = i === 0 ? "X" : "Y";
    fs.writeFileSync(path.join(out, `${label}.json`), JSON.stringify(script, null, 2));
    const r = report as CallReport | null;
    key[label] = { variant: run.variant, ms: Date.now() - t0, output_tokens: r?.output_tokens, tries: r?.tries, why: r?.why, ...(run.variant === "one_shot" ? { its_reels_1_2: picked } : {}) };
  }
  fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  console.log(`${name}: X.json, Y.json written (key.json says which is which)`);
}
