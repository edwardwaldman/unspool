// The camera rig and the event timeline of a 3D world, shared by the three.js page (page.html) and Remotion
// (Layer3D.tsx, which projects label anchors with the very same camera). Times in seconds of the reel.
//
// Camera keys: [{ t, dur, tgt: [x, y, z], az, el, dist, fov, roll, orbit, dolly, focus, ap, rise }]
//   tgt   the point looked at (mm); az / el the orbit angles in degrees (az 0 = from +z, el > 0 = from above);
//   dist  eye distance (mm); fov vertical degrees; orbit deg/s added to az while the key holds; dolly: dist shrinks by
//   this fraction per second while it holds (a slow push-in); focus: the focus distance for depth of field (default dist),
//   ap: aperture (0 = everything sharp). A key is reached at t, its move starts at t - dur (eased, log-distance).
// Events: [{ t, name, to, dur }] -> evAt(T, ev, name, default) eases each named value toward `to` over dur seconds.
import * as THREE from "three";

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, u) => a + (b - a) * u;
const D2R = Math.PI / 180;

const held = (k, dt) => ({
  tgt: k.tgt, az: k.az + (k.orbit ?? 0) * dt, el: k.el + (k.rise ?? 0) * dt, dist: k.dist * Math.max(0.2, 1 - (k.dolly ?? 0) * dt),
  fov: k.fov ?? 30, roll: k.roll ?? 0, focus: k.focus, ap: k.ap ?? 0, fill: k.fill ?? 0.5,
});

export function camAt(T, keys) {
  let cur = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i], dur = k.dur ?? 1, st = k.t - dur;
    if (T < st) break;
    const a = held(cur, st - cur.t);
    if (T < k.t) {
      const u = clamp((T - st) / dur), e = ease(u);
      const b = held(k, 0);
      const dist = Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), e));
      // a hop: the camera rises away mid-move (k.hop > 1) so a long move reads as a fly-over, not a slide
      const hop = k.hop ? 1 + (k.hop - 1) * Math.sin(Math.PI * e) : 1;
      const fa = a.focus ?? a.dist, fb = b.focus ?? b.dist;
      return {
        tgt: [0, 1, 2].map((j) => lerp(a.tgt[j], b.tgt[j], e)), az: lerp(a.az, b.az, e), el: lerp(a.el, b.el, e), dist: dist * hop,
        fov: lerp(a.fov, b.fov, e), roll: lerp(a.roll, b.roll, e), focus: Math.exp(lerp(Math.log(fa), Math.log(fb), e)) * hop, ap: lerp(a.ap, b.ap, e), fill: lerp(a.fill, b.fill, e), moving: u,
      };
    }
    cur = k;
  }
  const h = held(cur, T - cur.t);
  return { ...h, focus: h.focus ?? h.dist, moving: 0 };
}

export function eyeOf(p) {
  const az = p.az * D2R, el = p.el * D2R;
  return [p.tgt[0] + p.dist * Math.cos(el) * Math.sin(az), p.tgt[1] + p.dist * Math.sin(el), p.tgt[2] + p.dist * Math.cos(el) * Math.cos(az)];
}

// apply a pose to a THREE.PerspectiveCamera (near/far follow the distance so 0.3 mm contacts and a 300 mm laptop share a depth buffer).
// view (optional) {W, H, base, cy}: the frame is W x H, the key's fov is the vertical fov of a `base`-tall frame, and the
// principal point (where tgt lands) sits at y = cy. A taller frame than `base` adds picture below without reframing the top
// (the stage under the captions stays as composed); full-height macro beats move cy to the frame's middle (fullAt).
export function applyPose(cam, p, aspect, view = null) {
  const e = eyeOf(p);
  cam.aspect = aspect;
  if (view && view.base) {
    const Hf = 2 * Math.max(view.cy, view.H - view.cy);
    cam.fov = 2 * Math.atan(Math.tan((p.fov * D2R) / 2) * Hf / view.base) / D2R;
    cam.setViewOffset(view.W, Hf, 0, Hf / 2 - view.cy, view.W, view.H);
  } else { cam.fov = p.fov; cam.clearViewOffset(); }
  cam.near = Math.max(0.05, p.dist * 0.04); cam.far = p.dist * 60 + 2000;
  cam.position.set(e[0], e[1], e[2]);
  cam.up.set(Math.sin(p.roll * D2R), Math.cos(p.roll * D2R), 0);
  cam.lookAt(p.tgt[0], p.tgt[1], p.tgt[2]);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  return cam;
}

// 0..1: how far T is inside a full-height window ([[t0, t1], ...], eased in and out over `ramp` s)
export function fullAt(T, windows = [], ramp = 0.45) {
  let v = 0;
  for (const [a, b] of windows) v = Math.max(v, ease(clamp((T - a + ramp) / ramp)) * ease(clamp((b - T) / ramp)));
  return v;
}
// the view for frame size [W, H] at T: base height and the full-height windows come from the world's `layer`/`frame`
export function viewAt(T, W, H, frame) {
  if (!frame || !frame.base || frame.base >= H) return null;
  const f = fullAt(T, frame.full || []);
  return { W, H, base: frame.base, cy: frame.base / 2 + (H / 2 - frame.base / 2) * f, full: f };
}

// how fast the picture moves at T (fraction of the frame per frame): drives the motion blur
export function speedAt(T, keys, fps = 30) {
  const a = camAt(T - 0.5 / fps, keys), b = camAt(T + 0.5 / fps, keys);
  const ea = eyeOf(a), eb = eyeOf(b);
  const dEye = Math.hypot(eb[0] - ea[0], eb[1] - ea[1], eb[2] - ea[2]) / Math.max(1e-3, b.dist);
  const dT = Math.hypot(b.tgt[0] - a.tgt[0], b.tgt[1] - a.tgt[1], b.tgt[2] - a.tgt[2]) / Math.max(1e-3, b.dist);
  const dRot = (Math.abs(b.az - a.az) + Math.abs(b.el - a.el)) * D2R;
  const dZoom = Math.abs(Math.log(b.dist / a.dist));
  return (Math.max(dEye, dT) + dRot) / Math.tan((b.fov * D2R) / 2) / 2 + dZoom * 0.5;
}

export function evAt(T, ev, name, def = 0) {
  let v = def;
  for (const e of ev) {
    if (e.name !== name) continue;
    if (T < e.t) break;
    v = v + (e.to - v) * ease(clamp((T - e.t) / (e.dur ?? 0.5)));
  }
  return v;
}

// screen position of a world point at T, in the 3D layer's pixels ([x, y, inFront])
const _cam = new THREE.PerspectiveCamera();
const _v = new THREE.Vector3();
export function project(T, keys, pt, W, H, frame = null) {
  applyPose(_cam, camAt(T, keys), W / H, viewAt(T, W, H, frame));
  _v.set(pt[0], pt[1], pt[2]).applyMatrix4(_cam.matrixWorldInverse);
  const front = _v.z < 0;
  _v.applyMatrix4(_cam.projectionMatrix);
  return [(_v.x * 0.5 + 0.5) * W, (-_v.y * 0.5 + 0.5) * H, front];
}
