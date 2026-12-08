// Reel 1's take as it streams in (pipeline flag stream_reel_one). ElevenLabs' /stream/with-timestamps sends the take as
// JSON objects one per line ({ audio_base64, alignment, normalized_alignment }), each with a piece of the MP3 and the
// timings of the characters it covers. Checked against the live API on 2026-12-08: newline-separated objects, the first
// audio piece is the ID3 tag, pieces don't end on frame boundaries, an object's alignment may be empty or null, the
// timings count from the start of the take, and the timings can run a little ahead of the audio sent so far.
//
// A line can be cut once the timings have reached the first letter of the next line and the audio covers that point:
// the pause after the line is then in, which is all cutTake (src/lib/take-cut.ts) needs to place the line's end. Each
// line is cut once, from the take so far; the last line (and any not cut by then) from the whole take at the end.
//
// Self-contained (take-cut only) so it runs in the plain-node test (scripts/take-stream-test.mts).

import { cutTake, mp3Frames, type CharAlignment, type CutClip, type CutOptions } from "./take-cut";

/** One object of the stream, as sent. */
export type StreamChunk = { audio_base64?: string | null; alignment?: Partial<CharAlignment> | null };

/** Splits the response bytes into its JSON objects, across reads that end anywhere. Throws on a broken object. */
export class ChunkReader {
  private buf = "";
  private dec = new TextDecoder();

  push(bytes: Uint8Array): StreamChunk[] {
    this.buf += this.dec.decode(bytes, { stream: true });
    return this.drain(false);
  }

  end(): StreamChunk[] {
    this.buf += this.dec.decode();
    return this.drain(true);
  }

  private drain(final: boolean): StreamChunk[] {
    const out: StreamChunk[] = [];
    for (let nl = this.buf.indexOf("\n"); nl >= 0; nl = this.buf.indexOf("\n")) {
      const line = this.buf.slice(0, nl).trim();
      this.buf = this.buf.slice(nl + 1);
      if (line) out.push(parseChunk(line));
    }
    if (final && this.buf.trim()) {
      out.push(parseChunk(this.buf.trim()));
      this.buf = "";
    }
    return out;
  }
}

function parseChunk(line: string): StreamChunk {
  // Server-sent-event framing ("data: {...}") is read too, in case the endpoint ever sends it.
  const body = line.replace(/^data:\s*/, "");
  const parsed = JSON.parse(body) as unknown;
  if (!parsed || typeof parsed !== "object") throw new Error("stream sent something that isn't an object");
  return parsed as StreamChunk;
}

/** Codec delay cutTake allows for (LAME's 576 samples plus the decoder's 529), in seconds at 44.1 kHz. */
const DELAY = 1105 / 44100;

/** The take received so far: its audio and its character timings. */
export class StreamedTake {
  private pieces: Buffer[] = [];
  private chars: string[] = [];
  private starts: number[] = [];
  private ends: number[] = [];
  /** Added to a chunk's timings when they restart from zero (timings per chunk, not per take). */
  private offset = 0;
  private perChunk = false;
  private joined: Buffer | null = null;

  readonly text: string;
  readonly ranges: [number, number][];

  constructor(text: string, ranges: [number, number][]) {
    this.text = text;
    this.ranges = ranges;
  }

  add(chunk: StreamChunk) {
    const al = chunk.alignment;
    const cs = al?.characters ?? [];
    const ss = al?.character_start_times_seconds ?? [];
    const es = al?.character_end_times_seconds ?? [];
    if (ss.length !== cs.length || es.length !== cs.length) throw new Error("stream timings differ in length");
    if (cs.length) {
      // A safety net (the live API counts from the start of the take): timings that start over near zero part-way
      // through are per chunk, and go after the audio received before. Only a clear restart counts (with timings per
      // take a chunk can't start near zero once half a second is in), so the chunks before it keep their timings as
      // sent; the cut still follows the real sound (levels).
      if (!this.perChunk) {
        const last = this.ends.length ? this.ends[this.ends.length - 1] : 0;
        if (this.chars.length && last > 0.5 && ss[0] < 0.25) this.perChunk = true;
      }
      if (this.perChunk) this.offset = this.audioSeconds();
    }
    if (chunk.audio_base64) {
      this.pieces.push(Buffer.from(chunk.audio_base64, "base64"));
      this.joined = null;
    }
    for (let i = 0; i < cs.length; i++) {
      this.chars.push(cs[i]);
      this.starts.push(ss[i] + this.offset);
      this.ends.push(es[i] + this.offset);
    }
  }

  /** A copy of the take as it is now, which later chunks don't change (to cut it while more arrives). */
  snapshot(): StreamedTake {
    const s = new StreamedTake(this.text, this.ranges);
    s.pieces = [this.mp3()];
    s.chars = this.chars.slice();
    s.starts = this.starts.slice();
    s.ends = this.ends.slice();
    s.offset = this.offset;
    s.perChunk = this.perChunk;
    return s;
  }

  mp3(): Buffer {
    this.joined ??= Buffer.concat(this.pieces);
    return this.joined;
  }

  alignment(): CharAlignment {
    return { characters: this.chars.slice(), character_start_times_seconds: this.starts.slice(), character_end_times_seconds: this.ends.slice() };
  }

  /** Seconds of whole audio frames received. */
  audioSeconds(): number {
    if (!this.pieces.length) return 0;
    const frames = mp3Frames(this.mp3());
    return frames.length ? (frames.length * frames[0].samples) / frames[0].sampleRate : 0;
  }

  /**
   * How far into the text the timings reach (characters of `text` covered), and for each covered character its index
   * in the timings (-1 for whitespace the timings left out). Null when the timings spell something else.
   */
  covered(): { upTo: number; idx: number[] } | null {
    const { text, chars } = this;
    if (chars.every((c) => c.length === 1) && chars.length <= text.length && chars.join("") === text.slice(0, chars.length)) {
      return { upTo: chars.length, idx: Array.from({ length: chars.length }, (_, i) => i) };
    }
    // Whitespace may differ (as alignIndex allows): match the letters in order.
    const flat: number[] = [];
    let spelled = "";
    chars.forEach((c, k) => {
      for (const u of c.split("")) {
        if (/\s/.test(u)) continue;
        spelled += u;
        flat.push(k);
      }
    });
    const idx: number[] = [];
    let j = 0;
    let upTo = 0;
    for (let i = 0; i < text.length && j < spelled.length; i++) {
      if (/\s/.test(text[i])) {
        idx.push(-1);
        continue;
      }
      if (spelled[j] !== text[i]) return null;
      idx.push(flat[j++]);
      upTo = i + 1;
    }
    return { upTo, idx: idx.slice(0, upTo) };
  }

  /**
   * How many lines, from the first, can be cut now: line k once the timings have its next line's first letter and the
   * audio reaches that letter. The last line waits for the end of the take.
   */
  cuttable(): number {
    const cov = this.covered();
    if (!cov) return 0;
    const secs = this.audioSeconds();
    let k = 0;
    for (; k + 1 < this.ranges.length; k++) {
      const [a, b] = this.ranges[k + 1];
      let first = a;
      while (first < b && /\s/.test(this.text[first])) first++;
      if (first >= b || first >= cov.upTo || cov.idx[first] < 0) break;
      if (secs < this.starts[cov.idx[first]] + DELAY + 0.03) break;
    }
    return k;
  }

  /**
   * Line k cut from the take so far (k must be under cuttable()). The text up to where the timings reach, with the
   * line after k cut short there, so cutTake sees the pause after line k.
   */
  cutLine(k: number, opts: CutOptions = {}): CutClip {
    const cov = this.covered();
    if (!cov || k + 1 >= this.ranges.length) throw new Error("line can't be cut yet");
    const upTo = cov.upTo;
    const ranges = this.ranges.slice(0, k + 2).map(([a, b]) => [a, Math.min(b, upTo)] as [number, number]);
    return cutTake(this.mp3(), this.text.slice(0, upTo), ranges, this.alignment(), opts)[k];
  }

  /** Every line cut from the whole take (once the stream has ended). */
  cutAll(opts: CutOptions = {}): CutClip[] {
    return cutTake(this.mp3(), this.text, this.ranges, this.alignment(), opts);
  }
}
