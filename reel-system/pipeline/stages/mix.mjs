// Stage 6: audio mix + final mux (rules/sound.md).
// voice + music bed (20 dB under, sidechain-ducked, extra duck on key lines) + sparse SFX -> loudness-normalised AAC, muxed with the H.264 picture.
import fs from "node:fs";
import path from "node:path";
import { ffmpeg, loudness, run } from "../lib/proc.mjs";
import { ROOT, readJson, writeJson } from "../lib/paths.mjs";
import { resolveShots, FPS } from "../lib/timeline.mjs";
import { makeMusic, makeSfx } from "./synth.mjs";

const MUSIC_UNDER_DB = 20;
const SFX_GAIN = 0.28; // about -11 dB from a 0.9-peak effect; effects are 0.1-0.5 s


// --- voice safety (owner 2026-12-13: "the voice gets cutoff from the beep") ---
const SR = 44100;
function pcm(file) {
  const r = run("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { binary: true });
  const b = r.stdout; return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
}
function writeWav(file, x) {
  const n = x.length, buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(file, buf);
}
const rmsDb = (x, a, b) => { let s = 0; a = Math.max(0, a); b = Math.min(x.length, b); for (let i = a; i < b; i++) s += x[i] * x[i]; return 10 * Math.log10(s / Math.max(1, b - a) + 1e-12); };
// Edited voice files (held pauses made by inserting digital silence) can leave a sliver of the next
// sentence's onset right before the inserted silence, which plays as a clipped-off syllable. Mute any
// sound fragment (< 0.3 s) that sits between real silence and a digital-silence run, and give the
// sound after each run a 15 ms fade-in so it never starts on a hard edge. The voice take is unchanged.
export function cleanVoice(src, out) {
  const x = Float32Array.from(pcm(src)), fixes = [], W = Math.round(0.02 * SR);
  let i = 0;
  while (i < x.length) {
    if (Math.abs(x[i]) > 1e-5) { i++; continue; }
    let j = i; while (j < x.length && Math.abs(x[j]) <= 1e-5) j++;
    if (j - i >= 0.2 * SR) {
      // look back for real silence (< -60 dB) within 0.3 s; mute the fragment between it and the run
      for (let k = i - W; k > i - 0.3 * SR && k > 0; k -= Math.round(W / 4)) {
        if (rmsDb(x, k, k + W) < -60) {
          if (rmsDb(x, k + W, i) > -70) { const f = Math.round(0.01 * SR); for (let n = k; n < i; n++) x[n] *= n < k + f ? 1 - (n - k) / f : 0; fixes.push({ muted_s: [+(k / SR).toFixed(3), +(i / SR).toFixed(3)] }); }
          break;
        }
      }
      if (j < x.length) { const f = Math.round(0.015 * SR); for (let n = 0; n < f && j + n < x.length; n++) x[j + n] *= n / f; fixes.push({ fade_in_s: +(j / SR).toFixed(3) }); }
    }
    i = j;
  }
  writeWav(out, x);
  return fixes;
}

export function pickMusic(cliMusic) {
  if (cliMusic) return path.resolve(cliMusic);
  const dir = path.join(ROOT, "music");
  if (fs.existsSync(dir)) {
    const f = fs.readdirSync(dir).filter((x) => /\.(wav|mp3|m4a|aac|flac|ogg)$/i.test(x)).sort()[0];
    if (f) return path.join(dir, f);
  }
  return null; // -> generated bed
}

export async function mix(P, { music: cliMusic } = {}) {
  const words = readJson(P.words);
  const { shots } = resolveShots(readJson(P.shots), words, FPS);
  const D = shots.duration_frames / FPS;
  const userMusic = pickMusic(cliMusic);
  const musicSrc = userMusic || makeMusic(P.music, D);
  const sfx = makeSfx(P.sfxDir);
  const voice = path.join(P.render, "voice-clean.wav");
  const voiceFixes = cleanVoice(P.voice, voice);

  // Key-line spans: from a key shot's first word to the next shot's start.
  const spans = [];
  shots.shots.forEach((s, i) => {
    if (!s.key) return;
    const a = (i === 0 ? 0 : s.frame) / FPS, b = (i + 1 < shots.shots.length ? shots.shots[i + 1].frame : shots.duration_frames) / FPS;
    spans.push([a, b]);
  });
  const keyExpr = spans.length ? spans.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join("+") : "0";

  // SFX events: shot changes + beats that ask for one; enforce >= 1.5 s spacing.
  const ev = [];
  shots.shots.forEach((s, i) => {
    if (s.sfx && sfx[s.sfx]) ev.push({ t: (i === 0 ? 0 : s.frame) / FPS, name: s.sfx });
    (s.beats || []).forEach((b) => { if (b.sfx && sfx[b.sfx]) ev.push({ t: b.frame / FPS, name: b.sfx }); });
  });
  ev.sort((a, b) => a.t - b.t);
  const sfxEv = [];
  for (const e of ev) if (!sfxEv.length || e.t - sfxEv[sfxEv.length - 1].t >= 1.5) sfxEv.push(e);
  // whoosh peaks mid-way: start it 0.12 s early so the swell lands on the cut
  sfxEv.forEach((e) => { e.at = Math.max(0, e.name === "whoosh" ? e.t - 0.12 : e.t); });
  // An effect never masks a word: while a word is audible (voice above -40 dBFS), the effect's loudest 20 ms sits >= 10 dB under the voice there.
  const vx = pcm(voice), W20 = Math.round(0.02 * SR);
  sfxEv.forEach((e) => {
    const fx = pcm(sfx[e.name]); let worst = -Infinity;
    for (const w of words) {
      const a = Math.max(w.start, e.at), b = Math.min(w.end, e.at + fx.length / SR);
      for (let t = a; t + 0.02 <= b; t += 0.01) {
        const o = Math.round((t - e.at) * SR), v = Math.round(t * SR), lv = rmsDb(vx, v, v + W20);
        if (lv < -40) continue; // the word's audible part only (not its silent edges)
        worst = Math.max(worst, 20 * Math.log10(SFX_GAIN) + rmsDb(fx, o, o + W20) - lv);
      }
    }
    e.gain = worst > -10 ? SFX_GAIN * Math.pow(10, (-10 - worst) / 20) : SFX_GAIN;
    e.under_voice_db = worst === -Infinity ? null : +(worst + 20 * Math.log10(e.gain / SFX_GAIN)).toFixed(1);
  });

  // 1) ducked music stem (unity gain), so loudness is measured after ducking
  const ducked = path.join(P.render, "music-ducked.wav");
  const pre = path.join(P.render, "music-pre.wav");
  ffmpeg(["-stream_loop", "-1", "-i", musicSrc, "-t", D.toFixed(3), "-af",
    `aresample=44100,aformat=channel_layouts=stereo,volume=enable='${keyExpr}':volume=0.63,afade=t=out:st=${Math.max(0, D - 0.25).toFixed(3)}:d=0.25`, pre]);
  ffmpeg(["-i", pre, "-i", voice, "-filter_complex",
    `[1:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=0:${D.toFixed(3)}[key];` +
    `[0:a][key]sidechaincompress=threshold=0.03:ratio=4:attack=25:release=350:makeup=1[out]`, "-map", "[out]", ducked]);

  // 2) levels: music stem sits MUSIC_UNDER_DB under the voice
  const Lv = loudness(voice);
  const Lm = loudness(ducked);
  const musicGainDb = Lv.I - MUSIC_UNDER_DB - Lm.I;

  // 3) mix + two-pass loudness normalisation to -14 LUFS
  const inputs = ["-i", voice, "-i", ducked];
  sfxEv.forEach((e) => inputs.push("-i", sfx[e.name]));
  let fc = `[0:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=0:${D.toFixed(3)}[v];[1:a]volume=${musicGainDb.toFixed(2)}dB[m];`;
  const sfxLabels = sfxEv.map((e, i) => {
    fc += `[${i + 2}:a]aformat=channel_layouts=stereo,adelay=${Math.round(e.at * 1000)}|${Math.round(e.at * 1000)},volume=${e.gain.toFixed(4)}[s${i}];`;
    return `[s${i}]`;
  });
  fc += `[v][m]${sfxLabels.join("")}amix=inputs=${2 + sfxLabels.length}:normalize=0:duration=first[mx]`;
  const premix = path.join(P.render, "premix.wav");
  ffmpeg([...inputs, "-filter_complex", fc, "-map", "[mx]", "-t", D.toFixed(3), premix]);
  const Lp = loudness(premix);
  // gain to -14 LUFS, then a limiter (4x oversampled peak detection) keeps true peak under -1.5 dBTP after AAC (limit -2.2 dBFS).
  // 20 ms look-ahead and 400 ms release with the delay compensated, so the limiter rides the voice smoothly
  // instead of chopping syllables (the old 3 ms / 60 ms limiter swung the voice up to 9.7 dB inside a word;
  // this one stays under ~1 dB at p95, measured voice vs final).
  const norm = `volume=${(-14 - Lp.I + 0.9).toFixed(2)}dB,aresample=192000,alimiter=limit=0.78:attack=20:release=400:level=false:asc=1:latency=1,aresample=48000`;
  ffmpeg(["-i", P.video, "-i", premix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", norm,
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", D.toFixed(3), "-movflags", "+faststart", P.final]);

  const report = {
    duration_s: +D.toFixed(3),
    music_source: userMusic ? path.relative(ROOT, userMusic) : "generated (pipeline/stages/synth.mjs)",
    voice_lufs: Lv.I, music_stem_lufs_before_gain: Lm.I, music_gain_db: +musicGainDb.toFixed(2),
    music_under_voice_db: MUSIC_UNDER_DB, key_line_spans_s: spans.map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)]),
    sfx: sfxEv.map((e) => ({ name: e.name, t: +e.t.toFixed(3), start: +e.at.toFixed(3), gain: +e.gain.toFixed(4), peak_vs_voice_db: e.under_voice_db })),
    voice_fixes: voiceFixes,
    premix_lufs: Lp.I,
  };
  writeJson(P.mixLog, report);
  console.log(`  mix: voice ${Lv.I} LUFS, music gain ${musicGainDb.toFixed(1)} dB (-> ${MUSIC_UNDER_DB} dB under), ${sfxEv.length} sfx, key-line ducks ${spans.length}`);
  return report;
}
