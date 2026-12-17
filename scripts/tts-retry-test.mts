// The voice's retries (src/lib/tts.ts withRetries), offline: a busy answer (429, the voice account's limit on requests
// running at once) is tried again up to three more times after growing, random pauses; a blip (5xx, timeout) once; a
// refused key or an empty account never. No request is made and no time passes (the pauses are recorded, not waited).
// Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/tts-retry-test.mts
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
const { withRetries, retryPause } = await import("../src/lib/tts.ts");

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

const BUSY = 'ElevenLabs TTS failed (429): {"detail":{"type":"rate_limit_error","code":"concurrent_limit_exceeded"}}';
/** A request that fails with `errors` in turn, then answers "voice". */
function flaky(errors: string[]) {
  let calls = 0;
  return {
    speak: async () => {
      const e = errors[calls++];
      if (e) throw new Error(e);
      return "voice";
    },
    calls: () => calls,
  };
}
async function run(errors: string[]) {
  const waits: number[] = [];
  const f = flaky(errors);
  const result = await withRetries(f.speak, async (ms) => void waits.push(ms)).catch((err: Error) => err);
  return { result, calls: f.calls(), waits };
}

{
  const r = await run([BUSY, BUSY, BUSY]);
  check(r.result === "voice" && r.calls === 4, `busy three times, then it answers: voiced on the 4th try (${r.calls} calls)`);
  check(r.waits.length === 3 && r.waits[0] < r.waits[2], `three pauses, growing (${r.waits.join(", ")} ms)`);
}
{
  const r = await run([BUSY, BUSY, BUSY, BUSY]);
  check(r.result instanceof Error && r.calls === 4, "still busy after three retries: gives up (the caller falls back)");
}
{
  const r = await run(["ElevenLabs TTS failed (503): overloaded"]);
  check(r.result === "voice" && r.calls === 2 && r.waits.length === 1, "a 5xx blip: one retry");
  const r2 = await run(["ElevenLabs TTS failed (503): overloaded", "ElevenLabs TTS failed (502): bad gateway"]);
  check(r2.result instanceof Error && r2.calls === 2, "two blips in a row: gives up after one retry, as before");
}
{
  const r = await run(['ElevenLabs TTS failed (401): {"detail":{"code":"quota_exceeded"}}']);
  check(r.result instanceof Error && r.calls === 1 && r.waits.length === 0, "out of credits (401): no retry");
  const r2 = await run(["ElevenLabs TTS failed (400): bad text"]);
  check(r2.result instanceof Error && r2.calls === 1, "a bad request (400): no retry");
}
{
  const lo = [0, 1, 2].map((n) => retryPause(n, () => 0));
  const hi = [0, 1, 2].map((n) => retryPause(n, () => 0.999999));
  check(lo.join() === "900,1800,3600" && hi.join() === "2100,4200,8400", `pauses spread between 0.6x and 1.4x of 1.5 s, 3 s, 6 s (${lo.join("/")} .. ${hi.join("/")})`);
  const worst = hi.reduce((a, b) => a + b, 0);
  check(worst < 15_000, `the longest wait in all is under 15 s (${worst} ms), well inside the reel job's 300 s`);
}

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
