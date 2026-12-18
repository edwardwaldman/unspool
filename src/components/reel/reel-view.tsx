"use client";

import { Check, X } from "lucide-react";

import { AnimatePresence, motion } from "motion/react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReelDTO, SpoolDTO } from "@/lib/spool-types";
import { repairVisuals } from "@/lib/schema";
import { markupWords, stripMarkup } from "@/lib/markup";
import { PlayIcon, VolumeIcon } from "../ui/icons";
import { reelStyleVars } from "@/lib/reel-style";
import { reelVars } from "./accent";
import { ActionRail as ActionRailView } from "./action-rail";
import { CaptionBlock as CaptionBlockView } from "./caption-block";
import { Captions } from "./captions";
import { useHitCount } from "./hook-scene";
import { getPrefs, setPrefs, usePrefs } from "./prefs";
import { ReelMedia } from "./reel-media";
import { usePlayback, type TapIntent } from "./use-playback";
import { useWatchedProgress } from "./use-watched";
import { unlockVoice } from "./voice";
import { unlockReelAudio } from "./audio-session";
import { BeatPop, useDoubleTapHeart } from "./gimmicks";
import { QuizCard, outroTeaser, scriptLang } from "./visuals";
import { Sheet } from "../ui/sheet";
import { MarkedText } from "../ui/marked-text";
import { sentenceCase } from "./text";
import { useReelSound } from "./sfx";
import { track } from "../analytics/track";
import { markEnded, markLeft, useWatchedOnce } from "./watched-once";
import { DocumentEnd, isDocumentEnd } from "../engagement/document-end";
import { useQuizLog } from "../engagement/quiz-log";
import { whyLine } from "../engagement/quiz-why";
import { markStudyDay } from "../engagement/study-day";
import { useSwitches } from "../engagement/switches";

export type ReelChrome = {
  /** Extra bottom inset (keeps overlays clear of the phone's home indicator). */
  bottomInset: number;
  /** Extra top inset for overlays drawn over the frame (the mobile feed's tabs). */
  topInset?: number;
};

// Frame layout (px). The right side belongs to the action rail; captions and the account block stay left of it. The
// motion graphic sits between the headline/stats at the top and the top of the rail, so nothing in the frame ever
// overlaps, at any frame size. (The quiz card takes the whole width: the rail steps aside for it.)
/** Room each side of the stage: clear of the side buttons on the right, and the same on the left so it stays centred. */
const STAGE_SIDE = 44;
/** The picture sits a little left of true centre (owner, Dec 11): the side buttons hug the right edge, so a dead-centre
 *  picture read as sitting right. 10 px left, the same total width. */
const STAGE_NUDGE = 10;
/**
 * How far up from the bottom inset the captions' last line sits. On a tall phone 178 px, clear of the account row
 * as in TikTok; on a short one (an iPhone SE, 667 px) just above the account row, 84 px: the ~100 px of empty space
 * between them came out of the picture, which was shrunk to 55-88% to fit. In between it slides (667 to 812 px).
 */
const CAP_LIFT = "clamp(84px, 64.8cqh - 348px, 178px)";
/** Captions before they're measured: two lines. */
const CAP_FALLBACK = 84;
/** The gap between the bottom of the stage and the top of the captions. */
const CAP_GAP = 14;
/** Where the stage ends when the captions sit in the middle of the frame (a Pro reel style): a fixed line. */
const RAIL_TOP = 280;
/** The side buttons, from the bottom inset to their top (they sit at bottom + 96 and stand ~270 px). */
const RAIL_SPAN = 96 + 272;
/** Where the account row's top is, from the bottom inset (it sits at bottom + 16 and is ~57 px tall). */
const BLOCK_TOP = 82;
// The side buttons and the account block don't follow the clock: they stay as they are while the reel plays (they were
// drawn again with every step of it, with nothing changed).
const ActionRail = memo(ActionRailView);
const CaptionBlock = memo(CaptionBlockView);
/** No word timings: always the same (empty) list. */
const NO_WORDS: number[] = [];
/**
 * Key presses a reel has acted on (two reels are briefly active while one slides out under a swipe). Not
 * `defaultPrevented`: the feed stops Space from scrolling the page too, and from the second reel on its listener ran
 * before the reel's, so Space never paused or played a reel after the first one.
 */
const reelKeys = new WeakSet<Event>();
/** Two links to the same file (a signed link gets a new token every time it is signed). */
const sameFile = (a: string | undefined, b: string | undefined) => Boolean(a && b && a.split("?")[0] === b.split("?")[0]);

/**
 * One playable reel, laid out like an Instagram Reel: the headline (opening beat) or live stats at the
 * top, the media layer (tinted backdrop + this beat's motion graphic) full-bleed, burned-in captions in
 * the lower third, the action rail on the right, and the account / title / audio rows at the bottom.
 * No player chrome on top: click the video to pause, mute from the rail or with M.
 */
export function ReelView({
  spool,
  reel,
  active,
  total,
  chrome,
  onEnded,
  onAdvance,
  held = false,
  onMore,
  onShare,
  preview = false,
  overlay,
  onScreen = false,
  record = false,
  poster = false,
  unlockAll,
  replayGate,
  previewLimit,
}: {
  spool: SpoolDTO;
  reel: ReelDTO;
  active: boolean;
  total: number;
  chrome: ReelChrome;
  onEnded?: () => void;
  /** Called once the reel has sat on its end for a moment (cancelled by a replay, a swipe or a sheet). */
  onAdvance?: () => void;
  /** A sheet or pop-up is over the reel: pause where it is, carry on when it closes. */
  held?: boolean;
  onMore: () => void;
  onShare?: () => void;
  /** Extra layer drawn inside the frame (public share page: watermark, outro card). */
  overlay?: React.ReactNode;
  /** Silent looping background (landing page). */
  preview?: boolean;
  /** The reel on screen (a sheet over it may have paused it). */
  onScreen?: boolean;
  /** Recording to a video file: the reel alone (chip, scene, captions, quiz), none of the app's buttons. */
  record?: boolean;
  /** The still frame a signed-out preview's play button sits on: drawn as the opening at its fullest (headline
   * built, every key word lit, the scene and caption on screen), not the empty first instant. */
  poster?: boolean;
  /** Free accounts with locked reels: an "Unlock all" pill beside the counter, in the chip row (nothing floats over it). */
  unlockAll?: () => void;
  /** Free plan: a free reel plays once, and playing it again (replay, coming back to it) calls this: the paywall. */
  replayGate?: () => void;
  /** Signed-out preview: after this many seconds of the reel actually playing, `onReached` runs (once). */
  previewLimit?: { seconds: number; onReached: () => void };
}) {
  // Old reels get today's visual repairs too (nothing said or timed changes).
  const script = useMemo(() => repairVisuals(reel.script!), [reel.script]);
  // The outro sells the next reel with that reel's planned hook (sent with every reel of the document, locked or not).
  const nextHook = spool.reels.find((r) => r.index === reel.index + 1)?.hook;
  const teaser = useMemo(() => outroTeaser(nextHook, script.outro), [nextHook, script.outro]);
  // A rendered video that won't play (expired link, deleted file, network) falls back to the animated reel.
  const [videoBroken, setVideoBroken] = useState(false);
  const video = !videoBroken && reel.videoUrl && reel.video ? { url: reel.videoUrl, timeline: reel.video } : undefined;
  // The video keeps the link it started with while it is on screen and the new one points at the same file: every
  // refetch signs the link again, and a new link reloaded the video from its first frame. Off screen it takes the new one.
  const [videoSrc, setVideoSrc] = useState(reel.videoUrl);
  if (reel.videoUrl !== videoSrc && (!active || !sameFile(reel.videoUrl, videoSrc))) setVideoSrc(reel.videoUrl);
  // The comments button opens the reel as text; the reel pauses while it's open.
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Where this reel was when the phone closed the tab (or the page reloaded): it picks up from that beat.
  const [resumeSeg] = useState(() => (preview || record ? undefined : readResume(reel.id)));
  // Watched to its end and left: it waits on its opening frame under a "Watch again" button (the paywall), not playing.
  const watchedOnce = useWatchedOnce(reel.id);
  const gated = Boolean(replayGate) && watchedOnce && !preview && !record;
  const pb = usePlayback({ script, audio: reel.audio, active: active && !gated, hold: summaryOpen || held, onEnded, silent: preview, video, record, onVideoError: () => setVideoBroken(true), resumeSeg });
  // Learning and habit features (src/components/engagement), each behind its own switch, all off by default: the quiz's
  // one-line "Why", the missed questions asked again at the end of the document (with the score and "Share what you
  // learned"), and the account streak (a reel watched to its end or a quiz answered counts the day).
  const studying = !preview && !record && !spool.id.startsWith("share-");
  const sw = useSwitches(studying);
  const teach = useMemo(() => (sw.quizWhy ? whyLine(script.quiz, script.beats) : undefined), [sw.quizWhy, script]);
  useQuizLog(studying && (sw.quizReview || sw.shareCard) ? spool.id : null, reel.index, pb.quiz, script.quiz.answer);
  const studied = studying && sw.streak && active && ((pb.quiz.revealed && pb.quiz.selected !== null) || pb.ended);
  useEffect(() => {
    if (studied) markStudyDay();
  }, [studied]);
  const [endClosed, setEndClosed] = useState(false);
  const endShown = studying && (sw.quizReview || sw.shareCard) && active && pb.ended && !endClosed && isDocumentEnd(spool, reel);
  // Replaying the last reel brings the end card back when it ends again.
  useEffect(() => {
    if (pb.ended || !endClosed) return;
    const id = requestAnimationFrame(() => setEndClosed(false));
    return () => cancelAnimationFrame(id);
  }, [pb.ended, endClosed]);
  useEffect(() => {
    if (!active || preview || record) return;
    writeResume(pb.ended || pb.seg === 0 ? null : { id: reel.id, seg: pb.seg });
  }, [active, preview, record, pb.seg, pb.ended, reel.id]);
  // Finished: next time it starts from the top, also when finishing took it off screen in the same moment (the share
  // page's end card). The entry stayed on the last line, and "Watch again" played only that line before the end card.
  useEffect(() => {
    if (pb.ended && !preview && !record) clearResume(reel.id);
  }, [pb.ended, preview, record, reel.id]);
  // Signed-out preview: counted in the reel's own time (a slow clip or a pause doesn't eat into it).
  const limitRef = useRef(previewLimit);
  useEffect(() => {
    limitRef.current = previewLimit;
  });
  const limitFired = useRef(false);
  const limitOn = Boolean(previewLimit);
  useEffect(() => {
    if (!limitOn) limitFired.current = false;
    else if (!limitFired.current && pb.elapsed >= limitRef.current!.seconds) {
      limitFired.current = true;
      limitRef.current!.onReached();
    }
  }, [limitOn, pb.elapsed]);
  // Visit log: the reel really playing (not the preview, not the landing page's silent loop), once per reel here.
  const playedLogged = useRef<string | null>(null);
  useEffect(() => {
    if (preview || record || limitOn || !active || !pb.playing || pb.elapsed < 1 || playedLogged.current === reel.id) return;
    playedLogged.current = reel.id;
    track("reel_played", reel.index);
  }, [preview, record, limitOn, active, pb.playing, pb.elapsed, reel.id, reel.index]);
  // Teams progress: saved once the reel has played most of the way (being on screen no longer counts).
  useWatchedProgress({ reelId: reel.id, spoolId: spool.id, off: preview || Boolean(record) || limitOn || !active, playing: pb.playing, progress: pb.progress, ended: pb.ended });
  // Free reels play once: finished here, remembered (watched-once.ts); gated once it leaves the screen.
  const endedHere = useRef(false);
  useEffect(() => {
    if (!replayGate || !pb.ended || preview || record) return;
    endedHere.current = true;
    markEnded(reel.id);
  }, [replayGate, pb.ended, preview, record, reel.id]);
  useEffect(() => {
    if (!active && endedHere.current) markLeft(reel.id);
  }, [active, reel.id]);
  useEffect(() => () => void (endedHere.current && markLeft(reel.id)), [reel.id]);
  /** The replay button, a tap on the last frame, Space at the end: the paywall on the free plan. */
  const replay = () => (replayGate ? replayGate() : pb.replay());
  // On to the next reel after a moment on the end; replaying, leaving or opening a sheet in that moment cancels it.
  const advance = useRef(onAdvance);
  useEffect(() => {
    advance.current = onAdvance;
  }, [onAdvance]);
  useEffect(() => {
    // Not while the end-of-document card is up (in the All spools feed the next document's reel would take its place).
    if (!pb.ended || !active || held || summaryOpen || endShown) return;
    const t = window.setTimeout(() => advance.current?.(), 900);
    return () => window.clearTimeout(t);
  }, [pb.ended, active, held, summaryOpen, endShown]);
  // A single tap waits a beat to see if it's a double tap (a like), so a like doesn't pause and resume the reel. What
  // the tap means (pause, play, replay) is decided when the finger lands, and the delayed action asks for that state
  // instead of flipping it: a flip that landed after a swipe, a sheet or the reel's end inverted the reel (the reel
  // that left the screen talked, or it played on under the sheet).
  const tapTimer = useRef(0);
  const tapWant = useRef<TapIntent | null>(null);
  const { setPlaying } = pb;
  /** Drop the pending tap; `keep`: a sheet opened or the page hid, so its play / pause is remembered for after. */
  const dropTap = (keep: boolean) => {
    const want = tapWant.current;
    window.clearTimeout(tapTimer.current);
    tapTimer.current = 0;
    tapWant.current = null;
    if (keep && want && want !== "replay") setPlaying(want === "play");
  };
  const dropTapRef = useRef(dropTap);
  useEffect(() => {
    dropTapRef.current = dropTap;
  });
  // Cancelled when the reel stops being the one on screen or reaches its end, kept (as the state asked for) when a
  // sheet opens over it or the page goes to the background.
  useEffect(() => {
    dropTapRef.current(active && (held || summaryOpen));
  }, [active, held, summaryOpen, pb.ended]);
  useEffect(() => {
    const onHide = () => document.hidden && dropTapRef.current(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      window.clearTimeout(tapTimer.current);
    };
  }, []);
  const prefs = usePrefs();
  const opening0 = pb.seg === 0;
  // The first frame a new user sees before it plays (the signed-out preview, or a phone waiting on "Tap to play with
  // sound") is the built, rich moment of the opening beat, held completely still, never its empty first instant.
  const still = (poster || gated || pb.blocked) && opening0 && !pb.playing && pb.elapsed < 0.05;
  const fraction = still ? 0.92 : pb.duration > 0 ? pb.t / pb.duration : 0;
  // The still's caption: the hook's first phrase fully lit ("A chef never eats"), which makes people want the rest.
  // While a line's voice hasn't started (loading, the clip's lead-in), no word is "being said" yet.
  const capFraction = still ? Math.max(0, (pb.words[4] ?? 0.35) - 0.005) : pb.lineWaiting ? -0.01 : fraction;
  const kind = pb.segment.kind;
  const isQuiz = kind === "quiz" || kind === "explain";
  const stageKey = isQuiz ? `q${pb.segment.beatIndex}` : pb.segment.key;
  const quizBeat = [...script.beats].reverse().find((b) => b.scene?.objects?.length);
  const top = chrome.topInset ?? 0;
  const bottom = chrome.bottomInset;
  const opening = pb.seg === 0;
  const muted = prefs.muted;
  const hits = useHitCount(script.headline, pb.segments[0]?.text ?? "", opening ? pb.words : NO_WORDS, opening ? fraction : 0);
  // How many of this beat's key words (the yellow ones) have been said: each one lands a hit on the graphic, so
  // the picture punches in time with the voice.
  const keyWords = useMemo(() => markupWords(pb.segment.text).flatMap((w, i) => (w.color ? [i] : [])), [pb.segment.text]);
  const keyHit = still || isQuiz ? 0 : keyWords.filter((i) => (pb.words[i] ?? 1) <= fraction).length;
  // Under the top chip (the demo layout: chip and wordmark on top, everything else is the scene).
  const below = top + 58;
  // The tallest caption this beat will show (measured), so the stage ends above it: with a fixed line, a four-line
  // caption ran up over the bottom of the picture and the guide's legs.
  const [capH, setCapH] = useState(0);
  // The summary opened from the account row grows up over the captions: they step aside while it's open.
  const [blockOpen, setBlockOpen] = useState(false);
  // The account block's real height (measured, closed): the captions always sit above it. CAP_LIFT assumed a one-line
  // caption under the account row, and a block that came out taller (a long title wrapping, a big text size) ran into
  // the captions (Dec 2026).
  const blockRef = useRef<HTMLDivElement>(null);
  const [blockH, setBlockH] = useState(0);
  useEffect(() => {
    const el = blockRef.current;
    if (!el) return;
    // Not while the summary is open (data-open): it grows up over the captions, which step aside for it.
    const measure = () => {
      if (!el.dataset.open) setBlockH(Math.round(el.getBoundingClientRect().height));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // At least CAP_LIFT, and always clear of the block (it sits at bottom + 16) by 10 px.
  const capLift = blockH ? `max(${CAP_LIFT}, ${blockH + 26}px)` : CAP_LIFT;
  const midCaptions = spool.style?.position === "middle";
  const capBottom = `calc(${bottom}px + ${capLift})`;
  const stageBottom = midCaptions ? bottom + RAIL_TOP : `calc(${bottom}px + ${capLift} + ${capH || CAP_FALLBACK}px + ${CAP_GAP}px)`;
  const heart = useDoubleTapHeart();
  // Liked (per reel): the rail's heart and a double tap on the reel are the same like.
  const [likedId, setLikedId] = useState<string | null>(null);
  const liked = likedId === reel.id;
  // "Know someone studying this?" once per visit, once the quiz is answered (or the reel ends): two-thirds of the way
  // in, it covered the payoff, the one screen people screenshot.
  const [nudge, setNudge] = useState<"off" | "on" | "done">("off");
  const nudgeable = Boolean(onShare) && active && !preview && !record && (pb.quiz.revealed || pb.ended);
  useEffect(() => {
    if (!nudgeable || nudge !== "off") return;
    let seen = false;
    try {
      seen = sessionStorage.getItem("unspool:share-nudge") === "1";
      sessionStorage.setItem("unspool:share-nudge", "1");
    } catch {}
    const id = requestAnimationFrame(() => {
      setNudge(seen ? "done" : "on");
      if (!seen) track("share_prompt_shown");
    });
    return () => cancelAnimationFrame(id);
  }, [nudgeable, nudge]);
  const nudgeShown = nudge === "on" && active && !held && Boolean(onShare);
  // Room above the quiz card for the nudge, kept from the start of the quiz when it is still to come this visit (read
  // once): made at the reveal, it pushed the card down 33 px the frame after the verdict.
  const [nudgeDue] = useState(() => {
    try {
      return sessionStorage.getItem("unspool:share-nudge") !== "1";
    } catch {
      return false;
    }
  });
  const nudgeRoom = nudgeDue && Boolean(onShare) && !preview && !record;
  const toggleMute = () => {
    if (pb.blocked) {
      // A phone waiting for its first tap: a tap on the speaker means "sound on", never "start muted" (it read as
      // muted only because nothing was playing yet).
      setPrefs({ muted: false, autoMuted: false });
      pb.toggle();
      return;
    }
    setPrefs({ muted: !getPrefs().muted, autoMuted: false });
    // Inside the tap: unlock the clips on phones and carry on where it is (never restart the reel).
    pb.resume();
  };
  // The side buttons' handlers keep their identity across the reel's frames (so the buttons aren't drawn again) and
  // always run the latest version.
  const latest = useRef({ toggleMute, replay });
  useEffect(() => {
    latest.current = { toggleMute, replay };
  });
  const onToggleMute = useCallback(() => latest.current.toggleMute(), []);
  const onReplay = useCallback(() => latest.current.replay(), []);
  const openSummary = useCallback(() => setSummaryOpen(true), []);
  const onLike = useCallback((on: boolean) => setLikedId(on ? reel.id : null), [reel.id]);
  const stageBox = useMemo(
    () => ({ top: below, bottom: stageBottom, right: preview ? 0 : STAGE_SIDE + STAGE_NUDGE, left: preview ? 0 : STAGE_SIDE - STAGE_NUDGE }),
    [below, stageBottom, preview],
  );
  const bands = useMemo(
    () => ({ top: below, width: preview ? 0 : STAGE_SIDE - 14, leftBottom: bottom + (record ? 16 : BLOCK_TOP), rightBottom: bottom + (record ? 16 : RAIL_SPAN + 8) }),
    [below, preview, bottom, record],
  );
  // The owner's Pro reel style (only ever set on their own documents). A rendered video keeps its own look.
  const look = spool.style;
  const paper = look?.theme === "paper" && !pb.videoMode;

  // Hold-to-2x: a timer starts on press; letting go (or leaving) before it fires is just a tap.
  const hold = useRef<{ timer: number; fired: boolean }>({ timer: 0, fired: false });
  const endHold = () => {
    window.clearTimeout(hold.current.timer);
    if (getPrefs().boost) setPrefs({ boost: false });
  };
  useEffect(() => () => {
    window.clearTimeout(hold.current.timer);
    if (getPrefs().boost) setPrefs({ boost: false });
  }, []);

  // The music bed (ducked under the voice) and the sound effects for the reel on screen (sfx.ts).
  useReelSound(pb, {
    id: reel.id,
    index: reel.index,
    active,
    mode: preview ? "off" : record ? "record" : "live",
    muted,
    music: prefs.music !== false,
    videoMusic: pb.videoMode && Boolean(reel.video?.music),
    advancing: Boolean(onAdvance) && reel.index < total && !held && !summaryOpen,
    hits: keyHit + hits,
    answer: script.quiz.answer,
  });

  // M mutes / unmutes the reel that's playing; Space plays / pauses it.
  const keys = useRef({ toggle: pb.toggle, held: false });
  useEffect(() => {
    keys.current = { toggle: (pb.ended || gated) && replayGate ? replayGate : pb.toggle, held: held || summaryOpen };
  });
  useEffect(() => {
    if (!active || preview || record) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "m" && e.key !== "M" && e.key !== " ") return;
      // Handled already by another reel (see reelKeys).
      if (e.metaKey || e.ctrlKey || e.altKey || reelKeys.has(e)) return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable)) return;
      if (e.key === " ") {
        // Not the reel sliding out or one under a sheet (an open sheet keeps its keys), and a focused button keeps Space.
        if (e.repeat || keys.current.held || (t instanceof HTMLElement && t.closest("button,a,[role=button]"))) return;
        reelKeys.add(e);
        e.preventDefault();
        keys.current.toggle();
        return;
      }
      reelKeys.add(e);
      e.preventDefault();
      setPrefs({ muted: !getPrefs().muted, autoMuted: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, preview, record]);

  return (
    <div className="relative h-full w-full touch-manipulation select-none overflow-hidden text-white [container-type:size] [-webkit-touch-callout:none]" style={{ ...reelVars(reel.index), ...reelStyleVars(look), ...(paper ? { filter: "invert(1) hue-rotate(180deg)" } : {}) }} data-reel-theme={paper ? "paper" : undefined} onClick={(e) => {
        // A hold for 2x ends in a click too: don't let it pause the reel.
        if (hold.current.fired) {
          hold.current.fired = false;
          return;
        }
        if (heart.onTap(e)) {
          // A double tap likes the reel (never unlikes it), and the rail's heart fills to match.
          setLikedId(reel.id);
          // The second tap of a like: the first tap's pause hasn't happened yet, so cancel it.
          dropTap(false);
          return;
        }
        // Not the reel on screen (it's sliding out, or in): only unlock sound inside this tap. Starting it played the
        // reel that was leaving over the one arriving.
        if (!active) {
          unlockVoice();
          unlockReelAudio();
          return;
        }
        // Waiting on "Tap to play with sound": start right here, inside the tap, which phones need to allow sound.
        if (pb.blocked) {
          pb.toggle();
          return;
        }
        // Decided now, applied after the double-tap window (a tap that lands just after the window is a fresh tap
        // with the same meaning, never a second flip).
        const want = tapWant.current ?? pb.tapIntent();
        window.clearTimeout(tapTimer.current);
        tapWant.current = want;
        tapTimer.current = window.setTimeout(() => {
          tapTimer.current = 0;
          tapWant.current = null;
          if (want === "replay") replay();
          else pb.setPlaying(want === "play");
        }, SINGLE_TAP_MS);
      }}
      onPointerDown={(e) => {
        // A hold that ended without a click (the finger drifted into a scroll) mustn't swallow this next tap.
        hold.current.fired = false;
        // Hold the right side of the reel (not a button) to play at 2x, like TikTok.
        if (preview || !active || (e.target as HTMLElement).closest("button,a,input,textarea")) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX - box.left < box.width * 0.6) return;
        window.clearTimeout(hold.current.timer);
        hold.current.timer = window.setTimeout(() => {
          hold.current.fired = true;
          // A press held for 2x isn't a pause: drop a tap still waiting from just before it.
          dropTapRef.current(false);
          setPrefs({ boost: true });
        }, 260);
      }}
      onPointerUp={endHold}
      onPointerCancel={endHold}
      onPointerLeave={endHold}
      onContextMenu={(e) => hold.current.fired && e.preventDefault()}
      data-testid="reel-view" data-seg={pb.segment.key} data-playing={pb.playing ? "1" : "0"}>
      <motion.div
        className="absolute inset-0"
        animate={preview ? undefined : { scale: [1.07, 1], rotate: [pb.seg % 2 ? 1.2 : -1.2, 0] }}
        transition={{ duration: 0.45, ease: [0.2, 0.9, 0.2, 1] }}
      >
      <ReelMedia
        index={reel.index}
        active={active}
        onScreen={onScreen || active}
        playing={pb.playing}
        still={still}
        muted={muted || preview}
        pulse={pb.seg}
        hit={keyHit}
        videoUrl={pb.videoMode ? videoSrc : undefined}
        videoRef={pb.videoRef}
        stageKey={stageKey}
        // Equal room on both sides, so the picture sits in the middle of the screen (it was centred in the space left of the
        // side buttons, which put everything to the left).
        stageBox={stageBox}
        // The background shapes keep to the sides, outside the stage (and the picture's push-in past it): the left
        // band runs down to the account row, the right one stops above the side buttons.
        bands={bands}
        stage={
          // A reel sliding in under a swipe shows its first frame (it slid in as an empty frame and popped in at halfway).
          (active || onScreen || pb.seg > 0 || still) && !isQuiz
            ? { visual: pb.segment.visual, script, progress: fraction, last: reel.index === total, teaser, pulse: hits, scene: pb.segment.kind === "beat" ? script.beats[pb.segment.beatIndex]?.scene : undefined, mood: pb.segment.kind === "beat" ? script.beats[pb.segment.beatIndex]?.mood : undefined, say: pb.segment.kind === "beat" ? script.beats[pb.segment.beatIndex]?.say : undefined, timing: { speech: pb.segment.speech, words: pb.words, duration: pb.duration } }
            : isQuiz && quizBeat
              ? // The story's last 3D scene keeps playing behind the quiz, and its mood reacts to the answer.
                { visual: quizBeat.visual, script, progress: 1, last: reel.index === total, pulse: 0, scene: quizBeat.scene, mood: !pb.quiz.revealed ? "calm" : pb.quiz.selected === script.quiz.answer ? "win" : "warn", bare: true }
              : null
        }
      />
      </motion.div>

      {/* 2x while held */}
      <AnimatePresence>
        {prefs.boost && active && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/60 px-3.5 py-1.5 font-hook text-[13px] font-extrabold text-white"
            style={{ top: below - 6 }}
            data-testid="boost"
          >
            2x <span aria-hidden>▶▶</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top: the document chip, as in the demo ("| AP STATS · UNIT 3"), and the wordmark */}
      {!preview && !record && (
        <div className="pointer-events-none absolute inset-x-0 z-10 flex items-start justify-between px-3.5" style={{ top: top + 14 }}>
          <span className={`${unlockAll ? "max-w-[56%]" : "max-w-[72%]"} flex min-w-0 items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-[3px] font-hook text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-white backdrop-blur-[2px]`} data-testid="reel-chip">
            <ChipLabel doc={spool.title ?? spool.fileName} index={reel.index} />
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {unlockAll && (
              <button
                type="button"
                onClick={(e) => {
                  // Like every other control on the reel: its tap mustn't also reach the reel (it played the reel on
                  // under the paywall).
                  e.stopPropagation();
                  unlockAll();
                }}
                className="pointer-events-auto rounded-full bg-thread px-2.5 py-[3px] font-hook text-[10.5px] font-extrabold text-paper shadow-[0_2px_8px_rgba(0,0,0,.35)]"
                data-no-press
                data-testid="unlock-bar"
              >
                Unlock all
              </button>
            )}
            {/* A chosen speed applies to every reel: say so on the reel (it was a hidden setting). */}
            {prefs.speed !== 1 && (
              <span className="rounded-full bg-black/70 px-2 py-[3px] font-hook text-[10.5px] font-extrabold tabular-nums text-white" data-testid="speed-pill">
                {prefs.speed}x
              </span>
            )}
            <span className="rounded-full bg-thread px-2.5 py-[3px] font-hook text-[10.5px] font-extrabold tabular-nums text-[#08110e] shadow-[0_2px_8px_rgba(0,0,0,.35)]" data-testid="reel-pill">
              {reel.index}/{Math.max(total, reel.index)}
            </span>
          </span>
        </div>
      )}

      {/* Bottom shade so the account row reads on any frame (the demo's gradient, no flat band) */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-[34%] bg-gradient-to-t from-black/70 via-black/30 to-transparent" />

      {/* Recording: the chip and a small watermark, nothing that only makes sense in the app */}
      {record && (
        <div className="pointer-events-none absolute inset-x-0 z-10 flex items-start justify-between px-3.5" style={{ top: top + 14 }}>
          <span className="flex min-w-0 max-w-[64%] items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-[3px] font-hook text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-white">
            <ChipLabel doc={spool.title ?? spool.fileName} index={reel.index} />
          </span>
          <span className="rounded-full bg-black/60 px-2.5 py-[3px] font-hook text-[10.5px] font-extrabold tracking-[0.02em] text-white" data-testid="record-watermark">
            unspool<span className="text-thread">.cc</span>
          </span>
        </div>
      )}

      {/* Progress along the very bottom: drag or tap it to jump anywhere in the reel */}
      {!preview && !record && (
        <Timeline progress={pb.progress} onSeek={pb.seek} />
      )}

      {/* Quiz: an overlay card inside the frame */}
      {/* The quiz is the moment: the scene dims behind it and the card sits centre stage */}
      {/* Under the top chip (z-10), which stays readable: the dim covered it too and the reel lost its name mid-quiz. */}
      {/* The dim, the card and the captions fade in and out (they used to snap on and off in one frame). */}
      <AnimatePresence initial={false}>
        {isQuiz && <motion.div key="quiz-dim" aria-hidden className="pointer-events-none absolute inset-0 z-[9] bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={QUIZ_FADE} />}
      </AnimatePresence>
      <AnimatePresence initial={false}>
      {isQuiz && (
        // The share nudge drops in over the top of this area once the quiz is answered: the card moves down out of its
        // way (on a short phone it covered the sticker and the verdict).
        // The whole width, centred: the right rail steps aside during the quiz (with its gutter kept, the card sat squeezed
        // to the left of the frame). It stops above the mute button, which stays.
        <motion.div key="quiz-card" className="absolute inset-x-3 z-20 flex items-center justify-center" style={{ top: below + (nudgeRoom ? 70 : 4), bottom: bottom + (record ? 20 : 58) }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none" }} transition={QUIZ_FADE}>
          <div className="h-full w-full max-w-[440px]">
          <QuizCard quiz={script.quiz} state={pb.quiz} waitLeft={pb.quizWaitLeft} progress={kind === "quiz" && !pb.lineWaiting ? fraction : kind === "quiz" ? 0 : undefined} timing={{ speech: pb.segment.speech, words: pb.words }} teach={teach} onAnswer={(i) => {
            // Inside the tap: wake the sound engine so the verdict's chime / thud plays (it waits for it if needed).
            if (!preview && !record) unlockReelAudio();
            pb.answer(i);
            // Teams progress: the server checks who's signed in and whether the answer is right
            if (!spool.id.startsWith("share-") && spool.id !== "demo") void fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reelId: reel.id, answer: i }), keepalive: true }).catch(() => undefined);
          }} />
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Burned-in captions, lower third (already in the frames when playing a rendered video) */}
      <AnimatePresence initial={false}>
      {!isQuiz && !pb.burnedCaptions && (
        <motion.div key="captions" className="pointer-events-none absolute left-[46px] right-[66px] z-10" style={midCaptions ? { top: "50%", y: "-50%" } : { bottom: capBottom }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={QUIZ_FADE}>
          <div className={`pointer-events-auto transition-opacity duration-200 ${blockOpen ? "opacity-0" : ""}`}>
            <Captions text={pb.segment.text} words={pb.words} fraction={capFraction} variant={look?.captions} lit={still} onHeight={setCapH} />
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Right rail, as in the demo: like, summary, share, save, more, and the audio square. It (and the caption block)
          grow only when the reel itself is wide (a full-screen iPad), not on any iPad: in the phone-width column the
          iPad layout shows, 1.6x made them huge. */}
      {!record && (<>
      {/* Steps aside while the quiz card takes the whole width (back for the outro). */}
      <div className={`absolute right-2 z-20 origin-bottom-right transition-opacity duration-300 @min-[560px]:right-5 @min-[560px]:scale-[1.6] ${isQuiz ? "pointer-events-none opacity-0" : ""}`} style={{ bottom: bottom + 96 }} aria-hidden={isQuiz || undefined}>
        <ActionRail playing={pb.playing} reelId={reel.id} title={script.title} muted={muted || preview} onToggleMute={onToggleMute} onReplay={onReplay} onMore={onMore} onShare={onShare} onComments={openSummary} liked={liked} onLike={onLike} />
      </div>

      {/* Account row, caption, audio line and the mute button (the demo's bottom block) */}
      {/* Hidden during the quiz, which takes the bottom of the frame. */}
      <div ref={blockRef} data-open={blockOpen ? "1" : undefined} className={`absolute inset-x-0 z-20 origin-bottom-left px-3.5 pr-16 transition-opacity duration-300 @min-[560px]:scale-[1.6] ${isQuiz ? "pointer-events-none opacity-0" : ""}`} style={{ bottom: bottom + 16 }}>
        <CaptionBlock title={script.title} hook={script.headline} docName={spool.title ?? spool.fileName} summary={script.summary} sensitive={spool.sensitive} lang={scriptLang(script)} onOpenChange={setBlockOpen} />
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleMute();
        }}
        aria-label={muted ? "Unmute" : "Mute"}
        // A 44 px hit box round the 34 px button (a near miss paused the reel instead).
        className="absolute right-3 z-20 rounded-full bg-black/40 p-2 text-white before:absolute before:-inset-[5px] before:content-['']"
        style={{ bottom: bottom + 16 }}
      >
        <VolumeIcon size={18} muted={muted || preview} />
      </button>
      </>)}

      {/* Taps and presses on the sheet stay on the sheet: they bubbled to the reel and played it behind the summary. */}
      {/* Its own look: off-white on a dark neutral surface with the reel's accent for labels and numbers (the reel's
          tinted surface made it olive on olive). The variables reach the sheet through this wrapper. */}
      <div className="contents" style={SUMMARY_TONE} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <Sheet open={summaryOpen} onClose={() => setSummaryOpen(false)} label="Reel summary" maxHeight="72dvh">
          <ReelSummary script={script} index={reel.index} sensitive={spool.sensitive} />
        </Sheet>
      </div>

      {/* Share nudge */}
      <AnimatePresence>
        {nudgeShown && onShare && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute left-3 right-14 z-30 flex items-center gap-3 rounded-[14px] bg-black/75 px-3.5 py-2.5 text-white backdrop-blur-[2px]"
            style={{ top: below + 6 }}
            onClick={(e) => e.stopPropagation()}
            data-testid="share-nudge"
          >
            <span className="flex-1 text-[13.5px] font-semibold leading-snug">Know someone studying this?</span>
            <button
              type="button"
              onClick={() => {
                track("share_prompt_tapped");
                setNudge("done");
                onShare();
              }}
              className="rounded-full bg-thread px-3.5 py-1.5 text-[13px] font-semibold text-[#0f1d18]"
            >
              Share
            </button>
            <button type="button" aria-label="Close" onClick={() => setNudge("done")} className="flex h-8 w-8 items-center justify-center text-white/70">
              <X size={16} strokeWidth={2} aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Paused */}
      <AnimatePresence>
        {/* Only once it has really been paused (or a phone is waiting for a tap): never over the first frame while it starts. */}
        {/* Not under a sheet, or on a reel sliding out under a swipe (paused where it was): the icon popped in and out. */}
        {!pb.playing && active && !held && !pb.ended && !record && (pb.blocked || pb.elapsed > 0.05) && (
          <motion.div
            initial={{ opacity: 0, scale: 1.25 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center ${pb.blocked ? "bg-black/40" : ""}`}
          >
            {/* Waiting for the first tap (a phone, a shared link): the frame dims and the play button is big and solid, so
                it reads as the one thing to do, not a label floating over the picture. */}
            <div className="flex flex-col items-center gap-3">
              <div
                className={`flex items-center justify-center rounded-full pl-1.5 ${pb.blocked ? "h-[92px] w-[92px] bg-white text-[#08110e] shadow-[0_10px_30px_rgba(0,0,0,.45)]" : "h-[76px] w-[76px] bg-black/30 text-white/90 backdrop-blur-[2px]"}`}
                data-testid="paused"
              >
                <PlayIcon size={36} />
              </div>
              {pb.blocked && <span className="rounded-full bg-black/70 px-4 py-2 text-[15px] font-semibold text-white">{pb.voiceless && !pb.deviceVoice ? "Tap to play" : "Tap to play with sound"}</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* The voice is late (loading, or stalled): a small cue, so a reel that shows playing never just sits frozen. */}
      <AnimatePresence>
        {pb.buffering && pb.playing && active && !held && !preview && !record && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
            data-testid="buffering"
          >
            <span aria-label="Loading" className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/25 border-t-white/90" />
          </motion.div>
        )}
      </AnimatePresence>
      {/* No voiceover yet (it's still being made, or it failed and is being redone): the captions run on their own
          clock and say so calmly, instead of the phone's robotic voice reading it. Not on the public demo or a shared
          link: the demo has no voiceover by design, and a visitor isn't waiting on a repair. */}
      {active && !preview && !record && pb.voiceless && !pb.deviceVoice && !isQuiz && spool.id !== "demo" && !spool.id.startsWith("share-") && (
        <div className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[12px] font-semibold text-white/85" style={{ top: below - 4 }} data-testid="voice-coming">
          Voice is on its way
        </div>
      )}
      {active && !preview && !record && prefs.autoMuted && prefs.muted && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPrefs({ muted: false, autoMuted: false });
            // Carry on from here with sound (restarting the reel made it repeat itself).
            pb.resume();
          }}
          className="absolute left-1/2 top-[50%] z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-thread px-4 py-2.5 text-[14px] font-semibold text-[#08110e] shadow-[0_6px_18px_rgba(0,0,0,.35)]"
        >
          <VolumeIcon size={17} muted strokeWidth={2} /> Tap for sound
        </button>
      )}
      {!preview && !record && (
        <>
          {active && <BeatPop seg={pb.seg} />}
          {heart.layer}
        </>
      )}
      {gated && onScreen && replayGate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            replayGate();
          }}
          aria-label="Watch again with the free trial"
          className="absolute inset-0 z-40 cursor-pointer bg-black/25"
          data-no-press
          data-testid="replay-gate"
        >
          <span className="absolute left-1/2 top-[59%] flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-black/70 py-1.5 pl-1.5 pr-4 text-[15px] font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,.35)] backdrop-blur-[2px]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-thread pl-0.5 text-[#08110e]">
              <PlayIcon size={20} />
            </span>
            Watch again
          </span>
        </button>
      )}
      {endShown && <DocumentEnd spool={spool} switches={sw} onClose={() => setEndClosed(true)} />}
      {overlay}
    </div>
  );
}

/** The summary sheet's text without the voice marks. Deleting every * # ^ ~ also took the ones that belong to the
 * words ("the #1 cause" read "the 1 cause", "~5 km" lost its "about"); the markup parser keeps those. */
const plainText = (t: string) => stripMarkup(t);

/** How long a single tap waits before it pauses or plays: past the double-tap (like) window in gimmicks.tsx (300 ms),
 * so a slightly slow double tap is a like only, never a like and a pause. */
const SINGLE_TAP_MS = 320;

/** The quiz's dim, card and the captions cross over in this (no one-frame cut at quiz entry and exit). */
const QUIZ_FADE = { duration: 0.22, ease: "easeOut" } as const;

/** "AP STATS  PART 4": the document's name (cut short to fit) and, always visible, which part this reel is. */
const ChipLabel = memo(function ChipLabel({ doc, index }: { doc: string; index: number }) {
  const name = doc.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[+_]+/g, " ").replace(/\s+/g, " ").trim();
  // A long name is cut at a word ("STRESS IS YOUR BODY'S…"), not mid-word ("…BODY'S REACT…").
  const short = name.length > 30 ? `${name.slice(0, 30).replace(/\s+\S*$/, "").replace(/[\s,:;·-]+$/, "")}…` : name;
  return (
    <>
      <span className="min-w-0 truncate">{short}</span>
      <span className="shrink-0 text-thread">Part {index}</span>
    </>
  );
});

/** The reel as text: its summary, the points it makes in order, and its quick-check question. Its title is cased like
 * the reel's name under the account (lower-casing every letter read "Dna", "Ai" and "egypt"). */
/** The summary sheet's surface: a dark neutral (not the reel's tint) with off-white text. */
const SUMMARY_TONE = { "--surface": "#121514", "--border": "rgba(255,255,255,0.10)", "--ink": "#f3f5f0", "--muted": "rgba(243,245,240,0.62)" } as React.CSSProperties;
/** Section labels in the reel's own type: the chip's bold caps, in the reel's accent. */
const SUMMARY_LABEL = "font-hook text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-thread";

function ReelSummary({ script, index, sensitive }: { script: ReelDTO["script"] & object; index: number; sensitive?: boolean }) {
  const points = script.beats.slice(1).map((b) => plainText(b.say)).filter(Boolean);
  return (
    <div data-testid="reel-summary" onClick={(e) => e.stopPropagation()}>
      <div className={SUMMARY_LABEL}>Reel {index} summary</div>
      <h2 className="mt-2 font-display text-[26px] leading-[1.08] text-ink">{sentenceCase(script.title, scriptLang(script))}</h2>
      <p className="mt-3 text-[16px] font-medium leading-[1.5] text-ink/90">
        <MarkedText text={script.summary} />
      </p>
      {points.length > 0 && (
        <>
          <div className={`${SUMMARY_LABEL} mt-6`}>What it covers</div>
          <ol className="mt-3 space-y-3">
            {points.map((p, i) => (
              <li key={i} className="flex gap-3 text-[15px] font-medium leading-[1.45] text-ink/90">
                <span className="mt-[-1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-thread/15 font-hook text-[12px] font-extrabold tabular-nums text-thread" aria-hidden>
                  {i + 1}
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {/* The quiz as its own card, a step lighter than the sheet, with the answer shown outright. */}
      <div className="mt-6 rounded-[18px] border border-white/10 bg-[#1c201e] p-4">
        <div className={SUMMARY_LABEL}>Quick check</div>
        <p className="mt-2 text-[16px] font-semibold leading-snug text-ink">{plainText(script.quiz.question)}</p>
        <div className="mt-3 flex items-center gap-2.5 rounded-[12px] bg-thread px-3 py-2.5 text-[15px] font-semibold text-[#08110e]">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#08110e] text-thread" aria-hidden>
            <Check size={13} strokeWidth={3} />
          </span>
          <span>
            <span className="sr-only">Answer: </span>
            {plainText(script.quiz.options[script.quiz.answer] ?? "")}
          </span>
        </div>
      </div>
      {sensitive && <p className="mt-4 text-[12px] text-muted">A summary, not legal or financial advice.</p>}
    </div>
  );
}


const RESUME_KEY = "unspool:reel-resume";
/** The beat the reel on screen was on, kept for an hour in this tab (a reload, or the phone closing the tab). */
function readResume(id: string): number | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const r = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? "null") as { id: string; seg: number; at: number } | null;
    return r && r.id === id && Date.now() - r.at < 3600e3 ? r.seg : undefined;
  } catch {
    return undefined;
  }
}
function writeResume(r: { id: string; seg: number } | null) {
  try {
    if (r) sessionStorage.setItem(RESUME_KEY, JSON.stringify({ ...r, at: Date.now() }));
    else sessionStorage.removeItem(RESUME_KEY);
  } catch {}
}
/** Forget where reel `id` was (only its own entry: another reel's is left as it is). */
function clearResume(id: string) {
  if (readResume(id) !== undefined) writeResume(null);
}

/**
 * The reel's timeline: a thin bar along the bottom that thickens under a finger. Drag along it (or tap) to jump to
 * that part of the reel; it lets go of the drag before the feed can take it as a swipe.
 */
function Timeline({ progress, onSeek }: { progress: number; onSeek: (fraction: number) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const at = (x: number) => {
    const r = bar.current?.getBoundingClientRect();
    return r && r.width ? Math.max(0, Math.min(1, (x - r.left) / r.width)) : 0;
  };
  const shown = drag ?? Math.min(1, progress);
  // iOS can still hand a drag on the bar to the scroll-snap feed: cancel the browser's scroll here.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const stop = (e: TouchEvent) => e.cancelable && e.preventDefault();
    el.addEventListener("touchmove", stop, { passive: false });
    return () => el.removeEventListener("touchmove", stop);
  }, []);
  return (
    <div
      ref={bar}
      role="slider"
      aria-label="Reel timeline"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown * 100)}
      tabIndex={-1}
      data-testid="reel-timeline"
      className="absolute inset-x-0 bottom-0 z-[25] flex h-6 touch-none items-end"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(at(e.clientX));
      }}
      onPointerMove={(e) => {
        if (drag === null) return;
        e.stopPropagation();
        setDrag(at(e.clientX));
      }}
      onPointerUp={(e) => {
        if (drag === null) return;
        e.stopPropagation();
        onSeek(at(e.clientX));
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <div className={`relative w-full bg-white/25 transition-[height] duration-150 ${drag !== null ? "h-[6px]" : "h-[3px]"}`}>
        <div className="h-full bg-white" style={{ width: `${shown * 100}%` }} />
        {drag !== null && <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${shown * 100}%` }} />}
      </div>
    </div>
  );
}
