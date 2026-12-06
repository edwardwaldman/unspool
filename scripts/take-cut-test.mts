// Cutting test for the one-take voiceover (src/lib/take-cut.ts).
// Run with `node --experimental-strip-types --no-warnings scripts/take-cut-test.mts`. Needs ffmpeg (FFMPEG_PATH, the
// ffmpeg-static binary in node_modules, or ffmpeg on PATH) to make the fixture and to decode the clips it checks.
//
// The fixture stands in for a provider's take: three sample sentences, every word a short tone, a pause between words
// and a longer one between lines, encoded to MP3 the way a provider sends it (44.1 kHz, 128 kbps, with a Xing header).
// The per-character timings are made up from where the tones really are, with each line's last letter ending 40 ms
// before its tone does (providers' timings run a little early on a word's release). Fails (exit 1) if a clip is not a
// playable MP3, cuts into a word, keeps the wrong amount of silence, or its word timings miss the words.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { alignIndex, bareFrames, cutTake, frameLevels, joinLines, mp3Frames, type CharAlignment } from "../src/lib/take-cut.ts";

const ffmpeg = process.env.FFMPEG_PATH || (existsSync("node_modules/ffmpeg-static/ffmpeg") ? "node_modules/ffmpeg-static/ffmpeg" : "ffmpeg");
const SR = 44100;
const LINES = ["The river flows north.", "It carries fine silt to the sea.", "Farmers plant along its banks."];
const LEAD = 0.3; // silence before the first word
const WORD_GAP = 0.07;
const LINE_GAP = 0.55;
const TAIL = 0.45;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// --- the fixture -------------------------------------------------------------------------------------------------
const { text, ranges } = joinLines(LINES);
const pcm: number[] = [];
const starts: number[] = new Array(text.length).fill(0);
const ends: number[] = new Array(text.length).fill(0);
const toneOn: number[][] = LINES.map(() => []); // true onset of each word's tone, seconds into the take
const silence = (s: number) => {
  for (let i = 0; i < Math.round(s * SR); i++) pcm.push(0);
};
silence(LEAD);
LINES.forEach((line, k) => {
  const [a] = ranges[k];
  const words = [...line.matchAll(/\S+/g)];
  words.forEach((m, w) => {
    const len = 0.12 + m[0].length * 0.025; // longer words, longer tones
    const t0 = pcm.length / SR;
    toneOn[k].push(t0);
    const freq = 300 + 40 * w;
    for (let i = 0; i < Math.round(len * SR); i++) {
      const env = Math.min(1, i / 220, (Math.round(len * SR) - i) / 220); // 5 ms ramps, no clicks
      pcm.push(0.5 * env * Math.sin((2 * Math.PI * freq * i) / SR));
    }
    const t1 = pcm.length / SR;
    // Letters spread evenly over the tone; the line's last letter ends 40 ms early.
    for (let c = 0; c < m[0].length; c++) {
      const idx = a + m.index! + c;
      starts[idx] = t0 + ((t1 - t0) * c) / m[0].length;
      ends[idx] = t0 + ((t1 - t0) * (c + 1)) / m[0].length - (w === words.length - 1 && c === m[0].length - 1 ? 0.04 : 0);
    }
    if (w < words.length - 1) {
      const sp = a + m.index! + m[0].length; // the space after the word
      starts[sp] = t1;
      silence(WORD_GAP);
      ends[sp] = pcm.length / SR;
    }
  });
  if (k < LINES.length - 1) {
    const g0 = pcm.length / SR;
    silence(LINE_GAP);
    for (const nl of [ranges[k][1], ranges[k][1] + 1]) {
      starts[nl] = g0;
      ends[nl] = pcm.length / SR;
    }
  }
});
silence(TAIL);

const dir = mkdtempSync(path.join(tmpdir(), "take-cut-"));
const raw = path.join(dir, "take.f32");
const mp3Path = path.join(dir, "take.mp3");
// A faint noise floor (about -60 dB) under everything, as a real recording has: the pauses aren't digital silence.
let seed = 7;
const noise = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 0.002;
writeFileSync(raw, Buffer.from(new Float32Array(pcm.map((x) => x + noise())).buffer));
execFileSync(ffmpeg, ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "1", "-i", raw, "-c:a", "libmp3lame", "-b:a", "128k", mp3Path]);
const take = readFileSync(mp3Path);
const alignment: CharAlignment = { characters: [...text], character_start_times_seconds: starts, character_end_times_seconds: ends };

/** Decode an MP3 to mono samples with ffmpeg. */
function decode(buf: Buffer): Float32Array {
  const f = path.join(dir, `clip-${Math.random().toString(36).slice(2)}.mp3`);
  writeFileSync(f, buf);
  const out = execFileSync(ffmpeg, ["-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", String(SR), "pipe:1"], { maxBuffer: 64 << 20 });
  return new Float32Array(out.buffer, out.byteOffset, out.byteLength / 4);
}

/** Onsets of tone bursts (seconds): where the 5 ms level rises past a threshold after 30 ms of quiet. */
function bursts(s: Float32Array): { on: number[]; first: number; last: number } {
  const win = Math.round(0.005 * SR);
  const on: number[] = [];
  let quiet = Infinity;
  let first = -1;
  let last = -1;
  for (let i = 0; i + win <= s.length; i += win) {
    let e = 0;
    for (let j = i; j < i + win; j++) e = Math.max(e, Math.abs(s[j]));
    if (e > 0.05) {
      if (quiet >= 0.03) on.push(i / SR);
      if (first < 0) first = i / SR;
      last = (i + win) / SR;
      quiet = 0;
    } else quiet += win / SR;
  }
  return { on, first, last };
}

// --- the checks --------------------------------------------------------------------------------------------------
console.log(`fixture: ${(pcm.length / SR).toFixed(2)} s take, ${mp3Frames(take).length} audio frames (Xing header left out), ${take.length} bytes`);
const frames = mp3Frames(take);
// What the server does when it has ffmpeg: decode the bare frames and measure each frame's level.
const levels = frameLevels(decode(bareFrames(take, frames)), frames[0].samples);
for (const [mode, opts] of [["with decoded levels", { levels }], ["timings only (no ffmpeg)", {}]] as const) {
  console.log(`\n${mode}`);
  const clips = cutTake(take, text, ranges, alignment, opts);
  check(clips.length === LINES.length, `one clip per line (${clips.length})`);
  const offsets: number[] = [];
  clips.forEach((clip, k) => {
    const words = LINES[k].split(/\s+/).filter(Boolean);
    const samples = decode(clip.audio);
    const decoded = samples.length / SR;
    const b = bursts(samples);
    check(Math.abs(decoded - clip.duration) < 0.03, `line ${k + 1}: decodes to ${decoded.toFixed(3)} s, reported ${clip.duration.toFixed(3)} s`);
    check(clip.words.length === words.length, `line ${k + 1}: ${clip.words.length} word timings for ${words.length} words`);
    check(b.on.length === words.length, `line ${k + 1}: ${b.on.length} words heard in the clip (none cut off, none from a neighbour)`);
    const lead = b.first;
    const tail = decoded - b.last;
    check(lead >= 0.07 && lead <= 0.13, `line ${k + 1}: ${Math.round(lead * 1000)} ms of silence before the first word`);
    check(tail >= 0.07 && tail <= 0.13, `line ${k + 1}: ${Math.round(tail * 1000)} ms of silence after the last word`);
    const errs = b.on.map((t, w) => t - clip.words[w] * clip.duration);
    offsets.push(...errs);
    const worst = Math.max(...errs.map(Math.abs));
    check(worst < 0.045, `line ${k + 1}: word timings within ${Math.round(worst * 1000)} ms of where each word is heard`);
    check(clip.words.every((f, i) => f >= 0 && f <= 1 && (i === 0 || f >= clip.words[i - 1])), `line ${k + 1}: word fractions in 0..1 and increasing`);
  });
  const mean = offsets.reduce((a, b) => a + b, 0) / offsets.length;
  console.log(`mean caption offset ${Math.round(mean * 1000)} ms (after allowing for the MP3 codec delay), ${offsets.length} words`);
  const before = LEAD + TAIL + (LINES.length - 1) * LINE_GAP;
  const after = clips.reduce((a, c) => a + c.duration, 0);
  console.log(`dead air: take ${(pcm.length / SR).toFixed(2)} s -> clips ${after.toFixed(2)} s in all (lead, tail and line pauses were ${before.toFixed(2)} s)`);
}

// Rough timings (each line's last letter ends 150 ms before the sound does, its first starts 60 ms late): with levels the
// cut still follows the real sound, so no word loses its end.
{
  const rough: CharAlignment = { ...alignment, character_start_times_seconds: starts.slice(), character_end_times_seconds: ends.slice() };
  ranges.forEach(([a, z]) => {
    rough.character_end_times_seconds[z - 1] -= 0.11;
    rough.character_start_times_seconds[a] += 0.06;
  });
  console.log("\nrough timings, with decoded levels");
  cutTake(take, text, ranges, rough, { levels }).forEach((clip, k) => {
    const samples = decode(clip.audio);
    const b = bursts(samples);
    const tail = samples.length / SR - b.last;
    check(b.on.length === LINES[k].split(/\s+/).length && b.first >= 0.07 && tail >= 0.07 && tail <= 0.13, `line ${k + 1}: all ${b.on.length} words whole, ${Math.round(b.first * 1000)} ms lead, ${Math.round(tail * 1000)} ms tail`);
  });
}

// One line on its own (the line-by-line fallback) is trimmed the same way.
{
  const single = LINES[1];
  const [a, z] = ranges[1];
  const own: CharAlignment = {
    characters: [...single],
    character_start_times_seconds: starts.slice(a, z),
    character_end_times_seconds: ends.slice(a, z),
  };
  const [clip] = cutTake(take, single, [[0, single.length]], own, { levels });
  const b = bursts(decode(clip.audio));
  check(b.on.length === single.split(/\s+/).length, `single line: ${b.on.length} words heard, trimmed to ${clip.duration.toFixed(2)} s`);
}

// Timings that only differ in whitespace still map; timings for other text are refused (the caller voices line by line).
{
  const squeezed: CharAlignment = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
  [...text].forEach((c, i) => {
    if (c === "\n" && text[i - 1] === "\n") return; // the provider kept one newline of two
    squeezed.characters.push(c);
    squeezed.character_start_times_seconds.push(starts[i]);
    squeezed.character_end_times_seconds.push(ends[i]);
  });
  const idx = alignIndex(text, squeezed);
  check(idx[ranges[2][0]] === ranges[2][0] - 2, "timings with a newline dropped still line up letter by letter");
  const n = cutTake(take, text, ranges, squeezed).length;
  check(n === 3, "and still cut into three clips");
  let refused = false;
  try {
    cutTake(take, text.replace("north", "south"), ranges, alignment);
  } catch {
    refused = true;
  }
  check(refused, "timings for different words are refused");
}

rmSync(dir, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
