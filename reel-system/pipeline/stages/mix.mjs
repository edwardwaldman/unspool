// Stage 6: audio mix + final mux (rules/sound.md).
// voice + music bed (20 dB under, sidechain-ducked, extra duck on key lines) + sparse SFX -> loudness-normalised AAC, muxed with the H.264 picture.
import fs from "node:fs";
import path from "node:path";
import { ffmpeg, loudness } from "../lib/proc.mjs";
import { ROOT, readJson, writeJson } from "../lib/paths.mjs";
import { resolveShots, FPS } from "../lib/timeline.mjs";
import { makeMusic, makeSfx } from "./synth.mjs";

const MUSIC_UNDER_DB = 20;
const SFX_GAIN = 0.28; // about -11 dB from a 0.9-peak effect; effects are 0.1-0.5 s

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

  // 1) ducked music stem (unity gain), so loudness is measured after ducking
  const ducked = path.join(P.render, "music-ducked.wav");
  const pre = path.join(P.render, "music-pre.wav");
  ffmpeg(["-stream_loop", "-1", "-i", musicSrc, "-t", D.toFixed(3), "-af",
    `aresample=44100,aformat=channel_layouts=stereo,volume=enable='${keyExpr}':volume=0.63,afade=t=out:st=${Math.max(0, D - 0.25).toFixed(3)}:d=0.25`, pre]);
  ffmpeg(["-i", pre, "-i", P.voice, "-filter_complex",
    `[1:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=0:${D.toFixed(3)}[key];` +
    `[0:a][key]sidechaincompress=threshold=0.03:ratio=4:attack=25:release=350:makeup=1[out]`, "-map", "[out]", ducked]);

  // 2) levels: music stem sits MUSIC_UNDER_DB under the voice
  const Lv = loudness(P.voice);
  const Lm = loudness(ducked);
  const musicGainDb = Lv.I - MUSIC_UNDER_DB - Lm.I;

  // 3) mix + two-pass loudness normalisation to -14 LUFS
  const inputs = ["-i", P.voice, "-i", ducked];
  sfxEv.forEach((e) => inputs.push("-i", sfx[e.name]));
  let fc = `[0:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=0:${D.toFixed(3)}[v];[1:a]volume=${musicGainDb.toFixed(2)}dB[m];`;
  const sfxLabels = sfxEv.map((e, i) => {
    fc += `[${i + 2}:a]aformat=channel_layouts=stereo,adelay=${Math.round(e.at * 1000)}|${Math.round(e.at * 1000)},volume=${SFX_GAIN}[s${i}];`;
    return `[s${i}]`;
  });
  fc += `[v][m]${sfxLabels.join("")}amix=inputs=${2 + sfxLabels.length}:normalize=0:duration=first[mx]`;
  const premix = path.join(P.render, "premix.wav");
  ffmpeg([...inputs, "-filter_complex", fc, "-map", "[mx]", "-t", D.toFixed(3), premix]);
  const Lp = loudness(premix);
  // gain to -14 LUFS, then a limiter (4x oversampled peak detection) keeps true peak under -1.5 dBTP
  const norm = `volume=${(-14 - Lp.I + 0.6).toFixed(2)}dB,aresample=192000,alimiter=limit=0.82:attack=3:release=60:level=false:asc=1,aresample=48000`;
  ffmpeg(["-i", P.video, "-i", premix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", norm,
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", D.toFixed(3), "-movflags", "+faststart", P.final]);

  const report = {
    duration_s: +D.toFixed(3),
    music_source: userMusic ? path.relative(ROOT, userMusic) : "generated (pipeline/stages/synth.mjs)",
    voice_lufs: Lv.I, music_stem_lufs_before_gain: Lm.I, music_gain_db: +musicGainDb.toFixed(2),
    music_under_voice_db: MUSIC_UNDER_DB, key_line_spans_s: spans.map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)]),
    sfx: sfxEv.map((e) => ({ name: e.name, t: +e.t.toFixed(3), start: +e.at.toFixed(3) })),
    premix_lufs: Lp.I,
  };
  writeJson(P.mixLog, report);
  console.log(`  mix: voice ${Lv.I} LUFS, music gain ${musicGainDb.toFixed(1)} dB (-> ${MUSIC_UNDER_DB} dB under), ${sfxEv.length} sfx, key-line ducks ${spans.length}`);
  return report;
}
