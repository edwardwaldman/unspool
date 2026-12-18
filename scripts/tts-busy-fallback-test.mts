// The voice fallback after a busy take, offline: ElevenLabs and the Supabase REST API answer from this file, and any
// other request gets a 404, so nothing real is called or charged. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/tts-busy-fallback-test.mts
// Checks synthesizeReel (src/lib/tts.ts): when the whole take is refused as busy (429, the account's limit on requests
// at once), the missing lines are voiced one at a time, not three at a time (which added to the load just refused);
// any other failed take still falls back three at a time; past the job's deadline no line request starts.

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.ELEVENLABS_API_KEY = "el-test";
process.env.TTS_PROVIDER = "elevenlabs";
delete process.env.INWORLD_API_KEY;
delete process.env.OPENAI_API_KEY;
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

const LINES = ["Cells need energy to live.", "Mitochondria turn food into fuel.", "That fuel is called ATP.", "Muscles use the most of it.", "Without it, cells stop working.", "So mitochondria are power plants."];
let takeStatus = 429;
let lineCalls = 0;
let running = 0;
let mostAtOnce = 0;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const raw = init?.body;
  const body = typeof raw === "string" ? JSON.parse(raw) : null;
  if (url.host === "api.elevenlabs.io") {
    const text: string = body.text;
    // The whole take carries every line; a line request carries one.
    if (LINES.every((l) => text.includes(l))) return json({ detail: { status: takeStatus === 429 ? "concurrent_limit_exceeded" : "server_error", message: "busy" } }, takeStatus);
    lineCalls++;
    running++;
    mostAtOnce = Math.max(mostAtOnce, running);
    await new Promise((r) => setTimeout(r, 120));
    running--;
    const seconds = 0.4 + text.length * 0.06;
    const chars = [...text];
    const step = (seconds - 0.4) / chars.length;
    const alignment = { characters: chars, character_start_times_seconds: chars.map((_, i) => 0.2 + i * step), character_end_times_seconds: chars.map((_, i) => 0.2 + (i + 1) * step) };
    return json({ audio_base64: fakeMp3(seconds).toString("base64"), alignment }, 200, { "character-cost": String(text.length) });
  }
  if (url.host === "supabase.test") return json([], 201);
  return new Response("not here", { status: 404 });
}) as typeof fetch;
console.error = () => undefined;
console.warn = () => undefined;

const { synthesizeReel } = await import("../src/lib/tts.ts");

{
  takeStatus = 429;
  lineCalls = 0;
  mostAtOnce = 0;
  const out = await synthesizeReel(LINES, { language: "English" });
  check(out.every(Boolean), `every line voiced after the busy take (${out.filter(Boolean).length}/${LINES.length})`);
  check(lineCalls === LINES.length, `one request per line (${lineCalls})`);
  check(mostAtOnce === 1, `busy (429): the lines one at a time (${mostAtOnce} at once; 3 before)`);
}
{
  takeStatus = 500;
  lineCalls = 0;
  mostAtOnce = 0;
  const out = await synthesizeReel(LINES, { language: "English" });
  check(out.every(Boolean) && mostAtOnce === 3, `any other failed take: the lines three at a time, as before (${mostAtOnce} at once)`);
}

{
  // The job's deadline passed while the take was being tried: no line request starts, and what's voiced comes back.
  takeStatus = 500;
  lineCalls = 0;
  const t0 = Date.now();
  const out = await synthesizeReel(LINES, { language: "English", deadline: Date.now() - 1 });
  // (The take itself, already under way, still gets its one retry after 1.5 s.)
  check(lineCalls === 0 && out.every((r) => r === null) && Date.now() - t0 < 2500, `past the deadline: no line requests (${lineCalls}), back after the take alone (${Date.now() - t0} ms)`);
}
{
  // A deadline that hasn't come: the fallback runs as usual.
  takeStatus = 500;
  lineCalls = 0;
  const out = await synthesizeReel(LINES, { language: "English", deadline: Date.now() + 60_000 });
  check(out.every(Boolean) && lineCalls === LINES.length, "before the deadline: every line voiced as usual");
}

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
