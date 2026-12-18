// The hashtags under a reel ("#apstats #studytok"), from its document's name (no React, so plain-node tests can run it).

import { cutAtWord, graphemes } from "@/lib/segment";
import { sentenceCase } from "./text";

const STOP = /^(the|and|for|of|to|a|an|in|on|at|by|with|from|into|is|are|was|be|its|it|their|your|our|my|his|her|this|that|these|those|how|what|why|when|who|which|you|we|they|vs|test|practice|notes|pdf|part|unit|chapter)$/;

/** "#apstats #studytok": a tag from the document's name, plus the study tag. `lang`: the reel's language (sentenceCase). */
export function hashtags(doc: string, lang?: string) {
  // Only words that carry the topic ("Enzymes and their blockers" made "#enzymestheir", "Stress is your body's
  // reaction" made "#stressis"). Letters with accents are letters: dropping everything outside a-z broke words in
  // non-English titles ("Ľadovce" made "#adovce"). Two-letter words are joining words in most languages ("na", "la",
  // "de", "en": "Mesto na rieke" made "#mestona"), unless written in capitals (AP, AI, EU). A name in all capitals is
  // cased first the way it reads under the account, which keeps the known acronyms in capitals: "MESTO NA RIEKE"
  // still made "#mestona", and dropping every two-letter word there made "AI TOOLS FOR KIDS" "#toolskids".
  // Thai and Indic vowel signs and tone marks are part of the word (\p{M}): split at the marks, "หัวใจของมนุษย์" made
  // "#วใจของมน" and "मानव हृदय" no tag at all. The length still counts code points, marks included: Hindi's joining words
  // are two ("का", "की", "से", "और"), and short words like "दिल" (heart) are three.
  const words = sentenceCase(doc.replace(/\.[a-z0-9]{2,5}$/i, ""), lang)
    .replace(/['’]s\b/gi, "")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => [...w].length > 2 || (w.length === 2 && /^\p{Lu}+$/u.test(w)))
    .map((w) => w.toLowerCase())
    .filter((w) => !STOP.test(w));
  const joined = words.slice(0, 2).join("");
  // At most 20 characters, cut where a word ends when it can (Thai and Chinese names have no spaces to cut at).
  const short = graphemes(joined).slice(0, 20).join("");
  const tag = short.length < joined.length ? cutAtWord(joined, short.length) || short : joined;
  return [tag && `#${tag}`, "#studytok"].filter(Boolean).join(" ");
}
