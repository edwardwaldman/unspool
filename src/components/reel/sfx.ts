"use client";

import { useEffect, useRef } from "react";
import { armReelAudio, effectsOutput, ensureAudio, markSound, onAudioRunning, unlockReelAudio, wake } from "./audio-session";
import { prefetchMusic, setMusic, setMusicDuck, setMusicQuiz, trackFor } from "./music";
import { getPrefs, rateOf } from "./prefs";
import { QUIZ_WAIT_MS, type Playback } from "./use-playback";

export { unlockReelAudio };

// Small sound effects under the voiceover, synthesized on the device (no files, nothing to load): a soft whoosh on
// each new beat, a pop as things land on screen, a riser into the quiz, ticks for its last three seconds, a chime
// or a soft thud for the answer (a muted "time's up" when nobody answers), and a short sting at the end.
// They play on the shared reel audio engine (audio-session.ts), follow the reel's mute, and never play in silent
// previews. Levels were measured (EBU R128 momentary max) against a -16 LUFS voice: 10-14 LU under it, so they
// are clearly there but never cover a word.

export type SfxName = "whoosh" | "pop" | "tick" | "chime" | "thud" | "timeout" | "riser" | "sting";

/** Each sound's gain after peak normalisation (from the loudness measurements, see the comment above). */
const LEVEL: Record<SfxName, number> = {
  whoosh: 0.124, // -28 LUFS momentary max (12 LU under the voice)
  pop: 0.19, // -30, short: its peak sits ~10 dB under the voice's (it can land on a word)
  tick: 0.255, // -30 (only while the quiz waits, no voice)
  chime: 0.113, // -26: the answer moment, in a gap
  thud: 0.146, // -27
  timeout: 0.095, // -28
  riser: 0.144, // -28
  sting: 0.157, // -26: the end, after the last line
};
/** How late a sound may still play once the engine wakes (a stale whoosh is noise; the answer's verdict isn't). */
const MAX_LATE: Record<SfxName, number> = { whoosh: 350, pop: 250, tick: 250, riser: 300, chime: 1500, thud: 1500, timeout: 1500, sting: 1500 };

// ---- Synthesis (pure: the same samples on every device, and in the measuring scripts).

const TAU = Math.PI * 2;

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };
}

function noise(n: number, seed: number) {
  const r = random(seed);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = r();
  return a;
}

/** Band-pass (RBJ, 0 dB peak) with a centre frequency that moves over time. */
function bandpass(x: Float32Array, rate: number, freqAt: (t: number) => number, q: number) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b2 = 0, a1 = 0, a2 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 32 === 0) {
      const w = (TAU * Math.min(freqAt(i / rate), rate * 0.45)) / rate;
      const alpha = Math.sin(w) / (2 * q);
      const a0 = 1 + alpha;
      b0 = alpha / a0;
      b2 = -alpha / a0;
      a1 = (-2 * Math.cos(w)) / a0;
      a2 = (1 - alpha) / a0;
    }
    const v = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** Exponential sweep from a to b over d seconds (then holds). */
const sweep = (a: number, b: number, d: number) => (t: number) => a * Math.pow(b / a, Math.min(1, t / d));

/**
 * Adds a note to `out`: partials [frequency multiple, amplitude, decay multiple], a short attack and an exponential
 * decay (higher partials can die faster, which is what makes a bell sound like one).
 */
function note(out: Float32Array, rate: number, at: number, freqAt: (t: number) => number, partials: [number, number, number][], attack: number, tau: number, amp: number) {
  const start = Math.floor(at * rate);
  const phase = partials.map(() => 0);
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / rate;
    const f = freqAt(t);
    const env = Math.min(1, t / attack);
    let v = 0;
    partials.forEach(([m, a, d], k) => {
      phase[k] += (TAU * f * m) / rate;
      v += a * Math.exp(-t / (tau * d)) * Math.sin(phase[k]);
    });
    out[i] += amp * env * v;
  }
}

/** Raised-cosine fade in and out at the edges (no clicks), then scaled to a peak of 1. */
function finish(x: Float32Array, rate: number, inMs = 2, outMs = 12) {
  const a = Math.max(1, Math.floor((inMs / 1000) * rate)), b = Math.max(1, Math.floor((outMs / 1000) * rate));
  for (let i = 0; i < a && i < x.length; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  if (peak > 0) for (let i = 0; i < x.length; i++) x[i] /= peak;
  return x;
}

function shapeBy(x: Float32Array, rate: number, env: (t: number) => number) {
  for (let i = 0; i < x.length; i++) x[i] *= env(i / rate);
  return x;
}

const bell: [number, number, number][] = [
  [1, 1, 1],
  [2, 0.28, 0.6],
  [3, 0.1, 0.4],
  [4.2, 0.05, 0.25],
];
/** Fundamental plus the 2nd and 3rd harmonics: low notes still read on a phone's small speaker. */
const warm: [number, number, number][] = [
  [1, 1, 1],
  [2, 0.45, 0.7],
  [3, 0.2, 0.5],
];

/** One sound's samples (mono, peak 1) at `rate`. */
export function synthSfx(name: SfxName, rate: number): Float32Array {
  const len = (s: number) => new Float32Array(Math.ceil(s * rate));
  switch (name) {
    case "whoosh": {
      // Band-passed noise sweeping up into the cut and settling, plus a softer layer an octave up for air.
      const d = 0.4, n = Math.ceil(d * rate);
      const lo = bandpass(noise(n, 11), rate, (t) => (t < d * 0.55 ? sweep(450, 2600, d * 0.55)(t) : sweep(2600, 1300, d * 0.45)(t - d * 0.55)), 1.1);
      const hi = bandpass(noise(n, 23), rate, (t) => (t < d * 0.55 ? sweep(1100, 6000, d * 0.55)(t) : sweep(6000, 3000, d * 0.45)(t - d * 0.55)), 1.6);
      const x = new Float32Array(n);
      for (let i = 0; i < n; i++) x[i] = lo[i] + 0.35 * hi[i];
      return finish(shapeBy(x, rate, (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t / d), 0.8)), 2)), rate);
    }
    case "pop": {
      // A rounded bubble pop: a quick upward chirp with a fast decay and a tiny noise click on top.
      const x = len(0.11);
      note(x, rate, 0, sweep(420, 980, 0.035), [[1, 1, 1], [2, 0.18, 0.5]], 0.0015, 0.028, 1);
      const click = bandpass(noise(x.length, 5), rate, () => 3500, 1.2);
      for (let i = 0; i < x.length; i++) x[i] += 0.35 * click[i] * Math.exp(-i / rate / 0.003);
      return finish(x, rate, 1, 15);
    }
    case "tick": {
      // A small woodblock-like click (bright, with a body an octave lower).
      const x = len(0.07);
      note(x, rate, 0, () => 1900, [[1, 1, 1], [0.5, 0.6, 1.6], [2.4, 0.25, 0.5]], 0.0008, 0.012, 1);
      return finish(x, rate, 0.5, 10);
    }
    case "chime": {
      // Right answer: a quick rising bell arpeggio (E major), bright but short so it clears the explanation's start.
      const x = len(0.95);
      [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => note(x, rate, i * 0.06, () => f, bell, 0.004, 0.22, 1 - i * 0.08));
      return finish(x, rate, 1, 60);
    }
    case "thud": {
      // Wrong answer: a soft falling two-note "uh-oh" with harmonics (no buzzer, and audible on a phone speaker).
      const x = len(0.5);
      note(x, rate, 0, () => 329.6, warm, 0.006, 0.11, 1);
      note(x, rate, 0.12, () => 261.6, warm, 0.006, 0.16, 0.95);
      note(x, rate, 0, sweep(180, 120, 0.12), warm, 0.003, 0.05, 0.5);
      return finish(x, rate, 1, 40);
    }
    case "timeout": {
      // Nobody answered: two low, muted notes falling.
      const x = len(0.7);
      note(x, rate, 0, () => 392, warm, 0.01, 0.13, 0.9);
      note(x, rate, 0.2, () => 293.7, warm, 0.01, 0.2, 1);
      return finish(x, rate, 1, 60);
    }
    case "riser": {
      // Into the quiz: noise and a tone sweeping up, loudest right at the cut (it's started early to land there).
      const d = 0.62, n = Math.ceil(d * rate);
      const air = bandpass(noise(n, 31), rate, sweep(300, 4200, d), 2.2);
      const x = new Float32Array(n);
      for (let i = 0; i < n; i++) x[i] = air[i];
      note(x, rate, 0, sweep(220, 880, d), [[1, 0.25, 9], [2, 0.08, 9]], 0.05, 10, 1);
      return finish(shapeBy(x, rate, (t) => Math.pow(Math.min(1, t / (d * 0.94)), 2.2)), rate, 2, 45);
    }
    case "sting": {
      // The end: a grace note into a soft major chord that rings out.
      const x = len(1.25);
      note(x, rate, 0, () => 392, bell, 0.004, 0.18, 0.55);
      for (const f of [523.3, 659.3, 784]) note(x, rate, 0.11, () => f, bell, 0.006, 0.42, 0.7);
      note(x, rate, 0.11, () => 1568, [[1, 0.25, 1]], 0.01, 0.3, 1);
      return finish(x, rate, 1, 80);
    }
  }
}

// ---- Playing.

const buffers = new WeakMap<AudioContext, Map<SfxName, AudioBuffer>>();
function bufferFor(c: AudioContext, name: SfxName) {
  let m = buffers.get(c);
  if (!m) buffers.set(c, (m = new Map()));
  let b = m.get(name);
  if (!b) {
    const data = synthSfx(name, c.sampleRate);
    b = c.createBuffer(1, data.length, c.sampleRate);
    b.getChannelData(0).set(data);
    m.set(name, b);
  }
  return b;
}

type PlayOpts = { delay?: number; rate?: number; gain?: number; vary?: boolean };
const waiting: { name: SfxName; o: PlayOpts; at: number }[] = [];

function start(c: AudioContext, name: SfxName, o: PlayOpts) {
  const out = effectsOutput();
  if (!out) return;
  const src = c.createBufferSource();
  src.buffer = bufferFor(c, name);
  // Repeated sounds (pops, whooshes) vary a touch in pitch and level, so a run of them doesn't sound mechanical.
  const jitter = o.vary ? Math.random() * 2 - 1 : 0;
  src.playbackRate.value = (o.rate ?? 1) * (1 + 0.03 * jitter);
  const g = c.createGain();
  g.gain.value = LEVEL[name] * (o.gain ?? 1) * Math.pow(10, (0.8 * jitter) / 20);
  src.connect(g).connect(out);
  src.onended = () => g.disconnect();
  src.start(c.currentTime + (o.delay ?? 0));
}

// A sound asked for while the engine is still waking (the tap that unlocks it is often the very tap that answers the
// quiz) waits for it instead of being dropped, unless it would land too late to make sense.
onAudioRunning(() => {
  const c = ensureAudio();
  const now = performance.now();
  for (const w of waiting.splice(0)) if (c && now - w.at <= MAX_LATE[w.name]) start(c, w.name, w.o);
});

export const sfx = {
  play(name: SfxName, o: PlayOpts = {}) {
    if (typeof window === "undefined" || getPrefs().muted) return;
    const c = ensureAudio();
    if (!c) return;
    markSound();
    if ((c.state as string) === "running") return start(c, name, o);
    wake();
    waiting.push({ name, o, at: performance.now() });
    if (waiting.length > 6) waiting.shift();
  },
};

declare global {
  interface Window {
    /** Recording only: which sound effect played when (performance.now ms), for the recorder's audio track. */
    __reelSfx?: { name: SfxName; at: number }[];
  }
}

// ---- One reel's sound: its music (track, ducking, quiz mood) and when each effect plays.

/**
 * Wires one reel to the music bed and the effects. `mode` "live" plays (the reel on screen, not a preview), "record"
 * writes each effect to window.__reelSfx for the recorder instead, "off" (silent previews) does nothing.
 */
export function useReelSound(
  pb: Playback,
  o: {
    id: string;
    index: number;
    active: boolean;
    mode: "live" | "record" | "off";
    muted: boolean;
    /** The background music preference. */
    music: boolean;
    /** A rendered video with its own music mixed in (the app adds none). */
    videoMusic: boolean;
    /** It will move on to the next reel by itself once it ends (not held, not the last). */
    advancing: boolean;
    /** Key words said so far in this beat, and hook hits in the opening: each lands on the picture. */
    hits: number;
    answer: number;
  },
) {
  const live = o.mode === "live" && o.active;
  const recording = o.mode === "record" && o.active;
  useEffect(() => (live ? armReelAudio() : undefined), [live]);

  // Music.
  const track = trackFor(o.index);
  useEffect(() => {
    if (!live) return;
    prefetchMusic(track);
    prefetchMusic(trackFor(o.index + 1));
  }, [live, track, o.index]);
  const bed = live && !o.muted && o.music && !o.videoMusic;
  const wantMusic = bed && pb.playing;
  const linger = bed && pb.ended && o.advancing;
  useEffect(() => {
    setMusic(o.id, wantMusic, track, linger ? 2500 : 0);
  }, [o.id, track, wantMusic, linger]);
  useEffect(() => () => setMusic(o.id, false), [o.id]);
  // Dips under each spoken line (from the line's word times), lifts between lines.
  const dur = Math.max(0.5, pb.duration);
  const f = pb.t / dur;
  const words = pb.words;
  const talking =
    wantMusic &&
    !pb.quiz.waiting &&
    !pb.lineWaiting &&
    pb.segment.speech.trim() !== "" &&
    words.length > 0 &&
    f >= words[0] - 0.12 / dur &&
    f <= words[words.length - 1] + 0.5 / dur;
  useEffect(() => {
    if (live) setMusicDuck(talking);
  }, [live, talking]);
  const quizWait = wantMusic && pb.quiz.waiting;
  useEffect(() => {
    if (live) setMusicQuiz(quizWait);
  }, [live, quizWait]);

  // Effects.
  const fx = (name: SfxName, p?: PlayOpts) => {
    if (recording) (window.__reelSfx ??= []).push({ name, at: performance.now() + (p?.delay ?? 0) * 1000 });
    else if (live && !o.muted) sfx.play(name, p);
  };
  const kind = pb.segment.kind;
  const prevSeg = useRef(pb.seg);
  const riserFor = useRef(-1);
  useEffect(() => {
    const was = prevSeg.current;
    prevSeg.current = pb.seg;
    if (pb.seg === was || pb.seg === 0 || !pb.playing) return;
    if (kind === "beat" || kind === "outro") fx("whoosh", { vary: true });
    else if (kind === "quiz" && riserFor.current !== was) fx("riser");
    // Into the explanation: no transition sound, the verdict has the moment.
  }, [pb.seg]); // eslint-disable-line react-hooks/exhaustive-deps
  // The riser starts early so its peak lands on the cut into the quiz.
  const left = (pb.duration - pb.t) / rateOf(getPrefs());
  const intoQuiz = pb.playing && !pb.ended && pb.segments[pb.seg + 1]?.kind === "quiz" && kind !== "quiz" && left < 0.6 && left > 0.05;
  useEffect(() => {
    if (!intoQuiz || riserFor.current === pb.seg) return;
    riserFor.current = pb.seg;
    fx("riser", { delay: Math.max(0, left - 0.58) });
  }, [intoQuiz]); // eslint-disable-line react-hooks/exhaustive-deps
  // A pop as each key word lands on the picture (the same word-timed cue the visuals punch on).
  const prevHits = useRef(o.hits);
  const lastPop = useRef(0);
  useEffect(() => {
    const was = prevHits.current;
    prevHits.current = o.hits;
    if (o.hits <= was || !pb.playing) return;
    const now = performance.now();
    if (now - lastPop.current < 280) return;
    lastPop.current = now;
    fx("pop", { vary: true });
  }, [o.hits]); // eslint-disable-line react-hooks/exhaustive-deps
  // The countdown's last three seconds tick (the last one a little higher).
  const secs = pb.quiz.waiting && pb.playing ? Math.ceil((pb.quizWaitLeft * QUIZ_WAIT_MS) / 1000 - 0.02) : 0;
  useEffect(() => {
    if (secs >= 1 && secs <= 3) fx("tick", { rate: secs === 1 ? 1.26 : 1 });
  }, [secs]); // eslint-disable-line react-hooks/exhaustive-deps
  // The verdict, a beat after the tap (not stacked on it).
  useEffect(() => {
    if (!pb.quiz.revealed) return;
    const s = pb.quiz.selected;
    fx(s === null ? "timeout" : s === o.answer ? "chime" : "thud", { delay: 0.05 });
  }, [pb.quiz.revealed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (pb.ended) fx("sting");
  }, [pb.ended]); // eslint-disable-line react-hooks/exhaustive-deps
}
