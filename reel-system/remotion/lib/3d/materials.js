// Physically based materials for the 3D kit, with their textures generated in code (no photo, nothing traced):
// brushed / bead-blasted aluminium, gold plating with an anisotropic streak, nickel-plated steel, glossy injection-moulded
// plastic (the Pantone 300 C blue insert), green solder mask over copper, FR4 glass-fibre edge, walnut, glass.
import * as THREE from "three";

export const rnd = (i) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
export function canvasTex(w, h, draw, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.userData.canvas = c; t.userData.g = g;
  return t;
}

// fine brushed grain along x (roughness map) for aluminium and for the gold contacts' anisotropic streak
let _brush;
export function brushTex() {
  if (_brush) return _brush;
  _brush = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++) {
      const y = rnd(k) * h, l = 40 + rnd(k + 1) * 300, x = rnd(k + 2) * w, v = 90 + rnd(k + 3) * 80;
      g.strokeStyle = `rgb(${v},${v},${v})`; g.globalAlpha = 0.35; g.lineWidth = 0.6 + rnd(k + 4);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd(k + 5) - 0.5) * 1.5); g.stroke();
    }
  }, { srgb: false, repeat: [1, 1] });
  return _brush;
}
// bead-blast speckle (anodised laptop shell): roughness variation and a faint colour noise
let _blast;
export function blastTex() {
  if (_blast) return _blast;
  _blast = canvasTex(512, 512, (g, w, h) => {
    const d = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = 150 + (rnd(i * 0.37) - 0.5) * 60; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
  }, { srgb: false, repeat: [6, 6] });
  return _blast;
}

export const M = {};
export function makeMaterials() {
  const brush = brushTex(), blast = blastTex();
  // anodised bead-blasted aluminium (laptop): satin, slightly anisotropic, bright chamfer is the same material catching the key light
  M.alu = new THREE.MeshPhysicalMaterial({ color: "#BCC2CA", metalness: 0.6, roughness: 0.42, roughnessMap: blast, anisotropy: 0.25, clearcoat: 0.15, clearcoatRoughness: 0.4, envMapIntensity: 1.0 });
  M.aluDark = new THREE.MeshPhysicalMaterial({ color: "#7E848C", metalness: 1, roughness: 0.5, roughnessMap: blast });
  M.chamfer = new THREE.MeshPhysicalMaterial({ color: "#C9CED6", metalness: 1, roughness: 0.26, roughnessMap: brush, anisotropy: 0.7 });
  // nickel-plated steel (connector shells): brushed, anisotropic
  M.steel = new THREE.MeshPhysicalMaterial({ color: "#A9AEB5", metalness: 1, roughness: 0.38, roughnessMap: brush, anisotropy: 0.6, side: THREE.DoubleSide });
  // gold plating (contacts): warm, low roughness, anisotropic streak along the contact
  M.gold = new THREE.MeshPhysicalMaterial({ color: "#E8BD62", metalness: 1, roughness: 0.22, roughnessMap: brush, anisotropy: 0.8, emissive: "#000000" });
  M.copper = new THREE.MeshPhysicalMaterial({ color: "#D08A57", metalness: 1, roughness: 0.32 });
  M.tin = new THREE.MeshPhysicalMaterial({ color: "#D9DCDF", metalness: 1, roughness: 0.28 });
  // glossy injection-moulded plastic: Pantone 300 C blue (#005EB8, research.md), black, yellow, red; clearcoat gives the
  // tight specular, sheen the soft subsurface-like falloff at grazing angles
  const plastic = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.5, sheenColor: new THREE.Color(c).lerp(new THREE.Color("#ffffff"), 0.35), sheenRoughness: 0.5, ...o });
  M.blue = plastic("#0A5CC0");
  M.black = plastic("#141518", { roughness: 0.45 });
  M.yellow = plastic("#F0BC1C");
  M.red = plastic("#D2252F");
  M.rubber = new THREE.MeshStandardMaterial({ color: "#0E0F11", roughness: 0.92 });
  M.jacket = new THREE.MeshPhysicalMaterial({ color: "#1D1F24", roughness: 0.55, clearcoat: 0.25, sheen: 0.4, sheenColor: new THREE.Color("#4A5060") });
  M.glassBlack = new THREE.MeshPhysicalMaterial({ color: "#050608", roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 });
  // x-ray glass for shells and the deck: fresnel-bright edges from the environment, see-through faces
  M.xglass = new THREE.MeshPhysicalMaterial({ color: "#BFE6FF", metalness: 0, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 2.2 });
  M.fr4 = new THREE.MeshStandardMaterial({ color: "#B9A777", roughness: 0.75 });
  M.silicon = new THREE.MeshPhysicalMaterial({ color: "#16181C", roughness: 0.55, clearcoat: 0.3 });
  M.ceramic = new THREE.MeshStandardMaterial({ color: "#8A7A62", roughness: 0.6 });
  M.ceramicDark = new THREE.MeshStandardMaterial({ color: "#2C2A27", roughness: 0.6 });
  M.paper = new THREE.MeshStandardMaterial({ color: "#F3F0E8", roughness: 0.9 });
  return M;
}

// a glowing copy of a material for a highlighted part: base stays physical, emissive carries the light (bloom picks it up)
export function glowable(base, col) {
  const m = base.clone(); m.emissive = new THREE.Color(col); m.emissiveIntensity = 0; m.userData.glowCol = col; return m;
}
export function setGlow(m, v, k = 2.4) { m.emissiveIntensity = v * k; }

// walnut desk: long straight grain along x, pores, darker flecks, satin finish (roughness follows the grain)
export function walnutTextures() {
  const W = 2048, H = 1024;
  const lines = [];
  for (let k = 0; k < 520; k++) lines.push({ y: rnd(k) * H, a: 0.04 + rnd(k + 3) * 0.16, w: 0.8 + rnd(k + 7) * 4.5, dark: k % 3 !== 0, f: 1 + rnd(k + 9) * 3, ph: rnd(k + 11) * 6 });
  const draw = (g, rough) => {
    const grd = g.createLinearGradient(0, 0, 0, H);
    if (rough) { g.fillStyle = "#7a7a7a"; g.fillRect(0, 0, W, H); }
    else { grd.addColorStop(0, "#3E2416"); grd.addColorStop(0.5, "#4D2E1B"); grd.addColorStop(1, "#38200F"); g.fillStyle = grd; g.fillRect(0, 0, W, H); }
    for (const L of lines) {
      g.globalAlpha = L.a; g.lineWidth = L.w;
      g.strokeStyle = rough ? (L.dark ? "#999" : "#5a5a5a") : (L.dark ? "#22120A" : "#7A4A2C");
      g.beginPath();
      for (let x = 0; x <= W; x += 32) { const y = L.y + Math.sin(x / W * Math.PI * 2 * L.f + L.ph) * 7 + Math.sin(x / 90 + L.ph) * 1.2; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let k = 0; k < 9000; k++) { g.fillStyle = rough ? "#aaa" : (k % 2 ? "#1E1008" : "#5E3820"); g.globalAlpha = 0.25; g.fillRect(rnd(k * 1.3) * W, rnd(k * 2.1) * H, 2 + rnd(k) * 9, 0.8); }
    g.globalAlpha = 1;
  };
  const map = canvasTex(W, H, (g) => draw(g, false), { repeat: [1, 1] });
  const rough = canvasTex(W, H, (g) => draw(g, true), { srgb: false, repeat: [1, 1] });
  return { map, rough };
}

// fade a material toward see-through (x-ray): v = 0 opaque .. 1 at `floor` opacity. Switching `transparent` recompiles
// the shader (three.js defines OPAQUE), so the flag only changes when it must.
export function fade(m, v, floor = 0.05) {
  const t = v > 0.001;
  if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
  m.opacity = 1 - (1 - floor) * v; m.depthWrite = v < 0.5;
}
