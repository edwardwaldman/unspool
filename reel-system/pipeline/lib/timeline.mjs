// Shared timing math (render, timing check, QA): everything is derived from words.json.
import { resolveSubjects } from "./subjects.mjs";
export const FPS = 30;
export const TAIL_S = 0.2; // rules/timing.md: 0.2 s of motion after the last word, then cut

export const norm = (w) => String(w ?? "").toLowerCase().replace(/[^\p{L}\p{N}%'-]/gu, "").replace(/^'+|'+$/g, "");
// `at` (0..1, optional): a beat on a long word's later syllable lands that far through the word ("Highlighting" is
// 0.56 s long; at 0.45 lands on "-light-"). Used for the hook's second beat when the first word is long (timing.md 7).
// `after` (seconds, optional): a beat inside a held pause after the word (owner, 2026-12-13: the brand shot holds long
// enough to read the product); it lands that long after the word ENDS, so `at` is ignored when `after` is set.
export const wordFrame = (words, i, fps = FPS, at = 0, after) =>
  Math.max(0, Math.round((after != null ? words[i].end + after : words[i].start + (at ? Math.min(1, Math.max(0, at)) * (words[i].end - words[i].start) : 0)) * fps));
export const durationFrames = (words, fps = FPS) => Math.ceil((words[words.length - 1].end + TAIL_S) * fps);

// Fill frame/word from words.json. Returns {shots, problems}. Does not change word_index.
export function resolveShots(file, words, fps = FPS) {
  const problems = [];
  resolveSubjects(file, problems); // subject-art parts and "@name" points (pipeline/lib/subjects.mjs)
  const fix = (o, where) => {
    if (!Number.isInteger(o.word_index) || o.word_index < 0 || o.word_index >= words.length) {
      problems.push(`${where}: word_index ${o.word_index} is out of range (0-${words.length - 1})`);
      return;
    }
    const w = words[o.word_index].word;
    if (o.word && norm(o.word) !== norm(w)) problems.push(`${where}: word "${o.word}" != words[${o.word_index}] "${w}"`);
    o.word = w;
    o.frame = wordFrame(words, o.word_index, fps, o.at, o.after);
    o.time = +words[o.word_index].start.toFixed(3);
  };
  // shared worlds (desk scene): props.world "<name>" -> file.worlds[name], so several shots can share one desk
  file.shots.forEach((s) => {
    const w = s.props?.world;
    if (typeof w === "string") {
      if (file.worlds?.[w]) s.props.worldDef = file.worlds[w];
      else problems.push(`shot ${s.id}: unknown world "${w}"`);
    }
  });
  file.shots.forEach((s, i) => {
    fix(s, `shot ${s.id || i}`);
    (s.beats || []).forEach((b, k) => fix(b, `shot ${s.id || i} beat ${k}`));
  });
  if (Array.isArray(file.mascot)) file.mascot.forEach((c, k) => fix(c, `mascot cue ${k} (${c.pose})`));
  if (file.shots.length) { file.shots[0].frame = 0; }
  file.fps = fps;
  // "hold_to_s" (optional): a product ad matched to a reference's length holds its end card to that time (owner request
  // for notes-to-lesson-in-minutes: same total length as the reference); otherwise last word + 0.2 s
  file.duration_frames = Math.max(durationFrames(words, fps), file.hold_to_s ? Math.round(file.hold_to_s * fps) : 0);
  return { shots: file, problems };
}

// Every visual change: [{frame, kind, id, label, sfx}], sorted.
export function events(file) {
  const ev = [];
  file.shots.forEach((s, i) => {
    ev.push({ frame: i === 0 ? 0 : s.frame, kind: "shot", id: s.id, label: `${s.type}`, sfx: s.sfx, word_index: s.word_index, word: s.word });
    (s.beats || []).forEach((b, k) => ev.push({ frame: b.frame, kind: "beat", id: `${s.id}.${k}`, label: b.action || "beat", sfx: b.sfx, word_index: b.word_index, word: b.word }));
  });
  // mascot pose changes are visual changes too (kind "mascot"); they count for the 1.5 s rule but never stand in for
  // the stage changing (the 3 s rule looks at shots and beats only)
  if (Array.isArray(file.mascot)) file.mascot.forEach((c, k) =>
    ev.push({ frame: c.frame, kind: "mascot", id: `m${k}`, label: c.pose, word_index: c.word_index, word: c.word }));
  return ev.sort((a, b) => a.frame - b.frame);
}
