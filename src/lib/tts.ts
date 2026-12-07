import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mp3Duration } from "./mp3";
import { bareFrames, cutTake, frameLevels, joinLines, mp3Frames, type CharAlignment } from "./take-cut";
import { resolveFfmpeg } from "./video/render";
import { estimateDuration, estimateWordFractions, splitWords } from "./timing";

export type TtsResult = {
  audio: Buffer;
  duration: number;
  words: number[];
  exact: boolean;
};

type Provider = "openai" | "elevenlabs" | "none";

// OpenAI shuts down tts-1, tts-1-hd and every gpt-4o-mini-tts snapshot on 2027-01-06, and whisper-1 (the only model
// that gives word timings) on 2027-02-26. After those dates the calls only fail, so they aren't made at all.
const OPENAI_SPEECH_ENDS = Date.parse("2027-01-06T00:00:00Z");
const WHISPER_ENDS = Date.parse("2027-02-26T00:00:00Z");
export const openaiSpeechAvailable = (now = Date.now()) => now < OPENAI_SPEECH_ENDS && Boolean(process.env.OPENAI_API_KEY);
const whisperAvailable = (now = Date.now()) => now < WHISPER_ENDS;
const elevenlabsAvailable = () => Boolean(process.env.ELEVENLABS_API_KEY);

let warned = "";
function warnOnce(msg: string) {
  if (warned === msg) return;
  warned = msg;
  console.warn(`[tts] ${msg}`);
}

/**
 * The main voice. Only TTS_PROVIDER picks it ("elevenlabs", "openai" or "none"): adding ELEVENLABS_API_KEY alone used
 * to switch every new reel to ElevenLabs on the spot. Unset, it stays OpenAI while OpenAI's speech models exist, and
 * moves to ElevenLabs (when its key is set) once they shut down. A provider named without its key falls back to the
 * other one instead of leaving every reel silent.
 */
export function ttsProvider(now = Date.now()): Provider {
  const want = process.env.TTS_PROVIDER?.trim().toLowerCase();
  const el = elevenlabsAvailable();
  const oa = openaiSpeechAvailable(now);
  if (want === "none") return "none";
  if (want === "elevenlabs") {
    if (el) return "elevenlabs";
    warnOnce("TTS_PROVIDER=elevenlabs but ELEVENLABS_API_KEY is not set: using OpenAI");
    return oa ? "openai" : "none";
  }
  if (want && want !== "openai") warnOnce(`unknown TTS_PROVIDER "${want}", treated as unset`);
  if (oa) return "openai";
  if (want === "openai" && el) warnOnce(now >= OPENAI_SPEECH_ENDS ? "OpenAI's speech models have shut down: using ElevenLabs" : "TTS_PROVIDER=openai but OPENAI_API_KEY is not set: using ElevenLabs");
  return el ? "elevenlabs" : "none";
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

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const SPOKEN: Record<string, string> = { "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten" };

/**
 * Word start times (fractions of the clip) for `text`, from a word-level transcription of the audio. Script
 * words are matched in order to transcript words (allowing for numbers read out and symbols the transcript
 * spells differently); unmatched words are spread between their matched neighbours. Null when too few match.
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
  const heard = (body.words ?? []).map((w) => ({ w: norm(w.word), start: w.start }));
  const script = splitWords(text);
  if (!heard.length || !script.length || !(duration > 0)) return null;

  const starts: (number | null)[] = new Array(script.length).fill(null);
  let j = 0;
  script.forEach((word, i) => {
    const want = norm(word);
    if (!want) return;
    const alt = SPOKEN[want];
    // Look a few words ahead: the transcript may split ("f of 2") or merge words the script writes differently.
    for (let k = j; k < Math.min(heard.length, j + 4); k++) {
      const h = heard[k].w;
      if (h === want || (alt && h === alt) || (want.length > 3 && (h.startsWith(want.slice(0, 4)) || want.startsWith(h) && h.length > 3))) {
        starts[i] = heard[k].start;
        j = k + 1;
        return;
      }
    }
  });
  const matched = starts.filter((s) => s !== null).length;
  if (matched < Math.max(2, script.length * 0.6)) return null;

  // Fill the gaps: spread unmatched words evenly between the matched times on either side.
  const est = estimateWordFractions(text).map((f) => f * duration);
  const out = starts.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== null) continue;
    let a = i - 1;
    while (a >= 0 && out[a] === null) a--;
    let b = i + 1;
    while (b < out.length && starts[b] === null) b++;
    const t0 = a >= 0 ? (out[a] as number) : 0;
    const t1 = b < out.length ? (starts[b] as number) : duration;
    const e0 = a >= 0 ? est[a] : 0, e1 = b < out.length ? est[b] : duration;
    out[i] = t0 + ((est[i] - e0) / Math.max(1e-6, e1 - e0)) * (t1 - t0);
  }
  // Monotonic and inside the clip.
  let last = 0;
  return out.map((s) => {
    last = Math.max(last, Math.min(duration, s as number));
    return Math.min(1, last / duration);
  });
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
 * delivery drift from line to line and slowed it down). Speed 1.0, no stretching. */
const ELEVEN_SETTINGS = { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: 1.0 };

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
type ElevenOpts = { language?: string | null; seed?: number; previous?: string; next?: string; timeoutMs?: number; model?: string };

async function elevenlabsRequest(text: string, o: ElevenOpts): Promise<{ audio: Buffer; alignment: CharAlignment | null }> {
  const model = o.model || elevenModel();
  const language_code = elevenLanguageCode(o.language, model);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoice())}/with-timestamps?output_format=mp3_44100_128`, {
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
    signal: AbortSignal.timeout(o.timeoutMs ?? 60_000),
  });
  if (!res.ok) throw new Error(`ElevenLabs TTS failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { audio_base64: string; alignment?: CharAlignment | null };
  const cost = res.headers.get("character-cost");
  if (cost) console.info(`[tts] elevenlabs ${model}: ${cost} characters`);
  return { audio: Buffer.from(body.audio_base64, "base64"), alignment: body.alignment ?? null };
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

/** The whole reel in one ElevenLabs take, cut into one clip per line at the pauses between them. */
async function elevenlabsTake(lines: string[], o: ElevenOpts): Promise<TtsResult[]> {
  const { text, ranges } = joinLines(lines.map(unbracket));
  // Far under the per-request cap; a reel this long is voiced line by line instead.
  if (text.length > 5000) throw new Error("take too long for one request");
  const { audio, alignment } = await elevenlabsRequest(text, { ...o, timeoutMs: 120_000 });
  if (!alignment?.characters?.length) throw new Error("take came back without timings");
  return cutTake(audio, text, ranges, alignment, { levels: await takeLevels(audio) }).map((c) => ({ audio: c.audio, duration: c.duration, words: c.words, exact: true }));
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

async function once<T>(p: Provider, speak: () => Promise<T>): Promise<T | null> {
  try {
    return await speak().catch(async (err: Error) => {
      if (!retryable(err)) throw err;
      await new Promise((r) => setTimeout(r, 1500));
      return speak();
    });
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
 * credits, bad key, outage) falls through to the other configured provider, then to null.
 */
export async function synthesize(text: string): Promise<TtsResult | null> {
  const provider = ttsProvider();
  if (provider === "none") return null;
  const order: Provider[] = provider === "elevenlabs" ? ["elevenlabs", "openai"] : ["openai", "elevenlabs"];
  for (const p of order) {
    if (p === "openai" && !openaiSpeechAvailable()) continue;
    if (p === "elevenlabs" && !elevenlabsAvailable()) continue;
    const r = await once(p, () => (p === "elevenlabs" ? elevenlabsSpeech(text) : openaiSpeech(text)));
    if (r) return r;
  }
  return null;
}

/**
 * A whole reel's voiceover, one result per line (null where every voice failed for that line).
 *
 * ElevenLabs first: the reel read in one take and cut at the pauses, so it sounds like one person explaining, not a
 * list read line by line, and the word timings are exact. If the take fails, each line through ElevenLabs with its
 * neighbours as context; then OpenAI for any line still missing (until its speech models shut down). With OpenAI as
 * the main voice, as before: line by line, ElevenLabs for any line OpenAI couldn't do.
 *
 * `model` (pipeline flag voice_model): every ElevenLabs request of this reel, the take and any line-by-line fallback,
 * goes to that model instead of ELEVENLABS_MODEL / eleven_v4. OpenAI lines are unaffected.
 */
export async function synthesizeReel(lines: string[], opts: { language?: string | null; seed?: number; split?: number; model?: string } = {}): Promise<(TtsResult | null)[]> {
  const out: (TtsResult | null)[] = lines.map(() => null);
  const provider = ttsProvider();
  if (provider === "none" || !lines.length) return out;
  const missing = () => out.map((r, i) => (r ? -1 : i)).filter((i) => i >= 0);
  const { split, ...voice } = opts;
  // Pipeline flag voice_split_take: the line the second take starts at (a line inside the reel, or no split).
  const at = typeof split === "number" && Number.isInteger(split) && split >= 1 && split < lines.length ? split : 0;

  const elevenLines = async () => {
    await mapLimit(missing(), 3, async (i) => {
      out[i] = await once("elevenlabs", () => elevenlabsSpeech(lines[i], { ...voice, previous: lines[i - 1], next: lines[i + 1] }));
    });
  };
  const openaiLines = async () => {
    // A reel is about 9 to 12 lines: all of them at once, not in two rounds.
    await mapLimit(missing(), 12, async (i) => {
      out[i] = await once("openai", () => openaiSpeech(lines[i]));
    });
  };

  if (provider === "elevenlabs") {
    let skipEleven = false;
    const takeOf = (part: string[], o: ElevenOpts) =>
      elevenlabsTake(part, o).catch(async (err: Error) => {
        if (!retryable(err)) throw err;
        await new Promise((r) => setTimeout(r, 1500));
        return elevenlabsTake(part, o);
      });
    try {
      if (at) {
        // Two takes at once, each reading on from (or into) the other half's text; a half that fails leaves its lines
        // to the line-by-line fallback below, as a failed whole take does.
        const [first, second] = [lines.slice(0, at), lines.slice(at)];
        const halves = await Promise.allSettled([takeOf(first, { ...voice, next: joinLines(second).text }), takeOf(second, { ...voice, previous: joinLines(first).text })]);
        halves.forEach((h, k) => h.status === "fulfilled" && h.value.forEach((r, i) => (out[(k ? at : 0) + i] = r)));
        const failed = halves.find((h) => h.status === "rejected");
        if (failed) throw (failed as PromiseRejectedResult).reason;
      } else {
        const take = await takeOf(lines, voice);
        take.forEach((r, i) => (out[i] = r));
      }
    } catch (err) {
      lastTtsError = `elevenlabs: ${(err as Error).message?.slice(0, 300) ?? ""}`;
      console.error(`[tts] elevenlabs ${at ? "split take" : "one-take"} failed, voicing line by line`, (err as Error).message?.slice(0, 300));
      skipEleven = accountProblem(err as Error);
    }
    if (missing().length && !skipEleven) await elevenLines();
    if (missing().length && openaiSpeechAvailable()) await openaiLines();
    return out;
  }

  await openaiLines();
  if (missing().length && elevenlabsAvailable()) await elevenLines();
  return out;
}
