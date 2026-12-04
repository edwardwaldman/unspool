import type { HighlightColor } from "./schema";

// Highlight markup used in scripts:
//   *word* -> primary (thread accent)   #word# -> warn (coral: traps, risks)
//   ^word^ -> yellow (butter: highlight)  ~word~ -> cyan (sage: the correct / safe choice)

export type Token = { text: string; color: HighlightColor | null };

const MARKS: Record<string, HighlightColor> = { "*": "primary", "#": "warn", "^": "yellow", "~": "cyan" };

/**
 * Markdown emphasis the writer sometimes slips in instead of the marks above: **bold** (and __bold__) read as the
 * primary mark, _italic_ as plain text. Left alone, "**word**" put an asterisk on screen each side of the word and
 * "_word_" showed its underscores. snake_case, lone underscores and a blank to fill in ("the ___ of a cell", which
 * read "the _ of a cell") are left as they are.
 */
function fromMarkdown(input: string): string {
  if (!/[*_]{2}|_/.test(input)) return input;
  return input
    .replace(/\*\*(\S(?:[^*]*?\S)?)\*\*/g, "*$1*")
    .replace(/(^|[^\p{L}\p{N}_])__([^\s_](?:[^_]*?[^\s_])?)__(?![\p{L}\p{N}_])/gu, "$1$2")
    .replace(/(^|[^\p{L}\p{N}_])_([^\s_](?:[^_\n]*?[^\s_])?)_(?![\p{L}\p{N}_])/gu, "$1$2");
}

/**
 * Where a mark can open: right before a word (never before a space: "5 * 3"), and a ^ or ~ never inside a word or
 * number ("x^2 + y^2" coloured "2 + y" and ate both carets; "5~10" is a range).
 */
function opensAt(s: string, i: number) {
  const next = s[i + 1];
  if (!next || /\s/.test(next)) return false;
  return !((s[i] === "^" || s[i] === "~") && i > 0 && /[\p{L}\p{N}]/u.test(s[i - 1]));
}

/**
 * Split marked-up text into colored runs. Unclosed markers are treated as plain text. A mark only closes at the end
 * of a word (never after a space), so "~5 km to ~10 km" or "the #1 and #2 causes" stay as written instead of
 * colouring everything between the two signs and dropping them.
 */
export function parseMarkup(raw: string): Token[] {
  const input = fromMarkdown(raw);
  const out: Token[] = [];
  let buf = "";
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    const color = MARKS[ch];
    if (color && opensAt(input, i)) {
      let end = input.indexOf(ch, i + 1);
      // A sign that starts the next word instead of ending this one ("the #1 trap and a #real# mark") means this one
      // was never a mark: it stays as written, and the next one gets its own chance to open.
      while (end > i + 1 && /\s/.test(input[end - 1])) end = opensAt(input, end) ? -1 : input.indexOf(ch, end + 1);
      if (end > i + 1) {
        if (buf) out.push({ text: buf, color: null });
        buf = "";
        out.push({ text: input.slice(i + 1, end), color });
        i = end + 1;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  if (buf) out.push({ text: buf, color: null });
  return out;
}

export function stripMarkup(input: string): string {
  return parseMarkup(input)
    .map((t) => t.text)
    .join("");
}

export type Word = { text: string; color: HighlightColor | null };

/** Words (whitespace-separated) with the highlight color they inherit. */
export function markupWords(input: string): Word[] {
  const words: Word[] = [];
  let pendingGlue = false;
  for (const tok of parseMarkup(input)) {
    const parts = tok.text.split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      if (/^\s+$/.test(p)) {
        pendingGlue = false;
        continue;
      }
      // A run that starts mid-word (e.g. "*stat*istic") glues onto the previous word.
      if (pendingGlue && words.length) {
        const prev = words[words.length - 1];
        prev.text += p;
        prev.color = prev.color ?? tok.color;
      } else {
        words.push({ text: p, color: tok.color });
      }
      pendingGlue = true;
    }
  }
  return words;
}

export const COLOR_VAR: Record<HighlightColor, string> = {
  primary: "var(--thread)",
  warn: "var(--coral)",
  yellow: "var(--butter)",
  cyan: "var(--sage)",
};
