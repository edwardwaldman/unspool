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

const SILENT =
  "data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq";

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

/** Set up the channel early (on mount), so the first tap anywhere on the page unlocks it. */
export function prepareVoice() {
  channel();
}

/** Call inside a tap: lets the channel (and the phone's own voice) play later without another tap. */
export function unlockVoice() {
  const a = channel();
  if (!a || unlocked || unlocking) return;
  try {
    if ("speechSynthesis" in window) window.speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(" "), { volume: 0 }));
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
  a.play()
    .then(() => {
      markUnlocked();
      if (gen === g) {
        pausedByUs = true;
        a.pause();
      }
    })
    .catch(() => undefined)
    .finally(() => {
      unlocking = false;
    });
}

export type VoiceOpts = { muted: boolean; rate: number };

/**
 * Start a line from `at` seconds (0 = the top) for reel `who`. Returns the line's id for clock()/carryOn().
 * `refused` gets play()'s rejection (autoplay blocked, unplayable clip) unless a newer line has replaced it.
 */
export function speak(
  who: object,
  url: string,
  o: VoiceOpts & { at?: number },
  refused?: (err: DOMException) => void,
  onInterrupt?: () => void,
): number {
  const a = channel();
  if (!a) return 0;
  const src = playable(url);
  const g = ++gen;
  holder = who;
  interrupted = onInterrupt ?? null;
  pausedByUs = false;
  const same = a.getAttribute("src") === src && !line.failed;
  Object.assign(line, { gen: g, src, started: same, ended: false, failed: false, duration: same ? line.duration : 0, seekTo: 0 });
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
  a.play()
    .then(markUnlocked)
    .catch((err: DOMException) => {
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
    a.play()
      .then(markUnlocked)
      .catch((err: DOMException) => {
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
}

/**
 * Where line `g` is: seconds into the clip (0 until it has really started - a freshly swapped clip reports stale
 * times on iOS), whether it finished or failed to load, and its real length once known.
 */
export function clock(who: object, g: number) {
  const a = el;
  if (!a || !holds(who, g)) return { live: false, started: false, t: 0, ended: false, failed: false, duration: 0 };
  const t = line.started ? a.currentTime : 0;
  const ended = line.ended || (line.started && (a.ended || (line.duration > 0 && t >= line.duration - 0.02)));
  return { live: true, started: line.started, t, ended, failed: line.failed, duration: line.duration };
}

// ---- Clip cache: each clip fetched once into a blob, keyed by its file path (signed URLs change per request).

type Cached = { blob: string | null; at: number };
const cache = new Map<string, Cached>();
const CACHE_MAX = 160;

const keyOf = (url: string) => url.split("?")[0];
const fetchable = (url: string) => /^https?:|^\//.test(url);

/** Start fetching a clip so its line starts without a network wait. */
export function prefetchClip(url: string) {
  if (typeof window === "undefined" || !fetchable(url)) return;
  const k = keyOf(url);
  const hit = cache.get(k);
  if (hit) {
    hit.at = Date.now();
    return;
  }
  const entry: Cached = { blob: null, at: Date.now() };
  cache.set(k, entry);
  fetch(url, { mode: "cors", credentials: "omit" })
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    .then((b) => {
      if (cache.get(k) === entry) entry.blob = URL.createObjectURL(b);
    })
    .catch(() => {
      // Couldn't fetch it (network, CORS): it plays straight from its URL instead. Let a later reel retry.
      if (cache.get(k) === entry) cache.delete(k);
    });
  trim();
}

function trim() {
  if (cache.size <= CACHE_MAX) return;
  const playing = el?.getAttribute("src");
  const old = [...cache.entries()].sort((a, b) => a[1].at - b[1].at);
  for (const [k, v] of old) {
    if (cache.size <= CACHE_MAX) break;
    if (v.blob && v.blob === playing) continue;
    if (v.blob) URL.revokeObjectURL(v.blob);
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
