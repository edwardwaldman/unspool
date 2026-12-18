"use client";

import { GUIDE_SIZE, Guide as GuideView, guideShoulder } from "./people-2d";
import { BackShapes as BackShapesView, type ShapeBands } from "./back-shapes";
import { AnimatePresence, MotionConfig, animate, motion, useAnimationControls, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import dynamic from "next/dynamic";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DIAGRAM_TYPES, cleanObjects, type HighlightColor } from "@/lib/schema";
import { MOOD_BG } from "./diagrams";
import { ParticleField as ParticleFieldView } from "./particle-field";
import { ReelLive } from "./reel-live";
import { isNumber } from "./text";
import { VisualStage, type StageProps } from "./visuals";

const Scene3D = dynamic(() => import("./scene-3d"), { ssr: false });
// The layers that don't follow the clock, kept as they are while the reel plays: ReelMedia renders again with every
// step of the clock (the picture's progress), and these were drawn again each time with nothing changed (the shapes
// and the beat's burst alone were a third of a playing reel's work).
const BackShapes = memo(BackShapesView);
const ParticleField = memo(ParticleFieldView);
const Guide = memo(GuideView);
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

/**
 * The guide for a stage this big: its height (a third of the stage, so on a short phone it gives the picture room
 * instead of standing in it: at its full 164 px it reached up into the number's label), the strip kept free for it
 * under the picture (as tall as the guide, so the two never meet), and the angle up from its shoulder to the middle
 * of the picture, which is where a calm beat's guide points.
 */
function guideFit(stage: { w: number; h: number } | null) {
  if (!stage) return { size: GUIDE_SIZE, room: GUIDE_SIZE + 4, aim: 50 };
  const size = Math.round(Math.min(GUIDE_SIZE, Math.max(104, stage.h * 0.34)));
  const room = size + 4;
  const sh = guideShoulder(size);
  const aim = (Math.atan2(stage.h - sh.up - (stage.h - room) / 2, stage.w / 2 - sh.x) * 180) / Math.PI;
  return { size, room, aim: Math.round(Math.min(72, Math.max(25, aim))) };
}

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
  bands,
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
  /** The bands down the sides, outside the stage, where the background shapes drift. */
  bands: ShapeBands;
  videoUrl?: string;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
}) {
  const reduce = useReducedMotion();
  const [probe, sceneColors] = useSceneColors();
  // The stage's size, for the guide (how big it stands and where it points).
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (!stageEl) return;
    const measure = () => {
      const w = stageEl.clientWidth, h = stageEl.clientHeight;
      setStageSize((s) => (w > 0 && h > 0 && (s?.w !== w || s?.h !== h) ? { w, h } : s));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, [stageEl]);
  const gfit = guideFit(stageSize);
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
  // The beat's burst and the key word's ring play once each: from the first moment that beat (or that word) is
  // playing, and they stay mounted through pauses after that. Mounted only while playing, every resume mounted them
  // afresh and the whole "new beat" explosion went off again mid-beat. Not before it first plays, so a reel waiting
  // on "Tap to play" doesn't burst under the button.
  const [burstFor, setBurstFor] = useState<string | null>(null);
  if (active && playing && !still && burstFor !== stageKey) setBurstFor(stageKey);
  const hitKey = `${stageKey}-${hit}`;
  const [hitFor, setHitFor] = useState<string | null>(null);
  if (live && hit > 0 && hitFor !== hitKey) setHitFor(hitKey);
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
      {/* A flat, deep backdrop with a hint of the reel's accent (the brand is flat: it used to be the accent glowing
          behind the graphic). The beat's mood colour sits over it. */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "color-mix(in srgb, var(--thread) 6%, #080c0b)" }} />
      {/* A fine dot grid drifting under everything: texture, so the dark never reads as an empty screen. */}
      <DotGrid drifting={live} still={Boolean(still)} />
      {/* A quick wipe in the reel's colour as each new beat lands, instead of a hard cut: a flat slanted band (it was a
          gradient smear). */}
      <AnimatePresence>
        {active && (
          <motion.div
            key={`wipe-${stageKey}`}
            aria-hidden
            // Hidden for reduced motion in CSS, not left out: the JS flag is unknown on the server (see DotGrid).
            className="pointer-events-none absolute -inset-y-10 left-0 z-[3] w-[34%] motion-reduce:hidden"
            // The slant is part of the animated transform (a skew class would be overwritten by it).
            style={{ background: "color-mix(in srgb, var(--thread) 16%, transparent)", skewX: -12 }}
            // Slanted, its ends reach ~100px past its middle: it starts and stops well off screen, or a corner of it
            // stayed parked in the frame. It moves by transform, not `left`: animating `left` re-laid it out every
            // frame, which counted as a layout shift on every beat (CLS 0.395 on a shared reel). A translate is a
            // share of the band's own width (34% of the frame), so -264.7% / 441.2% are the old -90% / 150% of the frame.
            initial={{ x: "-264.7%" }}
            animate={{ x: "441.2%" }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
          />
        )}
      </AnimatePresence>
      {/* The beat's mood (a flat colour: accent-dark hook, near-black calm, deep red warning, deep green payoff) cross-fades over the backdrop. */}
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
      {/* Kept mounted through diagram beats and faded out there, so the dots never blink off and come back reshuffled;
          frozen while paused or hidden. */}
      <div className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${diagram ? "opacity-0" : ""}`} aria-hidden>
        <ParticleField active={active && playing && !diagram} pulse={pulse} />
      </div>
      {/* Shapes floating behind the graphic, kicked by every beat and key word (no constant beams: the turning rays and
          sweeping streaks were the same light on screen the whole time). Faint behind people, so a shape beside a
          figure never reads as something they're holding. Faded out for the quiz rather than unmounted. */}
      <BackShapes seed={index} pulse={pulse} hit={hit} live={live && Boolean(stage && !stage.bare)} dim={stage?.visual.type === "people"} hidden={!stage || Boolean(stage.bare)} bands={bands} />
      {/* A burst each time a new beat lands. */}
      {/* Centred on the graphic itself (with a guide, it sits above the person), not on the whole frame. */}
      <FxBox box={stageBox} room={guide ? gfit.room : 0} z="z-[4]">
        {active && !still && burstFor === stageKey && stage && !stage.bare && <BeatBurst key={`burst-${stageKey}`} />}
        {active && !still && !reduce && hitFor === hitKey && hit > 0 && stage && !stage.bare && <KeyHit key={`hit-${hitKey}`} />}
      </FxBox>
      {/* Behind the quiz card the last flat graphic fades out (its list or card peeked out above the question). */}
      <div data-testid="reel-stage" className={`pointer-events-none absolute inset-0 z-[5] transition-opacity duration-300 ${stage?.bare ? "opacity-0" : ""}`}>
        {/* The stage's current box, measured for the guide. */}
        <div ref={setStageEl} aria-hidden className="invisible absolute inset-x-0" style={stageBox} />
        <ReelLive.Provider value={live}>
          {/* One visual at a time: the old one leaves quickly, then the new one comes in (cross-fading them stacked two
              half-transparent graphics on top of each other for a moment, a grey mush mid-cut). Each picture carries
              its own box: the box follows the beat's captions, and in the shared box the picture on its way out was
              re-centred in the next beat's box mid-fade, jumping up or down. */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={stageKey}
              className="pointer-events-auto absolute inset-x-0 flex items-center justify-center"
              // Room under the visual for the guide, so the person never stands on the word, the number or its label.
              style={{ ...stageBox, ...(guide ? { paddingBottom: gfit.room } : {}) }}
              // Each new picture slams in: too big and tilted, springing to size with a little overshoot.
              initial={{ opacity: 0, y: 28, scale: 1.12, rotate: index % 2 ? 1.6 : -1.6 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, y: -14, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 420, damping: 24, opacity: { duration: 0.18 } }}
            >
              {/* A slow push in across the beat (a camera move, never a dead still), and the key-word punches. */}
              <PushIn live={live}>
                <motion.div className="flex h-full w-full items-center justify-center" animate={bump}>
                  {stage ? <VisualStage {...stage} /> : null}
                </motion.div>
              </PushIn>
            </motion.div>
          </AnimatePresence>
        </ReelLive.Provider>
        {/* A person beside the simpler visuals, reacting to the beat: a reel with people in it, not only boxes. It
            leaves with the picture instead of vanishing in one frame beside it. */}
        <div className="absolute inset-x-0 transition-[top,bottom] duration-200" style={stageBox}>
          <AnimatePresence>{guide && <Guide key="guide" mood={mood} who={`guide-${index}`} still={still} size={gfit.size} aim={gfit.aim} />}</AnimatePresence>
        </div>
      </div>
        </>
      )}
    </>
    </MotionConfig>
  );
}

/**
 * The slow camera push-in across a beat: 4.5% over 9 s, once per picture. A pause stops it where it is and a resume
 * carries on (it used to zoom back out to 100% on every pause and start over on resume).
 */
function PushIn({ live, children }: { live: boolean; children: React.ReactNode }) {
  const scale = useMotionValue(1);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  useEffect(() => {
    if (!live) {
      ctl.current?.pause();
      return;
    }
    if (ctl.current) ctl.current.play();
    else ctl.current = animate(scale, 1.045, { duration: 9, ease: "linear" });
  }, [live, scale]);
  useEffect(
    () => () => {
      ctl.current?.stop();
      ctl.current = null;
    },
    [],
  );
  return (
    <motion.div className="flex h-full w-full items-center justify-center" style={{ scale }}>
      {children}
    </motion.div>
  );
}

function ReelVideo({ src, videoRef, muted }: { src: string; videoRef: React.RefObject<HTMLVideoElement | null>; muted: boolean }) {
  return <video ref={videoRef} src={src} className="absolute inset-0 h-full w-full object-cover" playsInline muted={muted} preload="auto" />;
}

/**
 * When the burst starts (s): as the new picture lands. The old picture takes 0.12 s to leave and the new one fades in
 * after it, so a burst at the cut itself peaked over an empty stage (a ring and speed lines where the picture should
 * be, then the picture appearing under it); now it rings out from behind the picture as it arrives.
 */
const BURST_AT = 0.18;

/** A ring blasting out from the centre, speed lines and a spray of sparks in the reel's colour, once, as a beat lands (flat: no flash of glow). */
const BeatBurst = memo(function BeatBurst() {
  const sparks = Array.from({ length: 12 }, (_, i) => i);
  const lines = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      {/* Speed lines shooting out from the centre, comic-book style. */}
      {/* Each line's direction is set on a still wrapper, so it flies out along its own angle (on the line itself
          the slide happened before the turn, and every line went right). */}
      {lines.map((i) => (
        <span key={`l${i}`} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${(i / lines.length) * 360 + 6}deg)` }}>
          <motion.span
            className="absolute left-0 top-[-1.5px] h-[3px] w-[90px] origin-left rounded-full"
            style={{ background: "color-mix(in srgb, var(--thread) 80%, #fff)" }}
            initial={{ x: 40, opacity: 0, scaleX: 0.3 }}
            animate={{ x: [40, 150 + (i % 4) * 30], opacity: [0, 0.9, 0], scaleX: [0.3, 1.2, 0.6] }}
            transition={{ duration: 0.5, ease: "easeOut", delay: BURST_AT + (i % 3) * 0.03 }}
          />
        </span>
      ))}
      <motion.span
        className="absolute h-40 w-40 rounded-full border-[6px]"
        style={{ borderColor: "var(--thread)" }}
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 3.2], opacity: [0.9, 0] }}
        transition={{ duration: 0.7, ease: "easeOut", delay: BURST_AT }}
      />
      <motion.span
        className="absolute h-40 w-40 rounded-full border-2 border-white/70"
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 2.4], opacity: [0.8, 0] }}
        transition={{ duration: 0.8, ease: "easeOut", delay: BURST_AT + 0.12 }}
      />
      {sparks.map((i) => {
        const a = (i / sparks.length) * Math.PI * 2;
        const d = 150 + (i % 3) * 40;
        return (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{ width: i % 2 ? 6 : 10, height: i % 2 ? 6 : 10, background: i % 3 === 0 ? "#fff" : "var(--thread)" }}
            initial={{ x: 0, y: 0, opacity: 0, scale: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: [1, 0], scale: 0.4 }}
            transition={{ duration: 0.65, ease: [0.15, 0.7, 0.3, 1], delay: BURST_AT }}
          />
        );
      })}
    </div>
  );
});

/** A small ring and a few sparks from behind the graphic as a key word is said. */
const KeyHit = memo(function KeyHit() {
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
});

/** A faint dot grid drifting diagonally, fading out towards the edges. Moved with a transform (the compositor's
 * job), not by animating the background, which repainted the whole frame every frame on phones. A pause freezes the
 * drift where it is (removing the animation snapped the grid back up to 24 px and started it over). */
const DotGrid = memo(function DotGrid({ drifting, still }: { drifting: boolean; /** Never moves (held first frame, reduced motion). */ still: boolean }) {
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
        // Reduced motion stops it in CSS: the JS flag is unknown while the server renders, and a class that differed
        // between the server's HTML and the first client render threw the whole reel away and rebuilt it on load.
        className={`absolute -left-6 -top-6 bottom-0 right-0 ${still ? "" : "animate-[reel-grid_14s_linear_infinite] motion-reduce:animate-none"}`}
        style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.11) 1.1px, transparent 1.7px)", backgroundSize: "24px 24px", animationPlayState: drifting ? "running" : "paused" }}
      />
    </div>
  );
});

/**
 * A full-width layer whose middle is the graphic's middle: the stage's band of the frame (less the guide's strip
 * when there is one). Effects inside spill over the whole frame but radiate from the picture.
 */
function FxBox({ box, room, z = "z-[1]", children }: { box: React.CSSProperties; /** The guide's strip under the picture (px), if there is one. */ room: number; z?: string; children: React.ReactNode }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${z}`} aria-hidden>
      <div className="absolute inset-x-0" style={{ top: box.top, bottom: box.bottom }}>
        <div className="relative h-full w-full" style={room ? { paddingBottom: room } : undefined}>
          <div className="relative h-full w-full">{children}</div>
        </div>
      </div>
    </div>
  );
}
