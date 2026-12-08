// Reel lab: checks for four pipeline switches (src/lib/settings.ts), each against a stand-in for the Anthropic API on
// localhost, so no request leaves the machine and nothing is paid for. Made-up sample text only.
//   npx tsx scripts/reel-lab/check-pipeline-fixes.ts      (or: npx jiti scripts/reel-lab/check-pipeline-fixes.ts)
//
// - plan_retry_keeps_reel_one: a plan sent back for its reel count keeps its reels 1 and 2, so reel 1's draft still fits.
// - quiz_repair: a reel that breaks only the quiz rules gets just its quiz rewritten; anything else is rewritten whole.
// - quick_research_lean: the quick research request (one direct search, shorter notes, thinking setting).
// - content_check_alongside: afterCheck, which makes a blocked text win over whatever the plan did meanwhile.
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

const { planSpool, writeReelScript, researchTopic } = await import("../../src/lib/claude");
const { startReelOne, draftMismatch } = await import("../../src/lib/reel-one");
const { afterCheck, passed } = await import("../../src/lib/check-gate");
type CallReport = import("../../src/lib/claude").CallReport;
type Plan = import("../../src/lib/schema").Plan;
type ReelScript = import("../../src/lib/schema").ReelScript;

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

// ---- plan_retry_keeps_reel_one --------------------------------------------------------------------------------------
const planJson = (reels: { title: string; hook: string; section: string }[]) =>
  JSON.stringify({ language: "English", title: "Photosynthesis", doc_type: "study", sensitive: false, reels: reels.map((r, i) => ({ index: i + 1, ...r })) });
const firstReels = Array.from({ length: 17 }, (_, i) => ({ title: `IDEA ${i + 1}`, hook: `Hook number ${i + 1} about leaves.`, section: `Part ${i + 1} of the notes` }));
firstReels[0] = { title: "LEAVES BREATHE IN", hook: "Your houseplant is quietly inhaling right now.", section: "stomata and carbon dioxide intake" };
firstReels[1] = { title: "SPLITTING WATER", hook: "Every breath you take was once part of a water molecule.", section: "light reactions" };
const retryReels = [
  { title: "LEAVES BREATHE IN", hook: "A different hook the second plan wrote.", section: "a different section note" },
  { title: "SPLITTING WATER", hook: "Another reel 2 hook.", section: "light reactions in chloroplasts" },
  { title: "THE CALVIN CYCLE", hook: "Sugar from thin air.", section: "Calvin cycle" },
  { title: "GLUCOSE BUILT", hook: "Where the sugar goes.", section: "glucose" },
];

async function planWithDraft(keepOnRetry: boolean) {
  replies = [{ text: planJson(firstReels) }, { text: planJson(retryReels) }];
  let draftBasis: Plan | null = null;
  const reports: CallReport[] = [];
  const stubWrite = (async () => ({}) as ReelScript) as unknown as typeof writeReelScript;
  let draft: ReturnType<typeof startReelOne> | null = null;
  const plan = await planSpool("notes.txt", DOC, {
    keepOnRetry,
    report: (r) => reports.push(r),
    // As processDocument's streamFirst: reel 1 is started from the first two streamed entries, once.
    onProgress: (p) => {
      if (draft || p.reels.length < 2) return;
      draftBasis = p;
      draft = startReelOne({ fileName: "notes.txt", text: DOC, plan: p, quick: true, partial: true, write: stubWrite });
    },
  });
  assert.ok(draft && draftBasis, "a draft was started from the streamed plan");
  return { plan, draft: draft as ReturnType<typeof startReelOne>, report: reports[0] };
}

await check("plan_retry_keeps_reel_one: a reel-count retry keeps reels 1 and 2, and reel 1's draft still fits", async () => {
  const { plan, draft, report } = await planWithDraft(true);
  assert.equal(requests.length, 2);
  const retry = userText(requests[1]);
  assert.match(retry, /Your previous answer was invalid \(expected 3–15 reels, got 17\)/);
  assert.ok(retry.includes(`title "LEAVES BREATHE IN", hook "Your houseplant is quietly inhaling right now."`), "reel 1 is named in the retry");
  assert.ok(retry.includes(`It covers: stomata and carbon dioxide intake.`), "reel 1's section is named in the retry");
  assert.ok(retry.includes(`title "SPLITTING WATER", hook "Every breath you take was once part of a water molecule."`), "reel 2 is named in the retry");
  assert.ok(!userText(requests[0]).includes("Reel 1 is already written"), "the first request is unchanged");
  assert.equal(plan.reels.length, 4);
  assert.deepEqual(plan.reels[0], { index: 1, ...firstReels[0] });
  assert.equal(plan.reels[1].hook, firstReels[1].hook);
  assert.equal(plan.reels[1].section, retryReels[1].section, "reel 2's section comes from the new plan");
  assert.deepEqual(draftMismatch(draft, { fileName: "notes.txt", text: DOC, plan, quick: true }), []);
  assert.match(report.why ?? "", /rule:plan_reel_count,kept_reels_1_2/);
  assert.equal(report.tries, 2);
});

await check("plan_retry_keeps_reel_one off: the retry is as before and the draft no longer fits", async () => {
  const { plan, draft, report } = await planWithDraft(false);
  assert.ok(!userText(requests[1]).includes("Reel 1 is already written"));
  assert.equal(plan.reels[0].hook, retryReels[0].hook);
  assert.deepEqual(draftMismatch(draft, { fileName: "notes.txt", text: DOC, plan, quick: true }), ["reel_1_hook", "reel_1_section", "reel_2"]);
  assert.equal(report.why, "rule:plan_reel_count");
});

await check("plan_retry_keeps_reel_one: a plan already keeping reels (a typed topic's quick reel 1) is unchanged", async () => {
  const keep = { language: "English", first: { title: "LEAVES BREATHE IN", hook: "Kept hook.", section: "kept section" }, next: { title: "SPLITTING WATER", hook: "Kept hook 2." } };
  replies = [{ text: planJson(firstReels) }, { text: planJson(retryReels) }];
  const plan = await planSpool("notes.txt", DOC, { keep, keepOnRetry: true });
  const retry = userText(requests[1]);
  assert.equal(retry.split("Reel 1 is already written").length - 1, 1, "the kept reels are named once, as before");
  assert.equal(plan.reels[0].hook, "Kept hook.");
});

// ---- quiz_repair ------------------------------------------------------------------------------------------------------
const reelPlan: Plan = { language: "English", title: "Photosynthesis", doc_type: "study", sensitive: false, reels: [{ index: 1, title: "LEAVES BREATHE IN", hook: "Your houseplant is quietly inhaling right now.", section: "stomata" }, { index: 2, title: "SPLITTING WATER", hook: "Water gets torn apart.", section: "light reactions" }] };
const echoQuiz = { question: "Which gas do leaves absorb for photosynthesis?", options: ["Absorbed carbon dioxide", "Oxygen", "Nitrogen"], answer: 0, explain: "*Absorbed carbon dioxide.* Leaves take it in." };
const goodQuiz = { question: "What do leaves pull in to make sugar?", options: ["Carbon dioxide", "Oxygen", "Nitrogen"], answer: 0, explain: "*Carbon dioxide.* It enters through the stomata." };
const leanScript = (quiz: typeof echoQuiz, beats = 3) =>
  JSON.stringify({
    index: 1,
    title: "LEAVES BREATHE IN",
    headline: "Your plant is *inhaling* right now.",
    summary: "How leaves take in carbon dioxide.",
    stats: [],
    beats: [
      { say: "Your houseplant is quietly inhaling right now.", visual: { type: "hook", icon: "leaf", tag: "LEAVES BREATHE", color: "primary" }, mood: "hot" },
      { say: "Tiny pores called *stomata* open on the underside of each leaf.", visual: { type: "bigword", word: "STOMATA", sub: "leaf pores", color: "primary" }, mood: "calm" },
      { say: "Carbon dioxide drifts in through them, ready to become sugar.", visual: { type: "stat", value: "CO2", label: "GAS TAKEN IN", color: "cyan" }, mood: "win" },
    ].slice(0, beats),
    quiz,
    outro: { next_title: "SPLITTING WATER", say: "Up next: how a leaf tears water apart. Keep scrolling." },
  });
const isQuizRequest = (b: Body) => Boolean(b.output_config?.format?.schema?.properties && "question" in b.output_config.format.schema.properties && !("beats" in b.output_config.format.schema.properties));
async function write(quizRepair: boolean) {
  const reports: CallReport[] = [];
  const script = await writeReelScript({ fileName: "notes.txt", text: DOC, plan: reelPlan, index: 1, quick: true, lean: true, quizRepair, report: (r) => reports.push(r) });
  return { script, report: reports[0] };
}

await check("quiz_repair: a reel failing only quiz_echo gets just its quiz rewritten, on the same model", async () => {
  replies = [{ text: leanScript(echoQuiz) }, { text: JSON.stringify(goodQuiz) }];
  const { script, report } = await write(true);
  assert.equal(requests.length, 2);
  const [first, fix] = requests;
  assert.ok(!isQuizRequest(first) && isQuizRequest(fix), "the second request asks for a quiz only");
  assert.equal(fix.model, first.model, "same model");
  assert.deepEqual(fix.system, first.system, "same cached system and document");
  const ask = userText(fix);
  assert.ok(ask.includes("Its quiz broke the rules"));
  assert.ok(ask.includes("Tiny pores called *stomata*"), "the reel's lines are given");
  assert.ok(ask.includes("- quiz: one multiple-choice question"), "the guide's quiz rule is given");
  assert.ok(ask.includes("the right option repeats words from the question"), "the problem is named");
  assert.equal(script.quiz.question, goodQuiz.question);
  assert.deepEqual([...script.quiz.options].sort(), [...goodQuiz.options].sort());
  assert.equal(script.quiz.options[script.quiz.answer], "Carbon dioxide");
  assert.equal(script.beats.length, 3, "the rest of the reel is the first reply's");
  assert.equal(report.tries, 2);
  assert.equal(report.ok, true);
  assert.match(report.why ?? "", /^rule:quiz_echo,quiz_repair$/);
});

await check("quiz_repair: two failed quiz repairs (writer model, then the stronger one) fall back to the usual last try", async () => {
  replies = [{ text: leanScript(echoQuiz) }, { text: JSON.stringify(echoQuiz) }, { text: JSON.stringify(echoQuiz) }, { text: leanScript(goodQuiz) }];
  const { script, report } = await write(true);
  assert.equal(requests.length, 4);
  assert.deepEqual(requests.map(isQuizRequest), [false, true, true, false]);
  assert.equal(requests[1].model, requests[0].model);
  assert.equal(requests[2].model, "claude-opus-5-5", "the second repair is on the stronger model");
  assert.equal((requests[2].output_config as { effort?: string }).effort, "low", "at low effort");
  assert.equal(requests[3].model, "claude-opus-5-5", "the whole-reel last try is on the stronger model, as before");
  assert.match(userText(requests[3]), /Your previous answer was invalid/);
  assert.equal(script.quiz.question, goodQuiz.question);
  assert.match(report.why ?? "", /quiz_repair_failed/);
});

await check("quiz_repair: a non-quiz problem is rewritten whole, as before", async () => {
  replies = [{ text: leanScript(echoQuiz, 2) }, { text: leanScript(goodQuiz) }];
  const { script } = await write(true);
  assert.equal(requests.length, 2);
  assert.equal(isQuizRequest(requests[1]), false);
  assert.equal(script.beats.length, 3);
});

await check("quiz_repair off: a quiz problem rewrites the whole reel, as before", async () => {
  replies = [{ text: leanScript(echoQuiz) }, { text: leanScript(goodQuiz) }];
  const { report } = await write(false);
  assert.equal(requests.length, 2);
  assert.equal(isQuizRequest(requests[1]), false);
  assert.equal(report.why, "rule:quiz_echo");
});

await check("writer prompted JSON: the first write is the prompted request (no refused structured-output round trip)", async () => {
  replies = [{ text: leanScript(goodQuiz) }];
  const { report } = await write(false);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].output_config?.format, undefined, "no output schema asked for");
  assert.match(userText(requests[0]), /Respond with only a single JSON object matching this JSON schema/);
  assert.equal(report.tries, 1);
  assert.equal(report.json, "prompted");
});

await check("writer_structured_json: structured output asked for first, as before", async () => {
  replies = [{ status: 400, error: "output_config.format: The compiled grammar is too large" }, { text: leanScript(goodQuiz) }];
  const reports: CallReport[] = [];
  // The stand-in API has not refused this schema before here, so the refusal memory does not apply yet.
  await writeReelScript({ fileName: "notes.txt", text: DOC, plan: reelPlan, index: 1, quick: true, lean: true, structuredJson: true, report: (r) => reports.push(r) });
  assert.ok(requests[0].output_config?.format, "the first request asks for the schema");
  assert.equal(requests[1].output_config?.format, undefined);
  assert.match(reports[0].why ?? "", /^schema_rejected:/);
});

// ---- quick_research_lean -------------------------------------------------------------------------------------------
const NOTES = Array.from({ length: 60 }, () => "Stomata let carbon dioxide in.").join(" ");
type Tool = { type: string; max_uses?: number; allowed_callers?: string[] };
const systemText = (b: Body) => (typeof b.system === "string" ? b.system : JSON.stringify(b.system));

await check("quick_research_lean: one direct search, shorter notes, no thinking before the search", async () => {
  replies = [{ text: NOTES }];
  const reports: CallReport[] = [];
  const r = await researchTopic("photosynthesis", { quick: true, lean: true, report: (x) => reports.push(x) });
  assert.equal(r.notes, NOTES);
  const [b] = requests;
  assert.deepEqual(b.tools, [{ type: "web_search_20260209", name: "web_search", max_uses: 1, allowed_callers: ["direct"] }]);
  assert.deepEqual(b.thinking, { type: "between_tools" });
  assert.match(systemText(b), /200–300 words/);
  assert.match(systemText(b), /Run one web search/);
  assert.doesNotMatch(systemText(b), /400–700 words/);
  assert.match(reports[0].why ?? "", /lean:between_tools/);
});

await check("quick_research_lean \"no_thinking\": thinking off", async () => {
  replies = [{ text: NOTES }];
  await researchTopic("photosynthesis", { quick: true, lean: "no_thinking" });
  assert.deepEqual(requests[0].thinking, { type: "disabled" });
});

await check("quick_research_lean: a refused thinking setting is sent again without it, and remembered", async () => {
  replies = [{ status: 400, error: "thinking.type: between_tools is not supported on this model" }, { text: NOTES }];
  const reports: CallReport[] = [];
  const r = await researchTopic("photosynthesis", { quick: true, lean: true, model: "claude-sonnet-5-5", report: (x) => reports.push(x) });
  assert.equal(r.notes, NOTES);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].thinking, undefined);
  assert.equal((requests[1].tools as Tool[])[0].max_uses, 1, "still one direct search");
  assert.match(reports[0].why ?? "", /thinking_rejected/);
  requests.length = 0;
  replies = [{ text: NOTES }];
  await researchTopic("photosynthesis", { quick: true, lean: true, model: "claude-sonnet-5-5" });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].thinking, undefined, "not asked again on this server");
});

await check("quick_research_lean off, and the full research: requests as before", async () => {
  replies = [{ text: NOTES }, { text: NOTES }];
  await researchTopic("photosynthesis", { quick: true });
  await researchTopic("photosynthesis", { lean: true });
  const [quick, full] = requests;
  assert.deepEqual(quick.tools, [{ type: "web_search_20260209", name: "web_search", max_uses: 2 }]);
  assert.equal(quick.thinking, undefined);
  assert.match(systemText(quick), /400–700 words/);
  assert.deepEqual(full.tools, [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }]);
  assert.equal(full.thinking, undefined);
  assert.match(systemText(full), /900–2,000 words/);
});

// ---- content_check_alongside: afterCheck ----------------------------------------------------------------------------
class Blocked extends Error {}
const later = <T>(ms: number, fn: () => T) => new Promise<T>((ok, no) => setTimeout(() => { try { ok(fn()); } catch (e) { no(e); } }, ms));

await check("afterCheck: a passed check returns the work's result", async () => {
  assert.equal(await afterCheck(later(5, () => undefined), later(10, () => "plan")), "plan");
});

await check("afterCheck: a check that fails mid-plan stops it and is what's thrown", async () => {
  const stop = new AbortController();
  const checked = later(5, () => { throw new Blocked("blocked"); });
  checked.catch(() => stop.abort());
  const work = new Promise<string>((ok, no) => {
    const t = setTimeout(() => ok("plan"), 2000);
    stop.signal.addEventListener("abort", () => { clearTimeout(t); no(new Error("Request was aborted.")); });
  });
  const t0 = Date.now();
  await assert.rejects(afterCheck(checked, work), Blocked);
  assert.ok(Date.now() - t0 < 500, "stopped straight away");
});

await check("afterCheck: the work failing first still waits for the check, and a block wins", async () => {
  await assert.rejects(afterCheck(later(20, () => { throw new Blocked("blocked"); }), later(1, () => { throw new Error("plan failed"); })), Blocked);
  await assert.rejects(afterCheck(later(20, () => undefined), later(1, () => { throw new Error("plan failed"); })), /plan failed/);
});

await check("passed: true or false, never throws", async () => {
  assert.equal(await passed(Promise.resolve(1)), true);
  assert.equal(await passed(Promise.reject(new Blocked("x"))), false);
});

server.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
