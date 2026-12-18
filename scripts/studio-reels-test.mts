// The Studio's reel reads (src/lib/studio-reels.ts) against a stand-in database that, like the real API, returns at most
// 1,000 rows a request in no particular order unless asked. Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/studio-reels-test.mts
// 1. An account's 100 newest documents of 15 reels each (1,500 reel rows): every reel is read, in order (one read of all
//    of them lost a third of the rows).
// 2. The daily refresh picks exactly what the old code picked (its pick is copied below as the reference), over many
//    made-up accounts, while reading only a few quizzes instead of every reel's.
import { REEL_READ_DOCS, REFRESH_READ, pickDailyRefresh, reelsByDocument, type ReelLine, type RefreshDoc } from "../src/lib/studio-reels";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// A small seeded random, so a failure can be repeated.
let seed = 12345;
const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const shuffle = <T,>(xs: T[]) => xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

type Row = ReelLine & { quiz: unknown };
const API_ROWS = 1000;

/** The stand-in table: rows for the asked documents, capped at the API's 1,000, in storage order unless ordered. */
function table(rows: Row[]) {
  const asked: { docs: number; rows: number }[] = [];
  const read = (ids: string[], ordered: boolean) => {
    const want = new Set(ids);
    let out = rows.filter((r) => want.has(r.document_id));
    if (ordered) out = [...out].sort((a, b) => a.document_id.localeCompare(b.document_id) || a.index - b.index);
    out = out.slice(0, API_ROWS);
    asked.push({ docs: ids.length, rows: out.length });
    return Promise.resolve({ data: out.map((r): ReelLine => ({ document_id: r.document_id, index: r.index, status: r.status, hook: r.hook, headline: r.headline })), error: null });
  };
  return { read, asked };
}

// ---- 1. Every reel of 100 documents
const ids = Array.from({ length: 100 }, (_, i) => `doc-${String(i).padStart(3, "0")}`);
const rows: Row[] = shuffle(ids.flatMap((id) => Array.from({ length: 15 }, (_, i) => ({ document_id: id, index: i + 1, status: "ready", hook: `hook ${i + 1}`, headline: `headline ${i + 1}`, quiz: null }))));
const db = table(rows);

const before = await db.read(ids, false);
const seenBefore = new Map<string, number>();
for (const r of before.data) seenBefore.set(r.document_id, (seenBefore.get(r.document_id) ?? 0) + 1);
const short = ids.filter((id) => (seenBefore.get(id) ?? 0) < 15).length;
check(before.data.length === API_ROWS && short > 0, `the old single read: ${before.data.length} of ${rows.length} rows, ${short} of 100 documents short of their reels`);

db.asked.length = 0;
const byDoc = await reelsByDocument(ids, (part) => db.read(part, true));
const complete = ids.every((id) => byDoc.get(id)?.length === 15 && byDoc.get(id)!.every((r, i) => r.index === i + 1));
check(complete, "read in parts: all 100 documents have their 15 reels, in order");
check(db.asked.every((a) => a.docs <= REEL_READ_DOCS && a.rows < API_ROWS), `each request: at most ${REEL_READ_DOCS} documents and under ${API_ROWS} rows (${db.asked.map((a) => a.rows).join(", ")})`);
const failing = await reelsByDocument(ids.slice(0, 3), () => Promise.resolve({ data: null, error: { message: "boom" } }));
check(failing.size === 0, "a failed read leaves those documents without reels (as before), it doesn't throw");

// ---- 2. The daily refresh
/** The old pick, copied from src/app/studio/page.tsx before this change. */
function oldPick(userId: string, out: RefreshDoc[], reels: Row[], now: number) {
  const day = new Date(now).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  type Cand = { day: string; docId: string; docName: string; reel: number; question: string; options: string[]; answer: number; old: boolean };
  const cands: Cand[] = [];
  for (const d of out) {
    for (const r of reels.filter((x) => x.document_id === d.id)) {
      const q = r.quiz as { question?: unknown; options?: unknown; answer?: unknown } | null;
      const options = Array.isArray(q?.options) ? (q!.options as unknown[]).filter((o): o is string => typeof o === "string" && o.trim() !== "").slice(0, 4) : [];
      const answer = typeof q?.answer === "number" ? q.answer : -1;
      const watchable = r.status === "ready" && (d.unlocked || r.index <= d.freeReels);
      if (!watchable || typeof q?.question !== "string" || options.length < 2 || answer < 0 || answer >= options.length) continue;
      cands.push({ day, docId: d.id, docName: d.name, reel: r.index, question: q.question, options, answer, old: now - Date.parse(d.createdAt) > 18 * 3600e3 });
    }
  }
  const pool = cands.some((c) => c.old) ? cands.filter((c) => c.old) : cands;
  const hash = (t: string) => [...t].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
  const p = pool.sort((a, b) => hash(`${userId}${day}${a.docId}${a.reel}`) - hash(`${userId}${day}${b.docId}${b.reel}`))[0];
  return p ? { day: p.day, docId: p.docId, docName: p.docName, reel: p.reel, question: p.question, options: p.options, answer: p.answer } : null;
}

const quizOf = () =>
  pick([
    { question: "Where does photosynthesis happen?", options: ["Chloroplast", "Nucleus", "Ribosome"], answer: 0 },
    { question: "Which gas is released?", options: ["Oxygen", "Nitrogen"], answer: 0 },
    null,
    { question: "No options" },
    { question: "Bad answer", options: ["A", "B"], answer: 5 },
    { question: "Blank options", options: [" ", ""], answer: 0 },
  ]);
let same = 0;
let found = 0;
let quizRows = 0;
let oldQuizRows = 0;
const CASES = 300;
for (let n = 0; n < CASES; n++) {
  const now = Date.parse("2026-12-18T15:00:00Z") + Math.floor(rand() * 5) * 86400e3;
  const userId = `user-${n}`;
  const count = 1 + Math.floor(rand() * 40);
  const docs: RefreshDoc[] = Array.from({ length: count }, (_, i) => ({
    id: `d${n}-${i}`,
    name: `Doc ${i}`,
    unlocked: rand() < 0.3,
    freeReels: 1 + Math.floor(rand() * 4),
    createdAt: new Date(now - rand() * 6 * 86400e3).toISOString(),
  }));
  const all: Row[] = shuffle(
    docs.flatMap((d) => Array.from({ length: 3 + Math.floor(rand() * 13) }, (_, i) => ({ document_id: d.id, index: i + 1, status: pick(["ready", "ready", "ready", "pending", "failed"]), hook: null, headline: null, quiz: quizOf() }))),
  );
  const reels = await reelsByDocument(
    docs.map((d) => d.id),
    (part) => table(all).read(part, true),
  );
  const asked: number[] = [];
  const got = await pickDailyRefresh(userId, docs, reels, (docIds, indexes) => {
    const want = new Set(docIds);
    const idx = new Set(indexes);
    const out = all.filter((r) => want.has(r.document_id) && idx.has(r.index) && r.status === "ready").map((r) => ({ document_id: r.document_id, index: r.index, quiz: r.quiz }));
    asked.push(out.length);
    return Promise.resolve({ data: out, error: null });
  }, now);
  const want = oldPick(userId, docs, all, now);
  if (JSON.stringify(got) === JSON.stringify(want)) same++;
  else if (failures < 5) console.log("  differs:", JSON.stringify({ got, want }));
  if (want) found++;
  quizRows += asked.reduce((a, b) => a + b, 0);
  oldQuizRows += all.length;
}
check(same === CASES, `the daily refresh picks what the old code picked in ${same} of ${CASES} made-up accounts (${found} with a question)`);
check(quizRows < oldQuizRows / 3, `quizzes read: ${quizRows} rows in all, against ${oldQuizRows} before (batches of ${REFRESH_READ} candidates)`);

console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
