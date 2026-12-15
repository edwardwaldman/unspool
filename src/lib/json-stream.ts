// Reads a JSON object that is still streaming in: the top-level fields and array items whose last character has
// arrived, nothing that is only half written. Used to start reel 1 from the planner's first entries and to voice a
// reel's lines while the rest of its script is still being written.
//
// Self-contained (no imports) so it runs in a plain-node test.

export type PartialObject = {
  /** Top-level fields whose whole value has arrived (strings, numbers, booleans, null, objects). */
  fields: Record<string, unknown>;
  /** Top-level arrays, holding only the items that are complete so far. */
  items: Record<string, unknown[]>;
  /** Top-level arrays whose closing bracket has arrived: every item they will ever hold is in `items`. */
  closed: string[];
};

const isSpace = (c: string | undefined) => c === " " || c === "\n" || c === "\r" || c === "\t";

function skipSpace(t: string, i: number) {
  while (i < t.length && isSpace(t[i])) i++;
  return i;
}

/** The index just past the string that opens at t[i] (a quote), or -1 when its closing quote hasn't arrived. */
function stringEnd(t: string, i: number) {
  for (let j = i + 1; j < t.length; j++) {
    if (t[j] === "\\") j++;
    else if (t[j] === '"') return j + 1;
  }
  return -1;
}

/**
 * The index just past the value that starts at t[i], or -1 when it isn't complete yet. A number or a literal counts
 * as complete only once a character after it has arrived ("12" may still become "125", "tru" isn't "true" yet).
 */
function valueEnd(t: string, i: number): number {
  const c = t[i];
  if (c === undefined) return -1;
  if (c === '"') return stringEnd(t, i);
  if (c === "{" || c === "[") {
    let depth = 0;
    for (let j = i; j < t.length; j++) {
      const d = t[j];
      if (d === '"') {
        const end = stringEnd(t, j);
        if (end < 0) return -1;
        j = end - 1;
      } else if (d === "{" || d === "[") depth++;
      else if (d === "}" || d === "]") {
        depth--;
        if (depth === 0) return j + 1;
      }
    }
    return -1;
  }
  let j = i;
  while (j < t.length && !isSpace(t[j]) && t[j] !== "," && t[j] !== "}" && t[j] !== "]") j++;
  return j < t.length ? j : -1;
}

/** What has fully arrived of the first JSON object in `text` (prose before it, as in a prompted reply, is skipped). */
export function readPartialObject(text: string): PartialObject {
  const out: PartialObject = { fields: {}, items: {}, closed: [] };
  let i = text.indexOf("{");
  if (i < 0) return out;
  i++;
  for (;;) {
    i = skipSpace(text, i);
    if (text[i] === ",") { i++; continue; }
    if (text[i] !== '"') return out; // the end of the object, or more is still to come
    const keyEnd = stringEnd(text, i);
    if (keyEnd < 0) return out;
    let key: string;
    try {
      key = JSON.parse(text.slice(i, keyEnd)) as string;
    } catch {
      return out;
    }
    i = skipSpace(text, keyEnd);
    if (text[i] !== ":") return out;
    i = skipSpace(text, i + 1);
    if (i >= text.length) return out;
    if (text[i] === "[") {
      const list: unknown[] = [];
      out.items[key] = list;
      i++;
      for (;;) {
        i = skipSpace(text, i);
        if (text[i] === ",") { i++; continue; }
        if (text[i] === "]") {
          i++;
          out.closed.push(key);
          break;
        }
        const end = valueEnd(text, i);
        if (end < 0) return out;
        try {
          list.push(JSON.parse(text.slice(i, end)));
        } catch {
          return out;
        }
        i = end;
      }
      continue;
    }
    const end = valueEnd(text, i);
    if (end < 0) return out;
    try {
      out.fields[key] = JSON.parse(text.slice(i, end));
    } catch {
      return out;
    }
    i = end;
  }
}
