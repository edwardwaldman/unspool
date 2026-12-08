// Inworld TTS, the standby voice for when ElevenLabs fails or runs out (ElevenLabs → Inworld → OpenAI → silent).
// Dormant until INWORLD_API_KEY is set. One plain HTTPS request per line returns the MP3 and its word timestamps:
//   POST https://api.inworld.ai/tts/v1/voice   Authorization: Basic <INWORLD_API_KEY>
//   { text, voiceId, modelId, audioConfig: { audioEncoding: "MP3" }, timestampType: "WORD", ... }
//   → { audioContent: <base64>, usage: { processedCharactersCount, modelId },
//       timestampInfo: { wordAlignment: { words: [...], wordStartTimeSeconds: [...], wordEndTimeSeconds: [...] } } }
// (https://docs.inworld.ai/api-reference/ttsAPI/texttospeech/synthesize-speech). The key is the Base64 credential
// copied from the Inworld Portal, sent as it is.
// Self-contained (no imports) so the plain-node test (scripts/tts-inworld-test.mts) can run it.

export const INWORLD_URL = "https://api.inworld.ai/tts/v1/voice";
/** The non-streaming endpoint takes up to 2,000 UTF-16 code units of text. */
export const INWORLD_MAX_CHARS = 2000;

export type InworldOpts = {
  voiceId: string;
  modelId: string;
  /** BCP-47 language tag ("sk", "fr-FR"); omitted for English and unknown languages (Inworld then detects it). */
  language?: string;
  /** The line before, as context for the read (not billed; at most 2,000 characters). */
  previous?: string;
};

export function inworldRequestBody(text: string, o: InworldOpts) {
  const previous = o.previous?.trim().slice(-1900);
  return {
    text,
    voiceId: o.voiceId,
    modelId: o.modelId,
    // No sample rate: a rate above the model's native one is refused; left out, it's the native rate.
    audioConfig: { audioEncoding: "MP3", bitRate: 128000, speakingRate: 1.0 },
    timestampType: "WORD",
    applyTextNormalization: "ON",
    // The same delivery line after line, like the fixed ElevenLabs settings (ignored by models without it).
    deliveryMode: "STABLE",
    ...(o.language ? { language: o.language } : {}),
    ...(previous ? { synthesisContext: { previousRequests: [{ text: previous }] } } : {}),
  };
}

export type InworldResponse = {
  audioContent?: string;
  usage?: { processedCharactersCount?: number; modelId?: string };
  timestampInfo?: { wordAlignment?: { words?: string[]; wordStartTimeSeconds?: number[]; wordEndTimeSeconds?: number[] } };
};

/** The audio, the timed words (start in seconds), the end of the last word, and the characters Inworld billed. */
export function parseInworld(body: InworldResponse): { audio: Buffer; words: { word: string; start: number }[]; lastEnd: number | null; billed: number | null; model: string | null } {
  if (!body.audioContent) throw new Error("Inworld TTS returned no audio");
  const wa = body.timestampInfo?.wordAlignment;
  const names = wa?.words ?? [];
  const starts = wa?.wordStartTimeSeconds ?? [];
  const ends = wa?.wordEndTimeSeconds ?? [];
  const words = names.map((word, i) => ({ word, start: Number(starts[i]) })).filter((w) => typeof w.word === "string" && Number.isFinite(w.start) && w.start >= 0);
  const lastEnd = ends.length ? Math.max(...ends.map(Number).filter(Number.isFinite)) : null;
  const billed = typeof body.usage?.processedCharactersCount === "number" ? body.usage.processedCharactersCount : null;
  return { audio: Buffer.from(body.audioContent, "base64"), words, lastEnd: lastEnd !== null && Number.isFinite(lastEnd) ? lastEnd : null, billed, model: body.usage?.modelId ?? null };
}
