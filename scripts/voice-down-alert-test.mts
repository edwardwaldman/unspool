// The "reels are coming out silent" owner alert, offline: the voice check, email, texts and the database are stand-ins
// (anything else on the network gets a 404), so nothing real is sent. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/voice-down-alert-test.mts
// Checks alertIfVoiceDown (src/lib/voice-repair.ts) in an outage where a document's silent reels finish close together
// (made in parallel, each after a voice health check that takes 1.5 s): one alert, not none; none while the voice
// still answers; and none again within the hour.
import { register } from "node:module";
import { mock } from "node:test";

// Request-only Next.js helpers some modules import (never called here): stubbed.
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
delete process.env.ELEVENLABS_API_KEY;
delete process.env.OPENAI_API_KEY;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let voiceUp = false;
const ttsUrl = new URL("../src/lib/tts.ts", import.meta.url).href;
const realTts = await import(ttsUrl);
mock.module(ttsUrl, {
  namedExports: {
    ...realTts,
    // The health check: during the outage it fails after the retry's 1.5 s, as once() does.
    synthesize: async () => {
      await sleep(1500);
      return voiceUp ? { audio: Buffer.from("x"), duration: 1, words: [0], exact: true } : null;
    },
  },
});
const sent: string[] = [];
const emailUrl = new URL("../src/lib/email.ts", import.meta.url).href;
const realEmail = await import(emailUrl);
mock.module(emailUrl, { namedExports: { ...realEmail, emailConfigured: () => true, sendEmail: async (m: { subject: string }) => (sent.push(m.subject), null) } });
const ownerUrl = new URL("../src/lib/owner.ts", import.meta.url).href;
const realOwner = await import(ownerUrl);
mock.module(ownerUrl, { namedExports: { ...realOwner, ownerEmails: () => ["owner@example.test"] } });
const textUrl = new URL("../src/lib/alert-text.ts", import.meta.url).href;
const realText = await import(textUrl);
mock.module(textUrl, { namedExports: { ...realText, textAlertsConfigured: () => false, sendAlertText: async () => undefined } });

// The database: the ready reels (newest first by updated_at) and claim_rate (atomic, per key and window).
type Reel = { id: string; audio_paths: Record<string, { path?: string; duration: number; words: number[] }>; updated_at: number };
const reels: Reel[] = [];
const claims = new Map<string, number[]>();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (url.host !== "supabase.test") return new Response("not here", { status: 404 });
  if (url.pathname === "/rest/v1/rpc/claim_rate") {
    const { p_key, p_limit, p_window_seconds } = body as { p_key: string; p_limit: number; p_window_seconds: number };
    const recent = (claims.get(p_key) ?? []).filter((t) => Date.now() - t < p_window_seconds * 1000);
    const ok = recent.length < p_limit;
    if (ok) recent.push(Date.now());
    claims.set(p_key, recent);
    return json(ok);
  }
  if (url.pathname === "/rest/v1/reels") {
    const limit = Number(url.searchParams.get("limit") ?? 1000);
    return json([...reels].sort((a, b) => b.updated_at - a.updated_at).slice(0, limit).map((r) => ({ id: r.id, audio_paths: r.audio_paths })));
  }
  if (url.pathname === "/rest/v1/app_settings") return json([{ pipeline_flags: {} }]);
  return json([]);
}) as typeof fetch;
console.error = () => undefined;
console.warn = () => undefined;

const { alertIfVoiceDown } = await import("../src/lib/voice-repair.ts");

const silent = () => ({ hook: { duration: 2, words: [0] }, "beat-1": { duration: 3, words: [0] } });
/** `n` silent reels saved `gapMs` apart, each checking for the alert right after its save (as runReel does). */
async function burst(n: number, gapMs: number, prefix: string) {
  const runs: Promise<void>[] = [];
  for (let i = 0; i < n; i++) {
    const id = `${prefix}-${i}`;
    reels.push({ id, audio_paths: silent(), updated_at: Date.now() });
    runs.push(alertIfVoiceDown(id));
    await sleep(gapMs);
  }
  await Promise.all(runs);
}

{
  sent.length = 0;
  await burst(8, 200, "a");
  check(sent.length === 1, `8 silent reels 200 ms apart (a document's reels in an outage): ${sent.length} alert (1 wanted)`);
}
{
  const before = sent.length;
  await burst(3, 1000, "b");
  check(sent.length === before, `more silent reels within the hour: no further alert (${sent.length - before})`);
}
{
  // An hour on (the claim's window passed): the next silent reel alerts again.
  claims.clear();
  const before = sent.length;
  await burst(1, 0, "c");
  check(sent.length === before + 1, "still down an hour later: alerted again");
}
{
  // The voice answers the check (a blip): no alert.
  voiceUp = true;
  claims.clear();
  const before = sent.length;
  await burst(2, 100, "d");
  check(sent.length === before, "a reel short of a line while the voice answers: no alert");
}

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
