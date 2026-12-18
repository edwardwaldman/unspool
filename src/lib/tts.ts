import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mp3Duration } from "./mp3";
import { bareFrames, cutTake, frameLevels, joinLines, mp3Frames, type CharAlignment } from "./take-cut";
import { ChunkReader, StreamedTake, type StreamChunk } from "./take-stream";
import { resolveFfmpeg } from "./video/render";
import { estimateDuration, estimateWordFractions, splitWords } from "./timing";
import { INWORLD_MAX_CHARS, INWORLD_URL, inworldRequestBody, parseInworld, type InworldResponse } from "./tts-inworld";
import { logVoiceRequest } from "./voice-log";
import { characterCost, type VoiceLog } from "./voice-usage";
import { alignWordStarts } from "./word-align";

export type { VoiceLog, VoiceSource } from "./voice-usage";

export type TtsResult = {
  audio: Buffer;
  duration: number;
  words: number[];
  exact: boolean;
};

type Provider = "openai" | "elevenlabs" | "inworld" | "none";

// OpenAI shuts down tts-1, tts-1-hd and every gpt-4o-mini-tts snapshot on 2027-01-06, and whisper-1 (the only model
// that gives word timings) on 2027-02-26. After those dates the calls only fail, so they aren't made at all.
const OPENAI_SPEECH_ENDS = Date.parse("2027-01-06T00:00:00Z");
const WHISPER_ENDS = Date.parse("2027-02-26T00:00:00Z");
export const openaiSpeechAvailable = (now = Date.now()) => now < OPENAI_SPEECH_ENDS && Boolean(process.env.OPENAI_API_KEY);
const whisperAvailable = (now = Date.now()) => now < WHISPER_ENDS;
const elevenlabsAvailable = () => Boolean(process.env.ELEVENLABS_API_KEY);
/** The standby voice (src/lib/tts-inworld.ts): dormant until the owner sets INWORLD_API_KEY. */
const inworldAvailable = () => Boolean(process.env.INWORLD_API_KEY?.trim());

let warned = "";
function warnOnce(msg: string) {
  if (warned === msg) return;
  warned = msg;
  console.warn(`[tts] ${msg}`);
}

/**
 * The main voice. Only TTS_PROVIDER picks it ("elevenlabs", "inworld", "openai" or "none"): adding ELEVENLABS_API_KEY
 * alone used to switch every new reel to ElevenLabs on the spot. Unset, it stays OpenAI while OpenAI's speech models
 * exist, and moves to ElevenLabs (when its key is set), then Inworld (when its key is set), once they shut down. A
 * provider named without its key falls back to the next one instead of leaving every reel silent.
 */
export function ttsProvider(now = Date.now()): Provider {
  const want = process.env.TTS_PROVIDER?.trim().toLowerCase();
  const el = elevenlabsAvailable();
  const iw = inworldAvailable();
  const oa = openaiSpeechAvailable(now);
  if (want === "none") return "none";
  if (want === "elevenlabs") {
    if (el) return "elevenlabs";
    warnOnce(`TTS_PROVIDER=elevenlabs but ELEVENLABS_API_KEY is not set: using ${iw ? "Inworld" : "OpenAI"}`);
    return iw ? "inworld" : oa ? "openai" : "none";
  }
  if (want === "inworld") {
    if (iw) return "inworld";
    warnOnce(`TTS_PROVIDER=inworld but INWORLD_API_KEY is not set: using ${el ? "ElevenLabs" : "OpenAI"}`);
    return el ? "elevenlabs" : oa ? "openai" : "none";
  }
  if (want && want !== "openai") warnOnce(`unknown TTS_PROVIDER "${want}", treated as unset`);
  if (oa) return "openai";
  const next: Provider = el ? "elevenlabs" : iw ? "inworld" : "none";
  if (want === "openai" && next !== "none") warnOnce(`${now >= OPENAI_SPEECH_ENDS ? "OpenAI's speech models have shut down" : "TTS_PROVIDER=openai but OPENAI_API_KEY is not set"}: using ${next === "elevenlabs" ? "ElevenLabs" : "Inworld"}`);
  return next;
}

/**
 * Who voices a line, in order, starting from the main voice: ElevenLabs → Inworld → OpenAI (until its speech models
 * shut down) → silent. Only providers with a key (and OpenAI before its shutdown) are listed.
 */
export function voiceOrder(main: Provider, now = Date.now()): Provider[] {
  if (main === "none") return [];
  const chain: Provider[] = main === "openai" ? ["openai", "elevenlabs", "inworld"] : main === "inworld" ? ["inworld", "elevenlabs", "openai"] : ["elevenlabs", "inworld", "openai"];
  return chain.filter((p) => (p === "elevenlabs" ? elevenlabsAvailable() : p === "inworld" ? inworldAvailable() : openaiSpeechAvailable(now)));
}

const VOICE_STYLE =
  "Energetic, warm, confident short-form creator voice. Fast but clear, like a top TikTok explainer. Punch the key words, smile in the voice, no announcer cadence.";

async function openaiSpeech(text: string): Promise<TtsResult> {
  /** Consistent voice by default; set OPENAI_TTS_MODEL=gpt-4o-mini-tts for the styled (but less consistent) one. */
  const model = process.env.OPENAI_TTS_MODEL?.trim() || "tts-1-hd";
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      voice: process.env.OPENAI_TTS_VOICE ?? "nova",
      input: text,
      // Only the gpt-4o voices take style instructions, and they read them a little differently on every call,
      // which made one reel's segments sound like different takes. tts-1-hd has no style prompt: same voice every time.
      ...(model.startsWith("gpt-4o") ? { instructions: VOICE_STYLE } : {}),
      // 1.0: any other speed is a time-stretch done after the voice is made, which gives the clip a processed edge.
      // A faster pace is the listener's own Speed setting.
      speed: Number(process.env.OPENAI_TTS_SPEED ?? 1),
      response_format: "mp3",
    }),
    // A hung voice call can't hold the reel job (or a repair run) until the platform kills it mid-way.
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`OpenAI TTS failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const audio = Buffer.from(await res.arrayBuffer());
  const duration = mp3Duration(audio) ?? estimateDuration(text);
  // OpenAI's speech API returns no timings; estimates drift (pauses, numbers, symbols), so captions lagged the
  // voice. Transcribe the clip with word timestamps and line them up with the script instead.
  const timed = whisperAvailable()
    ? await wordTimesFromAudio(audio, text, duration).catch((err) => {
        console.error("[tts] word timing failed, using estimates", (err as Error).message?.slice(0, 200));
        return null;
      })
    : null;
  return { audio, duration, words: timed ?? estimateWordFractions(text), exact: Boolean(timed) };
}

/**
 * Word start times (fractions of the clip) for `text`, from a word-level transcription of the audio, lined up with
 * the script by alignWordStarts (src/lib/word-align.ts). Null when too few words match.
 */
async function wordTimesFromAudio(audio: Buffer, text: string, duration: number): Promise<number[] | null> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "clip.mp3");
  form.append("model", "whisper-1");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  form.append("prompt", text.slice(0, 800));
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`transcription ${res.status}: ${(await res.text()).slice(0, 150)}`);
  const body = (await res.json()) as { words?: { word: string; start: number }[] };
  return alignWordStarts(splitWords(text), body.words ?? [], duration, estimateWordFractions(text).map((f) => f * duration));
}

// ---------------------------------------------------------------------------
// ElevenLabs
// ---------------------------------------------------------------------------

/** The voice, overridable with ELEVENLABS_VOICE_ID (the owner's pick from the ElevenLabs voice library). */
const elevenVoice = () => process.env.ELEVENLABS_VOICE_ID?.trim() || "21m00Tcm4TlvDq8ikWAM";
const elevenModel = () => process.env.ELEVENLABS_MODEL?.trim() || "eleven_v4";
/**
 * Pipeline flag voice_model: the ElevenLabs model id it names ("eleven_v4_turbo"), or undefined (unset, or not an
 * ElevenLabs model id), which keeps ELEVENLABS_MODEL / eleven_v4.
 */
export function voiceModelFrom(flag: unknown): string | undefined {
  const id = typeof flag === "string" ? flag.trim() : "";
  return /^eleven_[a-z0-9_]{1,40}$/.test(id) ? id : undefined;
}
/** Steady settings, the same for every reel: ElevenLabs' recommended starting point, with style at 0 (higher made the
 * delivery drift from line to line and slowed it down).  Speed 1.1 (ElevenLabs paces it natively, no stretching): owner asked for quicker reels. */
const ELEVEN_SETTINGS = { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: 1.1 };

/** ISO 639-1 codes for the language names the planner writes ("Slovak"), for the models that take a language. */
const LANGUAGE_CODES: Record<string, string> = {
  arabic: "ar", bulgarian: "bg", chinese: "zh", mandarin: "zh", croatian: "hr", czech: "cs", danish: "da", dutch: "nl", filipino: "fil",
  finnish: "fi", french: "fr", german: "de", greek: "el", hebrew: "he", hindi: "hi", hungarian: "hu", indonesian: "id", italian: "it",
  japanese: "ja", korean: "ko", malay: "ms", norwegian: "no", polish: "pl", portuguese: "pt", romanian: "ro", russian: "ru", serbian: "sr",
  slovak: "sk", slovenian: "sl", spanish: "es", swedish: "sv", tamil: "ta", thai: "th", turkish: "tr", ukrainian: "uk", vietnamese: "vi",
  catalan: "ca", estonian: "et", latvian: "lv", lithuanian: "lt", icelandic: "is", irish: "ga", welsh: "cy", bengali: "bn", urdu: "ur",
  persian: "fa", farsi: "fa", swahili: "sw", afrikaans: "af",
};

/** language_code for a document's language: omitted for English, unknown names and models that refuse the field. */
export function elevenLanguageCode(language: string | null | undefined, model = elevenModel()): string | undefined {
  if (!language || /multilingual_v[12]|monolingual/.test(model)) return undefined;
  const name = language.trim().toLowerCase().split(/[\s(,/]/)[0] ?? "";
  if (!name || name === "english" || name === "en") return undefined;
  if (/^[a-z]{2}$/.test(name)) return name;
  return LANGUAGE_CODES[name];
}

/** A fixed seed per reel (0..2^32-1), so a re-voice of the same reel comes out as close to the same read as the
 * provider allows. */
export function seedFor(id: string): number {
  return createHash("sha256").update(id).digest().readUInt32BE(0);
}

/** v4 reads square-bracketed words as performance cues ("[laughs]"); script text is only ever meant to be read. */
const unbracket = (t: string) => t.replace(/\[/g, "(").replace(/\]/g, ")");

/** `model`: pipeline flag voice_model (voiceModelFrom), in place of ELEVENLABS_MODEL / eleven_v4. */
type ElevenOpts = { language?: string | null; seed?: number; previous?: string; next?: string; timeoutMs?: number; model?: string; log?: VoiceLog };

/**
 * One ElevenLabs request. Every request, failed ones too, is saved as a pipeline_timings row (src/lib/voice-log.ts)
 * with what asked for it (`o.log`), the characters sent, the character-cost ElevenLabs charged, the model and the time.
 */
async function elevenlabsRequest(text: string, o: ElevenOpts, kind: "take" | "line" = "line"): Promise<{ audio: Buffer; alignment: CharAlignment | null }> {
  const model = o.model || elevenModel();
  const t0 = Date.now();
  let status = 0;
  let billed: number | null = null;
  let audioSeconds: number | null = null;
  try {
    const res = await elevenlabsFetch(text, o, model);
    status = res.status;
    billed = characterCost(res.headers.get("character-cost"));
    if (!res.ok) throw new Error(`ElevenLabs TTS failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as { audio_base64: string; alignment?: CharAlignment | null };
    const audio = Buffer.from(body.audio_base64, "base64");
    audioSeconds = mp3Duration(audio);
    return { audio, alignment: body.alignment ?? null };
  } finally {
    const ok = status >= 200 && status < 300 && audioSeconds !== null;
    logVoiceRequest({ provider: "elevenlabs", model, kind, characters: text.length, billed, ms: Date.now() - t0, ok, status, audioSeconds }, o.log);
  }
}

async function elevenlabsFetch(text: string, o: ElevenOpts, model: string, stream?: { signal: AbortSignal }): Promise<Response> {
  const language_code = elevenLanguageCode(o.language, model);
  // The streaming endpoint takes the same request and bills the same characters; it sends the take as it's read.
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoice())}/${stream ? "stream/" : ""}with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: model,
      voice_settings: ELEVEN_SETTINGS,
      apply_text_normalization: "auto",
      ...(o.seed !== undefined ? { seed: o.seed } : {}),
      ...(language_code ? { language_code } : {}),
      // Line by line, the neighbouring lines are passed so each one is read as part of the same passage.
      ...(o.previous ? { previous_text: unbracket(o.previous) } : {}),
      ...(o.next ? { next_text: unbracket(o.next) } : {}),
    }),
    signal: stream ? AbortSignal.any([stream.signal, AbortSignal.timeout(o.timeoutMs ?? 60_000)]) : AbortSignal.timeout(o.timeoutMs ?? 60_000),
  });
}

/** A streamed take that has sent nothing for this long has stalled: it's given up (its remaining lines are read again). */
const STREAM_IDLE_MS = 10_000;

/**
 * One ElevenLabs take through the streaming endpoint (pipeline flag stream_reel_one): each object of the stream is
 * handed to `onChunk` as it arrives. Saved as a pipeline_timings row like every request (its note says stream=1).
 */
async function elevenlabsStreamRequest(text: string, o: ElevenOpts, onChunk: (c: StreamChunk) => void): Promise<void> {
  const model = o.model || elevenModel();
  const t0 = Date.now();
  let status = 0;
  let billed: number | null = null;
  let audioBytes = 0;
  let complete = false;
  const idle = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const awake = () => {
    clearTimeout(timer);
    timer = setTimeout(() => idle.abort(new Error("ElevenLabs stream stalled (timeout)")), STREAM_IDLE_MS);
  };
  try {
    awake();
    const res = await elevenlabsFetch(text, o, model, { signal: idle.signal });
    status = res.status;
    billed = characterCost(res.headers.get("character-cost"));
    if (!res.ok) throw new Error(`ElevenLabs TTS failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    if (!res.body) throw new Error("ElevenLabs stream came back without a body");
    const reader = res.body.getReader();
    const chunks = new ChunkReader();
    const take = (c: StreamChunk) => {
      if (c.audio_base64) audioBytes += Math.floor((c.audio_base64.length * 3) / 4);
      onChunk(c);
    };
    for (;;) {
      awake();
      const { value, done } = await reader.read();
      if (done) break;
      if (value) chunks.push(value).forEach(take);
    }
    chunks.end().forEach(take);
    complete = true;
  } finally {
    clearTimeout(timer);
    // The audio's length from its size at 128 kbps (only for the row: the take's own frames are counted when it's cut).
    const audioSeconds = complete && audioBytes > 0 ? (audioBytes * 8) / 128_000 : null;
    const ok = status >= 200 && status < 300 && audioSeconds !== null;
    logVoiceRequest({ provider: "elevenlabs", model, kind: "take", characters: text.length, billed, ms: Date.now() - t0, ok, status, audioSeconds, stream: true }, o.log);
  }
}

/**
 * Each MP3 frame's level, decoded with ffmpeg (the ffmpeg-static binary every voicing route ships, next.config.ts), so
 * the cut follows the real sound. Undefined when ffmpeg isn't there: the cut then goes by the timings alone.
 */
async function takeLevels(mp3: Buffer): Promise<number[] | undefined> {
  const frames = mp3Frames(mp3);
  if (!frames.length) return undefined;
  try {
    const bin = await resolveFfmpeg();
    const pcm = await new Promise<Buffer>((resolve, reject) => {
      const p = spawn(bin, ["-v", "error", "-f", "mp3", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "pipe:1"]);
      const chunks: Buffer[] = [];
      const timer = setTimeout(() => p.kill("SIGKILL"), 15_000);
      p.stdout.on("data", (c: Buffer) => chunks.push(c));
      p.on("error", reject);
      p.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0) resolve(Buffer.concat(chunks));
        else reject(new Error(`ffmpeg exited ${code}`));
      });
      p.stdin.on("error", () => undefined);
      p.stdin.end(bareFrames(mp3, frames));
    });
    const bytes = Uint8Array.from(pcm); // aligned copy for the 16-bit view
    return frameLevels(new Int16Array(bytes.buffer, 0, bytes.length >> 1), frames[0].samples);
  } catch (err) {
    console.warn("[tts] couldn't measure the take, cutting by the timings alone", (err as Error).message?.slice(0, 200));
    return undefined;
  }
}

/** One line through ElevenLabs, trimmed to a short pad at each end, with word timings from its character timings. */
async function elevenlabsSpeech(text: string, o: ElevenOpts = {}): Promise<TtsResult> {
  const sent = unbracket(text);
  const { audio, alignment } = await elevenlabsRequest(sent, o);
  if (alignment?.characters?.length) {
    try {
      const [clip] = cutTake(audio, sent, [[0, sent.length]], alignment, { levels: await takeLevels(audio) });
      return { audio: clip.audio, duration: clip.duration, words: clip.words, exact: true };
    } catch (err) {
      console.warn("[tts] elevenlabs line timings unusable, keeping the clip as it came", (err as Error).message);
    }
  }
  return { audio, duration: mp3Duration(audio) ?? estimateDuration(text), words: estimateWordFractions(text), exact: false };
}

/** A streamed take that broke part-way: `voiced` lines (from the first) were already handed over, the rest weren't. */
class TakeBroke extends Error {
  readonly reason: Error;
  readonly voiced: number;
  constructor(reason: Error, voiced: number) {
    super(reason.message);
    this.name = reason.name;
    this.reason = reason;
    this.voiced = voiced;
  }
}

/**
 * The whole reel in one ElevenLabs take read through the streaming endpoint (pipeline flag stream_reel_one): each line is
 * cut and handed to `onLine` as soon as the pause after it has arrived (src/lib/take-stream.ts), the last one when the
 * take ends. Resolves with every line's clip; a take that breaks part-way rejects with TakeBroke.
 */
async function elevenlabsTakeStreamed(lines: string[], o: ElevenOpts, onLine: (i: number, r: TtsResult) => void): Promise<TtsResult[]> {
  const { text, ranges } = joinLines(lines.map(unbracket));
  if (text.length > 5000) throw new Error("take too long for one request");
  const take = new StreamedTake(text, ranges);
  const out: TtsResult[] = [];
  let cut = 0;
  /** Cutting line by line stopped (timings that don't fit a prefix): the rest come from the whole take at the end. */
  let wholeOnly = false;
  let working: Promise<void> = Promise.resolve();
  const cutReady = async () => {
    if (wholeOnly) return;
    // The take as it is now: chunks that arrive while it's measured don't change what's cut.
    const now = take.snapshot();
    const ready = Math.min(now.cuttable(), lines.length - 1);
    if (ready <= cut) return;
    try {
      const levels = await takeLevels(now.mp3());
      for (; cut < ready; cut++) {
        const c = now.cutLine(cut, { levels });
        out[cut] = { audio: c.audio, duration: c.duration, words: c.words, exact: true };
        onLine(cut, out[cut]);
      }
    } catch (err) {
      wholeOnly = true;
      console.warn("[tts] couldn't cut the streamed take line by line, waiting for all of it", (err as Error).message?.slice(0, 200));
    }
  };
  try {
    await elevenlabsStreamRequest(text, { ...o, timeoutMs: 120_000 }, (chunk) => {
      take.add(chunk);
      working = working.then(cutReady);
    });
  } catch (err) {
    await working;
    throw new TakeBroke(err as Error, cut);
  }
  await working;
  try {
    if (!take.alignment().characters.length) throw new Error("take came back without timings");
    const all = take.cutAll({ levels: await takeLevels(take.mp3()) });
    for (let k = cut; k < lines.length; k++) {
      out[k] = { audio: all[k].audio, duration: all[k].duration, words: all[k].words, exact: true };
      onLine(k, out[k]);
    }
  } catch (err) {
    throw new TakeBroke(err as Error, cut);
  }
  return out;
}

/** The whole reel in one ElevenLabs take, cut into one clip per line at the pauses between them. */
async function elevenlabsTake(lines: string[], o: ElevenOpts): Promise<TtsResult[]> {
  const { text, ranges } = joinLines(lines.map(unbracket));
  // Far under the per-request cap; a reel this long is voiced line by line instead.
  if (text.length > 5000) throw new Error("take too long for one request");
  const { audio, alignment } = await elevenlabsRequest(text, { ...o, timeoutMs: 120_000 }, "take");
  if (!alignment?.characters?.length) throw new Error("take came back without timings");
  return cutTake(audio, text, ranges, alignment, { levels: await takeLevels(audio) }).map((c) => ({ audio: c.audio, duration: c.duration, words: c.words, exact: true }));
}

// ---------------------------------------------------------------------------
// Inworld (the standby voice, src/lib/tts-inworld.ts)
// ---------------------------------------------------------------------------

const inworldVoice = () => process.env.INWORLD_VOICE_ID?.trim() || "Ashley";
const inworldModel = () => process.env.INWORLD_MODEL?.trim() || "inworld-tts-2";

type InworldLineOpts = { language?: string | null; previous?: string; log?: VoiceLog };

async function inworldRequest(text: string, o: InworldLineOpts, language: string | undefined): Promise<InworldResponse> {
  const model = inworldModel();
  const t0 = Date.now();
  let status = 0;
  let billed: number | null = null;
  let audioSeconds: number | null = null;
  try {
    const res = await fetch(INWORLD_URL, {
      method: "POST",
      // The key is the Base64 credential from the Inworld Portal, sent as it is.
      headers: { Authorization: `Basic ${process.env.INWORLD_API_KEY!.trim()}`, "Content-Type": "application/json" },
      body: JSON.stringify(inworldRequestBody(text, { voiceId: inworldVoice(), modelId: model, language, previous: o.previous && unbracket(o.previous) })),
      signal: AbortSignal.timeout(60_000),
    });
    status = res.status;
    if (!res.ok) throw new Error(`Inworld TTS failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as InworldResponse;
    const parsed = parseInworld(body);
    billed = parsed.billed;
    audioSeconds = mp3Duration(parsed.audio);
    return body;
  } finally {
    const ok = status >= 200 && status < 300 && audioSeconds !== null;
    logVoiceRequest({ provider: "inworld", model, kind: "line", characters: text.length, billed, ms: Date.now() - t0, ok, status, audioSeconds }, o.log);
  }
}

/** One line through Inworld, with word timings from the word timestamps it returns (lined up with the script). */
async function inworldSpeech(text: string, o: InworldLineOpts = {}): Promise<TtsResult> {
  const sent = unbracket(text).slice(0, INWORLD_MAX_CHARS);
  // ISO 639-1 codes are BCP-47 tags too; English and unknown languages are left to Inworld's detection.
  const language = elevenLanguageCode(o.language, "inworld");
  const body = await inworldRequest(sent, o, language).catch((err: Error) => {
    // A language Inworld doesn't take is refused (400): read it again with the language left to its detection.
    if (language && /\(400\)/.test(err.message)) return inworldRequest(sent, o, undefined);
    throw err;
  });
  const { audio, words, lastEnd } = parseInworld(body);
  return inworldResult(text, audio, words, lastEnd, mp3Duration(audio));
}

/**
 * Inworld's audio and timed words as the result every voice gives: word start fractions for each script word, exact
 * when enough words line up, the estimates otherwise.
 */
export function inworldResult(text: string, audio: Buffer, words: { word: string; start: number }[], lastEnd: number | null, measured: number | null): TtsResult {
  const duration = measured ?? (lastEnd ? lastEnd + 0.25 : estimateDuration(text));
  const timed = alignWordStarts(splitWords(text), words, duration, estimateWordFractions(text).map((f) => f * duration));
  return { audio, duration, words: timed ?? estimateWordFractions(text), exact: Boolean(timed) };
}

// ---------------------------------------------------------------------------
// The voiceover
// ---------------------------------------------------------------------------

/** The last voiceover failure (for the owner's alert), e.g. an out-of-credits message. */
export let lastTtsError = "";

/** Busy (429), a blip (5xx), a timeout or a dropped connection: worth one more try after a pause. */
const retryable = (err: Error) => /\((429|5\d\d)\)|timeout|timed out|aborted|fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up/i.test(`${err.name ?? ""} ${err.message ?? ""}`);
/** A key that's refused or an account out of credits: every further call to that provider fails the same way. */
const accountProblem = (err: Error) => /\((401|402|403)\)|quota|credit|insufficient|billing/i.test(err.message ?? "");
/**
 * Busy (429): ElevenLabs' limit on requests running at once is the account's, shared by every reel being voiced. The
 * top production error (Dec 10-13: "concurrent_limit_exceeded", 58 times on /api/jobs/reel) came from one retry after
 * a fixed 1.5 s: reels that hit the limit together came back together and hit it again, then fell to line by line
 * (more requests at once). A busy answer now gets up to three more tries, each after a longer, random pause.
 */
const busy = (err: Error) => /\(429\)/.test(err.message ?? "");
const BUSY_TRIES = 3;
/** The pause before retry `n` (0-based): about 1.5 s, 3 s, 6 s, each between 0.6x and 1.4x so callers spread out. */
export const retryPause = (n: number, random: () => number = Math.random) => Math.round(1500 * 2 ** n * (0.6 + random() * 0.8));

/** `speak`, tried again after a pause when it fails in a way worth retrying (busy: up to BUSY_TRIES more times). */
export async function withRetries<T>(speak: () => Promise<T>, wait: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  for (let n = 0; ; n++) {
    try {
      return await speak();
    } catch (err) {
      const e = err as Error;
      if (n >= (busy(e) ? BUSY_TRIES : retryable(e) ? 1 : 0)) throw e;
      await wait(retryPause(n));
    }
  }
}

async function once<T>(p: Provider, speak: () => Promise<T>): Promise<T | null> {
  try {
    return await withRetries(speak);
  } catch (err) {
    lastTtsError = `${p}: ${(err as Error).message?.slice(0, 300) ?? ""}`;
    console.error(`[tts] ${p} failed`, (err as Error).message?.slice(0, 300));
    return null;
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

/**
 * One line's voiceover (the voice health check, and anything else outside a reel). A provider that fails (out of
 * credits, bad key, outage) falls through to the next configured one (voiceOrder), then to null.
 *
 * `log`: what the line is for, saved with each paid request (source "reel" unless said; the health check passes
 * "health").
 */
export async function synthesize(text: string, log?: VoiceLog): Promise<TtsResult | null> {
  for (const p of voiceOrder(ttsProvider())) {
    const r = await once(p, () => (p === "elevenlabs" ? elevenlabsSpeech(text, { log }) : p === "inworld" ? inworldSpeech(text, { log }) : openaiSpeech(text)));
    if (r) return r;
  }
  return null;
}

/**
 * A whole reel's voiceover, one result per line (null where every voice failed for that line).
 *
 * ElevenLabs first: the reel read in one take and cut at the pauses, so it sounds like one person explaining, not a
 * list read line by line, and the word timings are exact. If the take fails, each line through ElevenLabs with its
 * neighbours as context; then Inworld, the standby voice (when INWORLD_API_KEY is set), for any line still missing;
 * then OpenAI (until its speech models shut down). With OpenAI or Inworld as the main voice: line by line, then the
 * others in the same order (voiceOrder) for any line it couldn't do.
 *
 * `model` (pipeline flag voice_model): every ElevenLabs request of this reel, the take and any line-by-line fallback,
 * goes to that model instead of ELEVENLABS_MODEL / eleven_v4. Other providers' lines are unaffected.
 *
 * `log`: what the voice is for (source "reel" unless said: "prevoice", "repair"...) and its document and reel, saved
 * with each paid request. An owner test-mode document's requests are saved as "test".
 *
 * `onLine` is told each line's clip as soon as it's made (by any voice), once per line. `stream` (pipeline flag
 * stream_reel_one): ElevenLabs takes are read through the streaming endpoint, so lines are told as the take is read
 * instead of all at its end; a take that breaks part-way has its remaining lines read by the ordinary take (reading on
 * from the lines already heard), then line by line as before.
 */
export async function synthesizeReel(
  lines: string[],
  opts: {
    language?: string | null;
    seed?: number;
    split?: number;
    model?: string;
    log?: VoiceLog;
    stream?: boolean;
    onLine?: (i: number, r: TtsResult) => void;
    /**
     * `lines` are one part of a longer reel voiced on its own (pipeline flag voice_while_writing): the reel's lines
     * before them and after them, read as context (ElevenLabs previous_text / next_text), as voice_split_take's two halves
     * read each other's. Ignored by the other voices.
     */
    around?: { before?: string[]; after?: string[] };
    /**
     * When the job has to be saving (ms since the epoch): no line request starts after it, and the lines voiced so far
     * are returned. The reel is then saved short of the rest, which voice repair adds later, instead of the fallbacks
     * running on into the job's time limit and losing the whole reel.
     */
    deadline?: number;
  } = {},
): Promise<(TtsResult | null)[]> {
  const out: (TtsResult | null)[] = lines.map(() => null);
  const provider = ttsProvider();
  if (provider === "none" || !lines.length) return out;
  const missing = () => out.map((r, i) => (r ? -1 : i)).filter((i) => i >= 0);
  const { split, stream, onLine, around, deadline, ...voice } = opts;
  const late = () => deadline !== undefined && Date.now() >= deadline;
  // As the halves of a split take read each other: the same joined text.
  const before = around?.before?.length ? joinLines(around.before).text : undefined;
  const after = around?.after?.length ? joinLines(around.after).text : undefined;
  const order = voiceOrder(provider);
  // Pipeline flag voice_split_take: the line the second take starts at (a line inside the reel, or no split).
  const at = typeof split === "number" && Number.isInteger(split) && split >= 1 && split < lines.length ? split : 0;
  /** A line's clip, kept and told to onLine (once: a streamed line comes back again with its whole take). */
  const put = (i: number, r: TtsResult | null) => {
    if (out[i] === r) return;
    out[i] = r;
    if (r && onLine) {
      try {
        onLine(i, r);
      } catch (err) {
        console.error("[tts] onLine failed", (err as Error).message?.slice(0, 200));
      }
    }
  };

  /** The ElevenLabs take was refused as busy (429): its lines are then voiced one at a time (see below). */
  let tooBusy = false;
  /** `width` lines at a time. */
  const elevenLines = async (width = 3) => {
    await mapLimit(missing(), width, async (i) => {
      if (late()) return;
      put(i, await once("elevenlabs", () => elevenlabsSpeech(lines[i], { ...voice, previous: lines[i - 1] ?? around?.before?.at(-1), next: lines[i + 1] ?? around?.after?.[0] })));
    });
  };
  const openaiLines = async () => {
    // A reel is about 9 to 12 lines: all of them at once, not in two rounds.
    await mapLimit(missing(), 12, async (i) => {
      if (late()) return;
      put(i, await once("openai", () => openaiSpeech(lines[i])));
    });
  };
  const inworldLines = async () => {
    await mapLimit(missing(), 4, async (i) => {
      if (late()) return;
      put(i, await once("inworld", () => inworldSpeech(lines[i], { language: voice.language, previous: lines[i - 1], log: voice.log })));
    });
  };
  /** The providers after `from` in the voice order, each for the lines still missing. */
  const fallBack = async (from: Provider) => {
    for (const p of order.slice(order.indexOf(from) + 1)) {
      if (!missing().length) return;
      await (p === "elevenlabs" ? elevenLines() : p === "inworld" ? inworldLines() : openaiLines());
    }
  };

  if (provider === "elevenlabs") {
    let skipEleven = false;
    const plainTake = (part: string[], o: ElevenOpts) => withRetries(() => elevenlabsTake(part, o));
    /** `part` (the lines from `base` on) in one take: streamed when asked, each line kept as it lands. */
    const takeOf = async (part: string[], o: ElevenOpts, base: number): Promise<TtsResult[]> => {
      if (!stream) return plainTake(part, o);
      try {
        return await elevenlabsTakeStreamed(part, o, (k, r) => put(base + k, r));
      } catch (err) {
        const broke = err instanceof TakeBroke ? err : null;
        const reason = broke?.reason ?? (err as Error);
        if (accountProblem(reason)) throw reason;
        const from = broke?.voiced ?? 0;
        console.warn(`[tts] streamed take broke after ${from} of ${part.length} lines, reading the rest in an ordinary take`, reason.message?.slice(0, 200));
        // The rest read on from what was already heard (and into whatever follows this part).
        const heard = [o.previous, from ? joinLines(part.slice(0, from)).text : ""].filter(Boolean).join("\n\n");
        const rest = await plainTake(part.slice(from), { ...o, ...(heard ? { previous: heard } : {}) });
        return [...part.slice(0, from).map((_, k) => out[base + k]!), ...rest];
      }
    };
    try {
      if (at) {
        // Two takes at once, each reading on from (or into) the other half's text; a half that fails leaves its lines
        // to the line-by-line fallback below, as a failed whole take does.
        const [first, second] = [lines.slice(0, at), lines.slice(at)];
        const halves = await Promise.allSettled([takeOf(first, { ...voice, next: joinLines(second).text }, 0), takeOf(second, { ...voice, previous: joinLines(first).text }, at)]);
        halves.forEach((h, k) => h.status === "fulfilled" && h.value.forEach((r, i) => put((k ? at : 0) + i, r)));
        const failed = halves.find((h) => h.status === "rejected");
        if (failed) throw (failed as PromiseRejectedResult).reason;
      } else {
        const take = await takeOf(lines, { ...voice, ...(before ? { previous: before } : {}), ...(after ? { next: after } : {}) }, 0);
        take.forEach((r, i) => put(i, r));
      }
    } catch (err) {
      lastTtsError = `elevenlabs: ${(err as Error).message?.slice(0, 300) ?? ""}`;
      console.error(`[tts] elevenlabs ${at ? "split take" : "one-take"} failed, voicing line by line`, (err as Error).message?.slice(0, 300));
      skipEleven = accountProblem(err as Error);
      // Busy (429: too many requests at once on the account, shared by every reel being voiced): the missing lines one
      // at a time. Three at a time per reel added to the load that was just refused (concurrent_limit_exceeded was
      // the top production error, Dec 10-13), and every other reel's fallback did the same.
      tooBusy = /\(429\)/.test((err as Error).message ?? "");
    }
    if (missing().length && !skipEleven) await elevenLines(tooBusy ? 1 : 3);
    await fallBack("elevenlabs");
    return out;
  }

  await (provider === "inworld" ? inworldLines() : openaiLines());
  await fallBack(provider);
  return out;
}
