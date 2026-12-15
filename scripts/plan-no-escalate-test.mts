// Pipeline flag plan_no_escalate: a plan with too many reels never goes to the stronger model (its third try stays on
// the planner's model and the plan is cut to 15); a plan with too few still does. Every network call is mocked: the
// Anthropic API answers from this file, nothing real is called or charged. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/plan-no-escalate-test.mts
process.env.ANTHROPIC_API_KEY = "test-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

let reelsPerReply = 17;
const models: string[] = [];
const plan = (n: number) => ({
  language: "English",
  title: "Test document",
  doc_type: "study",
  sensitive: false,
  reels: Array.from({ length: n }, (_, i) => ({ index: i + 1, title: `PART ${i + 1}`, hook: `Hook ${i + 1}.`, section: `Section ${i + 1}` })),
});
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.host !== "api.anthropic.com") throw new Error(`unexpected network call in a test: ${url.href}`);
  const body = JSON.parse(String(init?.body ?? "{}"));
  models.push(body.model);
  const msg = { id: "msg_test", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: JSON.stringify(plan(reelsPerReply)) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } };
  return new Response(JSON.stringify(msg), { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;

const { planSpool, modelFor } = await import("../src/lib/claude.ts");
const strong = modelFor("opus", "");
const text = "A made-up test document. ".repeat(50);

models.length = 0;
reelsPerReply = 17;
const long = await planSpool("test.md", text, { noThinking: true, noEscalate: true });
check(models.length === 3, `too many reels: 3 requests (got ${models.length})`);
check(!models.includes(strong), "too many reels: never the stronger model");
check(long.reels.length === 15, `too many reels: cut to 15 (got ${long.reels.length})`);

models.length = 0;
reelsPerReply = 2;
await planSpool("test.md", text, { noThinking: true, noEscalate: true }).catch(() => null);
check(models[2] === strong, `too few reels: third try on the stronger model (got ${models[2]})`);

models.length = 0;
reelsPerReply = 17;
await planSpool("test.md", text, { noThinking: true }).catch(() => null);
check(models[2] === strong, "flag off: too many reels still escalates, as before");

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
