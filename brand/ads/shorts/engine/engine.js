// The Unspool rage-shorts engine (brand/ads/shorts/README.md). Generated once from speak-now-part-1 cast code + the shorts code; edit freely.
import * as THREE from "./three/three.module.js";
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const outBack = (x) => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const mix = (a, b, k) => a + (b - a) * k;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
await document.fonts.load("40px Arc");

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(720, 1280, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 300);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const canvasTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { c, g }; return t; };
const lights = (scene, warm = false) => { scene.add(new THREE.HemisphereLight("#ffffff", warm ? "#b08a6a" : "#8090a8", 1.5)); const d = new THREE.DirectionalLight(warm ? "#ffe2b8" : "#ffffff", 2.2); d.position.set(4, 9, 7); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); scene.add(d); };
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------- rounded people (the look of the reference videos) ----------------
// Egg-shaped heads with the face painted onto the sphere, big eyes with whites and highlights, brows, a small nose and ears,
// capsule bodies, round hands and shoes. Same interface as the old cube people: { g, head, face, arms, legs, hip, torso,
// setFace, pose }, so every shot keeps working. arms[i].children[0] = sleeve, [1] = forearm; legs[i].children[0] = trouser leg.
const FACECACHE = {};
const drawExpr = (g, kind0, iris) => {
  g.lineCap = "round"; g.lineJoin = "round"; const talk = kind0.endsWith("_t"), kind = talk ? kind0.slice(0, -2) : kind0;
  const eye = (x, y, { r = 21, open = 1, look = 0, tear = false } = {}) => {
    g.save(); g.beginPath(); g.ellipse(x, y, r, r * 1.18 * open, 0, 0, 7); g.fillStyle = "#fbfaf6"; g.fill(); g.clip();
    g.fillStyle = iris; g.beginPath(); g.arc(x + look, y + 2, r * 0.62, 0, 7); g.fill(); g.fillStyle = "#120a06"; g.beginPath(); g.arc(x + look, y + 2, r * 0.32, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x + look - r * 0.25, y - r * 0.3, r * 0.2, 0, 7); g.fill(); g.restore();
    g.strokeStyle = "#2a1a12"; g.lineWidth = 3.5; g.beginPath(); g.ellipse(x, y, r + 1, r * 1.18 * open + 1, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    if (tear) { g.fillStyle = "rgba(120,190,255,.9)"; g.beginPath(); g.moveTo(x - 4, y + r); g.quadraticCurveTo(x - 14, y + r + 34, x - 4, y + r + 52); g.quadraticCurveTo(x + 6, y + r + 34, x - 4, y + r); g.fill(); } };
  const lid = (x, y, r = 21) => { g.strokeStyle = "#2a1a12"; g.lineWidth = 6; g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y + 10, x + r, y); g.stroke(); };
  const brow = (x, y, tilt, arch = 0) => { g.strokeStyle = "#3a2216"; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 24, y + tilt); g.quadraticCurveTo(x, y - 8 - arch, x + 24, y - tilt); g.stroke(); };
  const mouth = (k) => { g.strokeStyle = "#5a2a1e"; g.fillStyle = "#6a2020"; g.lineWidth = 6;
    if (talk) { const dx = k === "smirk" ? 10 : 0, h = k === "o" ? 20 : k === "grin" ? 16 : 12; g.beginPath(); g.ellipse(128 + dx, 190, 17, h, 0, 0, 7); g.fill(); g.fillStyle = "#e07a80"; g.beginPath(); g.ellipse(128 + dx, 190 + h * 0.45, 10, h * 0.4, 0, 0, 7); g.fill(); return; }
    if (k === "smile") { g.beginPath(); g.moveTo(98, 182); g.quadraticCurveTo(128, 204, 158, 182); g.stroke(); }
    else if (k === "grin") { g.beginPath(); g.moveTo(92, 178); g.quadraticCurveTo(128, 226, 164, 178); g.closePath(); g.fill(); g.fillStyle = "#fff"; g.fillRect(100, 179, 56, 10); }
    else if (k === "o") { g.beginPath(); g.ellipse(128, 192, 13, 18, 0, 0, 7); g.fill(); }
    else if (k === "sad") { g.beginPath(); g.moveTo(102, 196); g.quadraticCurveTo(128, 178, 154, 196); g.stroke(); }
    else if (k === "cry") { g.beginPath(); g.moveTo(98, 200); g.quadraticCurveTo(128, 168, 158, 200); g.closePath(); g.fill(); }
    else if (k === "smirk") { g.beginPath(); g.moveTo(104, 188); g.quadraticCurveTo(136, 196, 158, 176); g.stroke(); }
    else if (k === "wavy") { g.beginPath(); g.moveTo(102, 190); g.quadraticCurveTo(115, 180, 128, 190); g.quadraticCurveTo(141, 200, 154, 190); g.stroke(); }
    else if (k === "small") { g.beginPath(); g.ellipse(146, 190, 8, 6, 0, 0, 7); g.fill(); }
    else { g.beginPath(); g.moveTo(108, 190); g.lineTo(148, 190); g.stroke(); } };
  const blush = () => { g.fillStyle = "rgba(235,110,100,.22)"; g.beginPath(); g.ellipse(70, 160, 20, 11, 0, 0, 7); g.ellipse(186, 160, 20, 11, 0, 0, 7); g.fill(); };
  const sweat = () => { g.fillStyle = "rgba(124,207,255,.95)"; g.beginPath(); g.moveTo(206, 52); g.quadraticCurveTo(192, 86, 206, 96); g.quadraticCurveTo(220, 86, 206, 52); g.fill(); };
  switch (kind) {
    case "happy": eye(90, 116); eye(166, 116); brow(90, 78, 0, 4); brow(166, 78, 0, 4); mouth("smile"); blush(); break;
    case "grin": lid(90, 118); lid(166, 118); brow(90, 82, 0, 6); brow(166, 82, 0, 6); mouth("grin"); blush(); break;
    case "shock": eye(90, 112, { r: 25, open: 1.1 }); eye(166, 112, { r: 25, open: 1.1 }); brow(90, 64, -2, 10); brow(166, 64, -2, 10); mouth("o"); sweat(); break;
    case "cry": eye(90, 118, { open: 0.75, tear: true }); eye(166, 118, { open: 0.75, tear: true }); brow(90, 84, 8); brow(166, 84, -8); mouth("cry"); break;
    case "worried": eye(90, 118); eye(166, 118); brow(90, 82, 9); brow(166, 82, -9); mouth("wavy"); sweat(); break;
    case "angry": eye(90, 120, { open: 0.8 }); eye(166, 120, { open: 0.8 }); brow(90, 92, -10); brow(166, 92, 10); mouth("sad"); break;
    case "determined": eye(90, 120, { open: 0.8 }); eye(166, 120, { open: 0.8 }); brow(90, 92, -6); brow(166, 92, 6); mouth(); break;
    case "smug": eye(90, 120, { open: 0.55, look: 5 }); eye(166, 120, { open: 0.55, look: 5 }); brow(90, 90, 0); brow(166, 84, 0, 6); mouth("smirk"); break;
    case "whisper": eye(90, 118, { look: 6 }); eye(166, 118, { look: 6 }); brow(90, 84, 4); brow(166, 84, -4); mouth("small"); break;
    case "kiss": lid(90, 118); lid(166, 118); brow(90, 82, 0, 4); brow(166, 82, 0, 4); g.fillStyle = "#b04050"; g.beginPath(); g.ellipse(128, 190, 9, 8, 0, 0, 7); g.fill(); blush(); break;
    case "hurt": eye(90, 118, { open: 0.9 }); eye(166, 118, { open: 0.9 }); brow(90, 84, 8); brow(166, 84, -8); mouth("sad"); break;
    default: eye(90, 118); eye(166, 118); brow(90, 82, 0); brow(166, 82, 0); mouth();
  } };
const faceTex = (skin, kind, iris = "#4a2e1a") => { const key = skin + kind + iris; if (FACECACHE[key]) return FACECACHE[key];
  return (FACECACHE[key] = canvasTex(1024, 512, (g) => { g.fillStyle = skin; g.fillRect(0, 0, 1024, 512); g.save(); g.translate(256 - 118, 256 - 112); g.scale(236 / 256, 236 / 256); drawExpr(g, kind, iris); g.restore(); })); };

function blocky({ skin = "#f1c9a0", shirt = "#ffffff", pants = "#24345c", hair = "#5a3a22", style = "short", scale = 1, nose = true, glasses = false, shoes = "#2a2a2a", iris = "#4a2e1a" } = {}) {
  const g = new THREE.Group(), mSkin = M(skin, { roughness: 0.6 }), mShirt = M(shirt, { roughness: 0.75 }), mPants = M(pants, { roughness: 0.8 }), mHair = M(hair, { roughness: 0.7 });
  const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const hip = new THREE.Group(); hip.position.y = 1.1; g.add(hip);
  const legs = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.27, 0, 0); hip.add(p);
    mesh(new THREE.CapsuleGeometry(0.24, 0.62, 6, 14), mPants, 0, -0.5, 0, p); const sh = mesh(new THREE.SphereGeometry(0.26, 16, 12), M(shoes, { roughness: 0.4 }), 0, -1.0, 0.1, p); sh.scale.set(1, 0.55, 1.5); return p; });
  mesh(new THREE.CapsuleGeometry(0.34, 0.2, 6, 14), mPants, 0, 1.12, 0, g).scale.set(1.5, 0.8, 0.95);
  const torso = mesh(new THREE.CapsuleGeometry(0.5, 0.42, 8, 18), mShirt, 0, 1.74, 0, g); torso.scale.set(1.12, 0.9, 0.68);
  mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.3, 16), mSkin, 0, 2.47, 0, g);
  const arms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.7, 2.24, 0); g.add(p);
    mesh(new THREE.CapsuleGeometry(0.19, 0.38, 6, 12), mShirt, 0, -0.26, 0, p); mesh(new THREE.CapsuleGeometry(0.15, 0.4, 6, 12), mSkin, 0, -0.76, 0, p); mesh(new THREE.SphereGeometry(0.19, 14, 10), mSkin, 0, -1.12, 0.02, p); return p; });
  const head = new THREE.Group(); head.position.y = 2.74; g.add(head);
  const hd = mesh(new THREE.SphereGeometry(0.6, 48, 32), new THREE.MeshStandardMaterial({ map: faceTex(skin, "neutral", iris), roughness: 0.6 }), 0, 0.45, 0, head); hd.scale.set(0.92, 1.0, 0.95);
  if (nose) { const n = mesh(new THREE.SphereGeometry(0.085, 14, 10), mSkin, 0, 0.36, 0.565, head); n.scale.set(1, 1.25, 1.1); }
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.12, 12, 10), mSkin, s * 0.54, 0.42, 0, head); e.scale.set(0.45, 1, 0.8); }
  const cap = (r = 0.625, tilt = -0.3, cover = 0.4) => { const c = mesh(new THREE.SphereGeometry(r, 36, 20, 0, Math.PI * 2, 0, Math.PI * cover), mHair, 0, 0.45, 0, head); c.scale.set(0.95, 1, 0.98); c.rotation.x = tilt; return c; };
  if (style === "short") cap();
  if (style === "spiky") { cap(); for (let i = 0; i < 9; i++) { const c = mesh(new THREE.ConeGeometry(0.13, 0.32, 6), mHair, -0.4 + (i % 5) * 0.2, 1.0 - (i > 4 ? 0.04 : 0), (i > 4 ? -0.18 : 0.05), head); c.rotation.set(i > 4 ? -0.5 : 0.2, 0, (i % 5 - 2) * 0.22); } }
  if (style === "curly" || style === "white") { const mh = style === "white" ? M("#eeeeee") : mHair; cap(0.62); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, rr = i % 2 ? 0.42 : 0.26; mesh(new THREE.SphereGeometry(0.15, 10, 8), mh, Math.cos(a) * rr, 0.98 + (i % 2 ? -0.06 : 0.04), Math.sin(a) * rr - 0.1, head); } }
  if (style === "ponytail") { cap(0.635, -0.35, 0.45); mesh(new THREE.SphereGeometry(0.17, 14, 10), mHair, 0, 0.82, -0.5, head); const pt = mesh(new THREE.CapsuleGeometry(0.15, 0.62, 6, 12), mHair, 0, 0.42, -0.66, head); pt.rotation.x = 0.28; }
  if (style === "bun") { cap(); mesh(new THREE.SphereGeometry(0.24, 16, 12), mHair, 0, 1.0, -0.42, head); }
  if (style === "long") { cap(0.635, -0.5, 0.5); const b = mesh(new THREE.CapsuleGeometry(0.42, 0.7, 8, 16), mHair, 0, 0.05, -0.3, head); b.scale.set(1.35, 1, 0.55);
    for (const s of [-1, 1]) { const st = mesh(new THREE.CapsuleGeometry(0.13, 0.75, 6, 10), mHair, s * 0.5, 0.08, 0.1, head); st.rotation.z = -s * 0.08; } }
  if (glasses) { const mg = M("#1d1d22", { roughness: 0.3 }); for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 24), mg, s * 0.2, 0.47, 0.545, head); r.rotation.y = s * 0.22; } mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), mg, 0, 0.5, 0.585, head); }
  g.scale.setScalar(scale);
  const P = { g, head, face: hd, arms, legs, hip, torso };
  P.setFace = (n) => { hd.material.map = faceTex(skin, FACEALIAS[n] || n, iris); };
  P.pose = ({ la = [0, 0.06], ra = [0, -0.06], headTilt = 0, headTurn = 0, ll = 0, rl = 0 } = {}) => {
    arms[0].rotation.set(la[0], 0, la[1]); arms[1].rotation.set(ra[0], 0, ra[1]); legs[0].rotation.x = ll; legs[1].rotation.x = rl; head.rotation.set(head.rotation.x, headTurn, headTilt); };
  P.pose(); return P;
}
const FACEALIAS = {};
const lerpV = (a, b, k) => a.clone().lerp(b, k);
let LOOK = new THREE.Vector3();
const cam = (p, l, fov = 40) => { LOOK = l.clone(); camera.position.copy(p); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(l); };
const drift = (k, p0, p1, l0, l1, fov = 40) => cam(lerpV(p0, p1, ease(k)), lerpV(l0, l1, ease(k)), fov);
const sit = (P, on) => { P.legs.forEach((l) => (l.rotation.x = on ? -1.45 : 0)); P.g.position.y = on ? -0.42 : 0; };
const put = (P, scene, x, z, ry = 0) => { scene.add(P.g); P.g.position.x = x; P.g.position.z = z; P.g.rotation.y = ry; };
const faceTo = (P, x, z) => { P.g.rotation.y = Math.atan2(x - P.g.position.x, z - P.g.position.z); };
const walk = (P, t, k = 1) => { const s = Math.sin(t * 10) * k; P.pose({ ll: s * 0.5, rl: -s * 0.5, la: [-s * 0.35, 0.06], ra: [s * 0.35, -0.06] }); };
const headPos = (P) => { P.g.updateMatrixWorld(true); const p = new THREE.Vector3(); P.face.getWorldPosition(p); return p; };
const front = (P, d, off = 0, dy = 0, fov = 34, ly = 0, lx = 0) => { d *= 2.8; fov += 4; const p = headPos(P), a = P.g.rotation.y + off, r = P.g.rotation.y; p.x += Math.cos(r) * lx; p.z -= Math.sin(r) * lx;
  cam(v3(p.x + Math.sin(a) * d, p.y + dy, p.z + Math.cos(a) * d), v3(p.x, p.y + ly, p.z), fov); };
// hide anyone whose head sits between the camera and what it looks at (or right on the camera): no camera inside a character
const clearView = (...keep) => { const c = camera.position, d = LOOK.clone().sub(c), L2 = d.lengthSq();
  PEOPLE.forEach((P) => { if (keep.includes(P) || !P.g.parent) return; const h = headPos(P), k = clamp(h.clone().sub(c).dot(d) / L2, 0, 1); const near = c.clone().add(d.clone().multiplyScalar(k));
    if (h.distanceTo(c) < 1.4 || (k < 0.85 && h.distanceTo(near) < 0.95)) P.g.removeFromParent(); }); };
const sphere = (r, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat); m.position.set(x, y, z); parent.add(m); return m; };

// ======================= Unspool rage shorts engine =======================
// One page for every short: window.SPEC (spec.js, from the short's story.json, written by make.py) says the cast, the sets
// and the shot list; window.TL (tl.js, from the voice build) says when every word is said. Each shot starts on a word.
// Sets and people are built lazily, so a fresh page per frame (render-fresh.mjs) only builds what that frame shows.
const SPEC = window.SPEC, TL = window.TL, LN = TL.lines;
const VEND = TL.voice_end, POLL_T = VEND + 0.45, DUR_ALL = POLL_T + (SPEC.poll_hold || 3.4); window.DUR = DUR_ALL;
const PEOPLE = [];

// ---------- looks: build a person from a look (skin, hair, style, shirt, pants, outfit, acc) ----------
const SKINS = { a: "#f6d5b5", b: "#f1c9a0", c: "#e8b890", d: "#d9a27a", e: "#c58c62", f: "#a8714a", g: "#8d5a3b", h: "#6b4430" };
const numTex = (n, col) => canvasTex(128, 128, (g) => { g.fillStyle = col; g.font = "800 92px Arc"; g.textAlign = "center"; g.fillText(n, 64, 98); });
function person(look) {
  const L = { ...look }; L.skin = SKINS[L.skin] || L.skin || SKINS.b;
  const dress = L.outfit === "dress" || L.outfit === "gown";
  const P = blocky({ skin: L.skin, shirt: L.shirt || "#ffffff", pants: L.pants || (dress ? L.shirt : "#24345c"), hair: L.hair || "#3a2416", style: L.style || "short", glasses: !!L.glasses, iris: L.iris || "#3a2416", scale: L.scale || 1, shoes: L.shoes || "#2a2a2a" });
  const o = L.outfit;
  if (o === "suit" || o === "tux") suit(P, { tie: o === "suit" ? (L.tie || "#8a1f2e") : null, bow: o === "tux" ? "#111" : null, shirt: "#ffffff" });
  if (dress) { P.legs.forEach((l) => (l.visible = false)); const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.46, o === "gown" ? 1.1 : 0.8, 1.5, 24), M(L.shirt, { roughness: 0.55 })); sk.position.y = 0.78; sk.castShadow = true; P.g.add(sk);
    for (const s of [-1, 1]) { const lg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.4, 4, 8), M(L.skin)); lg.position.set(s * 0.25, o === "gown" ? -1 : 0.22, 0); P.g.add(lg); } }
  if (o === "jersey") { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: numTex(L.num || "7", L.numcol || "#ffffff"), transparent: true })); n.position.set(0, 1.78, 0.36); P.g.add(n); }
  if (o === "hoodie") { const h = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 18), M(L.shirt)); h.position.set(0, 2.42, -0.12); h.rotation.x = Math.PI / 2 - 0.4; P.g.add(h); box(0.5, 0.22, 0.05, M(L.shirt, { roughness: 0.9 }), 0, 1.45, 0.36, P.g); for (const s of [-1, 1]) box(0.03, 0.3, 0.03, M("#eeeeee"), s * 0.1, 2.05, 0.37, P.g); }
  if (o === "cardigan") { box(0.3, 1.0, 0.04, M(L.inner || "#ffffff"), 0, 1.72, 0.345, P.g); for (let i = 0; i < 3; i++) box(0.05, 0.05, 0.02, M("#222"), 0.19, 1.45 + i * 0.22, 0.36, P.g); }
  if (o === "apron") box(0.7, 1.0, 0.05, M(L.apron || "#ffffff"), 0, 1.5, 0.36, P.g);
  if (o === "blazer") { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 3), M(L.inner || "#ffffff")); v.rotation.x = Math.PI / 2; v.scale.set(0.95, 1, 1.25); v.position.set(0, 2.1, 0.33); P.g.add(v); }
  if (L.badge) box(0.16, 0.2, 0.03, M("#ffffff"), -0.24, 1.95, 0.35, P.g);
  if (L.whistle) { box(0.02, 0.5, 0.02, M("#c0392b"), 0, 2.15, 0.36, P.g); box(0.12, 0.08, 0.06, M("#c8c8c8", { metalness: 0.6 }), 0, 1.88, 0.38, P.g); }
  if (L.acc === "cap") { const c = new THREE.Mesh(new THREE.SphereGeometry(0.63, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), M(L.capcol || "#c0392b")); c.position.y = 0.47; P.head.add(c); box(0.6, 0.04, 0.4, M(L.capcol || "#c0392b"), 0, 0.82, 0.52, P.head); }
  if (L.acc === "crown") { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.24, 8, 1, true), M("#f2c230", { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })); c.position.y = 1.12; P.head.add(c); }
  if (L.acc === "headband") { const c = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 6, 30, Math.PI), M(L.capcol || "#e84a7a")); c.position.set(0, 0.5, -0.05); c.rotation.set(0, Math.PI / 2, Math.PI / 2); P.head.add(c); }
  if (L.acc === "headphones") { const c = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 30, Math.PI), M("#222")); c.position.set(0, 0.45, 0); P.head.add(c); for (const s of [-1, 1]) sphere(0.14, M("#222"), s * 0.6, 0.42, 0, P.head); }
  if (L.acc === "bow") { box(0.3, 0.14, 0.08, M(L.capcol || "#e84a7a"), 0.25, 1.0, 0.1, P.head); }
  PEOPLE.push(P); const sf = P.setFace; P.setFace = (n) => { P.cur = n; sf(n); }; P.talk = () => sf((P.cur || "neutral") + "_t"); P.look = L;
  return P;
}
const suit = (P, { shirt = "#ffffff", tie = null, bow = null } = {}) => {
  const v = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 3), M(shirt)); v.rotation.x = Math.PI / 2; v.scale.set(0.95, 1, 1.25); v.position.set(0, 2.1, 0.33); P.g.add(v);
  if (tie) { box(0.1, 0.46, 0.03, M(tie), 0, 1.95, 0.355, P.g); box(0.14, 0.1, 0.04, M(tie), 0, 2.2, 0.33, P.g); }
  if (bow) { box(0.26, 0.09, 0.05, M(bow), 0, 2.2, 0.33, P.g); } };
const CASTP = {}; const actor = (k) => CASTP[k] || (CASTP[k] = person(SPEC.cast[k]));
const EXTRA_LOOKS = [["#f0b429", "#2a1a12", "short", "g"], ["#8e5bd6", "#6b4a2a", "bun", "d"], ["#e67e22", "#151515", "long", "b"], ["#16a085", "#4a2c1a", "spiky", "c"],
  ["#d35d7a", "#2a1a12", "ponytail", "e"], ["#3a68c8", "#a9a9a9", "short", "c"], ["#7fb2a0", "#d8b26a", "long", "a"], ["#2c2c34", "#151515", "short", "f"],
  ["#c0392b", "#5a3a22", "bun", "b"], ["#596a7e", "#2a1a12", "spiky", "g"], ["#f2a7c0", "#3a2216", "curly", "d"], ["#34495e", "#151515", "curly", "h"]];
const EXTRAS = []; const extra = (i) => EXTRAS[i] || (EXTRAS[i] = person({ shirt: EXTRA_LOOKS[i % 12][0], hair: EXTRA_LOOKS[i % 12][1], style: EXTRA_LOOKS[i % 12][2], skin: EXTRA_LOOKS[i % 12][3], pants: "#2a2f3a" }));

// ---------- props held in the right hand ----------
const paperTex = (txt, col = "#d0212a") => canvasTex(200, 260, (g) => { g.fillStyle = "#fdfcf6"; g.fillRect(0, 0, 200, 260); g.fillStyle = "#c9d6ea"; for (let y = 40; y < 260; y += 22) g.fillRect(12, y, 176, 2);
  g.fillStyle = col; g.textAlign = "center"; let f = 120; g.font = `800 ${f}px Arc`; while (g.measureText(txt).width > 180 && f > 30) { f -= 6; g.font = `800 ${f}px Arc`; } g.fillText(txt, 100, 130 + f * 0.35); });
const PROPS = {
  trophy: () => { const g = new THREE.Group(), gold = M("#f2c230", { metalness: 0.7, roughness: 0.3 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.1, 0.36, 16), gold); c.position.y = 0.5; g.add(c); box(0.06, 0.2, 0.06, gold, 0, 0.24, 0, g); box(0.3, 0.12, 0.3, M("#3a2a1a"), 0, 0.1, 0, g); return g; },
  medal: () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20), M("#f2c230", { metalness: 0.7, roughness: 0.3 })); c.rotation.x = Math.PI / 2; c.position.y = 0.1; g.add(c); return g; },
  phone: () => { const g = new THREE.Group(); box(0.3, 0.6, 0.04, M("#111", { roughness: 0.3 }), 0, 0.25, 0, g); return g; },
  mic: () => { const g = new THREE.Group(); box(0.07, 0.4, 0.07, M("#222"), 0, 0.2, 0, g); sphere(0.11, M("#888", { metalness: 0.6 }), 0, 0.45, 0, g); return g; },
  envelope: () => { const g = new THREE.Group(); box(0.5, 0.34, 0.02, M("#f4efe2"), 0, 0.2, 0, g); return g; },
  cash: () => { const g = new THREE.Group(); box(0.46, 0.22, 0.12, M("#5aa05a"), 0, 0.12, 0, g); return g; },
  cake: () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.26, 20), M("#f7d6e0")); c.position.y = 0.16; g.add(c); for (let i = 0; i < 4; i++) box(0.03, 0.14, 0.03, M("#5aa0e0"), Math.cos(i * 1.6) * 0.15, 0.36, Math.sin(i * 1.6) * 0.15, g); return g; },
  keys: () => { const g = new THREE.Group(); box(0.08, 0.2, 0.02, M("#c8c8c8", { metalness: 0.6 }), 0, 0.1, 0, g); box(0.2, 0.12, 0.05, M("#222"), 0, 0.24, 0, g); return g; },
  ring: () => { const g = new THREE.Group(); box(0.24, 0.18, 0.24, M("#5a1a2a"), 0, 0.1, 0, g); sphere(0.06, M("#ffffff", { metalness: 0.4, roughness: 0.1 }), 0, 0.24, 0, g); return g; },
  crown: () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.22, 8, 1, true), M("#f2c230", { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })); c.position.y = 0.2; g.add(c); for (let i = 0; i < 8; i++) sphere(0.035, M("#ffffff"), Math.cos(i * 0.785) * 0.25, 0.33, Math.sin(i * 0.785) * 0.25, g); return g; },
  paper: (txt) => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), new THREE.MeshStandardMaterial({ map: paperTex(txt || "A+"), side: THREE.DoubleSide })); p.position.y = 0.3; g.add(p); return g; },
};
const giveProp = (P, spec) => { const [kind, txt0] = spec.split(":"), txt = txt0 && txt0.replace(/_/g, " "); const p = (PROPS[kind] || PROPS.phone)(txt); const holder = new THREE.Group(); holder.position.set(0, -1.22, 0.12); P.arms[1].add(holder);
  holder.add(p); P.propObj = holder; uprightProp(P); };
// keep a held prop upright in the world (facing where the body faces), whatever the arm does
const uprightProp = (P) => { if (!P.propObj) return; P.g.updateMatrixWorld(true); const qa = new THREE.Quaternion(), qg = new THREE.Quaternion(); P.arms[1].getWorldQuaternion(qa); P.g.getWorldQuaternion(qg); P.propObj.quaternion.copy(qa.invert().multiply(qg)); };

// ---------- poses ----------
const POSES = {
  stand: { la: [0, 0.06], ra: [0, -0.06] }, point: { la: [0, 0.06], ra: [-1.55, 0.25] }, cheer: { la: [-2.9, -0.3], ra: [-2.9, 0.3] }, cross: { la: [-1.2, -0.9], ra: [-1.2, 0.9] },
  hold: { la: [0, 0.06], ra: [-1.0, -0.1] }, holdup: { la: [0, 0.06], ra: [-2.5, 0.3] }, phone: { la: [-1.25, 0.3], ra: [-1.25, -0.3] }, shrug: { la: [-0.4, 0.9], ra: [-0.4, -0.9] },
  hands: { la: [-0.9, 0.3], ra: [-0.9, -0.3] }, wave: { la: [0, 0.06], ra: [-2.7, -0.5] }, facepalm: { la: [0, 0.06], ra: [-2.3, 0.6] }, fists: { la: [-0.3, 0.25], ra: [-0.3, -0.25] },
  clap: { la: [-1.2, -0.5], ra: [-1.2, 0.5] }, present: { la: [0, 0.06], ra: [-1.2, -1.0] },
};

// ---------- the sets: everything built around a stage at the origin; the board hangs at (0, 3.9, -3.9) ----------
const boardTex = canvasTex(840, 480, () => {});
const drawBoard = (lines, style) => { const { g } = boardTex.userData; const st = { white: ["#f6f7f4", "#1d3f9a", "#c0392b"], dark: ["#1d2a24", "#f4f4ea", "#ffd23f"], screen: ["#0e1830", "#ffffff", "#7fd0ff"], banner: ["#7a1f3a", "#ffe9b0", "#ffffff"], score: ["#0a0a0a", "#ff9f1a", "#ff3b30"], cork: ["#c89a62", "#1a1a1a", "#c0392b"] }[style] || ["#f6f7f4", "#1d3f9a", "#c0392b"];
  g.fillStyle = st[0]; g.fillRect(0, 0, 840, 480); if (style === "cork") { g.fillStyle = "#fffdf0"; g.fillRect(90, 50, 660, 380); }
  g.textAlign = "center"; const ls = lines && lines.length ? lines : [""]; const n = ls.length;
  ls.forEach((l, i) => { const head = n > 1 && i === 0; let f = head ? 54 : n > 2 ? 92 : 120; g.font = `800 ${f}px Arc`; while (g.measureText(l).width > 740 && f > 28) { f -= 4; g.font = `800 ${f}px Arc`; }
    g.fillStyle = head ? st[1] : i === n - 1 && n > 1 ? st[2] : st[1]; const y = n === 1 ? 280 : 90 + (i + (head ? 0.3 : 0.6)) * (360 / n);
    // ~~word~~ is drawn struck out (a name peeled off, a grade changed)
    const parts = l.split(/(~~[^~]+~~)/).filter(Boolean), plain = parts.map((x) => x.replace(/~~/g, "")); const tw = g.measureText(plain.join("")).width; let x = 420 - tw / 2; g.textAlign = "left";
    parts.forEach((x0, j) => { const w = g.measureText(plain[j]).width; const str = x0.startsWith("~~"); g.globalAlpha = str ? 0.7 : 1; g.fillText(plain[j], x, y + f * 0.3); g.globalAlpha = 1;
      if (str) { g.strokeStyle = "#e01e1e"; g.lineWidth = Math.max(6, f * 0.12); g.beginPath(); g.moveTo(x - 6, y + f * 0.05); g.lineTo(x + w + 6, y - f * 0.05); g.stroke(); } x += w; }); g.textAlign = "center"; }); boardTex.needsUpdate = true; };
let BOARDW = 4.2, BOARDY = 3.9, BOARDZ = -3.9; const addBoard = (s, frame = "#5a5f6a", y = 3.9, z = -3.9, w = 4.2, h = 2.4) => { BOARDW = w; BOARDY = y; BOARDZ = z; box(w + 0.2, h + 0.2, 0.1, M(frame, { roughness: 0.5 }), 0, y, z - 0.06, s); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: boardTex, color: "#e8e8e8" })); b.position.set(0, y, z); b.userData.board = true; s.add(b); };
const mkScene = (bg) => { const s = new THREE.Scene(); s.background = new THREE.Color(bg); return s; };
const floorWalls = (s, floor, wall, side = wall) => { box(40, 0.1, 40, M(floor), 0, -0.05, 0, s); box(30, 12, 0.2, M(wall), 0, 6, -4.2, s); box(0.2, 12, 30, M(side), -8, 6, 2, s); box(0.2, 12, 30, M(side), 8, 6, 2, s); };
const desk = (s, x, z, top = "#c89a62", leg = "#555") => { box(1.3, 0.08, 0.8, M(top), x, 1.25, z, s); for (const dx of [-0.55, 0.55]) for (const dz of [-0.3, 0.3]) box(0.06, 1.25, 0.06, M(leg), x + dx, 0.62, z + dz, s); };
const table = (s, x, z, w, d, top = "#8a5a32") => { box(w, 0.1, d, M(top), x, 1.35, z, s); for (const dx of [-w / 2 + 0.2, w / 2 - 0.2]) for (const dz of [-d / 2 + 0.2, d / 2 - 0.2]) box(0.1, 1.35, 0.1, M("#4a3020"), x + dx, 0.67, z + dz, s); };
const lightsOf = (s, warm, k = 1) => { s.add(new THREE.HemisphereLight("#ffffff", warm ? "#b08a6a" : "#8090a8", 1.4 * k)); const d = new THREE.DirectionalLight(warm ? "#ffe2b8" : "#ffffff", 2.0 * k); d.position.set(4, 9, 7); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); s.add(d); };
const SETS = {
  classroom: () => { const s = mkScene("#dfe6ea"); lightsOf(s, false); floorWalls(s, "#b7a68a", "#e6ecef", "#d9e2e6"); addBoard(s, "#9aa0a8"); box(14, 1.1, 0.08, M("#7aa0c0"), 0, 0.55, -4.05, s);
    for (const x of [-5.5, 5.5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), new THREE.MeshBasicMaterial({ color: "#d8efff" })); w.position.set(x, 4.2, -4.08); s.add(w); }
    box(1.8, 1.1, 0.9, M("#7a5232"), -3.3, 0.55, -2.6, s); { const c = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), M("#ffffff")); c.position.set(3.6, 6.4, -4.08); s.add(c); }
    for (const x of [-4.2, -2.6, 2.6, 4.2]) for (const z of [2.2, 4.4]) desk(s, x, z);
    return { s, board: "white", extras: [[-4.2, 2.6, 0, 1], [-2.6, 2.6, 0, 1], [2.6, 2.6, 0, 1], [4.2, 2.6, 0, 1], [-4.2, 4.8, 0, 1], [4.2, 4.8, 0, 1]], extraFace: Math.PI }; },
  hallway: () => { const s = mkScene("#d8dde4"); lightsOf(s, false); floorWalls(s, "#c9c2b4", "#e9e4da"); const lc = ["#2f5fa8", "#2f5fa8", "#c0392b"];
    for (let i = -12; i <= 12; i++) { if (Math.abs(i) <= 3) continue; const x = i * 0.62; box(0.58, 3.4, 0.5, M(lc[(i + 12) % 3 === 2 ? 2 : 0], { roughness: 0.5 }), x, 1.7, -3.9, s); for (let k = 0; k < 3; k++) box(0.4, 0.04, 0.02, M("#1d2a40"), x, 2.9 + k * 0.1, -3.64, s); }
    addBoard(s, "#7a5232", 3.4, -3.95, 3.6, 2.2); return { s, board: "cork", extras: [[-4.6, -2.6, 0.4, 0], [-5.6, -1.4, 0.8, 0], [4.8, -2.4, -0.5, 0], [5.8, -0.8, -0.9, 0]], extraFace: 0 }; },
  cafeteria: () => { const s = mkScene("#efe6d6"); lightsOf(s, true); floorWalls(s, "#d8d0c0", "#f2e2c4", "#efd9b6"); addBoard(s, "#c0392b", 4.4, -3.95, 4.6, 1.8);
    box(16, 1.2, 0.9, M("#b8bcc4", { metalness: 0.4 }), 0, 0.6, -3.4, s); for (const x of [-4.6, 4.6]) for (const z of [-1.2, 2.6]) { table(s, x, z, 3.0, 1.2, "#e8e2d4"); }
    return { s, board: "banner", extras: [[-5.4, -0.4, Math.PI, 1], [-3.8, -0.4, Math.PI, 1], [3.8, -0.4, Math.PI, 1], [5.4, -0.4, Math.PI, 1], [-4.6, 3.4, Math.PI, 1], [4.6, 3.4, Math.PI, 1]], extraFace: Math.PI }; },
  party: () => { const s = mkScene("#1a1230"); s.add(new THREE.HemisphereLight("#d8b8ff", "#302040", 1.2)); { const d = new THREE.DirectionalLight("#ffd0f0", 1.4); d.position.set(3, 9, 7); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); s.add(d); }
    floorWalls(s, "#3a2a3a", "#3a3260", "#33305a"); addBoard(s, "#111", 3.6, -3.9, 4.0, 2.3); for (let i = 0; i < 22; i++) sphere(0.08, new THREE.MeshBasicMaterial({ color: ["#ffd23f", "#ff6ad5", "#6af0ff"][i % 3] }), -7 + i * 0.66, 6.4 - Math.sin(i * 0.5) * 0.35, -4.0, s);
    box(4.5, 1.0, 1.4, M("#5a3a8a"), -5.6, 0.5, -2.4, s); box(4.5, 1.2, 0.4, M("#5a3a8a"), -5.6, 1.4, -3.0, s);
    for (const [c, x] of [["#ff4fa0", -4], ["#4fd0ff", 4]]) { const p = new THREE.PointLight(c, 12, 12, 1.4); p.position.set(x, 5.5, 1); s.add(p); }
    return { s, board: "screen", extras: [[-5.2, 0.6, 0.6, 0], [-6.2, -0.8, 0.9, 0], [5.0, 0.2, -0.6, 0], [6.2, -1.2, -0.8, 0], [4.4, -2.6, -0.3, 0], [-4.2, -2.8, 0.3, 0]], extraFace: 0 }; },
  prom: () => { const r = SETS.party(); const s = r.s; s.background = new THREE.Color("#120c28"); const BAL = ["#ffd23f", "#ffffff", "#c9a0ff", "#ff6ad5"];
    for (let i = 0; i < 26; i++) { const a = Math.PI * (i / 25); sphere(0.3, M(BAL[i % 4], { roughness: 0.3 }), Math.cos(a) * 3.4, 1.0 + Math.sin(a) * 4.4, -3.4, s); }
    for (let i = 0; i < 40; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ color: ["#3a2a6a", "#6a3a9a", "#2a4a8a"][i % 3], emissive: ["#3a1a6a", "#6a2a7a", "#1a3a7a"][i % 3], emissiveIntensity: 0.6 })); t.rotation.x = -Math.PI / 2; t.position.set(-4.5 + (i % 10) * 1.0, 0.01, -2 + Math.floor(i / 10) * 1.0); s.add(t); }
    r.board = "banner"; return r; },
  dinner: () => { const s = mkScene("#3a2a22"); lightsOf(s, true, 0.9); floorWalls(s, "#7a5232", "#c9a27a", "#b8916a"); addBoard(s, "#3a2416", 4.0, -3.95, 3.2, 1.6);
    table(s, 0, -1.6, 5.2, 1.6, "#6a4224"); box(5.0, 0.02, 1.4, M("#fbf7ee"), 0, 1.41, -1.6, s); for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 18), M("#ffffff")); p.position.set(-2 + i, 1.44, -1.6 + (i % 2 ? 0.35 : -0.35)); s.add(p); }
    { const p = new THREE.PointLight("#ffcf8a", 10, 10, 1.4); p.position.set(0, 5, -1.2); s.add(p); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.6, 18, 1, true), M("#e6c34a", { side: THREE.DoubleSide })); sh.position.set(0, 5.6, -1.6); s.add(sh); }
    return { s, board: "banner", extras: [[-1.6, -2.7, 0, 1], [0, -2.7, 0, 1], [1.6, -2.7, 0, 1], [-3.0, -1.6, Math.PI / 2, 1], [3.0, -1.6, -Math.PI / 2, 1]], extraFace: 0 }; },
  gym: () => { const s = mkScene("#d8cfc0"); lightsOf(s, true); box(40, 0.1, 40, M("#d9a868"), 0, -0.05, 0, s); box(30, 12, 0.2, M("#c8c2b8"), 0, 6, -6.6, s);
    for (let r = 0; r < 4; r++) box(16, 0.5, 1.0, M("#8a6a4a"), 0, 0.25 + r * 0.6, -3.0 - r * 1.0, s); { const l = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.8, 40), M("#ffffff")); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.01, 1.5); s.add(l); }
    addBoard(s, "#222", 6.2, -6.4, 4.6, 2.2); return { s, board: "score", extras: [[-4.5, -3.0, 0, 1, 0.3], [-2.5, -4.0, 0, 1, 0.9], [-0.8, -3.0, 0, 1, 0.3], [1.2, -4.0, 0, 1, 0.9], [3.0, -3.0, 0, 1, 0.3], [4.8, -4.0, 0, 1, 0.9], [-3.6, -5.0, 0, 1, 1.5], [2.6, -5.0, 0, 1, 1.5]], extraFace: 0, boardY: 6.2, boardZ: -6.4 }; },
  library: () => { const s = mkScene("#3a2e26"); lightsOf(s, true, 0.85); floorWalls(s, "#6a4a32", "#5a4030"); const BK = ["#8a2a2a", "#2a5a8a", "#3a7a4a", "#c89a3a", "#5a3a7a", "#222"];
    for (const sx of [-1, 1]) for (let r = 0; r < 5; r++) { box(4.2, 0.08, 0.6, M("#4a3020"), sx * 4.6, 0.4 + r * 1.1, -3.8, s); for (let b = 0; b < 16; b++) box(0.2, 0.8 + rnd(b + r * 9) * 0.15, 0.45, M(BK[(b + r) % 6]), sx * 4.6 - 1.9 + b * 0.25, 0.85 + r * 1.1, -3.75, s); }
    addBoard(s, "#7a5232", 3.6, -3.95, 2.6, 2.2); table(s, 0, 2.6, 3.0, 1.3, "#6a4224"); { const p = new THREE.PointLight("#ffcf8a", 8, 9, 1.4); p.position.set(0, 4.5, 0.5); s.add(p); }
    return { s, board: "cork", extras: [[-4.0, 0.5, 0.5, 0], [4.2, 0.2, -0.5, 0]], extraFace: 0 }; },
  stage: () => { const s = mkScene("#120e14"); s.add(new THREE.HemisphereLight("#ffffff", "#40302a", 0.9)); box(40, 0.1, 40, M("#3a2a2a"), 0, -0.05, 0, s);
    box(14, 0.9, 6, M("#6a4224"), 0, 0.45, -1.4, s); for (const sx of [-1, 1]) box(3.4, 10, 0.3, M("#8a1424", { roughness: 0.9 }), sx * 5.6, 5, -3.6, s); box(14, 1.6, 0.3, M("#8a1424"), 0, 8.4, -3.6, s); box(14, 10, 0.2, M("#2a1a24"), 0, 5, -4.4, s);
    addBoard(s, "#d9b45a", 5.6, -4.2, 4.6, 1.8); { const sp = new THREE.SpotLight("#fff2d0", 60, 20, 0.45, 0.5, 1.2); sp.position.set(0, 9, 4); sp.target.position.set(0, 1, -1); s.add(sp, sp.target); sp.castShadow = true; }
    box(0.6, 1.3, 0.5, M("#5a3a22"), 2.0, 1.55, -0.6, s);
    return { s, board: "banner", y0: 0.9, extras: [[-3.6, 4.6, Math.PI, 1], [-1.8, 4.6, Math.PI, 1], [1.8, 4.6, Math.PI, 1], [3.6, 4.6, Math.PI, 1], [-2.7, 6.4, Math.PI, 1], [2.7, 6.4, Math.PI, 1]], extraFace: Math.PI, boardY: 5.6, boardZ: -4.2 }; },
  office: () => { const s = mkScene("#dfe4ea"); lightsOf(s, false); floorWalls(s, "#7d8590", "#eef1f4", "#e4e8ec"); addBoard(s, "#222"); table(s, 0, -2.0, 5.6, 1.6, "#f4f4f4");
    for (const x of [-5.2, 5.2]) { box(1.5, 0.08, 0.9, M("#f4f4f4"), x, 1.3, 0.4, s); box(1.0, 0.65, 0.05, M("#151515"), x, 1.75, 0.15, s); box(0.08, 1.3, 0.08, M("#999"), x, 0.65, 0.4, s); }
    { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.6, 12), M("#e8e8e8")); pl.position.set(6.4, 0.3, -3.2); s.add(pl); for (let j = 0; j < 7; j++) sphere(0.3, M("#4a8a4a"), 6.4 + Math.cos(j) * 0.3, 1.0 + (j % 3) * 0.3, -3.2 + Math.sin(j) * 0.3, s); }
    return { s, board: "screen", extras: [[-2.0, -2.9, 0, 1], [0, -2.9, 0, 1], [2.0, -2.9, 0, 1], [-3.2, -2.0, Math.PI / 2, 1], [3.2, -2.0, -Math.PI / 2, 1]], extraFace: 0 }; },
  field: () => { const s = mkScene("#9fd0f0"); lightsOf(s, true, 1.05); box(60, 0.1, 60, M("#4f9a46"), 0, -0.05, 0, s); for (let i = -4; i <= 4; i++) box(0.12, 0.02, 30, M("#e8f2e0"), i * 3.2, 0.01, 0, s);
    for (let r = 0; r < 4; r++) box(20, 0.5, 1.0, M("#9aa0a8", { metalness: 0.4 }), 0, 0.25 + r * 0.6, -6.0 - r * 1.0, s); addBoard(s, "#222", 7.0, -10, 5.0, 2.4); for (const x of [-3.4, 3.4]) box(0.3, 4.6, 0.3, M("#333"), x, 2.3, -10.1, s);
    return { s, board: "score", extras: [[-4.0, -6.0, 0, 1, 0.3], [-1.5, -7.0, 0, 1, 0.9], [1.4, -6.0, 0, 1, 0.3], [3.8, -7.0, 0, 1, 0.9], [-2.6, -8.0, 0, 1, 1.5], [2.6, -8.0, 0, 1, 1.5]], extraFace: 0, boardY: 7.0, boardZ: -10 }; },
  garden: () => { const s = mkScene("#1e2440"); s.add(new THREE.HemisphereLight("#ffe8c8", "#2a3a2a", 1.25)); { const d = new THREE.DirectionalLight("#ffd8a8", 1.3); d.position.set(-3, 9, 7); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); s.add(d); }
    box(60, 0.1, 60, M("#3f7a3a"), 0, -0.05, 0, s); for (let i = 0; i < 30; i++) sphere(0.07, new THREE.MeshBasicMaterial({ color: "#ffe2a0" }), -8 + i * 0.55, 6.0 - Math.sin(i * 0.4) * 0.4, -3.6, s);
    for (const x of [-7, -5.4, 5.4, 7]) { box(0.3, 2.4, 0.3, M("#5a3a22"), x, 1.2, -5, s); sphere(1.3, M("#2f6a34"), x, 3.2, -5, s); } addBoard(s, "#f4efe2", 3.8, -4.0, 4.0, 1.4);
    for (const x of [-4.4, 4.4]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 24), M("#fbf7ee")); t.position.set(x, 1.35, 1.6); s.add(t); box(0.12, 1.35, 0.12, M("#ddd"), x, 0.67, 1.6, s); }
    { const p = new THREE.PointLight("#ffd29a", 8, 12, 1.4); p.position.set(0, 5, 1); s.add(p); }
    return { s, board: "banner", extras: [[-4.4, 0.7, 0, 1], [-5.4, 1.8, Math.PI / 2, 1], [4.4, 0.7, 0, 1], [5.4, 1.8, -Math.PI / 2, 1], [-3.4, -2.6, 0.3, 0], [3.4, -2.6, -0.3, 0]], extraFace: 0 }; },
  bedroom: () => { const s = mkScene("#141a33"); s.add(new THREE.HemisphereLight("#8090d0", "#303040", 1.3)); box(30, 0.1, 30, M("#4a3a52"), 0, -0.05, 0, s); box(30, 14, 0.2, M("#2c3358"), 0, 7, -4, s);
    box(3.6, 0.12, 1.6, M("#7a5232"), 0, 1.5, 1.0, s); for (const sx of [-1.6, 1.6]) box(0.12, 1.5, 1.4, M("#5a3a22"), sx, 0.75, 1.0, s);
    { const lamp = new THREE.PointLight("#ffcf8a", 9, 9, 1.6); lamp.position.set(-1.2, 3.4, 1.3); lamp.castShadow = true; s.add(lamp); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.5, 18, 1, true), M("#e6c34a", { side: THREE.DoubleSide })); sh.position.set(-1.2, 3.5, 1.0); s.add(sh); box(0.08, 1.9, 0.08, M("#333"), -1.2, 2.5, 0.8, s); }
    { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.94), new THREE.MeshStandardMaterial({ map: notesTex(), roughness: 0.9 })); n.rotation.set(-Math.PI / 2, 0, -0.08); n.position.set(0.15, 1.565, 1.25); s.add(n); }
    { const p = new THREE.PointLight("#d8e6ff", 5, 5, 1.6); p.position.set(0, 2.6, 2.0); s.add(p); }
    addBoard(s, "#222", 4.6, -3.9, 2.4, 1.6); return { s, board: "dark", extras: [], extraFace: 0 }; },
};
const SETC = {}; const getSet = (n) => { if (!SETC[n]) { SETC[n] = SETS[n] ? SETS[n]() : SETS.classroom(); SETC[n].bw = BOARDW; SETC[n].boardY = BOARDY; SETC[n].boardZ = BOARDZ; } return SETC[n]; };

// ---------- the notes and the snap-a-page beat (rule 0 / rule 4) ----------
const SUBJ = {
  bio: { t: "Photosynthesis", l: ["light + 6CO₂ + 6H₂O", "→ C₆H₁₂O₆ + 6O₂", "in the chloroplasts", "chlorophyll = green"], r: [["PHOTOSYNTHESIS", "Plants turn light, water and CO₂ into glucose."], ["WHERE?", "In the chloroplasts."]], q: ["Where does", "photosynthesis", "happen?"], o: ["Mitochondria", "Chloroplasts", "Nucleus"], a: 1 },
  history: { t: "The French Revolution", l: ["began 1789", "Bastille stormed July 14", "Estates-General", "ended with Napoleon"], r: [["1789", "The French Revolution begins."], ["JULY 14", "The Bastille is stormed."]], q: ["When did the", "French Revolution", "begin?"], o: ["1776", "1789", "1812"], a: 1 },
  chem: { t: "The Periodic Table", l: ["rows = periods", "columns = groups", "group 18 = noble gases", "Na = sodium"], r: [["GROUPS", "Columns are groups. Rows are periods."], ["NOBLE GASES", "Group 18. They barely react."]], q: ["What is the", "symbol for", "sodium?"], o: ["So", "Na", "Sd"], a: 1 },
  spanish: { t: "Spanish: ser vs estar", l: ["ser = who / what", "estar = how / where", "soy alto", "estoy cansado"], r: [["SER", "Who or what something is."], ["ESTAR", "How or where it is."]], q: ["“I am tired”", "in Spanish?", ""], o: ["Soy cansado", "Estoy cansado", "Es cansado"], a: 1 },
  physics: { t: "Newton's Laws", l: ["1: inertia", "2: F = m × a", "3: action = reaction", "units: newtons"], r: [["SECOND LAW", "Force equals mass times acceleration."], ["THIRD LAW", "Every action has an equal reaction."]], q: ["Force equals", "mass times…", ""], o: ["Speed", "Acceleration", "Weight"], a: 1 },
  english: { t: "Macbeth, Act 1", l: ["the 3 witches", "prophecy: king", "Lady Macbeth", "ambition → guilt"], r: [["THE PROPHECY", "The witches say Macbeth will be king."], ["THE THEME", "Ambition turns into guilt."]], q: ["Who tells Macbeth", "he will be king?", ""], o: ["Banquo", "The witches", "Duncan"], a: 1 },
  math: { t: "Quadratics", l: ["ax² + bx + c = 0", "x = (−b ± √Δ) / 2a", "Δ = b² − 4ac", "Δ < 0: no real roots"], r: [["THE FORMULA", "x = (−b ± √(b²−4ac)) / 2a"], ["THE DISCRIMINANT", "b² − 4ac tells you how many roots."]], q: ["If b² − 4ac < 0,", "how many real", "roots?"], o: ["Two", "Zero", "One"], a: 1 },
};
const SB = SUBJ[SPEC.subject] || SUBJ.bio;
const drawNotes = (g, w, h, s = 1) => { g.fillStyle = "#fdfcf6"; g.fillRect(0, 0, w, h); g.strokeStyle = "#a9c8ec"; g.lineWidth = 2 * s; for (let y = 64 * s; y < h; y += 30 * s) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = "#f08a8a"; g.beginPath(); g.moveTo(30 * s, 0); g.lineTo(30 * s, h); g.stroke(); g.fillStyle = "#1d3f9a"; g.textAlign = "left"; let f = 24; g.font = `800 ${f * s}px Arc`; while (g.measureText(SB.t).width > w - 50 * s) { f -= 1; g.font = `800 ${f * s}px Arc`; }
  g.fillText(SB.t, 38 * s, 50 * s); g.font = `700 ${16 * s}px Arc`; SB.l.forEach((l, i) => { g.fillStyle = i === 1 ? "#c0392b" : "#1d3f9a"; g.fillText(l, 40 * s, (92 + i * 30) * s); }); };
let NT = null; const notesTex = () => NT || (NT = canvasTex(256, 336, (g, w, h) => drawNotes(g, w, h)));
const phoneTex = canvasTex(360, 740, () => {});
const phone = new THREE.Group(); box(0.62, 1.26, 0.06, M("#111", { roughness: 0.3 }), 0, 0, 0, phone);
{ const s = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.16), new THREE.MeshBasicMaterial({ map: phoneTex })); s.position.z = 0.035; phone.add(s); }
const PFOOT = (g) => { g.fillStyle = "rgba(255,255,255,.75)"; g.font = "800 24px Arc"; g.textAlign = "center"; g.fillText("unspool.cc", 180, 712); };
const wrap = (g, text, x, y, w, lh) => { let line = "", ly = y; for (const wd of String(text).split(" ")) { if (line && g.measureText(line + wd).width > w) { g.fillText(line.trim(), x, ly); line = ""; ly += lh; } line += wd + " "; } g.fillText(line.trim(), x, ly); return ly; };
const drawCamera = (flash) => { const { g } = phoneTex.userData; g.fillStyle = "#121212"; g.fillRect(0, 0, 360, 740); g.save(); g.translate(180, 332); g.rotate(-0.04); g.drawImage(notesTex().userData.c, -132, -173, 264, 346); g.restore();
  g.strokeStyle = "#d3f05a"; g.lineWidth = 6; g.lineCap = "round"; const c = (x, y, dx, dy) => { g.beginPath(); g.moveTo(x, y + dy * 36); g.lineTo(x, y); g.lineTo(x + dx * 36, y); g.stroke(); }; c(30, 130, 1, 1); c(330, 130, -1, 1); c(30, 534, 1, -1); c(330, 534, -1, -1);
  g.fillStyle = "rgba(255,255,255,.92)"; g.font = "800 26px Arc"; g.textAlign = "center"; g.fillText("Take a picture", 180, 80); g.fillStyle = "#fff"; g.beginPath(); g.arc(180, 640, 40, 0, 7); g.fill(); g.fillStyle = "#121212"; g.beginPath(); g.arc(180, 640, 33, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(180, 640, 29, 0, 7); g.fill();
  if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, 360, 740); } phoneTex.needsUpdate = true; };
const drawReels = (k) => { const { g } = phoneTex.userData; g.fillStyle = "#08110e"; g.fillRect(0, 0, 360, 740); const idx = k < 0.5 ? 0 : 1, [hd, body] = SB.r[idx];
  for (let q = 0; q < 3; q++) { g.fillStyle = q <= idx ? "#b6f24a" : "rgba(255,255,255,.25)"; g.fillRect(16 + q * 112, 22, 104, 6); }
  g.fillStyle = "#b6f24a"; g.font = "800 30px Arc"; g.textAlign = "left"; g.fillText(hd, 26, 110); g.fillStyle = "#f4f4ea"; g.font = "800 40px Arc"; wrap(g, body, 26, 190, 300, 52);
  g.fillStyle = "rgba(255,255,255,.85)"; g.font = "800 22px Arc"; g.fillText("REEL " + (idx + 1) + " of 3", 26, 610); PFOOT(g); phoneTex.needsUpdate = true; };
const drawQuiz = (k) => { const { g } = phoneTex.userData; g.fillStyle = "#08110e"; g.fillRect(0, 0, 360, 740); g.textAlign = "left"; g.fillStyle = "#b6f24a"; g.font = "800 28px Arc"; g.fillText("QUIZ · 1 of 5", 26, 90);
  g.fillStyle = "#f4f4ea"; g.font = "800 34px Arc"; SB.q.forEach((l, i) => g.fillText(l, 26, 150 + i * 42));
  SB.o.forEach((o, i) => { const right = i === SB.a && k > 0.45; g.fillStyle = right ? "#b6f24a" : "rgba(255,255,255,.1)"; g.beginPath(); g.roundRect(22, 290 + i * 100, 316, 80, 16); g.fill(); g.fillStyle = right ? "#08110e" : "#f4f4ea"; g.font = "800 28px Arc"; g.fillText(o + (right ? " ✓" : ""), 40, 340 + i * 100); });
  if (k > 0.3 && k < 0.9) { const r = 20 + (k - 0.3) * 120; g.strokeStyle = `rgba(255,255,255,${1 - (k - 0.3) / 0.6})`; g.lineWidth = 6; g.beginPath(); g.arc(250, 330 + SB.a * 100, r, 0, 7); g.stroke(); }
  if (k > 0.6) { g.fillStyle = "#b6f24a"; g.beginPath(); g.roundRect(40, 600, 280, 64, 18); g.fill(); g.fillStyle = "#08110e"; g.font = "800 30px Arc"; g.textAlign = "center"; g.fillText("Correct ✓", 180, 642); }
  PFOOT(g); phoneTex.needsUpdate = true; };

// ---------- story screens on the phone: a chat, a post, a grade, a text, a letter, a bank app, a notification ----------
const drawScreen = (sc, k) => { const { g } = phoneTex.userData; g.textAlign = "left"; const kind = sc.kind;
  if (kind === "chat") { g.fillStyle = "#0f1115"; g.fillRect(0, 0, 360, 740); g.fillStyle = "#1c1f26"; g.fillRect(0, 0, 360, 96); g.fillStyle = "#fff"; g.font = "800 26px Arc"; g.textAlign = "center"; g.fillText(sc.title || "Group chat", 180, 60);
    g.font = "700 18px Arc"; g.fillStyle = "#9aa"; g.fillText(sc.sub || "", 180, 84); let y = 130; const n = Math.max(2, Math.ceil(clamp(k * 1.6 + 0.45) * sc.msgs.length));
    sc.msgs.slice(0, n).forEach(([who, txt]) => { const me = who === "me"; g.font = "700 25px Arc"; const lines = []; let line = ""; for (const wd of txt.split(" ")) { if (line && g.measureText(line + wd).width > 230) { lines.push(line.trim()); line = ""; } line += wd + " "; } lines.push(line.trim());
      const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 28, h = lines.length * 31 + 18 + (me ? 0 : 22), x = me ? 340 - w : 20;
      g.fillStyle = me ? "#2f7cf6" : "#2a2e37"; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.textAlign = "left";
      if (!me) { g.fillStyle = sc.colors?.[who] || "#ffb02e"; g.font = "800 18px Arc"; g.fillText(who, x + 14, y + 24); } g.fillStyle = "#fff"; g.font = "700 25px Arc"; lines.forEach((l, i) => g.fillText(l, x + 14, y + (me ? 34 : 54) + i * 31)); y += h + 14; });
    if (sc.react && k > 0.5) { g.fillStyle = "rgba(255,255,255,.9)"; g.font = "800 22px Arc"; g.textAlign = "center"; g.fillText(sc.react, 180, 680); } }
  if (kind === "post") { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 360, 740); g.fillStyle = "#111"; g.font = "800 22px Arc"; g.fillText(sc.user || "@someone", 70, 52); g.fillStyle = sc.ucol || "#e84a7a"; g.beginPath(); g.arc(38, 44, 20, 0, 7); g.fill();
    const gr = g.createLinearGradient(0, 80, 360, 440); gr.addColorStop(0, sc.c1 || "#3a6ad8"); gr.addColorStop(1, sc.c2 || "#e84a7a"); g.fillStyle = gr; g.fillRect(0, 80, 360, 360); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "800 80px Arc"; g.fillText(sc.emoji || "🎨", 180, 260);
    g.font = "800 28px Arc"; wrap(g, sc.art || "", 180, 330, 320, 34); g.textAlign = "left"; g.fillStyle = "#e0245e"; g.font = "800 26px Arc"; const likes = Math.round((sc.likes || 2481) * clamp(0.25 + k));
    g.fillText("♥ " + likes.toLocaleString("en-US") + " likes", 20, 484); g.fillStyle = "#111"; g.font = "700 24px Arc"; wrap(g, (sc.user || "") + " " + (sc.caption || ""), 20, 526, 320, 30);
    if (sc.comment) { g.fillStyle = "#555"; g.font = "700 22px Arc"; wrap(g, sc.comment, 20, 640, 320, 28); } }
  if (kind === "grade") { g.fillStyle = "#fdfcf6"; g.fillRect(0, 0, 360, 740); g.fillStyle = "#c9d6ea"; for (let y = 120; y < 740; y += 30) g.fillRect(16, y, 328, 2); g.fillStyle = "#1d3f9a"; g.font = "800 26px Arc"; g.fillText(sc.title || "Final project", 26, 70); g.font = "700 22px Arc"; g.fillText("Name: " + (sc.name || ""), 26, 104);
    g.fillStyle = "#d0212a"; g.textAlign = "center"; g.font = "800 190px Arc"; g.save(); g.translate(180, 380); g.rotate(-0.12); g.scale(0.6 + 0.4 * outBack(clamp(k * 3)), 0.6 + 0.4 * outBack(clamp(k * 3))); g.fillText(sc.grade || "F", 0, 60); g.restore();
    g.strokeStyle = "#d0212a"; g.lineWidth = 8; g.beginPath(); g.arc(180, 360, 130, 0, 7); g.stroke(); g.font = "800 30px Arc"; wrap(g, sc.note || "", 180, 580, 300, 38); }
  if (kind === "text" || kind === "notif") { const gr = g.createLinearGradient(0, 0, 0, 740); gr.addColorStop(0, "#2a3a6a"); gr.addColorStop(1, "#141a33"); g.fillStyle = gr; g.fillRect(0, 0, 360, 740); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "800 98px Arc"; g.fillText(sc.time || "9:41", 180, 190);
    const a = clamp(k * 5), y = 250 + (1 - outBack(clamp(k * 4))) * -40; g.globalAlpha = a; g.fillStyle = "rgba(255,255,255,.94)"; g.beginPath(); g.roundRect(16, y, 328, 200, 22); g.fill(); g.textAlign = "left"; g.fillStyle = "#555"; g.font = "800 20px Arc"; g.fillText((sc.app || "MESSAGES") + " · now", 36, y + 38);
    g.fillStyle = "#111"; g.font = "800 28px Arc"; g.fillText(sc.from || "", 36, y + 78); g.font = "700 25px Arc"; wrap(g, sc.msg || "", 36, y + 116, 290, 31); g.globalAlpha = 1; }
  if (kind === "letter") { g.fillStyle = "#f4f1e8"; g.fillRect(0, 0, 360, 740); g.fillStyle = sc.col || "#7a1f2e"; g.fillRect(0, 0, 360, 110); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "800 26px Arc"; g.fillText(sc.from || "Admissions", 180, 66);
    g.fillStyle = "#111"; g.font = "800 34px Arc"; wrap(g, sc.title || "", 180, 190, 310, 42); g.font = "700 25px Arc"; g.fillStyle = "#333"; wrap(g, sc.body || "", 180, 330, 300, 33); if (sc.stamp && k > 0.3) { g.save(); g.translate(180, 600); g.rotate(-0.2); g.strokeStyle = "#d0212a"; g.lineWidth = 6; g.strokeRect(-130, -45, 260, 90); g.fillStyle = "#d0212a"; g.font = "800 40px Arc"; g.fillText(sc.stamp, 0, 14); g.restore(); } }
  if (kind === "bank") { g.fillStyle = "#0b1a2a"; g.fillRect(0, 0, 360, 740); g.fillStyle = "#7fd0ff"; g.font = "800 24px Arc"; g.textAlign = "center"; g.fillText(sc.title || "COLLEGE FUND", 180, 90); const v0 = sc.from || 0, v1 = sc.to || 0, kk = ease(clamp(k * 1.6)), v = Math.round(v0 + (v1 - v0) * kk);
    g.fillStyle = v1 < v0 && kk > 0.5 ? "#ff5a4a" : "#fff"; g.font = "800 70px Arc"; g.fillText("$" + v.toLocaleString("en-US"), 180, 220); g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.roundRect(22, 290, 316, 120, 16); g.fill();
    g.fillStyle = "#fff"; g.font = "700 24px Arc"; g.textAlign = "left"; g.fillText(sc.line || "Withdrawal", 40, 336); g.fillStyle = "#ff5a4a"; g.fillText("−$" + Math.abs(v1 - v0).toLocaleString("en-US"), 40, 376); g.fillStyle = "#9ab"; g.font = "700 20px Arc"; g.fillText(sc.who || "", 40, 400 + 0); }
  if (kind === "video") { g.fillStyle = "#000"; g.fillRect(0, 0, 360, 740); const gr = g.createLinearGradient(0, 160, 0, 560); gr.addColorStop(0, sc.c1 || "#2a2a4a"); gr.addColorStop(1, sc.c2 || "#4a2a3a"); g.fillStyle = gr; g.fillRect(0, 160, 360, 400);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "800 90px Arc"; g.fillText(sc.emoji || "🎤", 180, 380); g.font = "800 26px Arc"; wrap(g, sc.title || "", 180, 610, 320, 32); g.fillStyle = "#ff3b30"; g.fillRect(20, 570, 320 * clamp(k), 6); g.fillStyle = "#ccc"; g.font = "700 22px Arc"; g.fillText((sc.views || "") , 180, 690); }
  phoneTex.needsUpdate = true; };

// ---------- the timeline ----------
const W = (li, wi) => { const L = LN.find((l) => l.i === li); const w = L.words; return w[Math.max(0, Math.min(w.length - 1, wi < 0 ? w.length + wi : wi))]; };
const SHOTS = [];
// the opener (the owner, 2026-12-09): line 0 is "You guys chose: <action>." over the PREVIOUSLY card; the story's first shot starts as line 1 does
const OPEN = SPEC.prev ? LN.find((l) => l.i === 1).start - 0.06 : 0;
SPEC.lines.forEach((sl, li) => { const L = LN.find((l) => l.i === li); if (sl.opener) return;
  if (sl.snap) { SHOTS.push({ t: li === 0 ? 0 : L.start - 0.08, type: "snap", li, ...(sl.snapshot || {}) }); return; }
  (sl.shots || [{}]).forEach((sh, k) => SHOTS.push({ ...sh, t: li === 0 && k === 0 ? 0 : W(li, sh.w || 0).start - 0.06, li })); });
SHOTS.push({ t: POLL_T, type: "poll" }); SHOTS.sort((a, b) => a.t - b.t);
SHOTS.forEach((s, i) => { s.end = SHOTS[i + 1] ? SHOTS[i + 1].t : DUR_ALL; s.idx = i; });
window.SHOTS = SHOTS.map((s) => ({ t: s.t, type: s.type || "two", li: s.li, hit: !!s.hit, flash: !!s.flash, screen: s.screen?.kind || null, end: s.end }));

// ---------- cameras and placement ----------
const keyOf = (P) => Object.keys(CASTP).find((k) => CASTP[k] === P);
const resetAll = () => PEOPLE.forEach((P) => { P.g.removeFromParent(); P.head.rotation.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.g.position.set(0, 0, 0); sit(P, false); P.pose(); P.setFace("neutral"); if (P.propObj) { P.propObj.removeFromParent(); P.propObj = null; } });
const layout = (n) => n === 1 ? [[0, 0, 0]] : n === 2 ? [[-0.9, 0, 0.55], [0.9, 0, -0.55]] : n === 3 ? [[-1.7, 0.2, 0.45], [0, -0.2, 0], [1.7, 0.2, -0.45]] : [[-2.4, 0.3, 0.4], [-0.8, -0.1, 0.15], [0.8, -0.1, -0.15], [2.4, 0.3, -0.4]];
const shake = (sh, lt) => sh.hit && lt < 0.3 ? (1 - lt / 0.3) * 0.06 : 0;
function stage(sh, lt) {
  const setName = sh.set || SPEC.lines[sh.li]?.set || SPEC.set; const SET = getSet(setName); const s = SET.s; const y0 = SET.y0 || 0;
  drawBoard(sh.board || SPEC.boards?.[setName] || SPEC.board || [""], SET.board);
  const who = (sh.who || []).map(actor); const pos = layout(who.length);
  who.forEach((P, i) => { const k = sh.who[i]; const p = sh.pos?.[k] || pos[i]; put(P, s, p[0], p[1], p[2]); P.g.position.y = y0; if (sh.sit?.includes(k)) { sit(P, true); P.g.position.y = y0 - 0.42; }
    P.setFace(sh.face?.[k] || "neutral"); P.pose(POSES[sh.pose?.[k] || "stand"]); if (sh.prop?.[k]) giveProp(P, sh.prop[k]); if (sh.turn?.[k] !== undefined) P.head.rotation.y = sh.turn[k]; uprightProp(P); });
  // the extras: seated or standing, reacting to the shot
  const nx = sh.crowd === "none" ? 0 : SET.extras.length; for (let i = 0; i < nx; i++) { const [x, z, ry, st, yy] = SET.extras[i]; const E = extra(i + (SPEC.extra_seed || 0)); put(E, s, x, z, ry); if (st) sit(E, true); E.g.position.y += (yy || 0) + (st ? 0 : 0);
    const c = sh.crowd || "neutral"; E.setFace({ shock: i % 2 ? "shock" : "worried", laugh: "grin", happy: "happy", angry: "angry", stare: i % 2 ? "shock" : "neutral", clap: "happy", whisper: "whisper", neutral: i % 3 ? "neutral" : "happy" }[c] || "neutral");
    if (c === "clap" || c === "cheer") E.pose(POSES[c === "clap" ? "clap" : "cheer"]); if (st) E.pose(POSES.hands); if (who[0] && (c === "stare" || c === "shock" || c === "laugh" || c === "whisper")) { const h = headPos(who[0]); const a = Math.atan2(h.x - x, h.z - z) - ry; E.head.rotation.y = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a)))); } }
  return { s, SET, who, y0 };
}
const CAM = {
  wide: (sh, lt, st) => { const k = ease(lt / 3); const sx = shake(sh, lt) * Math.sin(lt * 90); cam(v3(sx + mix(0.6, 0.2, k), 4.6 + st.y0, mix(10.4, 9.4, k)), v3(0, 2.4 + st.y0, -1.2), 44); },
  two: (sh, lt, st) => { const k = ease(lt / 2.5); const sx = shake(sh, lt) * Math.sin(lt * 90); cam(v3(sx + mix(0.5, 0.2, k), 3.4 + st.y0, mix(6.4, 5.7, k)), v3(0, 2.85 + st.y0, 0), 38); },
  cu: (sh, lt, st) => { const P = st.who[sh.cuIdx || 0]; const z = sh.zoom ? mix(2.3, 1.45, ease(lt / 0.35)) : mix(2.15, 1.9, ease(lt / 2.2)); front(P, z, sh.off ?? (sh.cuIdx ? -0.3 : 0.3), 0.05 + shake(sh, lt) * Math.sin(lt * 80), 32, -0.05); clearView(P); },
  low: (sh, lt, st) => { const P = st.who[sh.cuIdx || 0]; const h = headPos(P); const a = P.g.rotation.y + (sh.off ?? 0.25); const d = mix(5.6, 5.0, ease(lt / 2)); cam(v3(h.x + Math.sin(a) * d, h.y - 1.7, h.z + Math.cos(a) * d), v3(h.x, h.y + 0.15, h.z), 40); clearView(P); },
  ots: (sh, lt, st) => { const A = st.who[0], B = st.who[1]; const a = headPos(A), b = headPos(B); const d = b.clone().sub(a).normalize(); const side = v3(-d.z, 0, d.x).multiplyScalar(0.75);
    const p = a.clone().sub(d.clone().multiplyScalar(2.6 - 0.25 * ease(lt / 2))).add(side.multiplyScalar(2.2)); p.y += 0.35; cam(p, b.clone().add(v3(0, -0.15, 0)), 36); },
  board: (sh, lt, st) => { const by = st.SET.boardY || 3.9, bz = st.SET.boardZ || -3.9, d = (st.SET.bw + 0.15) / 0.41; const k = ease(lt / 2.5); cam(v3(0.3 - 0.2 * k, by - 0.6, bz + mix(d * 1.06, d, k)), v3(0, by - 0.9, bz), 40); },
  phone: (sh, lt, st) => { const P = st.who[0]; P.g.add(phone); phone.position.set(0.05, 2.15, 0.78); phone.rotation.set(-0.15, 0, 0); P.pose(POSES.phone); P.g.updateMatrixWorld(true); const p = new THREE.Vector3(); phone.getWorldPosition(p);
    const r = P.g.rotation.y; const d = mix(3.0, 2.8, ease(lt / 2)); cam(v3(p.x + Math.sin(r) * d + 0.2, p.y + 0.3, p.z + Math.cos(r) * d), v3(p.x, p.y + 0.02, p.z), 38); drawScreen(sh.screen || { kind: "text" }, lt / Math.max(0.8, sh.end - sh.t)); },
};
// the snap-a-page beat: the snapper at the desk, the phone's camera on the page, the shutter on "picture", reels on "reels", the quiz on "quizzes"
const LIX = (li, re) => { const L = LN.find((l) => l.i === li); const i = L.words.findIndex((w) => re.test(w.text.toLowerCase())); return i < 0 ? null : L.words[i]; };
function snapShot(sh, t, lt) { const L = LN.find((l) => l.i === sh.li); const SET = getSet("bedroom"); const s = SET.s; const P = actor(SPEC.snapper || Object.keys(SPEC.cast)[0]);
  const pic = LIX(sh.li, /^pic|^photo|^snap/)?.start ?? L.start + 1.2, reel = LIX(sh.li, /^reel/)?.start ?? pic + 1.2, quiz = LIX(sh.li, /^quiz/)?.start ?? reel + 0.8;
  sit(P, true); put(P, s, 0, -0.25, 0); P.g.position.y = -0.42; P.setFace(t > reel ? "happy" : "determined"); s.add(phone); phone.position.set(0.05, 2.2, 0.95); phone.rotation.set(-0.15, 0, 0); P.pose(POSES.phone); P.head.rotation.x = 0.15;
  const SN = pic + 0.12; if (t < SN + 0.1) drawCamera(t > SN ? clamp((t - SN) / 0.08) : 0); else if (t < reel - 0.05) { drawReels(0); const { g } = phoneTex.userData; g.fillStyle = `rgba(255,255,255,${clamp(1 - (t - SN - 0.1) / 0.2)})`; g.fillRect(0, 0, 360, 740); phoneTex.needsUpdate = true; }
  else if (t < quiz - 0.05) drawReels(clamp((t - reel) / Math.max(0.4, quiz - reel))); else drawQuiz(clamp((t - quiz + 0.2) / 0.55));
  const k = ease(clamp((t - (SN - 0.3)) / 0.6)); drift(k, v3(0.6, 3.1, 5.4), v3(-0.35, 2.55, 4.05), v3(0.05, 2.4, 0.9), v3(0.05, 2.25, 0.95), 40); clearView(P); return s; }

// ---------------- overlay: captions, tags, name tags, the poll ----------------
const ov = document.getElementById("ov"), glc = document.getElementById("gl");
const STROKE = "-webkit-text-stroke:12px #000;paint-order:stroke fill;text-shadow:0 5px 0 #000";
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9'\-]/g, "").replace(/'s$/, "");
const KEY = new Set([...(SPEC.key || []).map(norm), ...Object.values(SPEC.cast).map((c) => norm(c.name || "")), "unspool", "picture", "reels", "quizzes", "notes"].filter(Boolean));
const CHUNKS = []; LN.filter((L) => !(SPEC.prev && L.i === 0)).forEach((L) => { let cur = null; L.words.forEach((w) => { const txt = w.text.toUpperCase();
  if (cur && cur.w.length === 1 && !/[.,?!:;—]$/.test(cur.w[0].text) && (cur.w[0].text + txt).length <= 11) cur.w.push(w); else { cur = { w: [w], start: w.start, L }; CHUNKS.push(cur); } }); CHUNKS[CHUNKS.length - 1].lineEnd = L.end; });
CHUNKS.forEach((c, i) => { c.end = c.lineEnd ? c.lineEnd + 0.15 : Math.min(CHUNKS[i + 1].start, c.w[c.w.length - 1].end + 0.6); });
const capHtml = (t, sh) => { if (sh.type === "poll") return ""; if (t < CHUNKS[0].start) t = CHUNKS[0].start + 0.1; const c = CHUNKS.find((c, i) => t >= c.start - 0.03 && t < (CHUNKS[i + 1] ? Math.min(CHUNKS[i + 1].start - 0.03, c.end) : c.end)); if (!c) return "";
  const k = clamp((t - c.start + 0.03) / 0.1); const top = sh.capTop ?? (sh.type === "phone" || sh.type === "snap" ? 1050 : sh.type === "board" ? 1010 : 840); const isChar = c.L.who !== "n";
  const toks = c.w.map((w) => { const txt = w.text.toUpperCase().replace(/'/g, "’"); return KEY.has(norm(w.text)) ? `<span style="color:#ffd23f">${txt}</span>` : txt; });
  return `<div style="position:absolute;left:44px;right:44px;top:${top}px;text-align:center;transform:scale(${0.78 + 0.22 * outBack(k)})"><span style="color:${isChar ? "#9fe7ff" : "#fff"};font:800 76px/1.08 Arc;${STROKE}">${toks.join(" ")}</span></div>`; };
const tag = (txt, k, bg = "#ffd23f", fg = "#111", top = 150, fs = 34) => `<div style="position:absolute;left:50px;right:50px;top:${top}px;text-align:center"><span style="background:${bg};color:${fg};font:800 ${fs}px/1.2 Arc;padding:8px 18px;border-radius:10px;opacity:${clamp(k * 4)};display:inline-block;transform:scale(${0.6 + 0.4 * outBack(k)})">${txt}</span></div>`;
const toScreen = (obj, dy = 0) => { const p = new THREE.Vector3(); obj.getWorldPosition(p); p.y += dy; p.project(camera); return [Math.round((p.x + 1) / 2 * 720), Math.round((1 - p.y) / 2 * 1280)]; };
const nameTag = (P, txt, k) => { const [x, y] = toScreen(P.face, 1.0); const hw2 = Math.min(300, txt.length * 10 + 30); if (y < -100 || y > 1400) return "";
  return `<div style="position:absolute;left:${Math.min(680 - hw2, Math.max(40 + hw2, x))}px;top:${Math.max(285, Math.min(780, y))}px;transform:translate(-50%,-100%) scale(${0.5 + 0.5 * outBack(k)});opacity:${clamp(k * 3)}"><span style="display:inline-block;white-space:nowrap;background:${P.look.tagcol || "#111"};color:#fff;font:800 30px Arc;padding:7px 16px;border-radius:12px;border:3px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,.4)">${txt}</span></div>`; };
const row = (L, txt, col, k) => `<div style="display:flex;align-items:center;gap:22px;margin:0 0 26px;background:#fff;border-radius:22px;padding:18px 22px;box-shadow:0 10px 26px rgba(0,0,0,.45);opacity:${clamp(k * 3)};transform:translateX(${(1 - outBack(k)) * -60}px)"><span style="flex:none;width:84px;height:84px;border-radius:18px;background:${col};color:#fff;font:800 56px/84px Arc;text-align:center">${L}</span><span style="font:800 40px/1.12 Arc;color:#111">${txt}</span></div>`;
let LASTSCENE = null;

window.renderAt = (t) => {
  if (SPEC.prev && t < OPEN) { const sh = SHOTS[0]; resetAll(); phone.removeFromParent(); let scene;     // the PREVIOUSLY card over the first shot, blurred
    if (sh.type === "snap") scene = snapShot(sh, sh.t + 0.6, 0.6); else { const st = stage(sh, 0.6); (CAM[sh.type] || CAM.two)(sh, 0.6, st); scene = st.s; }   // a settled frame (faces turned to camera)
    scene.traverse((o) => { if (o.userData.board) o.visible = false; });              // no board text behind the card text
    camera.setViewOffset(720, 1280, 0, -300, 720, 1280);                              // the shot drops 300 px so faces sit below the card, not under it
    glc.style.filter = "contrast(1.08) saturate(1.12) brightness(.85)"; renderer.render(scene, camera); camera.clearViewOffset(); scene.traverse((o) => { if (o.userData.board) o.visible = true; });     // the owner, 2026-12-09: the card sits over the actual first frame, clearly visible
    ov.innerHTML = prevCard(t, OPEN, SPEC.prev) + `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.42) 100%)"></div>`; return; }
  let sh = SHOTS[0]; for (const s of SHOTS) if (t >= s.t) sh = s; const lt = t - sh.t;
  resetAll(); phone.removeFromParent(); let scene;
  if (sh.type === "poll") { const prev = SHOTS[sh.idx - 1]; const plt = Math.min(prev.end - prev.t, 2.5); if (prev.type === "snap") scene = snapShot(prev, prev.end, plt); else { const st = stage(prev, plt); (CAM[prev.type] || CAM.two)(prev, plt, st); scene = st.s; } }
  else if (sh.type === "snap") scene = snapShot(sh, t, lt);
  else { const st = stage(sh, lt); (CAM[sh.type] || CAM.two)(sh, lt, st); scene = st.s;
    const L = LN.find((l) => t >= l.start && t <= l.end); if (L && L.who !== "n") { const P = CASTP[L.who]; const w = L.words.find((w) => t >= w.start && t <= w.end - 0.03); if (P && P.g.parent && w && Math.floor((t - w.start) * 11) % 2 === 0) P.talk(); } }
  glc.style.filter = sh.type === "poll" ? "blur(9px) brightness(.4) saturate(.5)" : sh.red ? "contrast(1.18) saturate(.9) sepia(.15) hue-rotate(-10deg)" : "contrast(1.08) saturate(1.12)";
  renderer.render(scene, camera);
  let h = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.42) 100%)"></div>`;
  if (sh.red) h += `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 35%,rgba(140,0,0,.45) 100%)"></div>`;
  if ((sh.flash || sh.hit) && lt < 0.16 && t > 0.3) h += `<div style="position:absolute;inset:0;background:#fff;opacity:${(sh.flash ? 0.6 : 0.3) * (1 - lt / 0.16)}"></div>`;
  if (sh.tag) h += tag(sh.tag, t < 0.3 ? 1 : lt / 0.15, sh.tagbg || "#ffd23f", sh.tagfg || "#111", 150, sh.tagfs || 36);
  if (sh.names && sh.type !== "phone" && sh.type !== "board") Object.entries(sh.names).forEach(([k, txt]) => { const P = CASTP[k]; if (P && P.g.parent) h += nameTag(P, txt, t < 0.3 ? 1 : (lt - 0.15) / 0.2); });
  if (sh.type === "snap") { const a = clamp(lt / 0.2); h += `<div style="position:absolute;left:0;right:0;top:110px;text-align:center;opacity:${a}"><span style="display:inline-block;background:#b6f24a;color:#08110e;font:800 54px Arc;padding:6px 28px;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.45)">unspool.cc</span></div>
      <div style="position:absolute;left:0;right:0;top:206px;text-align:center;opacity:${a};color:#fff;font:800 40px Arc;-webkit-text-stroke:7px #000;paint-order:stroke fill">take a picture → reels + quizzes</div>`; if (sh.tag2 || SPEC.snap_tag) h += tag(sh.tag2 || SPEC.snap_tag, (lt - 0.1) / 0.15, "#1b1f3a", "#fff", 285, 28); }
  h += capHtml(t, sh);
  if (sh.type === "poll") { const k = (d) => clamp((lt - d) / 0.25); const q = SPEC.poll.q || ["WHAT WOULD", "YOU DO?"];
    h += `<div style="position:absolute;inset:0;background:rgba(8,10,16,${0.55 * clamp(lt / 0.2)})"></div>`; if (lt < 0.15) h += `<div style="position:absolute;inset:0;background:#fff;opacity:${0.75 * (1 - lt / 0.15)}"></div>`;
    h += `<div style="position:absolute;left:50px;right:50px;top:170px;text-align:center;transform:scale(${0.75 + 0.25 * outBack(k(0))});opacity:${clamp(k(0) * 3)}"><div style="color:#fff;font:800 76px/1.06 Arc;${STROKE}">${q[0]}</div><div style="color:#ffd23f;font:800 88px/1.1 Arc;${STROKE}">${q[1]}</div></div>`;
    h += `<div style="position:absolute;left:60px;right:60px;top:470px">${row("A", SPEC.poll.a, "#e6402e", k(0.3))}${row("B", SPEC.poll.b, "#2f6fd6", k(0.6))}</div>`;
    h += `<div style="position:absolute;left:0;right:0;top:880px;text-align:center;color:#fff;font:800 58px Arc;${STROKE};opacity:${clamp(k(1.0) * 3)};transform:scale(${0.7 + 0.3 * outBack(k(1.0))})">COMMENT <span style="color:#ffd23f">A</span> OR <span style="color:#ffd23f">B</span> 👇</div>`;
    h += `<div style="position:absolute;left:0;right:0;top:1040px;text-align:center;opacity:${clamp(k(1.3) * 3)}"><span style="display:inline-block;background:#b6f24a;color:#08110e;font:800 40px Arc;padding:6px 24px;border-radius:14px">unspool.cc</span></div>`; }
  ov.innerHTML = h;
};
setTimeout(() => (window.ready = true), 30);
