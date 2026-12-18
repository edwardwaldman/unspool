"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildSegments, type Segment } from "@/lib/segments";
import type { ReelScript } from "@/lib/schema";
import type { SegmentAudioDTO } from "@/lib/spool-types";
import type { VideoTimeline } from "@/lib/video/types";
import { QUIZ_WAIT_MS, quizEventDetail, quizStep, quizWaitPlan, quizWaitSeconds, type QuizOutcome } from "@/lib/quiz-wait";
import { estimateDuration, estimateWordFractions, splitWords } from "@/lib/timing";
import { playbackSession, unlockReelAudio } from "./audio-session";
import {
  carryOn,
  claimSound,
  clipKey,
  clock,
  hush,
  prefetchClip,
  prepareVoice,
  probeAutoplay,
  release,
  releaseSound,
  speak,
  speechReady,
  tune,
  unlockVoice,
  voiceUnlocked,
} from "./voice";
import { getPrefs, rateOf, setPrefs, usePrefs } from "./prefs";
import { awaitLine, holdBeforeNext } from "./stream-wait";
import { track } from "../analytics/track";

/**
 * How long the quiz waits for a tap before revealing the answer (1.5 s since the owner asked for a shorter quiz, Dec 13),
 * how long a recording's quiz shows before its right answer is picked, and the switch quiz_wait_seconds that makes the
 * wait longer and calm: src/lib/quiz-wait.ts.
 */
export { QUIZ_WAIT_MS };
/** Seconds of a clip kept before its first word (voice clips open with ~0.2-0.4 s of silence). */
const LEAD = 0.06;
/** Seconds after the last word's (estimated) end before the next line starts: a natural breath, not a second of air. */
const GAP = 0.16;
/** A line that was asked to start and still hasn't: try loading it again, then carry on without its voice. */
const RETRY_MS = 2500;
const GIVE_UP_MS = 5000;
/** A line that started and stopped moving: try once to carry on, then show it paused (a tap restarts it). */
const STALL_RETRY_MS = 3000;
const STALL_STOP_MS = 8000;
/** How long the voice may be late before the reel shows that it's loading. */
const BUFFER_CUE_MS = 600;
/** After a quiz answer, the explanation waits this long so the right / wrong sound lands first, on its own (with the
 * clip's own start-up it's heard about half a second after the tap). */
const EXPLAIN_DELAY_MS = 450;
/**
 * While only the clock moves (a line playing on, a hold for a late line), the reel's state is handed to React at most
 * this often (ms), about 30 times a second: every frame re-rendered the whole reel (picture, captions, buttons), ~25 ms
 * a frame on a phone, so the reel itself ran at 20 frames a second or less. Anything else that changes (the beat, play
 * or pause, the quiz) is handed over at once, and a frame where nothing changed is never handed over. Not capped yet:
 * the quiz countdown, whose frame-loop branch still calls render() without `frame` (every frame of the short wait).
 */
const FRAME_MS = 30;
/** The snapshot fields that move every frame while the reel plays. */
const CLOCK_FIELDS = new Set(["t", "duration", "progress", "total", "elapsed", "quizWaitLeft"]);
/** Whether two snapshots differ, in the clock too (`clock`) or only in the rest. */
function differs<S extends object>(a: S, b: S, clock: boolean) {
  return (Object.keys(a) as (keyof S & string)[]).some((k) => (clock || !CLOCK_FIELDS.has(k)) && !Object.is(a[k], b[k]));
}
/**
 * Whether a new snapshot is handed to React: never when nothing changed; at once when anything but the clock changed,
 * or for a call from outside the frame loop; from the frame loop (`frame`), a change to the clock alone only once
 * FRAME_MS have passed since the last one (`sinceLast`, ms).
 */
export function shouldPublish<S extends object>(next: S, last: S | null, sinceLast: number, frame: boolean) {
  if (!last) return true;
  if (!differs(next, last, true)) return false;
  return !frame || differs(next, last, false) || sinceLast >= FRAME_MS;
}

/**
 * The quiz after a jump to segment `seg` (the question is segment `quizAt`, -1 for none). Back to or before the
 * question: asked again. Past a question that was never answered: passed over (the answer shown, nothing picked), as
 * when its wait runs out; left open, the explanation read the answer out while the card still took a tap, and that tap
 * was recorded as the first answer. An answered quiz stays as it was.
 */
export function quizAfterSeek(quiz: QuizState, seg: number, quizAt: number): QuizState {
  if (quizAt < 0 || seg <= quizAt) return { selected: null, revealed: false, waiting: false };
  return quiz.revealed ? quiz : { selected: null, revealed: true, waiting: false };
}

declare global {
  interface Window {
    /** Recording only: when each segment started (performance.now ms), for the recorder's audio track. */
    __reelMarks?: { seg: number; key: string; at: number }[];
  }
}
function recordMark(seg: number, key: string) {
  (window.__reelMarks ??= []).push({ seg, key, at: performance.now() });
}

export type QuizState = {
  selected: number | null;
  revealed: boolean;
  waiting: boolean;
  /**
   * Switch quiz_wait_seconds on (src/lib/quiz-wait.ts): the card waits `ms` for a tap under a calm ring and offers
   * "Show answer" (`show`). Absent with the switch off, in recordings and in silent previews: the card as before.
   */
  wait?: { ms: number; show: () => void };
  /** The answer was shown with nothing picked: by the "Show answer" tap, or when the wait ran out. */
  shown?: "tap" | "timer";
};

// The quiz wait switch (GET /api/quiz-wait, read from app_settings at most once a minute), asked once per page load: 0
// (the quiz as before) until it answers, and for good if it can't.
let quizWaitS = 0;
let quizWaitAsked = false;
const quizWaitSubs = new Set<() => void>();
function subscribeQuizWait(cb: () => void) {
  quizWaitSubs.add(cb);
  if (!quizWaitAsked && typeof window !== "undefined") {
    quizWaitAsked = true;
    fetch("/api/quiz-wait")
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { seconds?: unknown } | null) => {
        const s = quizWaitSeconds(b?.seconds);
        if (!s) return;
        quizWaitS = s;
        for (const f of quizWaitSubs) f();
      })
      .catch(() => undefined);
  }
  return () => {
    quizWaitSubs.delete(cb);
  };
}
const noSubscribe = () => () => undefined;

/** What a tap on the reel means, decided when the finger lands (it runs a beat later, after the double-tap window). */
export type TapIntent = "play" | "pause" | "replay";

export type Playback = {
  segments: Segment[];
  seg: number;
  segment: Segment;
  /** Seconds into the current segment. */
  t: number;
  duration: number;
  /** Word start fractions for the current segment. */
  words: number[];
  /** 0..1 through the whole reel. */
  progress: number;
  /** Seconds in the whole reel (current best estimate) and seconds played so far. */
  total: number;
  elapsed: number;
  playing: boolean;
  ended: boolean;
  /** The phone blocked starting with sound: waiting for a tap (which starts it with sound). */
  blocked: boolean;
  /** Playing, but the voice is late (loading, or stalled): show a small loading cue. */
  buffering: boolean;
  /** This segment's voice hasn't started yet: no caption word is being said. */
  lineWaiting: boolean;
  /** The reel has no voiceover clips at all (yet). */
  voiceless: boolean;
  /** The phone's own voice reads this reel (the person turned it on). */
  deviceVoice: boolean;
  quiz: QuizState;
  quizWaitLeft: number;
  /** A tap on the reel (or the play gate): starts a blocked reel with sound, else pauses or plays. */
  toggle: () => void;
  /** Play or pause, doing nothing when it already is (safe to call late, twice, or from a timer). */
  setPlaying: (want: boolean) => void;
  /** What a tap now would mean (read at tap time; applied after the double-tap window). */
  tapIntent: () => TapIntent;
  /** Call from a tap (e.g. unmute): unlocks every clip on phones and resumes the current one where it is. */
  resume: () => void;
  replay: () => void;
  /** Jump to this fraction (0–1) of the reel, from the start of the part it lands in. */
  seek: (fraction: number) => void;
  answer: (i: number) => void;
  /** Playing a rendered MP4: attach this ref to the <video>; the clock follows it. */
  videoMode: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** The video has captions burned in (hide the caption overlay). */
  burnedCaptions: boolean;
};

type Snapshot = {
  seg: number;
  t: number;
  duration: number;
  progress: number;
  total: number;
  elapsed: number;
  playing: boolean;
  ended: boolean;
  blocked: boolean;
  buffering: boolean;
  lineWaiting: boolean;
  quiz: QuizState;
  quizWaitLeft: number;
  /** The wait the quiz countdown runs for (fixed once it starts). */
  quizWaitMs: number;
};

type Engine = {
  seg: number;
  t: number;
  playing: boolean;
  ended: boolean;
  last: number;
  quiz: QuizState;
  waitingSince: number;
  /** How long this quiz waits for an answer, fixed when its countdown starts (QUIZ_WAIT_MS, or the switch's wait). */
  waitMs: number;
  speaking: boolean;
  speechDone: boolean;
  durations: number[];
  /** When the reel was paused (0 while playing): the quiz countdown doesn't run while paused. */
  pausedAt: number;
  /** A phone refused to start the clip (no tap yet): hold at the start until the user taps. */
  blocked: boolean;
  /** The voice is late (see BUFFER_CUE_MS) / this segment's line hasn't started yet. */
  buffering: boolean;
  lineWaiting: boolean;
  /** This segment's line was already loaded again once (stalled or failed). */
  retried: boolean;
  /** The stall check for a started line: the last clip time seen, when it last moved, whether it was nudged. */
  lastClipT: number;
  movedAt: number;
  nudged: boolean;
  /** This line's start has been timed (for `lag`). */
  timed: boolean;
  /** The quiz was just answered: the explanation (this segment) starts at `explainAt`, after the answer's sound. */
  explain: number;
  explainAt: number;
  /**
   * Streaming reels: the segment whose voice is on its way (its line starts the moment it lands), or -1; since when the
   * reel has been holding for a pending line (0: not holding); a segment whose wait already ran out at the end of the
   * line before it (it isn't waited for twice).
   */
  awaiting: number;
  holdSince: number;
  waited: number;
};

function freshEngine(durations: number[]): Engine {
  return {
    seg: 0,
    t: 0,
    playing: false,
    ended: false,
    last: 0,
    quiz: { selected: null, revealed: false, waiting: false },
    waitingSince: 0,
    waitMs: QUIZ_WAIT_MS,
    speaking: false,
    speechDone: false,
    durations,
    pausedAt: 0,
    blocked: false,
    buffering: false,
    lineWaiting: false,
    retried: false,
    lastClipT: -1,
    movedAt: 0,
    nudged: false,
    timed: false,
    explain: -1,
    explainAt: 0,
    awaiting: -1,
    holdSince: 0,
    waited: -1,
  };
}

/** Phones and tablets (iOS Safari blocks even muted <audio> autoplay, and each clip until it is unlocked). */
function touchDevice() {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
}

function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

const hidden = () => typeof document !== "undefined" && document.hidden;

/** Inside a tap: unlock the voice channel and the music / effects engine, so all of it may play from now on. */
function unlockAll() {
  unlockVoice();
  unlockReelAudio();
}

/**
 * The part of a clip that has speech in it, in clip seconds: from just before the first word to a breath after the
 * last one. TTS clips carry ~0.2-0.4 s of silence at the start and ~0.5 s at the end, and playing all of it put a
 * second of dead air between every two lines. Only clips with real word timings get a window (estimated timings say
 * nothing about where the speech is). The last word's end isn't known (only word starts are), so it's estimated from
 * this clip's own pace, generously.
 */
type SpeechWin = { start: number; end: number; /** Where the last word is said (no breath after it). */ said: number };
function speechWindow(speech: string, a: SegmentAudioDTO | undefined): SpeechWin | null {
  if (!a?.url || !(a.duration > 0)) return null;
  const list = splitWords(speech);
  const w = a.words;
  if (!w || w.length !== list.length || list.length < 3) return null;
  const est = estimateWordFractions(speech);
  if (w.every((f, i) => Math.abs(f - est[i]) < 1e-4)) return null;
  const D = a.duration;
  const first = w[0] * D;
  const lastStart = w[w.length - 1] * D;
  if (!(lastStart > first)) return null;
  // Seconds per letter (plus a little per word) from the words not followed by a pause, so commas and full stops
  // inside the line don't stretch the estimate; the median, so one odd word doesn't either.
  const units = (x: string) => x.replace(/[^\p{L}\p{N}]/gu, "").length + 2;
  const rates = list.slice(0, -1).flatMap((x, i) => (/[.,;:!?…—–-]["')\]]*$/.test(x) ? [] : [((w[i + 1] - w[i]) * D) / units(x)])).sort((x, y) => x - y);
  const perUnit = rates.length ? rates[Math.floor(rates.length / 2)] : (lastStart - first) / (list.slice(0, -1).reduce((n, x) => n + units(x), 0) || 1);
  // At least 0.6 s for the last word: when a clip's word timings come out evenly spaced (seen on the quiz answer,
  // Dec 13) the pace reads too fast and a 0.3 s floor cut the last word off mid-way.
  const lastLen = Math.min(1.6, Math.max(0.6, perUnit * units(list[list.length - 1]) * 1.4));
  const start = Math.max(0, first - LEAD);
  const end = Math.min(D, lastStart + lastLen + GAP);
  const said = Math.min(end, lastStart + lastLen / 1.3);
  return end - start > 0.5 ? { start, end, said } : null;
}

// Stopwords (and letters) that tell the common reel languages apart, for the phone voice's language.
const LANGS: [string, string, RegExp | null][] = [
  ["en", "the and is are of to in it you that this with for what how why", null],
  ["es", "el la los las de que y en un una es por para con no se del lo como", /[ñ¿¡]/],
  ["fr", "le la les des et est un une que dans pour pas qui sur du ce au", /[èêœ]/],
  ["de", "der die das und ist nicht ein eine zu den mit sich auf dem auch", /[ß]/],
  ["it", "il lo la gli le di che e un una per non sono con del della", null],
  ["pt", "o a os as de que e um uma não para com do da em os", /[ãõ]/],
  ["sk", "a je to na sa v že ako sú pre ktoré alebo aj nie sme", /[ľĺŕôä]/],
  ["cs", "a je to na se v že jako jsou pro které nebo i ne jsme", /[řůě]/],
  ["pl", "i w się na nie że to jest z do jak są czy", /[łąęśźżń]/],
  ["nl", "de het een en is van dat niet op te zijn met", null],
].map(([k, w, re]) => [k as string, ` ${w} `, re as RegExp | null]);
/** The reel's language as a BCP-47 tag, or undefined when unsure (the phone then uses its own language). */
function guessLang(text: string): string | undefined {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length < 6) return undefined;
  const scores = LANGS.map(([k, list, re]) => {
    let n = words.filter((x) => list.includes(` ${x} `)).length;
    if (re) n += (text.toLowerCase().match(new RegExp(re.source, "gu"))?.length ?? 0) * 2;
    return [k, n] as const;
  }).sort((a, b) => b[1] - a[1]);
  const [best, second] = scores;
  return best[1] >= Math.max(3, words.length * 0.06) && best[1] >= second[1] * 1.3 ? best[0] : undefined;
}
function pickVoice(lang: string | undefined): SpeechSynthesisVoice | null {
  if (!lang || !canSpeak()) return null;
  // WebKit may hand back no voices (privacy): u.lang alone still picks the right language then.
  const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
  return all.find((v) => v.default) ?? all.find((v) => v.localService) ?? all[0] ?? null;
}

/**
 * Drives one reel: plays each segment's voiceover clip in order (or a silent clock / device voice when
 * there's no audio), pauses for the quiz answer, and reports timing for captions and visuals.
 *
 * Video mode (a rendered MP4 with its timeline): one <video> carries picture + voice, so the clock is
 * the video's currentTime. Segments are located on the timeline; the quiz holds the video paused at the
 * end of the question and seeks to the explanation once answered (or after the wait).
 *
 * Play and pause go through two idempotent steps (playNow / pauseNow). Taps, the sheet hold, the page going to the
 * background, the lock screen and other reels all ask for a state, never flip it blindly: a late or doubled request
 * (a tap's delayed action landing after a swipe or a sheet) used to invert the reel ("spamming pause breaks it").
 */
export function usePlayback(opts: {
  script: ReelScript;
  audio: Record<string, SegmentAudioDTO> | undefined;
  active: boolean;
  onEnded?: () => void;
  /** Background/preview mode: never plays sound, restarts at the end. */
  silent?: boolean;
  /** A rendered MP4 of this reel and where each segment sits in it. */
  video?: { url: string; timeline: VideoTimeline };
  /** Pause where it is (a sheet is open over the reel) without restarting it, unlike `active`. */
  hold?: boolean;
  /**
   * Recording to a video file (the download recorder): no sound in the page, the clock runs on the clip lengths
   * the voiceover really has, the quiz answers itself (correctly) after a beat, and where each segment starts is
   * written to `window.__reelMarks` so the recorder can lay the voiceover under the frames.
   */
  record?: boolean;
  /** The rendered video failed to load or play: the caller falls back to the animated reel. */
  onVideoError?: () => void;
  /** Start the first time it plays at this segment (the page was reloaded part-way through the reel). */
  resumeSeg?: number;
}): Playback {
  const { script, active, silent, hold, record } = opts;
  // The spool page polls while later reels are still being made, and every poll hands over a new audio object with
  // the same clips. Keep the previous one while its clips are unchanged, so the reel doesn't drop and reload every
  // clip mid-play every few seconds (that tore playback apart and let voices overlap).
  // Signed URLs carry a fresh token on every poll, so compare the files they point at, not the full URLs.
  const audioSig = silent || !opts.audio ? "" : JSON.stringify(Object.entries(opts.audio).map(([k, v]) => [k, v.url ? clipKey(v.url) : ""]).sort());
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the clips themselves, not the object's identity
  const audio = useMemo(() => (silent ? undefined : opts.audio), [audioSig, silent]);
  // The phone's own voice only for a reel that has no voiceover at all, never for one clip that's missing or still
  // arriving (it started reading over the real voice on a brand-new reel whose clips landed a moment later).
  const voiceless = !audio || Object.values(audio).every((a) => !a?.url);
  const prefs = usePrefs();
  // The quiz wait switch: never for silent previews or recordings (whose quiz keeps its own timing).
  const waitAsk = !silent && !record;
  const waitSeconds = useSyncExternalStore(waitAsk ? subscribeQuizWait : noSubscribe, () => (waitAsk ? quizWaitS : 0), () => 0);
  const waitPlan = useMemo(() => quizWaitPlan({ seconds: waitSeconds, record, silent }), [waitSeconds, record, silent]);
  const waitPlanRef = useRef(waitPlan);
  useLayoutEffect(() => {
    waitPlanRef.current = waitPlan;
  }, [waitPlan]);
  // Keyed on the script's content: a refetch that hands over an equal script as a new object must not restart the
  // reel (every poll did, while the rest of the document was still being made).
  const scriptSig = useMemo(() => JSON.stringify(script), [script]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the script's content, not the object's identity
  const segments = useMemo(() => buildSegments(script), [scriptSig]);
  const lang = useMemo(() => guessLang(segments.map((s) => s.speech).join(" ")), [segments]);
  const timeline = opts.video?.timeline;
  // Keyed on the timeline's content, like the script and the clips: All spools hands over every reel as a new object on
  // each refetch, and a new timeline object started a rendered video over from its first beat every time.
  const timelineSig = timeline ? JSON.stringify(timeline) : "";
  // Per-segment [start, duration] in the video, or null when there's no usable video timeline.
  const vt = useMemo(() => {
    if (!timeline) return null;
    const byKey = new Map(timeline.segments.map((s) => [s.key, s]));
    if (!segments.every((s) => byKey.has(s.key))) return null;
    return {
      start: segments.map((s) => byKey.get(s.key)!.start),
      dur: segments.map((s) => Math.max(0.05, byKey.get(s.key)!.duration)),
      total: timeline.duration,
      captions: timeline.captions,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the timeline's content, not the object's identity
  }, [segments, timelineSig]);
  const videoMode = vt !== null;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const initialDurations = useMemo(
    () => vt?.dur ?? segments.map((s) => audio?.[s.key]?.duration ?? estimateDuration(s.speech)),
    [segments, audio, vt],
  );
  const wordsFor = useCallback(
    (i: number) => {
      const s = segments[i];
      const w = audio?.[s.key]?.words;
      return w && w.length === s.speech.split(/\s+/).filter(Boolean).length ? w : estimateWordFractions(s.speech);
    },
    [segments, audio],
  );
  /** Each segment's clip URL (null: no clip, or it failed - that segment runs on the silent clock). */
  const clips = useRef<(string | null)[]>([]);
  /** Streaming reels (stream_reel_one): segments whose voice is still on its way (the reel holds for it briefly). */
  const pending = useRef<boolean[]>([]);
  // Each segment's speech window (record mode keeps whole clips: the recorder lays them at each segment's mark).
  const windowsMemo = useMemo(() => segments.map((s) => (record || vt ? null : speechWindow(s.speech, audio?.[s.key]))), [segments, audio, record, vt]);
  const windows = useRef(windowsMemo);
  useEffect(() => {
    windows.current = windowsMemo;
  }, [windowsMemo]);
  /** Where segment i's line starts (clip seconds). */
  const startOf = useCallback((i: number) => (clips.current[i] ? (windows.current[i]?.start ?? 0) : 0), []);

  const engine = useRef<Engine>(freshEngine(initialDurations));
  /** This reel, as the voice channel knows it (the page has one voice channel, shared by every reel). */
  const [me] = useState(() => ({}));
  /** The id of the line this reel last started on the channel, which segment it is, and when it was asked to start. */
  const line = useRef(0);
  const lineSeg = useRef(-1);
  const lineAskedAt = useRef(0);
  /** How long this device takes from asking for a line to hearing it (seconds, a running average). */
  const lag = useRef(0);
  /** The phone voice's current utterance (older ones' events are ignored). */
  const utter = useRef(0);
  // Updated before any timer or event can see the new value (a passive effect could run after a tap's timer).
  const activeRef = useRef(active);
  const holdRef = useRef(Boolean(hold));
  useLayoutEffect(() => {
    activeRef.current = active;
    holdRef.current = Boolean(hold);
  }, [active, hold]);
  /** Paused because the page went to the background / a sheet opened: resume when it's back / closed. */
  const hiddenHeld = useRef(false);
  const held = useRef(false);
  const onVideoErrorRef = useRef(opts.onVideoError);
  useEffect(() => {
    onVideoErrorRef.current = opts.onVideoError;
  }, [opts.onVideoError]);
  const onEndedRef = useRef(opts.onEnded);
  useEffect(() => {
    onEndedRef.current = opts.onEnded;
  }, [opts.onEnded]);
  const resumeRef = useRef(opts.resumeSeg);

  // The engine lives in a ref (mutated by the frame loop); each tick publishes an immutable snapshot for render.
  const snapshot = useCallback((): Snapshot => {
    const e = engine.current;
    const total = e.durations.reduce((a, b) => a + b, 0) || 1;
    const before = e.durations.slice(0, e.seg).reduce((a, b) => a + b, 0);
    return {
      seg: e.seg,
      t: e.t,
      duration: e.durations[e.seg] ?? 1,
      progress: e.ended ? 1 : Math.min(1, (before + e.t) / total),
      total,
      elapsed: e.ended ? total : Math.min(total, before + e.t),
      playing: e.playing,
      ended: e.ended,
      blocked: e.blocked,
      buffering: e.playing && e.buffering,
      lineWaiting: e.lineWaiting,
      quiz: e.quiz,
      quizWaitLeft: e.quiz.waiting ? Math.max(0, 1 - (performance.now() - e.waitingSince) / e.waitMs) : 1,
      quizWaitMs: e.quiz.waiting ? e.waitMs : waitPlanRef.current.ms,
    };
  }, []);
  const [snap, setSnap] = useState<Snapshot>(() => ({
    seg: 0,
    t: 0,
    duration: initialDurations[0] ?? 1,
    progress: 0,
    total: initialDurations.reduce((a, b) => a + b, 0) || 1,
    elapsed: 0,
    playing: false,
    ended: false,
    blocked: false,
    buffering: false,
    lineWaiting: false,
    quiz: { selected: null, revealed: false, waiting: false },
    quizWaitLeft: 1,
    quizWaitMs: QUIZ_WAIT_MS,
  }));
  /** The lock screen / Control Center shows the active reel's real state. */
  const syncSession = useCallback(() => {
    if (silent || record || !activeRef.current || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = engine.current.playing ? "playing" : "paused";
    } catch {}
  }, [silent, record]);
  /** The snapshot last handed to React, and when (performance.now ms). */
  const shown = useRef<{ snap: Snapshot | null; at: number }>({ snap: null, at: 0 });
  /**
   * Hand the engine's state to React. `frame`: from the frame loop, where a change to the clock alone waits FRAME_MS.
   * Never held back while recording: the recorder steps its own clock and captures every frame it asks for.
   */
  const render = useCallback(
    (frame = false) => {
      const next = snapshot();
      const now = performance.now();
      if (!shouldPublish(next, shown.current.snap, now - shown.current.at, frame && !record)) return;
      shown.current = { snap: next, at: now };
      setSnap(next);
    },
    [snapshot, record],
  );

  // The engine starts over only when the reel itself changes (a new script). A change to its audio (a poll with
  // re-signed links, a voice repair landing) used to reset it mid-play without restarting it: a frozen, silent reel.
  const initialRef = useRef(initialDurations);
  useEffect(() => {
    initialRef.current = initialDurations;
  }, [initialDurations]);
  useEffect(() => {
    engine.current = freshEngine([...initialRef.current]);
    prepareVoice();
    return () => release(me);
  }, [segments, me]);
  // Each segment's clip, always from the latest links (the first ones expire after a few hours). The reel on screen
  // fetches the line it starts on and the next one first, then the rest in order; a neighbour only its first line
  // (fetching every clip of every mounted reel at once made the first line wait for all of them on a slow link).
  const latestAudio = opts.audio;
  useEffect(() => {
    const urls = segments.map((s) => (videoMode || record || silent ? null : (latestAudio?.[s.key]?.url ?? null)));
    pending.current = segments.map((s, i) => !urls[i] && !videoMode && !record && !silent && latestAudio?.[s.key]?.pending === true);
    // Clips that land while the reel plays (a streaming reel's lines): the line it's on and the next are fetched first.
    const e0 = engine.current;
    const first = active ? (e0.playing ? e0.seg : (resumeRef.current ?? 0)) : 0;
    urls.forEach((u, i) => {
      if (!u) return;
      if (active) prefetchClip(u, i === first || i === first + 1 ? "high" : "low");
      else if (i === 0) prefetchClip(u, "low");
    });
    clips.current = urls;
    // Better length estimates for the segments still to come (the one playing keeps its own clock).
    const e = engine.current;
    initialDurations.forEach((d, i) => {
      if (!e.playing || i > e.seg) e.durations[i] = d;
    });
  }, [segments, latestAudio, initialDurations, videoMode, record, silent, active]);

  /** A phone refused to start sound without a tap: stop the clock at the start and wait for one. */
  const block = useCallback(() => {
    const e = engine.current;
    if (!e.playing) return;
    e.playing = false;
    e.blocked = true;
    e.buffering = false;
    render();
    syncSession();
  }, [render, syncSession]);

  const stopSpeech = useCallback(() => {
    const e = engine.current;
    if (e.speaking && canSpeak()) {
      utter.current++;
      window.speechSynthesis.cancel();
    }
    e.speaking = false;
  }, []);

  const stopAll = useCallback(() => {
    hush(me);
    const v = videoRef.current;
    if (v && !v.paused) v.pause();
    stopSpeech();
  }, [me, stopSpeech]);

  // Another reel started speaking: pause this one (shows as paused; a tap carries on).
  const yieldSound = useCallback(() => {
    const e = engine.current;
    if (!e.playing) return;
    stopAll();
    e.playing = false;
    e.pausedAt = performance.now();
    render();
  }, [stopAll, render]);

  /** Something outside the page paused the line (AirPods, lock screen, a call): show the reel paused, a tap carries on. */
  const interrupt = useCallback(() => {
    const e = engine.current;
    if (!e.playing) return;
    e.playing = false;
    e.pausedAt = performance.now();
    e.buffering = false;
    render();
    syncSession();
  }, [render, syncSession]);

  /**
   * Something outside the page started the line again (the end of a call or Siri, a headphone or lock-screen play):
   * show the reel playing so captions, picture and music follow the voice - or, where it mustn't play, stop it again.
   */
  const resumedOutside = useCallback(() => {
    const e = engine.current;
    if (e.playing) return;
    if (!activeRef.current || e.ended || e.blocked || e.quiz.waiting || holdRef.current) return hush(me);
    if (hidden()) {
      hush(me);
      hiddenHeld.current = true;
      return;
    }
    e.playing = true;
    e.pausedAt = 0;
    e.last = 0;
    e.movedAt = performance.now();
    render();
    syncSession();
  }, [me, render, syncSession]);

  /** What to do when the channel refuses to start segment i's line. */
  const refusedFor = useCallback(
    (i: number) => (err: DOMException) => {
      // Phones: don't fall back to muted (iOS blocks that too, and the reel froze, then played muted on the first
      // tap); wait for a tap, which starts it with sound.
      if (err?.name === "NotAllowedError" && touchDevice()) return block();
      if (err?.name === "NotAllowedError") {
        // Autoplay with sound blocked: keep playing muted, show the unmute hint.
        setPrefs({ muted: true, autoMuted: true });
        // Refused even muted (some browsers): wait for a tap, like a phone does, instead of freezing at 0:00.
        carryOn(me, line.current, { muted: true, rate: rateOf(getPrefs()) }, (again) => again?.name === "NotAllowedError" && block());
      } else if (err?.name === "NotSupportedError" && engine.current.seg === i) {
        // Unplayable clip: this segment runs on the silent clock.
        clips.current[i] = null;
      }
    },
    [block, me],
  );

  /** Speak line `url` of segment i from clip second `at` on the channel. */
  const sayLine = useCallback(
    (i: number, url: string, at: number, reload = false) => {
      const p = getPrefs();
      line.current = speak(me, url, { muted: silent || p.muted, rate: rateOf(p), at, reload }, refusedFor(i), interrupt, resumedOutside);
      lineSeg.current = i;
      lineAskedAt.current = performance.now();
    },
    [me, silent, refusedFor, interrupt, resumedOutside],
  );

  /** The phone voice, only when the person turned it on and the reel has no clips at all. */
  const deviceVoiceOn = !silent && !record && !vt && voiceless && prefs.deviceVoice && canSpeak();
  const wantsDeviceVoice = useCallback(() => {
    const p = getPrefs();
    return !silent && !record && !vt && voiceless && p.deviceVoice && !p.muted && canSpeak();
  }, [silent, record, vt, voiceless]);

  /** Read segment i with the phone's voice from where the reel is (pausing cancels; resuming reads the rest again). */
  const speakDevice = useCallback(
    (i: number, from: number) => {
      const e = engine.current;
      const list = splitWords(segments[i].speech);
      const fr = estimateWordFractions(segments[i].speech);
      const dur = e.durations[i] || 1;
      let k = 0;
      if (from > 0.05) while (k < list.length - 1 && fr[k + 1] * dur <= from) k++;
      const u = new SpeechSynthesisUtterance(list.slice(k).join(" "));
      // Its natural pace at 1x (it used to run 8% fast), in the reel's own language with a matching voice.
      u.rate = rateOf(getPrefs());
      if (lang) u.lang = lang;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      const id = ++utter.current;
      const done = () => {
        if (utter.current === id && engine.current.seg === i) engine.current.speechDone = true;
      };
      u.onend = done;
      // cancel() (a pause, the next line) fires these on the old utterance: not a failure of the new one.
      u.onerror = (ev) => {
        if (ev.error !== "canceled" && ev.error !== "interrupted") done();
      };
      e.speaking = true;
      e.speechDone = false;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    },
    [segments, lang],
  );

  const playClip = useCallback(
    (i: number) => {
      const url = clips.current[i];
      const p = getPrefs();
      // Only one reel talks at a time (silent loops and recordings don't count).
      if (!silent && !record) {
        claimSound(yieldSound);
        playbackSession();
      }
      if (vt) {
        // Video mode: seek to the segment and play (picture and voice come from the same element).
        const v = videoRef.current;
        if (!v) return;
        v.currentTime = vt.start[i];
        v.muted = silent || p.muted;
        v.playbackRate = rateOf(p);
        v.play().catch((err: DOMException) => {
          if (err?.name === "NotAllowedError" && touchDevice()) return block();
          if (err?.name === "NotAllowedError" && !v.muted) {
            setPrefs({ muted: true, autoMuted: true });
            v.muted = true;
            v.play().catch(() => undefined);
          } else if (err?.name !== "NotAllowedError" && err?.name !== "AbortError") onVideoErrorRef.current?.();
        });
        return;
      }
      if (url) return sayLine(i, url, startOf(i));
      if (wantsDeviceVoice()) {
        // iOS drops speech that wasn't started inside a tap, silently: wait for the tap instead of "playing" mute.
        if (touchDevice() && !speechReady()) return block();
        speakDevice(i, 0);
      }
    },
    [silent, record, vt, block, yieldSound, sayLine, startOf, wantsDeviceVoice, speakDevice],
  );

  const startSeg = useCallback(
    (i: number) => {
      stopAll();
      const e = engine.current;
      e.seg = i;
      e.t = startOf(i);
      e.speechDone = false;
      e.retried = false;
      e.nudged = false;
      e.timed = false;
      e.lastClipT = -1;
      e.movedAt = performance.now();
      e.buffering = false;
      e.lineWaiting = Boolean(clips.current[i]);
      // Streaming: this line's voice is on its way. Hold here and start it the moment it lands (unless the reel already
      // waited for it at the end of the line before).
      e.awaiting = !clips.current[i] && pending.current[i] && e.waited !== i ? i : -1;
      e.holdSince = e.awaiting >= 0 ? performance.now() : 0;
      e.waited = -1;
      if (e.awaiting >= 0) e.lineWaiting = true;
      lineSeg.current = -1;
      if (record) recordMark(i, segments[i].key);
      if (e.playing) playClip(i);
      render();
    },
    [playClip, render, stopAll, record, segments, startOf],
  );

  const finishSeg = useCallback(() => {
    const e = engine.current;
    const s = segments[e.seg];
    if (s.kind === "quiz" && !e.quiz.revealed) {
      if (!e.quiz.waiting) {
        e.quiz = { ...e.quiz, waiting: true };
        e.waitingSince = performance.now();
        e.waitMs = waitPlanRef.current.ms;
        e.buffering = false;
        e.lineWaiting = false;
      }
      return;
    }
    if (e.seg + 1 >= segments.length) {
      if (silent) {
        e.quiz = { selected: null, revealed: false, waiting: false };
        startSeg(0);
        return;
      }
      stopAll();
      e.ended = true;
      e.playing = false;
      e.buffering = false;
      e.lineWaiting = false;
      e.t = e.durations[e.seg];
      render();
      syncSession();
      onEndedRef.current?.();
      return;
    }
    startSeg(e.seg + 1);
  }, [render, segments, silent, startSeg, stopAll, syncSession]);

  /** Carry on with the current segment's line from where the reel is (restarting it there if the channel moved on). */
  const carryOnLine = useCallback(() => {
    const e = engine.current;
    const url = clips.current[e.seg];
    // The line has said its part (the quiz is waiting for an answer, or the segment is about to move on): nothing
    // to carry on. Restarting it re-read the whole question over the countdown.
    // Nor while an answer's sound plays before the explanation (that would resume the question's voice).
    if (!url || e.quiz.waiting || e.ended || e.explain >= 0 || !activeRef.current) return;
    if (lineSeg.current === e.seg) {
      const c = clock(me, line.current);
      if (c.live && c.ended) return;
    }
    const o = { muted: silent || getPrefs().muted, rate: rateOf(getPrefs()) };
    if (!silent && !record) claimSound(yieldSound);
    e.movedAt = performance.now();
    e.lastClipT = -1;
    if (lineSeg.current === e.seg) {
      const c = clock(me, line.current);
      // A line that never started keeps its first ask time, so a load that stalls is still caught (each resume tap
      // used to push the check further out).
      if (c.started) lineAskedAt.current = performance.now();
      if (carryOn(me, line.current, o, refusedFor(e.seg))) return;
    }
    sayLine(e.seg, url, Math.max(e.t, startOf(e.seg)));
  }, [me, silent, record, yieldSound, refusedFor, sayLine, startOf]);

  /** Pause where it is (nothing when already paused). */
  const pauseNow = useCallback(() => {
    const e = engine.current;
    if (!e.playing || e.ended) return;
    e.playing = false;
    e.pausedAt = performance.now();
    e.buffering = false;
    const v = vt ? videoRef.current : null;
    if (v) v.pause();
    else if (clips.current[e.seg]) hush(me);
    else stopSpeech();
    render();
    syncSession();
  }, [vt, me, stopSpeech, render, syncSession]);

  /** Play from where it is (nothing when already playing, ended, or waiting for a phone's first tap). */
  const playNow = useCallback(() => {
    const e = engine.current;
    if (e.playing || e.ended || e.blocked || !activeRef.current) return;
    e.playing = true;
    // The first frame after a pause must not count the time paused (the silent clock jumped half a second on return).
    e.last = 0;
    // The quiz countdown stops while paused: resuming gives back the time that was left.
    if (e.pausedAt) {
      if (e.quiz.waiting) e.waitingSince += performance.now() - e.pausedAt;
      e.pausedAt = 0;
    }
    e.movedAt = performance.now();
    e.lastClipT = -1;
    // Time paused doesn't count against the wait for a streaming line's voice.
    if (e.holdSince) e.holdSince = performance.now();
    const v = vt ? videoRef.current : null;
    if (v) {
      // While the quiz waits for an answer the video stays parked at the question's end.
      if (!e.quiz.waiting && e.explain < 0) v.play().catch(() => undefined);
    } else if (clips.current[e.seg]) carryOnLine();
    else if (!e.quiz.waiting && e.explain < 0 && wantsDeviceVoice()) {
      if (!silent && !record) claimSound(yieldSound);
      speakDevice(e.seg, e.t);
    } else if (!silent && !record) claimSound(yieldSound);
    render();
    syncSession();
  }, [vt, carryOnLine, wantsDeviceVoice, speakDevice, silent, record, yieldSound, render, syncSession]);

  const replay = useCallback(() => {
    if (!activeRef.current) return;
    unlockAll();
    stopAll();
    const e = engine.current;
    Object.assign(e, freshEngine(e.durations), { playing: true });
    e.t = startOf(0);
    e.lineWaiting = Boolean(clips.current[0]);
    playClip(0);
    render();
    syncSession();
  }, [playClip, render, stopAll, startOf, syncSession]);

  /** Jump to the part of the reel at this fraction of its length (the bottom timeline). It starts that part from its
   *  first word, so the voice and captions stay in step; jumping back before the quiz asks it again. */
  const seek = useCallback(
    (fraction: number) => {
      if (!activeRef.current) return;
      const e = engine.current;
      const total = e.durations.reduce((a, b) => a + b, 0) || 1;
      const target = Math.max(0, Math.min(1, fraction)) * total;
      let acc = 0;
      let seg = e.durations.length - 1;
      for (let i = 0; i < e.durations.length; i++) {
        if (target < acc + e.durations[i]) {
          seg = i;
          break;
        }
        acc += e.durations[i];
      }
      unlockAll();
      stopAll();
      const quizAt = segments.findIndex((x) => x.kind === "quiz");
      Object.assign(e, { seg, t: startOf(seg), playing: true, ended: false, last: 0, pausedAt: 0, explain: -1, lineWaiting: Boolean(clips.current[seg]) });
      // Back before the question: it's asked again. Past an unanswered one: passed over (see quizAfterSeek).
      e.quiz = quizAfterSeek(e.quiz, seg, quizAt);
      playClip(seg);
      render();
      syncSession();
    },
    [segments, playClip, render, stopAll, startOf, syncSession],
  );

  /**
   * The visit log: how this quiz ended (quiz_answered, quiz_revealed), the same with the switch off as on, so the two can
   * be compared (src/lib/quiz-wait.ts quizEventDetail). Never for silent previews or recordings. Call it before the
   * quiz's state changes.
   */
  const report = useCallback(
    (outcome: QuizOutcome) => {
      if (silent || record) return;
      const e = engine.current;
      // Seconds since the question was read, not counting a pause (null: answered while it was still being read).
      const at = !e.playing && e.pausedAt ? e.pausedAt : performance.now();
      const afterMs = e.quiz.waiting ? at - e.waitingSince : null;
      const waitMs = e.quiz.waiting ? e.waitMs : waitPlanRef.current.ms;
      track(outcome === "tap" || outcome === "timer" ? "quiz_revealed" : "quiz_answered", quizEventDetail({ reel: script.index, outcome, afterMs, waitMs }));
    },
    [silent, record, script.index],
  );

  /** An answer picked (`choice`), or the answer shown with nothing picked (`null`: "Show answer"). */
  const reveal = useCallback(
    (choice: number | null) => {
      const e = engine.current;
      if (e.quiz.revealed) return;
      report(choice === null ? "tap" : choice === script.quiz.answer ? "right" : "wrong");
      // The answer is a tap: if the phone was waiting for one (the page reloaded at the question), this is it. Left
      // blocked, the next tap on the reel "started" the playing reel instead of pausing it.
      unlockAll();
      if (e.blocked) {
        e.blocked = false;
        if (getPrefs().autoMuted) setPrefs({ muted: false, autoMuted: false });
      }
      e.quiz = choice === null ? { selected: null, revealed: true, waiting: false, shown: "tap" } : { selected: choice, revealed: true, waiting: false };
      if (!e.playing && !holdRef.current && !hidden()) {
        e.playing = true;
        e.pausedAt = 0;
        e.last = 0;
      }
      const explain = segments.findIndex((s) => s.kind === "explain");
      const next = explain >= 0 ? explain : Math.min(segments.length - 1, e.seg + 1);
      // The question's voice stops at once; the explanation follows a beat later (the frame loop starts it), so the
      // chime or thud isn't talked over. Its line still starts within a second of the tap, which iOS counts as the tap.
      stopAll();
      e.explain = next;
      e.explainAt = performance.now() + EXPLAIN_DELAY_MS;
      e.lineWaiting = false;
      render();
      syncSession();
    },
    [segments, stopAll, render, syncSession, report, script.quiz.answer],
  );
  const answer = useCallback((choice: number) => reveal(choice), [reveal]);
  /** "Show answer" (switch quiz_wait_seconds on): the answer and its explanation now, with nothing picked. */
  const showAnswer = useCallback(() => {
    if (activeRef.current) reveal(null);
  }, [reveal]);

  // Frame loop.
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let lastFrame = 0;
    const step = (now: number) => {
      const e = engine.current;
      if (!e.playing || e.ended) {
        e.last = 0;
        return;
      }
      // Up to half a second a frame: Low Power Mode throttles frames, and a 0.1 s cap made the silent clock (and the
      // captions on it) run slow. Pausing resets `last`, so time spent paused or in the background never counts.
      const dt = e.last ? Math.min(0.5, (now - e.last) / 1000) : 0;
      e.last = now;
      if (e.explain >= 0) {
        // Just answered: hold on the answer for its sound, then the explanation.
        if (now >= e.explainAt) {
          const i = e.explain;
          e.explain = -1;
          startSeg(i);
        } else render(true);
        return;
      }
      if (e.quiz.waiting) {
        const next = quizStep({ waitedMs: now - e.waitingSince, waitMs: e.waitMs, record });
        if (next === "wait") render();
        else {
          // On camera ("pick"): a beat to read the question, then the right answer gets picked. Otherwise the wait ran out.
          if (next === "pick") e.quiz = { selected: script.quiz.answer, revealed: true, waiting: false };
          else {
            report("timer");
            e.quiz = { selected: null, revealed: true, waiting: false, shown: "timer" };
          }
          const explain = segments.findIndex((s) => s.kind === "explain");
          startSeg(explain >= 0 ? explain : Math.min(segments.length - 1, e.seg + 1));
        }
        return;
      }
      if (vt) {
        const v = videoRef.current;
        if (!v) return;
        const now = v.currentTime;
        let k = segments.length - 1;
        while (k > 0 && now < vt.start[k] - 0.001) k--;
        if (k > e.seg) {
          // Crossing into a later segment: hold on the quiz question until it's answered.
          const q = segments.findIndex((s, i) => s.kind === "quiz" && i >= e.seg && i < k);
          if (q >= 0 && !e.quiz.revealed) {
            v.pause();
            v.currentTime = Math.max(vt.start[q], vt.start[q] + vt.dur[q] - 0.04);
            e.seg = q;
            e.t = vt.dur[q];
            finishSeg();
            render();
            return;
          }
        }
        e.seg = k;
        e.t = Math.min(vt.dur[k], Math.max(0, now - vt.start[k]));
        if (v.ended || now >= vt.total - 0.05) {
          // The file is done (it may be a hair shorter than the timeline): finish from the last segment.
          e.seg = segments.length - 1;
          finishSeg();
        } else render(true);
        return;
      }
      const dur = e.durations[e.seg];
      const win = windows.current[e.seg];
      const url = clips.current[e.seg];
      let done = false;
      // Only once this segment's line has been started (a clip that arrives mid-segment waits for the next one).
      if (url && lineSeg.current === e.seg) {
        const c = clock(me, line.current);
        if (!c.live) {
          // The channel moved on to another reel's line: this reel is paused (a tap carries on from here).
          e.playing = false;
          e.pausedAt = now;
          e.buffering = false;
          render();
          syncSession();
          return;
        }
        if (c.failed) {
          // The clip couldn't load (expired link, deleted file, network): try it once more from where it was, then
          // this segment runs on the silent clock - from where the voice stopped, not from the top of the line.
          const at = c.started ? e.t : startOf(e.seg);
          if (!e.retried) {
            e.retried = true;
            sayLine(e.seg, url, at, true);
            return;
          }
          hush(me);
          clips.current[e.seg] = null;
          e.t = at;
          e.buffering = false;
          e.lineWaiting = false;
          render();
          return;
        }
        if (!c.started) {
          // Asked to start and still nothing (a load that stalls without an error): load it again once, then carry
          // on without the voice for this segment rather than sit frozen.
          const waited = now - lineAskedAt.current;
          if (waited > GIVE_UP_MS) {
            hush(me);
            clips.current[e.seg] = null;
            e.buffering = false;
            e.lineWaiting = false;
            e.last = now;
            render();
            return;
          }
          if (waited > RETRY_MS && !e.retried) {
            e.retried = true;
            const asked = lineAskedAt.current;
            sayLine(e.seg, url, startOf(e.seg), true);
            lineAskedAt.current = asked;
          }
          e.buffering = waited > BUFFER_CUE_MS;
          render(true);
          return;
        }
        if (!e.timed) {
          e.timed = true;
          const l = Math.min(0.4, Math.max(0, (now - lineAskedAt.current) / 1000));
          lag.current = lag.current ? lag.current * 0.7 + l * 0.3 : l;
        }
        e.lineWaiting = false;
        e.t = c.t;
        if (c.duration > 0) e.durations[e.seg] = c.duration;
        done = c.ended;
        // A started line that stops moving (a resume whose play() never settles, a stream that stalls) left the reel
        // "playing" but frozen forever with only the music. Nudge it once, then show it paused: a tap restarts it.
        if (c.t !== e.lastClipT) {
          e.lastClipT = c.t;
          e.movedAt = now;
          e.buffering = false;
        } else if (!done) {
          const still = now - e.movedAt;
          e.buffering = still > BUFFER_CUE_MS;
          if (still > STALL_STOP_MS) {
            hush(me);
            interrupt();
            return;
          }
          if (still > STALL_RETRY_MS && !e.nudged) {
            e.nudged = true;
            const p = getPrefs();
            // Paused (a play() that never settled): ask again. Playing but stuck (a stalled stream): load it again here.
            if (!c.paused || !carryOn(me, line.current, { muted: silent || p.muted, rate: rateOf(p) }, refusedFor(e.seg))) sayLine(e.seg, url, e.t, true);
          }
        }
        // On to the next line a breath after the last word, not at the end of the clip's trailing silence. Started a
        // touch early by this device's own start-up lag, so the next voice lands when the gap is up.
        if (win && c.t >= win.end - Math.min(GAP, lag.current) * rateOf(getPrefs())) done = true;
        // The quiz question: the countdown starts as the last word is said (the voice isn't cut, its tail plays on
        // under the ring). It used to wait for the clip's trailing silence, half a second of nothing.
        if (win && segments[e.seg].kind === "quiz" && !e.quiz.revealed && c.t >= win.said) done = true;
      } else {
        if (e.awaiting === e.seg) {
          // Streaming: this line's voice is on its way. Start it the moment it lands; hold (captions waiting) until then,
          // for a few seconds at most, then carry on without it.
          const next = awaitLine({ now, holdSince: e.holdSince, hasClip: Boolean(url), stillPending: Boolean(pending.current[e.seg]) });
          if (next === "play") {
            e.awaiting = -1;
            e.holdSince = 0;
            e.t = startOf(e.seg);
            playClip(e.seg);
            render();
            return;
          }
          if (next === "hold") {
            e.lineWaiting = true;
            e.buffering = now - e.holdSince > BUFFER_CUE_MS;
            render(true);
            return;
          }
          e.awaiting = -1;
          e.holdSince = 0;
        }
        e.buffering = false;
        e.lineWaiting = false;
        // The silent clock (no clip, or it failed): to the end of the speech window when the clip had one.
        const end = win ? win.end : dur;
        e.t = Math.min(e.t + dt * rateOf(getPrefs()), e.speaking ? end * 0.985 : end);
        const overtime = e.t >= end * 0.985 && e.speaking && !e.speechDone;
        done = e.t >= end * 0.985 && (!e.speaking || e.speechDone);
        if (overtime) {
          // Device voice is slower than the estimate: hold on the last word until it finishes (max 2.5x).
          e.durations[e.seg] = Math.min(dur + dt, initialDurations[e.seg] * 2.5);
          if (e.durations[e.seg] >= initialDurations[e.seg] * 2.5) done = true;
        }
      }
      if (done) {
        // Streaming: the next line's voice hasn't landed yet. Hold on this line (its caption stays) until it does, for a
        // few seconds at most; then move on and let the next line run without it. Never while the quiz waits.
        const next = e.seg + 1;
        const nextPending = next < segments.length && !clips.current[next] && Boolean(pending.current[next]);
        const wait = holdBeforeNext({ now, holdSince: e.holdSince, nextPending, quizWaiting: segments[e.seg].kind === "quiz" && !e.quiz.revealed });
        if (wait.hold) {
          e.holdSince = wait.holdSince;
          e.buffering = wait.buffering;
          render(true);
          return;
        }
        // Waited the whole time and it still hasn't landed: the next line runs without its voice (not waited for again).
        if (nextPending && e.holdSince) e.waited = next;
        e.holdSince = 0;
        finishSeg();
      } else render(true);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      lastFrame = performance.now();
      step(now);
    };
    raf = requestAnimationFrame(loop);
    // Frames are the engine's only driver: if the pending frame is lost (an app switch on some iOS versions), voice
    // and music carried on over a reel that never moved again. Restart the chain on return, and step from a timer
    // whenever frames have stopped while the page is visible.
    const kick = () => {
      if (hidden()) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    // Never while recording: the recorder drives frames on its own clock.
    const backup = window.setInterval(() => {
      const now = performance.now();
      if (record || hidden() || !engine.current.playing || now - lastFrame < 500) return;
      lastFrame = now;
      kick();
      step(now);
    }, 250);
    document.addEventListener("visibilitychange", kick);
    window.addEventListener("pageshow", kick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(backup);
      document.removeEventListener("visibilitychange", kick);
      window.removeEventListener("pageshow", kick);
    };
  }, [active, finishSeg, initialDurations, render, segments, startSeg, vt, record, script.quiz.answer, me, interrupt, refusedFor, sayLine, silent, startOf, syncSession, playClip, report]);

  // Start from the top whenever the reel snaps into view (the first time after a reload, where it was); stop when it
  // leaves.
  useEffect(() => {
    const e = engine.current;
    let forget = 0;
    let cancelled = false;
    hiddenHeld.current = false;
    held.current = false;
    if (active) {
      let from = resumeRef.current ?? 0;
      // Forgotten once it has really started (not straight away: an effect that runs twice must start there too).
      forget = window.setTimeout(() => (resumeRef.current = undefined), 1500);
      // Never into the answer's explanation without the question: back to the quiz question.
      if (segments[from]?.kind === "explain") from = Math.max(0, segments.findIndex((s) => s.kind === "quiz"));
      if (!(from > 0 && from < segments.length) || record || silent) from = 0;
      const awaitFirst = !clips.current[from] && Boolean(pending.current[from]);
      Object.assign(e, freshEngine(e.durations), { playing: true, seg: from, t: startOf(from), lineWaiting: Boolean(clips.current[from]) || awaitFirst, movedAt: performance.now(), awaiting: awaitFirst ? from : -1, holdSince: awaitFirst ? performance.now() : 0 });
      if (record) recordMark(0, segments[0].key);
      if (!silent && !record && hidden()) {
        // Snapped into view in a background tab: start when the page is looked at.
        e.playing = false;
        hiddenHeld.current = true;
      } else if (!silent && !record && !vt && voiceless && touchDevice() && (!voiceUnlocked() || (wantsDeviceVoice() && !speechReady()))) {
        // A phone before its first tap: a reel with no clips used to start on its own (silently: no music, no phone
        // voice without a tap), and the first tap then paused it. Wait for the tap, like a reel with a voice does -
        // unless this browser lets the page play sound without one, which the silent clip finds out.
        e.playing = false;
        e.blocked = true;
        void probeAutoplay().then((ok) => {
          if (!ok || cancelled || engine.current !== e || !e.blocked || !activeRef.current || hidden() || holdRef.current) return;
          if (wantsDeviceVoice() && !speechReady()) return;
          e.blocked = false;
          e.playing = true;
          e.last = 0;
          playClip(e.seg);
          render();
          syncSession();
        });
      } else playClip(from);
    } else {
      stopAll();
      release(me);
      releaseSound(yieldSound);
      Object.assign(e, freshEngine(e.durations));
    }
    const raf = requestAnimationFrame(() => {
      render();
      syncSession();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(forget);
      stopAll();
      release(me);
      releaseSound(yieldSound);
    };
  }, [active, playClip, render, stopAll, record, segments, yieldSound, me, silent, vt, voiceless, wantsDeviceVoice, startOf, syncSession]);

  // Live mute / speed changes.
  useEffect(() => {
    const e = engine.current;
    const v = videoRef.current;
    if (vt && v) {
      v.muted = silent || prefs.muted;
      v.playbackRate = rateOf(prefs);
    } else if (clips.current[e.seg] && activeRef.current) {
      tune(me, line.current, { muted: prefs.muted, rate: rateOf(prefs) });
    } else if (prefs.muted && e.speaking && canSpeak()) {
      stopSpeech();
      e.speechDone = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the prefs the sound depends on (rateOf reads speed and boost), not every pref change
  }, [prefs.muted, prefs.speed, prefs.boost, silent, vt, me, stopSpeech]);

  /** A tap on the reel (or the play gate, or the mute button while a phone waits for its first tap). */
  const toggle = useCallback(() => {
    const e = engine.current;
    // Never an inactive reel: a late tap on the reel that just left the screen made it talk over the one on screen.
    if (!activeRef.current) return;
    unlockAll();
    if (e.blocked) {
      e.blocked = false;
      // Already playing (an answer tap started it): this tap means pause.
      if (e.playing) return pauseNow();
      // The first tap on a phone: start with sound, right here inside the gesture.
      e.playing = true;
      e.pausedAt = 0;
      e.last = 0;
      e.movedAt = performance.now();
      if (getPrefs().autoMuted) setPrefs({ muted: false, autoMuted: false });
      // Part-way through a line (the phone refused to carry on after a screen lock or a call): pick it up where it
      // was, not from the top of the line.
      if (e.t > startOf(e.seg) + 0.3 && clips.current[e.seg] && !vt) carryOnLine();
      else playClip(e.seg);
      render();
      syncSession();
      return;
    }
    if (e.ended) return replay();
    if (e.playing) pauseNow();
    else if (!holdRef.current && !hidden()) playNow();
  }, [playClip, render, vt, carryOnLine, pauseNow, playNow, replay, startOf, syncSession]);

  /**
   * Ask for a state. Safe to call late or twice: a timer, the hold, the page coming back, the lock screen. While a
   * sheet is open or the page is hidden, a "play" is remembered and applied when it closes / comes back.
   */
  const setPlaying = useCallback(
    (want: boolean) => {
      const e = engine.current;
      if (!activeRef.current || e.ended) return;
      if (!want) {
        held.current = false;
        hiddenHeld.current = false;
        return pauseNow();
      }
      // A phone waiting for its first tap only starts inside a real tap (toggle).
      if (e.blocked || e.playing) return;
      if (holdRef.current) held.current = true;
      else if (hidden()) hiddenHeld.current = true;
      else playNow();
    },
    [pauseNow, playNow],
  );

  const tapIntent = useCallback((): TapIntent => {
    const e = engine.current;
    return e.ended ? "replay" : e.playing ? "pause" : "play";
  }, []);

  /** From a tap (unmute): unlock the clips and carry on from where the current one is, with the new mute state. */
  const resume = useCallback(() => {
    const e = engine.current;
    unlockAll();
    if (e.blocked) return toggle();
    if (!e.playing || e.ended || e.quiz.waiting) return;
    const v = vt ? videoRef.current : null;
    if (v) {
      // The live-mute effect sets the video's muted flag; here we only need the gesture to start it.
      if (v.paused) v.play().catch(() => undefined);
      return;
    }
    // Inside the tap: carry on with the new mute state (restarting the line here if the channel moved on).
    if (clips.current[e.seg]) carryOnLine();
    // Unmuting a phone-voice reel: read the rest of the line.
    else if (!e.speaking && wantsDeviceVoice()) speakDevice(e.seg, e.t);
  }, [toggle, vt, carryOnLine, wantsDeviceVoice, speakDevice]);

  // The tab or app goes to the background: pause where it is, carry on when it's back - exactly a pause and a resume
  // (no restart, no replayed beat). Frames stop in a hidden tab, so the quiz countdown timed out at once on return and
  // lines ended with nothing to start the next one.
  useEffect(() => {
    if (!active) return;
    const onHide = () => {
      const e = engine.current;
      if (e.playing && !e.ended) {
        hiddenHeld.current = true;
        pauseNow();
      }
    };
    const onVis = () => {
      if (document.hidden) return onHide();
      if (!hiddenHeld.current) return;
      hiddenHeld.current = false;
      if (holdRef.current) held.current = true;
      else playNow();
    };
    const onShow = () => !document.hidden && onVis();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
    };
  }, [active, pauseNow, playNow]);

  // The lock screen, Control Center and headphone buttons act on the reel, not on the bare <audio> element: iOS played
  // the element itself, and the voice ran on behind a paused, frozen reel.
  useEffect(() => {
    if (!active || silent || record || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const on = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(a, h);
      } catch {}
    };
    on("play", () => setPlaying(true));
    on("pause", () => setPlaying(false));
    on("stop", () => setPlaying(false));
    return () => {
      on("play", null);
      on("pause", null);
      on("stop", null);
    };
  }, [active, silent, record, setPlaying]);

  // A rendered video that can't load (expired link, deleted file, network): fall back to the animated reel. Paused by
  // something outside the page (headphones pulled out, the lock screen, a call): show the reel paused, not frozen.
  useEffect(() => {
    const v = videoRef.current;
    if (!vt || !v) return;
    const onErr = () => onVideoErrorRef.current?.();
    const onPause = () => {
      const e = engine.current;
      if (!e.playing || e.ended || e.quiz.waiting || v.ended || document.hidden) return;
      // Our own pauses happen with the engine already stopped; one while it's playing came from outside.
      window.setTimeout(() => {
        if (v.paused && engine.current.playing && !engine.current.quiz.waiting) interrupt();
      }, 120);
    };
    v.addEventListener("error", onErr);
    v.addEventListener("pause", onPause);
    return () => {
      v.removeEventListener("error", onErr);
      v.removeEventListener("pause", onPause);
    };
  }, [vt, active, interrupt]);

  // A sheet over the reel pauses it in place; closing it carries on from there (unless something asked for a pause
  // while it was open).
  useEffect(() => {
    const e = engine.current;
    if (!active) {
      held.current = false;
      return;
    }
    if (hold) {
      if (e.playing && !e.ended) {
        held.current = true;
        pauseNow();
      }
    } else if (held.current) {
      held.current = false;
      if (hidden()) hiddenHeld.current = true;
      else playNow();
    }
  }, [hold, active, pauseNow, playNow]);

  // The same array for as long as the beat lasts (a new one each frame re-parsed the headline's marks every frame).
  const words = useMemo(() => wordsFor(snap.seg), [wordsFor, snap.seg]);
  const segment = segments[snap.seg] ?? segments[0];
  // With the switch on, the card gets its wait and "Show answer"; off, the quiz's state exactly as before.
  const quiz = useMemo<QuizState>(() => (waitPlan.calm ? { ...snap.quiz, wait: { ms: snap.quizWaitMs, show: showAnswer } } : snap.quiz), [waitPlan.calm, snap.quiz, snap.quizWaitMs, showAnswer]);
  return {
    segments,
    seg: snap.seg,
    segment,
    t: snap.t,
    duration: snap.duration,
    words,
    progress: snap.progress,
    total: snap.total,
    elapsed: snap.elapsed,
    playing: snap.playing,
    ended: snap.ended,
    blocked: snap.blocked,
    buffering: snap.buffering,
    lineWaiting: snap.lineWaiting,
    voiceless: !silent && !record && !vt && voiceless,
    deviceVoice: deviceVoiceOn,
    quiz,
    quizWaitLeft: snap.quizWaitLeft,
    toggle,
    setPlaying,
    tapIntent,
    resume,
    replay,
    seek,
    answer,
    videoMode,
    videoRef,
    burnedCaptions: Boolean(vt?.captions),
  };
}
