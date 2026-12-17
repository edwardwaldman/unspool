// The "Share what you learned" card (switch share_card): what it may say. Pure, so the image route (/r/[slug]/card)
// and the tests share it. The card carries the shared reel's own title (read on the server from the share link, never
// from the request) and a quiz score: no name, account, document title or anything else about the person.

/** Portrait, so it posts as an image (stories, chats) as well as it previews. */
export const CARD_SIZE = { width: 1080, height: 1350 };
/** The most quizzes a document can have (one per reel; MAX_REELS in src/lib/config.ts). */
export const MAX_SCORE_OF = 15;
/** Shown instead of a title the card's fonts can't draw. */
export const FALLBACK_TITLE = "A reel made with Unspool";
/** Longest title shown, in characters: longer ones end in "…". */
const MAX_TITLE = 90;

export type Score = { right: number; of: number };

/** ?r=4&n=5 → 4 of 5; anything else (missing, not whole numbers, more right than asked, over 15) → no score. */
export function parseScore(r: string | null | undefined, n: string | null | undefined): Score | null {
  if (!r || !n || !/^\d{1,2}$/.test(r) || !/^\d{1,2}$/.test(n)) return null;
  const right = Number(r), of = Number(n);
  if (of < 1 || of > MAX_SCORE_OF || right > of) return null;
  return { right, of };
}

/** The card's address for a share link, with the score when there is one. */
export const cardPath = (slug: string, score: Score | null) => `/r/${encodeURIComponent(slug)}/card${score ? `?r=${score.right}&n=${score.of}` : ""}`;

/** What the score says under the big number. */
export const scoreWords = (s: Score) => (s.of === 1 ? "quiz question right" : "quiz questions right");

// What the brand fonts draw themselves: Latin with its accents, digits, everyday punctuation and symbols. Anything else
// makes the image renderer fetch a font mid-render, and some of those it can't shape (the render then fails).
const DRAWABLE = /^[\u0020-\u007e\u00a0-\u017f\u2013\u2014\u2018\u2019\u201c\u201d\u2026]$/u;
const letters = (s: string) => s.match(/\p{L}/gu)?.length ?? 0;

/** The title kept to what the card can draw, cut to length; null when too little of it is left to read. */
export function cardTitle(raw: string): string | null {
  const plain = raw.replace(/[*#^~_]+/g, "").replace(/\s+/g, " ").trim();
  const kept = Array.from(plain)
    .filter((c) => DRAWABLE.test(c))
    .join("")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
  const n = letters(kept);
  if (n < 3 || n < letters(plain) * 0.6) return null;
  const chars = Array.from(kept);
  return chars.length > MAX_TITLE ? `${chars.slice(0, MAX_TITLE - 1).join("").trimEnd()}…` : kept;
}

/** Font size for the title by its length (Unbounded, on a 1080 px wide card). */
export const titleSize = (title: string) => (title.length > 60 ? 64 : title.length > 36 ? 78 : 92);
