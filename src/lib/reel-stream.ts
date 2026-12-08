// Reel 1 playable before its whole voice is made (pipeline flag stream_reel_one).
//
// As each line's clip arrives (src/lib/tts.ts streams the take and cuts each line as soon as the pause after it is in),
// it's uploaded, and once the first lines are in, the reel row (still "generating") gets its script and an audio map
// with the lines voiced so far plus the ones still to come (marked pending). The feed (src/lib/spool.ts) shows such a
// reel as playable, and the player (src/components/reel/use-playback.ts) plays each line as it lands. generateReel's
// final save then marks the reel ready with every line, reusing the clips already uploaded. Nothing else sees a
// half-voiced reel: voice repair, topic reuse, downloads and shares only ever read ready reels.
//
// Self-contained (types only) so it runs in the plain-node test with a stand-in for storage and the database.

import type { AudioMap, ReelScript, SegmentAudio } from "./schema";

/** A line's clip as the voice makes it (src/lib/tts.ts TtsResult). */
export type LineClip = { audio: Buffer; duration: number; words: number[]; exact: boolean };

/** Where the clips and the reel's state go (Supabase storage and the reels row in the pipeline; a stand-in in tests). */
export type StreamStore = {
  upload(path: string, audio: Buffer): Promise<void>;
  /** Save the reel's script and audio map while it's still being made. False: the row isn't this run's any more. */
  save(state: { script_json: ReelScript; audio_paths: AudioMap }): Promise<boolean>;
};

/** A map saved while the voice streams in: every entry is marked (an edit's old, full map never is). */
export function streamingMap(a: AudioMap | null | undefined): boolean {
  const entries = Object.values(a ?? {});
  return entries.length > 0 && entries.every((e) => e?.streaming === true);
}

/** Lines that must be voiced before the reel is shown: the flag's number (true = 1), 0 when off. */
export function streamLines(flag: unknown): number {
  if (flag === true) return 1;
  if (typeof flag === "number" && Number.isFinite(flag) && flag >= 1) return Math.min(20, Math.floor(flag));
  return 0;
}

type Kept = SegmentAudio & { path: string; audio: Buffer };

export type StreamOptions = {
  segments: { key: string; speech: string }[];
  script: ReelScript;
  /** The clip's storage path for a segment (the same one the final save would use). */
  pathFor: (key: string) => string;
  /** Lines (from the first) needed before the reel is shown. */
  need: number;
  store: StreamStore;
  /** A pending line's length and word timings, until its clip lands. */
  estimate: (speech: string) => { duration: number; words: number[] };
  onPlayable?: (lines: number) => void;
};

export class ReelStream {
  private kept = new Map<number, Kept>();
  private uploading = new Map<number, Promise<void>>();
  private writing: Promise<void> | null = null;
  private again = false;
  private closed = false;
  private savedLines = 0;
  /** When the reel was first saved playable (ms since epoch), and with how many lines. */
  playableAt: number | null = null;
  playableLines = 0;

  private o: StreamOptions;

  constructor(o: StreamOptions) {
    this.o = o;
  }

  /** A line's clip arrived: upload it, and save the reel's state once the first lines are in. */
  push = (i: number, clip: LineClip) => {
    const seg = this.o.segments[i];
    if (this.closed || !seg || this.kept.has(i) || this.uploading.has(i)) return;
    const path = this.o.pathFor(seg.key);
    const job = this.o.store
      .upload(path, clip.audio)
      .then(() => {
        this.kept.set(i, { path, duration: clip.duration, words: clip.words, exact: clip.exact, audio: clip.audio });
        this.kick();
      })
      .catch((err) => {
        // Not kept: the final save uploads it again, as it always has.
        console.warn("[reel-stream] upload failed, left to the final save", seg.key, (err as Error)?.message?.slice(0, 200));
      })
      .finally(() => this.uploading.delete(i));
    this.uploading.set(i, job);
  };

  /** The clip already uploaded for line i, if any (the final save reuses it rather than uploading it again). */
  uploaded(i: number): Kept | undefined {
    return this.kept.get(i);
  }

  /** Lines voiced in a row from the first. */
  prefix(): number {
    let n = 0;
    while (this.kept.has(n)) n++;
    return n;
  }

  /** Every upload asked for so far has finished (kept or not). */
  async settle() {
    while (this.uploading.size) await Promise.allSettled([...this.uploading.values()]);
  }

  /** No more saves (the final save is next); waits for one in flight. */
  async close() {
    this.closed = true;
    while (this.writing) await this.writing;
  }

  private kick() {
    if (this.closed || this.prefix() < Math.min(this.o.need, this.o.segments.length)) return;
    if (this.writing) {
      this.again = true;
      return;
    }
    this.writing = (async () => {
      do {
        this.again = false;
        await this.write();
      } while (this.again && !this.closed);
    })().finally(() => (this.writing = null));
  }

  private async write() {
    const count = this.kept.size;
    if (this.closed || count <= this.savedLines) return;
    const audio_paths: AudioMap = {};
    this.o.segments.forEach((s, i) => {
      const k = this.kept.get(i);
      audio_paths[s.key] = k
        ? { path: k.path, duration: k.duration, words: k.words, exact: k.exact, streaming: true }
        : { ...this.o.estimate(s.speech), streaming: true, pending: true };
    });
    let ok = false;
    try {
      ok = await this.o.store.save({ script_json: this.o.script, audio_paths });
    } catch (err) {
      console.warn("[reel-stream] saving the reel so far failed", (err as Error)?.message?.slice(0, 200));
      return;
    }
    if (!ok) {
      this.closed = true;
      return;
    }
    this.savedLines = count;
    if (this.playableAt === null) {
      this.playableAt = Date.now();
      this.playableLines = this.prefix();
      this.o.onPlayable?.(this.playableLines);
    }
  }
}
