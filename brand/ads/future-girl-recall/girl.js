// The host: "Futuristic Techwear Anime Girl" by FERUL (CGTrader), loaded from girl.glb.
// The GLB is NOT in the repo (licensed model): girl_export.py writes it to the scratchpad and the build copies it into
// web/ next to this file. The model ships as a static T-pose with no armature, so this file gives her one:
// ten bones placed at joints measured on the mesh, and skin weights computed from vertex positions (arms by distance
// along and around the arm axis, torso by height, the ponytail follows the head). All bones rest with identity
// rotation, so every rotation below is in her own axes: +X her left, +Y up, +Z forward (toward the camera).
import * as THREE from "three";
import { GLTFLoader } from "./jsm/loaders/GLTFLoader.js";

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// joints in model units (she is 1.0 tall, feet at y = 0)
const J = {
  root: [0, 0.5, 0.045], spine: [0, 0.62, 0.045], chest: [0, 0.72, 0.035], head: [0, 0.85, 0.008],
  shoulder: [0.105, 0.783, 0.012], elbow: [0.215, 0.783, 0.012], wrist: [0.305, 0.779, 0.011],
};
const ARM = { y: 0.779, z: 0.012 };            // the arm axis (both arms are straight out along X in the T-pose)

export async function loadGirl(url = "girl.glb") {
  const gltf = await new GLTFLoader().loadAsync(url);
  let src = null; gltf.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  const geo = src.geometry, mat = src.material, pos = geo.attributes.position, n = pos.count;
  // bones
  const mk = (name, p, parent, rel) => { const b = new THREE.Bone(); b.name = name; b.position.set(p[0] - rel[0], p[1] - rel[1], p[2] - rel[2]); if (parent) parent.add(b); return b; };
  const root = mk("root", J.root, null, [0, 0, 0]), spine = mk("spine", J.spine, root, J.root), chest = mk("chest", J.chest, spine, J.spine);
  const head = mk("head", J.head, chest, J.chest);
  const arm = (s) => { const sh = [s * J.shoulder[0], J.shoulder[1], J.shoulder[2]], el = [s * J.elbow[0], J.elbow[1], J.elbow[2]], wr = [s * J.wrist[0], J.wrist[1], J.wrist[2]];
    const u = mk("upper" + s, sh, chest, J.chest), f = mk("fore" + s, el, u, sh), h = mk("hand" + s, wr, f, el); return [u, f, h]; };
  const [uL, fL, hL] = arm(1), [uR, fR, hR] = arm(-1);
  const bones = [root, spine, chest, head, uL, fL, hL, uR, fR, hR];
  // skin weights from position
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), w = new Float32Array(10);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(x), side = x >= 0 ? 0 : 3;
    w.fill(0);
    // arm: along the axis past the shoulder, and inside a tube around it (keeps hanging hair and the torso out)
    const d = Math.hypot(y - ARM.y, z - ARM.z), tube = 1 - smooth(0.05, 0.072, d);
    const a = smooth(0.082, 0.15, ax) * tube, f = smooth(J.elbow[0] - 0.03, J.elbow[0] + 0.03, ax), h = smooth(J.wrist[0] - 0.015, J.wrist[0] + 0.02, ax);
    w[4 + side] = a * (1 - f); w[5 + side] = a * f * (1 - h); w[6 + side] = a * f * h;
    // torso by height, and the ponytail / back hair rides with the head
    const t = 1 - a, t1 = smooth(0.56, 0.66, y), t2 = smooth(0.68, 0.76, y);
    const hair = smooth(-0.045, -0.07, z) * smooth(0.6, 0.82, y), t3 = Math.max(smooth(0.835, 0.875, y), hair * 0.85);
    const rest = t * (1 - t3);
    w[0] = rest * (1 - t1); w[1] = rest * (t1 - t2); w[2] = rest * t2; w[3] = t * t3;
    // keep the 4 largest
    const idx = [...w.keys()].sort((p, q) => w[q] - w[p]).slice(0, 4); let sum = 0; idx.forEach((k) => (sum += w[k]));
    idx.forEach((k, j) => { si[i * 4 + j] = k; sw[i * 4 + j] = sum > 0 ? w[k] / sum : j === 0 ? 1 : 0; });
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(root); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false;
  const B = { root, spine, chest, head, uL, fL, hL, uR, fR, hR };
  return { mesh, bones: B, material: mat };
}

// a pose: rotations in degrees, applied in each bone's rest axes (X her left, Y up, Z forward)
const q = new THREE.Quaternion(), e = new THREE.Euler();
export function setRot(bone, xDeg = 0, yDeg = 0, zDeg = 0, order = "ZXY") { bone.quaternion.setFromEuler(e.set(xDeg * Math.PI / 180, yDeg * Math.PI / 180, zDeg * Math.PI / 180, order)); }
// arms: down = degrees below horizontal, fwd = swing forward, bend = elbow flex forward, twist = forearm roll
export function setArm(B, s, { down = 0, fwd = 0, bend = 0, lift = 0, twist = 0, wrist = 0 } = {}) {
  const [u, f, h] = s > 0 ? [B.uL, B.fL, B.hL] : [B.uR, B.fR, B.hR];
  // world-ish: first swing forward about Y in the T-pose plane, then drop the arm about Z
  u.quaternion.setFromEuler(e.set(0, -s * fwd * Math.PI / 180, -s * down * Math.PI / 180, "ZYX"));
  f.quaternion.setFromEuler(e.set(twist * Math.PI / 180, -s * bend * Math.PI / 180, s * lift * Math.PI / 180, "XYZ"));
  h.quaternion.setFromEuler(e.set(0, 0, -s * wrist * Math.PI / 180, "XYZ"));
}
