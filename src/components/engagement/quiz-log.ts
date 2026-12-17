"use client";

import { useEffect } from "react";
import type { ReelDTO } from "@/lib/spool-types";
import type { QuizState } from "../reel/use-playback";

// Which of a document's quizzes were answered right, kept in this tab only (sessionStorage "unspool:quiz-review"), so
// the questions missed come back at the end of the document's reels (switch quiz_review) and the share card can say
// the score (switch share_card). Only the reel number and right / missed: never the question or the answer chosen.
// The first answer to each quiz is the one that counts, as in Teams progress (/api/progress).

const KEY = "unspool:quiz-review";
/** Documents remembered at most (the oldest is dropped). */
export const LOG_DOCS = 20;

/** Per document id: reel index → 1 (right) or 0 (missed: wrong, or the time ran out). */
export type QuizLog = Record<string, Record<string, 0 | 1>>;

/** The log with one result added; the first result per reel stays, and only the LOG_DOCS latest documents are kept. */
export function withResult(log: QuizLog, docId: string, index: number, right: boolean): QuizLog {
  const doc = log[docId] ?? {};
  if (String(index) in doc) return log;
  const next: QuizLog = { ...log };
  delete next[docId];
  next[docId] = { ...doc, [String(index)]: right ? 1 : 0 };
  const ids = Object.keys(next);
  for (const id of ids.slice(0, Math.max(0, ids.length - LOG_DOCS))) delete next[id];
  return next;
}

/** Right answers out of quizzes answered (or timed out), for one document. */
export function scoreOf(results: Record<string, 0 | 1> | undefined) {
  const v = Object.values(results ?? {});
  return { right: v.filter((x) => x === 1).length, of: v.length };
}

/** The document's reels whose quiz was missed, in order, that can be asked again (ready, unlocked, with a quiz). */
export function missedReels(results: Record<string, 0 | 1> | undefined, reels: ReelDTO[]): ReelDTO[] {
  return reels
    .filter((r) => results?.[String(r.index)] === 0 && !r.locked && r.status === "ready" && Boolean(r.script?.quiz?.options?.length))
    .sort((a, b) => a.index - b.index);
}

let memory: QuizLog = {};
const isLog = (x: unknown): x is QuizLog => Boolean(x) && typeof x === "object" && !Array.isArray(x);

export function readLog(): QuizLog {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (isLog(raw)) memory = raw;
  } catch {
    // private mode or a blocked storage: this page's memory only
  }
  return memory;
}

function save(log: QuizLog) {
  memory = log;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // as above
  }
}

/** Remember the result of this reel's quiz once it is revealed (docId null: off, nothing stored). */
export function useQuizLog(docId: string | null, index: number, quiz: QuizState, answer: number) {
  const result = quiz.revealed ? (quiz.selected === answer ? 1 : 0) : null;
  useEffect(() => {
    if (!docId || result === null) return;
    save(withResult(readLog(), docId, index, result === 1));
  }, [docId, index, result]);
}
