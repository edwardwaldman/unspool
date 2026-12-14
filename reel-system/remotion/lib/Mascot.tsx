import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "./anim";

// "Spool": the Unspool mascot. An original character drawn in code: a cotton-reel body (cream flanges, blue thread
// windings), big friendly eyes, thin arms with white cartoon gloves, gold shoes and a loose thread tail that sways.
// It sits in a bottom corner for the whole video and changes pose on cue words (shots.json `mascot` track).
//
// Geometry: drawn in a 200 x 260 viewBox, shown `style.mascot.width` px wide. mascotBox() is the single source of its
// on-screen rectangle; pipeline/lib/layout.mjs repeats the same formula for QA.

export const POSES = [
  "idle", "point", "point-left", "point-right", "point-up",
  "count-1", "count-2", "count-3", "count-4", "count-5",
  "stop", "thumbs-up", "facepalm", "shrug", "hands-together", "wave", "yawn",
  // "think": fist under the chin, eyes up; "hold": one hand out holding the cue's `prop` (owner 2026-12-13: a presenter
  // who reacts on most lines and holds props: a RAM stick, a stopwatch, a stack of photocopies, a chip)
  "think", "hold",
  // round 9 ("match its pose to each line", "look at the object, not the camera"): "open-palm" presents the subject with
  // an open hand; "arms-wide" for "shared" / "everyone"; "lean" leans the whole spool toward the stage and points
  "open-palm", "arms-wide", "lean",
  // "off": Spool sinks out of frame (and stays off until the next cue), e.g. for a hook with one thing to read
  "off",
] as const;
export type Pose = (typeof POSES)[number];
export type MascotCue = { word_index: number; word?: string; frame?: number; pose: string; side?: "left" | "right"; hold?: number; prop?: string };
// Props Spool can hold (cue `prop`, any pose; drawn in the right hand): ram (a memory stick), stopwatch, papers (a stack
// of photocopies), chip (a processor package). Kept inside the reach box, so the layout check still covers them.
export const PROPS = ["ram", "stopwatch", "papers", "chip"];

const VB_W = 200, VB_H = 260;
// arms/hands may reach this far outside the body box (fraction of the box size)
export const REACH = { x: 0.32, top: 0.12 };

export function mascotBox(style: any, side: "left" | "right" = "left") {
  const m = style.mascot;
  const w = m.width, h = Math.round(w * (m.aspect ?? 1.3));
  const y = 1920 - m.bottom - h;
  const pad = w * REACH.x;
  const igW = style.safe?.igColumn?.width ?? 140;
  const x = side === "left" ? m.left : 1080 - igW - (m.rightGap ?? 24) - pad - w;
  return { x, y, w, h, reach: { x: x - pad, y: y - h * REACH.top, w: w + 2 * pad, h: h * (1 + REACH.top) + (m.bottom ?? 0) } };
}

type HandShape = "fist" | "open" | "flat" | "point" | "thumb" | "count1" | "count2" | "count3" | "count4" | "count5";
type HandPose = { x: number; y: number; a: number; s?: number; shape: HandShape };
type PoseDef = { L: HandPose; R: HandPose; look: [number, number]; mouth: string; brows: number; eyes?: "open" | "closed" | "happy"; tilt?: number };

const IDLE_L: HandPose = { x: 22, y: 182, a: 200, shape: "fist" };
const IDLE_R: HandPose = { x: 178, y: 182, a: 160, shape: "fist" };

function poseDef(pose: string, t: number): PoseDef {
  // eyes rest on the stage (up and toward the subject), not the camera
  const base: PoseDef = { L: IDLE_L, R: IDLE_R, look: [5, -4], mouth: "smile", brows: 0 };
  const m = /^count-(\d)$/.exec(pose);
  if (m) return { ...base, R: { x: 184, y: 56, a: 6, s: 1.12, shape: (`count${clamp(Number(m[1]), 1, 5)}`) as HandShape }, look: [2, -3], mouth: "grin" };
  switch (pose) {
    case "point-right": return { ...base, R: { x: 210, y: 104, a: 60, s: 1.05, shape: "point" }, look: [5, -3] };
    case "point-left": return { ...base, L: { x: -10, y: 104, a: -60, s: 1.05, shape: "point" }, look: [-5, -3] };
    case "point-up": return { ...base, R: { x: 180, y: 40, a: 8, s: 1.05, shape: "point" }, look: [2, -6] };
    case "stop": return { ...base, R: { x: 182, y: 92, a: 4, s: 1.4, shape: "flat" }, mouth: "flat", brows: -1, look: [4, -3] };
    case "thumbs-up": return { ...base, L: { x: 14, y: 100, a: -4, s: 1.15, shape: "thumb" }, R: { x: 186, y: 100, a: 4, s: 1.15, shape: "thumb" }, mouth: "grin", eyes: "happy" };
    case "facepalm": return { ...base, R: { x: 126, y: 142, a: -18, s: 1.3, shape: "flat" }, mouth: "grimace", eyes: "closed", tilt: -5 };
    case "shrug": return { ...base, L: { x: 10, y: 120, a: -96, s: 1.0, shape: "open" }, R: { x: 190, y: 120, a: 96, s: 1.05, shape: "open" }, mouth: "wavy", brows: 1, look: [0, -2] };
    case "hands-together": return { ...base, L: { x: 93, y: 222, a: 16, s: 1.05, shape: "flat" }, R: { x: 107, y: 222, a: -16, s: 1.05, shape: "flat" }, mouth: "smile", eyes: "happy" };
    // a big stretchy yawn: both arms up and out, eyes squeezed shut, brows up, mouth a tall open oval
    case "yawn": return { ...base, L: { x: 4, y: 34, a: -28, s: 1.05, shape: "open" }, R: { x: 196, y: 34, a: 28, s: 1.05, shape: "open" }, mouth: "yawn", eyes: "closed", brows: 1.2, look: [0, -2], tilt: -3 };
    case "open-palm": return { ...base, R: { x: 200, y: 112, a: 100, s: 1.12, shape: "open" }, look: [6, -4], mouth: "grin" };
    case "arms-wide": return { ...base, L: { x: -20, y: 92, a: -110, s: 1.12, shape: "open" }, R: { x: 206, y: 92, a: 110, s: 1.12, shape: "open" }, mouth: "grin", eyes: "happy", brows: 1 };
    case "lean": return { ...base, R: { x: 186, y: 80, a: 58, s: 1.0, shape: "point" }, look: [7, -3], mouth: "grin", tilt: 6 };
    case "think": return { ...base, R: { x: 120, y: 176, a: -24, s: 1.12, shape: "fist" }, look: [4, -7], mouth: "flat", brows: 1 };
    case "hold": return { ...base, R: { x: 190, y: 132, a: 12, s: 1.12, shape: "fist" }, look: [5, -1], mouth: "grin" };
    case "wave": return { ...base, R: { x: 188, y: 50, a: 10 + 18 * Math.sin(t / 3.2), s: 1.1, shape: "open" }, mouth: "grin" };
    default: return base;
  }
}

// ---- drawing -------------------------------------------------------------------------------------------------------
const INK = "#0B1530", GLOVE = "#FFFFFF", GLOVE_SH = "#D6DEF5", ARM = "#C9D4F2";
const WOOD = "#F2D49B", WOOD_SIDE = "#C08A4A", WOOD_HOLE = "#7A5428";

// finger slots for a hand pointing up (wrist at 0,0): [x, y, angle deg, length]
const SLOTS: Record<string, [number, number, number, number]> = {
  index: [-7, -26, -8, 15], middle: [-1, -28, 0, 16], ring: [5, -27, 7, 15], pinky: [10, -23, 16, 12], thumb: [-11, -15, -62, 12],
};
const EXT: Record<HandShape, string[]> = {
  fist: [], open: ["index", "middle", "ring", "pinky", "thumb"], flat: ["index", "middle", "ring", "pinky", "thumb"],
  point: ["index"], thumb: ["thumb"], count1: ["index"], count2: ["index", "middle"], count3: ["index", "middle", "ring"],
  count4: ["index", "middle", "ring", "pinky"], count5: ["index", "middle", "ring", "pinky", "thumb"],
};

const Hand: React.FC<{ h: HandPose }> = ({ h }) => {
  const ext = EXT[h.shape];
  const fingers = Object.entries(SLOTS).map(([name, [x, y, a, len]]) => {
    let ang = a, L = ext.includes(name) ? len : 3.5, sx = x, sy = y;
    if (h.shape === "count2" && name === "index") ang = -16;
    if (h.shape === "count2" && name === "middle") ang = 10;
    if (h.shape === "flat" && name !== "thumb") ang = a * 0.35;
    if (h.shape === "thumb" && name === "thumb") { sx = -8; sy = -24; ang = -6; L = 15; }
    if (h.shape === "point" && name === "index") { L = 19; ang = -2; }
    const r = (ang * Math.PI) / 180;
    return { name, x1: sx, y1: sy, x2: sx + Math.sin(r) * L, y2: sy - Math.cos(r) * L };
  });
  const seg = (k: string, w: number, c: string) => fingers.map((f) => (
    <line key={k + f.name} x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} stroke={c} strokeWidth={w} strokeLinecap="round" />
  ));
  if (h.shape === "thumb") return (
    <g transform={`translate(${h.x} ${h.y}) rotate(${h.a}) scale(${h.s ?? 1})`}>
      <line x1={-5} y1={-30} x2={-5} y2={-47} stroke={INK} strokeWidth={13.5} strokeLinecap="round" />
      <rect x={-15.5} y={-33.5} width={31} height={29} rx={11} fill={INK} />
      <rect x={-12.5} y={-6.5} width={25} height={11} rx={4} fill={INK} />
      <line x1={-5} y1={-30} x2={-5} y2={-47} stroke={GLOVE} strokeWidth={9} strokeLinecap="round" />
      <rect x={-13} y={-31} width={26} height={24} rx={9} fill={GLOVE} />
      {[-25, -19, -13].map((y) => <path key={y} d={`M 3 ${y} L 12 ${y}`} stroke={GLOVE_SH} strokeWidth={2.2} strokeLinecap="round" />)}
      <rect x={-10.5} y={-5} width={21} height={8} rx={3} fill={GLOVE} stroke={GLOVE_SH} strokeWidth={1.5} />
    </g>
  );
  return (
    <g transform={`translate(${h.x} ${h.y}) rotate(${h.a}) scale(${h.s ?? 1})`}>
      {/* outline layer, then fill layer, so fingers and palm read as one glove */}
      {seg("o", 12.5, INK)}
      <circle cx={0} cy={-16} r={14.5} fill={INK} />
      <rect x={-12.5} y={-6.5} width={25} height={11} rx={4} fill={INK} />
      {seg("f", 8, GLOVE)}
      <circle cx={0} cy={-16} r={12} fill={GLOVE} />
      <path d="M -9 -9 Q 0 -4 9 -9" stroke={GLOVE_SH} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <rect x={-10.5} y={-5} width={21} height={8} rx={3} fill={GLOVE} stroke={GLOVE_SH} strokeWidth={1.5} />
    </g>
  );
};

const Arm: React.FC<{ from: [number, number]; to: HandPose; out: number }> = ({ from, to, out }) => {
  const mx = (from[0] + to.x) / 2, my = (from[1] + to.y) / 2;
  const dx = to.x - from[0], dy = to.y - from[1];
  const len = Math.hypot(dx, dy) || 1;
  // elbow bows outward (away from the body)
  const cx = mx + (-dy / len) * 12 * out, cy = my + (dx / len) * 12 * out;
  const d = `M ${from[0]} ${from[1]} Q ${cx} ${cy} ${to.x} ${to.y}`;
  return (<>
    <path d={d} stroke={INK} strokeWidth={10} fill="none" strokeLinecap="round" />
    <path d={d} stroke={ARM} strokeWidth={5.5} fill="none" strokeLinecap="round" />
  </>);
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpHand = (a: HandPose, b: HandPose, t: number): HandPose => ({
  x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), a: lerp(a.a, b.a, t), s: lerp(a.s ?? 1, b.s ?? 1, t), shape: t < 0.5 ? a.shape : b.shape,
});

const MOUTHS: Record<string, React.ReactNode> = {
  smile: <path d="M 86 158 Q 100 172 114 158" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />,
  grin: (<>
    <path d="M 84 155 Q 100 180 116 155 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
    <path d="M 92 166 Q 100 175 108 166 Q 100 162 92 166 Z" fill="#F87171" />
  </>),
  flat: <path d="M 88 163 L 112 163" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />,
  grimace: <path d="M 86 166 Q 93 159 100 164 Q 107 169 114 162" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />,
  yawn: (<>
    <ellipse cx={100} cy={166} rx={15} ry={21} fill={INK} stroke={INK} strokeWidth={3} />
    <ellipse cx={100} cy={178} rx={10} ry={6.5} fill="#F87171" />
    <path d="M 89 150 Q 100 146 111 150" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} fill="none" strokeLinecap="round" />
  </>),
  wavy: <path d="M 87 163 Q 93 158 100 163 Q 107 168 113 163" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />,
};

const Prop: React.FC<{ kind?: string; h: HandPose; op: number; t: number }> = ({ kind, h, op, t }) => {
  if (!kind || op <= 0.01) return null;
  const body = (() => {
    if (kind === "ram") return (<g transform="rotate(-62) translate(-14 -86)">
      <rect x={-8} y={0} width={150} height={36} rx={3} fill="#1E7A4A" stroke={INK} strokeWidth={2.5} />
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={4 + i * 22} y={6} width={17} height={16} rx={1.5} fill="#15171C" />)}
      <rect x={-4} y={27} width={142} height={7} fill="#E5B448" />
      {[...Array(18)].map((_, i) => <line key={i} x1={-1 + i * 8} y1={27} x2={-1 + i * 8} y2={34} stroke="#9A7423" strokeWidth={1} />)}
    </g>);
    if (kind === "stopwatch") return (<g transform="translate(6 -44)">
      <rect x={-6} y={-46} width={12} height={10} rx={2} fill="#C9CED6" stroke={INK} strokeWidth={2.5} />
      <circle cx={0} cy={0} r={36} fill="#D9DEE6" stroke={INK} strokeWidth={3} />
      <circle cx={0} cy={0} r={28} fill="#FFFFFF" stroke="#9AA3B2" strokeWidth={1.5} />
      {[...Array(12)].map((_, i) => { const a = (i / 12) * Math.PI * 2; return <line key={i} x1={Math.sin(a) * 23} y1={-Math.cos(a) * 23} x2={Math.sin(a) * 27} y2={-Math.cos(a) * 27} stroke={INK} strokeWidth={2} />; })}
      <line x1={0} y1={0} x2={Math.sin(t / 5) * 22} y2={-Math.cos(t / 5) * 22} stroke="#E5484D" strokeWidth={3} strokeLinecap="round" />
      <circle cx={0} cy={0} r={3.5} fill={INK} />
    </g>);
    if (kind === "papers") return (<g transform="translate(-4 -70) rotate(-8)">
      {[4, 3, 2, 1, 0].map((k) => <rect key={k} x={-34 + k * 3} y={-44 + k * 4} width={68} height={88} rx={2} fill={k ? "#E7E3D8" : "#FBFAF5"} stroke={INK} strokeWidth={2} />)}
      {[0, 1, 2, 3, 4, 5].map((j) => <rect key={j} x={-26} y={-34 + j * 12} width={j === 5 ? 30 : 52} height={4.5} rx={2} fill="#8E96A8" />)}
    </g>);
    if (kind === "chip") return (<g transform="translate(4 -54)">
      <rect x={-34} y={-34} width={68} height={68} rx={5} fill="#1F6A44" stroke={INK} strokeWidth={2.5} />
      <rect x={-22} y={-22} width={44} height={44} rx={3} fill="#C9CED6" stroke="#6B7280" strokeWidth={1.5} />
      <rect x={-22} y={-22} width={44} height={10} rx={3} fill="#FFFFFF" opacity={0.5} />
    </g>);
    return null;
  })();
  return <g transform={`translate(${h.x} ${h.y})`} opacity={op}>{body}</g>;
};

const Eye: React.FC<{ cx: number; look: [number, number]; blink: number; mode: string }> = ({ cx, look, blink, mode }) => {
  const cy = 118;
  if (mode === "closed") return <path d={`M ${cx - 13} ${cy + 2} Q ${cx} ${cy + 10} ${cx + 13} ${cy + 2}`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
  if (mode === "happy") return <path d={`M ${cx - 13} ${cy + 6} Q ${cx} ${cy - 10} ${cx + 13} ${cy + 6}`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
  const ry = 21 * (1 - 0.9 * blink);
  return (<g>
    <ellipse cx={cx} cy={cy} rx={17} ry={ry} fill="#fff" stroke={INK} strokeWidth={3} />
    {blink < 0.6 && (<>
      <circle cx={cx + look[0]} cy={cy + look[1] + 2} r={9} fill={INK} />
      <circle cx={cx + look[0] - 3} cy={cy + look[1] - 2} r={3.2} fill="#fff" />
    </>)}
  </g>);
};

function cueAt(track: MascotCue[], frame: number, words: any[], fps: number, lead: number) {
  // the cue in effect (its change starts `lead` frames before the word), plus the previous one for blending
  const frames = track.map((c) => Math.round((words[c.word_index]?.start ?? 0) * fps) - lead);
  let k = -1;
  for (let i = 0; i < track.length; i++) if (frames[i] <= frame) k = i;
  return { k, frames };
}

export const Mascot: React.FC<{ style: any; track: MascotCue[]; words: any[]; hidden?: boolean }> = ({ style, track, words, hidden }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = style.mascot;
  const lead = m.leadFrames ?? 2;
  const { k, frames } = cueAt(track, frame, words, fps, lead);
  // a pose relaxes back to idle when the next cue is far away (holds 1.8 s, or `hold` seconds)
  const poseOf = (i: number): string => {
    if (i < 0) return track.length && frames[0] <= 0 ? track[0].pose : "idle";
    const c = track[i];
    const next = i + 1 < track.length ? frames[i + 1] : 1e9;
    if (c.pose === "off") return "off"; // off stays off until the next cue
    const holdF = Math.round((c.hold ?? 1.8) * fps);
    if (next - frames[i] > holdF + 24 && frame >= frames[i] + holdF) return "idle";
    return c.pose;
  };
  const sideOf = (i: number): "left" | "right" => {
    for (let j = i; j >= 0; j--) if (track[j]?.side) return track[j].side!;
    return m.side || "left";
  };
  // transition start: the cue frame, or the relax-to-idle frame
  let segStart = k >= 0 ? frames[k] : 0;
  // a cue on the very first frame is already in place on frame 0 (frame 0 is part of the hook)
  let prevPose = k > 0 ? poseOf(k - 1) : k === 0 && frames[0] <= 0 ? track[0].pose : "idle";
  const cur = poseOf(k);
  if (k >= 0) {
    const holdF = Math.round((track[k].hold ?? 1.8) * fps);
    if (cur === "idle" && track[k].pose !== "idle") { segStart = frames[k] + holdF; prevPose = track[k].pose; }
    else if (k > 0) {
      // previous cue may itself have relaxed to idle before this one
      const pk = k - 1, phold = Math.round((track[pk].hold ?? 1.8) * fps);
      if (frames[k] - frames[pk] > phold + 24 && track[pk].pose !== "off") prevPose = "idle";
    }
  }
  const sp = spring({ frame: frame - segStart, fps, config: { damping: 11, stiffness: 210, mass: 0.55 } });
  const t = frame;
  // "point" means "toward the stage": right when Spool sits on the left, left when it sits on the right
  const sideNow = sideOf(k), sidePrev = sideOf(k - 1);
  const resolve = (p: string, sd: string) => (p === "point" ? (sd === "left" ? "point-right" : "point-left") : p === "off" ? "idle" : p);
  // "off": sink below the frame edge; coming back is a spring up
  const offAmt = cur === "off" && prevPose === "off" ? 1 : cur === "off" ? clamp(sp) : prevPose === "off" ? 1 - clamp(sp) : 0;
  const A = poseDef(resolve(prevPose, sidePrev), t), B = poseDef(resolve(cur, sideNow), t);
  const L = lerpHand(A.L, B.L, sp), R = lerpHand(A.R, B.R, sp);
  const look: [number, number] = [lerp(A.look[0], B.look[0], clamp(sp)), lerp(A.look[1], B.look[1], clamp(sp))];
  const changed = prevPose !== cur;
  const u = frame - segStart;
  // squash on the change, then a small stretch (one overshoot only)
  const squash = changed ? (u >= 0 && u < 6 ? Math.sin((u / 6) * Math.PI) : u >= 6 && u < 12 ? -0.45 * Math.sin(((u - 6) / 6) * Math.PI) : 0) : 0;
  const breathe = Math.sin(frame / 14);
  const sy = 1 - 0.07 * squash + 0.012 * breathe, sx = 1 + 0.045 * squash - 0.006 * breathe;
  const bob = 2.2 * Math.sin(frame / 14 + 1);
  const tilt = lerp(A.tilt ?? 0, B.tilt ?? 0, clamp(sp));
  const mouth = sp < 0.5 ? A.mouth : B.mouth;
  // a prop shows while its cue holds (it appears with the pose change and leaves when Spool relaxes or the next cue
  // has none)
  const propNow = k >= 0 && cur !== "idle" && cur !== "off" ? track[k].prop : undefined;
  const propOp = propNow ? clamp(sp * 1.4) : 0;
  const eyes = sp < 0.5 ? A.eyes || "open" : B.eyes || "open";
  const brows = lerp(A.brows, B.brows, clamp(sp));
  // blink every ~3.3 s for 4 frames (not during closed/happy eyes)
  const bp = (frame + 40) % 100;
  const blink = bp < 4 ? Math.sin((bp / 4) * Math.PI) : 0;
  // side: hop across when a cue changes it
  const side = sideOf(k), prevSide = sideOf(k - 1);
  const boxL = mascotBox(style, "left"), boxR = mascotBox(style, "right");
  const sideP = side === prevSide ? 1 : spring({ frame: frame - (k >= 0 ? frames[k] : 0), fps, config: { damping: 14, stiffness: 120 } });
  const fromX = prevSide === "left" ? boxL.x : boxR.x, toX = side === "left" ? boxL.x : boxR.x;
  const x = lerp(fromX, toX, sideP);
  const hop = side === prevSide ? 0 : -60 * Math.sin(clamp(sideP) * Math.PI);
  const box = boxL;
  const scale = box.w / VB_W;
  // enter/exit (hidden shots)
  const vis = hidden ? 0 : 1 - offAmt;
  // thread colours: style mascot.thread (4 stops, dark -> light -> mid -> dark); default the series blue
  const TH: string[] = m.thread ?? ["#1E4FB8", "#4B8DF8", "#3B82F6", "#1D4AAE"];
  // thread tail sway
  const sw = Math.sin(frame / 11) * 5, sw2 = Math.cos(frame / 13) * 4;
  return (
    <div style={{ position: "absolute", left: x, top: box.y + hop, width: box.w, height: box.h, opacity: vis,
      transform: `translateY(${bob + offAmt * 420}px)`, pointerEvents: "none" }}>
      <svg width={box.w} height={box.h} viewBox={`0 0 ${VB_W} ${VB_H}`} style={{ overflow: "visible", filter: `drop-shadow(0 0 16px ${m.glow ?? "rgba(59,130,246,0.30)"})` }}>
        <defs>
          <linearGradient id="spool-thread" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor={TH[0]} /><stop offset="40%" stopColor={TH[1]} /><stop offset="70%" stopColor={TH[2]} /><stop offset="100%" stopColor={TH[3]} />
          </linearGradient>
          <radialGradient id="spool-shadow"><stop offset="0%" stopColor="#000" stopOpacity={0.55} /><stop offset="100%" stopColor="#000" stopOpacity={0} /></radialGradient>
        </defs>
        {/* soft ground shadow */}
        <ellipse cx={100} cy={262} rx={96 * (1 + 0.04 * squash)} ry={10} fill="url(#spool-shadow)" />
        <g transform={`translate(100 250) rotate(${tilt}) scale(${sx} ${sy}) translate(-100 -250)`}>
          {/* thread tail: the loose end, sways */}
          <path d={`M 158 206 C ${188 + sw} 206, ${198 + sw2} 232, ${180 + sw} 244 C ${170 + sw2} 252, ${186 + sw} 262, ${204 + sw2} 254`}
            stroke={INK} strokeWidth={8} fill="none" strokeLinecap="round" />
          <path d={`M 158 206 C ${188 + sw} 206, ${198 + sw2} 232, ${180 + sw} 244 C ${170 + sw2} 252, ${186 + sw} 262, ${204 + sw2} 254`}
            stroke={TH[1]} strokeWidth={4.5} fill="none" strokeLinecap="round" />
          {/* bottom flange */}
          <ellipse cx={100} cy={238} rx={82} ry={16} fill={WOOD_SIDE} stroke={INK} strokeWidth={3} />
          <rect x={18} y={226} width={164} height={12} fill={WOOD_SIDE} />
          <line x1={18} y1={226} x2={18} y2={238} stroke={INK} strokeWidth={3} />
          <line x1={182} y1={226} x2={182} y2={238} stroke={INK} strokeWidth={3} />
          <ellipse cx={100} cy={226} rx={82} ry={16} fill={WOOD} stroke={INK} strokeWidth={3} />
          {/* shoes, peeking out under the bottom flange */}
          <ellipse cx={70} cy={256} rx={21} ry={9} fill="#F5B942" stroke={INK} strokeWidth={3} />
          <ellipse cx={130} cy={256} rx={21} ry={9} fill="#F5B942" stroke={INK} strokeWidth={3} />
          {/* barrel: wound thread */}
          <path d="M 40 60 L 40 226 A 60 12 0 0 0 160 226 L 160 60 Z" fill="url(#spool-thread)" stroke={INK} strokeWidth={3} />
          {Array.from({ length: 17 }).map((_, i) => {
            const y = 70 + i * 9.6;
            return <path key={i} d={`M 42 ${y} Q 100 ${y + 7} 158 ${y}`} stroke="#9CC2FF" strokeOpacity={0.32} strokeWidth={2} fill="none" />;
          })}
          {/* arms behind the hands */}
          <Arm from={[44, 138]} to={L} out={-1} />
          <Arm from={[156, 138]} to={R} out={1} />
          {/* face */}
          <ellipse cx={64} cy={150} rx={9} ry={5} fill="#F5B942" opacity={0.5} />
          <ellipse cx={136} cy={150} rx={9} ry={5} fill="#F5B942" opacity={0.5} />
          <path d={`M 64 ${92 - 4 * brows} Q 76 ${86 - 6 * brows + (brows < 0 ? 6 : 0)} 90 ${92 - 2 * brows + (brows < 0 ? 5 : 0)}`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
          <path d={`M 110 ${92 - 2 * brows + (brows < 0 ? 5 : 0)} Q 124 ${86 - 6 * brows + (brows < 0 ? 6 : 0)} 136 ${92 - 4 * brows}`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Eye cx={78} look={look} blink={eyes === "open" ? blink : 0} mode={eyes} />
          <Eye cx={122} look={look} blink={eyes === "open" ? blink : 0} mode={eyes} />
          {MOUTHS[mouth] || MOUTHS.smile}
          {/* top flange (in front of the barrel top) */}
          <ellipse cx={100} cy={62} rx={82} ry={16} fill={WOOD_SIDE} stroke={INK} strokeWidth={3} />
          <rect x={18} y={48} width={164} height={14} fill={WOOD_SIDE} />
          <line x1={18} y1={48} x2={18} y2={62} stroke={INK} strokeWidth={3} />
          <line x1={182} y1={48} x2={182} y2={62} stroke={INK} strokeWidth={3} />
          <ellipse cx={100} cy={48} rx={82} ry={16} fill={WOOD} stroke={INK} strokeWidth={3} />
          <ellipse cx={100} cy={48} rx={16} ry={4.5} fill={WOOD_HOLE} />
          <path d="M 40 44 Q 70 38 92 40" stroke="#fff" strokeOpacity={0.55} strokeWidth={3} fill="none" strokeLinecap="round" />
          {/* hands last: they may pass in front of the face (facepalm, hands together) */}
          <Hand h={L} />
          <Prop kind={propNow} h={R} op={propOp} t={t} />
          <Hand h={R} />
        </g>
      </svg>
    </div>
  );
};

// Interpolation helper some callers use for fading the mascot in and out.
export const fade = (f: number, at: number, len = 8) => interpolate(f, [at, at + len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
