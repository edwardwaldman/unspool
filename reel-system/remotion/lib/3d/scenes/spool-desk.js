// The real-3D world of forty-pages (the Spool explainer ad, 2026-12-14): a walnut desk at night under a desk lamp, a
// clipped 40-page printout ("Statistics · Chapter 5 · Sampling") with a highlighter, a pen and a mug beside it, and a
// phone lying on the desk playing a real Unspool reel. On "ten" ten reel cards (stills of the real reels of that chapter)
// rise out of the phone's screen and fan out in an arc. Every object is a mesh; data (camera keys, events) come from
// output/forty-pages/world3d.json (make-shots.py). Units: millimetres, desk top at y = 0.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { evAt, clamp, ease } from "../rig.js";
import { canvasTex, rnd } from "../materials.js";
import { phone, paperPage, desk, shadowed } from "../parts.js";

const LIME = "#d3f05a";
const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

export async function build({ S, M, W }) {
  const scene = S.scene, ev = W.ev;
  const q = (T, n, d = 0) => evAt(T, ev, n, d);
  scene.background = new THREE.Color("#050605");
  scene.fog = new THREE.Fog("#050605", 900, 2200);
  scene.add(desk());
  const UI = "/reel-system/output/forty-pages/assets/ui/";
  const imgs = await Promise.all(W.cards.map((f) => loadImg(UI + f)));
  const screenImg = await loadImg(UI + W.screen);

  // ---------------------------------------------------------------- the 40-page printout, clipped
  const PW = 150, PH = 194, STACK = 9;          // 40 sheets of 80 gsm plus curl: ~9 mm
  const stack = new THREE.Group(); stack.rotation.y = -0.16; scene.add(stack);
  const edgeTex = canvasTex(64, 512, (c, w, h) => { c.fillStyle = "#ECE8DD"; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = i % 2 ? "#D9D4C6" : "#F6F3EA"; c.fillRect(0, (i / 40) * h, w, h / 80 + rnd(i) * 3); } });
  edgeTex.rotation = Math.PI / 2; edgeTex.center.set(0.5, 0.5);
  const edge = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.95 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(PW, STACK, PH), [edge, edge, M.paper, M.paper, edge, edge]);
  block.position.y = STACK / 2; stack.add(shadowed(block));
  // slightly fanned sheets under the top one, so the edge reads as loose pages
  for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(PW, 0.25, PH), M.paper); s.position.set(rnd(k) * 3 - 1.5, STACK - 1.2 + k * 0.3, rnd(k + 9) * 3 - 1.5); s.rotation.y = (rnd(k + 3) - 0.5) * 0.03; stack.add(shadowed(s)); }
  const top = paperPage(M, { w: PW, h: PH, curl: 1.5, draw: (c, Wd, H) => {
    const s = Wd / 150;
    c.fillStyle = "#6A7A72"; c.font = `600 ${3.4 * s}px Inter`; c.fillText("STATISTICS  ·  CHAPTER 5", 14 * s, 24 * s);
    c.fillStyle = "#16201B"; c.font = `700 ${11 * s}px 'Source Serif 4'`; c.fillText("Sampling", 14 * s, 42 * s);
    c.fillStyle = "#8A968F"; c.font = `400 ${3.2 * s}px Inter`; c.fillText("pp. 112–151", 118 * s, 24 * s);
    c.fillStyle = "#2B3530"; c.font = `400 ${3.6 * s}px 'Source Serif 4'`;
    const body = "A population is every person or thing you want to learn about. A sample is the part you actually measure. Because measuring everyone is rarely possible, we use a sample to estimate a value for the whole population. A number that describes a sample is a statistic; the matching number for the population is a parameter. Random sampling gives every member the same chance of being chosen, which keeps the estimate fair. Bias enters when some members are more likely to be picked than others, as in convenience or voluntary-response samples. Stratified sampling splits the population into groups first, then samples within each group. Cluster sampling picks whole groups at random and measures everyone inside them. Systematic sampling takes every k-th member from a list.";
    let x = 14 * s, y = 56 * s; const lh = 5.6 * s, maxW = 122 * s;
    for (let rep = 0; rep < 3; rep++) for (const w of body.split(" ")) { const ww = c.measureText(w + " ").width; if (x + ww > 14 * s + maxW) { x = 14 * s; y += lh; } if (y < 186 * s) c.fillText(w, x, y); x += ww; }
    c.fillStyle = "#8A968F"; c.font = `400 ${3 * s}px Inter`; c.fillText("1 / 40", 68 * s, 190 * s);
  } });
  top.mesh.rotation.x = -Math.PI / 2; top.mesh.position.y = STACK + 0.6; stack.add(top.mesh);
  // a black binder clip on the top edge
  const clip = new THREE.Group(); clip.position.set(0, STACK / 2, -PH / 2 + 4); stack.add(clip);
  const clipBody = new THREE.Mesh(new THREE.BoxGeometry(32, STACK + 4, 12), M.black); clipBody.position.z = 2; clip.add(clipBody);
  for (const sgn of [-1, 1]) { const arm = new THREE.Mesh(new THREE.TorusGeometry(10, 0.9, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: "#8a8f96", metalness: 0.9, roughness: 0.45 })); arm.position.set(sgn * 9, STACK / 2 + 2, -4); arm.rotation.set(-0.9, Math.PI / 2, 0); clip.add(arm); }
  shadowed(clip);

  // ---------------------------------------------------------------- props: highlighter, pen, mug
  const hl = new THREE.Group(); hl.position.set(-118, 7, 40); hl.rotation.y = 0.5; scene.add(hl);
  const hlMat = new THREE.MeshPhysicalMaterial({ color: "#F2E33A", roughness: 0.35, clearcoat: 0.6 });
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 110, 6), hlMat); hb.rotation.z = Math.PI / 2; hl.add(hb);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 34, 6), new THREE.MeshPhysicalMaterial({ color: "#C9B81E", roughness: 0.3, clearcoat: 0.6 })); cap.rotation.z = Math.PI / 2; cap.position.x = 64; hl.add(cap);
  shadowed(hl);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 140, 16), new THREE.MeshPhysicalMaterial({ color: "#1F3A8F", roughness: 0.3, clearcoat: 1 }));
  pen.rotation.set(0, -0.3, Math.PI / 2); pen.position.set(-90, 4, 120); scene.add(shadowed(pen));
  const mug = new THREE.Group(); mug.position.set(-150, 0, -150); scene.add(mug);
  const ceramic = new THREE.MeshPhysicalMaterial({ color: "#1d3a2e", roughness: 0.25, clearcoat: 0.8 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(42, 38, 96, 40, 1, true), ceramic); cup.position.y = 48; mug.add(cup);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(40, 40), new THREE.MeshStandardMaterial({ color: "#2a160b", roughness: 0.15 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 86; mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(22, 6, 12, 32, Math.PI * 1.2), ceramic); handle.position.set(44, 50, 0); handle.rotation.z = -Math.PI * 0.6; mug.add(handle);
  shadowed(mug);

  // ---------------------------------------------------------------- the desk lamp and its warm pool
  const lamp = new THREE.Group(); lamp.position.set(-120, 0, -330); scene.add(lamp);
  const lampMat = new THREE.MeshPhysicalMaterial({ color: "#1b1c1e", roughness: 0.4, metalness: 0.6, clearcoat: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(60, 66, 14, 48), lampMat); base.position.y = 7; lamp.add(base);
  const a1 = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 300, 16), lampMat); a1.position.set(-40, 150, 30); a1.rotation.z = 0.3; lamp.add(a1);
  const a2 = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 240, 16), lampMat); a2.position.set(-120, 300, 110); a2.rotation.set(0.6, 0, 1.0); lamp.add(a2);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(70, 110, 40, 1, true), new THREE.MeshPhysicalMaterial({ color: "#14301f", roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide })); shade.position.set(-200, 330, 190); shade.rotation.set(0.5, 0, 0.6); lamp.add(shade);
  const bulbMat = new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#ffe2a8", emissiveIntensity: 3 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 16), bulbMat); bulb.position.set(-212, 300, 205); lamp.add(bulb);
  shadowed(lamp);
  const spot = new THREE.SpotLight("#ffd9a0", 9e5, 1400, 0.75, 0.6, 2); spot.position.set(-260, 320, -120); spot.target.position.set(20, 0, 40);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; scene.add(spot, spot.target);

  // ---------------------------------------------------------------- the phone playing a real reel, and the ten reel cards
  const PH0 = W.phone;                            // { pos, rotY }
  const ph = phone(M); ph.group.position.set(...PH0.pos); ph.group.rotation.y = PH0.rotY; scene.add(ph.group);
  const drawScreen = (img) => { const c = ph.screen.image.getContext("2d"); c.fillStyle = "#0b0f0d"; c.fillRect(0, 0, 720, 1480); if (img) c.drawImage(img, 0, 60, 720, 720 * img.height / img.width); ph.screen.needsUpdate = true; };
  ph.screen.rotation = W.screenRot ?? 0; ph.screen.needsUpdate = true;
  drawScreen(screenImg);
  ph.glass.emissiveIntensity = 0.9;
  const screenGlow = new THREE.PointLight("#c9f070", 0, 420, 2); screenGlow.position.set(PH0.pos[0], 14, PH0.pos[2] + 170); scene.add(screenGlow);

  const cards = imgs.map((img, i) => {
    const tex = canvasTex(360, 780, (c, w, h) => { c.fillStyle = "#0b0f0d"; c.fillRect(0, 0, w, h); if (img) c.drawImage(img, 0, 0, w, w * img.height / img.width); });
    const face = new THREE.MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: 0.45, roughness: 0.35, clearcoat: 0.4 });
    const rim = new THREE.MeshPhysicalMaterial({ color: "#2b2e32", metalness: 0.8, roughness: 0.3 });
    const m = new THREE.Mesh(new RoundedBoxGeometry(54, 117, 2.4, 3, 1.1), [rim, rim, rim, rim, face, rim]);
    m.castShadow = true; m.visible = false; scene.add(m);
    return m;
  });
  const fanCentre = new THREE.Vector3(...W.fan.centre);

  return {
    keyDir: [-0.4, 0.9, 0.5], rimDir: [0.5, 0.5, -0.9],
    bloom: (T) => 0.15,
    update(T) {
      // night mood: the lamp is the key; on "scroll" the lamp goes off and only the phone lights the room
      const lampOn = 1 - q(T, "lampOff");
      S.key.intensity = 0.35 + 0.5 * lampOn; S.rim.intensity = 0.9; S.fill.intensity = 0.12;
      spot.intensity = 9e5 * lampOn; bulbMat.emissiveIntensity = 3 * lampOn + 0.05;
      ph.glass.emissiveIntensity = 0.9 + 0.25 * q(T, "glow");
      screenGlow.intensity = 2.5e3 * (0.3 + q(T, "glow"));
      // the ten cards rise out of the screen and fan into an arc ("fan"), or settle above the stack ("fan2")
      const f1 = q(T, "fan"), f2 = q(T, "fan2");
      const src = new THREE.Vector3(PH0.pos[0], 9, PH0.pos[2]);
      cards.forEach((m, i) => {
        const n = cards.length, u = (i - (n - 1) / 2) / ((n - 1) / 2);            // -1 .. 1
        const k = clamp(ease(clamp((f1 - i * 0.04) / 0.6))), k2 = clamp(ease(clamp((f2 - i * 0.04) / 0.6)));
        const kk = Math.max(k, k2); m.visible = kk > 0.01;
        if (!m.visible) return;
        const C = k2 > k ? new THREE.Vector3(...W.fan.centre2) : fanCentre;
        const arcX = C.x + u * W.fan.spread, arcY = C.y + (1 - u * u) * 26, arcZ = C.z - (1 - u * u) * 30;
        m.position.set(src.x + (arcX - src.x) * kk, src.y + (arcY - src.y) * kk, src.z + (arcZ - src.z) * kk);
        // flat in the screen -> upright, turned toward the arc's centre, with a little float
        m.rotation.set(-Math.PI / 2 * (1 - kk), -u * 0.45 * kk + W.fan.yaw * kk, 0);
        m.position.y += Math.sin(T * 2 + i) * 2 * kk;
        m.scale.setScalar(0.45 + 0.55 * kk);
      });
    },
  };
}
