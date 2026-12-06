"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { HighlightColor, Mood, SceneSpec, Visual } from "@/lib/schema";
import { MoodCtx, STORY_SHOTS, StoryObjects, focusIndex, impact, layoutScene } from "./story-scene";
import { mat, popEase, rbox, rcyl, tone } from "./toy-kit";
import { ReelIcon } from "./icon";
import { useFitText } from "./fit-text";
import { sentenceCase } from "./text";
import { SETTING_LOOK, type SettingName } from "./setting-look";
import { mixHex, readableOn } from "@/lib/contrast";
import { FRAME_BASE } from "./accent";

// Generated reels as real 3D scenes, in the look of the hand-made demo reels: lit, solid objects on a soft
// stage, black label chips with leader lines pinned to things in the scene, and a camera that drifts and
// pushes in while the beat plays. One scene per visual type, built from the beat's own words and icons.

type SceneVisual = Exclude<Visual, { type: "quiz" }>;
export type Scene3DProps = { visual: SceneVisual; progress: number; accent: string; colors: Record<HighlightColor, string>; beatKey: string; scene?: SceneSpec; mood?: Mood; onLost?: () => void; /** Behind the quiz: the scene plays on, without its heading and labels competing with the question. */ bare?: boolean; /** The reel is playing. When it isn't (the first frame before play, or paused) the scene settles and then holds still, like a paused video. */ playing?: boolean };

const SCENE_TYPES = new Set(["hook", "bigword", "split", "flow", "list", "icons", "crowd", "stat"]);
export const hasScene = (v: { type: string }) => SCENE_TYPES.has(v.type);

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const smooth = (x: number) => clamp(x) * clamp(x) * (3 - 2 * clamp(x));
const sentence = (s: string) => sentenceCase(s.replace(/[*#^~]/g, ""));
const CREAM = "#efe8d6";
const INK = "#121512";

/** Frees a texture or geometry made in useMemo when it is replaced or unmounted (three.js never does). */
function useDispose(x: { dispose: () => void }) {
  useEffect(() => () => x.dispose(), [x]);
}

function hookFont() {
  if (typeof document === "undefined") return "sans-serif";
  const f = getComputedStyle(document.documentElement).getPropertyValue("--font-hook").trim();
  return f ? `${f}, sans-serif` : "sans-serif";
}

// ---------------------------------------------------------------- textures

/** Words on a transparent canvas, shrunk to fit, for a plane standing in the scene. */
function useTextTexture(text: string, color: string, opts: { w?: number; h?: number; weight?: number; max?: number } = {}) {
  const { w = 1024, h = 256, weight = 800, max = 190 } = opts;
  const out = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    const font = hookFont();
    let size = max;
    g.font = `${weight} ${size}px ${font}`;
    while (size > 24 && g.measureText(text).width > w * 0.94) {
      size -= 6;
      g.font = `${weight} ${size}px ${font}`;
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(0,0,0,.35)";
    g.fillText(text, w / 2 + size * 0.04, h / 2 + size * 0.07);
    g.fillStyle = color;
    g.fillText(text, w / 2, h / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { tex: t, aspect: w / h, fill: Math.min(1, (g.measureText(text).width + size * 0.2) / w) };
  }, [text, color, w, h, weight, max]);
  useDispose(out.tex);
  return out;
}

/** A Lucide icon drawn on a square face (the face of a tile). */
function useIconTexture(name: string, ink: string, bg: string) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const svg = renderToStaticMarkup(<ReelIcon name={name} size={150} strokeWidth={1.7} />).replace(/currentColor/g, ink);
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 53, 53, 150, 150);
      t.needsUpdate = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.includes("xmlns") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
    return t;
  }, [name, ink, bg]);
  useDispose(tex);
  return tex;
}

/**
 * A soft studio reflection map (as the demo's glossy bowl and spoon have): without one, smooth and metal
 * materials reflect nothing and read as flat plastic. Built once per canvas, freed with it.
 */
function StudioEnvironment() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { gl, scene } = get();
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      env.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [get]);
  return null;
}

// ---------------------------------------------------------------- labels (chips pinned to the scene)

type Pin = { id: string; text: string; pos: THREE.Vector3; tone: "dark" | "accent"; line: number };
type PinApi = { set: (p: Pin) => void; drop: (id: string) => void };
const PinCtx = createContext<PinApi | null>(null);

/** A black chip with a leader line down to a point in the scene. */
function Label({ id, text, position, tone = "dark", line = 34 }: { id: string; text: string; position: [number, number, number]; tone?: "dark" | "accent"; line?: number }) {
  const api = useContext(PinCtx);
  const [x, y, z] = position;
  useEffect(() => {
    api?.set({ id, text, pos: new THREE.Vector3(x, y, z), tone, line });
    return () => api?.drop(id);
  }, [api, id, text, x, y, z, tone, line]);
  return null;
}

/** Projects every pin to the screen each frame and moves its chip there (no React re-render per frame). */
function PinProjector({ pins, els }: { pins: React.RefObject<Map<string, Pin>>; els: React.RefObject<Map<string, HTMLDivElement>> }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    for (const [id, p] of pins.current) {
      const el = els.current.get(id);
      if (!el) continue;
      v.copy(p.pos).project(camera);
      const sx = ((v.x + 1) / 2) * size.width;
      const sy = ((1 - v.y) / 2) * size.height;
      // Whole pixels: a chip on a fractional offset renders its text blurry.
      el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`;
      // A chip whose object the push-in has moved off the safe area (under the rail or toward the captions) hides.
      const inside = v.x > -1 && v.x < SAFE.right + 0.08 && v.y > SAFE.bottom && v.y < 1;
      el.style.opacity = v.z < 1 && inside ? "1" : "0";
    }
  });
  return null;
}

// ---------------------------------------------------------------- building blocks

/** Pops its children in (scale) after `delay` seconds from mount. */
function Pop({ delay = 0, children, position }: { delay?: number; children: React.ReactNode; position?: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame((s) => {
    if (t0.current === null) t0.current = s.clock.elapsedTime;
    const k = popEase((s.clock.elapsedTime - t0.current - delay) / 0.7);
    ref.current?.scale.setScalar(Math.max(0.0001, k));
  });
  return (
    <group ref={ref} position={position} scale={0.0001}>
      {children}
    </group>
  );
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

/** A chunky rounded tile with an icon on its face. */
function Tile({ icon, body, ink = INK, size = 1, spin = 0 }: { icon: string; body: string; ink?: string; size?: number; spin?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRect(1, 1, 0.18), { depth: 0.28, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 10 });
    g.translate(0, 0, -0.14);
    return g;
  }, []);
  useDispose(geo);
  const face = useIconTexture(icon, ink, body);
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (ref.current && spin) ref.current.rotation.y = Math.sin(s.clock.elapsedTime * spin) * 0.35;
  });
  return (
    <group ref={ref} scale={size}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial color={body} roughness={0.5} clearcoat={0.3} clearcoatRoughness={0.45} />
      </mesh>
      <mesh position={[0, 0, 0.196]}>
        <planeGeometry args={[0.86, 0.86]} />
        <meshStandardMaterial map={face} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** A soft-edged plinth with a lighter top inlay, the stand the template scenes put things on. */
function Pedestal({ radius = 0.75, height = 0.35, color = "#262b26" }: { radius?: number; height?: number; color?: string }) {
  return (
    <group>
      <mesh geometry={rcyl(radius * 1.04, height, 0.07, radius)} material={mat(color)} castShadow receiveShadow />
      <mesh geometry={rcyl(radius * 0.86, 0.025, 0.012)} material={mat(tone(color, 0.08))} position={[0, height - 0.012, 0]} receiveShadow />
    </group>
  );
}

/** Words standing in the scene. `height` is the world height of the text line. */
function Words({ text, color, height = 0.7, position = [0, 0, 0], max }: { text: string; color: string; height?: number; position?: [number, number, number]; max?: number }) {
  const { tex, aspect } = useTextTexture(text, color, { max });
  return (
    <mesh position={position}>
      <planeGeometry args={[height * aspect, height]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

function Arrow({ from, to, color }: { from: [number, number, number]; to: [number, number, number]; color: string }) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  const mid = a.clone().lerp(b, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return (
    <group position={mid} quaternion={q}>
      <mesh position={[0, -0.12, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, len - 0.3, 16]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, len / 2 - 0.15, 0]} castShadow>
        <coneGeometry args={[0.15, 0.3, 20]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- camera

type Shot = { pos: [number, number, number]; look: [number, number, number]; fov?: number; sway?: number; push?: number; /** The camera's move across the beat (story scenes), like a shot in a film. */ move?: SceneSpec["move"]; /** 0..1: how far the beat pushes in from the whole cast to its hero (story scenes). */ focus?: number; /** Bleeds off the frame on purpose (a crowd field): skip auto-framing. */ noFit?: boolean };

/**
 * Where the scene may sit on screen, in normalized device coordinates of the 3D stage: clear of the beat's key
 * term at the top, the action rail on the right and the captions and account block at the bottom.
 */
export const SAFE = { left: -0.84, right: 0.6, bottom: -0.92, top: 0.5 };
/** World units added above the content for the label chips (chip + leader line) pinned on top of objects. */
const LABEL_HEADROOM = 0.45;

/** The beat's content group, which the camera keeps framed. */
const ContentCtx = createContext<React.RefObject<THREE.Group | null> | null>(null);

/**
 * Glides to the shot, then drifts sideways and pushes in a little as the beat plays, and keeps everything in the
 * beat framed: every frame it measures the real content (whatever shapes, sizes and count the script produced,
 * on any screen shape), then moves back or in and slides sideways so all of it sits inside SAFE. Nothing is ever
 * cropped, hidden under the rail or under the captions, however a future scene is laid out.
 */
function CameraRig({ shot, progress }: { shot: Shot; progress: number }) {
  const content = useContext(ContentCtx);
  const look = useRef(new THREE.Vector3(...shot.look));
  const prog = useRef(progress);
  const fit = useRef({ scale: 1, off: new THREE.Vector3() });
  const tmp = useRef({ box: new THREE.Box3(), hero: new THREE.Box3(), part: new THREE.Box3(), corner: new THREE.Vector3() });
  useEffect(() => {
    prog.current = progress;
  }, [progress]);
  useFrame((s, dt) => {
    const camera = s.camera as THREE.PerspectiveCamera;
    // Smooth, frame-rate independent dolly: the camera eases toward its goal instead of snapping to it.
    const t = s.clock.elapsedTime, k = 1 - Math.pow(0.02, dt);
    const sway = (shot.sway ?? 0.5) * 0.5, push = shot.push ?? 0.12;
    const aspect = s.size.width / Math.max(1, s.size.height);
    const back = clamp(1.05 / aspect, 1, 2.4) * (1 - push * easeOut(prog.current));
    const lk = new THREE.Vector3(...shot.look);
    const f = fit.current;
    // The beat's move, driven by how far the line has played: an orbit swings around the cast, a crane rises or
    // sinks, a truck slides past, a whip snaps in from the side as the beat starts.
    const p = smooth(prog.current), mv = shot.move;
    const yaw = mv === "orbit" ? (p - 0.5) * 1.0 : mv === "whip" ? 1.15 * (1 - easeOut(prog.current / 0.14)) : 0;
    const lift = mv === "crane_up" ? -0.9 + 2.2 * p : mv === "crane_down" ? 1.6 - 2.1 * p : 0;
    const slide = mv === "truck" ? (p - 0.5) * 3.6 : 0;
    const rel = new THREE.Vector3(shot.pos[0] + Math.sin(t * 0.22) * sway + slide, shot.pos[1] + Math.sin(t * 0.17) * 0.04 + lift, shot.pos[2]).sub(lk);
    if (yaw) rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const goal = rel.multiplyScalar(back * f.scale).add(lk).add(f.off);
    camera.position.lerp(goal, k);
    // Landings and impacts kick the camera, then it settles (a hand-held jolt, not a wobble).
    if (impact.v > 0.002) {
      const a = impact.v * 0.13;
      camera.position.x += Math.sin(t * 61) * a;
      camera.position.y += Math.cos(t * 47) * a * 0.8;
      impact.v *= Math.pow(0.004, dt);
    }
    look.current.lerp(lk.clone().add(f.off), k);
    camera.lookAt(look.current);
    const fov = shot.fov ?? 34;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * k;
      camera.updateProjectionMatrix();
    }

    // Auto-framing: project the content's bounds and correct distance and position toward SAFE.
    const g = content?.current;
    if (!g || shot.noFit) return;
    const { box, hero, part, corner } = tmp.current;
    measure(g, box, part, hero);
    if (box.isEmpty()) return;
    box.max.y += LABEL_HEADROOM;
    // The push-in: as the beat plays, the frame tightens from the whole cast onto the hero (with a little room
    // around it), so the camera ends close on what the beat is about, the rest of the cast at the frame's edges.
    const w = (shot.focus ?? 0) * (0.45 + 0.55 * smooth(prog.current));
    if (w > 0 && !hero.isEmpty()) {
      const pad = Math.max(0.2, (hero.max.y - hero.min.y) * 0.12);
      hero.expandByVector(new THREE.Vector3(pad, 0, pad));
      hero.max.y += LABEL_HEADROOM;
      box.min.lerp(hero.min, w);
      box.max.lerp(hero.max, w);
    }
    camera.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      x0 = Math.min(x0, corner.x);
      x1 = Math.max(x1, corner.x);
      y0 = Math.min(y0, corner.y);
      y1 = Math.max(y1, corner.y);
    }
    const sw = SAFE.right - SAFE.left, sh = SAFE.top - SAFE.bottom;
    // How much bigger (or smaller) than the safe area the content is; aim to fill ~90% of it (a push-in tightens
    // that over the beat, a pull-out loosens it).
    const fill = mv === "push_in" ? 0.72 + 0.24 * p : mv === "pull_out" ? 0.96 - 0.26 * p : 0.9;
    const need = Math.max((x1 - x0) / sw, (y1 - y0) / sh) / fill;
    // Gentler than the dolly itself (so the two never chase each other into a wobble), and a small dead band so
    // breathing, bobbing objects don't make the camera hunt.
    const kk = 1 - Math.pow(0.05, dt);
    if (Number.isFinite(need) && need > 0 && Math.abs(need - 1) > 0.025) f.scale = clamp(f.scale * (1 + (need - 1) * kk), 0.45, 5);
    // Slide so the content's centre lands on the safe area's centre.
    const dist = camera.position.distanceTo(look.current);
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * dist, halfW = halfH * camera.aspect;
    const dx = ((x0 + x1) / 2 - (SAFE.left + SAFE.right) / 2) * halfW, dy = ((y0 + y1) / 2 - (SAFE.bottom + SAFE.top) / 2) * halfH;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    if (Number.isFinite(dx) && Number.isFinite(dy)) f.off.addScaledVector(right, dx * kk).addScaledVector(up, dy * kk);
    f.off.clampLength(0, 6);
  });
  return null;
}

/**
 * The content's real bounds: every visible mesh, except helpers that aren't the content (contact shadows,
 * floor glows: userData.noFit), which would otherwise make the camera frame empty floor.
 */
function measure(g: THREE.Object3D, box: THREE.Box3, part: THREE.Box3, hero?: THREE.Box3) {
  box.makeEmpty();
  hero?.makeEmpty();
  g.updateWorldMatrix(true, true);
  // Story objects carry an invisible stand-in at their settled size: frame those alone when there are any, so the
  // camera holds steady while things pop in, bob and breathe instead of chasing every frame of the animation.
  let proxies = false;
  g.traverse((o) => {
    if (!o.userData.fitProxy) return;
    const m = o as THREE.Mesh;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.union(part.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
    if (o.userData.focus) hero?.union(part);
    proxies = true;
  });
  if (proxies) return;
  g.traverseVisible((o) => {
    if (o.userData.noFit) return;
    const m = o as THREE.Mesh & { isInstancedMesh?: boolean; boundingBox?: THREE.Box3 | null; computeBoundingBox?: () => void };
    if (!m.isMesh) return;
    let bb: THREE.Box3 | null | undefined;
    if (m.isInstancedMesh) {
      if (!m.boundingBox) m.computeBoundingBox?.();
      bb = m.boundingBox;
    } else {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      bb = m.geometry.boundingBox;
    }
    if (!bb || bb.isEmpty()) return;
    box.union(part.copy(bb).applyMatrix4(m.matrixWorld));
  });
}

// ---------------------------------------------------------------- scenes

function CrowdScene({ v, progress, accent }: { v: Extract<Visual, { type: "crowd" }>; progress: number; accent: string }) {
  const N = 20, GAP = 0.42;
  const ref = useRef<THREE.InstancedMesh>(null);
  // Who's in the sample: a fixed pseudo-random pick, the same every time the beat plays.
  const picked = useMemo(() => Array.from({ length: N * N }, (_, i) => { const h = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return h - Math.floor(h) < clamp(v.ratio, 0.02, 0.9); }), [v.ratio]);
  const firstPicked = useMemo(() => {
    // A highlighted person near the front-middle, to pin the sample label on.
    let best = -1, score = -1e9;
    picked.forEach((p, i) => {
      if (!p) return;
      const x = (i % N) - N / 2, z = Math.floor(i / N);
      const s = z * 1.2 - Math.abs(x) * 1.5;
      if (s > score) {
        score = s;
        best = i;
      }
    });
    return best < 0 ? N * N - N / 2 : best;
  }, [picked]);
  const pale = useMemo(() => new THREE.Color("#c8d3a6"), []), dim = useMemo(() => new THREE.Color("#3a4136"), []), hot = useMemo(() => new THREE.Color(accent), [accent]);
  const m = useMemo(() => new THREE.Matrix4(), []), c = useMemo(() => new THREE.Color(), []);
  useFrame((s) => {
    const mesh = ref.current;
    if (!mesh) return;
    const lit = easeOut((progress - 0.3) / 0.25);
    for (let i = 0; i < N * N; i++) {
      const x = ((i % N) - (N - 1) / 2) * GAP, z = (Math.floor(i / N) - (N - 1) / 2) * GAP;
      const bob = picked[i] && lit > 0 ? Math.abs(Math.sin(s.clock.elapsedTime * 3 + i)) * 0.06 * lit : 0;
      m.makeTranslation(x, 0.32 + bob, z);
      mesh.setMatrixAt(i, m);
      c.copy(pale).lerp(picked[i] ? hot : dim, lit);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  const fx = ((firstPicked % N) - (N - 1) / 2) * GAP, fz = (Math.floor(firstPicked / N) - (N - 1) / 2) * GAP;
  return (
    <>
      <CameraRig shot={{ pos: [0, 4.2, 7.4], look: [0, 0, 0.6], fov: 38, sway: 0.8, push: 0.25, noFit: true }} progress={progress} />
      <instancedMesh ref={ref} args={[undefined, undefined, N * N]} castShadow>
        <capsuleGeometry args={[0.11, 0.3, 6, 12]} />
        <meshStandardMaterial roughness={0.55} />
      </instancedMesh>
      <Label id="total" text={v.total_label.toUpperCase()} position={[0, 0.75, -2.6]} />
      {progress > 0.32 && <Label id="pick" text={v.highlight_label.toUpperCase()} position={[fx, 0.6, fz]} tone="accent" />}
    </>
  );
}

function BigWordScene({ v, progress, color }: { v: Extract<Visual, { type: "bigword" }>; progress: number; color: string }) {
  const parts = v.word.split(/\s*·\s*/).filter(Boolean);
  const subs = v.sub.split(/\s*·\s*/).filter(Boolean);
  if (parts.length > 1) {
    return (
      <>
        <CameraRig shot={{ pos: [0, 1.6, 6.2], look: [0, 0.9, 0], fov: 36 }} progress={progress} />
        {parts.slice(0, 3).map((p, i, arr) => {
          const x = (i - (arr.length - 1) / 2) * 2.4;
          return (
            <Pop key={i} delay={i * 0.2} position={[x, 0, 0]}>
              <Pedestal radius={0.9} />
              <Words text={sentence(p)} color={color} height={0.62} position={[0, 1.05, 0]} />
              {subs[i] && <Label id={`s${i}`} text={sentence(subs[i])} position={[0, 0.38, 0.6]} line={22} />}
            </Pop>
          );
        })}
      </>
    );
  }
  return (
    <>
      <CameraRig shot={{ pos: [0, 1.4, 5.6], look: [0, 1.05, 0], fov: 34, push: 0.18 }} progress={progress} />
      <Pop>
        <Pedestal radius={1.7} height={0.3} />
        <Words text={sentence(v.word)} color={color} height={0.8} position={[0, 1.05, 0]} />
      </Pop>
      {v.sub && <Label id="sub" text={sentence(v.sub.replace(/\s*·\s*/g, ", "))} position={[0, 0.32, 1.2]} line={26} />}
    </>
  );
}

function StatScene({ v, progress, color }: { v: Extract<Visual, { type: "stat" }>; progress: number; color: string }) {
  const rise = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame((s) => {
    if (t0.current === null) t0.current = s.clock.elapsedTime;
    rise.current?.scale.set(1, Math.max(0.01, easeOut((s.clock.elapsedTime - t0.current) / 0.8)), 1);
  });
  return (
    <>
      <CameraRig shot={{ pos: [0, 2.0, 5.8], look: [0, 1.4, 0], fov: 34 }} progress={progress} />
      <group ref={rise}>
        <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.2, 1.3, 1.2, 64]} />
          <meshStandardMaterial color="#232823" roughness={0.3} metalness={0.3} />
        </mesh>
        <mesh position={[0, 1.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.18, 64]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      </group>
      <Pop delay={0.35}>
        <Words text={v.value} color={color} height={1.0} position={[0, 2.05, 0]} />
      </Pop>
      <Label id="lab" text={v.label.toUpperCase()} position={[0, 1.25, 1.1]} line={20} />
    </>
  );
}

function SplitScene({ v, progress, accent }: { v: Extract<Visual, { type: "split" }>; progress: number; accent: string }) {
  const sides = [v.left, v.right];
  return (
    <>
      <CameraRig shot={{ pos: [0, 2.0, 7.6], look: [0, 1.0, 0], fov: 36 }} progress={progress} />
      {sides.map((s, i) => {
        const x = i ? 1.3 : -1.3;
        return (
          <Pop key={i} delay={i * 0.25} position={[x, 0, 0]}>
            <Pedestal radius={0.8} height={0.3} />
            <group position={[0, 1.0, 0]}>
              <Tile icon={s.icon} body={i ? accent : CREAM} size={0.85} spin={0.6} />
            </group>
            <Words text={sentence(s.title)} color="#ffffff" height={0.3} position={[0, 1.8, 0]} max={130} />
            <Label id={`side${i}`} text={sentence(s.sub)} position={[0, 0.3, 0.75]} line={20} />
          </Pop>
        );
      })}
      {v.mode === "to" ? (
        <Pop delay={0.5}>
          <Arrow from={[-0.6, 1.0, 0]} to={[0.6, 1.0, 0]} color={accent} />
        </Pop>
      ) : (
        <Pop delay={0.5}>
          <Words text="VS" color={accent} height={0.55} position={[0, 1.0, 0.3]} />
        </Pop>
      )}
    </>
  );
}

function FlowScene({ v, progress, accent }: { v: Extract<Visual, { type: "flow" }>; progress: number; accent: string }) {
  const steps = v.steps.slice(0, 4);
  const n = steps.length;
  const xs = steps.map((_, i) => (i - (n - 1) / 2) * 1.55);
  const on = Math.min(n, Math.floor(progress * n * 1.15) + 1);
  const focus = xs[on - 1] ?? 0;
  return (
    <>
      <CameraRig shot={{ pos: [focus * 0.3, 2.3, 7.0 + n * 0.6], look: [focus * 0.25, 0.9, 0], fov: 38 }} progress={progress} />
      {steps.map((s, i) => (
        <Pop key={i} delay={i * 0.18} position={[xs[i], 0, i % 2 ? -0.5 : 0.3]}>
          <Pedestal radius={0.62} height={0.22} color={i < on ? "#2c3427" : "#20241f"} />
          <group position={[0, 0.85, 0]}>
            <Tile icon={s.icon} body={i < on ? accent : CREAM} size={0.75} />
          </group>
          <Words text={sentence(s.title)} color={i < on ? "#ffffff" : "rgba(255,255,255,.55)"} height={0.3} position={[0, 1.7, 0]} />
          {i < on && <Label id={`st${i}`} text={sentence(s.sub)} position={[0, 0.22, 0.6]} line={18} />}
        </Pop>
      ))}
      {steps.slice(1).map((_, i) => (
        <Pop key={`a${i}`} delay={0.3 + i * 0.18}>
          <Arrow from={[xs[i] + 0.55, 0.85, i % 2 ? -0.5 : 0.3]} to={[xs[i + 1] - 0.55, 0.85, (i + 1) % 2 ? -0.5 : 0.3]} color={i + 1 < on ? accent : "#5b6356"} />
        </Pop>
      ))}
    </>
  );
}

function ListScene({ v, progress, accent }: { v: Extract<Visual, { type: "list" }>; progress: number; accent: string }) {
  const items = v.items.slice(0, 5);
  const shown = Math.min(items.length, Math.floor(progress * items.length * 1.2) + 1);
  return (
    <>
      <CameraRig shot={{ pos: [2.4, 2.4, 6.0], look: [0, 0.55 + items.length * 0.18, 0], fov: 36 }} progress={progress} />
      <Label id="title" text={v.title.toUpperCase()} position={[0, 0.5 + items.length * 0.42, 0]} />
      {items.slice(0, shown).map((it, i) => (
        <Drop key={i} y={0.2 + i * 0.42} rot={(i % 2 ? 1 : -1) * 0.12}>
          <mesh geometry={rbox(2.4, 0.36, 1.5, 0.09)} material={mat(i === shown - 1 ? accent : i % 2 ? "#d9cfb6" : CREAM)} castShadow receiveShadow />
          <Words text={sentence(it.label)} color={INK} height={0.24} position={[0, 0, 0.752]} max={150} />
        </Drop>
      ))}
    </>
  );
}

/** Drops a slab in from above onto its place in the stack. */
function Drop({ y, rot, children }: { y: number; rot: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame((s) => {
    if (t0.current === null) t0.current = s.clock.elapsedTime;
    const k = clamp((s.clock.elapsedTime - t0.current) / 0.45);
    const bounce = k < 1 ? (1 - k) * (1 - k) * 2.2 : 0;
    if (ref.current) ref.current.position.y = y + bounce;
  });
  return (
    <group ref={ref} position={[0, y + 2.2, 0]} rotation={[0, rot, 0]}>
      {children}
    </group>
  );
}

function IconsScene({ v, progress, accent }: { v: Extract<Visual, { type: "icons" }>; progress: number; accent: string }) {
  const items = v.items.slice(0, 3);
  const xs = items.map((_, i) => (i - (items.length - 1) / 2) * 1.6);
  return (
    <>
      <CameraRig shot={{ pos: [0, 1.9, 7.2], look: [0, 0.95, 0], fov: 36 }} progress={progress} />
      {items.map((it, i) => (
        <Pop key={i} delay={i * 0.22} position={[xs[i], 0, 0]}>
          <Pedestal radius={0.7} height={0.26} />
          <group position={[0, 0.95, 0]}>
            <Tile icon={it.icon} body={i === items.length - 1 ? accent : CREAM} size={0.8} spin={0.5} />
          </group>
          <Label id={`i${i}`} text={sentence(it.label)} position={[0, 1.6, 0]} line={16} />
        </Pop>
      ))}
      {v.arrow &&
        xs.slice(1).map((x, i) => (
          <Pop key={`a${i}`} delay={0.4 + i * 0.2}>
            <Arrow from={[xs[i] + 0.6, 0.95, 0]} to={[x - 0.6, 0.95, 0]} color={accent} />
          </Pop>
        ))}
    </>
  );
}

function HookScene({ v, progress, accent, color }: { v: Extract<Visual, { type: "hook" }>; progress: number; accent: string; color: string }) {
  return (
    <>
      <CameraRig shot={{ pos: [0.6, 1.5, 5.2], look: [0, 1.15, 0], fov: 34, push: 0.15 }} progress={progress} />
      <Pop>
        <Pedestal radius={1.1} height={0.3} />
        <group position={[0, 1.35, 0]}>
          <Tile icon={v.icon} body={v.color === "warn" ? color : accent} size={1.55} spin={0.7} />
        </group>
      </Pop>
      <Label id="tag" text={v.tag.toUpperCase()} position={[0.75, 2.2, 0.3]} tone="accent" />
    </>
  );
}

const squash = (x: string) => x.toLowerCase().replace(/[^a-z0-9%$]+/g, "");

/** A steady per-scene camera angle (about ±15-25°), picked from the cast and its hero so it repeats for the same shot. */
function beatHash(scene: SceneSpec) {
  const key = `${scene.objects.map((o) => o.shape).join()}|${focusIndex(scene)}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return h >>> 0;
}
/** Moves for beats whose script predates the choreography fields (no whip: it needs a cut to land on). */
const DEFAULT_MOVES: NonNullable<SceneSpec["move"]>[] = ["push_in", "orbit", "crane_up", "truck", "pull_out", "crane_down"];

function angleFor(scene: SceneSpec) {
  const h = beatHash(scene) | 0;
  const side = h & 1 ? 1 : -1;
  return side * (0.26 + ((h >>> 1) % 5) * 0.035);
}

/** The beat as a moment in the reel's own story: laid out, framed to fit, labels pinned on. */
function StoryScene({ scene, progress, accent, heading = "" }: { scene: SceneSpec; progress: number; accent: string; heading?: string }) {
  // A chip that only repeats the heading above it ("RECORD" on the star under "Record") says it twice: drop it.
  const same = (label: string) => Boolean(heading) && squash(label) === squash(heading);
  const slots = useMemo(() => layoutScene(scene), [scene]);
  const base = STORY_SHOTS[scene.camera] ?? STORY_SHOTS.front;
  // The angle comes from the shot; CameraRig's auto-framing decides distance and position from the real content.
  const tall = Math.max(...slots.map((s) => s.height), 1);
  // A three-quarter angle, not a flat front-on view, swinging to the other side when the hero changes, so the
  // cast has depth and consecutive beats feel like different camera setups.
  const yaw = scene.objects.length > 1 && scene.camera !== "top" ? angleFor(scene) : 0;
  const [px, py, pz] = base.pos;
  const pos: [number, number, number] = [px * Math.cos(yaw) + pz * Math.sin(yaw), py, pz * Math.cos(yaw) - px * Math.sin(yaw)];
  // Older scripts have no move: pick one per beat (stable for the beat) so every reel still feels shot, not static.
  const move = scene.move ?? DEFAULT_MOVES[beatHash(scene) % DEFAULT_MOVES.length];
  const shot = { ...base, pos, look: [0, Math.min(tall * 0.45, 1.1), 0] as [number, number, number], focus: scene.objects.length > 1 ? 0.55 : 0, push: 0.05, move };
  return (
    <>
      <CameraRig shot={shot} progress={progress} />
      <StoryObjects scene={scene} accent={accent} slots={slots} progress={progress} />
      {scene.objects.map((o, i) =>
        o.label && !same(o.label) && progress >= (o.at ?? 0) ? <Label key={`l${i}-${o.label}`} id={`l${i}`} text={o.label.toUpperCase()} position={[slots[i].x, slots[i].height + 0.12, slots[i].z]} tone={o.color === "accent" ? "accent" : "dark"} line={20} /> : null,
      )}
    </>
  );
}

function SceneFor({ visual, progress, accent, colors }: Omit<Scene3DProps, "beatKey" | "scene">) {
  const tone = (c?: HighlightColor) => (c ? colors[c] : accent);
  switch (visual.type) {
    case "crowd":
      return <CrowdScene v={visual} progress={progress} accent={accent} />;
    case "bigword":
      return <BigWordScene v={visual} progress={progress} color={tone(visual.color)} />;
    case "stat":
      return <StatScene v={visual} progress={progress} color={tone(visual.color)} />;
    case "split":
      return <SplitScene v={visual} progress={progress} accent={accent} />;
    case "flow":
      return <FlowScene v={visual} progress={progress} accent={accent} />;
    case "list":
      return <ListScene v={visual} progress={progress} accent={accent} />;
    case "icons":
      return <IconsScene v={visual} progress={progress} accent={accent} />;
    case "hook":
      return <HookScene v={visual} progress={progress} accent={accent} color={tone(visual.color)} />;
    default:
      return null;
  }
}

// ---------------------------------------------------------------- the stage

/** The full-frame 3D stage for one beat: lights, a shadow floor, the beat's scene, and its pinned labels. */
/** The beat's key term ("= 7", "x → 2 vs f(x) → 7"), shown big at the top of a story scene so the point is never lost. */
export function keyTerm(v: SceneVisual): string {
  switch (v.type) {
    case "bigword":
      // "NOT ALL" + "…bees are honey bees": the heading is the whole phrase, not its first two words.
      return v.sub.trim().startsWith("…") ? `${sentenceCase(v.word)} ${sentenceCase(v.sub.trim().slice(1)).replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())}` : v.word;
    case "stat":
      return v.value;
    case "split":
      return `${v.left.title} ${v.mode === "vs" ? "vs" : /→/.test(v.left.title + v.right.title) ? "/" : "→"} ${v.right.title}`;
    case "flow":
      return v.steps.map((s) => s.title).join(v.steps.some((s) => /→/.test(s.title)) ? ", " : " → ");
    case "list":
      return v.title;
    case "icons":
      return v.items.map((s) => s.label).join(v.arrow ? " → " : ", ");
    case "crowd":
      return v.highlight_label;
    case "hook":
      return v.tag;
    default:
      return "";
  }
}

/** The rim light's colour per mood: the bright edge that lifts objects off that mood's backdrop. */
const MOOD_RIM: Record<Mood, string> = { hot: "#ffd0e6", calm: "", warn: "#ffc6ad", win: "#c9ffdc" };

/** A soft pool of light on the floor under the scene (as a studio spot makes), fading out to nothing. */
function FloorGlow({ color }: { color: string }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,255,255,.55)");
    grd.addColorStop(0.45, "rgba(255,255,255,.18)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useDispose(tex);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} renderOrder={-2}>
      <planeGeometry args={[7, 5]} />
      <meshBasicMaterial map={tex} color={color} transparent opacity={0.3} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Lights and floor: a warm key with soft (filtered, small-map) shadows, a cool fill, a rim from behind, a top spot. */
function Studio({ accent, mood }: { accent: string; mood?: Mood }) {
  const rim = (mood && MOOD_RIM[mood]) || accent;
  return (
    <>
      <StudioEnvironment />
      <hemisphereLight args={["#eef4e2", "#1a2118", 0.75]} />
      <directionalLight
        position={[-2.6, 8, 5]}
        intensity={2.4}
        color="#fff3de"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-radius={7}
        shadow-blurSamples={12}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* Fill from the camera's right, so the shadow side of every object still shows its colour */}
      <directionalLight position={[4, 2.5, 4]} intensity={0.55} color="#dfe8ff" />
      {/* Rim from behind in the reel's accent (or the beat's mood): the bright edge that lifts objects off the backdrop */}
      <directionalLight position={[3.5, 3.5, -5]} intensity={1.8} color={rim} />
      <directionalLight position={[-4, 2.5, -4]} intensity={0.8} color={rim} />
      <spotLight position={[0, 6, 2]} angle={0.55} penumbra={1} intensity={14} distance={14} color="#fff6e6" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow renderOrder={-1}>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial opacity={0.26} transparent depthWrite={false} />
      </mesh>
      <FloorGlow color={rim} />
    </>
  );
}

// ---------------------------------------------------------------- settings (where the story takes place)

/** A small seeded random, so a setting looks the same every time it plays. */
const rand = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function Tree({ p, s = 1, c = "#5fb36b" }: { p: [number, number, number]; s?: number; c?: string }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.07, 0.1, 0.7, 8]} /><meshStandardMaterial color="#7a5232" roughness={0.9} /></mesh>
      <mesh position={[0, 1.0, 0]} castShadow><icosahedronGeometry args={[0.5, 1]} /><meshStandardMaterial color={c} roughness={0.85} flatShading /></mesh>
      <mesh position={[0.25, 0.8, 0.1]} castShadow><icosahedronGeometry args={[0.33, 1]} /><meshStandardMaterial color={c} roughness={0.85} flatShading /></mesh>
    </group>
  );
}
/** The world around the story: sky, ground, and a backdrop that sets the scene. Outside the framed content. */
function Setting({ name }: { name: SettingName }) {
  const look = SETTING_LOOK[name];
  const water = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    if (water.current) water.current.position.y = -0.02 + Math.sin(st.clock.elapsedTime * 1.2) * 0.03;
  });
  const back: React.ReactNode[] = [];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const x = -13 + (26 * i) / (N - 1) + (rand(i) - 0.5) * 1.6, z = -7 - rand(i + 50) * 6, sc = 0.7 + rand(i + 9) * 0.9;
    if (Math.abs(x) < 2.6 && z > -8) continue;
    if (name === "meadow" || name === "forest") back.push(<Tree key={i} p={[x, 0, z]} s={sc * (name === "forest" ? 2.2 : 1.6)} c={["#5fb36b", "#4a9a55", "#73c26a"][i % 3]} />);
    if (name === "city") back.push(<mesh key={i} position={[x, (2 + rand(i) * 5) / 2, z]} castShadow><boxGeometry args={[1.4, 2 + rand(i) * 5, 1.4]} /><meshStandardMaterial color={["#8fa3bd", "#a7b6c9", "#7d90a9"][i % 3]} roughness={0.8} /></mesh>);
    if (name === "desert" && i % 3 === 0) back.push(<group key={i} position={[x, 0, z]} scale={sc * 1.4}><mesh position={[0, 0.6, 0]} castShadow><capsuleGeometry args={[0.16, 0.9, 6, 12]} /><meshStandardMaterial color="#4f9a55" roughness={0.8} /></mesh><mesh position={[0.25, 0.75, 0]} rotation={[0, 0, -0.8]}><capsuleGeometry args={[0.09, 0.3, 6, 10]} /><meshStandardMaterial color="#4f9a55" /></mesh></group>);
    if (name === "lab" && i % 2 === 0) back.push(<group key={i} position={[x, 0, -6.5]}><mesh position={[0, 0.5, 0]} castShadow><boxGeometry args={[1.6, 1, 0.8]} /><meshStandardMaterial color="#f4f6f7" roughness={0.6} /></mesh><mesh position={[0, 1.2, 0]}><sphereGeometry args={[0.2, 16, 12]} /><meshStandardMaterial color={["#7fd1c9", "#c99bff", "#ffd36b"][i % 3]} transparent opacity={0.8} /></mesh></group>);
  }
  if (name === "meadow" || name === "desert") [-9, 0, 9].forEach((x, i) => back.push(<mesh key={`h${i}`} position={[x, -2.2, -16]} scale={[9, 4, 4]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color={name === "meadow" ? ["#8cc96a", "#7dbd5e", "#95d073"][i] : ["#e8bd78", "#dcae66", "#efc788"][i]} roughness={1} /></mesh>));
  if (name === "meadow") for (let i = 0; i < 26; i++) { const x = (rand(i + 90) - 0.5) * 14, z = -1.5 - rand(i + 40) * 5; if (Math.abs(x) < 3) continue; back.push(<mesh key={`f${i}`} position={[x, 0.12, z]}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color={["#ff8fb3", "#fff2a8", "#ffffff", "#c99bff"][i % 4]} /></mesh>); }
  if (name === "space" || name === "night") for (let i = 0; i < 70; i++) back.push(<mesh key={`s${i}`} position={[(rand(i) - 0.5) * 40, 3 + rand(i + 7) * 14, -18 - rand(i + 3) * 6]}><sphereGeometry args={[0.05 + rand(i + 1) * 0.05, 6, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>);
  if (name === "space") back.push(<mesh key="pl" position={[7, 8, -20]}><sphereGeometry args={[3, 32, 20]} /><meshStandardMaterial color="#c58b5a" roughness={0.9} /></mesh>);
  if (name === "night") back.push(<mesh key="moon" position={[-6, 9, -20]}><sphereGeometry args={[1.4, 32, 20]} /><meshBasicMaterial color="#fff6d8" /></mesh>);
  if (name === "ocean") back.push(<mesh key="sea" ref={water} position={[0, -0.02, -14]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[80, 20]} /><meshStandardMaterial color="#3f8fc4" roughness={0.25} metalness={0.1} /></mesh>);
  if (look.wall) back.push(<mesh key="wall" position={[0, 4, -7.5]} receiveShadow><planeGeometry args={[60, 12]} /><meshStandardMaterial color={look.wall} roughness={0.95} /></mesh>);
  if (name === "classroom") back.push(<group key="board" position={[0, 2.6, -7.4]}><mesh><boxGeometry args={[7, 2.6, 0.1]} /><meshStandardMaterial color="#8a6a45" /></mesh><mesh position={[0, 0, 0.06]}><planeGeometry args={[6.6, 2.2]} /><meshStandardMaterial color="#2f4a3a" roughness={1} /></mesh></group>);
  if (name === "kitchen") back.push(<group key="counter" position={[0, 0, -6.6]}><mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[30, 1.1, 1.2]} /><meshStandardMaterial color="#c99a68" roughness={0.7} /></mesh><mesh position={[0, 1.14, 0]}><boxGeometry args={[30, 0.08, 1.3]} /><meshStandardMaterial color="#f4f1ea" roughness={0.4} /></mesh><mesh position={[3, 3.2, -0.8]}><planeGeometry args={[2.8, 1.8]} /><meshBasicMaterial color="#bfe3ff" /></mesh></group>);
  return (
    <>
      <color attach="background" args={[look.sky]} />
      <fog attach="fog" args={[look.sky, look.fog[0], look.fog[1]]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow renderOrder={-2}>
        <circleGeometry args={[60, 48]} />
        <meshStandardMaterial color={look.ground} roughness={0.95} />
      </mesh>
      {back}
    </>
  );
}

/**
 * The beat's key term, big and centred above the scene (as in the ads). One line when it can be, sized from its
 * length, then measured and shrunk until it sits inside the frame: a size from the letter count alone let a wide word
 * run past the edge on a narrow phone.
 */
function SceneTerm({ term, accent, backing }: { term: string; accent: string; backing: string | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  const max = `min(38px, ${(142 / Math.max(6, term.length)).toFixed(1)}cqw)`;
  useFitText(ref, max, term);
  return (
    <div className="pointer-events-none absolute inset-x-4 top-2 text-center" data-testid="scene-term">
      <span
        ref={ref}
        className={`relative inline-block max-w-full animate-[term-in_.35s_cubic-bezier(.3,1.5,.5,1)] font-hook font-extrabold leading-[1.05] tracking-[-0.02em] ${term.length <= 30 ? "whitespace-nowrap" : ""} ${backing ? "rounded-[8px] px-[0.35em] pb-[0.2em] pt-[0.12em]" : ""}`}
        style={{ color: accent, fontSize: max, textShadow: backing ? "none" : "0 2px 12px rgba(0,0,0,.5)", ...(backing ? { background: backing, boxShadow: "0 3px 10px rgba(0,0,0,.35)" } : {}) }}
        data-backing={backing ? "dark" : undefined}
      >
        {sentence(term)}
        <span aria-hidden className="absolute -bottom-[0.12em] left-0 h-[0.12em] w-full origin-left animate-[term-swipe_.6s_cubic-bezier(.2,.9,.2,1)_both] rounded-full" style={{ background: accent, opacity: 0.85 }} />
      </span>
    </div>
  );
}

export default function Scene3D({ visual, progress, accent, colors, beatKey, scene, mood, onLost, bare, playing = true }: Scene3DProps) {
  const story = Boolean(scene?.objects?.length);
  // Not playing: let the objects land (about 1.8 s), then stop rendering so nothing floats on a paused frame.
  const [frozen, setFrozen] = useState(false);
  useEffect(() => {
    if (playing) {
      const go = window.setTimeout(() => setFrozen(false), 0);
      return () => window.clearTimeout(go);
    }
    const t = window.setTimeout(() => setFrozen(true), 1800);
    return () => window.clearTimeout(t);
  }, [playing]);
  const lostRef = useRef(onLost);
  useEffect(() => {
    lostRef.current = onLost;
  }, [onLost]);
  // Unmounting disposes the renderer, which fires "webglcontextlost" too: only a loss while still mounted is a
  // real GPU failure. (Counting the unmount one is what turned reels flat for good after swiping away and back.)
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const content = useRef<THREE.Group>(null);
  const term = story && !bare ? keyTerm(visual).replace(/[*#^~]/g, "").trim() : "";
  // What the heading sits on: the story setting's sky, or the reel's dark frame. Bright accents (lime on a pale lab
  // or kitchen sky) fall below readable contrast there, so the heading gets the same dark backing as the label chips.
  const termBg = story && scene?.setting && SETTING_LOOK[scene.setting] ? SETTING_LOOK[scene.setting].sky : mixHex(accent, 16, FRAME_BASE);
  const termBacking = /^#[0-9a-f]{6}$/i.test(accent) ? readableOn(accent, termBg).backing : null;
  const pins = useRef(new Map<string, Pin>());
  const els = useRef(new Map<string, HTMLDivElement>());
  const [list, setList] = useState<Pin[]>([]);
  const api = useMemo<PinApi>(
    () => ({
      set: (p) => {
        pins.current.set(p.id, p);
        setList([...pins.current.values()]);
      },
      drop: (id) => {
        pins.current.delete(id);
        setList([...pins.current.values()]);
      },
    }),
    [],
  );
  return (
    <div className="absolute inset-0" data-testid="scene-3d">
      {/* Soft bokeh behind the stage, as in the demo reels */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {[
          [18, 14, 120],
          [70, 9, 160],
          [84, 30, 90],
          [30, 26, 70],
          [55, 20, 110],
        ].map(([x, y, s], i) => (
          <span key={i} className="absolute rounded-full" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, background: "rgba(255,255,255,.07)", filter: "blur(6px)" }} />
        ))}
      </div>
      <Canvas
        frameloop={frozen ? "never" : "always"}
        shadows="percentage"
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.02 }}
        camera={{ position: [0, 2, 7], fov: 36 }}
        // The floor would end in a hard line where the stage stops above the captions: fade its last 4%
        // (below SAFE.bottom, so the content itself is never faded).
        style={{ position: "absolute", inset: 0, maskImage: "linear-gradient(#000 84%, transparent)", WebkitMaskImage: "linear-gradient(#000 84%, transparent)" }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setTimeout(() => {
              if (mounted.current) lostRef.current?.();
            }, 0);
          }, { once: true });
        }}>
        <PinCtx.Provider value={api}>
          <Studio accent={accent} mood={mood} />
          {/* The story's world, outside the framed content so the camera keeps framing the objects */}
          {story && scene?.setting && SETTING_LOOK[scene.setting] && <Setting name={scene.setting} />}
          <ContentCtx.Provider value={content}>
            <group ref={content}>
              {story ? (
                // Not keyed by beat: objects that carry on into the next beat stay put and glide.
                <MoodCtx.Provider value={mood}>
                  <StoryScene scene={scene!} progress={progress} accent={accent} heading={term} />
                </MoodCtx.Provider>
              ) : (
                <group key={beatKey}>
                  <SceneFor visual={visual} progress={progress} accent={accent} colors={colors} />
                </group>
              )}
            </group>
          </ContentCtx.Provider>
          <PinProjector pins={pins} els={els} />
        </PinCtx.Provider>
      </Canvas>
      {/* The beat's key term, big and centred above the scene (as in the ads) */}
      {term && <SceneTerm key={beatKey} term={term} accent={accent} backing={termBacking} />}
      {/* The pinned label chips */}
      {/* Under the key term, chips fade out instead of colliding with it */}
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${bare ? "opacity-0" : ""}`}
        style={term ? { maskImage: "linear-gradient(transparent 0, transparent 62px, #000 86px)", WebkitMaskImage: "linear-gradient(transparent 0, transparent 62px, #000 86px)" } : undefined}
      >
        {list.map((p) => (
          <div
            key={p.id}
            ref={(el) => {
              if (el) els.current.set(p.id, el);
              else els.current.delete(p.id);
            }}
            className="absolute left-0 top-0 transition-opacity duration-200"
            style={{ transform: "translate(-999px,-999px)" }}
          >
            {/* The demo's chip: a near-black rounded tag in bold wide-tracked caps over a soft hairline leader */}
            <div className="flex flex-col items-center" style={{ transform: `translate(-50%, calc(-100% + 3px))` }}>
              <span
                className="line-clamp-2 max-w-[52cqw] origin-bottom animate-[term-in_.32s_cubic-bezier(.3,1.5,.5,1)_both] text-balance rounded-[4px] px-[7px] pb-[3px] pt-[4px] text-center font-hook text-[11px] font-extrabold uppercase leading-[1.15] tracking-[0.06em] antialiased"
                style={{ background: "rgba(12,13,12,.92)", color: p.tone === "accent" ? accent : "#fff", boxShadow: "0 3px 10px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,255,255,.06)" }}
              >
                {p.text}
              </span>
              <span className="w-px" style={{ height: p.line, background: "linear-gradient(rgba(255,255,255,.7), rgba(255,255,255,.15))" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
