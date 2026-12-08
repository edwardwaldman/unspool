// The voice chain and its usage rows, end to end through src/lib/tts.ts with every network call mocked: ElevenLabs,
// Inworld and the Supabase REST API answer from this file, and any other request fails the test, so nothing real is
// called or charged. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/tts-voice-test.mts
// Checks: the fallback order (ElevenLabs → Inworld → OpenAI → silent), Inworld's word timings in the shape ElevenLabs'
// path gives, one pipeline_timings row per paid request with its source, characters, character-cost and model, owner
// test-mode documents saved as "test", and rows saved without the new columns until their migration is applied.

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.ELEVENLABS_API_KEY = "el-test";
process.env.INWORLD_API_KEY = "aW53b3JsZC10ZXN0";
process.env.TTS_PROVIDER = "elevenlabs";
delete process.env.OPENAI_API_KEY;
delete process.env.TTS_SOURCE;
// ffmpeg is only used to measure a take's levels; the cut falls back to the timings without it.
process.env.FFMPEG_PATH = "/nonexistent/ffmpeg";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

/** Silent MPEG-1 Layer III frames (128 kbps, 44.1 kHz): 417 bytes, 1152 samples each. */
function fakeMp3(seconds: number): Buffer {
  const frames = Math.max(1, Math.round((seconds * 44100) / 1152));
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0x64]);
  return Buffer.concat(Array.from({ length: frames }, () => frame));
}

type Row = Record<string, unknown>;
const rows: Row[] = [];
const calls: string[] = [];
let elevenMode: "out_of_credits" | "ok" = "out_of_credits";
let columnsMissing = false;
const TEST_DOC = "00000000-0000-0000-0000-00000000test";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = init?.method ?? (input instanceof Request ? input.method : "GET");
  const raw = init?.body ?? (input instanceof Request ? await input.text() : undefined);
  const body = typeof raw === "string" ? JSON.parse(raw) : null;
  calls.push(`${method} ${url.host}${url.pathname}`);
  if (url.host === "api.elevenlabs.io") {
    if (elevenMode === "out_of_credits") return json({ detail: { status: "quota_exceeded", message: "This request exceeds your quota." } }, 401);
    const text: string = body.text;
    // Character timings spread over the clip, as ElevenLabs returns them for the text sent.
    const seconds = 0.4 + text.length * 0.06;
    const chars = [...text];
    const step = (seconds - 0.4) / chars.length;
    const alignment = { characters: chars, character_start_times_seconds: chars.map((_, i) => 0.2 + i * step), character_end_times_seconds: chars.map((_, i) => 0.2 + (i + 1) * step) };
    return json({ audio_base64: fakeMp3(seconds).toString("base64"), alignment }, 200, { "character-cost": String(text.length) });
  }
  if (url.host === "api.inworld.ai" && url.pathname === "/tts/v1/voice") {
    const auth = new Headers(init?.headers).get("authorization");
    if (auth !== `Basic ${process.env.INWORLD_API_KEY}`) return json({ message: "unauthenticated" }, 401);
    const words: string[] = body.text.split(/\s+/).filter(Boolean);
    const starts = words.map((_, i) => 0.15 + i * 0.32);
    return json({
      audioContent: fakeMp3(0.3 + words.length * 0.32).toString("base64"),
      usage: { processedCharactersCount: body.text.length, modelId: body.modelId },
      timestampInfo: { wordAlignment: { words, wordStartTimeSeconds: starts, wordEndTimeSeconds: starts.map((s) => s + 0.28) } },
    });
  }
  if (url.host === "supabase.test") {
    if (url.pathname === "/rest/v1/app_settings") return json([{ pipeline_flags: {} }]);
    if (url.pathname === "/rest/v1/documents") return json([{ test_mode: url.searchParams.get("id") === `eq.${TEST_DOC}` }]);
    if (url.pathname === "/rest/v1/pipeline_timings" && method === "POST") {
      if (columnsMissing && body && "source" in body) return json({ code: "PGRST204", message: "Could not find the 'character_cost' column of 'pipeline_timings' in the schema cache" }, 400);
      rows.push(body);
      return new Response(null, { status: 201 });
    }
  }
  throw new Error(`unexpected network call in a test: ${method} ${url.href}`);
}) as typeof fetch;

const settle = async () => {
  const g = globalThis as { __afterCallbacks?: (() => unknown)[] };
  for (let i = 0; i < 5; i++) {
    const cbs = g.__afterCallbacks ?? [];
    g.__afterCallbacks = [];
    await Promise.all(cbs.map((cb) => cb()));
    await new Promise((r) => setTimeout(r, 20));
  }
};

const tts = await import("../src/lib/tts.ts");
const { splitWords } = await import("../src/lib/timing.ts");

// --- 1. ElevenLabs out of credits: Inworld voices the reel ---------------------------------------------------------
check(tts.ttsProvider() === "elevenlabs", "TTS_PROVIDER=elevenlabs with its key: ElevenLabs is the main voice");
check(tts.voiceOrder("elevenlabs").join(",") === "elevenlabs,inworld", "order: ElevenLabs → Inworld (OpenAI has no key here)");
const lines = ["Cells need energy to live.", "Mitochondria turn sugar into ATP.", "That is why they are called powerhouses."];
const reel = await tts.synthesizeReel(lines, { language: "English", seed: 7, log: { source: "reel", documentId: "doc-real", reelId: "reel-real" } });
await settle();
check(reel.every(Boolean), "every line voiced after ElevenLabs refused the take");
check(reel.every((r, i) => r!.exact && r!.words.length === splitWords(lines[i]).length), "Inworld lines have exact timings, one start per script word (the ElevenLabs shape)");
check(reel.every((r) => r!.words.every((f, i, a) => f >= 0 && f < 1 && (i === 0 || f > a[i - 1]))), "word starts are fractions of the clip, in order");
check(reel.every((r) => r!.duration > 0.5 && r!.audio.length > 0), "each clip has audio and its measured length");
check(calls.filter((c) => c.includes("elevenlabs")).length === 1, "an account problem stops ElevenLabs after the take (no line-by-line retries)");
check(!calls.some((c) => c.includes("openai")), "OpenAI is never called without its key");
const elRow = rows.find((r) => String(r.model).startsWith("eleven_"));
check(Boolean(elRow && elRow.ok === false && elRow.stage === "tts_request" && /kind=take/.test(String(elRow.note)) && /status=401/.test(String(elRow.note))), "the refused ElevenLabs take is saved as a failed request");
const iwRows = rows.filter((r) => r.model === "inworld-tts-2");
check(iwRows.length === 3 && iwRows.every((r) => r.ok === true && r.source === "reel" && r.document_id === "doc-real" && r.reel_id === "reel-real"), "one row per Inworld line, source reel, with its document and reel");
check(iwRows.every((r, i) => r.characters === lines[i].length && r.character_cost === lines[i].length) || iwRows.every((r) => typeof r.characters === "number" && r.character_cost === r.characters), "rows carry the characters sent and the characters billed");
check(rows.every((r) => !JSON.stringify(r).includes("Mitochondria")), "no script text in any row");

// --- 2. ElevenLabs answering: character-cost and model saved; test-mode documents saved as "test" -------------------
rows.length = 0;
calls.length = 0;
elevenMode = "ok";
const line = await tts.synthesize("Quick voice check.", { source: "health" });
await settle();
check(Boolean(line?.audio.length), "the health check line is voiced by ElevenLabs");
check(rows.length === 1 && rows[0].source === "health" && rows[0].character_cost === "Quick voice check.".length && rows[0].model === "eleven_v4" && rows[0].ok === true, "health check saved with source health, its character-cost and model");
check(typeof rows[0]?.ms === "number" && /src=health provider=elevenlabs kind=line chars=18 cost=18 status=200/.test(String(rows[0]?.note)), "the note carries the same counts");

rows.length = 0;
await tts.synthesizeReel(lines, { model: "eleven_v4_turbo", log: { source: "reel", documentId: TEST_DOC, reelId: "reel-test" } });
await settle();
check(rows.length === 1 && rows[0].source === "test" && rows[0].model === "eleven_v4_turbo" && /kind=take/.test(String(rows[0].note)), "a test-mode document's take is saved as source test, on the flagged model");

rows.length = 0;
await tts.synthesizeReel(lines, { log: { source: "prevoice", documentId: "doc-real" } });
await tts.synthesizeReel(lines, { log: { source: "repair", documentId: "doc-real", reelId: "reel-real" } });
await tts.synthesizeReel(lines);
await settle();
check(rows.map((r) => r.source).join(",") === "prevoice,repair,reel", "prevoice and repair keep their source; no source means reel");

// --- 3. Before the migration: rows are saved without the new columns ----------------------------------------------
rows.length = 0;
columnsMissing = true;
await tts.synthesize("Quick voice check.", { source: "health" });
await settle();
check(rows.length === 1 && !("source" in rows[0]) && !("character_cost" in rows[0]) && /src=health/.test(String(rows[0].note)), "without the columns the row is saved anyway, the note carrying source and counts");
columnsMissing = false;

// --- 4. Provider choice --------------------------------------------------------------------------------------------
process.env.TTS_PROVIDER = "";
delete process.env.ELEVENLABS_API_KEY;
check(tts.ttsProvider() === "inworld", "no OpenAI or ElevenLabs key: Inworld is the voice");
process.env.TTS_PROVIDER = "elevenlabs";
check(tts.ttsProvider() === "inworld", "TTS_PROVIDER=elevenlabs without its key falls to Inworld");
delete process.env.INWORLD_API_KEY;
check(tts.ttsProvider() === "none", "no keys at all: silent");
process.env.OPENAI_API_KEY = "oa-test";
check(tts.voiceOrder("openai", Date.parse("2026-12-08T00:00:00Z")).join(",") === "openai", "OpenAI is used before its shutdown date");
check(tts.voiceOrder("openai", Date.parse("2027-01-06T00:00:00Z")).length === 0, "and never from 2027-01-06");
process.env.ELEVENLABS_API_KEY = "el-test";
process.env.INWORLD_API_KEY = "aW53b3JsZC10ZXN0";
check(tts.voiceOrder("elevenlabs", Date.parse("2026-12-08T00:00:00Z")).join(",") === "elevenlabs,inworld,openai", "full chain: ElevenLabs → Inworld → OpenAI");
check(tts.voiceOrder("elevenlabs", Date.parse("2027-02-01T00:00:00Z")).join(",") === "elevenlabs,inworld", "after OpenAI's shutdown: ElevenLabs → Inworld");

// --- 5. The row's parts -------------------------------------------------------------------------------------------
const usage = await import("../src/lib/voice-usage.ts");
check(usage.characterCost("812") === 812 && usage.characterCost(null) === null && usage.characterCost("") === null && usage.characterCost("abc") === null, "character-cost header read as a number, or null");
check(usage.effectiveSource(undefined, "test", false) === "test" && usage.effectiveSource(undefined, "bogus", false) === "reel", "TTS_SOURCE=test tags a script's requests; anything else means reel");
check(usage.effectiveSource({ source: "repair" }, "test", false) === "repair", "a caller's own source wins over TTS_SOURCE");
check(usage.effectiveSource({ source: "health" }, undefined, true) === "health" && usage.effectiveSource({ source: "prevoice" }, undefined, true) === "test", "test-mode documents are test, except the health check");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
