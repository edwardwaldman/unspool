// voice_while_writing: the lines voiced while reel 1 is still being written must be the lines the finished script
// speaks, including when the writer ran over the lesson's word cap and the beats are trimmed afterwards (capBeatWords).
// Every network call is mocked (the Anthropic stream answers from this file; anything else fails), so nothing real is
// called or charged. Made-up sample lines only. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/beat-lines-cap-test.mts
process.env.ANTHROPIC_API_KEY = "test-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

let reply = "";
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.host === "api.anthropic.com") {
    const body = JSON.parse(String(init?.body ?? "{}"));
    const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
    const parts = reply.match(/[\s\S]{1,40}/g) ?? [];
    const stream = new ReadableStream({
      async start(c) {
        const enc = new TextEncoder();
        c.enqueue(enc.encode(ev("message_start", { message: { id: "msg_test", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } })));
        c.enqueue(enc.encode(ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } })));
        for (const p of parts) {
          c.enqueue(enc.encode(ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: p } })));
          await new Promise((r) => setTimeout(r, 1));
        }
        c.enqueue(enc.encode(ev("content_block_stop", { index: 0 })));
        c.enqueue(enc.encode(ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 100 } })));
        c.enqueue(enc.encode(ev("message_stop", {})));
        c.close();
      },
    });
    return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
  }
  if (url.host === "supabase.test") return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  throw new Error(`unexpected network call in a test: ${url.href}`);
}) as typeof fetch;

const { writeReelScript } = await import("../src/lib/claude.ts");
const { buildSegments } = await import("../src/lib/segments.ts");

const plan = {
  language: "English",
  title: "Photosynthesis",
  doc_type: "study" as const,
  sensitive: false,
  reels: [
    { index: 1, title: "SUGAR FROM SUNLIGHT", hook: "Every leaf is a tiny solar-powered sugar factory.", section: "What photosynthesis is" },
    { index: 2, title: "THE LIGHT REACTIONS", hook: "Plants split water to grab its energy.", section: "Light reactions" },
  ],
};
const beat = (say: string, word: string) => ({ say, visual: { type: "bigword", word, sub: "", color: "primary" }, mood: "calm" });
function script(beats: ReturnType<typeof beat>[]) {
  return {
    index: 1,
    title: "SUGAR FROM SUNLIGHT",
    headline: "Leaves make sugar from light",
    summary: "How leaves turn light into sugar.",
    stats: [],
    beats,
    quiz: { question: "What do leaves make?", options: ["Sugar", "Salt", "Sand"], answer: 0, explain: "*Sugar.* From light." },
    outro: { next_title: "THE LIGHT REACTIONS", say: "Next: how plants split water." },
  };
}
const doc = "Photosynthesis turns light, water and carbon dioxide into sugar and oxygen inside chloroplasts. ".repeat(20);

async function run(name: string, beats: ReturnType<typeof beat>[]) {
  reply = JSON.stringify(script(beats));
  let early: string[] | null = null;
  const out = await writeReelScript({ fileName: "photosynthesis.md", text: doc, plan, index: 1, quick: true, partial: true, lean: true, noThinking: true, compactJson: true, onBeats: (l: string[]) => (early = l) });
  const final = buildSegments(out).filter((s) => s.kind === "beat").map((s) => s.speech);
  const words = out.beats.reduce((n, b) => n + b.say.trim().split(/\s+/).length, 0);
  check(early !== null, `${name}: the beats were handed over while the reply streamed`);
  check(JSON.stringify(early) === JSON.stringify(final), `${name}: they are the finished script's beat lines (${final.length} lines, ${words} words)`);
}

// Under the cap: nothing is trimmed.
await run("under the cap", [
  beat("Every leaf on that tree is a tiny solar-powered sugar factory.", "SUGAR"),
  beat("Chloroplasts catch sunlight and use it to split water.", "LIGHT"),
  beat("Carbon dioxide from the air becomes sugar the plant can eat.", "CO2"),
  beat("The leftover oxygen is the air you are breathing right now.", "OXYGEN"),
]);
// Over reel 1's cap (46 words): the longest beats are trimmed after the reply, and the streamed lines must match.
await run("over the cap", [
  beat("Every single leaf on that big old oak tree outside is a tiny solar-powered sugar factory working all day long.", "SUGAR"),
  beat("Inside each leaf, little green parts called chloroplasts catch the sunlight and use it to split water molecules apart.", "LIGHT"),
  beat("Then carbon dioxide pulled in from the air gets built, step by step, into sugar that the plant can actually use.", "CO2"),
  beat("The leftover oxygen drifts out of the leaf, and that is the very air you are breathing right now.", "OXYGEN"),
]);

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
