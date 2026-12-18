// The Studio's reads of its documents' reels (src/app/studio/page.tsx), kept apart from the page so they can be checked
// with a stand-in database (scripts/studio-reels-test.mts).
import type { DailyRefreshQ } from "@/components/studio/daily-refresh";
import { MAX_REELS } from "./config";

/** What the Studio's list needs of each reel. */
export type ReelLine = { document_id: string; index: number; status: string; hook: string | null; headline: string | null };
export const REEL_LINE_COLUMNS = "document_id,index,status,hook,headline:script_json->>headline";

/** The database API returns at most this many rows a request, whatever the query asks for. */
const API_ROWS = 1000;
/** Documents whose reels are read in one request: each has at most MAX_REELS, so a request stays under API_ROWS. */
export const REEL_READ_DOCS = Math.max(1, Math.floor((API_ROWS * 0.75) / MAX_REELS));

type Rows<T> = PromiseLike<{ data: T[] | null; error: { message?: string } | null }>;

/**
 * Every reel of these documents, by document and in order. Read a few documents at a time, side by side: read for all
 * of the Studio's 100 documents at once (up to 1,500 rows), the answer was cut at the API's 1,000 rows without a word,
 * and in no order, so older documents lost their counts and headlines. `read` asks for one part (ordered by document
 * and index).
 */
export async function reelsByDocument(ids: string[], read: (part: string[]) => Rows<ReelLine>): Promise<Map<string, ReelLine[]>> {
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += REEL_READ_DOCS) parts.push(ids.slice(i, i + REEL_READ_DOCS));
  const answers = await Promise.all(parts.map((part) => read(part)));
  const byDoc = new Map<string, ReelLine[]>();
  for (const { data, error } of answers) {
    if (error) console.error("studio: reading reels failed", error.message);
    for (const r of data ?? []) {
      const list = byDoc.get(r.document_id);
      if (list) list.push(r);
      else byDoc.set(r.document_id, [r]);
    }
  }
  for (const list of byDoc.values()) list.sort((a, b) => a.index - b.index);
  return byDoc;
}

/** What the daily refresh needs of a Studio document. */
export type RefreshDoc = { id: string; name: string; unlocked: boolean; freeReels: number; createdAt: string };
type QuizRow = { document_id: string; index: number; quiz: unknown };

/** Quizzes read at a time while picking the daily refresh, in the order the pick goes. */
export const REFRESH_READ = 20;

/** The day's order for the refresh candidates: a stable number per account, day, document and reel. */
const dayKey = (t: string) => [...t].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);

/** A quiz usable as the daily refresh: a question, 2-4 non-empty options and an answer among them. */
export function refreshQuiz(raw: unknown): Pick<DailyRefreshQ, "question" | "options" | "answer"> | null {
  const q = raw as { question?: unknown; options?: unknown; answer?: unknown } | null;
  const options = Array.isArray(q?.options) ? (q!.options as unknown[]).filter((o): o is string => typeof o === "string" && o.trim() !== "").slice(0, 4) : [];
  const answer = typeof q?.answer === "number" ? q.answer : -1;
  if (typeof q?.question !== "string" || options.length < 2 || answer < 0 || answer >= options.length) return null;
  return { question: q.question, options, answer };
}

/**
 * The daily refresh: one quiz question from a reel they can already watch, the same all day (Eastern), favouring
 * documents from earlier days (a refresher, not a repeat of what they just watched). The candidates are put in the day's
 * order first (each hashed once; the sort used to hash both sides of every comparison) and only the first few quizzes
 * in that order are read (every reel's quiz used to be read). Picks what the old way picked: the first in the day's
 * order with a usable quiz, from an earlier day's document if any has one.
 */
export async function pickDailyRefresh(
  userId: string,
  docs: RefreshDoc[],
  reels: Map<string, ReelLine[]>,
  readQuizzes: (docIds: string[], indexes: number[]) => Rows<QuizRow>,
  now = Date.now(),
): Promise<DailyRefreshQ | null> {
  const day = new Date(now).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const cands = docs.flatMap((d) => {
    const old = now - Date.parse(d.createdAt) > 18 * 3600e3;
    return (reels.get(d.id) ?? [])
      .filter((r) => r.status === "ready" && (d.unlocked || r.index <= d.freeReels))
      .map((r) => ({ d, reel: r.index, old, key: dayKey(`${userId}${day}${d.id}${r.index}`) }));
  });
  cands.sort((a, b) => Number(b.old) - Number(a.old) || a.key - b.key);
  for (let i = 0; i < cands.length; i += REFRESH_READ) {
    const batch = cands.slice(i, i + REFRESH_READ);
    const { data, error } = await readQuizzes([...new Set(batch.map((c) => c.d.id))], [...new Set(batch.map((c) => c.reel))]);
    if (error) throw new Error(error.message ?? "reading quizzes failed");
    const quizzes = new Map((data ?? []).map((r) => [`${r.document_id}:${r.index}`, r.quiz]));
    for (const c of batch) {
      const q = refreshQuiz(quizzes.get(`${c.d.id}:${c.reel}`));
      if (q) return { day, docId: c.d.id, docName: c.d.name, reel: c.reel, ...q };
    }
  }
  return null;
}
