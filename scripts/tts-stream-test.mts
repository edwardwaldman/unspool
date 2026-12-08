// Reel 1's voice streamed in (pipeline flag stream_reel_one), end to end through src/lib/tts.ts against a stand-in for
// ElevenLabs on localhost that streams its takes the way /stream/with-timestamps does (newline-separated JSON objects,
// sent over time, audio pieces that end mid-frame). Nothing real is called or charged. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/tts-stream-test.mts
// (part of `npm run test:voice`). Made-up sample lines only.
//
// Checks: lines are handed over as the take is read (the first long before it ends), each once, in one request per take
// with the same body as an ordinary take; the split take streams both halves at once; a stream that breaks part-way has
// only its remaining lines read again (an ordinary take that reads on from what was heard); a refused account stops
// there; the progressive save (src/lib/reel-stream.ts) waits for the first lines, marks the rest pending, keeps going
// as lines land, and stops when closed or when the row isn't the run's any more; the reel-1 voice feed replays lines.
import http from "node:http";
import type { AddressInfo } from "node:net";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.ELEVENLABS_API_KEY = "el-test";
process.env.TTS_PROVIDER = "elevenlabs";
delete process.env.INWORLD_API_KEY;
delete process.env.OPENAI_API_KEY;
delete process.env.TTS_SOURCE;
// ffmpeg only measures levels; without it the cut goes by the timings (the same rules, tested in take-stream-test).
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

/** What the stand-in does with the next streamed take: send it all, cut the connection part-way, or refuse it. */
type Mode = { kind: "ok" } | { kind: "break"; afterChunks: number } | { kind: "status"; status: number; body: unknown };
let modes: Mode[] = [];
type Req = { path: string; body: Record<string, unknown>; at: number; done?: number };
const requests: Req[] = [];
const CHUNK_MS = 25;
const T0 = Date.now();

function timed(text: string) {
  const seconds = 0.4 + text.length * 0.06;
  const chars = [...text];
  const step = (seconds - 0.4) / chars.length;
  return { seconds, chars, starts: chars.map((_, i) => 0.2 + i * step), ends: chars.map((_, i) => 0.2 + (i + 1) * step) };
}

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", async () => {
    const body = JSON.parse(raw) as Record<string, unknown>;
    const entry: Req = { path: req.url ?? "", body, at: Date.now() - T0 };
    requests.push(entry);
    const text = String(body.text);
    const t = timed(text);
    const audio = fakeMp3(t.seconds);
    if (!entry.path.includes("/stream/")) {
      res.writeHead(200, { "content-type": "application/json", "character-cost": String(text.length) });
      res.end(JSON.stringify({ audio_base64: audio.toString("base64"), alignment: { characters: t.chars, character_start_times_seconds: t.starts, character_end_times_seconds: t.ends } }));
      entry.done = Date.now() - T0;
      return;
    }
    const mode = modes.shift() ?? { kind: "ok" };
    if (mode.kind === "status") {
      res.writeHead(mode.status, { "content-type": "application/json" });
      res.end(JSON.stringify(mode.body));
      return;
    }
    res.writeHead(200, { "content-type": "application/json", "character-cost": String(text.length), "transfer-encoding": "chunked" });
    // As the live endpoint: the audio in pieces of uneven size (ending mid-frame), each with the timings of the
    // characters spoken in it, a little ahead of the audio; every few objects without timings.
    const pieces = 24;
    const per = Math.ceil(audio.length / pieces);
    let c = 0;
    for (let k = 0; k < pieces; k++) {
      if (mode.kind === "break" && k === mode.afterChunks) {
        res.socket?.destroy();
        return;
      }
      const piece = audio.subarray(k * per, Math.min(audio.length, (k + 1) * per));
      const sentSeconds = (Math.min(audio.length, (k + 1) * per) / 417) * (1152 / 44100);
      const from = c;
      const last = k === pieces - 1;
      while (c < t.chars.length && (last || t.starts[c] < sentSeconds + 0.1)) c++;
      const alignment = k % 4 === 3 && !last ? null : { characters: t.chars.slice(from, c), character_start_times_seconds: t.starts.slice(from, c), character_end_times_seconds: t.ends.slice(from, c) };
      if (!alignment) c = from;
      const json = JSON.stringify({ audio_base64: piece.toString("base64"), alignment, normalized_alignment: alignment });
      // Objects split across writes, separated by a blank line.
      const half = Math.floor(json.length / 2);
      res.write(json.slice(0, half));
      await new Promise((r) => setTimeout(r, CHUNK_MS));
      res.write(json.slice(half) + "\n\n");
    }
    res.end(JSON.stringify({ audio_base64: "", alignment: null }) + "\n");
    entry.done = Date.now() - T0;
  });
});
await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
const port = (server.address() as AddressInfo).port;
process.env.NO_PROXY = "127.0.0.1,localhost";

type Row = Record<string, unknown>;
const rows: Row[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = init?.method ?? "GET";
  if (url.host === "api.elevenlabs.io") return realFetch(`http://127.0.0.1:${port}${url.pathname}${url.search}`, init);
  if (url.host === "supabase.test") {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    if (url.pathname === "/rest/v1/app_settings") return new Response(JSON.stringify([{ pipeline_flags: {} }]), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.pathname === "/rest/v1/documents") return new Response(JSON.stringify([{ test_mode: false }]), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.pathname === "/rest/v1/pipeline_timings" && method === "POST") {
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
const { ReelStream, streamingMap, streamLines } = await import("../src/lib/reel-stream.ts");
const { VoiceFeed } = await import("../src/lib/reel-one.ts");

const LINES = [
  "Volcanoes form where magma reaches the surface.",
  "Most sit along the edges of tectonic plates.",
  "Some, like Hawaii, grow over hot spots instead.",
  "Thick magma traps gas and erupts explosively.",
  "Runny magma flows out gently as lava.",
  "Which kind of magma makes the bigger blast?",
];
const reset = () => {
  requests.length = 0;
  rows.length = 0;
  modes = [];
};

// --- 1. One streamed take ------------------------------------------------------------------------------------------
{
  reset();
  const got: { i: number; at: number }[] = [];
  const t0 = Date.now();
  const out = await tts.synthesizeReel(LINES, { seed: 9, model: "eleven_v4_turbo", stream: true, onLine: (i) => got.push({ i, at: Date.now() - t0 }), log: { source: "prevoice", documentId: "doc-stream" } });
  const total = Date.now() - t0;
  await settle();
  check(requests.length === 1 && requests[0].path.includes("/stream/with-timestamps"), "one request, to the streaming endpoint");
  check(requests[0].body.model_id === "eleven_v4_turbo" && requests[0].body.seed === 9 && requests[0].body.text === LINES.join("\n\n"), "the same body as an ordinary take (model, seed, the lines joined)");
  check(out.every(Boolean) && out.every((r, i) => r!.exact && r!.words.length === splitWords(LINES[i]).length), "every line voiced, with exact word timings");
  check(got.length === LINES.length && got.every((g, k) => g.i === k), `each line handed over once, in order (${got.map((g) => g.i).join(",")})`);
  check(got[0].at < total * 0.4, `the first line handed over at ${got[0].at} ms of a ${total} ms take`);
  check(got.slice(0, -1).every((g) => g.at < total - CHUNK_MS), "every line but the last handed over before the take ended");
  const row = rows.find((r) => r.stage === "tts_request");
  check(rows.length === 1 && Boolean(row) && /kind=take/.test(String(row!.note)) && /stream=1/.test(String(row!.note)) && row!.character_cost === LINES.join("\n\n").length && row!.ok === true, "one usage row: a take, stream=1, its character-cost, ok");
}

// --- 2. The split take (voice_split_take) streams both halves at once ---------------------------------------------
{
  reset();
  const got: number[] = [];
  const out = await tts.synthesizeReel(LINES, { split: 3, stream: true, onLine: (i) => got.push(i) });
  check(requests.length === 2 && requests.every((r) => r.path.includes("/stream/")), "two streamed takes");
  check(Math.abs(requests[0].at - requests[1].at) < 50, "sent at the same time");
  check(requests.some((r) => r.body.text === LINES.slice(0, 3).join("\n\n") && r.body.next_text === LINES.slice(3).join("\n\n")) && requests.some((r) => r.body.text === LINES.slice(3).join("\n\n") && r.body.previous_text === LINES.slice(0, 3).join("\n\n")), "each half reads into (or on from) the other");
  check(out.every(Boolean) && new Set(got).size === LINES.length && got.length === LINES.length, "every line voiced and handed over once");
  check(got.indexOf(3) < got.indexOf(2), "the second half's first line arrives before the first half has finished");
}

// --- 3. A stream that breaks part-way: only the rest is read again -------------------------------------------------
{
  reset();
  modes = [{ kind: "break", afterChunks: 14 }];
  const got: number[] = [];
  const out = await tts.synthesizeReel(LINES, { stream: true, onLine: (i) => got.push(i) });
  const streamed = requests.filter((r) => r.path.includes("/stream/"));
  const plain = requests.filter((r) => !r.path.includes("/stream/"));
  check(streamed.length === 1 && plain.length === 1, "the broken stream, then one ordinary take");
  const restText = String(plain[0]?.body.text ?? "");
  const before = LINES.findIndex((l) => restText.startsWith(l));
  check(before > 0 && restText === LINES.slice(before).join("\n\n"), `the ordinary take reads only the lines not yet heard (from line ${before + 1})`);
  check(String(plain[0]?.body.previous_text ?? "") === LINES.slice(0, before).join("\n\n"), "and reads on from the lines already heard");
  check(out.every(Boolean) && got.length === LINES.length && new Set(got).size === LINES.length, `every line voiced, each handed over once (${before} from the stream)`);
}

// --- 4. Refused at the start ---------------------------------------------------------------------------------------
{
  reset();
  modes = [{ kind: "status", status: 503, body: { detail: "busy" } }];
  const out = await tts.synthesizeReel(LINES, { stream: true });
  check(out.every(Boolean) && requests.length === 2 && !requests[1].path.includes("/stream/"), "a stream refused with a 503: the whole take read the ordinary way");
  reset();
  modes = [{ kind: "status", status: 401, body: { detail: { status: "quota_exceeded", message: "This request exceeds your quota." } } }];
  const none = await tts.synthesizeReel(LINES, { stream: true });
  check(none.every((r) => r === null) && requests.length === 1, "out of credits: nothing more is asked of ElevenLabs (and no standby voice is set here)");
}

// --- 5. The progressive save ---------------------------------------------------------------------------------------
{
  check(streamLines(true) === 1 && streamLines(2) === 2 && streamLines(false) === 0 && streamLines(undefined) === 0 && streamLines("yes") === 0 && streamLines(0) === 0, "stream_reel_one: true = 1 line, a number = that many, anything else off");
  const segments = LINES.map((speech, i) => ({ key: `b${i}`, speech }));
  const saves: { voiced: number; pending: number; marked: boolean }[] = [];
  const uploads: string[] = [];
  let failUpload = "";
  let rowOurs = true;
  const playable: number[] = [];
  const make = (need: number) =>
    new ReelStream({
      segments,
      script: { title: "t" } as never,
      pathFor: (k) => `doc/1/${k}-1.mp3`,
      need,
      estimate: (s) => ({ duration: s.length * 0.06, words: s.split(/\s+/).map((_, i, a) => i / a.length) }),
      store: {
        upload: async (path) => {
          await new Promise((r) => setTimeout(r, 5));
          if (path.includes(failUpload) && failUpload) throw new Error("storage timeout");
          uploads.push(path);
        },
        save: async (state) => {
          await new Promise((r) => setTimeout(r, 15));
          const entries = Object.values(state.audio_paths);
          saves.push({ voiced: entries.filter((e) => e.path).length, pending: entries.filter((e) => e.pending).length, marked: streamingMap(state.audio_paths) });
          return rowOurs;
        },
      },
      onPlayable: (n) => playable.push(n),
    });
  const clip = (i: number) => ({ audio: Buffer.from([i]), duration: 1 + i, words: [0, 0.5], exact: true });

  // Lines out of order: nothing is shown until the first line is in.
  let s = make(1);
  s.push(2, clip(2));
  s.push(1, clip(1));
  await s.settle();
  await new Promise((r) => setTimeout(r, 30));
  check(saves.length === 0, "lines 2 and 3 in, line 1 not yet: nothing saved");
  s.push(0, clip(0));
  s.push(0, clip(0));
  await s.settle();
  await new Promise((r) => setTimeout(r, 40));
  check(saves.length >= 1 && saves[0].voiced === 3 && saves[0].pending === 3 && saves[0].marked, "line 1 lands: saved with 3 lines voiced, 3 pending, every entry marked as streaming");
  check(playable.length === 1 && playable[0] === 3 && s.playableAt !== null, "shown playable once, with 3 lines in a row");
  check(uploads.filter((u) => u.endsWith("b0-1.mp3")).length === 1, "a line pushed twice is uploaded once");
  for (let i = 3; i < 6; i++) s.push(i, clip(i));
  await s.settle();
  await new Promise((r) => setTimeout(r, 60));
  await s.close();
  const last = saves[saves.length - 1];
  check(last.voiced === 6 && last.pending === 0, "later lines saved as they land (the last save has all 6)");
  check(saves.length <= 4, `saves are coalesced (${saves.length} for 6 lines)`);
  check(s.uploaded(4)?.path === "doc/1/b4-1.mp3" && s.uploaded(4)?.duration === 5, "the final save can reuse each uploaded clip, path and timings");
  const n = saves.length;
  s.push(5, clip(5));
  await new Promise((r) => setTimeout(r, 30));
  check(saves.length === n, "closed: no more saves");

  // need = 2, an upload that fails, a row that isn't the run's any more.
  saves.length = 0;
  playable.length = 0;
  failUpload = "b1-";
  s = make(2);
  s.push(0, clip(0));
  s.push(1, clip(1));
  s.push(2, clip(2));
  await s.settle();
  await new Promise((r) => setTimeout(r, 30));
  check(saves.length === 0 && s.uploaded(1) === undefined, "line 2's upload failed: not kept (left to the final save), and 2 lines aren't in a row yet");
  failUpload = "";
  rowOurs = false;
  const s2 = make(1);
  s2.push(0, clip(0));
  await s2.settle();
  await new Promise((r) => setTimeout(r, 30));
  s2.push(1, clip(1));
  await s2.settle();
  await new Promise((r) => setTimeout(r, 30));
  check(saves.length === 1 && s2.playableAt === null, "a row that isn't the run's any more: one refused save, then none");
  check(!streamingMap({ b0: { path: "x", duration: 1, words: [0] } }) && !streamingMap({}) && !streamingMap(null), "an ordinary (or an edit's) audio map is never taken for a streaming one");
}

// --- 6. The reel-1 voice feed --------------------------------------------------------------------------------------
{
  const feed = new VoiceFeed();
  feed.begin(["a", "b"], null);
  const r0 = { audio: Buffer.alloc(1), duration: 1, words: [0], exact: true };
  feed.push(0, r0);
  feed.push(0, r0);
  const seen: number[] = [];
  const stop = feed.listen((i) => seen.push(i));
  feed.push(1, { ...r0 });
  stop();
  feed.push(1, { ...r0, duration: 2 });
  check(seen.join(",") === "0,1", "a listener gets the lines already made, then each new one, until it stops listening");
}

server.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
