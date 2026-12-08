// Line up a script with timed words heard in (or reported for) its audio: OpenAI's clip transcribed by whisper, or
// the word timestamps Inworld returns with its audio. Self-contained (no imports) so the plain-node test
// (scripts/tts-inworld-test.mts) can run it.

export type HeardWord = { word: string; start: number };

export const normWord = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const SPOKEN: Record<string, string> = { "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten" };

/**
 * Word start times (fractions of the clip, 0..1) for `script` (the line's words, as text.split(/\s+/)), from timed
 * words. Script words are matched in order to heard words (allowing for numbers read out and symbols spelled
 * differently, looking a few words ahead for splits and merges); unmatched words are spread between their matched
 * neighbours following `estimates` (each word's estimated start in seconds). Null when too few match.
 */
export function alignWordStarts(script: string[], heardWords: HeardWord[], duration: number, estimates: number[]): number[] | null {
  const heard = heardWords.map((w) => ({ w: normWord(w.word), start: w.start })).filter((h) => Number.isFinite(h.start));
  if (!heard.length || !script.length || !(duration > 0)) return null;

  const starts: (number | null)[] = new Array(script.length).fill(null);
  let j = 0;
  script.forEach((word, i) => {
    const want = normWord(word);
    if (!want) return;
    const alt = SPOKEN[want];
    for (let k = j; k < Math.min(heard.length, j + 4); k++) {
      const h = heard[k].w;
      if (h === want || (alt && h === alt) || (want.length > 3 && (h.startsWith(want.slice(0, 4)) || (want.startsWith(h) && h.length > 3)))) {
        starts[i] = heard[k].start;
        j = k + 1;
        return;
      }
    }
  });
  const matched = starts.filter((s) => s !== null).length;
  if (matched < Math.max(2, script.length * 0.6)) return null;

  // Fill the gaps: spread unmatched words between the matched times on either side, as the estimates space them.
  const est = script.map((_, i) => estimates[i] ?? (i / script.length) * duration);
  const out = starts.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== null) continue;
    let a = i - 1;
    while (a >= 0 && out[a] === null) a--;
    let b = i + 1;
    while (b < out.length && starts[b] === null) b++;
    const t0 = a >= 0 ? (out[a] as number) : 0;
    const t1 = b < out.length ? (starts[b] as number) : duration;
    const e0 = a >= 0 ? est[a] : 0,
      e1 = b < out.length ? est[b] : duration;
    out[i] = t0 + ((est[i] - e0) / Math.max(1e-6, e1 - e0)) * (t1 - t0);
  }
  // Monotonic and inside the clip.
  let last = 0;
  return out.map((s) => {
    last = Math.max(last, Math.min(duration, s as number));
    return Math.min(1, last / duration);
  });
}
