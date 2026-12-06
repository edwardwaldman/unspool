"use client";

import { getPrefs } from "./prefs";

// iPhones (Safari 16.4+) put a page that uses Web Audio (the loading game's blips, the music bed) in the "ambient"
// audio session, which the silent switch mutes. A reel that started right after the loading game then played its
// voiceover silently. Asking for "playback" makes the voice and music play like a video does, switch or not.
type AudioSessionNav = Navigator & { audioSession?: { type: string } };

export function playbackSession() {
  if (typeof navigator === "undefined") return;
  const s = (navigator as AudioSessionNav).audioSession;
  try {
    if (s && s.type !== "playback") s.type = "playback";
  } catch {
    /* older browsers: nothing to set */
  }
}

// The reels' Web Audio engine: ONE AudioContext for the music bed and the sound effects (the voice stays on its own
// <audio> element, voice.ts). Phones only let a context start inside a tap, and each context separately, so the old
// two contexts (music, effects) were each created later from React effects: on an iPhone the effects one never got
// a tap of its own and the music one often missed it ("no music, just the voice"). This one is created and started
// synchronously inside the tap (unlockReelAudio), and everything that wants sound later asks it to resume itself.
//
// It also recovers on its own: a call, Siri or the app going to the background leaves an iPhone's context
// "interrupted" or suspended, and nothing used to wake it until the next tap (the voice came back, the music didn't).

let ctx: AudioContext | null = null;
let musicBus: GainNode | null = null;
let fxBus: GainNode | null = null;
/** We suspended it (hidden page, idle): WebKit won't resume a script-suspended context by itself, so we must. */
let suspendedByUs = false;
/** Resumes didn't bring the clock back (a WebKit interruption bug): build a fresh context on the next tap. */
let broken = false;
/** Reels on the page that make sound (taps unlock only while one is there: a page without reels never grabs the
 * phone's audio session, which would pause the person's own music). */
let arms = 0;
let installed = false;
let lastSound = 0;
let musicWanted: () => boolean = () => false;
const builtListeners = new Set<(c: AudioContext) => void>();
const runningListeners = new Set<() => void>();

const IDLE_MS = 12_000;

function contextClass(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

/** Compared as a string: "interrupted" (iOS after a call, Siri, an alarm) isn't in the TypeScript types yet. */
const running = (c: AudioContext | null) => (c?.state as string) === "running";

function build(): AudioContext | null {
  const AC = contextClass();
  if (!AC) return null;
  playbackSession();
  let c: AudioContext;
  try {
    c = new AC({ latencyHint: "interactive" });
  } catch {
    try {
      c = new AC();
    } catch {
      return null;
    }
  }
  ctx = c;
  broken = false;
  suspendedByUs = false;
  musicBus = c.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(c.destination);
  fxBus = c.createGain();
  fxBus.connect(c.destination);
  c.addEventListener("statechange", () => {
    if (c !== ctx) return;
    if (running(c)) {
      runningListeners.forEach((f) => f());
      return;
    }
    // Interrupted or suspended by the system while the page is in front and wants sound: ask for it back (allowed
    // without a tap once the context has run). If the phone still refuses, the watchdog and the next tap retry.
    if (c.state !== "closed" && !suspendedByUs && !document.hidden && wantsSound()) window.setTimeout(() => wake(), 250);
  });
  builtListeners.forEach((f) => f(c));
  return c;
}

const wantsSound = () => musicWanted() || performance.now() - lastSound < 2500;

/** The engine if there is one (never creates it). */
export function audioContext(): AudioContext | null {
  return ctx && ctx.state !== "closed" ? ctx : null;
}

/**
 * The engine, created if needed (outside a tap it starts suspended and runs from the next tap). Never while muted:
 * creating it takes the phone's audio session.
 */
export function ensureAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx && ctx.state !== "closed") return ctx;
  if (getPrefs().muted) return null;
  return build();
}

export const musicOutput = () => (audioContext() ? musicBus : null);
export const effectsOutput = () => (audioContext() ? fxBus : null);

/**
 * Call synchronously inside a tap (pointerup / touchend / click / keydown handler): creates the engine if needed and
 * starts it while the tap still counts, so music and effects can play from then on without another tap. Safe to
 * call on every tap.
 */
export function unlockReelAudio() {
  if (typeof window === "undefined") return;
  playbackSession();
  if (ctx && (ctx.state === "closed" || broken)) {
    const old = ctx;
    ctx = null;
    void old.close().catch(() => undefined);
  }
  // Only a page with a reel that makes sound gets an engine (a tap on a silent preview never takes the audio session).
  if (!ctx && (getPrefs().muted || arms === 0)) return;
  const c = ctx ?? build();
  if (!c) return;
  if (running(c)) return;
  suspendedByUs = false;
  void c.resume().catch(() => undefined);
  // Older iPhones only start output once a source starts inside the tap: a one-sample silent buffer does it.
  try {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, c.sampleRate);
    s.connect(c.destination);
    s.start(0);
  } catch {}
}

/** Something wants to make sound now: resume the engine if it's asleep (no tap needed once it has run). */
export function wake() {
  const c = audioContext();
  if (!c || running(c) || (typeof document !== "undefined" && document.hidden)) return;
  suspendedByUs = false;
  void c.resume().catch(() => undefined);
}

/** A sound effect was just asked for (keeps the engine awake for a moment). */
export function markSound() {
  lastSound = performance.now();
}

/** music.ts tells the engine whether any reel wants music (for idle suspend and foreground recovery). */
export function setMusicDemand(f: () => boolean) {
  musicWanted = f;
}

/** Called with each new engine (the first, and any rebuilt after a dead interruption): rebuild nodes on it. */
export function onAudioBuilt(f: (c: AudioContext) => void) {
  builtListeners.add(f);
  return () => void builtListeners.delete(f);
}

/** Called whenever the engine starts running (after a tap, a resume, a return to the app). */
export function onAudioRunning(f: () => void) {
  runningListeners.add(f);
  return () => void runningListeners.delete(f);
}

const settle = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => undefined), new Promise((r) => window.setTimeout(r, ms))]);
const clockMoves = (c: AudioContext) =>
  new Promise<boolean>((r) => {
    const t0 = c.currentTime;
    window.setTimeout(() => r(c.currentTime > t0), 200);
  });

let reviving: Promise<void> | null = null;
/** Back in front (or the watchdog found it asleep): resume, then suspend + resume once, then give up until a tap. */
function revive() {
  if (reviving) return reviving;
  reviving = (async () => {
    const c = audioContext();
    if (!c || document.hidden || !wantsSound()) return;
    suspendedByUs = false;
    if (!running(c)) await settle(c.resume(), 1200);
    if (c !== ctx) return;
    if (running(c) && (await clockMoves(c))) return;
    // WebKit can report "running" with a frozen clock, or ignore resume() after an interruption, until it's
    // suspended and resumed again.
    await settle(c.suspend(), 600);
    await settle(c.resume(), 1200);
    if (c !== ctx) return;
    if (running(c) && (await clockMoves(c))) return;
    // Still dead: the next tap builds a fresh engine (music.ts restarts its track on it).
    broken = true;
  })().finally(() => {
    reviving = null;
  });
  return reviving;
}

function hide() {
  const c = audioContext();
  if (!c) return;
  // With the "playback" session an iPhone keeps a context rendering in the background: stop it ourselves.
  suspendedByUs = true;
  void c.suspend().catch(() => undefined);
}

function show() {
  if (document.hidden) return;
  void revive();
}

function onTap() {
  if (arms > 0 && (!running(ctx) || broken) && !getPrefs().muted) unlockReelAudio();
}

function tick() {
  const c = audioContext();
  if (!c || document.hidden) return;
  if (wantsSound()) {
    if (!running(c) || broken) void revive();
  } else if (running(c) && performance.now() - lastSound > IDLE_MS) {
    // Nothing audible for a while (paused, muted, no reel): let the phone have its audio back.
    suspendedByUs = true;
    void c.suspend().catch(() => undefined);
  }
}

/**
 * A reel that makes sound is on screen: until it goes, any tap unlocks the engine, and the engine follows the
 * page to the background and back. Returns the undo.
 */
export function armReelAudio() {
  if (typeof window === "undefined") return () => undefined;
  arms++;
  if (!installed) {
    installed = true;
    // pointerdown doesn't count as a tap for audio on iOS; pointerup / touchend / click / keydown do.
    for (const t of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(t, onTap, true);
    document.addEventListener("visibilitychange", () => (document.hidden ? hide() : show()));
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    window.addEventListener("focus", show);
    window.setInterval(tick, 2000);
  }
  return () => {
    arms = Math.max(0, arms - 1);
  };
}
