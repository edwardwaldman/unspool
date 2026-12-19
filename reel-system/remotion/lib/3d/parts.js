// Reusable real-3D parts (rules/visuals.md "Real 3D for objects", 2026-12-13): every physical hero object is a mesh with
// thickness, bevels and PBR materials, lit by real lights. Units: mm, y up, a part's front faces +z. Dimensions in spec.js.
// Our own models, built in code from the specifications and the references listed in each video's refs.md.
//   usbAReceptacle  USB Standard-A receptacle: steel shell with flared mouth and retention tabs, the insert tongue, the
//                   four USB 2.0 spring contacts and (ss) the five SuperSpeed contacts at their spec positions, contact
//                   tails, shell legs. Optional cutX: build only x >= cutX (a real section for cutaways).
//   usbAPlug        USB Standard-A plug (USB 2.0 or 3.0): shell with latch windows, insert, contacts (VBUS/GND longer),
//                   the SuperSpeed spring beams (ss), overmould with grip ribs, strain relief.
//   cableTube       the cable's jacket along a curve; cableEnd: the stripped end (jacket, braid, foil-wrapped pairs with
//                   drain wires, insulated conductors, stranded copper cores, filler)
//   board           a PCB: FR4 core with glass-fibre edge, solder mask over copper (bump), silkscreen, ENIG pads, vias,
//                   ribbons for traces that light up; smd0402 / qfn / crystal / sot23 parts
//   laptopBase      a generic aluminium laptop base seen from its side: machined port cut-outs with chamfers, ports,
//                   vents, keyboard, lid, rubber feet; x-ray fade of shell parts
//   phone, swatchCard, paperPage, desk
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { USBA, CABLE, LAPTOP } from "./spec.js";
import { glowable, canvasTex, rnd, walnutTextures, fade } from "./materials.js";

export const shadowed = (o, cast = true, recv = true) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; };
// a box from its x/y/z extents ([a, b] each); r > 0: rounded edges
export function boxX(mat, [x0, x1], [y0, y1], [z0, z1], parent, r = 0) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  if (w <= 1e-4 || h <= 1e-4 || d <= 1e-4) return null;
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const cutRange = (a, b, cut) => (cut == null ? [a, b] : [Math.max(a, cut), b]);

// a bent sheet-metal strip: profile [[z, y], ...] (its centre line), thickness t, width w along x centred at x
export function strip(mat, prof, t, w, x, parent) {
  const top = [], bot = [];
  for (let i = 0; i < prof.length; i++) {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)];
    let nz = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nz, ny) || 1; nz /= L; ny /= L;
    top.push([prof[i][0] + nz * t / 2, prof[i][1] + ny * t / 2]); bot.push([prof[i][0] - nz * t / 2, prof[i][1] - ny * t / 2]);
  }
  const s = new THREE.Shape();
  s.moveTo(top[0][0], top[0][1]); top.slice(1).forEach((p) => s.lineTo(p[0], p[1]));
  bot.reverse().forEach((p) => s.lineTo(p[0], p[1])); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 4 });
  geo.rotateY(-Math.PI / 2); geo.translate(x + w / 2, 0, 0);
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const smooth = (pts, n = 6) => new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(z, y, 0)), false, "centripetal").getPoints(pts.length * n).map((v) => [v.x, v.y]);

// ------------------------------------------------------------------------------------------------ USB-A receptacle
export function usbAReceptacle(M, { insert, ss = true, cutX = null, tails = true, legs = true, shellMat = null } = {}) {
  const g = new THREE.Group(), pins = {}, mats = {};
  const S = USBA, W = S.open.w, H = S.open.h, t = S.sheet, D = S.depth;
  const steel = shellMat || M.steel.clone();
  const shell = new THREE.Group(); g.add(shell);
  const X = (a, b) => cutRange(a, b, cutX);
  boxX(steel, X(-W / 2 - t, W / 2 + t), [H / 2, H / 2 + t], [-D, 0], shell);
  boxX(steel, X(-W / 2 - t, W / 2 + t), [-H / 2 - t, -H / 2], [-D, 0], shell);
  if (cutX == null || cutX < -W / 2) boxX(steel, [-W / 2 - t, -W / 2], [-H / 2, H / 2], [-D, 0], shell);
  boxX(steel, [W / 2, W / 2 + t], [-H / 2, H / 2], [-D, 0], shell);
  boxX(steel, X(-W / 2 - t, W / 2 + t), [-H / 2 - t, H / 2 + t], [-D - t, -D], shell);
  // flared mouth: four short plates bent outward 35 degrees (what the bright rim of a real port is)
  const flare = (len, along, pos, rot) => { const [a, b] = X(-len / 2, len / 2); if (b - a < 0.05) return; const m = boxX(steel, along === "x" ? [a, b] : [-0.15, 0.15], along === "x" ? [-0.15, 0.15] : [-len / 2, len / 2], [-0.4, 0.4], shell); m.position.set(...pos); m.rotation.set(...rot); if (along === "x") m.position.x = (a + b) / 2; };
  flare(W + 2 * t, "x", [0, H / 2 + t + 0.22, 0.25], [-0.6, 0, 0]);
  flare(W + 2 * t, "x", [0, -H / 2 - t - 0.22, 0.25], [0.6, 0, 0]);
  if (cutX == null) flare(H + 2 * t, "y", [-W / 2 - t - 0.22, 0, 0.25], [0, 0.6, 0]);
  flare(H + 2 * t, "y", [W / 2 + t + 0.22, 0, 0.25], [0, -0.6, 0]);
  // retention tabs pressed into the cavity from the top and bottom walls, plus their cut slits (dark)
  for (const tx of S.tabs) for (const sgn of [1, -1]) {
    if (cutX != null && tx < cutX) continue;
    const tab = boxX(steel, [tx - 0.8, tx + 0.8], [-0.15, 0.15], [-2.4, 0], shell); tab.position.y = sgn * (H / 2 - 0.25); tab.position.z = -2.6; tab.rotation.x = sgn * 0.22;
  }
  // the tongue (insert), rounded front edge, with a slot per contact on its underside
  const T = S.tongue, yb = T.y - T.t / 2;
  boxX(insert, X(-T.w / 2, T.w / 2), [yb, T.y + T.t / 2], [T.back, T.front], g, 0.22);
  const slot = insert.clone(); slot.color = new THREE.Color(insert.color).multiplyScalar(0.45);
  // USB 2.0 springs: anchored in the tongue at the back, bowed down toward the plug, tip tucked back up
  for (const p of [1, 2, 3, 4]) {
    const x = S.usb2X[p]; if (cutX != null && x + S.usb2W / 2 < cutX) continue;
    const z0 = S.usb2Z[0], z1 = S.usb2Z[1];
    const prof = smooth([[z0 - 2.4, yb + 0.12], [z0, yb - 0.05], [z0 + 2.2, yb - 0.32], [z1 - 0.7, yb - 0.62], [z1 - 0.15, yb - 0.38], [z1, yb - 0.08]]);
    const m = glowable(M.gold, "#FFE2A6"); mats[p] = m;
    pins[p] = strip(m, prof, 0.2, S.usb2W, x, g);
    boxX(slot, [x - S.usb2W / 2 - 0.12, x + S.usb2W / 2 + 0.12], [yb - 0.01, yb + 0.25], [z0 - 0.4, z1 + 0.5], g);
  }
  if (ss) for (const p of [9, 8, 7, 6, 5]) {
    const x = S.ssX[p]; if (cutX != null && x + S.ssW / 2 < cutX) continue;
    const m = glowable(M.gold, "#7CC4FF"); mats[p] = m;
    pins[p] = boxX(m, [x - S.ssW / 2, x + S.ssW / 2], [yb - 0.1, yb + 0.02], [S.ssZ[0], S.ssZ[1]], g, 0.04);
    boxX(slot, [x - S.ssW / 2 - 0.1, x + S.ssW / 2 + 0.1], [yb - 0.01, yb + 0.12], [S.ssZ[0] - 0.3, S.ssZ[1] + 0.3], g);
  }
  // contact tails out of the back wall, bent down to the board; shell legs
  const yBoard = -H / 2 - t - 1.2;
  if (tails) {
    const row = (xs, z, ids) => xs.forEach((x, k) => {
      if (cutX != null && x < cutX) return;
      const m = mats[ids[k]] || M.gold;
      strip(m, smooth([[S.tongue.back + 0.5, yb + 0.6], [z + 0.8, yb + 0.6], [z, yb + 0.1], [z, yBoard]], 3), 0.25, 0.5, x, g);
    });
    row([1, 2, 3, 4].map((p) => S.usb2X[p]), -D - 1.3, [1, 2, 3, 4]);
    if (ss) row([9, 8, 7, 6, 5].map((p) => S.ssX[p]), -D - 3.2, [9, 8, 7, 6, 5]);
  }
  if (legs) for (const sx of [-1, 1]) for (const z of [-3.2, -10.8]) {
    if (cutX != null && sx < 0) continue;
    boxX(steel, [sx * (W / 2 + t) - 0.15, sx * (W / 2 + t) + 0.15], [yBoard - 0.6, -H / 2], [z - 0.6, z + 0.6], shell);
  }
  shadowed(g);
  return { group: g, pins, mats, shell, shellMat: steel, slotMat: slot, yBoard };
}
// world position (receptacle-local) of a contact's visible face, for labels and lights
export function pinPoint(p) {
  const S = USBA, yb = S.tongue.y - S.tongue.t / 2;
  if (p <= 4) return [S.usb2X[p], yb - 0.6, S.usb2Z[1] - 0.7];
  return [S.ssX[p], yb - 0.1, (S.ssZ[0] + S.ssZ[1]) / 2];
}

// ------------------------------------------------------------------------------------------------ USB-A plug
// tip at z = 0, pointing -z (into a receptacle at the origin), body toward +z
export function usbAPlug(M, { insert, ss = false, cutX = null, body = true, bodyMat = null, len = USBA.plug.len } = {}) {
  const g = new THREE.Group(), pins = {}, mats = {};
  const P = USBA.plug, W = P.w, H = P.h, t = 0.3;
  const steel = M.steel.clone();
  const X = (a, b) => cutRange(a, b, cutX);
  // shell with two latch windows top and bottom
  for (const [y0, y1] of [[H / 2 - t, H / 2], [-H / 2, -H / 2 + t]]) {
    for (const [a, b] of [[-W / 2, -3.6], [-2.0, 2.0], [3.6, W / 2]]) boxX(steel, X(a, b), [y0, y1], [0, len], g);
    for (const [a, b] of [[-3.6, -2.0], [2.0, 3.6]]) { boxX(steel, X(a, b), [y0, y1], [0, 2.2], g); boxX(steel, X(a, b), [y0, y1], [4.6, len], g); }
  }
  if (cutX == null) boxX(steel, [-W / 2, -W / 2 + t], [-H / 2, H / 2], [0, len], g);
  boxX(steel, [W / 2 - t, W / 2], [-H / 2, H / 2], [0, len], g);
  // insert in the lower half; contacts on its top face (they face the receptacle tongue's underside)
  const y0 = -H / 2 + t, yi = y0 + P.insertH;
  boxX(insert, X(-W / 2 + t, W / 2 - t), [y0, yi], [0.25, len], g, 0.12);
  for (const p of [1, 2, 3, 4]) {
    const x = USBA.usb2X[p]; if (cutX != null && x + 0.5 < cutX) continue;
    const m = glowable(M.gold, "#FFE2A6"); mats[p] = m;
    const zf = p === 1 || p === 4 ? 0.7 : 1.6;     // VBUS and GND are longer: they mate first
    pins[p] = boxX(m, [x - 0.5, x + 0.5], [yi - 0.06, yi + 0.04], [zf, 8.6], g, 0.03);
  }
  if (ss) for (const p of [9, 8, 7, 6, 5]) {        // SuperSpeed spring beams at the back of the plug
    const x = USBA.ssX[p]; if (cutX != null && x + 0.4 < cutX) continue;
    const m = glowable(M.gold, "#7CC4FF"); mats[p] = m;
    pins[p] = strip(m, smooth([[9.6, yi - 0.02], [8.4, yi + 0.18], [7.6, yi + 0.42], [7.1, yi + 0.3]]), 0.15, 0.62, x, g);
  }
  if (body) {
    const om = bodyMat || M.jacket;
    boxX(om, X(-8, 8), [-4.2, 4.2], [len - 0.8, len + 21], g, 1.6);
    for (let k = 0; k < 7; k++) boxX(M.rubber, X(-8.05, 8.05), [-4.25, 4.25], [len + 9 + k * 1.6, len + 9.5 + k * 1.6], g, 0.3);
    if (cutX == null) {
      const sr = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 7, 24), om); sr.rotation.x = Math.PI / 2; sr.position.z = len + 24; g.add(sr);
    }
  }
  shadowed(g);
  return { group: g, pins, mats, steel };
}

// ------------------------------------------------------------------------------------------------ cable
export function cableTube(mat, pts, r = CABLE.od / 2, seg = 200) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 20, false), mat);
  m.castShadow = m.receiveShadow = true; m.userData.curve = curve; return m;
}
// the stripped cut end, axis along +z from z = 0 (where the jacket stops). Returns glowable materials by id.
export function cableEnd(M, { scale = 1 } = {}) {
  const g = new THREE.Group(), mats = {};
  const C = CABLE, R = C.od / 2;
  const cyl = (r, len, mat, x, y, z0, seg = 24) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z0 + len / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // jacket ring end face (a short open tube, real wall thickness)
  const jk = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(R - C.jacket, -4), new THREE.Vector2(R - C.jacket, 0), new THREE.Vector2(R, 0), new THREE.Vector2(R, -4)], 48), M.jacket);
  jk.rotation.x = Math.PI / 2; jk.castShadow = jk.receiveShadow = true; g.add(jk);
  // braid: woven strands as a ring of tiny tinned-copper wires, combed back a little past the jacket
  const braidR = R - C.jacket - C.braid / 2, N = 96;
  const bGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.9, 5); bGeo.rotateX(Math.PI / 2);
  const braid = new THREE.InstancedMesh(bGeo, M.tin, N * 2); const o = new THREE.Object3D();
  for (let i = 0; i < N * 2; i++) { const a = (i / N) * Math.PI + (i % 2) * 0.03; const rr = braidR + (i % 2 ? 0.08 : -0.04); o.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.35 + rnd(i) * 0.25); o.rotation.set((rnd(i + 3) - 0.5) * 0.3, (rnd(i + 5) - 0.5) * 0.3, 0); o.updateMatrix(); braid.setMatrixAt(i, o.matrix); }
  braid.castShadow = true; g.add(braid);
  // aluminium-polyester foil under the braid (wrap), cut back
  const foilWrap = cyl(braidR - 0.12, 0.5, M.tin, 0, 0, 0, 48);
  // filler (white polypropylene threads) between the conductors
  const fill = new THREE.MeshStandardMaterial({ color: "#E9E4D6", roughness: 0.95 });
  const fGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.0, 4); fGeo.rotateX(Math.PI / 2);
  const fil = new THREE.InstancedMesh(fGeo, fill, 70);
  for (let i = 0; i < 70; i++) { const a = rnd(i) * Math.PI * 2, rr = Math.sqrt(rnd(i + 7)) * (braidR - 0.3); o.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.6 + rnd(i + 2) * 0.6); o.rotation.set((rnd(i + 3) - 0.5) * 0.8, (rnd(i + 4) - 0.5) * 0.8, 0); o.updateMatrix(); fil.setMatrixAt(i, o.matrix); }
  g.add(fil);
  const conductor = (w, x, y, z0) => {
    const ins = w.matOverride || new THREE.MeshPhysicalMaterial({ color: w.col, roughness: 0.35, clearcoat: 0.5 });
    const gm = glowable(ins, w.glow || "#FFFFFF"); mats[w.id] = gm;
    cyl(w.d / 2, 2.6, gm, x, y, z0 - 0.4);
    // seven-strand copper core sticking out of the insulation
    const cm = glowable(M.copper, w.glow || "#FFFFFF"); mats[w.id + "_core"] = cm;
    const sr = w.core / 6;
    for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2; cyl(sr * 1.05, 0.7, cm, x + (k ? Math.cos(a) * sr * 2 : 0), y + (k ? Math.sin(a) * sr * 2 : 0), z0 + 2.2, 8); }
  };
  for (const w of C.wires) conductor(w, w.x, w.y, 1.0);
  for (const p of C.pairs) {
    // the foil around each shielded pair, cut back shorter than the wires; the bare drain wire inside it
    const fm = glowable(M.tin, "#EAF2FF"); mats[p.id + "_foil"] = fm;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(p.foil / 2, p.foil / 2, 1.6, 40, 1, true), fm);
    shell.material.side = THREE.DoubleSide; shell.rotation.x = Math.PI / 2; shell.position.set(p.x, p.y, 0.6 + 0.8); g.add(shell);
    conductor({ ...p.a, d: p.d, core: p.core }, p.x - 0.33, p.y + 0.1, 1.9);
    conductor({ ...p.b, d: p.d, core: p.core }, p.x + 0.33, p.y + 0.1, 1.9);
    const dm = glowable(M.tin, "#E8ECF2"); mats[p.id + "_drain"] = dm;
    for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2; cyl(0.07, 3.0, dm, p.x + (k ? Math.cos(a) * 0.13 : 0), p.y - 0.42 + (k ? Math.sin(a) * 0.13 : 0), 0.6, 6); }
  }
  g.scale.setScalar(scale);
  return { group: g, mats, foilWrap };
}

// ------------------------------------------------------------------------------------------------ PCB
// rect [x0, x1] x [z0, z1] (top face at y = 0 of the group), ppm pixels per mm for the mask/silkscreen texture.
// draw(g, P) paints on the mask canvas: P(x, z) -> canvas px. bump: traces and pads raised under the mask.
export function board(M, { rect, thick = 1.0, ppm = 14, draw }) {
  const [x0, x1, z0, z1] = rect, w = x1 - x0, d = z1 - z0;
  const g = new THREE.Group();
  const P = (x, z) => [(x - x0) * ppm, (z - z0) * ppm];
  const W = Math.round(w * ppm), H = Math.round(d * ppm);
  const color = canvasTex(W, H, (c) => draw(c, P, ppm, false));
  const bump = canvasTex(W, H, (c) => draw(c, P, ppm, true), { srgb: false });
  const mask = new THREE.MeshPhysicalMaterial({ map: color, bumpMap: bump, bumpScale: 1.2, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, metalness: 0 });
  const geo = new THREE.BoxGeometry(w, thick, d);
  // FR4 edge: glass-fibre weave layers in tan
  const edge = canvasTex(256, 32, (c, ww, hh) => { c.fillStyle = "#BBA676"; c.fillRect(0, 0, ww, hh); for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? "#A48F5F" : "#CFBC8C"; c.fillRect(0, k * hh / 6, ww, hh / 12); } c.fillStyle = "#1E5A2A"; c.fillRect(0, 0, ww, 3); c.fillRect(0, hh - 3, ww, 3); });
  const edgeM = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.8 });
  const bottom = new THREE.MeshStandardMaterial({ color: "#1C4A26", roughness: 0.6 });
  const mesh = new THREE.Mesh(geo, [edgeM, edgeM, mask, bottom, edgeM, edgeM]);
  mesh.position.set(x0 + w / 2, -thick / 2, z0 + d / 2); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  return { group: g, mask, color, P };
}
// instanced small parts on a board (top surface y = 0). items: [{x, z, rot}]
export function smdPassives(M, items, { size = [1.0, 0.5, 0.35], body = M.ceramic, cap = M.tin } = {}) {
  const [L, Wd, Hh] = size, g = new THREE.Group(), o = new THREE.Object3D();
  const bodyGeo = new RoundedBoxGeometry(L * 0.56, Hh, Wd, 1, 0.04), capGeo = new RoundedBoxGeometry(L * 0.24, Hh * 1.02, Wd * 1.02, 1, 0.05);
  const bi = new THREE.InstancedMesh(bodyGeo, body, items.length), ci = new THREE.InstancedMesh(capGeo, cap, items.length * 2);
  items.forEach((it, i) => {
    const b = it.body ? 1 : 0;
    o.position.set(it.x, Hh / 2, it.z); o.rotation.set(0, it.rot || 0, 0); o.updateMatrix(); bi.setMatrixAt(i, o.matrix);
    for (const s of [-1, 1]) { const dx = s * L * 0.38; o.position.set(it.x + Math.cos(it.rot || 0) * dx, Hh / 2, it.z - Math.sin(it.rot || 0) * dx); o.updateMatrix(); ci.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), o.matrix); }
  });
  bi.castShadow = ci.castShadow = true; bi.receiveShadow = ci.receiveShadow = true;
  g.add(bi, ci); return g;
}
// QFN package with pads on all four edges and an engraved-looking top marking (generic text only)
export function qfn(M, { size = 7, h = 0.85, pins = 12, lines = ["USB3 HC", "2648 A2", "TW 23"] } = {}) {
  const g = new THREE.Group();
  const top = canvasTex(512, 512, (c, w, hh) => {
    c.fillStyle = "#17191D"; c.fillRect(0, 0, w, hh);
    for (let k = 0; k < 2200; k++) { c.fillStyle = `rgba(255,255,255,${0.02 + rnd(k) * 0.03})`; c.fillRect(rnd(k + 1) * w, rnd(k + 2) * hh, 2, 2); }
    c.fillStyle = "#8D939C"; c.textAlign = "center"; c.font = "600 64px Inter"; lines.forEach((l, i) => c.fillText(l, w / 2, 200 + i * 86));
    c.beginPath(); c.arc(70, 70, 22, 0, 7); c.fillStyle = "#0B0C0E"; c.fill();
  });
  const body = new THREE.Mesh(new RoundedBoxGeometry(size, h, size, 1, 0.08), [M.silicon, M.silicon, new THREE.MeshPhysicalMaterial({ map: top, roughness: 0.6, clearcoat: 0.2 }), M.silicon, M.silicon, M.silicon]);
  body.position.y = h / 2; g.add(body);
  const pitch = (size - 1.4) / (pins - 1);
  const padGeo = new THREE.BoxGeometry(0.25, 0.22, 0.55), pi = new THREE.InstancedMesh(padGeo, M.tin, pins * 4), o = new THREE.Object3D();
  let n = 0;
  for (let s = 0; s < 4; s++) for (let k = 0; k < pins; k++) {
    const u = -size / 2 + 0.7 + k * pitch, a = (s * Math.PI) / 2;
    const lx = u, lz = size / 2 + 0.05;
    o.position.set(Math.cos(a) * lx + Math.sin(a) * lz, 0.11, -Math.sin(a) * lx + Math.cos(a) * lz); o.rotation.set(0, a, 0); o.updateMatrix(); pi.setMatrixAt(n++, o.matrix);
  }
  g.add(pi);
  return shadowed(g);
}
export function crystal(M, { w = 3.2, d = 2.5 } = {}) {
  const g = new THREE.Group();
  boxX(M.ceramic, [-w / 2, w / 2], [0, 0.25], [-d / 2, d / 2], g, 0.08);
  boxX(M.tin, [-w / 2 + 0.15, w / 2 - 0.15], [0.25, 0.8], [-d / 2 + 0.15, d / 2 - 0.15], g, 0.12);
  return shadowed(g);
}
export function sot23(M) {
  const g = new THREE.Group();
  boxX(M.silicon, [-1.45, 1.45], [0.1, 1.0], [-0.65, 0.65], g, 0.08);
  for (const [x, s] of [[-0.95, 1], [0.95, 1], [0, -1]]) boxX(M.tin, [x - 0.2, x + 0.2], [0, 0.18], s > 0 ? [0.6, 1.2] : [-1.2, -0.6], g);
  return shadowed(g);
}
// a flat ribbon trace on the board surface along [[x, z], ...] (for lit traces and their glow)
export function ribbon(mat, pts, w, y = 0.04) {
  const g = new THREE.Group();
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.035, w), mat);
    m.position.set((ax + bx) / 2, y, (az + bz) / 2); m.rotation.y = -Math.atan2(bz - az, bx - ax); g.add(m);
    const j = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.035, 12), mat); j.position.set(bx, y, bz); g.add(j);
  }
  return g;
}
// point at distance fraction u along a polyline
export function along(pts, u) {
  const L = []; let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
  let d = ((u % 1) + 1) % 1 * tot, i = 0;
  while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
  const e = L[i] ? d / L[i] : 0;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * e, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * e];
}

// ------------------------------------------------------------------------------------------------ laptop base
// the side panel (machined cut-outs with chamfered rims) faces +z at z = 0; x along the panel; feet on y = 0.
export function laptopBase(M, { ports = LAPTOP.ports, inserts } = {}) {
  const L = LAPTOP, g = new THREE.Group();
  const x0 = -L.len / 2, x1 = L.len / 2, yb = L.feet, yt = L.feet + L.h, py = L.portY;
  const mats = { alu: M.alu.clone(), cham: M.chamfer.clone(), dark: M.aluDark.clone(), key: M.black.clone() };
  const fadeable = [];
  // side panel profile with holes
  const rr = (s, x, y, w, h, r) => { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); };
  const shape = new THREE.Shape(); rr(shape, x0, yb, L.len, L.h, 4.5);
  const hole = (fn) => { const p = new THREE.Path(); fn(p); shape.holes.push(p); };
  const usbA = (x) => hole((p) => rr(p, x - 6.95, py - 3.2, 13.9, 6.4, 0.7));
  [ports.usb2, ports.usb3, ports.yellow, ports.red].forEach(usbA);
  hole((p) => { const x = ports.hdmi, y = py - 2.6; p.moveTo(x - 7.6, y + 5.6); p.lineTo(x + 7.6, y + 5.6); p.lineTo(x + 7.6, y + 2.2); p.lineTo(x + 5.6, y); p.lineTo(x - 5.6, y); p.lineTo(x - 7.6, y + 2.2); p.closePath(); });
  hole((p) => rr(p, ports.usbc - 4.6, py - 1.75, 9.2, 3.5, 1.7));
  hole((p) => { p.absarc(ports.jack, py, 3.1, 0, Math.PI * 2, true); });
  for (let x = ports.vents[0]; x <= ports.vents[1]; x += 3.4) hole((p) => rr(p, x - 0.9, py - 4.6, 1.8, 9.2, 0.85));
  hole((p) => { p.absarc(ports.led, py + 2.4, 0.7, 0, Math.PI * 2, true); });
  const panelT = 1.3, bev = 0.42;
  const pg = new THREE.ExtrudeGeometry(shape, { depth: panelT, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 12 });
  const panel = new THREE.Mesh(pg, [mats.alu, mats.cham]); panel.position.z = -panelT - bev; g.add(panel); fadeable.push(panel);
  // body: deck plate, bottom plate, the far walls (hollow, so the x-ray shows the inside)
  const deckY = yt - 1.1;
  const deck = boxX(mats.alu, [x0 + 0.6, x1 - 0.6], [deckY, yt - 0.2], [-L.depth, -1.0], g, 0.4); fadeable.push(deck);
  const deckEdge = boxX(mats.cham, [x0 + 0.6, x1 - 0.6], [yt - 0.45, yt], [-1.6, -0.6], g, 0.2); fadeable.push(deckEdge);
  const bottomP = boxX(M.aluDark, [x0 + 0.6, x1 - 0.6], [yb, yb + 1.0], [-L.depth, -1.0], g, 0.4);   // stays opaque in the x-ray (the board's backdrop)
  for (const [a, b, c, d] of [[x0, x0 + 1.4, -L.depth, -1], [x1 - 1.4, x1, -L.depth, -1], [x0, x1, -L.depth - 1.4, -L.depth]]) fadeable.push(boxX(mats.alu, [a, b], [yb, yt], [c, d], g, 0.5));
  // rubber feet
  for (const [fx, fz] of [[x0 + 26, -18], [x1 - 26, -18], [x0 + 26, -L.depth + 22], [x1 - 26, -L.depth + 22]]) boxX(M.rubber, [fx - 14, fx + 14], [0, yb + 0.3], [fz - 4, fz + 4], g, 1.2);
  // keyboard well and keys (instanced), trackpad
  const kb = new THREE.Group(); g.add(kb);
  boxX(new THREE.MeshStandardMaterial({ color: "#0B0C0E", roughness: 0.8 }), [x1 - 130, x1 - 14], [yt - 0.25, yt + 0.02], [-L.depth + 16, -36], kb);
  const keyGeo = new RoundedBoxGeometry(15.2, 1.0, 15.2, 2, 0.9);
  const keys = new THREE.InstancedMesh(keyGeo, mats.key, 6 * 14), o = new THREE.Object3D();
  let n = 0;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) { o.position.set(x1 - 24 - r * 18.6, yt + 0.45, -L.depth + 27 + c * 18.9); o.updateMatrix(); keys.setMatrixAt(n++, o.matrix); }
  keys.castShadow = keys.receiveShadow = true; kb.add(keys);
  const pad = boxX(M.glassBlack.clone(), [x0 + 14, x0 + 84], [yt - 0.05, yt + 0.05], [-250, -96], kb, 0.4);
  pad.material.color = new THREE.Color("#9AA0A8"); pad.material.roughness = 0.35;
  // the lid, hinged along the back edge (x1), opened ~110 degrees, its display facing -x
  const lid = new THREE.Group(); lid.position.set(x1 - 4, yt + 1.2, 0); lid.rotation.z = 1.22; g.add(lid);
  const lidShell = boxX(mats.alu, [0, 222], [-L.lid, 0], [-L.depth, -0.5], lid, 3); fadeable.push(lidShell);
  const bezel = boxX(M.glassBlack.clone(), [3, 219], [0, 0.4], [-L.depth + 3, -3.5], lid, 1.5); fadeable.push(bezel);
  // hinge barrel
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, L.depth - 40, 24), mats.dark); hinge.rotation.x = Math.PI / 2; hinge.position.set(x1 - 4, yt - 2, -L.depth / 2); g.add(hinge); fadeable.push(hinge);

  // port hardware behind the panel
  const rec = {};
  const ins = inserts || { usb2: M.black, usb3: M.blue, yellow: M.yellow, red: M.red };
  for (const k of ["usb2", "usb3", "yellow", "red"]) {
    const r = usbAReceptacle(M, { insert: ins[k], ss: k !== "usb2", tails: k === "usb3", legs: k === "usb3" });
    r.group.position.set(ports[k], py, -0.25); g.add(r.group); rec[k] = r;
  }
  // HDMI: steel shell, a black tongue with 19 contacts (10 visible on top, 9 below)
  const hd = new THREE.Group(); hd.position.set(ports.hdmi, py - 0.2, -0.3); g.add(hd);
  const hs = M.steel;
  boxX(hs, [-7.3, 7.3], [2.4, 2.7], [-10, 0], hd); boxX(hs, [-5.4, 5.4], [-2.7, -2.4], [-10, 0], hd);
  boxX(hs, [-7.3, -7.0], [0, 2.7], [-10, 0], hd); boxX(hs, [7.0, 7.3], [0, 2.7], [-10, 0], hd);
  boxX(M.black, [-7.3, 7.3], [-2.7, 2.7], [-10.4, -10], hd);
  boxX(M.black, [-5.6, 5.6], [-0.7, 0.7], [-9.8, -1.0], hd, 0.15);
  for (let k = 0; k < 10; k++) boxX(M.gold, [-4.6 + k * 1.0 - 0.22, -4.6 + k * 1.0 + 0.22], [0.7, 0.78], [-6.5, -2.0], hd);
  for (let k = 0; k < 9; k++) boxX(M.gold, [-4.1 + k * 1.0 - 0.22, -4.1 + k * 1.0 + 0.22], [-0.78, -0.7], [-6.5, -2.0], hd);
  // USB-C: stadium shell with the mid-plate tongue, 12 contacts per side
  const uc = new THREE.Group(); uc.position.set(ports.usbc, py, -0.3); g.add(uc);
  const cs = new THREE.Shape(); rr(cs, -4.3, -1.5, 8.6, 3.0, 1.45); const ch = new THREE.Path(); rr(ch, -4.0, -1.2, 8.0, 2.4, 1.15); cs.holes.push(ch);
  const csg = new THREE.ExtrudeGeometry(cs, { depth: 7.5, bevelEnabled: false, curveSegments: 10 }); const csm = new THREE.Mesh(csg, M.steel); csm.position.z = -7.5; uc.add(csm);
  boxX(M.black, [-4.3, 4.3], [-1.5, 1.5], [-7.9, -7.5], uc);
  boxX(M.black, [-3.3, 3.3], [-0.35, 0.35], [-7.5, -1.2], uc, 0.1);
  for (let k = 0; k < 12; k++) for (const s of [1, -1]) boxX(M.gold, [-2.75 + k * 0.5 - 0.12, -2.75 + k * 0.5 + 0.12], s > 0 ? [0.35, 0.4] : [-0.4, -0.35], [-5.6, -2.0], uc);
  // 3.5 mm jack: a black bore with a steel ring
  const jk = new THREE.Group(); jk.position.set(ports.jack, py, -0.3); g.add(jk);
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 9, 32, 1, true), M.black); bore.material.side = THREE.DoubleSide; bore.rotation.x = Math.PI / 2; bore.position.z = -4.5; jk.add(bore);
  boxX(M.black, [-3, 3], [-3, 3], [-9.2, -8.9], jk);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.25, 10, 32), M.steel); ring.position.z = -3; jk.add(ring);
  // behind the vents: a dark fin stack
  for (let x = ports.vents[0] - 2; x <= ports.vents[1] + 2; x += 1.2) boxX(mats.dark, [x - 0.15, x + 0.15], [py - 5, py + 5], [-9, -3], g);
  // sleep LED (emissive, driven by the scene)
  const ledM = new THREE.MeshBasicMaterial({ color: "#3A3326", toneMapped: false });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.6, 16), ledM); led.rotation.x = Math.PI / 2; led.position.set(ports.led, py + 2.4, -0.6); g.add(led);
  // laser-etched icons next to the charging ports and the LED (darker, slightly rough)
  const icon = (draw, x, y, s) => {
    const t = canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); draw(c); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, metalness: 0.6, color: "#4B5057", depthWrite: false }));
    m.position.set(x, y, 0.05); g.add(m); return m;
  };
  const bolt = (c) => { c.strokeStyle = "#fff"; c.lineWidth = 9; c.strokeRect(36, 22, 56, 92); c.fillStyle = "#fff"; c.fillRect(52, 8, 24, 14); c.beginPath(); c.moveTo(70, 34); c.lineTo(46, 72); c.lineTo(62, 72); c.lineTo(54, 104); c.lineTo(84, 60); c.lineTo(66, 60); c.closePath(); c.fill(); };
  icon(bolt, ports.yellow + 9.6, py, 6); icon(bolt, ports.red + 9.6, py, 6);
  icon((c) => { c.fillStyle = "#fff"; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(88, 46, 40, 0, 7); c.fill(); }, ports.led, py - 2.6, 4);
  icon((c) => { c.strokeStyle = "#fff"; c.lineWidth = 10; c.beginPath(); c.arc(64, 70, 34, Math.PI, 0); c.stroke(); c.fillStyle = "#fff"; c.fillRect(24, 66, 18, 34); c.fillRect(86, 66, 18, 34); }, ports.jack, py + 6.3, 4.2);
  shadowed(g);
  // x-ray: shell parts fade to tinted glass
  const fadeMats = [mats.alu, mats.cham, mats.dark];
  const setXray = (v) => {
    for (const m of fadeMats) fade(m, v, 0.04);
    kb.visible = v < 0.98; fade(keys.material, v, 0);
    fade(bezel.material, v, 0.08);
    for (const m of fadeable) m.castShadow = v < 0.5;
  };
  return { group: g, rec, led: ledM, mats, setXray, panel, lid };
}

// ------------------------------------------------------------------------------------------------ phone, cards, desk
export function phone(M, { w = 71.5, h = 147, t = 7.8 } = {}) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new RoundedBoxGeometry(w, t, h, 4, 3.6), M.chamfer.clone()); frame.material.color = new THREE.Color("#9EA4AD"); frame.position.y = t / 2; g.add(frame);
  const scr = canvasTex(720, 1480, () => {}); scr.center.set(0.5, 0.5); scr.rotation = Math.PI / 2;
  const glass = new THREE.MeshPhysicalMaterial({ map: scr, emissiveMap: scr, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, color: "#0A0B0D" });
  const front = new THREE.Mesh(new RoundedBoxGeometry(w - 1.6, 0.4, h - 1.6, 4, 0.2), [M.glassBlack, M.glassBlack, glass, M.glassBlack, M.glassBlack, M.glassBlack]);
  front.position.y = t + 0.05; g.add(front);
  // port on the bottom edge
  boxX(M.black, [-4.4, 4.4], [t / 2 - 1.4, t / 2 + 1.4], [h / 2 - 0.2, h / 2 + 0.02], g, 0.6);
  shadowed(g);
  return { group: g, screen: scr, glass };
}
export function swatchCard(M, { w = 52, h = 90 } = {}) {
  const tex = canvasTex(520, 900, (c, W, H) => {
    c.fillStyle = "#F7F5F0"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#005EB8"; c.fillRect(0, 0, W, H * 0.68);
    c.fillStyle = "#1B1D22"; c.font = "700 92px Inter"; c.fillText("300 C", 34, H * 0.68 + 120);
    c.fillStyle = "#5D636B"; c.font = "500 42px Inter"; c.fillText("#005EB8", 36, H * 0.68 + 190);
  });
  const paper = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.55, clearcoat: 0.2 });
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.5, 2, 0.2), [M.paper, M.paper, M.paper, M.paper, paper, M.paper]);
  return shadowed(m);
}
// a sheet of paper with typeset text, gently curled (vertex bend), front face +z
export function paperPage(M, { w = 150, h = 194, draw, curl = 6 }) {
  let marks = {};
  const tex = canvasTex(1500, 1940, (c, W, H) => { c.fillStyle = "#F4F1E9"; c.fillRect(0, 0, W, H); marks = draw(c, W, H) || {}; });
  const geo = new THREE.PlaneGeometry(w, h, 24, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, curl * Math.pow(Math.abs(x) / (w / 2), 2) * 0.5 + curl * Math.pow((y + h / 2) / h, 3) * 0.6); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  // marks: word boxes the draw() reported in page mm from the top-left -> page-local coords with the curl height
  const zAt = (x, y) => curl * Math.pow(Math.abs(x) / (w / 2), 2) * 0.5 + curl * Math.pow((y + h / 2) / h, 3) * 0.6;
  const local = {};
  for (const [k, [x0, y0, x1]] of Object.entries(marks)) { const lx0 = x0 - w / 2, lx1 = x1 - w / 2, ly = h / 2 - y0; local[k] = { x0: lx0, x1: lx1, y: ly, z: zAt((lx0 + lx1) / 2, ly) + 0.3 }; }
  return { mesh: m, tex, marks: local };
}
export function desk() {
  const { map, rough } = walnutTextures();
  map.repeat.set(5, 10); rough.repeat.set(5, 10);
  const mat = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rough, roughness: 0.7, clearcoat: 0.15, clearcoatRoughness: 0.6, specularIntensity: 0.35, color: "#ffffff" });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), mat);
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------------------------------------ a generic hand (owner 2026-12-13:
// generic made-up 3D hands may hold or plug the cable and stick; not a real person, no photo). Our own simple model:
// a rounded palm, four fingers and a thumb as tapered capsule chains with nails and knuckle creases, a knit sleeve.
// Hand frame: wrist at the origin, fingers along +z, back of the hand +y (palm -y), thumb on -x (a right hand seen
// palm-down). pose({ curl: [i, m, r, l] (0 straight .. 1 a fist), thumb: 0..1, spread }) bends the chains.
export function hand(M, { scale = 1 } = {}) {
  const g = new THREE.Group(); g.scale.setScalar(scale);
  if (!M.skin) {
    M.skin = new THREE.MeshPhysicalMaterial({ color: "#C98F6E", roughness: 0.52, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color("#FFC9A8"), clearcoat: 0.08, clearcoatRoughness: 0.6 });
    M.nail = new THREE.MeshPhysicalMaterial({ color: "#E7B9A6", roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 });
    M.crease = new THREE.MeshStandardMaterial({ color: "#9E6550", roughness: 0.7 });
    M.knit = new THREE.MeshPhysicalMaterial({ color: "#2A3140", roughness: 0.95, sheen: 1, sheenColor: new THREE.Color("#55607A"), sheenRoughness: 0.8 });
  }
  const palm = new THREE.Mesh(new RoundedBoxGeometry(80, 24, 86, 4, 10), M.skin); palm.position.set(0, 0, 44); g.add(palm);
  // the back of the hand slightly domed, tendons as faint ridges
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), M.skin); dome.scale.set(38, 7, 40); dome.position.set(0, 9, 48); g.add(dome);
  for (const x of [-24, -8, 8, 22]) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 50, 4, 8), M.skin); t.rotation.x = Math.PI / 2; t.position.set(x * 0.8, 14.5, 58); t.rotation.y = x * 0.004; g.add(t); }
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(30, 32, 40, 32), M.skin); wrist.rotation.x = Math.PI / 2; wrist.scale.set(1.25, 0.72, 1); wrist.position.set(0, -1, -6); g.add(wrist);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(42, 50, 260, 40, 1, true), M.knit); sleeve.rotation.x = Math.PI / 2; sleeve.scale.set(1.15, 0.85, 1); sleeve.position.set(0, -2, -150); g.add(sleeve);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(41, 4.5, 12, 40), M.knit); cuff.scale.set(1.15, 0.85, 1); cuff.position.set(0, -2, -21); g.add(cuff);
  const chains = [];
  const finger = (base, yaw, lens, r) => {
    const root = new THREE.Group(); root.position.set(...base); root.rotation.y = yaw; g.add(root);
    let parent = root; const joints = [];
    lens.forEach((L, k) => {
      const j = new THREE.Group(); parent.add(j); joints.push(j);
      const rr = r * (1 - k * 0.09);
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(rr, L - rr, 6, 16), M.skin); seg.rotation.x = Math.PI / 2; seg.position.z = L / 2; seg.scale.set(1.08, 0.9, 1); j.add(seg);
      // knuckle crease on the back of each joint
      if (k > 0) { const c = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.55, 0.35, 4, 12, Math.PI), M.crease); c.position.set(0, rr * 0.86, 1.5); c.rotation.x = -Math.PI / 2; j.add(c); }
      if (k === lens.length - 1) { const n = new THREE.Mesh(new RoundedBoxGeometry(rr * 1.35, 1.2, L * 0.5, 2, 0.6), M.nail); n.position.set(0, rr * 0.86, L * 0.62); j.add(n); }
      const nx = new THREE.Group(); nx.position.z = L; j.add(nx); parent = nx;
    });
    chains.push(joints); return joints;
  };
  const F = [finger([-28, 0, 84], 0.05, [44, 26, 21], 8.6), finger([-9.5, 0, 88], 0.0, [48, 29, 22], 9.0), finger([9.5, 0, 86], -0.04, [45, 27, 21], 8.4), finger([27, -1, 80], -0.1, [36, 21, 18], 7.4)];
  const thumb = finger([-36, -6, 28], 0.75, [40, 32, 27], 10.5);
  thumb[0].rotation.z = 0.5;
  const pose = ({ curl = [0.3, 0.3, 0.3, 0.3], th = 0.3, spread = 0 } = {}) => {
    F.forEach((j, i) => { const c = curl[i]; j[0].rotation.x = c * 1.2; j[1].rotation.x = c * 1.5; j[2].rotation.x = c * 1.0; j[0].parent.rotation.y = [0.05, 0, -0.04, -0.1][i] * (1 + spread * 3); });
    thumb[0].rotation.x = th * 0.6; thumb[1].rotation.x = th * 0.7; thumb[2].rotation.x = th * 0.6;
  };
  pose();
  shadowed(g);
  return { group: g, pose, fingers: F, thumb };
}
