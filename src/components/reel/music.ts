"use client";

import { playbackSession } from "./audio-session";

// The soft background music under each reel (public/music/*.mp3, made for Unspool). Each reel gets one of the
// tracks (picked from its index, so the reels on either side of it sound different); swiping to a reel with a
// different track crossfades, and the track keeps looping without restarting while it stays the same. It sits
// well under the voiceover and fades in and out with play, pause and mute.

export const TRACKS = ["/music/bed.mp3", "/music/lofi.mp3", "/music/bright.mp3", "/music/acoustic.mp3", "/music/synth.mp3"];
const LEVEL = 0.1;
const FADE = 0.8;

/** Which track a reel plays: reel 1 keeps the original bed, then they rotate. */
export const trackFor = (index: number) => TRACKS[(((index - 1) % TRACKS.length) + TRACKS.length) % TRACKS.length];

let ctx: AudioContext | null = null;
// Phones start an audio context suspended and only let a tap wake it: wake it on every tap while it's asleep (it can
// be created outside one, e.g. when a reel starts on its own after the first tap).
if (typeof window !== "undefined")
  for (const t of ["pointerup", "touchend", "click", "keydown"])
    window.addEventListener(t, () => void (ctx && ctx.state !== "running" && ctx.state !== "closed" && ctx.resume().catch(() => undefined)), true);
const buffers = new Map<string, Promise<AudioBuffer | null>>();
type Playing = { src: string; node: AudioBufferSourceNode; gain: GainNode };
let current: Playing | null = null;
/** Who wants music right now, and which track each one wants (the newest request wins). */
const wants = new Map<string, string>();
let gen = 0;

function load(src: string): Promise<AudioBuffer | null> {
  if (!ctx) return Promise.resolve(null);
  let p = buffers.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx!.decodeAudioData(b))
      .catch((): Promise<AudioBuffer | null> | null => (src === TRACKS[0] ? null : load(TRACKS[0]))); // a missing track falls back to the original
    buffers.set(src, p);
  }
  return p;
}

function fadeOut(p: Playing) {
  const now = ctx!.currentTime;
  p.gain.gain.cancelScheduledValues(now);
  p.gain.gain.setValueAtTime(p.gain.gain.value, now);
  p.gain.gain.linearRampToValueAtTime(0, now + FADE);
  window.setTimeout(() => {
    try {
      p.node.stop();
    } catch {}
    p.node.disconnect();
    p.gain.disconnect();
  }, FADE * 1000 + 100);
}

async function update() {
  const want = [...wants.values()].pop() ?? null;
  if (!want && !ctx) return;
  const my = ++gen;
  if (!ctx) {
    playbackSession();
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (!want) {
    // Nobody wants music: fade the playing track down but keep it running, so resuming carries on where it was.
    if (current) {
      const now = ctx.currentTime;
      current.gain.gain.cancelScheduledValues(now);
      current.gain.gain.setValueAtTime(current.gain.gain.value, now);
      current.gain.gain.linearRampToValueAtTime(0, now + 0.4);
    }
    return;
  }
  // "interrupted" is iOS after an alarm, a call or Siri: it needs resuming too.
  if (ctx.state !== "running") await ctx.resume().catch(() => undefined);
  if (current && current.src !== want) {
    fadeOut(current);
    current = null;
  }
  if (!current) {
    const buf = await load(want);
    if (my !== gen || !buf || !ctx || current) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.loop = true;
    node.connect(gain);
    node.start();
    current = { src: want, node, gain };
  }
  const now = ctx.currentTime;
  current.gain.gain.cancelScheduledValues(now);
  current.gain.gain.setValueAtTime(current.gain.gain.value, now);
  current.gain.gain.linearRampToValueAtTime(LEVEL, now + FADE);
}

/** A reel asks for music (playing, with sound on) or lets it go. `track` is the file it wants (see trackFor). */
export function setMusic(id: string, on: boolean, track = TRACKS[0]) {
  if (on ? wants.get(id) === track : !wants.has(id)) return;
  wants.delete(id);
  if (on) wants.set(id, track);
  void update();
}
