"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "../analytics/track";
import { getPrefs } from "./prefs";
import { DIFFICULTY, KEY_SPEED, getGameSettings, rulesFromSettings, useGameSettings, type Difficulty, type Rules } from "../game/game-settings";
import { playbackSession } from "./audio-session";

// Little synthesized sounds (Web Audio, no files): a bright blip per catch that climbs with the streak, a chime on a
// streak bonus, a low buzz for a distraction, a falling tune on game over. Silent while the app's sound is off; the
// audio context starts on the first touch (phones only allow sound after a tap).
let actx: AudioContext | null = null;
function audio() {
  if (typeof window === "undefined" || getPrefs().muted || !getGameSettings().sound) return null;
  try {
    playbackSession();
    actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (actx.state === "suspended") void actx.resume();
    return actx;
  } catch {
    return null;
  }
}
/**
 * Sound only once the player has touched this game (a tap or an arrow key). The loading screen's game starts by
 * itself, and its misses were buzzing while someone was only watching the search card or the Studio.
 */
let armed = false;
function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
  if (!armed) return;
  const a = audio();
  if (!a || a.state !== "running") return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
const sfx = {
  catch: (streak: number) => tone(520 * Math.pow(2, Math.min(streak, 8) / 12), 0.11, "triangle", 0.16),
  bonus: () => (tone(784, 0.1, "triangle", 0.14), tone(1175, 0.16, "triangle", 0.14, 0.08)),
  miss: () => tone(160, 0.22, "sawtooth", 0.09, 0, 90),
  over: () => [523, 415, 330, 220].forEach((f, i) => tone(f, 0.18, "triangle", 0.13, i * 0.13)),
};

// "Catch the key ideas": the loading screen's mini game. A spool follows your finger along the bottom; key ideas
// fall as lime pills and wind onto it, while "scroll" distractions fall too: catch three of those and it's over.
// It speeds up as the score climbs. Not a quiz, just something to do while the reels are made.

const GOOD = ["key idea", "fact", "date", "formula", "cause", "effect", "term", "name", "rule", "example"];
const BAD = "📱 scroll";
const BEST_KEY = "unspool:game-best";

/** good: a key idea (+1). gold: an exam tip (+5, rare, fast). heart: one life back (rare, only when one's lost).
 * blink: a few seconds where the spool jumps straight to your finger. bad: a distraction. */
type Kind = "good" | "gold" | "heart" | "blink" | "bad";
/** How fast the spool can travel after a tap somewhere else (play-area widths per second), so a tap far away
 * doesn't teleport it. Once it has caught up with your finger, dragging follows it closely again. */
const MAX_SPEED = 1.9;
const BLINK_S = 5;
/** A crusher: a bar across the lane with one gap. Being anywhere but the gap when it reaches you costs a life. */
type Crusher = { id: number; y: number; gapX: number; gapW: number; v: number; el: HTMLDivElement | null; done: boolean };
const CRUSH_H = 18;
type Drop = { id: number; x: number; y: number; good: boolean; kind: Kind; word: string; v: number; sway: number; phase: number; el: HTMLSpanElement | null };
/** The walls close in as the score climbs: each side's share of the width, capped so a lane always stays open. */
const wallFor = (score: number, from = 6) => Math.min(0.27, Math.max(0, (score - from) * 0.0065));

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function ThreadGame({
  height: H = 250,
  onOver,
  className = "mt-6",
  rules,
  autoStart = true,
  onMode,
  pauseSignal = 0,
}: {
  /** Bump to pause the round from outside (the Game page's exit-full-screen button). */
  pauseSignal?: number;
  /** Told whenever a round starts, pauses or ends (the Game page hides its full-screen buttons mid-round). */
  onMode?: (mode: "idle" | "play" | "paused" | "over") => void;
  /** The loading screen starts by itself; the Game page waits for its Start button. */
  autoStart?: boolean;
  height?: number;
  /** Called with the score when a round ends (the Game page's daily challenge). */
  onOver?: (score: number, difficulty: Difficulty) => void;
  className?: string;
  /** Fixed rules (the daily challenge). Without them a round follows the player's game settings. */
  rules?: Rules;
} = {}) {
  const overRef = useRef(onOver);
  const rulesRef = useRef(rules);
  useEffect(() => {
    overRef.current = onOver;
    rulesRef.current = rules;
  }, [onOver, rules]);
  /** The rules for this moment: fixed ones, or the player's settings (which can change between rounds). */
  const R = () => rulesRef.current ?? rulesFromSettings(getGameSettings());
  // What's drawn follows the same rules (re-rendered when the settings change).
  const settings = useGameSettings();
  const view = rules ?? rulesFromSettings(settings);
  const spoolW = view.spoolW;
  const maxLives = view.lives;
  const area = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"idle" | "play" | "paused" | "over">("idle");
  const onModeRef = useRef(onMode);
  useEffect(() => {
    onModeRef.current = onMode;
  }, [onMode]);
  useEffect(() => onModeRef.current?.(mode), [mode]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [best, setBest] = useState(0);
  const [blink, setBlink] = useState(0);
  const blinkShown = useRef(0);
  useEffect(() => {
    blinkShown.current = blink;
  }, [blink]);
  // Smoothness: the falling pills and the spool are moved straight on the DOM with GPU transforms inside one
  // requestAnimationFrame loop. React only re-renders for the score, lives and the +1 pop, never per frame.
  const layer = useRef<HTMLDivElement>(null);
  const spool = useRef<HTMLDivElement>(null);
  const [pop, setPop] = useState<{ id: number; x: number; good: boolean; pts?: number; label?: string } | null>(null);
  const s = useRef({ streak: 0, score: 0, lives: 3, drops: [] as Drop[], x: 0.5, sx: 0.5, next: 0, id: 0, last: 0, started: 0, width: 300, keys: 0, wall: 0, t: 0, spoolW: 64, blink: 0, chasing: false, crushers: [] as Crusher[], nextCrush: 0 });
  const wallL = useRef<HTMLDivElement>(null);
  const wallR = useRef<HTMLDivElement>(null);
  const placeSpool = () => {
    const st = s.current;
    if (spool.current) spool.current.style.transform = `translate3d(${st.sx * st.width - st.spoolW / 2}px,0,0)`;
  };

  // Keep the keyboard on the game: the Start / Resume / Pause buttons vanish once pressed, and Safari (iPad most of all)
  // then stopped sending key presses until the page was tapped again ("the keys disconnect").
  const focusGame = () => window.setTimeout(() => area.current?.focus({ preventScroll: true }), 0);
  const start = () => {
    focusGame();
    const w = area.current?.clientWidth ?? 300;
    layer.current?.replaceChildren();
    const rr = R();
    Object.assign(s.current, { streak: 0, score: 0, lives: rr.lives, drops: [], next: 0, last: 0, started: Date.now(), width: w, wall: 0, t: 0, x: 0.5, sx: 0.5, spoolW: rr.spoolW, blink: 0, chasing: false, crushers: [], nextCrush: 5 });
    setScore(0);
    setLives(rr.lives);
    setBlink(0);
    setMode("play");
    track("game_start");
    setBest(readBest());
  };

  // Silent until played: armed by a tap or an arrow key in this game, disarmed when it goes away.
  useEffect(() => {
    armed = false;
    return () => {
      armed = false;
    };
  }, []);
  // Already going when the loading screen opens (no "tap to play"), and back on by itself after a game over.
  useEffect(() => {
    if (!autoStart) return;
    const id = requestAnimationFrame(() => start());
    return () => cancelAnimationFrame(id);
    // start reads the latest rules through a ref, so it needn't be a dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (mode !== "over" || (!rulesRef.current && !getGameSettings().autoRestart)) return;
    const id = window.setTimeout(() => start(), 2200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);


  // Finger / mouse moves the spool.
  const move = (clientX: number) => {
    const r = area.current?.getBoundingClientRect();
    if (!r) return;
    const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    s.current.x = R().mirror ? 1 - x : x;
  };

  // Pause and resume. Resuming carries on exactly where it was (the frame clock restarts so nothing jumps).
  const pause = () => {
    focusGame(); // so P or Space can resume it straight away
    setMode((m) => (m === "play" ? "paused" : m));
  };
  const resume = () => {
    focusGame();
    s.current.last = 0;
    setMode((m) => (m === "paused" ? "play" : m));
  };
  // Paused from outside (leaving full screen mid-round): never keep playing in a layout you didn't choose.
  useEffect(() => {
    // An outside event (the exit button) drives this: syncing it into state is the point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pauseSignal) setMode((m) => (m === "play" ? "paused" : m));
  }, [pauseSignal]);
  // P, Escape or Space pause and resume; switching apps or tabs pauses by itself.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!["p", "P", "Escape", " "].includes(e.key) || (e.target as HTMLElement | null)?.closest?.("input,textarea,button,[role='dialog']")) return;
      if (mode !== "play" && mode !== "paused") return;
      e.preventDefault();
      if (mode === "play") pause();
      else resume();
    };
    const onHide = () => document.visibilityState === "hidden" && pause();
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => (window.removeEventListener("keydown", onKey), document.removeEventListener("visibilitychange", onHide));
    // pause/resume only use refs and state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Keyboards: the left and right arrows (or A and D) slide the spool. While the keys are in use, a mouse that
  // drifts over the game doesn't take the spool back (it did, so the arrows seemed to stop working).
  const lastKey = useRef(0);
  useEffect(() => {
    const dir = (k: string) => (k === "ArrowLeft" || k === "a" || k === "A" ? -1 : k === "ArrowRight" || k === "d" || k === "D" ? 1 : 0);
    const held = new Set<number>();
    const sync = () => (s.current.keys = (held.has(1) ? 1 : 0) - (held.has(-1) ? 1 : 0));
    const down = (e: KeyboardEvent) => {
      const d = dir(e.key);
      if (!d || (e.target as HTMLElement | null)?.closest?.("input,textarea")) return;
      e.preventDefault();
      armed = true;
      held.add(d);
      lastKey.current = Date.now();
      sync();
    };
    const up = (e: KeyboardEvent) => {
      const d = dir(e.key);
      if (!d) return;
      held.delete(d);
      sync();
    };
    // Focus leaving the page (or the game) can swallow the key-up: drop held keys so the spool never sticks moving.
    const clear = () => {
      held.clear();
      sync();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => (window.removeEventListener("keydown", down), window.removeEventListener("keyup", up), window.removeEventListener("blur", clear));
  }, []);

  // Keep the play area's width current (rotation, resizes) and put the spool in place on first paint.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      s.current.width = el.clientWidth;
      placeSpool();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (mode !== "play") return;
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const st = s.current;
      const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 0;
      st.last = now;
      const cfg = getGameSettings();
      const rr = R();
      const diff = DIFFICULTY[rr.difficulty] ?? DIFFICULTY.normal;
      // Starts fast and climbs quickly, then levels off past ~40 so a long run is down to skill, not an impossible wall.
      const ramp = Math.min(st.score, 40) * 0.07 + Math.max(0, st.score - 40) * 0.012;
      const speed = Math.min(5.2, 1.35 + ramp) * diff.speed * rr.speedMul;
      // spawn
      st.next -= dt;
      if (st.next <= 0) {
        const roll = Math.random();
        const kind: Kind = roll < rr.goldRate && st.score >= 4 ? "gold" : rr.hearts && roll < rr.goldRate + 0.03 && st.lives < rr.lives ? "heart" : rr.blink && roll > 0.975 && st.score >= 8 && !st.blink ? "blink" : roll > diff.bad + rr.badBoost ? "good" : "bad"; // more distractions to dodge
        const good = kind !== "bad";
        const word = kind === "gold" ? "★ exam tip" : kind === "heart" ? "♥" : kind === "blink" ? "⚡ blink" : good ? GOOD[Math.floor(Math.random() * GOOD.length)] : BAD;
        const el = document.createElement("span");
        el.textContent = word;
        const look = kind === "gold" ? "bg-[#ffd166] text-[#0f1d18] shadow-[0_0_14px_rgba(255,209,102,.6)]" : kind === "blink" ? "bg-[#72c7ff] text-[#0f1d18] shadow-[0_0_14px_rgba(114,199,255,.6)]" : kind === "heart" ? "bg-[#ff6b8a] text-white text-[14px]" : good ? "bg-thread text-[#0f1d18]" : "bg-[#e5484d] text-white shadow-[0_0_10px_rgba(229,72,77,.45)]";
        el.className = `absolute left-0 top-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold will-change-transform ${look}`;
        layer.current?.appendChild(el);
        // Only inside the open lane between the walls; later on some of them sway from side to side.
        const lane = 1 - 2 * st.wall - 0.16;
        const base = kind === "gold" ? 150 : good ? 75 + Math.random() * 45 : 95 + Math.random() * 55; // distractions drop faster
        const sway = st.score >= rr.swayFrom && Math.random() < Math.min(0.5, 0.08 + (st.score - rr.swayFrom) * 0.025) ? 0.04 + Math.random() * 0.05 : 0;
        st.drops.push({ id: ++st.id, x: st.wall + 0.08 + Math.random() * lane, y: -24, good, kind, word, v: base * speed, sway, phase: Math.random() * 6.28, el });
        st.next = Math.max(0.3, 0.72 - Math.min(st.score, 30) * 0.014) * diff.spawn;
      }
      st.t += dt;
      // the walls ease in towards where the score puts them
      st.wall += ((rr.walls ? wallFor(st.score, rr.wallStart) : 0) - st.wall) * (1 - Math.exp(-dt * 3));
      const wallPx = `${st.wall * 100}%`;
      if (wallL.current) wallL.current.style.width = wallPx;
      if (wallR.current) wallR.current.style.width = wallPx;
      // arrow keys push the target; finger and keys both stay inside the walls
      if (st.keys) st.x += st.keys * (rr.mirror ? -1 : 1) * dt * (KEY_SPEED[cfg.keySpeed] ?? 1.5);
      const half0 = st.spoolW / 2 / st.width;
      st.x = Math.min(1 - st.wall - half0, Math.max(st.wall + half0, st.x));
      // the spool glides after the finger (frame-rate independent easing), at a capped speed so a tap far away
      // doesn't teleport it; during a ⚡ blink it jumps straight there
      if (st.blink > 0) {
        st.blink = Math.max(0, st.blink - dt);
        st.sx = st.x;
        if (st.blink === 0) setBlink(0);
        else if (Math.ceil(st.blink) !== blinkShown.current) setBlink(Math.ceil(st.blink));
      } else {
        // Dragging: snappy, close tracking (like before). Right after a tap somewhere else: it travels there at a
        // capped speed instead of jumping, then goes back to close tracking once it has caught up.
        const gap = st.x - st.sx;
        if (st.chasing && Math.abs(gap) < 0.025) st.chasing = false;
        const step = gap * (1 - Math.exp(-dt * (st.keys ? 40 : 34)));
        if (st.chasing) {
          const cap = MAX_SPEED * dt;
          st.sx += Math.max(-cap, Math.min(cap, step));
        } else st.sx += step;
      }
      placeSpool();
      // crushers: a bar with one gap every few seconds once the score is high enough
      const half = st.spoolW / 2 / st.width;
      if (rr.crushers && st.score >= rr.crushFrom) {
        st.nextCrush -= dt;
        if (st.nextCrush <= 0 && layer.current) {
          const lane0 = st.wall + 0.02, lane1 = 1 - st.wall - 0.02;
          const gapW = Math.max(half * 2 + 0.1, 0.3 - Math.min(st.score, 80) * 0.0015);
          const gapX = lane0 + gapW / 2 + Math.random() * Math.max(0, lane1 - lane0 - gapW);
          const el = document.createElement("div");
          el.className = "absolute left-0 top-0 will-change-transform";
          el.style.width = "100%";
          el.style.height = `${CRUSH_H}px`;
          const bar = "rounded-[6px] bg-[repeating-linear-gradient(135deg,#e5484d_0_8px,#b8323a_8px_16px)] shadow-[0_4px_14px_rgba(229,72,77,.45)]";
          el.innerHTML = `<div class="absolute inset-y-0 left-0 ${bar}" style="width:${((gapX - gapW / 2) * 100).toFixed(2)}%"></div><div class="absolute inset-y-0 right-0 ${bar}" style="width:${((1 - gapX - gapW / 2) * 100).toFixed(2)}%"></div>`;
          layer.current.appendChild(el);
          st.crushers.push({ id: ++st.id, y: -CRUSH_H, gapX, gapW, v: 70 * Math.min(2.2, speed * 0.6), el, done: false });
          st.nextCrush = Math.max(2.6, 6.5 - Math.min(st.score, 80) * 0.045) + Math.random() * 1.5;
        }
      }
      const liveCrush: Crusher[] = [];
      for (const c of st.crushers) {
        c.y += c.v * dt;
        // Reaches the spool's row: only the gap is safe.
        if (!c.done && c.y + CRUSH_H > H - 44) {
          c.done = true;
          const safe = Math.abs(st.sx - c.gapX) <= c.gapW / 2 - half * 0.6;
          if (!safe) {
            st.streak = 0;
            if (!rr.invincible) st.lives -= 1;
            setLives(st.lives);
            sfx.miss();
            setPop({ id: c.id, x: st.sx, good: false, label: "crushed!" });
            if (c.el) c.el.style.opacity = "0.35";
          } else setPop({ id: c.id, x: c.gapX, good: true, pts: 0, label: "close one!" });
        }
        if (c.y < H + 20) {
          if (c.el) c.el.style.transform = `translate3d(0,${c.y}px,0)`;
          liveCrush.push(c);
        } else c.el?.remove();
      }
      st.crushers = liveCrush;
      // fall + catch
      const kept: Drop[] = [];
      for (const d of st.drops) {
        d.y += d.v * dt;
        if (d.sway) d.x = Math.min(1 - st.wall - 0.05, Math.max(st.wall + 0.05, d.x + Math.cos(st.t * 3 + d.phase) * d.sway * dt * 3));
        if (d.y > H - 58 && d.y < H - 22 && Math.abs(d.x - st.sx) < half + 0.06) {
          d.el?.remove();
          let pts = 0;
          if (d.kind === "blink") {
            st.blink = BLINK_S;
            setBlink(BLINK_S);
            sfx.bonus();
          } else if (d.kind === "heart") {
            st.lives = Math.min(rr.lives, st.lives + 1);
            setLives(st.lives);
            sfx.bonus();
          } else if (d.good) {
            st.streak = (st.streak ?? 0) + 1;
            pts = d.kind === "gold" ? 5 : st.streak >= 3 ? 2 : 1;
            st.score += pts;
            setScore(st.score);
            if (st.streak === 3 || d.kind === "gold") sfx.bonus();
            else sfx.catch(st.streak);
          } else {
            st.streak = 0;
            if (!rr.invincible) st.lives -= 1;
            setLives(st.lives);
            sfx.miss();
          }
          setPop({ id: d.id, x: d.x, good: d.good, pts, label: d.kind === "heart" ? "+♥" : d.kind === "gold" ? "+5 exam tip!" : d.kind === "blink" ? "⚡ blink!" : undefined });
          continue;
        }
        if (d.y < H + 10) {
          if (d.el) d.el.style.transform = `translate3d(${d.x * st.width}px,${d.y}px,0) translateX(-50%)`;
          kept.push(d);
        } else d.el?.remove();
      }
      st.drops = kept;
      if (st.lives <= 0) {
        cancelAnimationFrame(raf);
        const secs = Math.round((Date.now() - st.started) / 1000);
        track("game_over", `${st.score} pts, ${secs}s`);
        const b = rr.invincible ? readBest() : Math.max(readBest(), st.score);
        try {
          localStorage.setItem(BEST_KEY, String(b));
        } catch {}
        setBest(b);
        overRef.current?.(st.score, rr.difficulty);
        sfx.over();
        layer.current?.replaceChildren();
        st.drops = [];
        st.crushers = [];
        setMode("over");
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, H]);

  // A game left half-played (the reel arrived, or they left): still counts.
  useEffect(
    () => () => {
      const st = s.current;
      if (st.started && st.lives > 0 && st.last) track("game_over", `${st.score} pts, ${Math.round((Date.now() - st.started) / 1000)}s, unfinished`);
    },
    [],
  );

  // iOS Safari doesn't always honour touch-action on a child of a scroll-snap feed: a sideways slide with any
  // vertical drift scrolled the feed instead of moving the spool. A non-passive touchmove that cancels the
  // browser's scroll keeps every drag inside the game while it's playing (and always on the loading screen).
  const blockScroll = mode === "play" || autoStart;
  useEffect(() => {
    const el = area.current;
    if (!el || !blockScroll) return;
    const stop = (e: TouchEvent) => e.cancelable && e.preventDefault();
    el.addEventListener("touchmove", stop, { passive: false });
    return () => el.removeEventListener("touchmove", stop);
  }, [blockScroll]);

  const thread = Math.min(18, 4 + score * 0.7);
  return (
    <div
      ref={area}
      tabIndex={-1}
      onPointerDown={(e) => {
        armed = true;
        audio(); // phones only start sound after a tap
        e.stopPropagation();
        area.current?.focus({ preventScroll: true });
        // On the Game page a touch outside a round is just scrolling: only the Start / Resume / Play again buttons
        // start it. The loading screen's game still starts on any tap.
        if (mode !== "play") {
          if (!autoStart) return;
          if (mode === "paused") return resume();
          start();
        }
        s.current.chasing = true; // a tap: travel there, don't teleport
        move(e.clientX);
      }}
      onPointerMove={(e) => {
        if (mode !== "play") return;
        if (e.pointerType === "mouse" && (s.current.keys || Date.now() - lastKey.current < 2500) && e.buttons === 0) return;
        move(e.clientX);
      }}
      onClick={(e) => e.stopPropagation()}
      // The loading screen's game (autoStart) never scrolls the feed under it: between rounds (game over, "Next
      // round…") it allowed swipes, so sliding the spool slid the whole feed onto the locked next reel and back.
      // The Game page keeps scrolling outside a round.
      className={`relative ${className} ${mode === "play" || autoStart ? "touch-none" : "touch-pan-y"} select-none overflow-hidden rounded-[18px] border border-white/10 bg-black/25 outline-none`}
      style={{ height: H }}
      data-testid="thread-game"
    >
      {/* pause */}
      {mode === "play" && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => (e.stopPropagation(), pause())}
          aria-label="Pause"
          data-no-loader
          className="absolute left-1/2 top-1.5 z-20 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
          data-testid="game-pause"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
            <rect x="2" y="1" width="3" height="10" rx="1" />
            <rect x="7" y="1" width="3" height="10" rx="1" />
          </svg>
        </button>
      )}
      {/* score */}
      <div className="pointer-events-none absolute left-3 top-2.5 z-10 font-mono text-[13px] text-white/80 [text-shadow:0_1px_3px_rgba(0,0,0,.9)]">
        <span className="font-bold text-thread">{score}</span> {score === 1 ? "pt" : "pts"}{view.invincible && !rules ? <span className="ml-2 rounded-full bg-[#72c7ff]/20 px-1.5 text-[11px] font-semibold text-[#72c7ff]">invincible</span> : null}{best ? <span className="ml-2 text-white/45">best {Math.max(best, score)}</span> : null}
      </div>
      {(mode === "play" || mode === "paused") && (
        <div className="absolute right-3 top-1.5 z-10 flex gap-1 text-[22px] leading-none" aria-label={`${lives} of ${maxLives} lives left`}>
          {Array.from({ length: maxLives }, (_, i) => i).map((i) => (
            <span key={i} className={`transition-transform ${i < lives ? "text-[#ff6b8a] drop-shadow-[0_0_6px_rgba(255,107,138,.55)]" : "scale-90 text-white/20"}`}>♥</span>
          ))}
        </div>
      )}

      {/* ⚡ blink: seconds left of jumping straight to your finger */}
      {mode === "play" && blink > 0 && (
        <div className="absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-full bg-[#72c7ff] px-2.5 py-0.5 font-mono text-[12px] font-bold text-[#0f1d18]" data-testid="blink-timer">
          ⚡ {blink}s
        </div>
      )}

      {/* the walls: they close in as the score climbs */}
      <div ref={wallL} className="pointer-events-none absolute inset-y-0 left-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.07)_0_6px,transparent_6px_14px)] shadow-[inset_-2px_0_0_rgba(211,240,90,.35)]" style={{ width: 0 }} aria-hidden />
      <div ref={wallR} className="pointer-events-none absolute inset-y-0 right-0 bg-[repeating-linear-gradient(45deg,rgba(255,255,255,.07)_0_6px,transparent_6px_14px)] shadow-[inset_2px_0_0_rgba(211,240,90,.35)]" style={{ width: 0 }} aria-hidden />

      {/* falling ideas: drawn by the loop above */}
      <div ref={layer} className="pointer-events-none absolute inset-0" aria-hidden />
      {/* Fog (a daily twist): the top of the play area is hidden, so ideas appear late */}
      {view.fog && <div className="pointer-events-none absolute inset-x-0 top-0 h-[48%] bg-gradient-to-b from-[#0d1612] from-60% to-transparent" aria-hidden />}

      {/* +1 / ouch */}
      {pop && mode === "play" && (
        <span key={pop.id} className="pointer-events-none absolute -translate-x-1/2 animate-[ping_0.6s_ease-out_1] font-mono text-[14px] font-bold" style={{ left: `${pop.x * 100}%`, top: H - 92, color: pop.good ? "var(--thread)" : "#ff6b6b" }}>
          {pop.label ?? (pop.good ? `+${pop.pts ?? 1}${(pop.pts ?? 1) > 1 ? " streak!" : ""}` : "✕")}
        </span>
      )}

      {/* the spool: the thread on it thickens as you catch ideas */}
      <div ref={spool} className="absolute bottom-3 left-0 will-change-transform" style={{ width: spoolW }}>
        <div className="mx-auto h-[6px] w-full rounded-full bg-[#c9b48a]" />
        <div className="mx-auto rounded-[4px] bg-thread" style={{ width: spoolW - 18, height: thread, transition: "height .2s" }} />
        <div className="mx-auto h-[6px] w-full rounded-full bg-[#c9b48a]" />
      </div>

      {/* start / game over */}
      {mode !== "play" && (
        <div className={`absolute inset-0 z-10 flex flex-col items-center justify-center text-center ${mode === "paused" ? "bg-black/70 backdrop-blur-[3px]" : "bg-black/35"}`}>
          {mode === "paused" ? (
            <>
              <div className="font-display text-[24px] leading-tight text-white">Paused</div>
              <div className="mt-1 text-[13px] text-white/70">{score} {score === 1 ? "point" : "points"} so far. {autoStart ? "Tap anywhere or press P to carry on." : "Press Resume or P to carry on."}</div>
            </>
          ) : mode === "over" ? (
            <>
              <div className="font-display text-[24px] leading-tight text-white">You wound {score} ideas</div>
              <div className="mt-1 text-[13px] text-white/70">{score >= best && score > 0 ? "New best!" : `Best: ${best}`}</div>
            </>
          ) : (
            <>
              <div className="font-display text-[22px] leading-tight text-white">Catch the key ideas</div>
              <div className="mt-1 max-w-[270px] text-[13px] text-white/70">Slide the spool (or use the arrow keys). 3 in a row = double points. Dodge the red scrolls and slip through the gap in the crushers.</div>
            </>
          )}
          {mode === "paused" ? (
            <div className="flex flex-col items-center">
            <button type="button" data-no-loader onPointerDown={(e) => e.stopPropagation()} onClick={(e) => (e.stopPropagation(), resume())} className="mt-4 rounded-full bg-thread px-7 py-3 text-[16px] font-semibold text-[#0f1d18] shadow-[0_8px_24px_rgba(211,240,90,.35)]" data-testid="game-resume">
              Resume
            </button>
            <button
              type="button"
              data-no-loader
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => (e.stopPropagation(), track("game_over", `${s.current.score} pts, restarted`), start())}
              className="mt-2 rounded-full bg-white/10 px-6 py-2.5 text-[14.5px] font-semibold text-white hover:bg-white/15"
              data-testid="game-restart"
            >
              Restart
            </button>
            </div>
          ) : mode === "idle" && !autoStart ? (
            <button type="button" data-no-loader onPointerDown={(e) => e.stopPropagation()} onClick={(e) => (e.stopPropagation(), audio(), start())} className="mt-4 rounded-full bg-thread px-7 py-3 text-[16px] font-semibold text-[#0f1d18] shadow-[0_8px_24px_rgba(211,240,90,.35)]" data-testid="game-start">
              Start game
            </button>
          ) : mode === "over" && !autoStart && !rules && !settings.autoRestart ? (
            <button type="button" data-no-loader onPointerDown={(e) => e.stopPropagation()} onClick={(e) => (e.stopPropagation(), start())} className="mt-4 rounded-full bg-thread px-7 py-3 text-[16px] font-semibold text-[#0f1d18] shadow-[0_8px_24px_rgba(211,240,90,.35)]" data-testid="game-again">
              Play again
            </button>
          ) : (
            <div className="mt-3 rounded-full bg-thread px-4 py-1.5 text-[14px] font-semibold text-[#0f1d18]">{mode === "over" ? (!rules && !settings.autoRestart ? "Tap to play again" : "Next round…") : "Starting…"}</div>
          )}
        </div>
      )}
    </div>
  );
}
