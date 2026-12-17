import { stripMarkup } from "@/lib/markup";
import type { ReelScript } from "@/lib/schema";
import type { PlayerLang } from "../reel/text";

// The quiz's one-line "Why" (switch quiz_why): taken only from the reel itself. Its own explanation when it has one
// (first reason sentence, not the sentence that just names the answer), otherwise the reel's own line the right answer
// came from, shown as a quote. Nothing is written or made up here.

export type Why = { text: string; quoted: boolean };

/** "Why" in each language the player speaks (src/components/reel/text.ts). */
const WHY: Record<PlayerLang, string> = { en: "Why", sk: "Prečo", cs: "Proč", pl: "Dlaczego", es: "Por qué", pt: "Por quê", fr: "Pourquoi", it: "Perché", de: "Warum", nl: "Waarom" };
export const whyLabel = (lang: PlayerLang) => WHY[lang] ?? WHY.en;

/** Longest "Why" shown, in characters: longer ones are cut at a word and end in "…". */
export const WHY_MAX = 160;

const clean = (s: string) => stripMarkup(s ?? "").replace(/\s+/g, " ").trim();
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (s: string) => norm(s).split(" ").filter((w) => w.length > 3);

/** Sentences of a line ("e.g." and decimals stay whole: a break needs a capital, digit or quote after it). */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}"“'(¿¡])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Cut at a word boundary to WHY_MAX characters. */
export function clip(text: string, max = WHY_MAX): string {
  const g = Array.from(text);
  if (g.length <= max) return text;
  const cut = g.slice(0, max - 1).join("");
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.–—-]+$/u, "")}…`;
}

/** The sentence only names the right answer ("Mitochondria." or "The answer is mitochondria."). */
function namesAnswer(sentence: string, right: string) {
  const s = norm(sentence), r = norm(right);
  if (!r) return false;
  return s === r || (s.split(" ").length <= r.split(" ").length + 3 && s.includes(r));
}

/** The reel's spoken line that shares most words with the right answer (ties: the question's words decide). */
export function sourceLine(quiz: Pick<ReelScript["quiz"], "question" | "options" | "answer">, beats: { say?: string }[]): string | null {
  const right = new Set(words(quiz.options[quiz.answer] ?? ""));
  if (!right.size) return null;
  const asked = new Set(words(quiz.question));
  let best: { line: string; score: number } | null = null;
  for (const b of beats) {
    const line = clean(b.say ?? "");
    if (!line) continue;
    const w = new Set(words(line));
    const hits = [...right].filter((x) => w.has(x)).length;
    if (!hits) continue;
    const score = hits * 3 + [...asked].filter((x) => w.has(x)).length;
    if (!best || score > best.score) best = { line, score };
  }
  return best?.line ?? null;
}

/** The one-line "Why" for a reel's quiz, or null when the reel has neither an explanation nor a matching line. */
export function whyLine(quiz: Pick<ReelScript["quiz"], "question" | "options" | "answer" | "explain">, beats: { say?: string }[]): Why | null {
  const right = clean(quiz.options[quiz.answer] ?? "");
  const explain = clean(quiz.explain ?? "");
  if (explain) {
    const all = sentences(explain);
    const reason = all.find((s, i) => !(i === 0 && namesAnswer(s, right))) ?? all[0] ?? explain;
    return { text: clip(reason), quoted: false };
  }
  const line = sourceLine(quiz, beats);
  return line ? { text: clip(line), quoted: true } : null;
}
