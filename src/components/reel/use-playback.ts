"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildSegments, type Segment } from "@/lib/segments";
import type { ReelScript } from "@/lib/schema";
import type { SegmentAudioDTO } from "@/lib/spool-types";
import type { VideoTimeline } from "@/lib/video/types";
import { estimateDuration, estimateWordFractions } from "@/lib/timing";
import { claimSound, releaseSound, returnAudio, takeAudio, unlockAudio } from "./audio-pool";
import { playbackSession } from "./audio-session";
import { getPrefs, rateOf, setPrefs, usePrefs } from "./prefs";

export const QUIZ_WAIT_MS = 7000;
/** Recording: how long the quiz question shows before the right answer is picked. */
const RECORD_QUIZ_MS = 2200;

declare global {
  interface Window {
    /** Recording only: when each segment started (performance.now ms), for the recorder's audio track. */
    __reelMarks?: { seg: number; key: string; at: number }[];
  }
}
function recordMark(seg: number, key: string) {
  (window.__reelMarks ??= []).push({ seg, key, at: performance.now() });
}

export type QuizState = { selected: number | null; revealed: boolean; waiting: boolean };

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
  quiz: QuizState;
  quizWaitLeft: number;
  toggle: () => void;
  /** Call from a tap (e.g. unmute): unlocks every clip on phones and resumes the current one where it is. */
  resume: () => void;
  replay: () => void;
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
  quiz: QuizState;
  quizWaitLeft: number;
};

type Engine = {
  seg: number;
  t: number;
  playing: boolean;
  ended: boolean;
  last: number;
  quiz: QuizState;
  waitingSince: number;
  speaking: boolean;
  speechDone: boolean;
  durations: number[];
  /** When the reel was paused (0 while playing): the quiz countdown doesn't run while paused. */
  pausedAt: number;
  /** A phone refused to start the clip (no tap yet): hold at the start until the user taps. */
  blocked: boolean;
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
    speaking: false,
    speechDone: false,
    durations,
    pausedAt: 0,
    blocked: false,
  };
}

/** Phones and tablets (iOS Safari blocks even muted <audio> autoplay, and each clip until it is unlocked). */
function touchDevice() {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
}

function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Drives one reel: plays each segment's voiceover clip in order (or a silent clock / device voice when
 * there's no audio), pauses for the quiz answer, and reports timing for captions and visuals.
 *
 * Video mode (a rendered MP4 with its timeline): one <video> carries picture + voice, so the clock is
 * the video's currentTime. Segments are located on the timeline; the quiz holds the video paused at the
 * end of the question and seeks to the explanation once answered (or after the wait).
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
}): Playback {
  const { script, active, silent, hold, record } = opts;
  // The spool page polls while later reels are still being made, and every poll hands over a new audio object with
  // the same clips. Keep the previous one while its clips are unchanged, so the reel doesn't drop and reload every
  // clip mid-play every few seconds (that tore playback apart and let voices overlap).
  const audioSig = silent || !opts.audio ? "" : JSON.stringify(Object.entries(opts.audio).map(([k, v]) => [k, v.url ?? ""]).sort());
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the clips themselves, not the object's identity
  const audio = useMemo(() => (silent ? undefined : opts.audio), [audioSig, silent]);
  // The phone's own voice only for a reel that has no voiceover at all, never for one clip that's missing or still
  // arriving (it started reading over the real voice on a brand-new reel whose clips landed a moment later).
  const voiceless = !audio || Object.values(audio).every((a) => !a?.url);
  const prefs = usePrefs();
  const segments = useMemo(() => buildSegments(script), [script]);
  const timeline = opts.video?.timeline;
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
  }, [segments, timeline]);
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

  const engine = useRef<Engine>(freshEngine(initialDurations));
  const audios = useRef<(HTMLAudioElement | null)[]>([]);
  /**
   * The one clip this reel means to be heard right now. Any other clip of this reel that ends up playing with sound
   * is paused on the spot: unlocking audio on the first tap starts every preloaded clip muted, and unmuting at that
   * moment let every reel's voice through at once ("all the voices played").
   */
  const voiced = useRef<HTMLAudioElement | null>(null);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  const onEndedRef = useRef(opts.onEnded);
  useEffect(() => {
    onEndedRef.current = opts.onEnded;
  }, [opts.onEnded]);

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
      quiz: e.quiz,
      quizWaitLeft: e.quiz.waiting ? Math.max(0, 1 - (performance.now() - e.waitingSince) / QUIZ_WAIT_MS) : 1,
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
    quiz: { selected: null, revealed: false, waiting: false },
    quizWaitLeft: 1,
  }));
  const render = useCallback(() => setSnap(snapshot()), [snapshot]);

  // Preload every clip as soon as the reel is mounted (the feed mounts neighbours too).
  useEffect(() => {
    engine.current = freshEngine([...initialDurations]);
    // Listeners come off when the reel lets its (pooled, reused) elements go.
    const off = new AbortController();
    const els = segments.map((s, i) => {
      const url = videoMode || record ? undefined : audio?.[s.key]?.url;
      if (!url) return null;
      // Borrowed from the page-wide pool the first tap unlocked, so this reel can play with sound on its own.
      const el = takeAudio();
      el.preload = "auto";
      el.src = url;
      const stray = () => {
        if (!el.muted && !el.paused && (el !== voiced.current || !activeRef.current)) el.pause();
      };
      el.addEventListener("playing", stray, { signal: off.signal });
      el.addEventListener("volumechange", stray, { signal: off.signal });
      el.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(el.duration) && el.duration > 0) engine.current.durations[i] = el.duration;
      }, { signal: off.signal });
      // A clip that can't load (expired signed URL, deleted file, network): drop it, and the segment plays on
      // the silent clock instead of sitting at 0:00 forever waiting for audio that never comes.
      el.addEventListener("error", () => {
        if (audios.current === els) {
          els[i] = null;
          if (engine.current.seg === i) engine.current.t = 0;
        }
      }, { signal: off.signal });
      return el;
    });
    audios.current = els;
    return () => {
      off.abort();
      els.forEach((el) => el && returnAudio(el));
    };
  }, [segments, audio, initialDurations, videoMode, record]);

  /** A phone refused to start sound without a tap: stop the clock at the start and wait for one. */
  const block = useCallback(() => {
    const e = engine.current;
    if (!e.playing) return;
    e.playing = false;
    e.blocked = true;
    render();
  }, [render]);

  /**
   * Inside a tap: start every clip once, muted, and stop it again. iOS only lets a media element play without a
   * gesture after it has played inside one, and each segment is its own element, so without this every later
   * line was blocked again.
   */
  const unlocked = useRef<(HTMLAudioElement | null)[] | null>(null);
  const unlock = useCallback(() => {
    const els = audios.current;
    if (unlocked.current === els) return;
    unlocked.current = els;
    els.forEach((el, i) => {
      if (!el || i === engine.current.seg) return;
      el.muted = true;
      el.play()
        .then(() => {
          if (engine.current.seg !== i) {
            el.pause();
            el.currentTime = 0;
          }
        })
        .catch(() => undefined);
    });
  }, []);

  const stopAll = useCallback(() => {
    audios.current.forEach((el) => el && !el.paused && el.pause());
    const v = videoRef.current;
    if (v && !v.paused) v.pause();
    if (engine.current.speaking && canSpeak()) window.speechSynthesis.cancel();
    engine.current.speaking = false;
  }, []);

  // Another reel started speaking: pause this one (shows as paused; a tap carries on).
  const yieldSound = useCallback(() => {
    const e = engine.current;
    if (!e.playing) return;
    stopAll();
    e.playing = false;
    render();
  }, [stopAll, render]);

  const playClip = useCallback(
    (i: number) => {
      const e = engine.current;
      const el = audios.current[i];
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
          }
        });
        return;
      }
      if (el) {
        voiced.current = el;
        el.currentTime = 0;
        el.muted = p.muted;
        el.playbackRate = rateOf(p);
        el.play().catch((err: DOMException) => {
          // Phones: don't fall back to muted (iOS blocks that too, and the reel froze, then played muted on the
          // first tap); wait for a tap, which starts it with sound.
          if (err?.name === "NotAllowedError" && touchDevice()) return block();
          if (err?.name === "NotAllowedError") {
            // Autoplay with sound blocked: keep playing muted, show the unmute hint.
            setPrefs({ muted: true, autoMuted: true });
            el.muted = true;
            el.play().catch(() => undefined);
          } else if (err?.name === "NotSupportedError" && audios.current[i] === el) {
            // Unplayable clip: fall back to the silent clock for this segment.
            audios.current[i] = null;
          }
        });
        return;
      }
      if (!silent && !record && voiceless && p.deviceVoice && !p.muted && canSpeak()) {
        const u = new SpeechSynthesisUtterance(segments[i].speech);
        u.rate = 1.08 * rateOf(p);
        u.onend = () => {
          if (engine.current.seg === i) engine.current.speechDone = true;
        };
        u.onerror = () => {
          if (engine.current.seg === i) engine.current.speechDone = true;
        };
        e.speaking = true;
        e.speechDone = false;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    },
    [segments, silent, record, vt, block, yieldSound, voiceless],
  );

  const startSeg = useCallback(
    (i: number) => {
      stopAll();
      const e = engine.current;
      e.seg = i;
      e.t = 0;
      e.speechDone = false;
      if (record) recordMark(i, segments[i].key);
      if (e.playing) playClip(i);
      render();
    },
    [playClip, render, stopAll, record, segments],
  );

  const finishSeg = useCallback(() => {
    const e = engine.current;
    const s = segments[e.seg];
    if (s.kind === "quiz" && !e.quiz.revealed) {
      if (!e.quiz.waiting) {
        e.quiz = { ...e.quiz, waiting: true };
        e.waitingSince = performance.now();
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
      e.t = e.durations[e.seg];
      render();
      onEndedRef.current?.();
      return;
    }
    startSeg(e.seg + 1);
  }, [render, segments, silent, startSeg, stopAll]);

  const answer = useCallback(
    (choice: number) => {
      const e = engine.current;
      if (e.quiz.revealed) return;
      e.quiz = { selected: choice, revealed: true, waiting: false };
      if (!e.playing) e.playing = true;
      const explain = segments.findIndex((s) => s.kind === "explain");
      startSeg(explain >= 0 ? explain : e.seg + 1);
    },
    [segments, startSeg],
  );

  // Frame loop.
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const e = engine.current;
      const dt = e.last ? Math.min(0.1, (now - e.last) / 1000) : 0;
      e.last = now;
      if (!e.playing || e.ended) return;
      if (e.quiz.waiting) {
        if (record && now - e.waitingSince > RECORD_QUIZ_MS) {
          // On camera: a beat to read the question, then the right answer gets picked.
          e.quiz = { selected: script.quiz.answer, revealed: true, waiting: false };
          const explain = segments.findIndex((s) => s.kind === "explain");
          startSeg(explain >= 0 ? explain : Math.min(segments.length - 1, e.seg + 1));
        } else if (now - e.waitingSince > QUIZ_WAIT_MS) {
          e.quiz = { selected: null, revealed: true, waiting: false };
          const explain = segments.findIndex((s) => s.kind === "explain");
          startSeg(explain >= 0 ? explain : Math.min(segments.length - 1, e.seg + 1));
        } else render();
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
        } else render();
        return;
      }
      const el = audios.current[e.seg];
      const dur = e.durations[e.seg];
      let done = false;
      if (el) {
        e.t = el.currentTime;
        done = el.ended || (el.duration > 0 && e.t >= el.duration - 0.02);
      } else {
        e.t = Math.min(e.t + dt * rateOf(getPrefs()), e.speaking ? dur * 0.985 : dur);
        const overtime = e.t >= dur * 0.985 && e.speaking && !e.speechDone;
        done = e.t >= dur * 0.985 && (!e.speaking || e.speechDone);
        if (overtime) {
          // Device voice is slower than the estimate: hold on the last word until it finishes (max 2.5x).
          e.durations[e.seg] = Math.min(dur + dt, initialDurations[e.seg] * 2.5);
          if (e.durations[e.seg] >= initialDurations[e.seg] * 2.5) done = true;
        }
      }
      if (done) finishSeg();
      else render();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, finishSeg, initialDurations, render, segments, startSeg, vt, record, script.quiz.answer]);

  // Start from the top whenever the reel snaps into view; stop when it leaves.
  useEffect(() => {
    const e = engine.current;
    if (active) {
      Object.assign(e, freshEngine(e.durations), { playing: true });
      if (record) recordMark(0, segments[0].key);
      playClip(0);
    } else {
      stopAll();
      releaseSound(yieldSound);
      Object.assign(e, freshEngine(e.durations));
    }
    const raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      stopAll();
      releaseSound(yieldSound);
    };
  }, [active, playClip, render, stopAll, record, segments, yieldSound]);

  // Live mute / speed changes.
  useEffect(() => {
    const e = engine.current;
    const el = audios.current[e.seg];
    const v = videoRef.current;
    if (vt && v) {
      v.muted = silent || prefs.muted;
      v.playbackRate = rateOf(prefs);
    } else if (el && activeRef.current) {
      el.muted = prefs.muted;
      el.playbackRate = rateOf(prefs);
    } else if (prefs.muted && e.speaking && canSpeak()) {
      window.speechSynthesis.cancel();
      e.speechDone = true;
    }
  }, [prefs.muted, prefs.speed, prefs.boost, silent, vt]);

  const toggle = useCallback(() => {
    const e = engine.current;
    unlockAudio();
    unlock();
    if (e.blocked) {
      // The first tap on a phone: start with sound, right here inside the gesture.
      e.blocked = false;
      e.playing = true;
      if (getPrefs().autoMuted) setPrefs({ muted: false, autoMuted: false });
      playClip(e.seg);
      render();
      return;
    }
    if (e.ended) {
      Object.assign(e, freshEngine(e.durations), { playing: true });
      playClip(0);
      render();
      return;
    }
    e.playing = !e.playing;
    // The quiz countdown stops while paused: resuming gives back the time that was left.
    if (!e.playing) e.pausedAt = performance.now();
    else if (e.pausedAt) {
      if (e.quiz.waiting) e.waitingSince += performance.now() - e.pausedAt;
      e.pausedAt = 0;
    }
    const v = vt ? videoRef.current : null;
    if (v) {
      // While the quiz waits for an answer the video stays parked at the question's end.
      if (e.playing && !e.quiz.waiting) v.play().catch(() => undefined);
      else v.pause();
      render();
      return;
    }
    const el = audios.current[e.seg];
    if (e.playing) {
      if (el) {
        voiced.current = el;
        el.muted = getPrefs().muted;
        el.play().catch(() => undefined);
      }
      else if (e.speaking && canSpeak()) window.speechSynthesis.resume();
    } else {
      if (el) el.pause();
      else if (e.speaking && canSpeak()) window.speechSynthesis.pause();
    }
    render();
  }, [playClip, render, vt, unlock]);

  /** From a tap (unmute): unlock the clips and carry on from where the current one is, with the new mute state. */
  const resume = useCallback(() => {
    const e = engine.current;
    unlockAudio();
    unlock();
    if (e.blocked) return toggle();
    if (!e.playing || e.ended || e.quiz.waiting) return;
    const muted = silent || getPrefs().muted;
    const v = vt ? videoRef.current : null;
    if (v) {
      // The live-mute effect sets the video's muted flag; here we only need the gesture to start it.
      if (v.paused) v.play().catch(() => undefined);
      return;
    }
    const el = audios.current[e.seg];
    if (el) {
      voiced.current = el;
      el.muted = muted;
      if (el.paused) el.play().catch(() => undefined);
    }
  }, [unlock, toggle, vt, silent]);

  // A sheet over the reel pauses it in place; closing it carries on from there.
  const held = useRef(false);
  useEffect(() => {
    const e = engine.current;
    if (!active) {
      held.current = false;
      return;
    }
    if (hold && e.playing && !e.ended) {
      held.current = true;
      toggle();
    } else if (!hold && held.current) {
      held.current = false;
      if (!e.playing && !e.ended) toggle();
    }
  }, [hold, active, toggle]);

  const replay = useCallback(() => {
    stopAll();
    const e = engine.current;
    Object.assign(e, freshEngine(e.durations), { playing: true });
    playClip(0);
    render();
  }, [playClip, render, stopAll]);

  const segment = segments[snap.seg] ?? segments[0];
  return {
    segments,
    seg: snap.seg,
    segment,
    t: snap.t,
    duration: snap.duration,
    words: wordsFor(snap.seg),
    progress: snap.progress,
    total: snap.total,
    elapsed: snap.elapsed,
    playing: snap.playing,
    ended: snap.ended,
    blocked: snap.blocked,
    quiz: snap.quiz,
    quizWaitLeft: snap.quizWaitLeft,
    toggle,
    resume,
    replay,
    answer,
    videoMode,
    videoRef,
    burnedCaptions: Boolean(vt?.captions),
  };
}
