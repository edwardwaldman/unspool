import React from "react";
import { AbsoluteFill, continueRender, delayRender, random, useCurrentFrame, useVideoConfig } from "remotion";
import { ReelProps, Shot } from "./types";
import { Background } from "./lib/Background";
import { Captions } from "./lib/Captions";
import { Mascot } from "./lib/Mascot";
import { Overlays } from "./lib/Overlays";
import { SCENES } from "./scenes";
import { prog, easeOut, ease } from "./lib/anim";

// Frame a shot/beat lands on: always computed from words.json (never trusted from shots.json).
// `at` (0..1): a beat on a long word's later syllable; `after` (s): a beat in a held pause after the word ends
// (pipeline/lib/timeline.mjs wordFrame).
export const wordFrame = (words: ReelProps["words"], i: number, fps: number, at = 0, after?: number) => {
  const w = words[Math.max(0, Math.min(words.length - 1, i))];
  if (!w) return 0;
  if (after != null) return Math.max(0, Math.round((w.end + after) * fps));
  return Math.max(0, Math.round((w.start + (at ? Math.min(1, Math.max(0, at)) * (w.end - w.start) : 0)) * fps));
};

// Camera values that move a virtual camera through one continuous world instead of cutting.
export const CONTINUOUS = ["pan-left", "pan-right", "pan-up", "pan-down", "dolly-in", "dolly-out"];
type V3 = { x: number; y: number; z: number };

const Footnote: React.FC<{ style: any; source?: string; opacity: number }> = ({ style, source, opacity }) => {
  const fn = style.footnote;
  // style footnote.onlyWithSource: no "Illustration" line on frames without a logo or a number (round 9: less clutter)
  if (fn.onlyWithSource && !source) return null;
  return (
    <div style={{ position: "absolute", left: fn.left, top: fn.baseline - fn.fontSize, fontFamily: style.fonts.family, fontWeight: 500,
      fontSize: fn.fontSize, color: fn.color || style.colors.muted, opacity: 0.85 * opacity, letterSpacing: "0.04em", whiteSpace: "nowrap", textShadow: fn.shadow,
      ...(fn.bg ? { background: fn.bg, padding: "4px 12px", borderRadius: 10, marginLeft: -12 } : {}) }}>
      {fn.text}{source ? <span style={{ opacity: 0.8 }}>{"  ·  "}{source}</span> : null}
    </div>
  );
};

// Fine film grain: one noise tile drawn by the browser, jittered every frame.
const Grain: React.FC<{ style: any }> = ({ style }) => {
  const f = useCurrentFrame();
  const g = style.grain;
  if (!g || !g.opacity) return null;
  const T = g.tile || 240;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${T}' height='${T}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;
  return (
    <AbsoluteFill style={{
      backgroundImage: `url("data:image/svg+xml;utf8,${svg}")`, backgroundSize: `${T}px ${T}px`,
      backgroundPosition: `${Math.floor(random(`gx${f}`) * T)}px ${Math.floor(random(`gy${f}`) * T)}px`,
      opacity: g.opacity, mixBlendMode: "overlay", pointerEvents: "none",
    }} />
  );
};

// The mode switch (camera "switch"): one bright frame of chalk-white that dies in a few frames, so the cut from the real
// desk to the sketch board (and back) reads as a deliberate change of mode, not a glitch.
const SwitchFlash: React.FC<{ list: Shot[]; starts: number[]; frame: number; style: any }> = ({ list, starts, frame, style }) => {
  const sw = style.switch || { frames: 6, flash: 0.32 };
  let op = 0;
  list.forEach((s, i) => {
    if (i === 0 || (s.camera as string) !== "switch") return;
    const k = frame - starts[i];
    if (k >= 0 && k < sw.frames) op = Math.max(op, sw.flash * (1 - k / sw.frames));
  });
  return op > 0 ? <AbsoluteFill style={{ background: "#F4F1EA", opacity: op, mixBlendMode: "screen", pointerEvents: "none" }} /> : null;
};

export const Reel: React.FC<ReelProps> = ({ shots, words, style }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const [handle] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    // load every face a scene may use before the first frame (a scene that appears later must not render in a fallback)
    const d = document as any;
    const faces = ["800 40px Inter", "600 40px Inter", "500 40px Inter", "400 34px 'Patrick Hand'", "500 34px Caveat", "700 34px Caveat", "400 22px 'Source Serif 4'", "700 22px 'Source Serif 4'"];
    Promise.all(faces.map((x) => d.fonts.load(x).catch(() => null))).then(() => d.fonts.ready).then(() => continueRender(handle));
  }, [handle]);

  const list: Shot[] = shots.shots;
  const starts = list.map((s, i) => (i === 0 ? 0 : wordFrame(words, s.word_index, fps)));
  const T = style.motion.transitionFrames;
  const cs = style.camera || { moveFrames: 14, moveLead: 6, panDistance: 1240, blurMax: 14, parallax: 0.18, dollyDepth: 0.65 };
  const D = cs.panDistance, M = cs.moveFrames, LEAD = cs.moveLead;
  const isCont = (i: number) => i > 0 && CONTINUOUS.includes(list[i].camera as string);

  // world position of every shot; a cut keeps the previous shot's place, a camera move puts the shot next to it
  const world: V3[] = [];
  list.forEach((s, i) => {
    const p = i ? world[i - 1] : { x: 0, y: 0, z: 0 };
    const c = s.camera as string;
    if (!isCont(i)) { world.push(p); return; }
    world.push({
      x: p.x + (c === "pan-right" ? D : c === "pan-left" ? -D : 0),
      y: p.y + (c === "pan-down" ? D : c === "pan-up" ? -D : 0),
      z: p.z + (c === "dolly-in" ? 1 : c === "dolly-out" ? -1 : 0),
    });
  });
  // a camera move is centred on its word: it starts LEAD frames before and settles M - LEAD frames after
  const moveStart = (i: number) => starts[i] - LEAD;
  let cam: V3 = world[0];
  for (let i = 1; i < list.length; i++) {
    if (isCont(i)) {
      const ms = moveStart(i);
      if (frame < ms) break;
      const e = prog(frame, ms, M, ease);
      const a = world[i - 1], b = world[i];
      cam = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: a.z + (b.z - a.z) * e };
      if (frame < ms + M) break;
    } else if (frame >= starts[i]) cam = world[i];
    else break;
  }

  let cur = 0;
  for (let i = 0; i < list.length; i++) if (starts[i] <= frame) cur = i;

  const renderShot = (i: number) => {
    const s = list[i];
    const Scene = SCENES[s.type];
    if (!Scene) return null;
    const start = starts[i];
    const end = i + 1 < list.length ? starts[i + 1] : durationInFrames;
    const cont = isCont(i), nextCont = i + 1 < list.length && isCont(i + 1);
    const visFrom = cont ? moveStart(i) : start;
    // "join": the next shot continues the same picture (the journey's one camera), so this one ends exactly where it starts
    const nextSwitch = i + 1 < list.length && (list[i + 1].camera === "switch" || list[i + 1].camera === "join");
    const visTo = i + 1 < list.length ? (nextCont ? moveStart(i + 1) + M : nextSwitch ? end : end + 5) : durationInFrames;
    if (frame < visFrom || frame >= visTo) return null;
    // the first shot and camera-move shots start their own clock early, so they are already in motion when seen
    const preroll = i === 0 ? (s as any).preroll ?? 8 : cont ? LEAD : 0;
    const f = frame - start + preroll;
    const beats = (s.beats || []).map((b) => wordFrame(words, b.word_index, fps, (b as any).at, (b as any).after) - start + preroll);
    const w = world[i];
    let tx = w.x - cam.x, ty = w.y - cam.y, sc = 1, opacity = 1, blur = 0;
    const dz = w.z - cam.z;
    if (dz !== 0) {
      sc = 1 / Math.max(0.05, 1 + dz * cs.dollyDepth);
      opacity = dz >= 0 ? 1 - 0.6 * Math.min(1, dz) : Math.max(0, 1 + 1.6 * dz);
    }
    // depth of field: whatever the camera is not looking at softens
    const dist = Math.min(1, Math.hypot(tx / D, ty / D, dz));
    blur = cs.blurMax * Math.pow(dist, 1.2);
    let e = 1;
    if (!cont) {
      const camType = s.camera || (i === 0 ? "punch" : "slide-left");
      e = prog(f, 0, T, easeOut);
      if (camType === "slide-left") tx += (1 - e) * style.motion.slideDistance;
      if (camType === "slide-right") tx -= (1 - e) * style.motion.slideDistance;
      if (camType === "slide-up") ty += (1 - e) * style.motion.slideDistance;
      if (camType === "punch") sc *= 0.9 + 0.1 * e;
      if (camType === "zoom-out") sc *= 1.12 - 0.12 * e;
      // "switch": the hard mode switch (owner reference #4, desk <-> sketch): no fade, a quick 4% settle
      if (camType === "switch") sc *= 1.04 - 0.04 * prog(f, 0, style.switch?.frames ?? 6, easeOut);
      opacity *= camType === "none" || camType === "switch" || camType === "join" ? 1 : Math.min(1, e * 1.6);
    }
    for (const [k, b] of (s.beats || []).entries()) {
      if (!b.punch) continue;
      const bf = beats[k];
      const up = prog(f, bf, 6, easeOut), down = prog(f, bf + 6, 12, ease);
      sc *= 1 + (style.motion.punchScale - 1) * (up - down);
    }
    // optional slow push-in over the shot (a dolly on the focal point)
    const push = (s as any).push ?? 0;
    if (push) sc *= 1 + push * prog(f, 0, Math.max(1, end - start + preroll), ease);
    // exit: a cut fades + shrinks while the next shot enters; a camera move just carries it out of frame
    const x = nextCont || nextSwitch ? 0 : prog(frame, end, 5, easeOut);
    opacity *= 1 - x;
    // labels, callouts and verdicts finish fading out before a camera move carries this shot away, so no blurred ghost
    // of an old number rides into the next shot (style camera.overlayExit frames, ending as the move starts)
    const EXIT = cs.overlayExit ?? 8;
    const exit = nextCont ? prog(frame, moveStart(i + 1) - EXIT, EXIT, ease) : 0;
    const focus = (s as any).focus as [number, number] | undefined;
    const origin = push && focus ? `${focus[0]}px ${focus[1]}px` : "540px 960px";
    return (
      <AbsoluteFill key={s.id} style={{ opacity, transform: `translate(${tx}px, ${ty}px) scale(${sc * (1 - 0.05 * x)})`, transformOrigin: origin,
        filter: blur > 0.3 ? `blur(${blur.toFixed(2)}px)` : undefined }}>
        <Scene shot={s} f={f} dur={end - start} beats={beats} style={style} exit={exit} />
        {exit < 1 && <AbsoluteFill style={{ opacity: 1 - exit }}><Overlays shot={s} f={f} beats={beats} style={style} /></AbsoluteFill>}
      </AbsoluteFill>
    );
  };

  // mascot: on by default (style.mascot.enabled); shots.json "mascot": false turns it off for the video, a shot's
  // "mascot": false hides it during that shot (it fades out and back in over 6 frames; on a "switch" cut it goes or
  // comes at once, with the picture)
  const track = Array.isArray((shots as any).mascot) ? (shots as any).mascot : [];
  const mascotOn = style.mascot?.enabled !== false && (shots as any).mascot !== false;
  let mascotOpacity = 1;
  if (mascotOn) {
    const hideIn: string[] = style.mascot?.hideIn || [];
    const hidden = (i: number) => (list[i] as any)?.mascot === false || hideIn.includes(list[i]?.type);
    const h = hidden(cur);
    const changed = cur > 0 && hidden(cur - 1) !== h;
    const p = changed && list[cur]?.camera !== "switch" ? prog(frame, starts[cur], 6, easeOut) : 1;
    mascotOpacity = h ? 1 - p : changed ? p : 1;
  }

  const curShot = list[cur];
  // a long shot that walks through several studies names each one from its word on: shot.sources [{word_index, source}]
  let source = curShot?.source;
  for (const sc of ((curShot as any)?.sources || []) as { word_index: number; source: string }[]) {
    if (frame >= wordFrame(words, sc.word_index, fps)) source = sc.source;
  }
  return (
    <AbsoluteFill style={{ backgroundColor: style.colors.bgOuter, fontFamily: style.fonts.family }}>
      <Background style={style} cam={{ x: cam.x * cs.parallax, y: cam.y * cs.parallax, z: cam.z }} />
      {list.map((_, i) => (Math.abs(i - cur) <= 1 ? renderShot(i) : null))}
      <SwitchFlash list={list} starts={starts} frame={frame} style={style} />
      <Grain style={style} />
      <Footnote style={style} source={source} opacity={1} />
      {mascotOn && mascotOpacity > 0 && (
        <AbsoluteFill style={{ opacity: mascotOpacity }}>
          <Mascot style={style} track={track} words={words} />
        </AbsoluteFill>
      )}
      <Captions words={words} style={style} icons={shots.caption_icons} keys={(shots as any).caption_keys} hook={(shots as any).hook_payload_index} colours={(shots as any).caption_colors} />
    </AbsoluteFill>
  );
};
