// Streamed-take test for reel 1's voice (pipeline flag stream_reel_one, src/lib/take-stream.ts).
// Run with `node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/take-stream-test.mts`
// (part of `npm run test:voice`). Needs ffmpeg (FFMPEG_PATH, node_modules/ffmpeg-static, or ffmpeg on PATH).
//
// The fixture stands in for a provider's take, as in scripts/take-cut-test.mts: five made-up lines, each word a short
// tone, longer pauses between lines, encoded to MP3 (44.1 kHz, 128 kbps). It is then sent the way ElevenLabs'
// /stream/with-timestamps sends a take (checked on the live API 2026-12-08): newline-separated JSON objects, audio pieces
// that don't end on frame boundaries, character timings that run a little ahead of the audio, objects with no timings.
// Checks: the stream is read across any split of its bytes; each line can be cut before the take ends, in order; a line
// cut from the take so far is the clip the whole take gives (same frames, same word timings) and is whole when
// decoded; timings sent per chunk instead of per take, and timings with a newline dropped, give the same lines.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { bareFrames, cutTake, frameLevels, joinLines, mp3Frames, type CharAlignment } from "../src/lib/take-cut.ts";
import { ChunkReader, StreamedTake, type StreamChunk } from "../src/lib/take-stream.ts";

const ffmpeg = process.env.FFMPEG_PATH || (existsSync("node_modules/ffmpeg-static/ffmpeg") ? "node_modules/ffmpeg-static/ffmpeg" : "ffmpeg");
const SR = 44100;
const LINES = ["Glaciers move slowly downhill.", "Ice flows like very thick syrup.", "Cracks open where it bends.", "Meltwater slides underneath it.", "So the glacier speeds up in summer."];

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// --- 1. Reading the stream's bytes -----------------------------------------------------------------------------------
{
  const objs = [{ audio_base64: "QUJD", alignment: null }, { audio_base64: "", alignment: { characters: ["é", " "], character_start_times_seconds: [0, 0.1], character_end_times_seconds: [0.1, 0.2] } }, { audio_base64: "REVG" }];
  const wire = Buffer.from(objs.map((o) => JSON.stringify(o)).join("\n\n") + "\n");
  let same = true;
  for (let cut = 1; cut < wire.length; cut++) {
    const r = new ChunkReader();
    const got = [...r.push(wire.subarray(0, cut)), ...r.push(wire.subarray(cut)), ...r.end()];
    if (JSON.stringify(got) !== JSON.stringify(objs)) same = false;
  }
  check(same, "objects read whole wherever the bytes are split (inside a multi-byte letter too), blank lines skipped");
  const r = new ChunkReader();
  const last = [...r.push(Buffer.from('{"audio_base64":"QQ=="}\n{"audio_base64":"Qg=="}')), ...r.end()];
  check(last.length === 2 && last[1].audio_base64 === "Qg==", "a last object with no newline after it is read at the end");
  const sse = new ChunkReader().push(Buffer.from('data: {"audio_base64":"QQ=="}\n'));
  check(sse.length === 1 && sse[0].audio_base64 === "QQ==", "server-sent-event framing is read too");
  let threw = false;
  try {
    new ChunkReader().push(Buffer.from('{"audio_base64": "QQ==\n'));
  } catch {
    threw = true;
  }
  check(threw, "a broken object throws (the take is then read again without streaming)");
}

// --- the fixture -------------------------------------------------------------------------------------------------
const { text, ranges } = joinLines(LINES);
const pcm: number[] = [];
const starts: number[] = new Array(text.length).fill(0);
const ends: number[] = new Array(text.length).fill(0);
const silence = (s: number) => {
  for (let i = 0; i < Math.round(s * SR); i++) pcm.push(0);
};
silence(0.3);
LINES.forEach((line, k) => {
  const [a] = ranges[k];
  const words = [...line.matchAll(/\S+/g)];
  words.forEach((m, w) => {
    const len = 0.12 + m[0].length * 0.025;
    const t0 = pcm.length / SR;
    const freq = 300 + 40 * w;
    for (let i = 0; i < Math.round(len * SR); i++) {
      const env = Math.min(1, i / 220, (Math.round(len * SR) - i) / 220);
      pcm.push(0.5 * env * Math.sin((2 * Math.PI * freq * i) / SR));
    }
    const t1 = pcm.length / SR;
    for (let c = 0; c < m[0].length; c++) {
      const idx = a + m.index! + c;
      starts[idx] = t0 + ((t1 - t0) * c) / m[0].length;
      ends[idx] = t0 + ((t1 - t0) * (c + 1)) / m[0].length - (w === words.length - 1 && c === m[0].length - 1 ? 0.04 : 0);
    }
    if (w < words.length - 1) {
      const sp = a + m.index! + m[0].length;
      starts[sp] = t1;
      silence(0.07);
      ends[sp] = pcm.length / SR;
    }
  });
  if (k < LINES.length - 1) {
    const g0 = pcm.length / SR;
    silence(0.55);
    for (const nl of [ranges[k][1], ranges[k][1] + 1]) {
      starts[nl] = g0;
      ends[nl] = pcm.length / SR;
    }
  }
});
silence(0.45);

const dir = mkdtempSync(path.join(tmpdir(), "take-stream-"));
const raw = path.join(dir, "take.f32");
const mp3Path = path.join(dir, "take.mp3");
let seed = 11;
const noise = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 0.002;
writeFileSync(raw, Buffer.from(new Float32Array(pcm.map((x) => x + noise())).buffer));
// -write_xing 0: a stream has no Xing header (the take's length isn't known when its first frame goes out).
execFileSync(ffmpeg, ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "1", "-i", raw, "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "0", mp3Path]);
const take = readFileSync(mp3Path);
const alignment: CharAlignment = { characters: [...text], character_start_times_seconds: starts, character_end_times_seconds: ends };

function decode(buf: Buffer): Float32Array {
  const f = path.join(dir, `clip-${Math.random().toString(36).slice(2)}.mp3`);
  writeFileSync(f, buf);
  const out = execFileSync(ffmpeg, ["-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", String(SR), "pipe:1"], { maxBuffer: 64 << 20 });
  return new Float32Array(out.buffer, out.byteOffset, out.byteLength / 4);
}
const levelsOf = (mp3: Buffer) => {
  const frames = mp3Frames(mp3);
  return frames.length ? frameLevels(decode(bareFrames(mp3, frames)), frames[0].samples) : undefined;
};
function bursts(s: Float32Array): { on: number; first: number; last: number } {
  const win = Math.round(0.005 * SR);
  let on = 0;
  let quiet = Infinity;
  let first = -1;
  let last = -1;
  for (let i = 0; i + win <= s.length; i += win) {
    let e = 0;
    for (let j = i; j < i + win; j++) e = Math.max(e, Math.abs(s[j]));
    if (e > 0.05) {
      if (quiet >= 0.03) on++;
      if (first < 0) first = i / SR;
      last = (i + win) / SR;
      quiet = 0;
    } else quiet += win / SR;
  }
  return { on, first, last };
}

/**
 * The take as the endpoint streams it: the ID3 tag (if any) on its own, then audio pieces of uneven sizes that end
 * mid-frame, each object's timings reaching `ahead` seconds past the audio sent so far, every third object without
 * timings. `perChunk`: each object's timings counted from the start of its own audio instead of the take.
 */
function streamOf(al: CharAlignment, o: { ahead?: number; perChunk?: boolean } = {}): StreamChunk[] {
  const ahead = o.ahead ?? 0.15;
  const frames = mp3Frames(take);
  const firstFrame = frames[0].offset;
  const T = frames[0].samples / SR;
  const out: StreamChunk[] = [];
  if (firstFrame > 0) out.push({ audio_base64: take.subarray(0, firstFrame).toString("base64"), alignment: null });
  let at = firstFrame;
  let c = 0;
  let n = 0;
  const sizes = [1700, 5200, 2900, 8100, 3600, 6400];
  while (at < take.length) {
    const next = Math.min(take.length, at + sizes[n % sizes.length]);
    const piece = take.subarray(at, next);
    // Audio seconds sent once this piece is in (whole frames only), and where this piece's audio starts.
    const sentFrames = frames.filter((f) => f.offset + f.length <= next).length;
    const startedFrames = frames.filter((f) => f.offset + f.length <= at).length;
    const sent = sentFrames * T;
    const from = c;
    const final = next >= take.length;
    while (c < al.characters.length && (final || al.character_start_times_seconds[c] < sent + ahead)) c++;
    const shift = o.perChunk ? startedFrames * T : 0;
    const withTimes = n % 3 !== 2 || final;
    const cEnd = withTimes ? c : from;
    c = cEnd;
    out.push({
      audio_base64: piece.toString("base64"),
      alignment: withTimes && cEnd > from
        ? {
            characters: al.characters.slice(from, cEnd),
            character_start_times_seconds: al.character_start_times_seconds.slice(from, cEnd).map((t) => t - shift),
            character_end_times_seconds: al.character_end_times_seconds.slice(from, cEnd).map((t) => t - shift),
          }
        : withTimes
          ? { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] }
          : null,
    });
    at = next;
    n++;
  }
  return out;
}

const whole = cutTake(take, text, ranges, alignment, { levels: levelsOf(take) });

/** Feed the chunks one by one, cutting each line as soon as it can be cut (from a snapshot, as the server does). */
function runStream(chunks: StreamChunk[], al: CharAlignment, label: string, exactFrom = 0) {
  console.log(`\n${label}`);
  const t = new StreamedTake(text, ranges);
  const firstAt: number[] = [];
  const streamed: ReturnType<typeof cutTake> = [];
  let cut = 0;
  chunks.forEach((ch, i) => {
    t.add(ch);
    const snap = t.snapshot();
    const ready = Math.min(snap.cuttable(), LINES.length - 1);
    if (ready > cut) {
      const levels = levelsOf(snap.mp3());
      for (; cut < ready; cut++) {
        streamed[cut] = snap.cutLine(cut, { levels });
        firstAt[cut] = i;
      }
    }
  });
  const rest = t.cutAll({ levels: levelsOf(t.mp3()) });
  for (let k = cut; k < LINES.length; k++) streamed[k] = rest[k];
  check(cut === LINES.length - 1, `${cut} of ${LINES.length - 1} lines cut before the take ended (the last waits for the end)`);
  check(firstAt.every((v, k) => k === 0 || v >= firstAt[k - 1]), `lines became ready in order, at chunks ${firstAt.join(", ")} of ${chunks.length}`);
  check(firstAt[0] < chunks.length * 0.4, `the first line was ready ${Math.round((100 * (firstAt[0] + 1)) / chunks.length)}% of the way through the stream`);
  const al2 = t.alignment();
  check(al2.characters.join("") === al.characters.join(""), "every character's timing arrived");
  check(Math.abs(al2.character_start_times_seconds[al2.characters.length - 1] - alignment.character_start_times_seconds[text.length - 1]) < 1e-6, "timings in take time (per-chunk ones moved after the audio before them)");
  streamed.forEach((clip, k) => {
    const w = whole[k];
    if (k < exactFrom) {
      // Before the safety net can tell timings per chunk from timings per take: only checked to be whole.
      const b = bursts(decode(clip.audio));
      check(b.on === LINES[k].split(/\s+/).length, `line ${k + 1}: ${b.on} words heard whole (timings before the restart was seen are as sent)`);
      return;
    }
    const sameAudio = clip.audio.equals(w.audio);
    const frameDiff = Math.abs(mp3Frames(clip.audio).length - mp3Frames(w.audio).length);
    const wordDiff = Math.max(...clip.words.map((f, i) => Math.abs(f * clip.duration - w.words[i] * w.duration)));
    check(sameAudio || frameDiff <= 1, `line ${k + 1}: ${sameAudio ? "the same frames as" : `${frameDiff} frame off`} the whole take's cut`);
    check(clip.words.length === w.words.length && wordDiff < 0.03, `line ${k + 1}: word timings within ${Math.round(wordDiff * 1000)} ms of the whole take's`);
    const s = decode(clip.audio);
    const b = bursts(s);
    const words = LINES[k].split(/\s+/).length;
    const tail = s.length / SR - b.last;
    check(b.on === words && b.first >= 0.06 && b.first <= 0.14 && tail >= 0.06 && tail <= 0.14, `line ${k + 1}: ${b.on}/${words} words heard whole, ${Math.round(b.first * 1000)} ms lead, ${Math.round(tail * 1000)} ms tail`);
  });
}

console.log(`\nfixture: ${(pcm.length / SR).toFixed(2)} s take, ${mp3Frames(take).length} frames, ${LINES.length} lines`);
runStream(streamOf(alignment), alignment, "streamed as ElevenLabs sends it (timings per take, a little ahead of the audio)");
// A safety net only (the live API sends timings per take): once a chunk's timings clearly start over, they're moved
// after the audio before them, so every line from there on is cut exactly as from the whole take.
runStream(streamOf(alignment, { perChunk: true }), alignment, "timings per chunk instead of per take (safety net)", 1);
runStream(streamOf(alignment, { ahead: 0 }), alignment, "timings never ahead of the audio");
{
  // The provider kept one newline of two between lines: whitespace differs, the letters line up.
  const squeezed: CharAlignment = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
  [...text].forEach((ch, i) => {
    if (ch === "\n" && text[i - 1] === "\n") return;
    squeezed.characters.push(ch);
    squeezed.character_start_times_seconds.push(starts[i]);
    squeezed.character_end_times_seconds.push(ends[i]);
  });
  console.log("\ntimings with a newline dropped between lines");
  const t = new StreamedTake(text, ranges);
  let maxReady = 0;
  let firstLine: ReturnType<StreamedTake["cutLine"]> | null = null;
  for (const ch of streamOf(squeezed)) {
    t.add(ch);
    maxReady = Math.max(maxReady, t.cuttable());
    if (t.cuttable() >= 1 && !firstLine) firstLine = t.snapshot().cutLine(0);
  }
  check(Boolean(firstLine) && firstLine!.words.length === LINES[0].split(/\s+/).length, "line 1 cut from the take so far");
  check(maxReady === LINES.length - 1, "every line but the last could be cut before the end");
}
{
  // Timings for other text: nothing is cut early (the whole take is cut at the end, or refused, as before).
  const t = new StreamedTake(text.replace("Glaciers", "Rivers   "), ranges);
  for (const ch of streamOf(alignment)) t.add(ch);
  check(t.cuttable() === 0, "timings that spell other words: no line is cut early");
}

rmSync(dir, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
