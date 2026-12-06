// Cuts one recorded take of a whole reel into the per-line clips the player, recorder and video renderer use.
//
// Each line used to be its own voice call, so the intonation restarted on every line and each clip carried its own
// lead and tail silence. Now the reel is read in one take and cut here, at the pauses between lines, using the
// provider's per-character timings to find each line. The cut is made on MP3 frame boundaries (about 26 ms at
// 44.1 kHz), so nothing is re-encoded and no encoder is needed. When the caller can decode the take (ffmpeg), it passes
// each frame's level and the cut follows where the sound really starts and stops, and lands on the quietest frame of
// each pause; without levels, the timings alone place it. Every clip keeps a short natural pad of silence at each end.
//
// Self-contained (no imports) so it runs on any route and in the plain-node test (scripts/take-cut-test.mts).

export type CharAlignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

export type CutClip = {
  audio: Buffer;
  /** Seconds. */
  duration: number;
  /** Word start times as fractions of the clip (0..1), one per whitespace-separated word of the line. */
  words: number[];
};

export type Mp3Frame = { offset: number; length: number; samples: number; sampleRate: number };

const BITRATES: Record<string, number[]> = {
  "1": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const SAMPLE_RATES: Record<string, number[]> = { "1": [44100, 48000, 32000], "2": [22050, 24000, 16000], "2.5": [11025, 12000, 8000] };

/**
 * The MPEG Layer III audio frames in `buf`. An ID3 tag and a Xing/Info (or VBRI) header frame are left out: a Xing
 * frame copied into a clip would tell the browser the clip is as long as the whole take.
 */
export function mp3Frames(buf: Uint8Array): Mp3Frame[] {
  let i = 0;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    i = 10 + (((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f));
  }
  const frames: Mp3Frame[] = [];
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) {
      i++;
      continue;
    }
    const versionBits = (buf[i + 1] >> 3) & 0x03;
    const layerBits = (buf[i + 1] >> 1) & 0x03;
    const version = versionBits === 3 ? "1" : versionBits === 2 ? "2" : versionBits === 0 ? "2.5" : "";
    const bitrate = version && layerBits === 1 ? BITRATES[version === "1" ? "1" : "2"][(buf[i + 2] >> 4) & 0x0f] : 0;
    const sampleRate = version ? SAMPLE_RATES[version][(buf[i + 2] >> 2) & 0x03] : 0;
    if (!bitrate || !sampleRate) {
      i++;
      continue;
    }
    const mpeg1 = version === "1";
    const samples = mpeg1 ? 1152 : 576;
    const length = Math.floor(((samples / 8) * bitrate * 1000) / sampleRate) + ((buf[i + 2] >> 1) & 0x01);
    if (length < 4 || i + length > buf.length) break;
    const mono = ((buf[i + 3] >> 6) & 0x03) === 3;
    const side = i + 4 + ((buf[i + 1] & 0x01) === 0 ? 2 : 0);
    const sideLen = mpeg1 ? (mono ? 17 : 32) : mono ? 9 : 17;
    const tag = String.fromCharCode(...buf.subarray(side + sideLen, side + sideLen + 4));
    const vbri = String.fromCharCode(...buf.subarray(i + 36, i + 40));
    if (tag !== "Xing" && tag !== "Info" && vbri !== "VBRI") frames.push({ offset: i, length, samples, sampleRate });
    i += length;
  }
  return frames;
}

/** The audio frames back to back, with no header frame: decoded, frame k is samples [k*n, (k+1)*n) of the output. */
export function bareFrames(buf: Buffer, frames = mp3Frames(buf)): Buffer {
  return Buffer.concat(frames.map((f) => buf.subarray(f.offset, f.offset + f.length)));
}

/** RMS level (0..1) of each frame of decoded mono audio, `samplesPerFrame` samples to a frame. */
export function frameLevels(pcm: Float32Array | Int16Array, samplesPerFrame: number): number[] {
  const scale = pcm instanceof Int16Array ? 1 / 32768 : 1;
  const out: number[] = [];
  for (let k = 0; k * samplesPerFrame < pcm.length; k++) {
    let sum = 0;
    const end = Math.min(pcm.length, (k + 1) * samplesPerFrame);
    for (let j = k * samplesPerFrame; j < end; j++) sum += (pcm[j] * scale) ** 2;
    out.push(Math.sqrt(sum / Math.max(1, end - k * samplesPerFrame)));
  }
  return out;
}

/** Character index in `text` of each word's first letter: the same words as text.split(/\s+/).filter(Boolean). */
export function wordStarts(text: string): number[] {
  const out: number[] = [];
  const re = /\S+/g;
  for (let m = re.exec(text); m; m = re.exec(text)) out.push(m.index);
  return out;
}

export type CutOptions = {
  /** Silence kept before the first sound and after the last sound of each line. */
  padSeconds?: number;
  /** With levels: how far past the provider's timings the real sound may be followed (a word's release, a breath). */
  maxExtendSeconds?: number;
  /** Without levels: extra time kept after a line's last letter (timings tend to end before a word's release). */
  tailSeconds?: number;
  /** How much later a sound comes out of the decoder than it went into the encoder: LAME's 576 samples plus the
   * standard decoder's 529. Clips carry no gapless header, so every player hears this delay. */
  codecDelaySamples?: number;
  /** Each audio frame's level (frameLevels of the decoded bareFrames), when the take could be decoded. */
  levels?: number[];
};

/**
 * Cut `mp3` (one take of `text`) into one clip per line. `lines[k]` is the [start, end) character range of line k in
 * `text`; `al` is the provider's per-character timing for exactly `text`. Throws when the timings don't fit the text,
 * so the caller can fall back to voicing line by line.
 */
export function cutTake(mp3: Buffer, text: string, lines: [number, number][], al: CharAlignment, opts: CutOptions = {}): CutClip[] {
  const pad = opts.padSeconds ?? 0.08;
  const idx = alignIndex(text, al);
  const frames = mp3Frames(mp3);
  if (!frames.length) throw new Error("take has no audio frames");
  const sr = frames[0].sampleRate;
  if (frames.some((f) => f.sampleRate !== sr || f.samples !== frames[0].samples)) throw new Error("take changes sample rate");
  const T = frames[0].samples / sr; // seconds per frame
  const n = frames.length;
  const levels = opts.levels && opts.levels.length >= n * 0.9 ? opts.levels : undefined;
  // Provider timings are for the voice as recorded; frames hold it shifted by the codec delay.
  const delay = (opts.codecDelaySamples ?? 1105) / sr;
  const start = (c: number) => al.character_start_times_seconds[idx[c]] + delay;
  const end = (c: number) => al.character_end_times_seconds[idx[c]] + delay;
  const tail = levels ? 0 : (opts.tailSeconds ?? 0.06);

  // Where each line is spoken, from the timings: first sound of its first letter to the end of its last letter.
  const spans = lines.map(([a, b]) => {
    let on = Infinity;
    let off = -Infinity;
    for (let c = a; c < b; c++) {
      if (/\s/.test(text[c]) || idx[c] < 0) continue;
      on = Math.min(on, start(c));
      off = Math.max(off, end(c));
    }
    if (!Number.isFinite(on) || !(off >= on)) throw new Error("a line has no timings");
    return { on: Math.max(0, Math.min(n - 1, Math.floor(on / T))), off: Math.max(1, Math.min(n, Math.ceil((off + tail) / T))) };
  });
  for (let k = 1; k < spans.length; k++) if (spans[k].on < spans[k - 1].on) throw new Error("timings run backwards");

  // Loud = well above the pauses and within reach of a typical spoken frame (speech is mostly -30..-15 dBFS, a
  // recording's floor -60 dBFS or lower).
  const level = (i: number) => levels?.[i] ?? 0;
  const spoken = levels ? spans.flatMap((s) => levels.slice(s.on, s.off)).sort((a, b) => a - b) : [];
  const typical = spoken[Math.floor(spoken.length * 0.6)] ?? 0;
  const loud = (i: number) => level(i) > Math.max(0.004, typical * 0.08);

  // The split between line k and k+1: the quietest frame in the pause between them (closest to the middle on a tie,
  // or with no levels); with no pause in the timings, the middle of the overlap.
  const splits: number[] = [];
  for (let k = 0; k + 1 < spans.length; k++) {
    const a = spans[k].off;
    const b = spans[k + 1].on;
    if (b <= a) {
      splits.push(Math.max(spans[k].on + 1, Math.min(spans[k + 1].off - 1, Math.round((a + b) / 2))));
      continue;
    }
    const mid = (a + b - 1) / 2;
    let best = Math.round(mid);
    for (let i = a; i < b; i++) {
      const d = level(i) - level(best);
      if (d < -1e-6 || (Math.abs(d) <= 1e-6 && Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    splits.push(best);
  }

  const padF = Math.max(1, Math.round(pad / T));
  const extF = levels ? Math.max(0, Math.round((opts.maxExtendSeconds ?? 0.35) / T)) : 0;
  return spans.map((s, k) => {
    const lo = k === 0 ? 0 : splits[k - 1];
    const hi = k === spans.length - 1 ? n : splits[k];
    let on = Math.max(lo, Math.min(s.on, hi - 1));
    let off = Math.min(hi, Math.max(s.off, on + 1));
    if (levels) {
      // Follow the real sound past the timings (they can end a little before a word's release, or start after a
      // breath), and pull in edges the timings put in silence.
      for (let e = 0; e < extF && on - 1 >= lo && loud(on - 1); e++) on--;
      for (let e = 0; e < extF && off < hi && loud(off); e++) off++;
      while (on + 1 < off && !loud(on) && on < s.on + 4) on++;
      while (off - 1 > on && !loud(off - 1) && off > s.off - 4) off--;
    }
    const from = Math.max(lo, on - padF);
    const to = Math.min(hi, off + padF);
    if (to - from < 2) throw new Error("a line came out empty");
    const audio = Buffer.concat(frames.slice(from, to).map((f) => mp3.subarray(f.offset, f.offset + f.length)));
    const duration = (to - from) * T;
    const t0 = from * T;
    const [a, b] = lines[k];
    const piece = text.slice(a, b);
    let last = 0;
    const words = wordStarts(piece).map((w) => {
      const c = a + w;
      const t = idx[c] >= 0 ? start(c) : t0;
      last = Math.max(last, Math.min(1, Math.max(0, (t - t0) / duration)));
      return last;
    });
    return { audio, duration, words };
  });
}

/**
 * For each character of `text`, its index in the alignment (-1 for whitespace the alignment left out). The alignment
 * normally spells `text` exactly; when only its whitespace differs, characters are matched in order. Anything else
 * (the provider rewrote the text) throws.
 */
export function alignIndex(text: string, al: CharAlignment): number[] {
  const chars = al.characters ?? [];
  if (chars.length !== al.character_start_times_seconds?.length || chars.length !== al.character_end_times_seconds?.length) throw new Error("alignment arrays differ in length");
  if (chars.join("") === text && chars.every((c) => c.length === 1)) return Array.from(text, (_, i) => i);
  // Compare code units, ignoring whitespace on both sides.
  const flat: number[] = [];
  let joined = "";
  chars.forEach((c, k) => {
    for (const u of c.split("")) {
      if (/\s/.test(u)) continue;
      joined += u;
      flat.push(k);
    }
  });
  const out: number[] = new Array(text.length).fill(-1);
  let j = 0;
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) continue;
    if (joined[j] !== text[i]) throw new Error("alignment does not match the text");
    out[i] = flat[j++];
  }
  if (j !== joined.length) throw new Error("alignment does not match the text");
  return out;
}

/** The text of a whole take: the lines one after another, a blank line between them, and each line's range in it. */
export function joinLines(lines: string[]): { text: string; ranges: [number, number][] } {
  const ranges: [number, number][] = [];
  let text = "";
  lines.forEach((line, k) => {
    if (k) text += "\n\n";
    ranges.push([text.length, text.length + line.length]);
    text += line;
  });
  return { text, ranges };
}
