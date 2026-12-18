// Scripts write titles, tags and labels in caps ("POPULATION vs SAMPLE", "GUARANTEED QUESTION").
// The player shows them in sentence case, keeping real acronyms.

const ACRONYMS = new Set([
  "I", "AP", "SAT", "ACT", "GPA", "SRS", "US", "USA", "UK", "EU", "UN", "AI", "GDP", "CPI", "PDF", "DNA", "RNA", "CEO", "CFO",
  "HR", "IQ", "TV", "FAQ", "API", "ID", "URL", "NASA", "FBI", "IRS", "VAT", "GST", "LLC", "IP", "ROI", "KPI", "MRI", "ER",
  "EPS", "ATP", "ADP", "NADPH", "HTML", "CSS", "USD", "UV", "WWI", "WWII", "CO", "NATO", "OK", "ETF", "IPO", "APR", "SEC",
  // Russian, Ukrainian and Bulgarian ones ("ИСТОРИЯ СССР" read "История ссср", "РОЛЬ ДНК" read "Роль днк").
  "ДНК", "РНК", "АТФ", "СССР", "США", "ООН", "ВВП", "ЕС", "ЄС", "РФ", "СНГ", "НАТО", "ВИЧ", "СПИД", "КГБ", "ЦРУ", "ЕГЭ", "ОГЭ",
  "ЗНО", "НМТ", "СМИ", "ВОЗ", "МВФ", "ЮНЕСКО", "ИИ", "ПК", "МКС",
]);
/** Acronyms with a fixed mixed case. */
// Brand names keep their own casing ("TIKTOK LINK" read "Tiktok link").
const CASED: Record<string, string> = { YOY: "YoY", QOQ: "QoQ", MOM: "MoM", PH: "pH", TIKTOK: "TikTok", YOUTUBE: "YouTube", LINKEDIN: "LinkedIn", IPHONE: "iPhone", IPAD: "iPad", IOS: "iOS", MACOS: "macOS", GITHUB: "GitHub", PAYPAL: "PayPal", OPENAI: "OpenAI", JAVASCRIPT: "JavaScript", TYPESCRIPT: "TypeScript", POWERPOINT: "PowerPoint", WHATSAPP: "WhatsApp", ECOMMERCE: "eCommerce" };
/** Function names that are lowercase in maths. */
const MATH_WORDS = new Set(["LIM", "SIN", "COS", "TAN", "LOG", "LN", "EXP", "MAX", "MIN", "SQRT"]);
/** After a number these are suffixes ("2ND", "1990S"), not codes. */
const NUMBER_SUFFIX = new Set(["ST", "ND", "RD", "TH", "S"]);
/** Month and weekday names are proper nouns in English ("2 FEB 1850" read "2 feb 1850"). "MARCH" and "MAY" are
 * also everyday words, so they only count next to a number ("1 MARCH", "MAY 1850"). */
const CALENDAR = new Set([
  "JANUARY", "FEBRUARY", "APRIL", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER", "JAN", "FEB",
  "JUN", "JUL", "AUG", "SEP", "SEPT", "OCT", "NOV", "DEC", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY",
  "SATURDAY", "SUNDAY",
]);
const CALENDAR_NEAR_NUMBER = new Set(["MARCH", "MAY"]);
/** Countries, continents, peoples and languages keep their capital in English ("RURAL NORWAY" read "Rural
 * norway", "SPEAK ITALIAN" read "Speak italian"). Words that are also everyday words ("turkey", "polish", "china") are left out. */
const PROPER = new Set([
  "FRANCE", "BRITAIN", "ENGLAND", "SCOTLAND", "WALES", "RUSSIA", "GERMANY", "ITALY", "JAPAN", "CANADA", "MEXICO", "BRAZIL", "ARGENTINA",
  "SPAIN", "PORTUGAL", "NETHERLANDS", "HOLLAND", "BELGIUM", "SWITZERLAND", "AUSTRIA", "HUNGARY", "POLAND", "GREECE", "SERBIA",
  "ROMANIA", "BULGARIA", "SWEDEN", "NORWAY", "DENMARK", "FINLAND", "IRELAND", "INDIA", "PAKISTAN", "AUSTRALIA", "EGYPT", "ISRAEL",
  "IRAN", "IRAQ", "NIGERIA", "KENYA", "KOREA", "VIETNAM", "CUBA", "UKRAINE", "PERU", "COLOMBIA", "INDONESIA", "PHILIPPINES",
  "THAILAND", "SINGAPORE", "TAIWAN", "SLOVAKIA", "CZECHIA", "CROATIA", "AMERICA", "EUROPE", "AFRICA", "ASIA", "ANTARCTICA",
  "ENGLISH", "BRITISH", "FRENCH", "GERMAN", "SPANISH", "ITALIAN", "DUTCH", "RUSSIAN", "CHINESE", "JAPANESE", "AMERICAN",
  "EUROPEAN", "AFRICAN", "ASIAN", "ROMAN", "GREEK", "LATIN", "ROMANIAN", "SLOVAK", "CZECH", "HUNGARIAN", "SWEDISH", "NORWEGIAN",
  "DANISH", "FINNISH", "IRISH", "SCOTTISH", "WELSH", "INDIAN", "ARABIC", "HEBREW", "TURKISH", "PORTUGUESE", "BRAZILIAN",
  "MEXICAN", "CANADIAN", "AUSTRALIAN", "SOVIET", "UKRAINIAN", "KOREAN", "VIETNAMESE", "EGYPTIAN", "PERSIAN", "BYZANTINE",
]);
/** Place names of two words, title case together. */
const PROPER_PAIRS = /\b(united states|united kingdom|united nations|new zealand|south africa|saudi arabia|south korea|north korea|great britain|soviet union|middle east|world war|cold war|new york|european union)\b/gi;
/** One-letter words in Slovak, Czech, Polish, Spanish, Portuguese, Italian and French ("VODA V LISTOCH", "LUZ Y AGUA"),
 * in Russian, Ukrainian, Belarusian and Bulgarian ("ВОЙНА И МИР") and in Greek (the articles Ο and Η): in those
 * languages they are prepositions, conjunctions and articles, not letters, so they go lower case like any word. */
const SMALL_WORDS = new Set([
  "A", "I", "K", "O", "S", "U", "V", "Z", "E", "Y", "W", "À", "É",
  "А", "В", "И", "К", "О", "С", "У", "Я", "І", "Й", "З", "Ў", "Ο", "Η", "Ή",
]);
/** Function words that only occur in those languages (none of them is also an English word). */
const FOREIGN_WORDS = new Set([
  "JE", "SA", "SÚ", "PRE", "PRI", "AKO", "ALEBO", "ALE", "KTO", "ČO", "NIE", "JAK", "NEBO", "JSOU", "SIĘ", "JEST",
  "EL", "LOS", "LAS", "DEL", "QUE", "POR", "PARA", "CON", "UNA", "UNO", "MUY", "UMA", "COM", "NÃO", "DOS", "DAS", "DELLA",
  "CHE", "PER", "LES", "DES", "DANS", "POUR", "EST", "UNE",
]);

/** A word of two or more letters, none of them Latin (Cyrillic, Greek, Arabic...): such a title is not English. A lone
 * symbol letter ("π", "Δ", "Ω") in an English title doesn't count. */
const nonLatinWord = (w: string) => [...w.replace(/[\p{M}'’]/gu, "")].length > 1 && !/\p{Script=Latin}/u.test(w);

/**
 * "GUARANTEED QUESTION" → "Guaranteed question"; "POPULATION vs SAMPLE" → "Population vs sample". Mixed-case text is
 * left alone. Codes keep their capitals ("Q3 FY26", "$57.0B", "CO2"), single letters stay letters ("Vitamin C",
 * "Plan B"), and maths reads as maths ("LIM F(X) = 7" → "lim f(x) = 7", not "Lim f(x) = 7" or "F(7) = 2").
 * Accented capitals are letters like any other: a Slovak or Spanish word in capitals used to split at the accent and
 * come out half in capitals ("ÚNICO" read "ÚNico", "ŽIVOT" read "Život" only by luck).
 * `lang` (the reel's language: a code or a name, e.g. from reelLang) tells a title in another language that has no
 * accent to give it away ("LUZ Y AGUA" read "Luz Y agua"); without it, or for English, the text decides.
 */
export function sentenceCase(input: string, lang?: string): string {
  const s = input.trim();
  const letters = s.replace(/[^\p{L}]/gu, "");
  if (!letters) return s;
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  if (upper / letters.length < 0.6) return s;
  const math = /\b[A-Za-z]\(|[=≠≤≥<>^√∞]|\b[A-Z] OF [A-Z]\b/.test(s);
  // A word runs through straight and curly apostrophes ("DON’T" split at the curly one and read "Don’T").
  const words = s.toUpperCase().match(/\p{L}[\p{L}\p{M}'’]*/gu) ?? [];
  // Not English: the reel's language says so, or letters of another script ("ВОЙНА И МИР" read "Война И мир"), accented
  // letters, or a function word only other languages use.
  const named = (lang ?? "").trim().toLowerCase();
  const foreign = (named !== "" && !/^(en|eng|english)\b/.test(named)) || words.some(nonLatinWord) || /[À-ÖØ-öø-ɏ]/u.test(s) || words.some((w) => FOREIGN_WORDS.has(w));
  // Only a word that opens the text gets a capital ("7.2 HRS" → "7.2 hrs", not "7.2 Hrs").
  const start = s.search(/[\p{L}\p{N}]/u);
  const cased = s.replace(/\p{L}[\p{L}\p{M}'’]*/gu, (w, at: number) => {
    const up = w.toUpperCase();
    // A possessive is still the name ("NORWAY'S COAST" → "Norway's coast").
    const name = up.replace(/['’]S$/, "");
    const before = s[at - 1] ?? "", after = s[at + w.length] ?? "";
    const cap = (x: string) => (at === start ? x.charAt(0).toUpperCase() + x.slice(1) : x);
    // Glued to a digit: a code or unit ("Q3", "FY26", "$46.7B", "H2O"), unless it's an ordinal or a decade ("2nd", "1990s").
    if (/[0-9]/.test(before) && NUMBER_SUFFIX.has(up)) return w.toLowerCase();
    if (/[0-9]/.test(after) || /[0-9]/.test(before)) return up;
    if (math && (w.length === 1 || MATH_WORDS.has(up))) return w.toLowerCase();
    // Roman numerals stay numerals ("WORLD WAR II", "HENRY VIII"), not "ii" or "viii".
    if (w.length > 1 && /^X{0,3}(?:IX|IV|V?I{0,3})$/.test(up)) return up;
    if (foreign && w.length === 1 && SMALL_WORDS.has(up)) return cap(w.toLowerCase());
    if (!foreign && (PROPER.has(name) || CALENDAR.has(name) || (CALENDAR_NEAR_NUMBER.has(up) && (/\d\s*$/.test(s.slice(0, at)) || /^\s*\d/.test(s.slice(at + w.length))))))
      return up.charAt(0) + up.slice(1).toLowerCase();
    const out = CASED[up] ?? (ACRONYMS.has(up) || (w.length === 1 && up !== "A") ? up : w.toLowerCase());
    return cap(out);
  });
  return foreign ? cased : cased.replace(PROPER_PAIRS, (m) => m.replace(/(^|\s)(\p{L})/gu, (_, sp: string, c: string) => sp + c.toUpperCase()));
}

/** Splits "POT · SPOON" style pairs (scripts use a middle dot as a separator) into their parts. */
export function splitDots(s: string): string[] {
  return s
    .split(/\s*[·•|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Joins a list as plain prose: "PDF, 18 pages, 6,400 words". */
export function joinComma(parts: (string | null | undefined | false)[]): string {
  return parts.filter(Boolean).join(", ");
}

/** "$46.7B", "22%", "1,200", "+3.5 pts", "$57 billion": a figure, not a word. */
export function isNumber(x: string): boolean {
  return /\d/.test(x) && x.replace(/(\d)\s*(bn|b|m|k|x|pts?|billion|million|thousand|percent)\b/gi, "$1").replace(/[\d\s$€£%+\-−.,:/]/g, "").length === 0;
}

// Modern countries a list or icon row may name ("THE ALLIES: France · Britain · Russia" was three identical outline
// flags): each is drawn as its own flag. Only names whose flag is unambiguous today; empires and old states
// ("Ottoman Empire", "Austria-Hungary", "USSR") keep their icon rather than borrow a modern flag.
const FLAGS: Record<string, string> = {
  france: "FR", britain: "GB", "great britain": "GB", "united kingdom": "GB", uk: "GB", russia: "RU", germany: "DE", italy: "IT",
  japan: "JP", china: "CN", "united states": "US", usa: "US", us: "US", america: "US", canada: "CA", mexico: "MX", brazil: "BR",
  argentina: "AR", spain: "ES", portugal: "PT", netherlands: "NL", belgium: "BE", switzerland: "CH", austria: "AT", hungary: "HU",
  poland: "PL", greece: "GR", turkey: "TR", serbia: "RS", romania: "RO", bulgaria: "BG", sweden: "SE", norway: "NO", denmark: "DK",
  finland: "FI", ireland: "IE", india: "IN", pakistan: "PK", australia: "AU", "new zealand": "NZ", egypt: "EG", israel: "IL",
  iran: "IR", iraq: "IQ", "saudi arabia": "SA", "south africa": "ZA", nigeria: "NG", kenya: "KE", korea: "KR", "south korea": "KR",
  "north korea": "KP", vietnam: "VN", cuba: "CU", ukraine: "UA", chile: "CL", peru: "PE", colombia: "CO", indonesia: "ID",
  philippines: "PH", thailand: "TH", singapore: "SG", taiwan: "TW",
};
/** The same countries named in the other languages reels are written in (accents dropped): a Spanish or Slovak list of
 * countries got outline icons where an English one got flags. */
const FLAGS_ABROAD: Record<string, string> = {
  francia: "FR", alemania: "DE", rusia: "RU", espana: "ES", italia: "IT", japon: "JP", "estados unidos": "US", "reino unido": "GB",
  inglaterra: "GB", polonia: "PL", brasil: "BR", grecia: "GR", turquia: "TR", egipto: "EG", ucrania: "UA", suecia: "SE",
  noruega: "NO", holanda: "NL", "paises bajos": "NL", belgica: "BE", suiza: "CH", hungria: "HU", rumania: "RO", irlanda: "IE",
  francuzsko: "FR", francie: "FR", nemecko: "DE", rusko: "RU", spanielsko: "ES", spanelsko: "ES", taliansko: "IT", japonsko: "JP",
  cina: "CN", "spojene staty": "US", "velka britania": "GB", "velka britanie": "GB", anglicko: "GB", anglie: "GB", polsko: "PL",
  madarsko: "HU", rakusko: "AT", cesko: "CZ", slovensko: "SK", ukrajina: "UA", grecko: "GR", recko: "GR", turecko: "TR",
  rumunsko: "RO", kanada: "CA", mexiko: "MX", frankreich: "FR", deutschland: "DE", russland: "RU", spanien: "ES", italien: "IT",
  polen: "PL", ungarn: "HU", osterreich: "AT", schweiz: "CH", niederlande: "NL", griechenland: "GR", allemagne: "DE",
  russie: "RU", espagne: "ES", italie: "IT", angleterre: "GB", pologne: "PL", chine: "CN", "etats unis": "US", "royaume uni": "GB",
  slovakia: "SK", czechia: "CZ", "czech republic": "CZ", croatia: "HR",
};
/** "France" / "THE UNITED STATES" / "Britain · naval power" / "ESPAÑA" → its flag emoji, or "" when the label is not a country. */
export function flagOf(label: string): string {
  const name = (splitDots(label)[0] ?? "").split(/:\s/)[0].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(the|el|la|los|las)\s+/, "").replace(/\./g, "").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
  const code = FLAGS[name] ?? FLAGS_ABROAD[name];
  return code ? String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : "";
}

const plainWords = (x: string) => x.toLowerCase().replace(/[*~^#_]+/g, "").replace(/[^\p{L}\p{N}\s-]+/gu, " ").split(/[\s-]+/).filter(Boolean);
const SKIP = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "by"]);
/**
 * Where in the line (0..1) each label is first said, or -1 when the line never names it. Small words are skipped on
 * both sides, so a label with "and" or "of" in it ("Pros and cons") is still found in the line.
 */
function saidAt(say: string | undefined, labels: string[]): number[] {
  const line = plainWords(say ?? "").filter((w) => !SKIP.has(w));
  return labels.map((label) => {
    const key = plainWords(splitDots(label)[0] ?? label).filter((w) => !SKIP.has(w));
    if (!key.length || !line.length) return -1;
    const at = line.findIndex((_, i) => key.every((w, k) => (line[i + k] ?? "").startsWith(w.slice(0, Math.max(3, w.length - 2)))));
    return at < 0 ? -1 : at / line.length;
  });
}
/**
 * True when the line names at least one of the labels. A list whose line never reads its rows out (a finance reel's
 * cheat sheet, voiced as one general sentence) has nothing to follow: lighting its rows one by one on a clock pointed
 * at a row while the voice said something else.
 */
export function namesAny(say: string | undefined, labels: string[]): boolean {
  return saidAt(say, labels).some((t) => t >= 0);
}
/** The line as spoken (the segment's speech) and when each of its words starts (0..1 of the clip), from the player. */
export type WordTiming = { speech: string; words: number[]; /** The clip's length (s), to turn seconds into fractions. */ duration?: number };

/**
 * When the voice says each label (0..1 of the clip: the start of the word that names it, by the same matching as
 * saidAt), or -1 when the line never names it, or null when the word times don't match the line.
 */
function saidWhen(timing: WordTiming | undefined, labels: string[]): number[] | null {
  if (!timing) return null;
  const tokens = timing.speech.split(/\s+/).filter(Boolean);
  if (!tokens.length || timing.words.length !== tokens.length) return null;
  const line: { w: string; at: number }[] = [];
  tokens.forEach((t, i) => plainWords(t).forEach((w) => !SKIP.has(w) && line.push({ w, at: timing.words[i] })));
  return labels.map((label) => {
    const key = plainWords(splitDots(label)[0] ?? label).filter((w) => !SKIP.has(w));
    if (!key.length || !line.length) return -1;
    const at = line.findIndex((_, i) => key.every((w, k) => (line[i + k]?.w ?? "").startsWith(w.slice(0, Math.max(3, w.length - 2)))));
    return at < 0 ? -1 : line[at].at;
  });
}

/** When the voice says one label (0..1 of the clip), or `fallback` when the line never names it or has no word times. */
export function cueOf(timing: WordTiming | undefined, label: string, fallback: number): number {
  const t = saidWhen(timing, [label])?.[0] ?? -1;
  return t >= 0 ? t : fallback;
}

/**
 * The item being said now: the one whose cue passed most recently, or -1 before any. Cues follow the voice, not the
 * item order (the line "Inside a Hollow, you meet Ethereals" over items [Ethereals, Hollows] gives about [0.74, 0.14]),
 * so counting passed cues and lighting item count-1 lit the wrong item whenever the voice named them out of order.
 */
export function currentCue(cues: number[], progress: number): number {
  let best = -1;
  cues.forEach((t, i) => {
    if (progress >= t - 0.01 && (best < 0 || t >= cues[best])) best = i;
  });
  return best;
}

/** Whether item i's own cue has passed (so it's been said), whatever order the voice named the items in. */
export const cuePassed = (cues: number[], progress: number, i: number) => progress >= (cues[i] ?? 0) - 0.01;

/**
 * When in the line (0..1 of the clip) each item is first said: "France, Britain and Russia" lights France, then
 * Britain, then Russia as the voice gets to them. With the player's word times (`timing`) that is the moment the
 * word starts; without them, a guess from the word's position in the line, which ignored the clip's lead-in, pauses
 * and long words (rows lit up to 1.8 s late). An item the line never names is spaced between the named ones (or,
 * when none is named, over the spoken words, or the first 60% of the line), never into the silence after the words.
 */
export function cueTimes(say: string | undefined, labels: string[], timing?: WordTiming): number[] {
  const timed = saidWhen(timing, labels);
  if (timed && timing) {
    const first = timing.words[0] ?? 0;
    const last = timing.words.at(-1) ?? 1;
    if (!timed.some((t) => t >= 0)) return labels.map((_, i) => first + ((last - first) * i) / Math.max(1, labels.length - 1));
    return timed.map((t, i) => {
      if (t >= 0) return t;
      const prev = timed.slice(0, i).filter((x) => x >= 0).at(-1) ?? first;
      const next = timed.slice(i + 1).find((x) => x >= 0) ?? last;
      return (prev + next) / 2;
    });
  }
  const found = saidAt(say, labels);
  if (!found.some((t) => t >= 0)) return labels.map((_, i) => (0.6 * i) / Math.max(1, labels.length - 1));
  return found.map((t, i) => {
    if (t >= 0) return t;
    const prev = found.slice(0, i).filter((x) => x >= 0).at(-1) ?? 0;
    const next = found.slice(i + 1).find((x) => x >= 0) ?? Math.min(1, prev + 0.2);
    return (prev + next) / 2;
  });
}

/**
 * Rough advance widths (in em) of the reel's bold display face, by letter: "Lighthouses" is far narrower than eleven
 * capital Ms. Accented letters measure as their base letter.
 */
function charEm(ch: string): number {
  const c = ch.normalize("NFD")[0] ?? ch;
  if (/[ilj.,:;'!|]/.test(c)) return 0.3;
  if (/[ftrI()\-‑]/.test(c)) return 0.38;
  if (/[mw]/.test(c)) return 0.86;
  if (/[MW]/.test(c)) return 0.96;
  if (/\p{Lu}/u.test(c)) return 0.7;
  if (/[0-9]/.test(c)) return 0.62;
  if (/[%&@#$€£]/.test(c)) return 0.78;
  return 0.58;
}
/** How wide a word sets in the display face, in em. */
export function wordEm(word: string): number {
  let w = 0;
  for (const ch of word) w += charEm(ch);
  return w;
}

/**
 * The largest font size (up to max) at which the longest word of the text still fits in width px (bold display face).
 * Measured letter by letter: counting every letter as a wide one shrank a whole list to 15 px for one long word
 * ("Counterbalancing"-length words) while it had room to spare.
 */
export function fitWord(texts: string[], width: number, max: number): number {
  // Measured as the player shows it (sentence case): capitals are wider than the lower case they become.
  const longest = Math.max(1.2, ...texts.flatMap((t) => sentenceCase(t).split(/\s+/)).map(wordEm));
  return Math.max(15, Math.min(max, Math.floor(width / longest)));
}

/**
 * A figure that counts up as it lands ("60 mph", "62%", "$4.2B", "1,200", "1,5 V"): the text before and after the
 * number, the number and its decimals. Null when the text should show as it is: a year ("1969"), or more than one
 * number (a date, a range or a ratio: "2 Feb 1850" counted "0 Feb 1850" up to "2 Feb 1850", "10–20%" read
 * "3–20%" on its way up).
 */
export function countable(text: string): { pre: string; value: number; decimals: number; post: string; grouped: boolean; comma: boolean } | null {
  const m = text.match(/^(\D*?)(\d{1,3}(?:,\d{3})+|\d+)([.,]\d+)?(\D*)$/);
  if (!m) return null;
  const comma = (m[3] ?? "").startsWith(",");
  const value = parseFloat(m[2].replace(/,/g, "") + (m[3] ? `.${m[3].slice(1)}` : ""));
  const year = !m[3] && !m[2].includes(",") && value >= 1000 && value <= 2100;
  if (year || !(value > 0)) return null;
  return { pre: m[1], value, decimals: m[3] ? m[3].length - 1 : 0, post: m[4], grouped: m[2].includes(","), comma };
}

/** Keeps a little formula on one line ("tangent slope = 4" broke as "tangent slope =" / "4"): the spaces around a
 * maths sign become non-breaking, so a line can only wrap between words. */
export function glue(s: string): string {
  return s.replace(/ ([=<>≤≥≠≈+−×÷→]) /g, " $1 ");
}

// ---------------------------------------------------------------------------
// The player's own words ("Quick check", "Step 1", "Up next"), in the reel's language
// ---------------------------------------------------------------------------

export type PlayerLang = "en" | "sk" | "cs" | "pl" | "es" | "pt" | "fr" | "it" | "de" | "nl";
export type PlayerWords = { quick: string; timeUp: string; correct: string; notQuite: string; timeLeft: string; step: string; upNext: string; end: string; swipe: string; tap: string };

const WORDS: Record<PlayerLang, PlayerWords> = {
  en: { quick: "Quick check", timeUp: "Time's up", correct: "Correct!", notQuite: "Not quite", timeLeft: "Time left to answer", step: "Step", upNext: "Up next", end: "End of document", swipe: "Swipe for the next reel", tap: "Tap your answer" },
  sk: { quick: "Rýchly test", timeUp: "Čas vypršal", correct: "Správne!", notQuite: "Nie celkom", timeLeft: "Zostávajúci čas", step: "Krok", upNext: "Ďalej", end: "Koniec dokumentu", swipe: "Potiahni na ďalšie video", tap: "Ťukni na odpoveď" },
  cs: { quick: "Rychlý test", timeUp: "Čas vypršel", correct: "Správně!", notQuite: "Ne úplně", timeLeft: "Zbývající čas", step: "Krok", upNext: "Další", end: "Konec dokumentu", swipe: "Přejeď na další video", tap: "Klepni na odpověď" },
  pl: { quick: "Szybki test", timeUp: "Koniec czasu", correct: "Dobrze!", notQuite: "Nie do końca", timeLeft: "Pozostały czas", step: "Krok", upNext: "Dalej", end: "Koniec dokumentu", swipe: "Przesuń do następnego", tap: "Stuknij odpowiedź" },
  es: { quick: "Pregunta rápida", timeUp: "Se acabó el tiempo", correct: "¡Correcto!", notQuite: "No del todo", timeLeft: "Tiempo restante", step: "Paso", upNext: "Siguiente", end: "Fin del documento", swipe: "Desliza para ver el siguiente", tap: "Toca tu respuesta" },
  pt: { quick: "Teste rápido", timeUp: "Acabou o tempo", correct: "Correto!", notQuite: "Não exatamente", timeLeft: "Tempo restante", step: "Passo", upNext: "A seguir", end: "Fim do documento", swipe: "Deslize para o próximo", tap: "Toque na sua resposta" },
  fr: { quick: "Petit quiz", timeUp: "Temps écoulé", correct: "Bonne réponse !", notQuite: "Pas tout à fait", timeLeft: "Temps restant", step: "Étape", upNext: "À suivre", end: "Fin du document", swipe: "Glisse pour la suite", tap: "Touche ta réponse" },
  it: { quick: "Quiz veloce", timeUp: "Tempo scaduto", correct: "Esatto!", notQuite: "Non proprio", timeLeft: "Tempo rimasto", step: "Passo", upNext: "A seguire", end: "Fine del documento", swipe: "Scorri per il prossimo", tap: "Tocca la tua risposta" },
  de: { quick: "Kurzer Check", timeUp: "Zeit um", correct: "Richtig!", notQuite: "Nicht ganz", timeLeft: "Verbleibende Zeit", step: "Schritt", upNext: "Als Nächstes", end: "Ende des Dokuments", swipe: "Wisch zum nächsten Reel", tap: "Tippe deine Antwort an" },
  nl: { quick: "Snelle check", timeUp: "Tijd is om", correct: "Goed zo!", notQuite: "Niet helemaal", timeLeft: "Resterende tijd", step: "Stap", upNext: "Hierna", end: "Einde van het document", swipe: "Swipe naar de volgende", tap: "Tik je antwoord aan" },
};

/** The script's language field, by code or by name in English or in the language itself. */
const LANG_NAMES: Record<string, PlayerLang> = {
  en: "en", english: "en", sk: "sk", slovak: "sk", slovenčina: "sk", slovencina: "sk", cs: "cs", cz: "cs", czech: "cs", čeština: "cs",
  pl: "pl", polish: "pl", polski: "pl", es: "es", spanish: "es", español: "es", espanol: "es", castellano: "es", pt: "pt",
  portuguese: "pt", português: "pt", fr: "fr", french: "fr", français: "fr", it: "it", italian: "it", italiano: "it", de: "de",
  german: "de", deutsch: "de", nl: "nl", dutch: "nl", nederlands: "nl",
};

/** Common short words of each language, for telling which one a reel speaks. */
const STOPWORDS: Record<PlayerLang, string[]> = {
  en: ["the", "and", "is", "are", "of", "to", "you", "it", "that", "this", "with", "what", "your", "for", "not", "they", "can", "how", "why", "was"],
  sk: ["je", "sa", "na", "že", "ako", "sú", "pre", "čo", "ale", "alebo", "aj", "pri", "ktoré", "ktorý", "už", "tak", "ťa", "ich", "nie", "ďalej"],
  cs: ["je", "se", "na", "že", "jak", "jsou", "pro", "co", "ale", "nebo", "také", "při", "které", "který", "už", "tak", "tě", "jejich", "ne", "další"],
  pl: ["się", "nie", "jest", "że", "jak", "są", "dla", "co", "ale", "lub", "też", "przy", "które", "który", "już", "tak", "cię", "ich", "to", "dalej"],
  es: ["el", "la", "los", "las", "que", "es", "un", "una", "por", "para", "con", "del", "al", "como", "más", "pero", "sus", "tu", "se", "lo"],
  pt: ["os", "as", "que", "um", "uma", "para", "com", "não", "do", "da", "dos", "das", "no", "na", "por", "mais", "como", "você", "é", "se"],
  fr: ["le", "la", "les", "des", "et", "est", "un", "une", "que", "qui", "pour", "pas", "dans", "sur", "au", "du", "ce", "il", "vous", "avec"],
  it: ["il", "la", "di", "che", "è", "un", "una", "per", "non", "con", "del", "della", "gli", "le", "si", "come", "più", "ma", "sono", "anche"],
  de: ["der", "die", "das", "und", "ist", "nicht", "ein", "eine", "zu", "den", "mit", "von", "sich", "auf", "für", "dem", "auch", "sie", "wir", "du"],
  nl: ["de", "het", "een", "en", "van", "is", "niet", "dat", "op", "te", "met", "voor", "zijn", "je", "ik", "wat", "ook", "maar", "om", "er"],
};
/** Letters only one or two of these languages use. */
const LETTERS: [RegExp, PlayerLang][] = [[/[ľĺŕôä]/gu, "sk"], [/[ěřů]/gu, "cs"], [/[łąęśźżń]/gu, "pl"], [/[ñ¿¡]/gu, "es"], [/[ãõ]/gu, "pt"], [/[ß]/gu, "de"], [/[èàù]/gu, "fr"]];

/**
 * Which language a reel speaks: its script's language field when it has one, else a quick vote over the words it
 * says (older reels lack the field). English unless another language clearly wins, so an English reel about Dutch
 * phrases stays English.
 */
export function reelLang(field: string | undefined, texts: string[]): PlayerLang {
  const named = LANG_NAMES[(field ?? "").trim().toLowerCase().split(/[-_\s(]/)[0]];
  if (named) return named;
  const text = texts.join(" ").toLowerCase();
  const words = text.match(/\p{L}+/gu) ?? [];
  const score = Object.fromEntries(Object.keys(STOPWORDS).map((l) => [l, 0])) as Record<PlayerLang, number>;
  for (const l of Object.keys(STOPWORDS) as PlayerLang[]) {
    const set = new Set(STOPWORDS[l]);
    for (const w of words) if (set.has(w)) score[l]++;
  }
  for (const [re, l] of LETTERS) score[l] += Math.min(6, (text.match(re) ?? []).length) * 2;
  const [best, second] = (Object.entries(score) as [PlayerLang, number][]).sort((a, b) => b[1] - a[1]);
  if (best[0] === "en" || best[1] < 3 || best[1] < second[1] * 1.3 || best[1] <= score.en * 1.2) return "en";
  return best[0];
}

/** The player's own words in that language (English when it isn't one of these). */
export function playerWords(lang: PlayerLang): PlayerWords {
  return WORDS[lang] ?? WORDS.en;
}
