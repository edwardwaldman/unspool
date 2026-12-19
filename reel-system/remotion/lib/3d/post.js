// Renderer, lights and the camera look of the 3D kit: PBR with an image-based studio environment, a soft key light with
// shadows fitted to what the camera sees, a rim light, real motion blur (several sub-frame renders averaged over a 180°
// shutter when the camera moves fast), depth of field (BokehPass on the true depth buffer), bloom on emissive glows, and
// filmic tone mapping.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// renders the scene `n` times at sub-frame times (setSub(i, n) moves the world and camera) and averages them
class AccumPass extends Pass {
  constructor(scene, camera, w, h) {
    super();
    this.scene = scene; this.camera = camera; this.n = 1; this.setSub = () => {};
    this.needsSwap = false;
    this.tmp = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, k: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D tDiffuse; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv) * k; }",
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
    }));
  }
  render(renderer, writeBuffer, readBuffer) {
    const n = this.n;
    if (n <= 1) {
      this.setSub(0, 1);
      renderer.setRenderTarget(readBuffer); renderer.clear(); renderer.render(this.scene, this.camera);
      return;
    }
    renderer.setRenderTarget(readBuffer); renderer.setClearColor(0x000000, 0); renderer.clear();
    for (let i = 0; i < n; i++) {
      this.setSub(i, n);
      renderer.setRenderTarget(this.tmp); renderer.setClearColor(this.clear ?? 0x000000, 1); renderer.clear(); renderer.render(this.scene, this.camera);
      this.quad.material.uniforms.tDiffuse.value = this.tmp.texture; this.quad.material.uniforms.k.value = 1 / n;
      renderer.setRenderTarget(readBuffer); const ac = renderer.autoClear; renderer.autoClear = false; this.quad.render(renderer); renderer.autoClear = ac;
    }
    this.setSub(Math.floor(n / 2), n);   // leave the world at the centre time (for the depth pass)
  }
}

// a dark photo studio for reflections: black walls, one big soft key box, two thin strip lights, a warm low bounce
// (what makes metal read as metal: it reflects a few bright shapes on black, not a white room)
export function studioEnv() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: "#060708", side: THREE.BackSide })));
  const box = (w, h, col, k, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  box(26, 18, "#FFF3E2", 5.0, [-18, 26, 22], [0, 0, 0]);     // key softbox, high front-left
  box(4, 40, "#DCE8FF", 4.0, [30, 10, -14], [0, 0, 0]);      // strip, right-back (rims)
  box(3, 34, "#DCE8FF", 2.4, [-30, 8, -20], [0, 0, 0]);      // strip, left-back
  box(40, 8, "#FFFFFF", 1.2, [0, 34, -10], [0, 0, 0]);       // a soft top
  box(60, 20, "#6B4A30", 0.5, [0, -20, 10], [0, 0, 0]);      // warm bounce from the desk
  box(40, 10, "#E8EDF4", 0.3, [0, 2, 44], [0, 0, 0]);        // a big dim front card behind the camera (side panels read as metal, not black)
  return env;
}

export function createStage(canvas, w, h, { bg = "#050506", envIntensity = 0.9, exposure = 1.0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(studioEnv(), 0.02).texture;
  scene.environmentIntensity = envIntensity;
  const camera = new THREE.PerspectiveCamera(30, w / h, 1, 5000);

  // key light (warm, high front-left) with soft shadows; rim (cool, from behind); a low fill
  const key = new THREE.DirectionalLight("#FFF1DE", 2.6);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight("#BFD8FF", 1.4); scene.add(rim, rim.target);
  const fill = new THREE.HemisphereLight("#9DB0C8", "#2A1A10", 0.35); scene.add(fill);
  // a soft fill riding on the camera (a macro ring light): lights the inside of a port the key light cannot reach
  const cfill = new THREE.DirectionalLight("#FFF6EC", 0); scene.add(cfill); scene.add(cfill.target);
  // aim the lights from the camera's side and fit the shadow frustum to what is in view (macro and wide shots alike)
  const lightsFor = (pose, keyDir = [-0.55, 0.85, 0.6], rimDir = [0.4, 0.5, -0.9]) => {
    const t = new THREE.Vector3(...pose.tgt), R = Math.max(4, pose.dist * Math.tan((pose.fov * Math.PI) / 360) * 2.2);
    key.target.position.copy(t); rim.target.position.copy(t);
    key.position.copy(t).addScaledVector(new THREE.Vector3(...keyDir).normalize(), R * 3);
    rim.position.copy(t).addScaledVector(new THREE.Vector3(...rimDir).normalize(), R * 3);
    const sc = key.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = R * 0.5; sc.far = R * 6; sc.updateProjectionMatrix();
    key.target.updateMatrixWorld(); rim.target.updateMatrixWorld();
    cfill.position.copy(camera.position).add(new THREE.Vector3(pose.dist * 0.35, pose.dist * 0.8, 0)); cfill.target.position.set(...pose.tgt); cfill.intensity = (pose.fill ?? 0.5) * 0.9;
  };

  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  const accum = new AccumPass(scene, camera, w, h);
  accum.clear = new THREE.Color(bg);
  const bokeh = new BokehPass(scene, camera, { focus: 100, aperture: 0.0, maxblur: 0.012 });
  const bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.22, 0.18, 4.0);
  composer.addPass(accum); composer.addPass(bokeh); composer.addPass(bloom); composer.addPass(new OutputPass());
  return { renderer, scene, camera, composer, accum, bokeh, bloom, key, rim, fill, cfill, lightsFor };
}
