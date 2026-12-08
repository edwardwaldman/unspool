// Timing test for the Inworld standby voice (src/lib/tts-inworld.ts + src/lib/word-align.ts), from mock responses
// shaped as the API documents them (https://docs.inworld.ai/api-reference/ttsAPI/texttospeech/synthesize-speech).
// No network. Run with `node --experimental-strip-types --no-warnings scripts/tts-inworld-test.mts`.
// Fails (exit 1) if the response isn't read, the word timings don't land on the script's words, or a reply whose words
// don't match the script is passed off as exact.
import { INWORLD_URL, inworldRequestBody, parseInworld, type InworldResponse } from "../src/lib/tts-inworld.ts";
import { alignWordStarts } from "../src/lib/word-align.ts";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
const splitWords = (t: string) => t.split(/\s+/).filter(Boolean);
/** Even spacing as the estimates, enough for the gap filling. */
const evenly = (n: number, duration: number) => Array.from({ length: n }, (_, i) => (i / n) * duration);

/** A run of silent MPEG-1 Layer III frames (128 kbps, 44.1 kHz): 417 bytes and 1152 samples each. */
function fakeMp3(seconds: number): Buffer {
  const frames = Math.round((seconds * 44100) / 1152);
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0x64]);
  return Buffer.concat(Array.from({ length: frames }, () => frame));
}

// --- the request ---------------------------------------------------------------------------------------------------
const body = inworldRequestBody("Mitochondria make ATP.", { voiceId: "Ashley", modelId: "inworld-tts-2", language: "sk", previous: "Cells need energy." });
check(INWORLD_URL === "https://api.inworld.ai/tts/v1/voice", "posts to the synthesize endpoint");
check(body.timestampType === "WORD", "asks for word timestamps");
check(body.audioConfig.audioEncoding === "MP3" && !("sampleRateHertz" in body.audioConfig), "asks for MP3 at the model's native rate");
check(body.modelId === "inworld-tts-2" && body.voiceId === "Ashley" && body.language === "sk", "passes model, voice and language");
check(body.synthesisContext?.previousRequests?.[0]?.text === "Cells need energy.", "passes the line before as context");
check(!("language" in inworldRequestBody("Hi.", { voiceId: "a", modelId: "b" })), "leaves the language out when there is none");

// --- a reply whose words are the script's (recorded shape) ---------------------------------------------------------
const text = "Mitochondria turn sugar into ATP, the cell's energy.";
const audio = fakeMp3(3.2);
const recorded: InworldResponse = {
  audioContent: audio.toString("base64"),
  usage: { processedCharactersCount: text.length, modelId: "inworld-tts-2" },
  timestampInfo: {
    wordAlignment: {
      words: ["Mitochondria", "turn", "sugar", "into", "ATP,", "the", "cell's", "energy."],
      wordStartTimeSeconds: [0.12, 0.86, 1.1, 1.42, 1.66, 2.18, 2.3, 2.62],
      wordEndTimeSeconds: [0.8, 1.05, 1.38, 1.6, 2.1, 2.28, 2.58, 3.05],
    },
  },
};
const parsed = parseInworld(recorded);
check(parsed.audio.equals(audio), "decodes the base64 audio");
check(parsed.billed === text.length && parsed.model === "inworld-tts-2", "reads the billed characters and model");
check(parsed.words.length === 8 && parsed.lastEnd === 3.05, "reads the timed words and where the last one ends");
const duration = 3.2;
const exact = alignWordStarts(splitWords(text), parsed.words, duration, evenly(8, duration));
check(exact !== null && exact.length === splitWords(text).length, "one start per script word");
check(Boolean(exact?.every((f, i) => near(f, recorded.timestampInfo!.wordAlignment!.wordStartTimeSeconds![i] / duration))), "each start is that word's time as a fraction of the clip");

// --- a reply with numbers read out (text normalization) ------------------------------------------------------------
const numbers = "In 1905 Einstein wrote 3 papers that changed physics.";
const spoken = { words: ["In", "nineteen", "oh", "five", "Einstein", "wrote", "three", "papers", "that", "changed", "physics."], starts: [0.1, 0.25, 0.6, 0.75, 1.0, 1.5, 1.8, 2.05, 2.5, 2.7, 3.1] };
const normalized = alignWordStarts(splitWords(numbers), spoken.words.map((word, i) => ({ word, start: spoken.starts[i] })), 3.8, evenly(9, 3.8));
check(normalized !== null && normalized.length === 9, "lines up a normalized reply (1905 → nineteen oh five, 3 → three)");
check(Boolean(normalized && near(normalized[2], 1.0 / 3.8) && near(normalized[4], 1.8 / 3.8)), "matched words keep their own times");
check(Boolean(normalized && normalized[1] > normalized[0] && normalized[1] < normalized[2]), "an unmatched word lands between its neighbours");
check(Boolean(normalized?.every((f, i, a) => f >= 0 && f <= 1 && (i === 0 || f >= a[i - 1]))), "starts are in order and inside the clip");

// --- a reply that doesn't match the script, and one without timings -----------------------------------------------
const wrong = alignWordStarts(splitWords(text), ["completely", "different", "words", "here"].map((word, i) => ({ word, start: i * 0.5 })), duration, evenly(8, duration));
check(wrong === null, "words that don't match the script aren't passed off as exact");
const untimed = parseInworld({ audioContent: audio.toString("base64") });
check(untimed.words.length === 0 && untimed.lastEnd === null && untimed.billed === null, "a reply without timestamps reads as no words");
check(alignWordStarts(splitWords(text), untimed.words, duration, evenly(8, duration)) === null, "no words means estimates, not exact");
let threw = false;
try {
  parseInworld({});
} catch {
  threw = true;
}
check(threw, "a reply without audio is an error");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
