// No false claims (owner's rule; master brief W7, 18 Dec 2026): the lines fixed here must stay true. Every network
// call is mocked (the Anthropic API answers from this file), nothing real is called or charged, no database. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/honest-lines-test.mts
import { readFileSync } from "node:fs";
import { register } from "node:module";

process.env.ANTHROPIC_API_KEY = "test-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
/** The code without its comments: what a viewer can be shown (a comment may name a claim to say it's gone). */
const code = (path: string) => source(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");

// 1. The launch card claims no check that never runs: nothing vets sources, cross-checks facts or double-checks numbers.
{
  const card = code("src/components/upload/launch-card.tsx");
  const CLAIMS: [RegExp, string][] = [
    [/verified so far/i, '"Verified so far"'],
    [/cross-?check/i, "cross-checking"],
    [/double-?check/i, "double-checking"],
    [/checked against|checking (each|numbers)|credib|reputab/i, "a source or number check"],
    [/"trusted"|"official"|trusted sources/i, "a source verdict"],
    [/textbooks?, universities|definitions (match|checked)|dates confirmed|filtered out|agree on/i, "a research check"],
    [/"\.(org|edu|com|gov)"/, "a made-up kind of site"],
    [/every page/i, '"every page" (longer files are cut to the plan\'s page limit)'],
  ];
  for (const [re, what] of CLAIMS) check(!re.test(card), `launch card: no ${what}`);
  // Its steps are the real pipeline's, in its order (loading-reel.tsx: read, then plan).
  check(/topic: \["Searching the web", "Reading what it finds", "Writing your study notes", "Picking the key ideas"/.test(card), "launch card: a topic's steps are search, read, notes, then the plan's");
  check(/"Picking the key ideas"/.test(source("src/components/reel/loading-reel.tsx")), "launch card: 'Picking the key ideas' is the loading card's own step");
}

// 2. The home page's phone mock-ups show no made-up like, comment or send counts.
{
  const mock = code("src/components/landing/reel-mock.tsx");
  check(!/r\.index \* [\d.]+/.test(mock), "reel mock: no count worked out from the reel's number");
  check(!/\}K`|\bn=\{/.test(mock), "reel mock: no number under the rail's icons");
}

// 3. The trial's page-limit message names the plan that really takes longer documents.
{
  const { TRIAL_PAGES_MESSAGE, TRIAL, PLANS, PAID_TIERS, longDocumentPlan } = await import("../src/lib/plans.ts");
  const named = PAID_TIERS.map((t) => PLANS[t]).filter((p) => new RegExp(`\\b${p.name}\\b`).test(TRIAL_PAGES_MESSAGE));
  check(named.length === 1, `trial message names one plan (${named.map((p) => p.name).join(", ")})`);
  check(named.every((p) => p.maxPages > TRIAL.maxPages), `the plan it names takes more than ${TRIAL.maxPages} pages (${named.map((p) => `${p.name}: ${p.maxPages}`).join(", ")})`);
  check(!/\bPro\b/.test(TRIAL_PAGES_MESSAGE), `it no longer points to Pro, which also stops at ${PLANS.pro.maxPages} pages`);
  check(typeof longDocumentPlan === "function" && longDocumentPlan().tier === "ultra", "the cheapest plan above the trial's page limit is Ultra today");
  check(TRIAL_PAGES_MESSAGE.includes(`over ${TRIAL.maxPages} pages`), "it still says where the trial stops");
}

// 4. The Teams join notice says what managers really see: per set, reels watched and quizzes answered and right.
{
  const notice = source("src/components/teams/join-team.tsx");
  const route = source("src/app/api/teams/[id]/route.ts");
  check(/answered: answered\.length, correct:/.test(route), "the team API gives managers each member's quizzes answered and right, per set");
  const line = notice.match(/The team&apos;s managers will see[^<]*/)?.[0] ?? "";
  check(/quizzes you answered and got right/.test(line), "the join notice says managers see quizzes answered and got right");
  check(/for each training set/.test(line) && /reels you&apos;ve watched/.test(line), "the join notice says it's per training set, with reels watched");
}

// 5. The writer prompt's example is true: the 1936 Literary Digest poll got over 2 million ballots back (about 2.4
//    million) and picked the loser; it was not wrong "by two million votes". The short reels' guide still swaps it.
{
  const claudeTs = source("src/lib/claude.ts");
  const example = '"Up next: the poll with over 2 million ballots that still picked the wrong president. Keep scrolling."';
  check(!/two million votes/.test(claudeTs), "claude.ts: the 'two million votes' example is gone");
  check(claudeTs.split(example).length - 1 === 2, "claude.ts: the example is in the guide and in the short guide's search text alike");

  const bodies: { system?: unknown; messages?: { content: unknown }[] }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.host !== "api.anthropic.com") throw new Error(`unexpected network call in a test: ${url.href}`);
    const body = JSON.parse(String(init?.body ?? "{}"));
    bodies.push(body);
    const msg = { id: "msg_test", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: "{}" }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
    return new Response(JSON.stringify(msg), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  const { writeReelScript } = await import("../src/lib/claude.ts");
  const plan = {
    language: "English",
    title: "Sampling",
    doc_type: "study",
    sensitive: false,
    reels: [1, 2, 3].map((i) => ({ index: i, title: `PART ${i}`, hook: `Hook ${i}.`, section: `Section ${i}` })),
  };
  const sent = async (opts: { index: number; long?: boolean }) => {
    bodies.length = 0;
    await writeReelScript({ fileName: "notes.txt", text: "Made-up notes about sampling.", plan, ...opts } as Parameters<typeof writeReelScript>[0]).catch(() => null);
    return bodies.length ? JSON.stringify(bodies[0]) : "";
  };
  const short = await sent({ index: 2 });
  check(short.length > 0, "a short reel's request was built (mocked API)");
  check(short.includes("Next: the poll that fooled America.") && !short.includes("Keep scrolling."), "short reels: the guide's example is still swapped for the short form");
  const long = await sent({ index: 2, long: true });
  check(long.includes("the poll with over 2 million ballots that still picked the wrong president"), "long reels: the corrected example is what the writer reads");
  check(!/two million votes/.test(short + long), "no request carries the old example");
}

// 6. /s/demo: no promise about a test the demo knows nothing of, in the captions or the quiz's answer.
{
  const demo = source("src/components/spool/demo-videos.tsx");
  const captions = [...demo.matchAll(/caption: "([^"]*)"/g)].map((m) => m[1]);
  check(captions.length === 3, `found the three /s/demo captions (${captions.length})`);
  const TEST_CLAIM = /never lose|lose (these |the )?points|won't lose|(?<!likely )on the (test|exam|final)|the test (will|always)|always asks|every single test|guaranteed/i;
  for (const c of captions) check(!TEST_CLAIM.test(c), `caption makes no test claim: "${c}"`);
  const feedback = demo.match(/\{right \? ["`]Correct[^\n]*/)?.[0] ?? "";
  check(feedback.length > 0 && !TEST_CLAIM.test(feedback), "the quiz's 'correct' line makes no test claim");
}

// 7. Owner panel: ChatGPT and Facebook visit filters match how visits are stored (utm_source lowercased, dots taken
//    out, so "chatgpt.com" is "chatgptcom"), and "fb" never matches inside a reel's id.
{
  // visits.ts can reach next/headers (PR #35 has it read the A/B tests' exclusions from lib/experiments.ts), which plain
  // node can't load: a stub that throws if called. Only the filters run here, and they never read a request.
  const headersStub = `data:text/javascript,${encodeURIComponent('const none = () => { throw new Error("no request in this test"); }; export { none as cookies, none as headers, none as draftMode };')}`;
  register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { return s === "next/headers" ? { url: ${JSON.stringify(headersStub)}, shortCircuit: true } : next(s, c); }`)}`);
  const { SEGMENTS } = await import("../src/lib/visits.ts");
  type Row = Parameters<(typeof SEGMENTS)["chatgpt"]>[0];
  const row = (referrer: string | null, landing: string | null) => ({ referrer, landing }) as Row;
  const yes = (seg: keyof typeof SEGMENTS, r: Row, what: string) => check(SEGMENTS[seg](r, false), `${seg}: counts ${what}`);
  const no = (seg: keyof typeof SEGMENTS, r: Row, what: string) => check(!SEGMENTS[seg](r, false), `${seg}: leaves out ${what}`);
  yes("chatgpt", row(null, "/notes-to-video?utm_source=chatgptcom"), "the stored tag chatgptcom");
  yes("chatgpt", row("https://chatgpt.com/", "/"), "a chatgpt.com referrer");
  yes("chatgpt", row("https://chat.openai.com/", "/"), "the old chat.openai.com referrer");
  no("chatgpt", row("https://www.google.com/", "/?utm_source=tiktok"), "Google and TikTok");
  check(!SEGMENTS.chatgpt(row("https://chatgpt.com/", "/"), true), "chatgpt: leaves out your own visits");
  yes("facebook", row("https://l.facebook.com/", "/"), "an l.facebook.com referrer");
  yes("facebook", row("android-app://com.facebook.katana/", "/"), "the Facebook app's referrer");
  yes("facebook", row(null, "/?utm_source=fb"), "utm_source=fb");
  yes("facebook", row(null, "/go?utm_source=fb_ads"), "utm_source=fb_ads");
  yes("facebook", row(null, "/?utm_source=facebookcom"), "the stored tag facebookcom");
  yes("facebook", row("https://fb.me/abc", "/"), "an fb.me link");
  no("facebook", row(null, "/s/3fb2c1d4-fb12-4fb0-afb1-0123456789fb"), "a reel id with fb inside it");
  no("facebook", row(null, "/learn/fbla-study-guide"), "a page whose name starts with fb");
  no("facebook", row(null, "/r/ab_fb-x"), "a share link whose code has fb in it");
  no("facebook", row(null, "/r/abc-fb"), "a share link whose code ends in fb");
  no("facebook", row("https://www.instagram.com/", "/?utm_source=ig"), "Instagram");
}

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
