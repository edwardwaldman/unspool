#!/usr/bin/env node
// Timing check (rules/timing.md, rules/qa.md section 3). Compares shots.json to words.json.
// Standalone: node pipeline/timing-check.mjs output/<slug>   (exit code 1 on any FAIL)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJson, outPaths } from "./lib/paths.mjs";
import { FPS, TAIL_S, norm, events, durationFrames, wordFrame } from "./lib/timeline.mjs";
import { layoutCheck } from "./lib/layout.mjs";
import { resolveSubjects } from "./lib/subjects.mjs";
import { RULES, loadStyle } from "./lib/paths.mjs";

export function timingCheck(dir, { videoFrames, style } = {}) {
  const P = outPaths(dir);
  const words = readJson(P.words);
  const file = readJson(P.shots);
  const R = []; // {level: PASS|WARN|FAIL, check, detail}
  const subjectProblems = resolveSubjects(file); // subject-art parts and "@name" points, as the renderer gets them
  const add = (level, check, detail = "") => R.push({ level, check, detail });
  if (subjectProblems.length) add("FAIL", "subject art resolves", subjectProblems.join("; "));
  // every element a shot lists in `refs` has its own "## <element>" section in refs.md (rules/visuals.md, owner 2026-12-13)
  const withRefs = file.shots.filter((s) => Array.isArray(s.refs) && s.refs.length);
  if (withRefs.length) {
    const md = path.join(dir, "refs.md");
    const heads = fs.existsSync(md) ? new Set([...fs.readFileSync(md, "utf8").matchAll(/^## +(.+?)\s*$/gm)].map((m) => m[1].trim().toLowerCase())) : new Set();
    const miss = withRefs.flatMap((s) => s.refs.filter((r) => !heads.has(String(r).trim().toLowerCase())).map((r) => `${s.id}: "${r}"`));
    const none = file.shots.filter((s) => !(Array.isArray(s.refs) && s.refs.length)).map((s) => s.id);
    if (miss.length) add("FAIL", "every element has a reference", `no refs.md section for ${miss.join("; ")}`);
    else add("PASS", "every element has a reference", `${withRefs.reduce((n, s) => n + s.refs.length, 0)} element(s) across ${withRefs.length} shot(s) found in refs.md`);
    if (none.length) add("FAIL", "every element has a reference", `shot(s) with no refs list: ${none.join(", ")}`);
  }
  const wf = (i, at, after) => wordFrame(words, i, FPS, at, after);

  // 1. word identity + 2. frame within 2 of the word
  let idOk = true, frameOk = true, maxOff = 0;
  const visit = (o, where, expFrame) => {
    if (!Number.isInteger(o.word_index) || !words[o.word_index]) { add("FAIL", "word index", `${where}: ${o.word_index} out of range`); idOk = false; return; }
    if (o.word !== undefined && norm(o.word) !== norm(words[o.word_index].word)) {
      add("FAIL", "word match", `${where}: shots.json says "${o.word}", words[${o.word_index}] is "${words[o.word_index].word}"`); idOk = false;
    }
    if (o.frame === undefined) { add("WARN", "frame filled", `${where}: no frame field (renderer uses the word anyway)`); return; }
    const exp = expFrame ?? wf(o.word_index, o.at, o.after);
    const off = Math.abs(o.frame - exp);
    maxOff = Math.max(maxOff, off);
    if (off > 2) { add("FAIL", "beat on its word (+/-2 frames)", `${where}: frame ${o.frame}, word "${words[o.word_index].word}" starts at frame ${exp} (${off} frames off)`); frameOk = false; }
  };
  file.shots.forEach((s, i) => {
    visit(i === 0 ? { ...s, frame: 0 } : s, `shot ${s.id}`, i === 0 ? 0 : undefined);
    (s.beats || []).forEach((b, k) => visit(b, `shot ${s.id} beat ${k} (${b.action || ""})`));
  });
  // mascot pose cues land on their cue word too
  if (Array.isArray(file.mascot)) file.mascot.forEach((c, k) => visit(c, `mascot cue ${k} (${c.pose})`));
  if (idOk) add("PASS", "word match", "every shot/beat word equals words[word_index]");
  if (frameOk) add("PASS", "beat on its word (+/-2 frames)", `max offset ${maxOff} frame(s)`);

  // 3. gaps
  const end = videoFrames ?? file.duration_frames ?? durationFrames(words);
  const ev = events(file);
  const gapsOf = (list) => {
    const pts = [...new Set(list.map((e) => e.frame))].sort((a, b) => a - b).concat(end);
    let worst = 0, worstAt = 0; const over = [];
    for (let i = 1; i < pts.length; i++) {
      const g = (pts[i] - pts[i - 1]) / FPS;
      if (g > worst) { worst = g; worstAt = pts[i - 1] / FPS; }
      if (g > 1.5) over.push(`${(pts[i - 1] / FPS).toFixed(2)}-${(pts[i] / FPS).toFixed(2)} s (${g.toFixed(2)} s)`);
    }
    return { worst, worstAt, over };
  };
  // the 3 s rule counts stage changes only (shots + beats); mascot pose changes help the 1.5 s rule
  const stage = ev.filter((e) => e.kind !== "mascot");
  const g3 = gapsOf(stage), g15 = gapsOf(ev);
  const frames = [...new Set(stage.map((e) => e.frame))].sort((a, b) => a - b);
  if (g3.worst > 3) add("FAIL", "no static frame > 3 s", `longest stage gap ${g3.worst.toFixed(2)} s from ${g3.worstAt.toFixed(2)} s`);
  else add("PASS", "no static frame > 3 s", `longest stage gap ${g3.worst.toFixed(2)} s (from ${g3.worstAt.toFixed(2)} s)`);
  if (g15.over.length) add("WARN", "new beat every 1.5 s", `${g15.over.length} gap(s) over 1.5 s: ${g15.over.join("; ")}`);
  else add("PASS", "new beat every 1.5 s", `no gap over 1.5 s (mascot cues included; stage alone: longest ${g3.worst.toFixed(2)} s)`);
  const close = [];
  for (let i = 1; i < frames.length; i++) if (frames[i] - frames[i - 1] < 8) close.push(`${(frames[i - 1] / FPS).toFixed(2)}/${(frames[i] / FPS).toFixed(2)} s`);
  if (close.length) add("WARN", "beats >= 0.25 s apart", close.join("; "));

  // hook timing
  const early = frames.find((f) => f > 0 && f < 15);
  if (early !== undefined) add("PASS", "visual change before 0.5 s", `at ${(early / FPS).toFixed(2)} s`);
  else add("FAIL", "visual change before 0.5 s", `first change after frame 0 is at ${((frames.find((f) => f > 0) ?? end) / FPS).toFixed(2)} s`);
  const first = words[0].start;
  add(first <= 0.2 ? "PASS" : "FAIL", "voice starts by 0.2 s", `first word at ${first.toFixed(2)} s`);
  const firstLineEnd = words.findIndex((w) => /[.!?…]$/.test(w.word));
  const firstLineWords = firstLineEnd >= 0 ? firstLineEnd + 1 : words.length;
  add(firstLineWords <= 8 ? "PASS" : "FAIL", "first line 8 words or fewer", `${firstLineWords} words: "${words.slice(0, firstLineWords).map((w) => w.word).join(" ")}"`);
  if (Number.isInteger(file.hook_payload_index)) {
    const t = words[file.hook_payload_index].start;
    add(t <= 1.2 ? "PASS" : "FAIL", "hook payload word by 1.2 s", `"${words[file.hook_payload_index].word}" at ${t.toFixed(2)} s`);
  } else add("WARN", "hook payload word by 1.2 s", "shots.json has no hook_payload_index");

  // end + length
  const lastEnd = words[words.length - 1].end;
  const want = Math.ceil((lastEnd + TAIL_S) * FPS);
  add(Math.abs(end - want) <= 1 ? "PASS" : "FAIL", "ends 0.2 s after the last word", `video ${end} frames, last word ends ${lastEnd.toFixed(2)} s -> expected ${want}`);
  const secs = end / FPS;
  add(secs >= 25 && secs <= 60 ? "PASS" : "FAIL", "length 25-60 s", `${secs.toFixed(2)} s`);

  // sfx density
  const sfx = ev.filter((e) => e.sfx).map((e) => e.frame / FPS);
  let dense = 0;
  for (let i = 1; i < sfx.length; i++) if (sfx[i] - sfx[i - 1] < 1.5) dense++;
  add(dense ? "WARN" : "PASS", "sfx no denser than 1 per 1.5 s", `${sfx.length} sfx requested${dense ? `, ${dense} closer than 1.5 s (the mixer drops those)` : ""}; ~1 per ${(secs / Math.max(1, sfx.length)).toFixed(1)} s`);

  // layout (mascot placement, overlays, index numbers): rules/qa.md section 3b
  const st = style || loadStyle(null, file);
  for (const r of layoutCheck(file, st, words)) R.push({ ...r, check: `layout: ${r.check}` });

  return { results: R, events: ev, fail: R.some((r) => r.level === "FAIL"), durationFrames: end };
}

export function timingMarkdown(t) {
  const L = ["| Result | Check | Detail |", "|---|---|---|"];
  for (const r of t.results) L.push(`| ${r.level} | ${r.check} | ${r.detail.replace(/\|/g, "/")} |`);
  return L.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] || ".");
  if (!fs.existsSync(path.join(dir, "shots.json"))) { console.error(`usage: node pipeline/timing-check.mjs output/<slug>  (no shots.json in ${dir})`); process.exit(2); }
  const t = timingCheck(dir);
  console.log(timingMarkdown(t));
  process.exit(t.fail ? 1 : 0);
}
