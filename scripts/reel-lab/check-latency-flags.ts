// Reel lab: checks for the reel-1 latency switches (src/lib/settings.ts), each against a stand-in for the Anthropic API
// on localhost, so no request leaves the machine and nothing is paid for. Made-up sample text only.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-lab/check-latency-flags.ts
//
// - compact_json: the writer and the planner ask for one line of JSON; off, their requests are as before.
// - quick_notes_from_knowledge: the known-notes request (no tools, its own prompt) and how its answers are read.
// - ocr_no_thinking: the reading request with thinking off; refused, the usual request instead.
// - voice_while_writing (the writer side): the beats' spoken lines handed on as soon as they are written, as the
//   finished script speaks them (the voice side: scripts/voice-while-writing-test.mts).
// - one_shot_reel_one: reel 1 written without a plan, its header (reels 1 and 2) handed on while it streams; the plan
//   made around that header keeps it, so the draft fits; the header kept on a retry.
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";

type Body = Record<string, unknown> & { model: string; stream?: boolean; messages: { role: string; content: unknown }[]; system?: unknown; tools?: unknown[]; thinking?: unknown; output_config?: { format?: { schema?: { properties?: Record<string, unknown> } } } };
type Reply = { text: string } | { status: number; error: string };
const requests: Body[] = [];
let replies: Reply[] = [];

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = JSON.parse(raw) as Body;
    requests.push(body);
    const reply = replies.shift();
    if (!reply) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "no reply queued in the test" } }));
      return;
    }
    if ("status" in reply) {
      res.writeHead(reply.status, { "content-type": "application/json" });
      res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: reply.error } }));
      return;
    }
    const usage = { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    const message = { id: "msg_test", type: "message", role: "assistant", model: body.model, content: [] as unknown[], stop_reason: null as string | null, stop_sequence: null, usage };
    if (!body.stream) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ...message, content: [{ type: "text", text: reply.text }], stop_reason: "end_turn" }));
      return;
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send("message_start", { type: "message_start", message });
    send("content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
    for (let i = 0; i < reply.text.length; i += 40) send("content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: reply.text.slice(i, i + 40) } });
    send("content_block_stop", { type: "content_block_stop", index: 0 });
    send("message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 50 } });
    send("message_stop", { type: "message_stop" });
    res.end();
  });
});
await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
const port = (server.address() as AddressInfo).port;
// Read when the client is first made (claude.ts makes it on the first call).
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`;
process.env.ANTHROPIC_API_KEY = "test-key-not-real";
delete process.env.ANTHROPIC_WORKSPACE_ID;
process.env.NO_PROXY = "127.0.0.1,localhost";

const { planSpool, writeReelScript, knownTopicNotes, modelFor, transcribeWithClaude } = await import("../../src/lib/claude");
const { buildSegments } = await import("../../src/lib/segments");
const { readPartialObject } = await import("../../src/lib/json-stream");
const { startReelOne, draftMismatch } = await import("../../src/lib/reel-one");
type CallReport = import("../../src/lib/claude").CallReport;
type Plan = import("../../src/lib/schema").Plan;

let failures = 0;
async function check(name: string, fn: () => Promise<void>) {
  requests.length = 0;
  replies = [];
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failures++;
    console.log(`FAIL ${name}\n     ${(err as Error)?.stack?.split("\n").slice(0, 4).join("\n     ")}`);
  }
}
const userText = (b: Body) => {
  const c = b.messages[b.messages.length - 1].content;
  return typeof c === "string" ? c : JSON.stringify(c);
};

const DOC = "Photosynthesis. Plants take in carbon dioxide through small pores in their leaves called stomata. Inside the chloroplasts, light energy splits water and releases oxygen. The Calvin cycle then uses carbon dioxide to build glucose.";
const COMPACT = "Write the JSON compactly on a single line";

const reelPlan: Plan = { language: "English", title: "Photosynthesis", doc_type: "study", sensitive: false, reels: [{ index: 1, title: "LEAVES BREATHE IN", hook: "Your houseplant is quietly inhaling right now.", section: "stomata" }, { index: 2, title: "SPLITTING WATER", hook: "Water gets torn apart.", section: "light reactions" }] };
const goodQuiz = { question: "What do leaves pull in to make sugar?", options: ["Carbon dioxide", "Oxygen", "Nitrogen"], answer: 0, explain: "*Carbon dioxide.* It enters through the stomata." };
const script = {
  index: 1,
  title: "LEAVES BREATHE IN",
  headline: "Your plant is *inhaling* right now.",
  summary: "How leaves take in carbon dioxide.",
  stats: [],
  beats: [
    { say: "Your houseplant is quietly inhaling right now.", visual: { type: "hook", icon: "leaf", tag: "LEAVES BREATHE", color: "primary" }, mood: "hot" },
    { say: "Tiny pores called *stomata* open on the underside of each leaf.", visual: { type: "bigword", word: "STOMATA", sub: "leaf pores", color: "primary" }, mood: "calm" },
    { say: "Carbon dioxide drifts in through them, ready to become sugar.", visual: { type: "stat", value: "CO2", label: "GAS TAKEN IN", color: "cyan" }, mood: "win" },
  ],
  quiz: goodQuiz,
  outro: { next_title: "SPLITTING WATER", say: "Up next: how a leaf tears water apart. Keep scrolling." },
};

// ---- compact_json ----------------------------------------------------------------------------------------------------
for (const compactJson of [true, false]) {
  await check(`compact_json ${compactJson ? "on" : "off"}: the writer's prompted request ${compactJson ? "ends with the one-line ask" : "is as before"}`, async () => {
    replies = [{ text: JSON.stringify(script) }];
    const out = await writeReelScript({ fileName: "notes.txt", text: DOC, plan: reelPlan, index: 1, quick: true, lean: true, ...(compactJson ? { compactJson: true } : {}) });
    assert.equal(requests.length, 1);
    const ask = userText(requests[0]);
    assert.ok(ask.includes("Respond with only a single JSON object matching this JSON schema"), "prompted JSON, as before");
    if (compactJson) assert.ok(ask.trimEnd().endsWith("no spaces between keys and values."), "the one-line ask comes last, after the schema");
    else assert.ok(!ask.includes(COMPACT), "nothing added with the flag off");
    assert.equal(out.beats.length, 3);
  });
}

await check("compact_json: a one-line plan still streams its first reels in (reel 1 starts from them)", async () => {
  const reels = Array.from({ length: 4 }, (_, i) => ({ index: i + 1, title: `IDEA ${i + 1}`, hook: `Hook ${i + 1}.`, section: `Part ${i + 1}` }));
  replies = [{ text: JSON.stringify({ language: "English", title: "Photosynthesis", doc_type: "study", sensitive: false, reels }) }];
  const seen: number[] = [];
  const plan = await planSpool("notes.txt", DOC, { compact: true, onProgress: (p) => seen.push(p.reels.length) });
  assert.ok(userText(requests[0]).includes(COMPACT), "the planner is asked for one line");
  assert.equal(plan.reels.length, 4);
  assert.ok(seen.includes(2), "the first two reels were handed on before the plan was done");
});

await check("compact_json off: the planner's request is as before", async () => {
  const reels = Array.from({ length: 4 }, (_, i) => ({ index: i + 1, title: `IDEA ${i + 1}`, hook: `Hook ${i + 1}.`, section: `Part ${i + 1}` }));
  replies = [{ text: JSON.stringify({ language: "English", title: "Photosynthesis", doc_type: "study", sensitive: false, reels }) }];
  await planSpool("notes.txt", DOC, {});
  assert.ok(!userText(requests[0]).includes(COMPACT));
});

// ---- quick_notes_from_knowledge --------------------------------------------------------------------------------------
const NOTES = Array.from({ length: 30 }, () => "Plants use light to split water and build sugar from carbon dioxide.").join(" ");

await check("quick_notes_from_knowledge: one request, no tools, its own prompt, thinking off on the script model", async () => {
  replies = [{ text: NOTES }];
  const reports: CallReport[] = [];
  const r = await knownTopicNotes("photosynthesis", { report: (x) => reports.push(x) });
  assert.equal(requests.length, 1);
  const b = requests[0];
  assert.equal(b.tools, undefined, "no web search");
  assert.match(b.model, /haiku/);
  assert.deepEqual(b.thinking, { type: "disabled" });
  const system = String(b.system);
  assert.ok(system.includes("You have no web search"), "told it has no search");
  assert.ok(system.includes("output exactly: NEED_SEARCH"), "told how to ask for one");
  assert.ok(system.includes("200–300 words"), "the lean quick pass's length");
  assert.ok(!system.includes("Run one web search"), "the search instruction is gone");
  assert.equal(userText(b), "<request>photosynthesis</request>");
  assert.equal(r.notes, NOTES);
  assert.equal(reports[0].ok, true);
});

await check("quick_notes_from_knowledge: NEED_SEARCH and NOT_A_TOPIC give no notes (the web pass is used)", async () => {
  replies = [{ text: "NEED_SEARCH" }, { text: "NOT_A_TOPIC" }];
  const a = await knownTopicNotes("unspool.cc");
  const b = await knownTopicNotes("asdfgh");
  assert.deepEqual(a, { notes: null, why: "need_search" });
  assert.deepEqual(b, { notes: null, why: "not_a_topic" });
});

await check("quick_notes_from_knowledge: a failed request throws once (no retries of its own)", async () => {
  replies = [{ status: 500, error: "boom" }];
  await assert.rejects(knownTopicNotes("photosynthesis"));
  assert.equal(requests.length, 1);
});

await check("quick_notes_from_knowledge: another model keeps its default thinking", async () => {
  replies = [{ text: NOTES }];
  const sonnet = modelFor("sonnet", "");
  await knownTopicNotes("photosynthesis", { model: sonnet });
  assert.equal(requests[0].model, sonnet);
  assert.equal(requests[0].thinking, undefined);
});

// ---- voice_while_writing -----------------------------------------------------------------------------------------------
await check("voice_while_writing: the beats' lines come once, while the reply streams, as the finished script speaks them", async () => {
  // Markup and a beat past reel 1's cap of 4, so the lines must be normalized as the finished script is.
  const long = { ...script, beats: [...script.beats, { say: "A *fifth* beat that the cap drops.", visual: { type: "bigword", word: "EXTRA", sub: "cut", color: "primary" }, mood: "calm" }, { say: "The ^payoff^ beat stays.", visual: { type: "bigword", word: "PAYOFF", sub: "kept", color: "primary" }, mood: "win" }] };
  replies = [{ text: JSON.stringify(long) }];
  const told: { lines: string[]; at: number }[] = [];
  let resolvedAt = 0;
  const out = await writeReelScript({ fileName: "notes.txt", text: DOC, plan: reelPlan, index: 1, quick: true, lean: true, onBeats: (lines) => told.push({ lines, at: Date.now() }) }).then((x) => ((resolvedAt = Date.now()), x));
  assert.equal(told.length, 1, "told once");
  assert.ok(requests[0].stream, "the reply is streamed for it");
  const spoken = buildSegments(out).filter((x) => x.kind === "beat").map((x) => x.speech);
  assert.deepEqual(told[0].lines, spoken);
  assert.equal(spoken.length, 4, "capped at 4, as the finished script is");
  assert.ok(told[0].at <= resolvedAt);
});

await check("voice_while_writing off: the writer's request is as before (not streamed)", async () => {
  replies = [{ text: JSON.stringify(script) }];
  await writeReelScript({ fileName: "notes.txt", text: DOC, plan: reelPlan, index: 1, quick: true, lean: true });
  assert.ok(!requests[0].stream);
});

await check("json-stream: an array is reported closed only once its bracket has arrived", async () => {
  const text = JSON.stringify(script);
  const cut = text.indexOf('"quiz"');
  assert.ok(!readPartialObject(text.slice(0, text.indexOf("]", text.indexOf('"beats"')) - 1)).closed.includes("beats"));
  const r = readPartialObject(text.slice(0, cut));
  assert.ok(r.closed.includes("beats"));
  assert.equal(r.items.beats.length, 3);
});

// ---- one_shot_reel_one ------------------------------------------------------------------------------------------------
const header = { language: "English", doc_title: "Photosynthesis", doc_type: "study", sensitive: false, reel_title: "LEAVES BREATHE IN", reel_hook: "Your houseplant is quietly inhaling right now.", reel_section: "stomata and carbon dioxide intake", next_reel_title: "SPLITTING WATER", next_reel_hook: "Every breath you take was once part of a water molecule.", next_reel_section: "light reactions" };
const shotReply = (h = header) => JSON.stringify({ ...h, ...script, title: h.reel_title });
const STAND_IN: Plan = { language: "", title: "", doc_type: "other", sensitive: false, reels: [] };

await check("one_shot_reel_one: no plan in the prompt, the header asked for first, handed on while streaming, not stored", async () => {
  replies = [{ text: shotReply() }];
  const heads: { h: unknown; at: number }[] = [];
  let doneAt = 0;
  const out = await writeReelScript({ fileName: "notes.txt", text: DOC, plan: STAND_IN, index: 1, quick: true, partial: true, lean: true, oneShot: { onHeader: (h) => heads.push({ h, at: Date.now() }) } }).then((x) => ((doneAt = Date.now()), x));
  const ask = userText(requests[0]);
  assert.ok(ask.includes("No plan has been made yet: you decide the first two reels"), "the one-shot brief");
  assert.ok(!ask.includes("Planned hook:") && !ask.includes("The plan so far"), "no plan section");
  const schema = ask.slice(ask.indexOf("JSON schema, no prose"));
  assert.ok(schema.indexOf('"language"') < schema.indexOf('"beats"') && schema.indexOf('"next_reel_section"') < schema.indexOf('"index"'), "header fields first in the schema");
  assert.ok(requests[0].stream, "streamed for the header");
  assert.equal(heads.length, 1);
  assert.deepEqual(heads[0].h, { language: "English", title: "Photosynthesis", doc_type: "study", sensitive: false, reel: { title: "LEAVES BREATHE IN", hook: header.reel_hook, section: header.reel_section }, next: { title: "SPLITTING WATER", hook: header.next_reel_hook, section: "light reactions" } });
  assert.ok(heads[0].at <= doneAt);
  assert.equal(out.title, "LEAVES BREATHE IN");
  assert.ok(!("reel_hook" in out) && !("doc_type" in out) && !("language" in (out as object)), "the header isn't stored with the script");
  assert.equal(out.beats.length, 3);
});

await check("one_shot_reel_one: a draft's header fills its basis, and a plan kept around it fits", async () => {
  replies = [{ text: shotReply() }];
  const draft = startReelOne({ fileName: "notes.txt", text: DOC, plan: STAND_IN, quick: true, partial: true, lean: true, oneShot: true });
  const h = await draft.header;
  assert.ok(h);
  const written = await draft.result;
  assert.ok("script" in written);
  // The plan streamed around it, as processDocument asks for it.
  const reels = [
    { index: 1, title: "LEAVES BREATHE IN", hook: "A different hook the planner wrote.", section: "another note" },
    { index: 2, title: "SPLITTING WATER", hook: "Another reel 2 hook.", section: "light reactions in chloroplasts" },
    { index: 3, title: "THE CALVIN CYCLE", hook: "Sugar from thin air.", section: "Calvin cycle" },
  ];
  replies = [{ text: JSON.stringify({ language: "English", title: "Photosynthesis", doc_type: "work", sensitive: true, reels }) }];
  const keep = { language: h!.language, first: h!.reel, next: { title: h!.next.title, hook: h!.next.hook }, header: { doc_type: h!.doc_type, sensitive: h!.sensitive } };
  const plan = await planSpool("notes.txt", DOC, { keep });
  assert.ok(userText(requests[requests.length - 1]).includes(`"doc_type" is "study" and "sensitive" is false.`), "the planner is told the type and sensitivity");
  assert.equal(plan.doc_type, "study");
  assert.equal(plan.sensitive, false);
  assert.deepEqual(draftMismatch(draft, { fileName: "notes.txt", text: DOC, plan, quick: true }), []);
});

await check("one_shot_reel_one: a retry is told to keep the header; one that changes it fails the write", async () => {
  const echo = { question: "Which gas do leaves absorb for photosynthesis?", options: ["Absorbed carbon dioxide", "Oxygen", "Nitrogen"], answer: 0, explain: "*Absorbed carbon dioxide.* Leaves take it in." };
  replies = [{ text: JSON.stringify({ ...header, ...script, quiz: echo }) }, { text: shotReply({ ...header, reel_hook: "A new hook on the retry." }) }];
  await assert.rejects(writeReelScript({ fileName: "notes.txt", text: DOC, plan: STAND_IN, index: 1, quick: true, lean: true, oneShot: { onHeader: () => undefined } }), /header changed/);
  assert.ok(userText(requests[1]).includes("Keep the first fields exactly as you wrote them"));
});

await check("one_shot_reel_one: a draft that fails before its header says so (null), and fits nothing", async () => {
  replies = [{ status: 400, error: "bad request" }];
  const draft = startReelOne({ fileName: "notes.txt", text: DOC, plan: STAND_IN, quick: true, partial: true, lean: true, oneShot: true });
  assert.equal(await draft.header, null);
  assert.deepEqual(draftMismatch(draft, { fileName: "notes.txt", text: DOC, plan: reelPlan, quick: true }), ["reel_1"]);
});

// ---- ocr_no_thinking ---------------------------------------------------------------------------------------------------
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
await check("ocr_no_thinking: the photo is read with thinking off", async () => {
  replies = [{ text: "Photosynthesis notes" }];
  const reports: CallReport[] = [];
  const text = await transcribeWithClaude({ kind: "image", mediaType: "image/png", data: PNG }, { model: modelFor("sonnet", ""), noThinking: true, report: (r) => reports.push(r) });
  assert.equal(text, "Photosynthesis notes");
  assert.deepEqual(requests[0].thinking, { type: "disabled" });
  assert.equal(reports[0].why, "nothink");
});

await check("ocr_no_thinking: refused, the usual request is sent instead and remembered", async () => {
  const model = modelFor("opus", "");
  replies = [{ status: 400, error: "thinking.type: disabled is not supported on this model" }, { text: "Notes" }, { text: "Notes again" }];
  const reports: CallReport[] = [];
  assert.equal(await transcribeWithClaude({ kind: "image", mediaType: "image/png", data: PNG }, { model, noThinking: true, report: (r) => reports.push(r) }), "Notes");
  assert.equal(requests.length, 2);
  assert.equal(requests[1].thinking, undefined);
  assert.equal(reports[0].tries, 2);
  await transcribeWithClaude({ kind: "image", mediaType: "image/png", data: PNG }, { model, noThinking: true });
  assert.equal(requests.length, 3);
  assert.equal(requests[2].thinking, undefined, "remembered: straight to the usual request");
});

await check("ocr_no_thinking off: the reading request is as before", async () => {
  replies = [{ text: "Notes" }];
  await transcribeWithClaude({ kind: "image", mediaType: "image/png", data: PNG }, { model: modelFor("haiku", "") });
  assert.equal(requests[0].thinking, undefined);
});

server.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
