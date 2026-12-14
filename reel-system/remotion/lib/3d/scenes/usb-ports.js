// The real-3D world of why-usb-3-ports-are-blue (remake, 2026-12-13): a generic aluminium laptop on a walnut desk, seen from
// its side; inside the base the I/O board with the USB 3.0 receptacle J1 and the host controller U7; a USB 3.0 plug on the
// desk; a cut sample of the cable with its stripped end; a sectioned receptacle with an old USB 2.0 plug (the cutaway);
// a swatch card and the USB-IF page; a phone charging from the yellow port. Every object is a mesh from lib/3d/parts.js.
// Data (camera keys, events, flows) come from output/why-usb-3-ports-are-blue/world3d.json (make-shots.py).
import * as THREE from "three";
import { evAt } from "../rig.js";
import { USBA, LAPTOP } from "../spec.js";
import { glowable, setGlow, canvasTex, rnd, fade } from "../materials.js";
import { laptopBase, usbAReceptacle, usbAPlug, cableTube, cableEnd, board, smdPassives, qfn, crystal, sot23, ribbon, along, phone, swatchCard, paperPage, desk, boxX, shadowed, hand } from "../parts.js";

export async function build({ S, M, W }) {
  const scene = S.scene, L = W.layout, HL = W.hl;
  const ev = W.ev;
  const q = (T, n, d = 0) => evAt(T, ev, n, d);
  scene.background = new THREE.Color("#060607");
  scene.fog = new THREE.Fog("#060607", 700, 1600);
  scene.add(desk());

  // ---------------------------------------------------------------- the laptop with its ports
  const j1Insert = M.blue.clone(), j1Shell = M.steel.clone();
  const yMat = M.yellow.clone(), rMat = M.red.clone();
  const lap = laptopBase(M, { inserts: { usb2: M.black, usb3: j1Insert, yellow: yMat, red: rMat } });
  scene.add(lap.group);
  const J1 = lap.rec.usb3;
  J1.group.traverse((m) => { if (m.isMesh && m.material === J1.shellMat) m.material = j1Shell; });
  j1Insert.emissive = new THREE.Color(HL.blue);
  yMat.emissive = new THREE.Color(HL.yellow);
  rMat.emissive = new THREE.Color(HL.red);

  // ---------------------------------------------------------------- the I/O board inside the base
  const B = L.board, top = B.top;
  const traces = W.traces;                 // { name: [[x, z], ...] }
  const brd = board(M, {
    rect: B.rect, ppm: 14,
    draw: (c, P, ppm, bump) => {
      const [bx0, bx1, bz0, bz1] = B.rect, Wd = (bx1 - bx0) * ppm, Ht = (bz1 - bz0) * ppm;
      c.fillStyle = bump ? "#202020" : "#0F4A22"; c.fillRect(0, 0, Wd, Ht);
      if (!bump) { for (let k = 0; k < 4000; k++) { c.fillStyle = `rgba(${k % 2 ? 0 : 60},${k % 2 ? 30 : 110},${k % 2 ? 10 : 60},0.10)`; c.fillRect(rnd(k) * Wd, rnd(k + 1) * Ht, 3, 3); } }
      // hatched ground pours (copper under the mask reads lighter)
      c.save();
      for (const [x0, z0, x1, z1] of B.pours) {
        const [a, b] = P(x0, z0), [cc, d] = P(x1, z1);
        c.beginPath(); c.rect(a, b, cc - a, d - b); c.clip();
        c.strokeStyle = bump ? "#5a5a5a" : "#1A6A33"; c.lineWidth = 0.35 * ppm;
        for (let s = -Ht; s < Wd + Ht; s += 1.2 * ppm) { c.beginPath(); c.moveTo(s, 0); c.lineTo(s + Ht, Ht); c.stroke(); }
        c.restore(); c.save();
      }
      c.restore();
      // copper traces under the mask (all of them, plus decorative routing)
      const line = (pts, w) => { c.lineWidth = w * ppm; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); pts.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? c.lineTo(u, v) : c.moveTo(u, v); }); c.stroke(); };
      c.strokeStyle = bump ? "#9a9a9a" : "#22783C";
      for (const [n, pts] of Object.entries(traces)) line(pts, n === "vbus" ? 0.9 : 0.42);
      for (const pts of B.deco) line(pts, 0.3);
      // pads (ENIG) and vias: drawn in the texture under the 3D rings
      for (const [x, z, r] of B.vias) { const [u, v] = P(x, z); c.fillStyle = bump ? "#bbb" : "#C9A14E"; c.beginPath(); c.arc(u, v, r * ppm, 0, 7); c.fill(); c.fillStyle = bump ? "#000" : "#0A0A0A"; c.beginPath(); c.arc(u, v, r * 0.45 * ppm, 0, 7); c.fill(); }
      // silkscreen
      if (!bump) {
        c.fillStyle = "#EDEFE8"; c.strokeStyle = "#EDEFE8"; c.textAlign = "center"; c.textBaseline = "middle";
        for (const s of B.silk) { const [u, v] = P(s.x, s.z); c.save(); c.translate(u, v); c.rotate(s.rot || 0); c.font = `${s.bold ? 700 : 600} ${(s.size || 1.3) * ppm}px Inter`; c.fillText(s.t, 0, 0); c.restore(); }
        c.lineWidth = 0.15 * ppm; c.setLineDash([0.5 * ppm, 0.35 * ppm]);
        for (const [x0, z0, x1, z1] of B.courtyards) { const [a, b] = P(x0, z0), [cc, d] = P(x1, z1); c.strokeRect(a, b, cc - a, d - b); }
        c.setLineDash([]);
        for (const [x, z] of B.pin1) { const [u, v] = P(x, z); c.beginPath(); c.arc(u, v, 0.35 * ppm, 0, 7); c.fill(); }
      }
    },
  });
  brd.group.position.y = top; lap.group.add(brd.group);
  // vias as real rings (gold annulus, dark drill)
  const vGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14), vi = new THREE.InstancedMesh(vGeo, M.gold, B.vias.length), o = new THREE.Object3D();
  B.vias.forEach(([x, z, r], i) => { o.position.set(x, top + 0.02, z); o.scale.set(r / 0.32, 1, r / 0.32); o.updateMatrix(); vi.setMatrixAt(i, o.matrix); });
  lap.group.add(vi);
  const holeGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10), hi = new THREE.InstancedMesh(holeGeo, new THREE.MeshBasicMaterial({ color: "#020202" }), B.vias.length);
  B.vias.forEach(([x, z, r], i) => { o.position.set(x, top + 0.03, z); o.scale.set(r / 0.32, 1, r / 0.32); o.updateMatrix(); hi.setMatrixAt(i, o.matrix); });
  lap.group.add(hi);
  // parts
  const partsG = new THREE.Group(); partsG.position.y = top; lap.group.add(partsG);
  partsG.add(smdPassives(M, B.caps.map((p) => ({ x: p[0], z: p[1], rot: p[2] || 0 }))));
  partsG.add(smdPassives(M, B.res.map((p) => ({ x: p[0], z: p[1], rot: p[2] || 0 })), { body: M.ceramicDark }));
  const u7 = qfn(M, { size: 7, pins: 12 }); u7.position.set(B.u7[0], 0, B.u7[1]); partsG.add(u7);
  const y1 = crystal(M); y1.position.set(B.y1[0], 0, B.y1[1]); partsG.add(y1);
  const d5 = sot23(M); d5.position.set(B.d5[0], 0, B.d5[1]); partsG.add(d5);
  const f1 = smdPassives(M, [{ x: B.f1[0], z: B.f1[1], rot: 0 }], { size: [3.2, 1.6, 0.9], body: new THREE.MeshStandardMaterial({ color: "#3D6B3A", roughness: 0.6 }) }); partsG.add(f1);
  const fb1 = smdPassives(M, [{ x: B.fb1[0], z: B.fb1[1], rot: 0 }], { size: [1.6, 0.8, 0.8], body: M.ceramicDark }); partsG.add(fb1);
  // mounting hole: plated ring with a drilled hole
  const mh = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.6, 12, 40), M.gold); mh.rotation.x = Math.PI / 2; mh.position.set(B.hole[0], top + 0.05, B.hole[1]); lap.group.add(mh);
  const mhh = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.2, 32), new THREE.MeshBasicMaterial({ color: "#000" })); mhh.position.set(B.hole[0], top - 0.4, B.hole[1]); lap.group.add(mhh);
  // lit traces: ribbons over the drawn ones, each with its own glow
  const trMat = {}, trMesh = {};
  for (const [n, pts] of Object.entries(traces)) {
    const m = glowable(new THREE.MeshPhysicalMaterial({ color: "#2B8A47", roughness: 0.35, clearcoat: 0.6, transparent: true, opacity: 0.0, depthWrite: false }), HL[W.traceCol[n]] || "#fff");
    trMat[n] = m; const r = ribbon(m, pts, n === "vbus" ? 0.9 : 0.42, 0.05); r.position.y = top; trMesh[n] = r; lap.group.add(r);
  }
  // data packets: small glowing capsules riding the traces
  const pk = [];
  const pGeo = new THREE.CapsuleGeometry(0.42, 1.5, 4, 10); pGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false, transparent: true })); m.visible = false; lap.group.add(m); pk.push(m); }

  // ---------------------------------------------------------------- the USB 3.0 plug on the desk (hook prop)
  const pl = usbAPlug(M, { insert: M.blue, ss: true, bodyMat: M.jacket });
  pl.group.position.set(...L.plug.pos); pl.group.rotation.set(0, L.plug.rotY, Math.PI / 2 * 0); scene.add(pl.group);
  pl.group.position.y = 4.2;
  const pc = L.plug.cable;
  scene.add(cableTube(M.jacket, pc));

  // ---------------------------------------------------------------- the hand holding a blue USB 3.0 plug up to the port (hook and end;
  // owner 2026-12-13: generic made-up 3D hands allowed). The plug, a stiff run of its cable and the hand move as one group.
  const HL_ = L.held || { pos: [-38, 8.1, 9], from: 20, out: [170, 10, 90], hand: { pos: [100, 19, 42], z: [-1, -0.18, 0.05], y: [0, 1, 0] } };
  const held = new THREE.Group(); scene.add(held);
  const hp = usbAPlug(M, { insert: M.blue, ss: true, bodyMat: M.jacket }); held.add(hp.group);
  held.add(cableTube(M.jacket, [[0, 0, 33], [0, -0.5, 44], [3, -3, 60], [14, -8, 92], [30, -8, 150], [40, -8, 240]]));
  const hd = hand(M);
  { const z = new THREE.Vector3(...HL_.hand.z).normalize(), y0 = new THREE.Vector3(...HL_.hand.y);
    const y = y0.sub(z.clone().multiplyScalar(y0.dot(z))).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    hd.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); hd.group.position.set(...HL_.hand.pos); }
  hd.pose(HL_.hand.pose || { curl: [0.62, 0.72, 0.85, 0.95], th: 0.15 });
  held.add(hd.group);

  // ---------------------------------------------------------------- the cut sample of the cable (cross-section)
  const xs = L.xsec;
  const xsG = new THREE.Group(); xsG.position.set(...xs.pos); scene.add(xsG);
  xsG.add(cableTube(M.jacket, xs.tube, 2.3));
  const ce = cableEnd(M); ce.group.position.set(...xs.end); ce.group.lookAt(new THREE.Vector3(...xs.end).add(new THREE.Vector3(...xs.dir))); xsG.add(ce.group);

  // ---------------------------------------------------------------- the cutaway: sectioned receptacle in a slice of the side panel, an old USB 2.0 plug
  const cut = L.cut;
  const cutG = new THREE.Group(); cutG.position.set(...cut.pos); cutG.rotation.y = cut.rotY; scene.add(cutG);
  const cr = usbAReceptacle(M, { insert: M.blue.clone(), ss: true, cutX: cut.cutX, legs: true });
  cr.group.position.y = LAPTOP.portY; cutG.add(cr.group);
  const pSlice = boxX(lap.mats.alu.clone(), [cut.cutX, 16], [1.4, LAPTOP.feet + LAPTOP.h], [-1.5, -0.2], cutG);
  // the slice of the panel has the port hole: build it from four bars around the opening
  pSlice.visible = false;
  const alu2 = M.alu, cham2 = M.chamfer;
  boxX(alu2, [cut.cutX, 16], [LAPTOP.portY + 3.2, LAPTOP.feet + LAPTOP.h], [-1.6, -0.2], cutG, 0.3);
  boxX(alu2, [cut.cutX, 16], [LAPTOP.feet + 1, LAPTOP.portY - 3.2], [-1.6, -0.2], cutG, 0.3);
  boxX(alu2, [6.95, 16], [LAPTOP.portY - 3.2, LAPTOP.portY + 3.2], [-1.6, -0.2], cutG, 0.3);
  boxX(cham2, [cut.cutX, 16], [LAPTOP.feet + LAPTOP.h - 0.5, LAPTOP.feet + LAPTOP.h], [-1.6, 0.1], cutG, 0.2);
  // board slice under it
  boxX(M.fr4, [cut.cutX, 16], [top - 1, top - 0.05], [-30, -0.5], cutG);
  boxX(new THREE.MeshPhysicalMaterial({ color: "#0F4A22", roughness: 0.4, clearcoat: 0.5 }), [cut.cutX, 16], [top - 0.05, top], [-30, -0.5], cutG);
  const cplug = usbAPlug(M, { insert: M.black.clone(), ss: false, cutX: cut.cutX, bodyMat: M.jacket });
  cplug.group.position.y = LAPTOP.portY; cutG.add(cplug.group);
  const cPlugTube = cableTube(M.jacket, [[0, LAPTOP.portY, 36], [0, LAPTOP.portY, 60], [0, LAPTOP.portY - 2, 90]], 2.3); cutG.add(cPlugTube);
  // "no contact" gap markers: red glow between the old plug and the SuperSpeed row
  const noc = [];
  for (const p of [9, 8, 7, 6, 5]) { if (USBA.ssX[p] < cut.cutX) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 2.6), new THREE.MeshBasicMaterial({ color: "#FF3B3B", toneMapped: false, transparent: true, opacity: 0 })); m.position.set(USBA.ssX[p], LAPTOP.portY - 0.3, (USBA.ssZ[0] + USBA.ssZ[1]) / 2); cutG.add(m); noc.push(m); }
  const spark = new THREE.PointLight("#FFE6A8", 0, 8, 2); spark.position.set(1, LAPTOP.portY - 0.5, -5.6); cutG.add(spark);

  // ---------------------------------------------------------------- the swatch card and the USB-IF page (typeset by us from the update's text)
  const sw = swatchCard(M); sw.position.set(...L.swatch.pos); sw.rotation.set(-0.08, L.swatch.rotY, 0); scene.add(sw);
  const page = paperPage(M, { w: 150, h: 194, curl: 5, draw: (c, Wd, H) => {
    const s = Wd / 150;
    c.fillStyle = "#7A7F87"; c.font = `500 ${3.2 * s}px Inter`; c.fillText("compliance.usb.org  ·  Compliance Updates  ·  Update 78", 12 * s, 14 * s);
    c.fillStyle = "#24407A"; c.font = `700 ${6.0 * s}px 'Source Serif 4'`; c.fillText("Blue Pantone (color) in USB 3.0 Connectors", 12 * s, 32 * s);
    c.fillStyle = "#1E1F22"; c.font = `700 ${4.6 * s}px 'Source Serif 4'`; c.fillText("Mandate:", 12 * s, 46 * s); c.fillText("Effective Date:", 12 * s, 54 * s);
    c.font = `400 ${4.6 * s}px 'Source Serif 4'`; c.fillText("Informational", 36 * s, 46 * s); c.fillText("June, 2011", 50 * s, 54 * s);
    const body = ["Section 5.3.1.3 of the USB 3.0 Specification defines Blue", "(Pantone 300C) as a recommended color for USB 3.0", "A-connectors. The use of blue pantone thermoplastics in", "USB 3.0 connectors is recommended on systems with a mix", "of USB 2.0 and USB 3.0 ports. For certification, the USB-IF", "does require that the user be able to clearly and easily", "distinguish between a USB 3.0 and a USB 2.0 port on a", "system; however, it is left to the system implementer on", "how to accomplish this."];
    c.font = `400 ${4.4 * s}px 'Source Serif 4'`; body.forEach((l, i) => c.fillText(l, 12 * s, (70 + i * 7.6) * s));
    const at = (line, word, y) => { const pre = c.measureText(line.slice(0, line.indexOf(word))).width, ww = c.measureText(word).width; return [12 + pre / s, y - 1.6, 12 + (pre + ww) / s]; };
    const rec = at(body[1], "recommended", 70 + 7.6);
    c.font = `400 ${4.6 * s}px 'Source Serif 4'`; const inf = [36 - 0.5, 46 - 1.6, 36 + c.measureText("Informational").width / s + 0.5];
    c.strokeStyle = "#C9C4B8"; c.lineWidth = 0.3 * s; c.beginPath(); c.moveTo(12 * s, 38 * s); c.lineTo(138 * s, 38 * s); c.stroke();
    return { rec, inf };
  } });
  page.mesh.position.set(...L.page.pos); page.mesh.rotation.set(-0.12, L.page.rotY, 0); scene.add(page.mesh);
  // highlighter strokes on the page (separate quads so they can sweep in)
  const hiMat = () => new THREE.MeshBasicMaterial({ color: "#F2D72E", transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
  const hlQuad = (mk) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 6.2), hiMat()); m.userData = { x0: mk.x0 - 0.8, x1: mk.x1 + 0.8 }; m.position.set(mk.x0, mk.y, mk.z); m.renderOrder = 5; page.mesh.add(m); return m; };
  const hiRec = hlQuad(page.marks.rec), hiInf = hlQuad(page.marks.inf);

  // ---------------------------------------------------------------- the phone charging from the yellow port
  const ph = phone(M); ph.group.position.set(...L.phone.pos); ph.group.rotation.y = L.phone.rotY; scene.add(ph.group);
  const yp = usbAPlug(M, { insert: M.black, ss: false, bodyMat: M.jacket });
  yp.group.position.set(LAPTOP.ports.yellow, LAPTOP.portY, 11.5); scene.add(yp.group);
  scene.add(cableTube(M.jacket, L.phone.cable, 1.9));
  const drawPhone = (T) => {
    const on = q(T, "screen"), pct = q(T, "pct", 41);
    const c = ph.screen.userData.g, Wd = 720, H = 1480;
    const key = `${on.toFixed(2)}-${Math.round(pct)}`; if (ph.screen.userData.key === key) return; ph.screen.userData.key = key;
    const gr = c.createLinearGradient(0, 0, Wd, H); gr.addColorStop(0, "#14284D"); gr.addColorStop(1, "#060A14");
    c.fillStyle = "#000"; c.fillRect(0, 0, Wd, H); c.globalAlpha = on; c.fillStyle = gr; c.fillRect(0, 0, Wd, H);
    c.fillStyle = "#EEF1F6"; c.textAlign = "center"; c.font = "300 190px Inter"; c.fillText("7:42", Wd / 2, 390);
    c.font = "500 40px Inter"; c.fillStyle = "#AAB3C6"; c.fillText("Sunday 13 December", Wd / 2, 470);
    c.strokeStyle = "#EEF1F6"; c.lineWidth = 7; c.strokeRect(Wd / 2 - 90, 1000, 160, 76); c.fillStyle = "#EEF1F6"; c.fillRect(Wd / 2 + 72, 1022, 12, 32);
    c.fillStyle = "#5BE08A"; c.fillRect(Wd / 2 - 82, 1008, 144 * pct / 100, 60);
    c.fillStyle = "#EEF1F6"; c.font = "600 46px Inter"; c.fillText(`Charging · ${Math.round(pct)}%`, Wd / 2, 1160);
    c.fillStyle = "#000"; c.globalAlpha = 1; c.beginPath(); c.roundRect(Wd / 2 - 90, 34, 180, 52, 26); c.fill();
    ph.screen.needsUpdate = true; ph.glass.emissiveIntensity = 0.9 * on;
  };

  shadowed(scene, true, true);
  const all = { lap, J1 };

  const packets = (T) => {
    let n = 0;
    for (const fl of W.flows) {
      if (T < fl.t0 || T > fl.t1 + 0.3) continue;
      const op = Math.min(1, (T - fl.t0) / 0.2) * (1 - Math.min(1, Math.max(0, (T - fl.t1) / 0.3)));
      const pts = traces[fl.path];
      for (let k = 0; k < (fl.n || 4); k++) {
        let dir = fl.dir ?? 1;
        if (fl.flip) dir = Math.floor((T - fl.t0) / fl.flip) % 2 === 0 ? 1 : -1;
        let u = ((T - fl.t0) * (fl.speed ?? 0.9) / (fl.len ?? 1) + k / (fl.n || 4)) % 1;
        if (dir < 0) u = 1 - u;
        const [x, z] = along(pts, u), [x2, z2] = along(pts, Math.min(0.999, u + 0.01));
        const m = pk[n++]; if (!m) break;
        m.visible = true; m.position.set(x, top + 0.35, z); m.rotation.y = -Math.atan2(z2 - z, x2 - x);
        m.material.color.set(fl.col).multiplyScalar(3.2); m.material.opacity = op;
      }
    }
    for (; n < pk.length; n++) pk[n].visible = false;
  };

  return {
    keyDir: [-0.5, 0.9, 0.7], rimDir: [0.6, 0.45, -0.8],
    bloom: (T) => 0.3 * q(T, "bloomUp"),
    update(T) {
      { const a = q(T, "hold"), o = q(T, "handOut", 1);
        held.visible = o < 0.999;
        held.position.set(HL_.pos[0] + HL_.out[0] * o, HL_.pos[1] + HL_.out[1] * o, HL_.pos[2] + HL_.from * (1 - a) + HL_.out[2] * o); }
      // laptop x-ray: shell parts fade, J1's shell turns to glass and its tongue to tinted glass
      const xr = q(T, "xray");
      lap.setXray(xr);
      const jg = q(T, "jglass");
      fade(j1Shell, jg, 0.16);
      for (const m of [j1Insert, J1.slotMat]) fade(m, jg, 0.34);
      j1Insert.emissiveIntensity = 0.55 * q(T, "glow");
      // contacts: l1..l9 (l10 = the whole SuperSpeed row)
      const row = q(T, "l10");
      for (let p = 1; p <= 9; p++) {
        const v = Math.max(q(T, `l${p}`), p >= 5 ? row : 0);
        const m = J1.mats[p]; if (!m) continue;
        const col = W.pinCol[p] && q(T, `c${p}`) > 0.5 ? HL[W.pinCol[p]] : m.userData.glowCol;
        m.emissive.set(col); setGlow(m, v, 2.6);
      }
      for (const [n, m] of Object.entries(trMat)) { const v = q(T, `tr_${n}`); m.opacity = Math.min(1, v * 1.4); setGlow(m, v, 2.2); trMesh[n].visible = v > 0.01; }
      packets(T);
      // yellow and red ports glow, the sleep LED
      yMat.emissiveIntensity = 0.5 * q(T, "yellow");
      rMat.emissiveIntensity = 0.5 * q(T, "yellow");
      const led = q(T, "led"); lap.led.color.set("#3A3326").lerp(new THREE.Color("#FFE3A0").multiplyScalar(4), led);
      // cable end
      setGlow(ce.mats.rx_drain, q(T, "drain"), 3); setGlow(ce.mats.tx_drain, q(T, "drain"), 3);
      setGlow(ce.mats.rx_foil, q(T, "foil"), 1.4); setGlow(ce.mats.tx_foil, q(T, "foil"), 1.4);
      for (const id of ["txp", "txn"]) { ce.mats[id].emissive.set(HL.tx); setGlow(ce.mats[id], q(T, "xtx"), 1.6); ce.mats[id + "_core"].emissive.set(HL.tx); setGlow(ce.mats[id + "_core"], q(T, "xtx"), 1.6); }
      for (const id of ["rxp", "rxn"]) { ce.mats[id].emissive.set(HL.rx); setGlow(ce.mats[id], q(T, "xrx"), 1.6); ce.mats[id + "_core"].emissive.set(HL.rx); setGlow(ce.mats[id + "_core"], q(T, "xrx"), 1.6); }
      for (const id of ["dp", "dm"]) { ce.mats[id].emissive.set(HL.data); setGlow(ce.mats[id], q(T, "xutp"), 1.2); }
      // cutaway: the old plug slides in; its contacts meet the springs; the SuperSpeed row stays untouched
      const ins = q(T, "cutIn");
      cplug.group.position.z = cut.zOut + (cut.zIn - cut.zOut) * ins; cPlugTube.position.z = cplug.group.position.z;
      const touch = q(T, "touch");
      spark.intensity = 0.5 * touch * (1 - q(T, "touchOff"));
      for (const p of [1, 2, 3, 4]) { if (cr.mats[p]) setGlow(cr.mats[p], touch, 2.2); if (cplug.mats[p]) setGlow(cplug.mats[p], touch, 2.2); }
      for (const m of noc) m.material.opacity = 0.85 * q(T, "noc");
      // swatch and page rise into place
      const swv = q(T, "swatch"); sw.position.y = L.swatch.pos[1] - (1 - swv) * 120; sw.visible = swv > 0.01;
      const pv = q(T, "page"); page.mesh.position.y = L.page.pos[1] - (1 - pv) * 260; page.mesh.visible = pv > 0.01;
      for (const [m, n] of [[hiRec, "hiRec"], [hiInf, "hiInfo"]]) { const v = q(T, n); const { x0, x1 } = m.userData; const w = Math.max(0.01, (x1 - x0) * v); m.scale.x = w; m.position.x = x0 + w / 2; m.material.opacity = v > 0.01 ? 1 : 0; m.visible = v > 0.01; }
      drawPhone(T);
    },
  };
}
