// Learning and habit features (src/components/engagement, src/lib/streak*.ts), offline: no database, no network.
// Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/engagement-test.mts
// Checks:
// - the streak: a day a reel or quiz counts, one missed day a week forgiven, two in a row (or a second in a week) end it,
//   today never counts as missed while it is today, the best run, and the visitor's own calendar day;
// - the quiz "Why": the reel's own explanation (not the sentence that only names the answer), cut to one line, else the
//   reel's line the right answer came from (quoted), else nothing;
// - the quiz log behind the review: first answer kept, missed reels in order, the score, at most 20 documents;
// - the share card: only a sane score and a drawable title (from the share link, never the request);
// - the switches: only a literal true turns one on, and with no database (the migration not applied) all are off,
//   and the streak API answers { on: false } without reading anything;
// - the migration: a version no other migration file uses, and study_days keeps dates only.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";

// next/server for the API route (lib/http.ts): NextResponse.json as a plain JSON Response.
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } }`;
const NEXT_HEADERS = `export const cookies = async () => ({ get: () => undefined, getAll: () => [], set() {}, delete() {} }); export const headers = async () => new Headers();`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);
// No database configured: what production looks like to this code before the migration (every read fails).
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.ENGAGEMENT_SWITCHES;

const { computeStreak, addDays, localDay, validTimeZone, FREEZE_GAP_DAYS } = await import("../src/lib/streak.ts");
const { whyLine, sourceLine, clip, WHY_MAX, whyLabel } = await import("../src/components/engagement/quiz-why.ts");
const { withResult, scoreOf, missedReels, LOG_DOCS } = await import("../src/components/engagement/quiz-log.ts");
const { parseScore, cardTitle, cardPath, FALLBACK_TITLE } = await import("../src/components/engagement/card-text.ts");
const { parseSwitches, engagementSwitches, SWITCHES_OFF } = await import("../src/lib/streak-switches.ts");

let passed = 0;
const test = async (name: string, fn: () => void | Promise<void>) => {
  try {
    await fn();
    passed++;
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
};

// ---- Streak ------------------------------------------------------------------------------------------------------
const T = "2026-12-17"; // a Thursday
const back = (...n: number[]) => n.map((k) => addDays(T, -k));

await test("no days: no streak", () => {
  const s = computeStreak([], T);
  assert.equal(s.days, 0);
  assert.equal(s.today, false);
  assert.equal(s.freezeReady, false);
  assert.equal(s.best, 0);
});
await test("three days in a row ending today", () => {
  const s = computeStreak(back(0, 1, 2), T);
  assert.deepEqual([s.days, s.today, s.frozen.length, s.freezeReady], [3, true, 0, true]);
});
await test("today not studied yet: the run up to yesterday stands", () => {
  const s = computeStreak(back(1, 2, 3), T);
  assert.deepEqual([s.days, s.today, s.frozen.length], [3, false, 0]);
});
await test("one missed day is forgiven and doesn't add to the count", () => {
  const s = computeStreak(back(0, 1, 3, 4), T);
  assert.equal(s.days, 4);
  assert.deepEqual(s.frozen, back(2));
  // The forgiven day was 2 days ago: the next miss (tomorrow) is within the week, so no second freeze yet.
  assert.equal(s.freezeReady, false);
});
await test("yesterday missed, today not yet studied: forgiven, streak alive", () => {
  const s = computeStreak(back(2, 3, 4), T);
  assert.deepEqual([s.days, s.today], [3, false]);
  assert.deepEqual(s.frozen, back(1));
});
await test("two missed days in a row end the streak", () => {
  const s = computeStreak(back(0, 3, 4, 5), T);
  assert.equal(s.days, 1);
  assert.deepEqual(s.frozen, []);
});
await test("two misses within a week: only the newer one is forgiven", () => {
  // studied 0,1, missed 2, studied 3,4, missed 5, studied 6
  const s = computeStreak(back(0, 1, 3, 4, 6), T);
  assert.equal(s.days, 4);
  assert.deepEqual(s.frozen, back(2));
});
await test(`two misses ${FREEZE_GAP_DAYS} days apart: both forgiven`, () => {
  const studied = Array.from({ length: 16 }, (_, k) => k).filter((k) => k !== 2 && k !== 2 + FREEZE_GAP_DAYS);
  const s = computeStreak(back(...studied), T);
  assert.equal(s.days, 14);
  assert.deepEqual(s.frozen, back(2, 2 + FREEZE_GAP_DAYS));
});
await test("the trailing missed day isn't counted as forgiven when nothing is before it", () => {
  const s = computeStreak(back(0), T);
  assert.deepEqual([s.days, s.frozen.length, s.freezeReady], [1, 0, true]);
});
await test("days after today (another zone) and junk are ignored", () => {
  const s = computeStreak([...back(0, 1), addDays(T, 1), "not-a-day", "2026-13-40"], T);
  assert.equal(s.days, 2);
});
await test("best: the longest run, here an older one", () => {
  const s = computeStreak([...back(0), ...back(10, 11, 12, 13, 14, 15)], T);
  assert.equal(s.days, 1);
  assert.equal(s.best, 6);
});
await test("best counts a forgiven day's run once", () => {
  const s = computeStreak(back(20, 21, 23, 24, 25), T);
  assert.equal(s.days, 0);
  assert.equal(s.best, 5);
});
await test("asOf is the day asked for", () => assert.equal(computeStreak([], T).asOf, T));

await test("the visitor's own calendar day", () => {
  const at = new Date("2026-12-17T23:30:00Z");
  assert.equal(localDay(at, "UTC"), "2026-12-17");
  assert.equal(localDay(at, "Europe/Prague"), "2026-12-18");
  assert.equal(localDay(at, "America/Los_Angeles"), "2026-12-17");
  assert.equal(localDay(new Date("2026-12-17T03:00:00Z"), "America/New_York"), "2026-12-16");
});
await test("only real time zone names are used", () => {
  assert.equal(validTimeZone("Europe/Prague"), "Europe/Prague");
  assert.equal(validTimeZone("America/Argentina/Buenos_Aires"), "America/Argentina/Buenos_Aires");
  assert.equal(validTimeZone("UTC"), "UTC");
  for (const bad of ["Mars/Olympus", "../../etc", "", "x".repeat(80), 42, null, "Europe/Prague'; drop table"]) assert.equal(validTimeZone(bad), null, String(bad));
});

// ---- Quiz "Why" --------------------------------------------------------------------------------------------------
const beats = [
  { say: "Every cell needs energy to *stay alive*." },
  { say: "The mitochondria turn sugar into ATP, the cell's energy." },
  { say: "Plants also have chloroplasts, which catch sunlight." },
];
const quiz = { question: "Which part of the cell makes ATP?", options: ["Nucleus", "Mitochondria", "Ribosome"], answer: 1, explain: "" };

await test("Why: the explanation's reason, not the sentence naming the answer", () => {
  const w = whyLine({ ...quiz, explain: "*Mitochondria.* They turn sugar into ATP. That's why they're called powerhouses." }, beats);
  assert.deepEqual(w, { text: "They turn sugar into ATP.", quoted: false });
});
await test("Why: an explanation that is all reason is used from its first sentence", () => {
  const w = whyLine({ ...quiz, explain: "ATP is made in the mitochondria from sugar. The nucleus holds DNA." }, beats);
  assert.deepEqual(w, { text: "ATP is made in the mitochondria from sugar.", quoted: false });
});
await test("Why: a long explanation is cut at a word to one line", () => {
  const long = `Because ${"the mitochondria break down glucose step by step ".repeat(6)}`.trim();
  const w = whyLine({ ...quiz, explain: long }, beats)!;
  assert.ok(Array.from(w.text).length <= WHY_MAX, w.text);
  assert.ok(w.text.endsWith("…"));
  assert.ok(!/\s…$/.test(w.text));
});
await test("Why: no explanation, so the reel's own line the answer came from, quoted", () => {
  assert.deepEqual(whyLine(quiz, beats), { text: "The mitochondria turn sugar into ATP, the cell's energy.", quoted: true });
  assert.equal(sourceLine(quiz, beats), "The mitochondria turn sugar into ATP, the cell's energy.");
});
await test("Why: nothing in the reel matches, so no Why (never made up)", () => {
  assert.equal(whyLine({ ...quiz, options: ["Nucleus", "Golgi body", "Ribosome"] }, beats), null);
});
await test("Why: markup is stripped", () => {
  assert.equal(whyLine({ ...quiz, explain: "They make *ATP* from ~sugar~." }, beats)?.text, "They make ATP from sugar.");
});
await test("Why: short text is kept whole; the label speaks the reel's language", () => {
  assert.equal(clip("Short."), "Short.");
  assert.equal(whyLabel("de"), "Warum");
  assert.equal(whyLabel("en"), "Why");
});

// ---- Quiz log (review and score) ---------------------------------------------------------------------------------
await test("log: the first answer per reel is the one kept", () => {
  let log = withResult({}, "doc", 1, false);
  log = withResult(log, "doc", 1, true);
  log = withResult(log, "doc", 2, true);
  assert.deepEqual(log, { doc: { "1": 0, "2": 1 } });
  assert.deepEqual(scoreOf(log.doc), { right: 1, of: 2 });
  assert.deepEqual(scoreOf(undefined), { right: 0, of: 0 });
});
await test(`log: at most ${LOG_DOCS} documents, the oldest dropped`, () => {
  let log = {};
  for (let i = 0; i < LOG_DOCS + 5; i++) log = withResult(log, `d${i}`, 1, true);
  assert.equal(Object.keys(log).length, LOG_DOCS);
  assert.ok(!("d0" in log) && `d${LOG_DOCS + 4}` in log);
});
await test("review: missed reels in order, only ones that can be asked again", () => {
  const reel = (index: number, extra: Record<string, unknown> = {}) => ({ id: `r${index}`, index, title: "", hook: "", status: "ready", locked: false, script: { quiz }, ...extra });
  const reels = [reel(3), reel(1), reel(2), reel(4, { locked: true }), reel(5, { status: "failed" }), reel(6, { script: undefined })];
  const results = { "1": 0, "2": 1, "3": 0, "4": 0, "5": 0, "6": 0 } as const;
  // @ts-expect-error test rows are partial
  assert.deepEqual(missedReels(results, reels).map((r) => r.index), [1, 3]);
});

// ---- Share card --------------------------------------------------------------------------------------------------
await test("card: only a sane score", () => {
  assert.deepEqual(parseScore("4", "5"), { right: 4, of: 5 });
  assert.deepEqual(parseScore("0", "1"), { right: 0, of: 1 });
  for (const [r, n] of [["6", "5"], ["1", "0"], ["1", "16"], ["-1", "5"], ["1.5", "3"], ["", "3"], [null, "3"], ["abc", "3"], ["100", "100"]]) assert.equal(parseScore(r, n), null, `${r}/${n}`);
  assert.equal(cardPath("AbC123xyz0", { right: 4, of: 5 }), "/r/AbC123xyz0/card?r=4&n=5");
  assert.equal(cardPath("demo", null), "/r/demo/card");
});
await test("card: titles the fonts can draw, cut to length; others fall back", () => {
  assert.equal(cardTitle("How *mitochondria* make energy 🔋"), "How mitochondria make energy");
  assert.equal(cardTitle("Fotosyntéza: ako rastliny žijú"), "Fotosyntéza: ako rastliny žijú");
  assert.equal(cardTitle("كيف تعمل الخلايا"), null);
  assert.equal(cardTitle("细胞生物学 cells"), null);
  const long = cardTitle("A ".repeat(80) + "end")!;
  assert.ok(Array.from(long).length <= 90 && long.endsWith("…"));
  assert.ok(FALLBACK_TITLE.length > 0);
});

// ---- Switches and the API before the migration --------------------------------------------------------------------
await test("switches: only a literal true turns one on", () => {
  assert.deepEqual(parseSwitches({ quiz_why: true, quiz_review: "true", share_card: 1, streak: {} }), { ...SWITCHES_OFF, quiz_why: true });
  for (const raw of [null, undefined, [], "x", 5]) assert.deepEqual(parseSwitches(raw), SWITCHES_OFF);
});
await test("switches: no database (or no column yet) means all off, never a throw", async () => {
  assert.deepEqual(await engagementSwitches(), SWITCHES_OFF);
});
await test("streak API: off answers { on: false } and reads nothing", async () => {
  const route = await import("../src/app/api/streak/route.ts");
  const get = await route.GET(new Request("http://x/api/streak?tz=Europe/Prague"));
  assert.deepEqual(await get.json(), { on: false });
  assert.match(get.headers.get("cache-control") ?? "", /no-store/);
  const post = await route.POST(new Request("http://x/api/streak", { method: "POST", body: JSON.stringify({ tz: "Europe/Prague" }) }));
  assert.deepEqual(await post.json(), { on: false });
});
await test("switches API: all false with nothing set", async () => {
  const route = await import("../src/app/api/streak/switches/route.ts");
  const res = await route.GET();
  assert.deepEqual(await res.json(), { quizWhy: false, quizReview: false, shareCard: false, streak: false });
  assert.match(res.headers.get("cache-control") ?? "", /s-maxage=60/);
});

// ---- The migration (a file only; never applied from here) ----------------------------------------------------------
const MIGRATIONS = new URL("../supabase/migrations/", import.meta.url);
await test("migration: its version is used by no other migration file", () => {
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql"));
  const mine = files.filter((f) => f.endsWith("_engagement_switches_study_days.sql"));
  assert.equal(mine.length, 1);
  const version = mine[0].split("_")[0];
  assert.deepEqual(files.filter((f) => f.split("_")[0] === version), mine);
});
await test("migration: study_days holds the account and the day only (no time of day)", () => {
  const file = readdirSync(MIGRATIONS).find((f) => f.endsWith("_engagement_switches_study_days.sql"))!;
  const table = /create table if not exists public\.study_days \(([\s\S]*?)\n\);/.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"))?.[1] ?? "";
  const columns = table.split("\n").map((l) => l.trim().split(/\s+/)[0]).filter((c) => c && c !== "primary");
  assert.deepEqual(columns, ["user_id", "day"]);
});

console.log(`engagement: ${passed} checks passed`);
