// Stage 3: one ElevenLabs take with character timestamps -> voice.mp3 + words.json [{word,start,end}].
// Never regenerates on its own: if voice.mp3 exists the stage stops unless --regen-voice is passed (every take costs credits).
import fs from "node:fs";
import path from "node:path";
import { need, setting } from "../lib/env.mjs";
import { voiceText } from "./script.mjs";
import { ffmpeg, hasFilter, duration } from "../lib/proc.mjs";
import { ensureDir, writeJson } from "../lib/paths.mjs";

export const DEFAULT_VOICE = { id: "QlCjkPJUp6HlitA0KpSD", name: "Teke - Documentary Narrator" }; // same voice as brand/ads
const TARGET_WPS = 2.7, MIN_WPS = 2.55, MAX_STRETCH = 1.15;

// ElevenLabs character alignment -> words (split on whitespace; punctuation stays on its word).
export function alignmentToWords(al) {
  const words = [];
  let cur = null;
  al.characters.forEach((ch, i) => {
    const s = al.character_start_times_seconds[i], e = al.character_end_times_seconds[i];
    if (/\s/.test(ch)) { if (cur) { words.push(cur); cur = null; } return; }
    if (!cur) cur = { word: ch, start: s, end: e };
    else { cur.word += ch; cur.end = e; }
  });
  if (cur) words.push(cur);
  return words.map((w) => ({ word: w.word, start: +w.start.toFixed(3), end: +w.end.toFixed(3) }));
}

export async function voice(P, { regen = false } = {}) {
  if (fs.existsSync(P.voice) && !regen) {
    console.log("  voice.mp3 already exists: keeping it (pass --regen-voice to pay for a new take)");
    return JSON.parse(fs.readFileSync(P.words, "utf8"));
  }
  const text = voiceText(fs.readFileSync(P.script, "utf8"));
  const voiceId = setting("VOICE_ID", DEFAULT_VOICE.id);
  const model = setting("VOICE_MODEL", "eleven_v4");
  const body = { text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.3 } };
  // The raw response is kept, so a crash after a paid take never means paying for it again.
  const cache = path.join(P.render, "tts-response.json");
  let j = null;
  if (fs.existsSync(cache) && !regen) {
    const c = JSON.parse(fs.readFileSync(cache, "utf8"));
    if (c.request?.text === text && c.request?.voice_id === voiceId) { j = c.response; console.log("  re-using the saved take in render/tts-response.json (no new request)"); }
  }
  if (!j) {
    const apiKey = need("ELEVENLABS_API_KEY", "text-to-speech");
    console.log(`  ElevenLabs: ${text.split(/\s+/).length} words, ${text.length} chars, voice ${voiceId}, ${model} (one take)`);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 400)}`);
    j = await res.json();
    ensureDir(P.render);
    fs.writeFileSync(cache, JSON.stringify({ request: { text, voice_id: voiceId, model }, response: j }));
  }
  ensureDir(path.dirname(P.voiceRaw));
  fs.writeFileSync(P.voiceRaw, Buffer.from(j.audio_base64, "base64"));
  let words = alignmentToWords(j.alignment);

  // Pace: speed up (pitch kept) only if the take is slower than the rules allow. No pause cuts, no word moves.
  const span = words[words.length - 1].end - words[0].start;
  const wps = words.length / span;
  let factor = 1;
  if (wps < MIN_WPS) factor = Math.min(MAX_STRETCH, TARGET_WPS / wps);
  if (factor > 1.001) {
    const filt = hasFilter("rubberband") ? `rubberband=tempo=${factor.toFixed(4)}:pitchq=quality` : `atempo=${factor.toFixed(4)}`;
    ffmpeg(["-i", P.voiceRaw, "-af", filt, "-c:a", "libmp3lame", "-b:a", "192k", P.voice]);
    words = words.map((w) => ({ word: w.word, start: +(w.start / factor).toFixed(3), end: +(w.end / factor).toFixed(3) }));
  } else {
    fs.copyFileSync(P.voiceRaw, P.voice);
  }
  writeJson(P.words, words);
  writeJson(P.voiceMeta, {
    engine: "ElevenLabs text-to-speech with-timestamps", voice_id: voiceId, voice_name: voiceId === DEFAULT_VOICE.id ? DEFAULT_VOICE.name : undefined,
    model, voice_settings: body.voice_settings, text, characters: text.length, words: words.length,
    take_wps: +wps.toFixed(2), stretch: +factor.toFixed(4), final_wps: +(wps * factor).toFixed(2),
    duration_s: +duration(P.voice).toFixed(3), made_at: new Date().toISOString(),
  });
  console.log(`  take: ${wps.toFixed(2)} words/s${factor > 1 ? ` -> sped up x${factor.toFixed(3)} to ${(wps * factor).toFixed(2)}` : ""}, ${words.length} words`);
  return words;
}
