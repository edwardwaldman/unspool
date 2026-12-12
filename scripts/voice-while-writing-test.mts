// Pipeline flag voice_while_writing, the voice side, with every network call mocked (ElevenLabs and the Supabase REST
// API answer from this file; anything else fails the test), so nothing real is called or charged. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/voice-while-writing-test.mts
// Checks: a reel's quiz-and-outro part voiced on its own with the beats before it (`around`) is the same ElevenLabs
// request as voice_split_take's second take; the beats voiced on their own are the same as its first take but for the
// context that follows (next_text); and the line-by-line fallback reads across the edges of a part.

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.ELEVENLABS_API_KEY = "el-test";
process.env.TTS_PROVIDER = "elevenlabs";
delete process.env.OPENAI_API_KEY;
delete process.env.INWORLD_API_KEY;
process.env.FFMPEG_PATH = "/nonexistent/ffmpeg";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

/** Silent MPEG-1 Layer III frames (128 kbps, 44.1 kHz). */
function fakeMp3(seconds: number): Buffer {
  const frames = Math.max(1, Math.round((seconds * 44100) / 1152));
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0x64]);
  return Buffer.concat(Array.from({ length: frames }, () => frame));
}
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

type Sent = { text: string; previous_text?: string; next_text?: string; seed?: number; model_id?: string };
const sent: Sent[] = [];
let failTakes = false;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = init?.method ?? "GET";
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (url.host === "api.elevenlabs.io") {
    sent.push(body);
    // A take holds a blank line between lines; with failTakes only single lines are answered.
    if (failTakes && body.text.includes("\n\n")) return json({ detail: { status: "server_error", message: "boom" } }, 500);
    const text: string = body.text;
    const seconds = 0.4 + text.length * 0.06;
    const chars = [...text];
    const step = (seconds - 0.4) / chars.length;
    const alignment = { characters: chars, character_start_times_seconds: chars.map((_, i) => 0.2 + i * step), character_end_times_seconds: chars.map((_, i) => 0.2 + (i + 1) * step) };
    return json({ audio_base64: fakeMp3(seconds).toString("base64"), alignment }, 200, { "character-cost": String(text.length) });
  }
  if (url.host === "supabase.test") {
    if (url.pathname === "/rest/v1/app_settings") return json([{ pipeline_flags: {} }]);
    if (url.pathname === "/rest/v1/documents") return json([{ test_mode: false }]);
    if (url.pathname === "/rest/v1/pipeline_timings" && method === "POST") return new Response(null, { status: 201 });
  }
  throw new Error(`unexpected network call in a test: ${method} ${url.href}`);
}) as typeof fetch;

const tts = await import("../src/lib/tts.ts");

const beats = ["Your houseplant is quietly inhaling right now.", "Tiny pores called stomata open on each leaf.", "Carbon dioxide drifts in, ready to become sugar."];
const tail = ["Quick check: what do leaves pull in?", "Carbon dioxide.", "Up next, splitting water."];
const all = [...beats, ...tail];
const opts = { language: "English", seed: 42, model: "eleven_v4_turbo" };
const same = (a: Sent, b: Sent) => a.text === b.text && a.previous_text === b.previous_text && a.next_text === b.next_text && a.seed === b.seed && a.model_id === b.model_id;

// voice_split_take as today: two takes at once, split at the quiz.
await tts.synthesizeReel(all, { ...opts, split: beats.length });
const split = [...sent];
sent.length = 0;
const first = split.find((s) => s.text.startsWith(beats[0]))!;
const second = split.find((s) => s.text.startsWith(tail[0]))!;
check(split.length === 2 && Boolean(first?.next_text) && Boolean(second?.previous_text), "voice_split_take: two takes, each reading the other half as context");

// voice_while_writing: the beats first, on their own; then the rest, reading on from the beats.
const early = await tts.synthesizeReel(beats, opts);
const rest = await tts.synthesizeReel(tail, { ...opts, around: { before: beats } });
check(sent.length === 2, "two takes, as before");
check(same(sent[1], second), "the quiz-and-outro take is the same request as voice_split_take's second take");
check(sent[0].text === first.text && sent[0].previous_text === undefined && sent[0].seed === first.seed && sent[0].model_id === first.model_id, "the beats' take: same text, seed and model as the first take");
check(sent[0].next_text === undefined, "...without the quiz and outro as what follows (not written yet)");
check([...early, ...rest].every(Boolean) && early.length === 3 && rest.length === 3, "every line voiced");

// A take that fails: the line-by-line fallback reads across the part's edges.
sent.length = 0;
failTakes = true;
const lineByLine = await tts.synthesizeReel(tail, { ...opts, around: { before: beats } });
const firstLine = sent.find((s) => s.text === tail[0]);
check(lineByLine.every(Boolean), "line by line after the take failed");
check(firstLine?.previous_text === beats[beats.length - 1], "the part's first line reads on from the last beat");
failTakes = false;

// Without `around`, nothing changes.
sent.length = 0;
await tts.synthesizeReel(all, opts);
check(sent.length === 1 && sent[0].previous_text === undefined && sent[0].next_text === undefined, "a whole reel in one take: no context, as before");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
