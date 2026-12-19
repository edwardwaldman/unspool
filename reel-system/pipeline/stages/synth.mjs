// Original audio made in code: an ambient music bed and short SFX (whoosh / pop / click). No samples, no licences needed.
import fs from "node:fs";
import path from "node:path";
import { ensureDir } from "../lib/paths.mjs";

const SR = 44100;

export function writeWav(file, L, R = L) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
  }
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, buf);
}

// deterministic PRNG so every render of a reel gets the same bed
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
function normalize(L, R, peak) {
  let m = 1e-9; for (let i = 0; i < L.length; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak / m; for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
}

/** Ambient bed: slow minor-key pad (detuned sines), sub, soft plucked arpeggio, air, stereo delay. */
export function makeMusic(file, seconds, { seed = 7, bpm = 92 } = {}) {
  const n = Math.ceil((seconds + 1) * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const rnd = rng(seed);
  // Am(add9) - Fmaj7 - C(add9) - G6, one chord per bar of 4 beats
  const chords = [[57, 60, 64, 71], [53, 57, 60, 64], [48, 55, 62, 64], [55, 59, 62, 64]];
  const bar = (60 / bpm) * 4;
  // pad
  for (let c = 0; c * bar < seconds + 1; c++) {
    const notes = chords[c % chords.length];
    const t0 = c * bar, len = bar + 1.6; // overlap into the next chord
    const i0 = Math.floor(t0 * SR), i1 = Math.min(n, Math.floor((t0 + len) * SR));
    notes.forEach((m, k) => {
      const f = midi(m), det = [0.9965, 1, 1.0035], ph = det.map(() => rnd() * 6.283);
      const pan = 0.5 + (k - 1.5) * 0.18;
      for (let i = i0; i < i1; i++) {
        const t = (i - i0) / SR;
        const env = Math.min(1, t / 1.4) * Math.min(1, Math.max(0, (len - t) / 1.6));
        let v = 0;
        det.forEach((d, j) => { v += Math.sin(6.283 * f * d * t + ph[j]) + 0.18 * Math.sin(2 * 6.283 * f * d * t + ph[j]); });
        v *= 0.05 * env * (1 + 0.15 * Math.sin(6.283 * 0.11 * (t0 + t) + k));
        L[i] += v * (1 - pan) * 1.4; R[i] += v * pan * 1.4;
      }
    });
    // sub on the root
    const root = midi(notes[0] - 24);
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const env = Math.min(1, t / 0.6) * Math.min(1, Math.max(0, (len - t) / 1.2));
      const v = 0.09 * env * Math.sin(6.283 * root * t);
      L[i] += v; R[i] += v;
    }
  }
  // plucked arpeggio, eighth notes, very soft
  const step = 60 / bpm / 2;
  for (let s = 0; s * step < seconds + 1; s++) {
    const c = Math.floor((s * step) / bar) % chords.length;
    const pat = [0, 2, 1, 3, 2, 1, 3, 2];
    if (rnd() < 0.18) continue; // breathe
    const m = chords[c][pat[s % 8]] + 12, f = midi(m);
    const i0 = Math.floor(s * step * SR), dur = 0.9, i1 = Math.min(n, i0 + Math.floor(dur * SR));
    const pan = 0.3 + 0.4 * rnd(), vel = 0.028 + 0.012 * rnd();
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const env = Math.min(1, t / 0.004) * Math.exp(-t * 5.5);
      const v = vel * env * (Math.sin(6.283 * f * t) + 0.3 * Math.sin(6.283 * 2 * f * t) * Math.exp(-t * 9));
      L[i] += v * (1 - pan); R[i] += v * pan;
    }
  }
  // air: low-passed noise, slow swell
  let lpL = 0, lpR = 0;
  for (let i = 0; i < n; i++) {
    lpL += 0.02 * ((rnd() * 2 - 1) - lpL); lpR += 0.02 * ((rnd() * 2 - 1) - lpR);
    const sw = 0.5 + 0.5 * Math.sin(6.283 * (i / SR) / 9);
    L[i] += lpL * 0.05 * sw; R[i] += lpR * 0.05 * sw;
  }
  // stereo feedback delay as a cheap space
  const dl = Math.floor(0.37 * SR), dr = Math.floor(0.41 * SR);
  for (let i = 0; i < n; i++) {
    if (i >= dl) L[i] += 0.3 * R[i - dl];
    if (i >= dr) R[i] += 0.3 * L[i - dr];
  }
  normalize(L, R, 0.7);
  writeWav(file, L, R);
  return file;
}

/** Short synthesized SFX. Returns {name: file}. */
export function makeSfx(dir) {
  ensureDir(dir);
  const out = {};
  const rnd = rng(11);
  // whoosh: noise through a band-pass sweeping up then down, pan sweep
  {
    const d = 0.5, n = Math.floor(d * SR), L = new Float32Array(n), R = new Float32Array(n);
    let low = 0, band = 0;
    for (let i = 0; i < n; i++) {
      const t = i / d / SR;
      const fc = 300 + 3800 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2;
      const F = 2 * Math.sin((Math.PI * fc) / SR), q = 0.35;
      const x = rnd() * 2 - 1;
      low += F * band; const high = x - low - q * band; band += F * high;
      const env = Math.sin(Math.PI * t) ** 1.6;
      const v = band * env * 0.9, pan = 0.2 + 0.6 * t;
      L[i] = v * (1 - pan); R[i] = v * pan;
    }
    normalize(L, R, 0.9); writeWav((out.whoosh = path.join(dir, "whoosh.wav")), L, R);
  }
  // pop: fast downward sine chirp + tiny transient
  {
    const d = 0.16, n = Math.floor(d * SR), L = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, f = 300 + 700 * Math.exp(-t * 45);
      ph += (6.283 * f) / SR;
      L[i] = Math.sin(ph) * Math.exp(-t * 30) * Math.min(1, t / 0.0015) + (i < 40 ? (rnd() * 2 - 1) * 0.3 : 0);
    }
    const R = L.slice(); normalize(L, R, 0.9); writeWav((out.pop = path.join(dir, "pop.wav")), L, R);
  }
  // click: short high blip, UI tap
  {
    const d = 0.06, n = Math.floor(d * SR), L = new Float32Array(n);
    let hp = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, x = rnd() * 2 - 1;
      hp = 0.7 * (hp + x - prev); prev = x;
      L[i] = (0.6 * Math.sin(6.283 * 2300 * t) + 0.5 * hp) * Math.exp(-t * 140);
    }
    const R = L.slice(); normalize(L, R, 0.9); writeWav((out.click = path.join(dir, "click.wav")), L, R);
  }
  return out;
}
