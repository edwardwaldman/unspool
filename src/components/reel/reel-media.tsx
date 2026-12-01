"use client";

import { Doodles, Guide } from "./people-2d";
import { AnimatePresence, MotionConfig, motion, useAnimationControls, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { DIAGRAM_TYPES, cleanObjects, type HighlightColor } from "@/lib/schema";
import { MOOD_BG } from "./diagrams";
import { ParticleField } from "./particle-field";
import { isNumber } from "./text";
import { VisualStage, type StageProps } from "./visuals";

const Scene3D = dynamic(() => import("./scene-3d"), { ssr: false });
const SCENE_TYPES = new Set(["hook", "bigword", "split", "flow", "list", "icons", "crowd", "stat"]);

/** WebGL is there (checked once per page). */
let webgl: boolean | null = null;
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement("canvas");
      const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
      webgl = Boolean(gl);
      // Give the probe's context back at once: browsers cap live WebGL contexts (~16) and drop the oldest.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** The reel's accent and the markup colours, resolved from the reel's own CSS scope (three.js needs real colours). */
function useSceneColors() {
  const ref = useRef<HTMLDivElement>(null);
  const [c, setC] = useState<{ accent: string; colors: Record<HighlightColor, string> } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const css = getComputedStyle(el), v = (n: string, f: string) => css.getPropertyValue(n).trim() || f;
    const id = requestAnimationFrame(() =>
      setC({ accent: v("--thread", "#d3f05a"), colors: { primary: v("--thread", "#d3f05a"), warn: v("--coral", "#ff8b6c"), yellow: v("--butter", "#f2d36b"), cyan: v("--sage", "#8fd0a8") } }),
    );
    return () => cancelAnimationFrame(id);
  }, []);
  return [ref, c] as const;
}

/**
 * The reel's media layer: everything that would be "the video" (backdrop + motion graphic for the
 * current beat). Overlays (captions, rail, quiz, controls) live in ReelView on top of it.
 *
 * When a reel has a rendered MP4 (`videoUrl`), this swaps to a plain <video> and the generated
 * graphics are skipped; ReelView's overlays stay as they are. The video is driven by usePlayback
 * (via `videoRef`): it plays, pauses and seeks it, and reads its clock.
 */
const ALLOW_3D = process.env.NEXT_PUBLIC_REEL_3D === "1";
/** Visuals with room beside them for the guide (the wide ones, lists and diagrams fill the frame). */
const GUIDE_TYPES = new Set<string>(["bigword", "stat", "equation", "emoji"]);
/** The strip kept free at the bottom of the stage for the guide (the person is GUIDE_SIZE tall). */
const GUIDE_ROOM = "min(168px, 34%)";

export function ReelMedia({
  index,
  still = false,
  active,
  onScreen = false,
  playing,
  muted,
  pulse,
  hit = 0,
  stageKey,
  stage,
  stageBox,
  videoUrl,
  videoRef,
}: {
  index: number;
  /** The held first frame: everything built and nothing moving (no bobbing people, drifting doodles or spinning dots). */
  still?: boolean;
  active: boolean;
  /** The reel is the one on screen, even if a sheet over it has paused it. */
  onScreen?: boolean;
  playing: boolean;
  muted: boolean;
  /** Changes per beat; sends a ripple through the backdrop. */
  pulse: number;
  /** Key words said so far in this beat: each new one punches the graphic, in time with the voice. */
  hit?: number;
  stageKey: string;
  stage: StageProps | null;
  /** Where the motion graphic sits inside the frame. */
  stageBox: React.CSSProperties;
  videoUrl?: string;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
}) {
  const reduce = useReducedMotion();
  const [probe, sceneColors] = useSceneColors();
  // The GPU dropped the scene's context (driver reset, too many contexts, backgrounded tab): rebuild it once, then
  // fall back to the flat graphics if it drops again.
  const [lost, setLost] = useState(0);
  // Reels written before the cast clean-up still get it: real shapes for labelled things, no filler props, and
  // beats with only stand-in boxes drawn flat (objects are visual only, so the voiceover is unaffected).
  const rawScene = stage?.scene;
  const scene = useMemo(() => (rawScene ? { ...rawScene, objects: cleanObjects(rawScene.objects) } : undefined), [rawScene]);
  const glLost = lost > 1;
  // Each key word said punches the picture in a touch and snaps it back.
  const bump = useAnimationControls();
  const live = active && playing && !still && !reduce;
  useEffect(() => {
    if (hit > 0 && live) void bump.start({ scale: [1.05, 1], transition: { duration: 0.38, ease: [0.2, 0.9, 0.2, 1] } });
  }, [hit]); // eslint-disable-line react-hooks/exhaustive-deps
  if (videoUrl && videoRef) return <ReelVideo src={videoUrl} videoRef={videoRef} muted={muted} />;
  // The playing reel's beats are real 3D scenes (as in the demo reels); off-screen reels and devices without
  // WebGL (or with reduced motion) keep the flat graphics.
  const visual = stage?.visual;
  const story = Boolean(scene?.objects.length);
  // Graphs, equations and emoji props are full-frame flat diagrams: never inside the 3D scene.
  // Lists and icon rows of colours are drawn flat with real colour chips (the 3D versions can only show icons).
  const colours = Boolean(visual && (visual.type === "list" || visual.type === "icons") && visual.items.some((it) => it.color));
  // A list of three or more is the beat's content (often the payoff's cheat sheet): a story scene can only put its
  // title over the objects, so "ALL FIVE, EVERY TIME" showed a cell and a flag and none of the five.
  const sheet = visual?.type === "list" && visual.items.length >= 3;
  // A number's meaning is in its label ("62%" / "UP FROM A YEAR AGO", "22%" vs "62%" / "VS LAST QUARTER" vs "VS LAST
  // YEAR"), which a story scene drops for a heading of the bare number over a prop standing in for it (a building
  // labelled "+62%", a target labelled "62% YOY"). Stats and number-vs-number splits are drawn flat.
  const numbers = visual?.type === "stat" || (visual?.type === "split" && isNumber(visual.left.title) && isNumber(visual.right.title));
  const diagram = Boolean(visual && (DIAGRAM_TYPES.has(visual.type) || colours || sheet || numbers));
  // Every beat gets a mood backdrop (calm by default): a beat without one (the outro, older reels) sat on the bare,
  // brighter accent wash and looked washed out next to the beats around it.
  const mood = stage?.mood ?? "calm";
  // Only beats the writer made into a real 3D scene (with objects) go 3D. A text visual (bigword, split, list,
  // icons) with no objects is drawn flat: in 3D it became small labelled pedestals floating in empty space.
  // Every reel plays in flat 2D (the owner's call), old 3D ones included. NEXT_PUBLIC_REEL_3D=1 allows 3D scenes again.
  const guide = Boolean(stage && !stage.bare && GUIDE_TYPES.has(stage.visual.type));
  const can3d = Boolean(ALLOW_3D && !diagram && !glLost && !reduce && sceneColors && visual && story && SCENE_TYPES.has(visual.type));
  // The reel on screen keeps its 3D scene even while a pop-up or sheet covers it (and it isn't "active"), so it
  // never swaps to the flat version under the pop-up.
  const in3d = can3d && (active || onScreen) && hasWebGL();
  return (
    <MotionConfig reducedMotion={still ? "always" : "user"}>
    <>
      <div ref={probe} aria-hidden className="hidden" />
      {/* A deep, lit backdrop (as in the ads): the reel's accent glowing behind the graphic, falling off to near-black. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 70% at 50% 42%, color-mix(in srgb, var(--thread) 30%, #20343c) 0%, color-mix(in srgb, var(--thread) 10%, #111b20) 48%, #070b0d 100%)",
        }}
      />
      {/* Light rays fanning out from behind the graphic, turning slowly while it plays (still on the held first frame). */}
      <FxBox box={stageBox} guide={guide}>
        <Rays spinning={live} />
      </FxBox>
      {/* A fine dot grid drifting under everything: texture, so the dark never reads as an empty screen. */}
      <DotGrid drifting={live} />
      {/* A quick wipe in the reel's colour as each new beat lands, instead of a hard cut */}
      <AnimatePresence>
        {active && !reduce && (
          <motion.div
            key={`wipe-${stageKey}`}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-[7] w-[60%]"
            style={{ background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--thread) 22%, transparent), transparent)" }}
            initial={{ left: "-60%" }}
            animate={{ left: "110%" }}
            transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
          />
        )}
      </AnimatePresence>
      {/* The beat's mood (hot pink hook, calm navy, warning red, win green) cross-fades over the accent backdrop. */}
      <AnimatePresence>
        {mood && (
          <motion.div key={mood} aria-hidden className="pointer-events-none absolute inset-0" style={{ background: MOOD_BG[mood] }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} />
        )}
      </AnimatePresence>
      {in3d && stage && sceneColors ? (
        <div className="absolute inset-x-0 z-[5]" style={{ top: stageBox.top, bottom: stageBox.bottom }}>
          {/* @ts-expect-error quiz/outro never reach here (SCENE_TYPES) */}
          <Scene3D key={lost} visual={stage.visual} progress={stage.progress} accent={sceneColors.accent} colors={sceneColors.colors} beatKey={stageKey} scene={scene} mood={stage.mood} bare={stage.bare} playing={playing} onLost={() => setLost((n) => n + 1)} />
        </div>
      ) : (
        <>
      {!diagram && <ParticleField active={active && playing} pulse={pulse} />}
      {/* Doodles around the edges (new ones each beat): a produced look rather than a lone box on black. */}
      {/* Not behind people: a doodle beside a figure read as something they were holding or touching. */}
      {stage && !stage.bare && stage.visual.type !== "people" && <Doodles seedKey={stageKey} />}
      {/* Energy while it plays: light streaks sweeping the background, and a burst each time a new beat lands. */}
      {active && playing && !still && <Streaks />}
      {/* Centred on the graphic itself (with a guide, it sits above the person), not on the whole frame. */}
      <FxBox box={stageBox} guide={guide} z="z-[4]">
        {active && playing && !still && stage && !stage.bare && <BeatBurst key={`burst-${stageKey}`} />}
        {live && stage && !stage.bare && hit > 0 && <KeyHit key={`hit-${stageKey}-${hit}`} />}
      </FxBox>
      {/* Behind the quiz card the last flat graphic fades out (its list or card peeked out above the question). */}
      <div className={`absolute inset-x-0 z-[5] flex items-center justify-center transition-opacity duration-300 ${stage?.bare ? "opacity-0" : ""}`} style={stageBox}>
        {/* One visual at a time: the old one leaves quickly, then the new one comes in (cross-fading them stacked two
            half-transparent graphics on top of each other for a moment, a grey mush mid-cut). */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stageKey}
            className="flex h-full w-full items-center justify-center"
            // Room under the visual for the guide, so the person never stands on the word, the number or its label.
            style={guide ? { paddingBottom: GUIDE_ROOM } : undefined}
            // Each new picture slams in: too big and tilted, springing to size with a little overshoot.
            initial={{ opacity: 0, y: 28, scale: 1.12, rotate: index % 2 ? 1.6 : -1.6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: -14, scale: 0.96, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 420, damping: 24, opacity: { duration: 0.18 } }}
          >
            {/* A slow push in across the beat (a camera move, never a dead still), and the key-word punches. */}
            <motion.div
              className="flex h-full w-full items-center justify-center"
              initial={{ scale: 1 }}
              animate={{ scale: live ? 1.045 : 1 }}
              transition={{ duration: live ? 9 : 0.4, ease: "linear" }}
            >
              <motion.div className="flex h-full w-full items-center justify-center" animate={bump}>
                {stage ? <VisualStage {...stage} /> : null}
              </motion.div>
            </motion.div>
          </motion.div>
        </AnimatePresence>
        {/* A person beside the simpler visuals, reacting to the beat: a reel with people in it, not only boxes. */}
        {guide && <Guide mood={mood} who={`guide-${index}`} still={still} />}
      </div>
        </>
      )}
    </>
    </MotionConfig>
  );
}

function ReelVideo({ src, videoRef, muted }: { src: string; videoRef: React.RefObject<HTMLVideoElement | null>; muted: boolean }) {
  return <video ref={videoRef} src={src} className="absolute inset-0 h-full w-full object-cover" playsInline muted={muted} preload="auto" />;
}

/** A ring blasting out from the centre and a spray of sparks in the reel's colour, once, as a beat lands. */
function BeatBurst() {
  const sparks = Array.from({ length: 12 }, (_, i) => i);
  const lines = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      {/* A flash of the reel's colour from the middle as the beat lands. */}
      <motion.span
        className="absolute inset-0"
        style={{ background: "radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--thread) 34%, transparent), transparent 62%)" }}
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      />
      {/* Speed lines shooting out from the centre, comic-book style. */}
      {/* Each line's direction is set on a still wrapper, so it flies out along its own angle (on the line itself
          the slide happened before the turn, and every line went right). */}
      {lines.map((i) => (
        <span key={`l${i}`} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${(i / lines.length) * 360 + 6}deg)` }}>
          <motion.span
            className="absolute left-0 top-[-1.5px] h-[3px] w-[90px] origin-left rounded-full"
            style={{ background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--thread) 80%, #fff))" }}
            initial={{ x: 40, opacity: 0, scaleX: 0.3 }}
            animate={{ x: [40, 150 + (i % 4) * 30], opacity: [0, 0.9, 0], scaleX: [0.3, 1.2, 0.6] }}
            transition={{ duration: 0.5, ease: "easeOut", delay: (i % 3) * 0.03 }}
          />
        </span>
      ))}
      <motion.span
        className="absolute h-40 w-40 rounded-full border-[6px]"
        style={{ borderColor: "var(--thread)" }}
        initial={{ scale: 0.2, opacity: 0.9 }}
        animate={{ scale: 3.2, opacity: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      />
      <motion.span
        className="absolute h-40 w-40 rounded-full border-2 border-white/70"
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 2.4], opacity: [0.8, 0] }}
        transition={{ duration: 0.8, ease: "easeOut", delay: 0.12 }}
      />
      {sparks.map((i) => {
        const a = (i / sparks.length) * Math.PI * 2;
        const d = 150 + (i % 3) * 40;
        return (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{ width: i % 2 ? 6 : 10, height: i % 2 ? 6 : 10, background: i % 3 === 0 ? "#fff" : "var(--thread)" }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.65, ease: [0.15, 0.7, 0.3, 1] }}
          />
        );
      })}
    </div>
  );
}

/** Soft diagonal light streaks sweeping across the background on a loop, for motion behind every beat. */
function Streaks() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute -top-1/4 h-[150%] w-[22%] -rotate-[24deg]"
          style={{ background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--thread) 12%, transparent), transparent)" }}
          initial={{ left: "-40%" }}
          animate={{ left: "130%" }}
          transition={{ duration: 3.2 + i * 0.9, repeat: Infinity, delay: i * 1.3, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

/** A small ring and a few sparks from behind the graphic as a key word is said. */
function KeyHit() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      <motion.span
        className="absolute h-28 w-28 rounded-full border-[3px]"
        style={{ borderColor: "color-mix(in srgb, var(--thread) 85%, #fff)" }}
        initial={{ scale: 0.6, opacity: 0.8 }}
        animate={{ scale: 2.6, opacity: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        return (
          <motion.span
            key={i}
            className="absolute h-[7px] w-[7px] rounded-full"
            style={{ background: i % 2 ? "#fff" : "var(--thread)" }}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x: Math.cos(a) * 120, y: Math.sin(a) * 120, opacity: 0, scale: 0.3 }}
            transition={{ duration: 0.5, ease: [0.15, 0.7, 0.3, 1] }}
          />
        );
      })}
    </div>
  );
}

/** Soft rays fanning out from behind the graphic (a stage light), slowly turning while the reel plays. */
function Rays({ spinning }: { spinning: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      <div
        className={`aspect-square w-[190%] shrink-0 rounded-full ${spinning ? "animate-[spin_48s_linear_infinite]" : ""}`}
        style={{
          background: "repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--thread) 13%, transparent) 0deg 7deg, transparent 7deg 22deg)",
          maskImage: "radial-gradient(circle, #000 0%, rgba(0,0,0,.55) 30%, transparent 62%)",
          WebkitMaskImage: "radial-gradient(circle, #000 0%, rgba(0,0,0,.55) 30%, transparent 62%)",
        }}
      />
    </div>
  );
}

/** A faint dot grid drifting diagonally, fading out towards the edges. Moved with a transform (the compositor's
 * job), not by animating the background, which repainted the whole frame every frame on phones. */
function DotGrid({ drifting }: { drifting: boolean }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      aria-hidden
      style={{
        maskImage: "radial-gradient(120% 80% at 50% 45%, #000 20%, transparent 85%)",
        WebkitMaskImage: "radial-gradient(120% 80% at 50% 45%, #000 20%, transparent 85%)",
      }}
    >
      <div
        className={`absolute -left-6 -top-6 bottom-0 right-0 ${drifting ? "animate-[reel-grid_14s_linear_infinite]" : ""}`}
        style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.11) 1.1px, transparent 1.7px)", backgroundSize: "24px 24px" }}
      />
    </div>
  );
}

/**
 * A full-width layer whose middle is the graphic's middle: the stage's band of the frame (less the guide's strip
 * when there is one). Effects inside spill over the whole frame but radiate from the picture.
 */
function FxBox({ box, guide, z = "z-[1]", children }: { box: React.CSSProperties; guide: boolean; z?: string; children: React.ReactNode }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${z}`} aria-hidden>
      <div className="absolute inset-x-0" style={{ top: box.top, bottom: box.bottom }}>
        <div className="relative h-full w-full" style={guide ? { paddingBottom: GUIDE_ROOM } : undefined}>
          <div className="relative h-full w-full">{children}</div>
        </div>
      </div>
    </div>
  );
}
