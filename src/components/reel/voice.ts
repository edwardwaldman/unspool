"use client";

// The voiceover channel: ONE <audio> element for the whole page. Every reel plays its lines through it, so two
// voices can never sound at once - starting a line swaps the clip, which stops whatever was on it.
//
// History: each segment used to have its own element (48 pooled ones, unlocked on the first tap by playing every
// clip muted). On iPhones those muted "unlock" plays and late pauses let several clips sound together ("all the
// voices went off at once") and left stale clocks that raced the reel through its beats. One element avoids both:
// iOS lets an element that was started inside a tap play any later clip without another tap.
//
// Clips are fetched once into in-memory blobs, so swapping to the next line starts instantly with no network
// wait. Signed URLs change on every poll (new token), so blobs are keyed by the file path, not the full URL.

// 50 ms of silence as plain PCM WAV, which every browser decodes (an MP3 frame used before was rejected as malformed
// by newer Chrome decoders, whose play() then never settled).
const SILENT =
  "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

let el: HTMLAudioElement | null = null;
/** The reel whose line is on the channel (null: nobody's). */
let holder: object | null = null;
/** Bumped on every new line, so a reel can tell whether the channel still carries the line it started. */
let gen = 0;
const line = { gen: 0, src: "", started: false, ended: false, failed: false, duration: 0, seekTo: 0 };
let unlocked = false;
let unlocking = false;
/** We paused it (or are about to swap clips): a "pause" event now is ours, not the phone's. */
let pausedByUs = false;
/** Told when something outside the page pauses the line (AirPods, lock screen, a call), so the reel shows paused. */
let interrupted: (() => void) | null = null;
/** Told when something outside the page starts the line again (the end of a call, Siri, a headphone play button). */
let resumedOutside: (() => void) | null = null;
/** Our own play() calls whose "play" event hasn't arrived yet, and when the last one was made: any other "play" came from
 * outside the page. A count, not a flag: play, pause, play in a row queues two "play" events. */
let ourPlays = 0;
let ourPlayAt = 0;
/** The phone's own voice was started inside a tap (iOS drops speech started any other way, silently). */
let speechUnlocked = false;

const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;
function onGesture() {
  unlockVoice();
}
/** The channel has really played (a tap's play() went through): stop listening for taps. */
function markUnlocked() {
  if (unlocked) return;
  unlocked = true;
  if (typeof window !== "undefined") for (const t of GESTURES) window.removeEventListener(t, onGesture, true);
}

function channel(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (el) return el;
  const a = new Audio();
  a.preload = "auto";
  a.setAttribute("playsinline", "");
  const mine = () => a.getAttribute("src") === line.src;
  a.addEventListener("playing", () => {
    if (mine()) line.started = true;
  });
  a.addEventListener("ended", () => {
    if (mine()) line.ended = true;
  });
  a.addEventListener("error", () => {
    if (mine() && line.src !== SILENT) line.failed = true;
  });
  // Paused by something outside the page (AirPods tap or removal, Control Center, a call, the play/pause key): tell
  // the reel, or it went on "playing" a frozen line. The natural end fires "pause" too: that's not an interruption.
  a.addEventListener("pause", () => {
    if (!a.paused || pausedByUs || a.ended || !holder || !mine() || line.src === SILENT) return;
    if (line.duration > 0 && a.currentTime >= line.duration - 0.15) return;
    interrupted?.();
  });
  // Started by something outside the page (iOS plays the element itself at the end of a call or Siri, and on a remote
  // play when no handler is set): the reel still showed paused, frozen, while its voice ran on ("only the voice plays").
  // Hand it to the reel, which either shows itself playing or pauses the element again.
  a.addEventListener("play", () => {
    if (ourPlays > 0 && performance.now() - ourPlayAt < 2000) {
      ourPlays--;
      return;
    }
    ourPlays = 0;
    if (!holder || !mine() || line.src === SILENT || line.ended || !resumedOutside) {
      // Nobody's line (an orphan clip, or a finished one that would start again from the top): stop it.
      pausedByUs = true;
      a.pause();
      return;
    }
    resumedOutside();
  });
  a.addEventListener("loadedmetadata", () => {
    if (!mine()) return;
    if (Number.isFinite(a.duration) && a.duration > 0) line.duration = a.duration;
    if (line.seekTo > 0) {
      a.currentTime = line.seekTo;
      line.seekTo = 0;
    }
  });
  el = a;
  // The first tap (or key press) anywhere unlocks the channel for every reel after it. pointerdown doesn't count
  // as a tap for media on iOS; pointerup / touchend / click do.
  for (const t of GESTURES) window.addEventListener(t, onGesture, true);
  return a;
}

/** Call right before each of our own play() calls on the channel (see the "play" listener). */
function ours(a: HTMLAudioElement) {
  if (!a.paused) return;
  ourPlays++;
  ourPlayAt = performance.now();
}
/** A play() of ours that was refused never fires "play": take it off the count. */
function notOurs(err: DOMException | undefined) {
  if (err?.name === "NotAllowedError" || err?.name === "NotSupportedError") ourPlays = Math.max(0, ourPlays - 1);
}

/** Set up the channel early (on mount), so the first tap anywhere on the page unlocks it. */
export function prepareVoice() {
  channel();
}

/** Call inside a tap: lets the channel (and the phone's own voice) play later without another tap. */
export function unlockVoice() {
  const a = channel();
  if (!a || unlocked || unlocking) return;
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(" "), { volume: 0 }));
      speechUnlocked = true;
    }
  } catch {}
  // Something is already playing on it: it's allowed to play, leave it alone.
  if (!a.paused) return markUnlocked();
  // A real silent clip, played with sound on: never a real line played "muted" (iOS let those be heard). Only a play
  // that goes through counts: a swipe's touchend isn't a tap to iOS, and the next real tap must get its turn.
  const g = ++gen;
  holder = null;
  Object.assign(line, { gen: g, src: SILENT, started: false, ended: false, failed: false, duration: 0, seekTo: 0 });
  a.muted = false;
  pausedByUs = false;
  a.src = SILENT;
  unlocking = true;
  ours(a);
  a.play()
    .then(() => {
      markUnlocked();
      if (gen === g) {
        pausedByUs = true;
        a.pause();
      }
    })
    .catch((err: DOMException) => notOurs(err))
    .finally(() => {
      unlocking = false;
    });
}

/**
 * Outside a tap: may the channel play without one (the browser allows autoplay here)? Plays the silent clip to find
 * out, never the phone's voice. A reel with no clips asks this before starting on its own.
 */
let probing: Promise<boolean> | null = null;
export function probeAutoplay(): Promise<boolean> {
  const a = channel();
  if (!a) return Promise.resolve(false);
  if (unlocked) return Promise.resolve(true);
  // Asked again while the first ask is out (an effect that runs twice, a remount): the same answer.
  if (probing) return probing;
  if (!a.paused || unlocking || holder) return Promise.resolve(false);
  const g = ++gen;
  Object.assign(line, { gen: g, src: SILENT, started: false, ended: false, failed: false, duration: 0, seekTo: 0 });
  a.muted = false;
  pausedByUs = false;
  a.src = SILENT;
  ours(a);
  const tried = a
    .play()
    .then(() => {
      markUnlocked();
      if (gen === g) {
        pausedByUs = true;
        a.pause();
      }
      return true;
    })
    .catch((err: DOMException) => {
      notOurs(err);
      return false;
    });
  // A play() that never settles (a decoder error some browsers don't report through it) counts as "no".
  probing = Promise.race([tried, new Promise<boolean>((r) => window.setTimeout(() => r(false), 1500))]).finally(() => {
    probing = null;
  });
  return probing;
}

/** The channel has played after a tap: later lines start without one. */
export const voiceUnlocked = () => unlocked;
/** The phone's own voice may speak (on iOS only after unlockVoice ran inside a tap; elsewhere always). */
export const speechReady = () => speechUnlocked || !/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !("ontouchend" in document);

export type VoiceOpts = { muted: boolean; rate: number };
/** `reload`: load the clip again even when it's the one already on the channel (a load that stalled). */
type SpeakOpts = VoiceOpts & { at?: number; reload?: boolean };

/**
 * Start a line from `at` seconds (0 = the top) for reel `who`. Returns the line's id for clock()/carryOn().
 * `refused` gets play()'s rejection (autoplay blocked, unplayable clip) unless a newer line has replaced it.
 */
export function speak(
  who: object,
  url: string,
  o: SpeakOpts,
  refused?: (err: DOMException) => void,
  onInterrupt?: () => void,
  onResumedOutside?: () => void,
): number {
  const a = channel();
  if (!a) return 0;
  const src = playable(url);
  const g = ++gen;
  holder = who;
  interrupted = onInterrupt ?? null;
  resumedOutside = onResumedOutside ?? null;
  pausedByUs = false;
  const same = a.getAttribute("src") === src && !line.failed && !o.reload;
  // Only a clip that has really played counts as started: one whose load never got going (same src, asked again) must
  // still be caught by the reel's "never started" check.
  Object.assign(line, { gen: g, src, started: same && line.started, ended: false, failed: false, duration: same ? line.duration : 0, seekTo: 0 });
  a.muted = o.muted;
  a.defaultPlaybackRate = o.rate;
  if (same) {
    try {
      a.currentTime = o.at ?? 0;
    } catch {}
  } else {
    a.src = src;
    line.seekTo = o.at ?? 0;
  }
  // Loading a new clip resets the rate to the default one, so set it after.
  a.playbackRate = o.rate;
  ours(a);
  a.play()
    .then(markUnlocked)
    .catch((err: DOMException) => {
      notOurs(err);
      if (gen === g && err?.name !== "AbortError") refused?.(err);
    });
  return g;
}

/** Does the channel still carry line `g` of reel `who`? */
export const holds = (who: object, g: number) => holder === who && line.gen === g && g > 0;

/** Carry on with a paused line where it is. False when the channel has moved on (start it again with speak). */
export function carryOn(who: object, g: number, o: VoiceOpts, refused?: (err: DOMException) => void): boolean {
  const a = el;
  if (!a || !holds(who, g) || line.failed || line.ended) return false;
  a.muted = o.muted;
  a.playbackRate = o.rate;
  if (a.paused) {
    pausedByUs = false;
    ours(a);
    a.play()
      .then(markUnlocked)
      .catch((err: DOMException) => {
        notOurs(err);
        if (gen === g && err?.name !== "AbortError") refused?.(err);
      });
  }
  return true;
}

/** Live mute / speed change for the line that's on. */
export function tune(who: object, g: number, o: VoiceOpts) {
  if (!el || !holds(who, g)) return;
  el.muted = o.muted;
  el.playbackRate = o.rate;
}

/** Pause reel `who`'s line if it's the one on the channel. */
export function hush(who: object) {
  if (el && holder === who && !el.paused) {
    pausedByUs = true;
    el.pause();
  }
}

/** Reel `who` is done with the channel (left the screen, unmounted). */
export function release(who: object) {
  if (holder !== who) return;
  pausedByUs = true;
  el?.pause();
  holder = null;
  interrupted = null;
  resumedOutside = null;
}

/**
 * Where line `g` is: seconds into the clip (0 until it has really started - a freshly swapped clip reports stale
 * times on iOS), whether it finished or failed to load, and its real length once known.
 */
export function clock(who: object, g: number) {
  const a = el;
  if (!a || !holds(who, g)) return { live: false, started: false, t: 0, ended: false, failed: false, duration: 0, paused: true };
  const t = line.started ? a.currentTime : 0;
  const ended = line.ended || (line.started && (a.ended || (line.duration > 0 && t >= line.duration - 0.02)));
  return { live: true, started: line.started, t, ended, failed: line.failed, duration: line.duration, paused: a.paused };
}

// ---- Clip cache: each clip fetched once into a blob, keyed by its file path (signed URLs change per request).

type Cached = { blob: string | null; at: number; url: string; state: "queued" | "loading" | "done"; abort?: AbortController };
const cache = new Map<string, Cached>();
const CACHE_MAX = 160;
/** Clips waiting to be fetched: the lines needed next first, the rest a couple at a time behind them. Fetching every
 * clip of every mounted reel at once made the first line wait for the whole batch on a slow connection. */
const queues = { high: [] as string[], low: [] as string[] };
let inflight = 0;
const MAX_INFLIGHT = 2;

const keyOf = (url: string) => url.split("?")[0];
const fetchable = (url: string) => /^https?:|^\//.test(url);

/** Start fetching a clip so its line starts without a network wait. "high": a line this reel needs next. */
export function prefetchClip(url: string, priority: "high" | "low" = "low") {
  if (typeof window === "undefined" || !fetchable(url)) return;
  const k = keyOf(url);
  const hit = cache.get(k);
  if (hit) {
    hit.at = Date.now();
    hit.url = url; // the freshest signed link
    if (priority === "high" && hit.state === "queued" && !queues.high.includes(k)) {
      queues.low = queues.low.filter((x) => x !== k);
      queues.high.push(k);
      pump();
    }
    return;
  }
  cache.set(k, { blob: null, at: Date.now(), url, state: "queued" });
  queues[priority].push(k);
  pump();
  trim();
}

function pump() {
  while (inflight < MAX_INFLIGHT) {
    const high = queues.high.length > 0;
    const k = high ? queues.high.shift() : queues.low.shift();
    if (!k) return;
    const entry = cache.get(k);
    if (!entry || entry.state !== "queued") continue;
    entry.state = "loading";
    inflight++;
    const ac = typeof AbortController !== "undefined" ? new AbortController() : undefined;
    entry.abort = ac;
    // `priority` is a hint (Chromium, Safari 17.2+); other browsers ignore it.
    fetch(entry.url, { mode: "cors", credentials: "omit", signal: ac?.signal, priority: high ? "high" : "low" } as RequestInit)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        if (cache.get(k) !== entry) return;
        entry.blob = URL.createObjectURL(b);
        entry.state = "done";
      })
      .catch(() => {
        // Couldn't fetch it (network, CORS): it plays straight from its URL instead. Let a later reel retry.
        if (cache.get(k) === entry) cache.delete(k);
      })
      .finally(() => {
        inflight--;
        pump();
      });
  }
}

function trim() {
  if (cache.size <= CACHE_MAX) return;
  const playing = el?.getAttribute("src");
  const old = [...cache.entries()].sort((a, b) => a[1].at - b[1].at);
  for (const [k, v] of old) {
    if (cache.size <= CACHE_MAX) break;
    if (v.blob && v.blob === playing) continue;
    if (v.blob) URL.revokeObjectURL(v.blob);
    v.abort?.abort();
    cache.delete(k);
  }
}

/** The fastest source for a clip: its blob when fetched, else the URL itself. */
function playable(url: string) {
  const hit = cache.get(keyOf(url));
  if (hit?.blob) {
    hit.at = Date.now();
    return hit.blob;
  }
  // Not fetched yet: the element streams it now; move its fetch to the front so a retry (or a replay) has it.
  if (hit?.state === "queued") prefetchClip(url, "high");
  return url;
}

/** Same clip, ignoring the signature (a re-signed URL for the same file is the same clip). */
export const clipKey = keyOf;

// ---- One voice at a time across reels: the reel that starts speaking takes the sound, and the reel that had it is
// told to pause (so its play state shows paused, and a tap carries on).
let speaker: (() => void) | null = null;

/** Take the page's sound; `stop` pauses this reel if another one takes it later. */
export function claimSound(stop: () => void) {
  if (speaker && speaker !== stop) speaker();
  speaker = stop;
}

/** This reel has stopped or gone: it no longer holds the sound. */
export function releaseSound(stop: () => void) {
  if (speaker === stop) speaker = null;
}
