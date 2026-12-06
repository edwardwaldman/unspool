"use client";

import { audioContext, ensureAudio, musicOutput, onAudioBuilt, onAudioRunning, setMusicDemand, wake } from "./audio-session";

// The soft background music under each reel (public/music/*.mp3, made for Unspool). Each reel gets one of the
// tracks (picked from its index, so the reels on either side of it sound different); swiping to a reel with a
// different track crossfades once the new one is ready, and the track keeps looping without restarting while it
// stays the same. It dips under the voice while a line is spoken and lifts a little between lines.
//
// The files are seamless loops (re-cut with a crossfaded seam): each holds PAD s of the loop's other end on either
// side, and the player loops [LOOPS[0], LOOPS[1]], which stays inside real audio whatever the decoder's start offset.

export const TRACKS = ["/music/bed.mp3", "/music/lofi.mp3", "/music/bright.mp3", "/music/acoustic.mp3", "/music/synth.mp3"];
const BED = TRACKS[0];
/** Loop points (s) in each file. */
const LOOPS: Record<string, [number, number]> = {
  "/music/bed.mp3": [0.15, 23.00712],
  "/music/lofi.mp3": [0.15, 35.27091],
  "/music/bright.mp3": [0.15, 25.79365],
  "/music/acoustic.mp3": [0.15, 24.66778],
  "/music/synth.mp3": [0.15, 28.9481],
};
/** Bumped when the files change, so phones don't keep a cached older cut (with other loop points). */
const FILE_VERSION = "2";
/**
 * The bed's level between lines. The tracks are mastered at -23 LUFS: 0.7 puts them near -26 LUFS, about 10 LU under
 * a -16 LUFS voice in the gaps, and DUCK takes them to about -31 LUFS (15 LU under) while a line is spoken.
 * One constant to tune once real voice loudness is known.
 */
export const MUSIC_LEVEL = 0.7;
const DUCK = 0.56;
const XFADE = 1.2;
/** Decoded tracks kept in memory (a 30 s stereo track is ~11 MB decoded; phones kill tabs that hoard). */
const KEEP = 3;

/** Which track a reel plays: reel 1 keeps the original bed, then they rotate. */
export const trackFor = (index: number) => TRACKS[(((index - 1) % TRACKS.length) + TRACKS.length) % TRACKS.length];

type Playing = { src: string; node: AudioBufferSourceNode; gain: GainNode };
type Graph = { c: AudioContext; tone: BiquadFilterNode; duck: GainNode };
let graph: Graph | null = null;
let current: Playing | null = null;
/** Who wants music right now, and which track each one wants (the newest request wins). */
const wants = new Map<string, string>();
const lingering = new Map<string, number>();
let loading: string | null = null;
let gen = 0;
let talking = false;
let quiz = false;
let starts = 0;
let retry = 0;

setMusicDemand(() => wants.size > 0);
// A new engine (the first, or one rebuilt after an interruption killed the old): everything on the old one is gone.
onAudioBuilt(() => {
  graph = null;
  current = null;
  loading = null;
  gen++;
  for (const src of [...decoded.keys()]) decoded.delete(src);
  schedule();
});
onAudioRunning(() => schedule());

// ---- Loading: bytes fetched once (small), decoded into the current engine on demand, with retries and a fallback.

const bytes = new Map<string, Promise<ArrayBuffer>>();
const decoded = new Map<string, Promise<AudioBuffer | null>>();
const failedAt = new Map<string, number>();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fetchBytes(src: string): Promise<ArrayBuffer> {
  let p = bytes.get(src);
  if (!p) {
    p = (async () => {
      let last: unknown;
      // A dropped connection on a phone shouldn't cost the reel its music: three tries.
      for (const pause of [0, 700, 2500]) {
        if (pause) await wait(pause);
        try {
          const r = await fetch(`${src}?v=${FILE_VERSION}`);
          if (r.ok) return await r.arrayBuffer();
          last = new Error(String(r.status));
        } catch (e) {
          last = e;
        }
      }
      throw last;
    })();
    bytes.set(src, p);
    // Forget a failure, so a later reel tries again.
    p.catch(() => bytes.get(src) === p && bytes.delete(src));
  }
  return p;
}

function decode(c: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  // decodeAudioData detaches what it's given: hand it a copy, the bytes are kept for a rebuilt engine.
  const copy = data.slice(0);
  return new Promise((resolve, reject) => {
    const p = c.decodeAudioData(copy, resolve, reject);
    if (p && typeof p.then === "function") p.then(resolve, reject);
  });
}

function decodeTrack(src: string): Promise<AudioBuffer | null> {
  const c = audioContext();
  if (!c) return Promise.resolve(null);
  let p = decoded.get(src);
  if (!p) {
    p = fetchBytes(src)
      .then((b) => decode(c, b))
      .catch(() => {
        failedAt.set(src, performance.now());
        if (decoded.get(src) === p) decoded.delete(src);
        return null;
      });
    decoded.set(src, p);
  } else {
    // Most recently used last.
    decoded.delete(src);
    decoded.set(src, p);
  }
  while (decoded.size > KEEP) {
    const old = [...decoded.keys()].find((k) => k !== current?.src && k !== src && k !== BED) ?? [...decoded.keys()][0];
    if (old === src) break;
    decoded.delete(old);
  }
  return p;
}

/** The track's buffer, or the original bed when the track can't load (which then plays under its name). */
async function load(src: string): Promise<{ buf: AudioBuffer; file: string } | null> {
  const recent = performance.now() - (failedAt.get(src) ?? -1e9) < 20_000;
  if (!recent) {
    const buf = await decodeTrack(src);
    if (buf) return { buf, file: src };
  }
  if (src === BED) return null;
  const bed = await decodeTrack(BED);
  return bed ? { buf: bed, file: BED } : null;
}

/** Start fetching a track early (the reel on screen and the next one), so the music starts with the voice. */
export function prefetchMusic(src: string) {
  if (typeof window === "undefined" || !TRACKS.includes(src)) return;
  void fetchBytes(src).catch(() => undefined);
  if (audioContext()) void decodeTrack(src);
}

// ---- Playing.

function ensureGraph(c: AudioContext): Graph | null {
  if (graph?.c === c) return graph;
  const out = musicOutput();
  if (!out) return null;
  const tone = c.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 18000;
  tone.Q.value = 0.5;
  const duck = c.createGain();
  duck.gain.value = talking ? DUCK : 1;
  tone.connect(duck).connect(out);
  graph = { c, tone, duck };
  return graph;
}

function start(g: Graph, src: string, buf: AudioBuffer, file: string) {
  const { c } = g;
  const now = c.currentTime;
  const gain = c.createGain();
  gain.connect(g.tone);
  const node = c.createBufferSource();
  node.buffer = buf;
  node.loop = true;
  const [a, b] = LOOPS[file] ?? [0, buf.duration];
  node.loopStart = a;
  node.loopEnd = Math.min(b, buf.duration);
  node.connect(gain);
  // Each start lands somewhere else in the loop, so the same few bars don't open every reel.
  const offset = a + (((starts++ * 0.382) % 1) * (node.loopEnd - a));
  node.start(now, offset);
  const old = current;
  if (old) {
    // Crossfade: the old track keeps playing until the new one is ready (it was cut before the new one had even
    // loaded, a gap on every swipe). Target ramps, not value curves: a curve can't overlap one still running (a
    // second swipe mid-fade threw and left the music dead).
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(1, now, XFADE / 4);
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setTargetAtTime(0, now, XFADE / 4);
    retire(old, now + XFADE * 1.5);
  } else {
    gain.gain.value = 1;
  }
  current = { src, node, gain };
}

function retire(p: Playing, at: number) {
  p.node.onended = () => {
    p.node.disconnect();
    p.gain.disconnect();
  };
  try {
    p.node.stop(at);
  } catch {}
}

function level(g: Graph, on: boolean) {
  const out = musicOutput();
  if (!out) return;
  const now = g.c.currentTime;
  out.gain.cancelScheduledValues(now);
  out.gain.setTargetAtTime(on ? MUSIC_LEVEL : 0, now, on ? 0.3 : 0.12);
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  // Coalesced: a swipe asks "off" for one reel and "on" for the next in the same commit.
  queueMicrotask(() => {
    queued = false;
    reconcile();
  });
}

/** Make the engine match what's wanted now. Synchronous and idempotent: no awaits that a newer request can lose to. */
function reconcile() {
  window.clearTimeout(retry);
  const want = [...wants.values()].pop() ?? null;
  const c = want ? ensureAudio() : audioContext();
  if (!c) return;
  const g = ensureGraph(c);
  if (!g) return;
  level(g, Boolean(want));
  // Nobody wants music: faded out; the track keeps its place and the engine suspends itself when idle.
  if (!want) return;
  wake();
  if (current?.src === want || loading === want) return;
  loading = want;
  const my = ++gen;
  void load(want).then((r) => {
    if (my !== gen) return;
    loading = null;
    const now = [...wants.values()].pop() ?? null;
    if (now !== want) return schedule();
    if (!r || graph !== g) {
      // Nothing could load (offline): try again shortly while the reel still wants music.
      retry = window.setTimeout(schedule, 4000);
      return;
    }
    start(g, want, r.buf, r.file);
  });
}

/**
 * A reel asks for music (playing, with sound on) or lets it go. `track` is the file it wants (see trackFor).
 * `linger` keeps it wanted that long after "off" (a reel that ended and is about to move on: the bed carries over
 * into the next reel instead of dying in between).
 */
export function setMusic(id: string, on: boolean, track = BED, linger = 0) {
  const pending = lingering.get(id);
  if (pending !== undefined) {
    window.clearTimeout(pending);
    lingering.delete(id);
  }
  if (on) {
    if (wants.get(id) === track) return;
    wants.delete(id);
    wants.set(id, track);
  } else {
    if (!wants.has(id)) return;
    if (linger > 0) {
      lingering.set(
        id,
        window.setTimeout(() => {
          lingering.delete(id);
          wants.delete(id);
          schedule();
        }, linger),
      );
      return;
    }
    wants.delete(id);
  }
  schedule();
}

function shape() {
  const g = graph;
  if (!g || !audioContext()) return;
  const now = g.c.currentTime;
  g.duck.gain.cancelScheduledValues(now);
  // Down fast before the word, back up slowly after it: short gaps barely lift, real pauses breathe.
  g.duck.gain.setTargetAtTime(talking ? DUCK : quiz ? 0.8 : 1, now, talking ? 0.05 : 0.35);
  g.tone.frequency.cancelScheduledValues(now);
  g.tone.frequency.setTargetAtTime(quiz ? 1100 : 18000, now, 0.2);
}

/** The voice is speaking (the music dips under it) or between lines (it lifts). */
export function setMusicDuck(on: boolean) {
  if (talking === on) return;
  talking = on;
  shape();
}

/** The quiz is waiting for an answer: the bed goes soft and muffled, so the question and the countdown stand out. */
export function setMusicQuiz(on: boolean) {
  if (quiz === on) return;
  quiz = on;
  shape();
}
