import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

/**
 * The shared-reel link preview card (1200x630): the reel's hook on the brand's flat dark green, an accent bar, the
 * wordmark. Rendered to PNG bytes before the response goes out, so a card that can't be drawn is caught here and a
 * simpler one is sent instead.
 *
 * Why: an ImageResponse renders while it streams, after the 200 is already out. A hook the brand fonts can't draw
 * (Arabic, for one) makes the renderer load a matching font on the fly, and some of those fonts use shaping rules the
 * renderer doesn't support ("lookupType: 5 - substFormat: 3 is not yet supported"). The render then failed mid-stream
 * ("failed to pipe response") and the link had no preview at all.
 */

export const CARD_SIZE = { width: 1200, height: 630 };
/** The hook line when the reel's own hook can't be drawn. */
export const FALLBACK_LINE = "A reel made with Unspool";
/** Longest hook shown, in characters (graphemes): longer ones end in "…". */
const MAX_HOOK = 160;
/** One render may take this long: a font or emoji download that hangs falls through to the next card. */
const ATTEMPT_MS = 6000;

type Font = { name: string; data: ArrayBuffer | Buffer; weight: 500 | 700 | 800; style: "normal" };

const font = (f: string) => readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "brand", "fonts", f));
let fonts: Promise<Font[]> | null = null;
/** The three brand fonts, read once per server instance (a failed read is retried on the next request). */
export function loadFonts() {
  fonts ??= Promise.all([font("Unbounded-700.ttf"), font("Syne-800.ttf"), font("InstrumentSans-500.ttf")]).then(
    ([unbounded, syne, instrument]): Font[] => [
      { name: "Unbounded", data: unbounded, weight: 700, style: "normal" },
      { name: "Syne", data: syne, weight: 800, style: "normal" },
      { name: "Instrument", data: instrument, weight: 500, style: "normal" },
    ],
    (err) => {
      fonts = null;
      throw err;
    },
  );
  return fonts;
}

// What the brand fonts draw themselves: Latin with its accents, digits, everyday punctuation and symbols.
const DRAWABLE = /^[\u0020-\u007e\u00a0-\u017f\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2022\u2026\u20ac]$/u;
const letters = (s: string) => s.match(/\p{L}/gu)?.length ?? 0;

/**
 * The hook kept to characters the brand fonts draw (an emoji or a word in another script dropped), or null when that
 * leaves too little of it to read: a hook mostly in another script would come out as scattered fragments.
 */
export function drawableHook(hook: string): string | null {
  const kept = Array.from(hook)
    .filter((c) => DRAWABLE.test(c))
    .join("")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
  const n = letters(kept);
  if (n < 3 || n < letters(hook) * 0.6) return null;
  return kept;
}

const graphemes = (s: string) => Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s), (g) => g.segment);

/** The hook as shown (cut at a whole character, never inside an emoji) and the font size that fits its length. */
export function fitHook(hook: string) {
  const g = graphemes(hook.replace(/\s+/g, " ").trim());
  const text = g.length > MAX_HOOK ? `${g.slice(0, MAX_HOOK - 3).join("").trimEnd()}…` : g.join("");
  return { text, fontSize: g.length > 110 ? 46 : g.length > 70 ? 56 : 66 };
}

const MARK = (accent: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="10" width="26" height="5" fill="#e9f0e4"/><rect x="8" y="49" width="26" height="5" fill="#e9f0e4"/><rect x="12" y="15" width="18" height="34" fill="${accent}"/><rect x="12" y="23" width="18" height="2" fill="#0f1d18"/><rect x="12" y="31" width="18" height="2" fill="#0f1d18"/><rect x="12" y="39" width="18" height="2" fill="#0f1d18"/><path d="M30 19H46V24" fill="none" stroke="${accent}" stroke-width="3"/><rect x="38" y="24" width="18" height="30" fill="#e9f0e4"/><path d="M44 32L52 39L44 46Z" fill="#0f1d18"/></svg>`,
  )}`;

function Card({ hook, accent }: { hook: string; accent: string }) {
  const { text, fontSize } = fitHook(hook);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#0f1d18", color: "#e9f0e4", fontFamily: "Instrument" }}>
      <div style={{ width: 18, height: "100%", background: accent }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 72px 56px 64px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* A plain <img> is what the card renderer draws (next/image has no meaning inside an ImageResponse). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MARK(accent)} width={64} height={64} alt="" />
          <div style={{ fontFamily: "Syne", fontSize: 46, letterSpacing: "-0.02em" }}>unspool</div>
        </div>
        {/* A long word or link with no spaces wraps instead of running off the card. */}
        <div style={{ display: "flex", fontFamily: "Unbounded", fontSize, lineHeight: 1.12, letterSpacing: "-0.02em", maxWidth: 1000, wordBreak: "break-word" }}>{text}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28 }}>
          <div style={{ display: "flex", color: "#8ea595" }}>Made with Unspool. Turn any document into reels</div>
          <div style={{ display: "flex", background: accent, color: "#0f1d18", padding: "10px 24px", fontSize: 26, borderRadius: 999 }}>Watch the reel</div>
        </div>
      </div>
    </div>
  );
}

function withTimeout<T>(p: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/** The first attempt that produces an image, in order; null when none does. Failures are logged without the hook. */
export async function firstThatRenders(attempts: { label: string; run: () => Promise<ArrayBuffer> }[], ms = ATTEMPT_MS) {
  for (const { label, run } of attempts) {
    try {
      return { png: await withTimeout(run(), ms), label };
    } catch (err) {
      console.warn(`[og] share card (${label}) could not be drawn, trying the next one:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}

/** Draws one card to PNG bytes now (awaiting the whole stream), so any failure surfaces here, not mid-response. */
async function draw(hook: string, accent: string) {
  return new ImageResponse(<Card hook={hook} accent={accent} />, { ...CARD_SIZE, fonts: await loadFonts() }).arrayBuffer();
}

/**
 * The preview for a reel: its hook as written; if that can't be drawn, the hook without the characters the brand fonts
 * lack; then the plain card with FALLBACK_LINE. Null only if even that fails (the caller sends the static image).
 */
export function renderShareCard(hook: string, accent: string) {
  const attempts = [{ label: "hook", run: () => draw(hook, accent) }];
  const safe = drawableHook(hook);
  if (safe && safe !== hook) attempts.push({ label: "drawable hook", run: () => draw(safe, accent) });
  attempts.push({ label: "plain", run: () => draw(FALLBACK_LINE, accent) });
  return firstThatRenders(attempts);
}
