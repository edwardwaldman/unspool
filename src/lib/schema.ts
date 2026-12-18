import { z } from "zod";
import { ICON_NAMES } from "./icons";
import { cutAtGrapheme, cutAtWord } from "./segment";

// ---------------------------------------------------------------------------
// Reel script schema (what the script writer returns, stored in reels.script_json)
// ---------------------------------------------------------------------------

// Highlight colors (markup): primary = thread accent, warn = coral, yellow = butter, cyan = sage.
export const ColorSchema = z.enum(["primary", "warn", "yellow", "cyan"]);
export const IconSchema = z.enum(ICON_NAMES);

/** Body parts the anatomy diagram can draw and light up (components/reel/body-diagrams.tsx). */
export const ORGANS = ["brain", "eyes", "throat", "heart", "lungs", "stomach", "liver", "kidneys", "adrenals", "intestines", "muscles", "bones", "skin", "blood", "nerves"] as const;

const Side = z.object({
  icon: IconSchema,
  title: z.string(),
  sub: z.string(),
});

const Step = z.object({
  icon: IconSchema,
  title: z.string(),
  sub: z.string(),
});

const ListItem = z.object({
  icon: IconSchema,
  label: z.string(),
  color: z.string().describe("the item's real hex colour when the item IS a colour (shown as a colour chip instead of the icon), else an empty string"),
});

export const CURVE_COLORS = ["cyan", "pink", "yellow", "green"] as const;
const GraphPiece = z.object({ expr: z.string(), from: z.number(), to: z.number() });
const GraphCurve = z.object({
  expr: z.string().describe('expression in x, e.g. "sin(x)", "1/(x-4)", "x^2-3"; "" when using pieces'),
  pieces: z.array(GraphPiece).describe("piecewise parts, each over [from, to]; [] for a single expr"),
  color: z.enum(CURVE_COLORS),
});
const GraphPoint = z.object({ x: z.number(), y: z.number(), open: z.boolean(), label: z.string() });
const GraphAsymptote = z.object({ axis: z.enum(["x", "y"]), at: z.number(), label: z.string() });
const GraphBound = z.object({ y: z.number(), label: z.string() });
const GraphHighlight = z.object({ show: z.boolean(), x: z.number(), y: z.number(), label: z.string().describe('red caption, e.g. "f → ±∞ only at x = 4"') });
const GraphZoom = z.object({ show: z.boolean(), x_range: z.array(z.number()), y_range: z.array(z.number()), label: z.string() });

export const VisualSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hook"), icon: IconSchema, tag: z.string(), color: ColorSchema }),
  z.object({ type: z.literal("bigword"), word: z.string(), sub: z.string(), color: ColorSchema }),
  z.object({ type: z.literal("split"), mode: z.enum(["vs", "to"]), left: Side, right: Side }),
  z.object({ type: z.literal("flow"), steps: z.array(Step) }),
  z.object({ type: z.literal("list"), title: z.string(), items: z.array(ListItem) }),
  z.object({ type: z.literal("icons"), items: z.array(ListItem), arrow: z.boolean() }),
  z.object({
    type: z.literal("crowd"),
    total_label: z.string(),
    highlight_label: z.string(),
    ratio: z.number(),
  }),
  z.object({ type: z.literal("stat"), value: z.string(), label: z.string(), color: ColorSchema }),
  z.object({
    type: z.literal("graph"),
    title: z.string().describe('panel title, e.g. "y = sin(u)" or "f(x)"'),
    x_range: z.array(z.number()).describe("[min, max]"),
    y_range: z.array(z.number()).describe("[min, max]"),
    curves: z.array(GraphCurve).describe("1-3 curves"),
    points: z.array(GraphPoint).describe("0-8 dots; open=true for a hole"),
    asymptotes: z.array(GraphAsymptote),
    bounds: z.array(GraphBound).describe("dashed orange horizontal lines, e.g. y=1 and y=-1"),
    highlight: GraphHighlight,
    zoom: GraphZoom,
  }),
  z.object({
    type: z.literal("equation"),
    label: z.string().describe('small pink label, e.g. "PART D" or "KEY RULE"; or ""'),
    expr: z.string().describe('the big equation, e.g. "sin(f(x))", "lim x→4 f(x) = ±∞" (unicode math is fine)'),
    note: z.string().describe("short supporting line, or \"\""),
    ask: z.string().describe('short yellow question/punchline, e.g. "where? why?", or ""'),
  }),
  z.object({
    type: z.literal("swatch"),
    title: z.string().describe('short line above the colours, e.g. "9 colours · 1 kit"; or ""'),
    colors: z.array(z.object({ hex: z.string().describe('"#d3f05a"'), name: z.string().describe("1-2 words"), note: z.string().describe('its job in 2-5 words, e.g. "the background"; or ""') })).describe("1-9 real colours from the document, in its order"),
    focus: z.number().int().describe("index of the colour this beat is about (shown big), or -1 to show them all evenly"),
  }),
  z.object({
    type: z.literal("compare"),
    bad: z.object({ title: z.string().describe('e.g. "WITH GLOWS"'), points: z.array(z.string()).describe("1-3 short points") }),
    good: z.object({ title: z.string().describe('e.g. "FLAT"'), points: z.array(z.string()).describe("1-3 short points") }),
  }),
  z.object({
    type: z.literal("typeset"),
    title: z.string().describe('short line above, e.g. "3 fonts, 3 jobs"; or ""'),
    items: z.array(z.object({ name: z.string().describe("the font's name"), role: z.string().describe('its job in 2-5 words, e.g. "the wordmark only"'), style: z.enum(["display", "serif", "sans", "mono", "handwritten"]).describe("the closest look") })).describe("1-3 fonts, each shown in its own style"),
  }),
  z.object({
    type: z.literal("specimen"),
    label: z.string().describe('what it is, e.g. "HEADLINES" or "THE QUOTE"'),
    text: z.string().describe("the sample itself, 1-8 words (a font sample, a famous line, a key phrase)"),
    style: z.enum(["display", "serif", "sans", "mono", "handwritten"]),
    note: z.string().describe('one short line under it, or ""'),
  }),
  z.object({
    type: z.literal("emoji"),
    emoji: z.string().describe("ONE emoji"),
    title: z.string().describe('big line above the prop, e.g. "sin(∞) = ?"; or ""'),
    caption: z.string().describe('short yellow line under it, e.g. "no limit"; or ""'),
    motion: z.enum(["vibrate", "bounce", "spin", "pulse"]),
  }),
  z.object({
    type: z.literal("anatomy"),
    title: z.string().describe('short line above the body, e.g. "WHERE CORTISOL ACTS"; or ""'),
    parts: z
      .array(z.object({ organ: z.enum(ORGANS), label: z.string().describe("1-3 words, e.g. ADRENAL GLANDS"), note: z.string().describe('what it does here, 2-6 words, e.g. "release cortisol"; or ""') }))
      .describe("1-4 body parts, in the order they matter (they light up one after another)"),
  }),
  z.object({
    type: z.literal("people"),
    title: z.string().describe('short line above them, e.g. "TWO DRIVERS"; or ""'),
    people: z
      .array(
        z.object({
          label: z.string().describe('who they are, 1-3 words, e.g. "MAYA", "THE MANAGER", "YOU"'),
          pose: z.enum(["idle", "wave", "point", "think", "cheer", "worried", "explain"]),
          face: z.enum(["happy", "neutral", "worried", "surprised"]),
          says: z.string().describe('a short speech bubble, at most 8 words, e.g. "I drove 120 miles!"; or ""'),
        }),
      )
      .describe("1-3 people"),
  }),
  z.object({
    type: z.literal("cycle"),
    title: z.string().describe('short line in the middle of the loop, e.g. "THE STRESS LOOP"; or ""'),
    steps: z.array(z.object({ title: z.string().describe("1-3 words"), sub: z.string().describe('2-5 words; or ""') })).describe("3-6 steps that loop back to the first"),
  }),
]);

export const MOODS = ["hot", "calm", "warn", "win"] as const;
export type Mood = (typeof MOODS)[number];

/** The 3D story kit: shapes the player can build (see components/reel/story-scene.tsx). */
export const SCENE_SHAPES = [
  "person", "crowd", "bowl", "pot", "spoon", "cube", "ball", "cylinder", "cone", "crate", "book", "coin", "coins", "card",
  "phone", "clock", "scale", "flag", "tree", "house", "building", "bottle", "flask", "heart", "star", "arrow", "magnifier",
  "target", "dice", "lock", "key", "lightbulb", "cell", "molecule", "mountain", "cloud", "sun", "planet", "chart",
  "bee", "flower", "fish", "bird",
] as const;
/** Where a reel's story takes place: the world drawn around and behind its objects. */
export const SCENE_SETTINGS = ["meadow", "forest", "kitchen", "classroom", "city", "ocean", "lab", "space", "desert", "night"] as const;
export const SCENE_COLORS = ["accent", "cream", "white", "dark", "red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "gray", "gold"] as const;
export const SCENE_MOTIONS = ["none", "bob", "spin", "pulse", "drop", "stir", "tilt", "glow"] as const;
/** How an object arrives, and the one thing it does mid-beat: the beat's choreography, timed to the voiceover. */
export const SCENE_ENTERS = ["pop", "drop", "slide", "rise", "fly", "grow"] as const;
export const SCENE_ACTIONS = ["none", "to_hero", "away", "jump", "shake", "flip", "grow"] as const;
/** The camera's move across the beat. */
export const CAMERA_MOVES = ["push_in", "pull_out", "orbit", "crane_up", "crane_down", "truck", "whip"] as const;
export const SceneObjectSchema = z.object({
  shape: z.enum(SCENE_SHAPES),
  color: z.enum(SCENE_COLORS),
  label: z.string().describe("1-3 word ALL-CAPS chip pinned to this object, or empty"),
  x: z.number().describe("left/right, -3 to 3"),
  z: z.number().describe("back/front, -2 to 2 (front is closer to the viewer)"),
  size: z.number().describe("0.4 to 2.5; 1 is about knee height"),
  motion: z.enum(SCENE_MOTIONS),
  enter: z.enum(SCENE_ENTERS).describe("how it arrives this beat; pop if it was already on screen last beat"),
  at: z.number().describe("0 to 0.8: when in the line it arrives (0 = at once, 0.5 = halfway through the line)"),
  action: z.enum(SCENE_ACTIONS).describe("one thing it does later in the beat, or none"),
  action_at: z.number().describe("0.2 to 0.9: when in the line the action happens"),
});
export const SceneSchema = z.object({
  camera: z.enum(["front", "close", "low", "top", "orbit"]),
  move: z.enum(CAMERA_MOVES).describe("the camera's move across the beat"),
  setting: z.enum(SCENE_SETTINGS).describe("where the story takes place; keep the same setting across the reel unless the story moves"),
  objects: z.array(SceneObjectSchema).describe("1-8 objects; [] to use the visual instead"),
});
// Scripts written before the choreography fields lack them: the player falls back to its old staging.
type Choreo = "enter" | "at" | "action" | "action_at";
export type SceneObject = Omit<z.infer<typeof SceneObjectSchema>, Choreo> & Partial<Pick<z.infer<typeof SceneObjectSchema>, Choreo>>;
export type SceneSpec = Omit<z.infer<typeof SceneSchema>, "objects" | "move" | "setting"> & { objects: SceneObject[]; move?: (typeof CAMERA_MOVES)[number]; setting?: (typeof SCENE_SETTINGS)[number] };

export const BeatSchema = z.object({
  say: z.string(),
  visual: VisualSchema,
  /** The beat as a 3D scene in the reel's story (the player draws it; the flat visual is the fallback). */
  scene: SceneSchema,
  /** Scene for this beat's illustration in the rendered video (style is appended in code). Absent on older scripts. */
  image_prompt: z.string(),
  /** Background mood for this beat. */
  mood: z.enum(MOODS),
});

export const StatSchema = z.object({
  label: z.string(),
  value: z.number(),
  prefix: z.string(),
  suffix: z.string(),
  at_beat: z.number().int(),
});

export const QuizSchema = z.object({
  question: z.string(),
  options: z.array(z.string()),
  answer: z.number().int(),
  explain: z.string(),
});

export const OutroSchema = z.object({
  next_title: z.string(),
  say: z.string(),
});

export const ReelScriptSchema = z.object({
  index: z.number().int(),
  title: z.string(),
  headline: z.string(),
  summary: z.string(),
  stats: z.array(StatSchema),
  beats: z.array(BeatSchema),
  quiz: QuizSchema,
  outro: OutroSchema,
});

/**
 * What the writer is asked for when reels are flat and no video is rendered (the lean_writer pipeline flag): no
 * image_prompt (only the video used it) and no 3D scene (every scene is replaced by an empty flat one anyway). The
 * two fields are filled in code afterwards, so the stored script has the same shape.
 */
export const LeanBeatSchema = BeatSchema.omit({ scene: true, image_prompt: true });
export const LeanReelScriptSchema = ReelScriptSchema.extend({ beats: z.array(LeanBeatSchema) });

export type Visual = z.infer<typeof VisualSchema>;
export type VisualType = Visual["type"] | "quiz" | "outro";
/** image_prompt is required from the model but absent on scripts written before videos (and on the demo). */
export type Beat = Omit<z.infer<typeof BeatSchema>, "image_prompt" | "scene" | "mood"> & { image_prompt?: string; scene?: SceneSpec; mood?: Mood };
export type GraphVisual = Extract<Visual, { type: "graph" }>;
/** Full-frame diagram visuals: drawn flat over the whole stage, never inside the 3D scene. */
export const DIAGRAM_TYPES = new Set<string>(["graph", "equation", "emoji", "swatch", "compare", "specimen", "typeset", "anatomy", "cycle", "people"]);
export type ReelScript = Omit<z.infer<typeof ReelScriptSchema>, "beats"> & {
  beats: Beat[];
  /** Written in a language other than English: the quiz line is read without the English "Quick check:" and "or". */
  plain_quiz?: boolean;
  /**
   * A short reel (Dec 10 2026): the quiz line reads only the question; the options are on screen, not read out (reading
   * "A, ...; B, ...; or C, ...?" took 5-8 s of a 20-second reel). Reels voiced before this keep the line their clip says.
   */
  quiet_options?: boolean;
  /** ~15 s reels (Dec 11): the quiz has no "Quick check" lead-in and only the right answer is spoken; the explanation is shown, not voiced. */
  answer_only?: boolean;
  /** Rewritten on its owner's request: that person's version, never handed on to someone else's topic. */
  edited?: boolean;
};
export type HighlightColor = z.infer<typeof ColorSchema>;
export type Stat = z.infer<typeof StatSchema>;

// ---- Quiz giveaways ----------------------------------------------------------------------------------------------
// From the audit of stored reels: options written as "term, its explanation" ("Lift, it pushes the kite up",
// "Drag, a backward pull") hand the answer over, because the explanation restates the question's clue.

/**
 * The part after a separator that reads as a gloss: a definition or reason, not part of the answer itself. A clause
 * led by an -ing verb and its object ("Gravity, pulling the kite down") is one too; a list of
 * -ing words ("Swimming, cycling and running") is not.
 */
const GLOSS = /^([^,:;\u2014\u2013()]{1,40}?)\s*(?:,|:|;|\s[\u2014\u2013-]\s|\()\s*((?:it|its|they|their|this|that|which|who|when|where|the|a|an|because|since|so|as|meaning|means|used|gets|got|binds|blocks|makes|causes|helps|happens|is|are|was|were)\b.+|(?!(?:during|including|excluding|according|regarding|concerning)\b)[a-z]+ing\s+(?:the|a|an|its|their|his|her|to|from|into|through|across|with|by|on|in|out|up|down|away)\b.+)$/i;

/** Each option's answer part, when the options carry glosses ("Lift, it pushes the kite up" -> "Lift"). */
export function quizHeads(options: string[]): { heads: string[]; glossed: boolean } {
  const parts = options.map((o) => GLOSS.exec(o.trim()));
  const glossed = parts.some(Boolean);
  if (!glossed) return { heads: options, glossed: false };
  const heads = options.map((o, i) => (parts[i]?.[1] ?? o).replace(/[\s,;:\u2014\u2013-]+$/, "").trim());
  // Stripping must leave distinct, non-empty answers, or it isn't safe to do in place.
  const ok = heads.every(Boolean) && new Set(heads.map((h) => h.toLowerCase())).size === heads.length;
  return ok ? { heads, glossed: true } : { heads: options, glossed: false };
}

const STOP = new Set("about above after again also among because been before being below between both but by can could did does doing done down during each either every from have having here into its itself just like made make many more most much must near never next none not only other over same should since some such than that their them then there these they this those through under until upon very want was were what when where which while who whom whose why will with within without would your yours".split(" "));
/** Content-word stems, for spotting an option that just repeats the question's wording. */
function stems(t: string) {
  return new Set(
    t
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.replace(/(ing|ed|es|s|ly)$/, "")),
  );
}

/**
 * The right option shares more of the question's words than any wrong one: a viewer can pick it by matching words,
 * without having watched the reel (the problem the gloss stripping can't fix in place).
 */
export function quizEchoesQuestion(question: string, options: string[], answer: number): boolean {
  const q = stems(question);
  const overlap = options.map((o) => [...stems(o)].filter((w) => q.has(w)).length);
  const right = overlap[answer] ?? 0;
  const wrongMax = Math.max(0, ...overlap.filter((_, i) => i !== answer));
  return right > 0 && right > wrongMax;
}

/** Post-validation sanity rules that JSON schema can't express. Returns a list of problems. */
/**
 * Problems worth rewriting the whole script for (each rewrite costs the user 20-40 s of waiting). Anything that
 * can be fixed in place (too many or too few list items, the opening visual type) is fixed by normalizeReelScript
 * instead of sending the script back.
 */
export function reelScriptProblems(s: ReelScript): string[] {
  const problems: string[] = [];
  const spoken = s.beats.filter((b) => b.say.trim());
  if (spoken.length < 3) problems.push("needs at least 3 beats with something said (hook + body)");
  if (s.quiz.options.length < 2) problems.push("quiz needs 2–4 options");
  if (s.quiz.answer < 0 || s.quiz.answer >= Math.min(4, s.quiz.options.length)) problems.push("quiz.answer out of range");
  // A quiz that gives itself away (seen in a real reel: bare terms beside one with "because ..." tacked on).
  const opts = s.quiz.options.map((o) => o.trim());
  const lens = opts.map((o) => o.length);
  if (opts.length >= 2 && Math.max(...lens) > 30 && Math.max(...lens) > Math.min(...lens) * 2.2) problems.push("quiz options must be about the same length and form, so none stands out");
  // Glosses are stripped in place (normalizeReelScript); what's left must still not give itself away.
  const { heads } = quizHeads(opts);
  const reasons = heads.filter((o) => /\b(because|since|so that)\b/i.test(o)).length;
  if (reasons > 0 && reasons < heads.length) problems.push("quiz: give every option the same form (no reasoning tacked onto only some options)");
  if (quizEchoesQuestion(s.quiz.question, heads, s.quiz.answer)) {
    problems.push("quiz: the right option repeats words from the question, so it can be picked without the reel. Describe the case in the question in different words from the answer, and make each option just the answer (a term, number or short phrase)");
  }
  return problems;
}

/** Clamp anything slightly out of range instead of failing the whole reel. */
// Shapes that are only geometry (they stand in for something and need a label to mean anything), filler the writer
// scatters around the hero, and the real things the kit can draw (matched against an object's label).
const STAND_INS = new Set<string>(["cube", "ball", "cylinder", "cone", "crate", "card"]);
const FILLER = new Set<string>(["star", "coin", "coins", "arrow", "bottle", "dice", "chart", "scale"]);
const REAL_BY_WORD: Record<string, SceneObject["shape"]> = {
  bee: "bee", bees: "bee", bumble: "bee", bumblebee: "bee", flower: "flower", flowers: "flower", fish: "fish", bird: "bird", birds: "bird",
  tree: "tree", trees: "tree", cell: "cell", cells: "cell", molecule: "molecule", molecules: "molecule", planet: "planet", planets: "planet",
  sun: "sun", mountain: "mountain", cloud: "cloud", clouds: "cloud", house: "house", building: "building", person: "person", people: "crowd",
  crowd: "crowd", heart: "heart", lightbulb: "lightbulb", key: "key", lock: "lock", clock: "clock", phone: "phone", book: "book", flask: "flask", coins: "coins",
};
/**
 * Make a beat's 3D cast honest (from reviewing real reels: a "HONEY BEE" that was a bottle, crates labelled
 * "IN MILLIONS", cards labelled "Q2 FY26", and two unlabelled props beside every hero). An object whose label names a
 * shape the kit has becomes that shape; plain geometry standing in for an idea goes; unlabelled filler goes; and if
 * nothing is left the beat shows its flat graphic instead.
 */
export function cleanObjects(objects: SceneObject[]): SceneObject[] {
  return objects
    .map((o) => {
      const words = o.label.toLowerCase().split(/[^a-z]+/);
      const real = words.map((w) => REAL_BY_WORD[w]).find(Boolean);
      return { o: real ? { ...o, shape: real } : o, named: Boolean(real) || words.includes(o.shape) };
    })
    .filter(({ o, named }) => named || (!STAND_INS.has(o.shape) && (o.label || !FILLER.has(o.shape))))
    .map(({ o }) => o);
}

// A hook tag that says nothing about this reel ("BIG NUMBER" over a $57 billion quarter, "KEY IDEA", "DID YOU KNOW")
// wastes the first frame's headline.
const GENERIC_TAG = /^\s*(the\s+)?(big|key|main|one|important|fun|quick|crazy|wild|huge)?\s*(number|idea|point|fact|term|thing|concept|lesson|takeaway|rule|basics|trick)s?\s*!?\s*$|^\s*(did you know|must know|pay attention|listen up|wait for it|watch this|here'?s the thing|mind ?blown|hot take|real talk|fyi)\??!?\s*$/i;

const EXAM_CLAIM = /\b(guaranteed|(?<!likely )on the (exam|test|final)|will be (tested|on the))\b/i;

/**
 * Visual repairs that are safe on any stored reel (they never change what is said or how many beats there are), so
 * the player runs them on old reels too and the writer's output gets them through normalizeReelScript.
 * - A colour named in a list or icons beat shows as its colour chip when the reel's own swatch gives that colour's
 *   hex (from a real palette reel: "SAGE · CORAL · BUTTER" drawn as a leaf, a flame and a sun, and "PAPER ·
 *   background" as a stack-of-layers icon, while the hook's swatch had every one of their hex values).
 */
/** On-screen text never shows the writer's voice marks (*stress*, #warn#, ~underline~, ^number^); hex colours keep their #. */
// Letters spelled out for the voice ("Simple random (S R S)") read as an acronym on screen ("(SRS)"): three or more
// spaced capitals, or two or more in brackets.
const spelled = (x: string) => x.replace(/\(([A-Z](?: [A-Z])+)\)/g, (_, l: string) => `(${l.replace(/ /g, "")})`).replace(/\b[A-Z](?: [A-Z]){2,}\b/g, (l) => l.replace(/ /g, ""));
// Zero-width spaces vanish (never the joiner that holds an emoji family or a script's letters together) and any run
// of whitespace (a lone newline, a non-breaking space that kept a long label from wrapping) becomes one plain space.
function unmark<V>(v: V): V {
  if (typeof v === "string") return spelled(v.replace(/#([^#\s][^#]*?)#/g, "$1").replace(/[*~^]+/g, "").replace(/[\u200b\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim()) as V;
  if (Array.isArray(v)) return v.map(unmark) as V;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "hex" || k === "color" ? x : unmark(x)])) as V;
  return v;
}

/** "BRAND" → "Brand" for a colour's name on its chip (mixed case is kept). */
const sentenceTitle = (x: string) => (x === x.toUpperCase() ? x.charAt(0) + x.slice(1).toLowerCase() : x).trim();

/** A real hex colour in the form the player draws ("#0af" and "0AF" are "#00aaff"), or "" when it isn't one. */
export function hexColor(x: string): string {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec((x ?? "").trim());
  if (!m) return "";
  return `#${(m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1]).toLowerCase()}`;
}

/** Letters and digits only, for telling whether two on-screen lines say the same thing. */
const same = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

// A label is a phrase, not a sentence: one closing full stop ("Wings folded.") goes, unless it ends an
// abbreviation ("etc.", "U.S.") or the label holds more than one sentence.
const ABBR = /(?:\b(?:etc|inc|ltd|co|vs|approx|dr|mr|mrs|ms|st|no|jr|sr|min|max|fig|ca)|\b\p{L})\.$/iu;
const unstop = (x: string) => (/[^.]\.$/.test(x) && !/[.!?]\s/.test(x) && !ABBR.test(x) ? x.slice(0, -1).trimEnd() : x);

/**
 * Siblings start the same way: a row in lower case beside rows that open with a capital ("Violin", "cello") looked
 * like a typo, since the player keeps lower case as written. Brand-style words ("iPhone") keep their case.
 */
function sameStart(xs: string[]): string[] {
  // Most rows must open with a capital: one capital among lower-case rows is a name ("Lisbon", "I'm"), not a style.
  const up = xs.filter((x) => /^\p{Lu}/u.test(x)).length;
  const low = xs.filter((x) => /^\p{Ll}/u.test(x) && !/^\p{Ll}+\p{Lu}/u.test(x));
  if (up < 2 || up <= low.length || !low.length) return xs;
  return xs.map((x) => (low.includes(x) ? x.charAt(0).toUpperCase() + x.slice(1) : x));
}

/** Rows with no text, or the same text twice, go (a blank row, a cheat sheet listing one thing twice). */
function distinct<T>(xs: T[], text: (x: T) => string, min: number): T[] {
  const seen = new Set<string>();
  const out = xs.filter((x) => {
    // Rows of symbols only ("+", "−") are told apart by the symbols; only an empty row is blank.
    const k = same(text(x)) || text(x).trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return out.length >= min ? out : xs;
}

// A "key: value" row ("LAUNCH: 2026") is a fact, not a step, so a row of them never gets arrows between them
// (unless the keys are the steps themselves: "STEP 1: MIX").
const FACT_ROW = /^(?!(?:step|stage|phase|part|day|week|month|year|round|level)\b)[^:\d]{2,24}:\s*\S/i;
// Speech bubbles wrapped in quote marks showed the marks inside the bubble. Only one pair around the whole text
// goes: a bubble that quotes words inside it ("Ciao" means "hi") keeps every mark, or it showed Ciao" means "hi.
const QUOTE_PAIRS = new Set(['""', "“”", "„“", "„”", "«»", "»«", "‘’", "''", "””"]);
function unquote(x: string): string {
  const t = x.trim();
  if (t.length < 3 || !QUOTE_PAIRS.has(t[0] + t[t.length - 1])) return x;
  const inner = t.slice(1, -1);
  if (/["“”„«»]/.test(inner) || (/[‘']/.test(t[0]) && /[‘']/.test(inner))) return x;
  return inner.trim() || x;
}

/**
 * Words added up ("Torch + Kettle + Ladder + Whistle") are a chain of terms, not maths: drawn as an equation they
 * ran off both edges of the phone, and the writer's cut at 40 characters left half a word at the end ("+ Pad"). They
 * become a list (one row per term, lit as the voice names it), keeping at most 5; a term the old cut chopped goes.
 */
export function chainList(v: Extract<Visual, { type: "equation" }>, say?: string): Extract<Visual, { type: "list" }> | null {
  if (/[=→←<>≤≥≠]/.test(v.expr)) return null;
  let terms = v.expr.split(/\s+\+\s+/).map((t) => t.trim());
  if (terms.length < 3 || !terms.every((t) => /^\p{L}[\p{L}'’ -]{0,24}$/u.test(t))) return null;
  // Stored reels were cut at 40, so their last term there is a fragment. Given the beat's line (fresh scripts, or a
  // stored one re-normalized in the lab), a last term the line says as a whole word is real and stays.
  const last = (terms[terms.length - 1] ?? "").toLowerCase();
  const said = say !== undefined && ` ${plain(say).toLowerCase().replace(/[^\p{L}'’ -]+/gu, " ")} `.includes(` ${last} `);
  if (v.expr.length === 40 && terms.length > 3 && !said) terms = terms.slice(0, -1);
  return { type: "list", title: v.label, items: terms.slice(0, 5).map((label) => ({ icon: "check" as const, label, color: "" })) };
}

/**
 * ALL-CAPS labels are sentence-cased by the player, which reads only A to Z and knows no names: accented capitals
 * broke words apart ("KOMÉTA" showed as "KomÉta", "LA CANCIÓN" as "La canciÓn" in Slovak and Spanish reels), and
 * names lost their capital ("SUMMIT IN OSLO" showed as "Summit in oslo"). Such labels are sentence-cased here
 * instead, from how the reel's own lines write each word (a name keeps its capital, an acronym stays in capitals);
 * the player leaves mixed case alone. Every other label is left for the player, so nothing else changes.
 */
// English writes a date's month with a capital ("1 MAR 1990" showed as "1 mar 1990"): a month name or abbreviation
// next to a figure keeps it, in English reels only (Slovak and Spanish write months in lower case).
const MONTH = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
function caser(lines: string[], english = false): (x: string) => string {
  const named = new Set<string>(), lower = new Set<string>(), acro = new Set<string>();
  for (const line of lines) {
    for (const m of plain(line).matchAll(/[\p{L}][\p{L}'’]*/gu)) {
      const w = m[0], at = m.index;
      const initial = /(?:^|[.!?:;"“«¿¡(\u2014\u2013-]\s*)$/u.test(line.length ? plain(line).slice(0, at) : "");
      if (w.length >= 2 && w === w.toUpperCase() && w !== w.toLowerCase()) acro.add(w);
      else if (/^\p{Ll}/u.test(w)) lower.add(w.toLowerCase());
      else if (!initial && /^\p{Lu}\p{Ll}/u.test(w)) named.add(w.toLowerCase());
    }
  }
  for (const w of lower) named.delete(w);
  return (x: string) => {
    const letters = x.match(/\p{L}/gu) ?? [];
    if (letters.length < 2 || letters.filter((c) => /\p{Lu}/u.test(c)).length / letters.length < 0.6) return x;
    // Maths, codes and figures glued to letters stay with the player, which knows them.
    if (/[=≠≤≥<>^√∞(]|\p{N}\p{L}|\p{L}\p{N}/u.test(x)) return x;
    const ws = [...x.matchAll(/[\p{L}][\p{L}'’]*/gu)];
    const month = (w: string, at: number) => english && MONTH.test(w) && (/\p{N}[\s.,]*$/u.test(x.slice(0, at)) || /^[\s.,]*\p{N}/u.test(x.slice(at + w.length)));
    const accented = /[^\x00-\x7F]/.test(ws.map((m) => m[0]).join(""));
    const name = ws.some((m, i) => (i > 0 && named.has(m[0].toLowerCase())) || month(m[0], m.index));
    if (!accented && !name) return x;
    // Like the player, only a word that opens the label gets a capital for being first ("2 áreas", not "2 Áreas").
    const start = x.search(/[\p{L}\p{N}]/u);
    return x.replace(/[\p{L}][\p{L}'’]*/gu, (w, at: number) => {
      const lw = w.toLowerCase();
      // A one-letter word keeps its capital only when the lines never write it small: Slovak "v" and Spanish "y"
      // showed as "V" and "Y" mid-label; English "I" stays.
      const single = w.length === 1 && ((english && w === "I") || (w !== "A" && !lower.has(lw)));
      const out = acro.has(w) || single ? w : named.has(lw) || month(w, at) ? lw.charAt(0).toUpperCase() + lw.slice(1) : lw;
      return at === start ? out.charAt(0).toUpperCase() + out.slice(1) : out;
    });
  };
}

/** Text fields of a visual that are words on screen (not ids, colours, maths or speech). */
// A specimen's sample is drawn exactly as written (a font sample in capitals stays in capitals).
const NOT_TEXT = new Set(["type", "icon", "color", "hex", "mode", "style", "pose", "face", "motion", "organ", "expr", "emoji", "says", "text"]);
function caseLabels<V>(v: V, fix: (x: string) => string): V {
  if (typeof v === "string") return fix(v) as V;
  if (Array.isArray(v)) return v.map((x) => caseLabels(x, fix)) as V;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, NOT_TEXT.has(k) ? x : caseLabels(x, fix)])) as V;
  return v;
}

/** A subtitle that only repeats its title ("HEAT" over "heat") is the same words twice on screen: it goes. */
const echo = (sub: string, title: string) => (sub.trim() && same(sub) === same(title) ? "" : sub);

/**
 * The player runs these repairs on every stored reel, so a reel with an unexpected shape (a field an old writer left
 * out) is shown as it is rather than breaking playback.
 */
function safely<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}
const tidyVisual = (v: Visual): Visual => safely(() => tidyVisualUnsafe(v), v);

/** Per-visual tidying that needs no line: safe on any stored reel, and running it twice changes nothing more. */
function tidyVisualUnsafe(v: Visual): Visual {
  switch (v.type) {
    case "list":
    case "icons": {
      const kept = distinct(v.items, (it) => it.label, v.type === "list" ? 2 : 1);
      const labels = sameStart(kept.map((it) => unstop(it.label)));
      const items = kept.map((it, i) => ({ ...it, label: labels[i], color: it.color ? hexColor(it.color) : "" }));
      const arrow = v.type === "icons" && v.arrow && !items.some((it) => FACT_ROW.test(it.label));
      return v.type === "list" ? { ...v, title: unstop(v.title), items } : { ...v, items, arrow };
    }
    case "flow": {
      const kept = distinct(v.steps, (st) => st.title, 2);
      const titles = sameStart(kept.map((st) => unstop(st.title)));
      const subs = sameStart(kept.map((st) => echo(st.sub, st.title)));
      return { ...v, steps: kept.map((st, i) => ({ ...st, title: titles[i], sub: subs[i] })) };
    }
    case "cycle": {
      const kept = distinct(v.steps, (st) => st.title, 3);
      const titles = sameStart(kept.map((st) => unstop(st.title)));
      return { ...v, steps: kept.map((st, i) => ({ ...st, title: titles[i], sub: echo(st.sub, st.title) })) };
    }
    case "split":
      return { ...v, left: { ...v.left, title: unstop(v.left.title), sub: echo(v.left.sub, v.left.title) }, right: { ...v.right, title: unstop(v.right.title), sub: echo(v.right.sub, v.right.title) } };
    case "compare": {
      const side = (s: { title: string; points: string[] }) => ({ title: unstop(s.title), points: distinct(s.points, (p) => p, 1) });
      const [bad, good] = [side(v.bad), side(v.good)];
      const points = sameStart([...bad.points, ...good.points]);
      return { ...v, bad: { ...bad, points: points.slice(0, bad.points.length) }, good: { ...good, points: points.slice(bad.points.length) } };
    }
    case "specimen":
      // A label that only repeats the sample ("SAY IT" over "say it") said nothing: the sample's meaning, which was
      // the note under it, takes the label's place.
      return v.note.trim() && same(v.label) === same(v.text) ? { ...v, label: v.note, note: "" } : v;
    case "people":
      return { ...v, people: v.people.map((pp) => ({ ...pp, label: unstop(pp.label), says: unquote(pp.says) })) };
    case "anatomy": {
      const labels = sameStart(v.parts.map((p) => unstop(p.label)));
      return { ...v, parts: v.parts.map((p, i) => ({ ...p, label: labels[i], note: echo(p.note, p.label) })) };
    }
    case "stat":
      // A "stat" with no figure in it ("UNLIMITED") is a word: drawn as a number it stayed on one line, too wide for the
      // phone. It shows as a big word with the label under it.
      return /\p{N}/u.test(v.value) ? { ...v, label: unstop(v.label) } : { type: "bigword", word: v.value, sub: v.label, color: v.color };
    case "equation":
      return chainList(v) ?? v;
    case "swatch":
      return { ...v, colors: v.colors.map((c) => ({ ...c, hex: hexColor(c.hex) || c.hex })) };
    case "hook":
      return { ...v, tag: unstop(v.tag) };
    case "bigword":
      // The old fallback for an untitled one-item list: filler over the one real thing, which takes its place.
      if (same(v.word) === "keyidea" && v.sub.trim() && v.sub.trim().length <= 24 && !v.sub.trim().startsWith("…")) return { ...v, word: unstop(v.sub.trim()), sub: "" };
      return { ...v, word: unstop(v.word), sub: echo(v.sub, v.word) };
    case "emoji":
      return { ...v, title: unstop(v.title), caption: echo(unstop(v.caption), v.title) };
    default:
      return v;
  }
}

// Words a line puts between a list item and what it says about it ("Ribosomes? They build proteins", "sage for
// buttons, and coral ..."): dropped from either end of the item's answer.
// "X means Y" / "X is Y": the verb is not part of the answer ("Means a late fee" was a row's job).
const LEAD = /^(?:[\s,.;:?!—–-]+|(?:and|or|but|then|so|while|whereas|means|meaning|stands for|is|are)\b|(?:they|it|these|those|this|that)(?:['’](?:re|s)|\s+are|\s+is)?\b)+/i;
const TRAIL = /(?:[\s,.;:?!—–-]+|\b(?:and|or|but|then|the|a|an|plus)\b)+$/i;
const LIST_SKIP = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "by", "or"]);

/**
 * A list whose line gives every item its answer ("Mitochondria? They make energy. Ribosomes? Build proteins. The
 * nucleus? Stores DNA.") showed the names alone (from a biology reel's cheat sheet): the screen people screenshot
 * said nothing once the caption had gone. Each row gets its answer from the line ("Ribosomes · Build proteins",
 * which the list draws as a name with its job under it), all rows or none, and only when each answer is short.
 * Labels that already carry a job are left alone.
 */
function listJobs(v: Extract<Visual, { type: "list" }>, say: string): Extract<Visual, { type: "list" }> | null {
  if (v.items.length < 2 || v.items.some((it) => /[·•|]/.test(it.label) || /^[^:]{1,18}:\s/.test(it.label))) return null;
  const line = plain(say);
  const tokens = [...line.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’%$-]*/gu)].map((m) => ({ w: m[0].toLowerCase(), at: m.index, end: m.index + m[0].length })).filter((t) => !LIST_SKIP.has(t.w));
  // Where each label is said (its words in a row, a few letters of ending allowed: "ribosome" / "ribosomes").
  let from = 0;
  const spans: { at: number; end: number }[] = [];
  for (const it of v.items) {
    const key = it.label.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’%$-]*/gu)?.filter((w) => !LIST_SKIP.has(w)) ?? [];
    if (!key.length) return null;
    const i = tokens.findIndex((_, j) => j >= from && key.every((w, k) => (tokens[j + k]?.w ?? "").startsWith(w.slice(0, Math.max(3, w.length - 2)))));
    if (i < 0) return null;
    spans.push({ at: tokens[i].at, end: tokens[i + key.length - 1].end });
    from = i + key.length;
  }
  const jobs = spans.map((s, i) => {
    const seg = line.slice(s.end, spans[i + 1]?.at ?? line.length);
    // The answer is the first clause after the name ("? Build proteins. Then the" → "Build proteins").
    const first = seg.replace(LEAD, "").split(/[.!?;]/)[0] ?? "";
    const job = first.replace(TRAIL, "").trim();
    return job.charAt(0).toUpperCase() + job.slice(1);
  });
  const fits = (j: string, label: string) => !/[:·•|]/.test(j) && j.length >= 3 && j.length <= 32 && j.split(/\s+/).length <= 6 && /\p{L}{3}/u.test(j) && !echoes(j, label) && j.toLowerCase() !== label.toLowerCase();
  if (!jobs.every((j, i) => fits(j, v.items[i].label))) return null;
  return { ...v, items: v.items.map((it, i) => ({ ...it, label: `${it.label.trim()} · ${jobs[i]}` })) };
}

/**
 * A cheat sheet whose own line only names its rows ("Save this: four words ...") showed the names alone,
 * though the reel had already given each one's meaning on an earlier beat (a phrase's card, a step's subtitle, a
 * line saying "X means Y"). Each row takes that answer from the reel itself, all rows or none, under the same length
 * rules as listJobs. `from` is the reel as written (before any other repair), where those answers are read.
 */
function sheetAnswers<B extends Beat>(beats: B[], from: Beat[]): B[] {
  const known = new Map<string, string>();
  const put = (name: string, job: string) => {
    const k = same(name), j = plain(job).replace(/[\s,.;:!?]+$/, "");
    if (k && j && !known.has(k)) known.set(k, j);
  };
  for (const b of from) {
    const v = b.visual;
    if (v.type === "flow" || v.type === "cycle") for (const st of v.steps) put(st.title, st.sub);
    else if (v.type === "split") for (const side of [v.left, v.right]) put(side.title, side.sub);
    else if (v.type === "specimen") put(v.text, v.note);
    else if (v.type === "anatomy") for (const p of v.parts) put(p.label, p.note);
    else if (v.type === "typeset") for (const it of v.items) put(it.name, it.role);
    else if (v.type === "swatch") for (const c of v.colors) put(c.name, c.note);
    for (const m of plain(b.say).matchAll(/([\p{L}][\p{L}'’ -]{0,30}?)\s+(?:means|stands for)\s+([^.!?;]+)/gu)) put(m[1], m[2]);
  }
  if (!known.size) return beats;
  const fits = (j: string, label: string) => !/[:·•|]/.test(j) && j.length >= 3 && j.length <= 32 && j.split(/\s+/).length <= 6 && /\p{L}{3}/u.test(j) && same(j) !== same(label) && !echoes(j, label);
  return beats.map((b) => {
    const v = b.visual;
    if (v.type !== "list" || v.items.length < 2 || v.items.some((it) => /[·•|]/.test(it.label) || /^[^:]{1,18}:\s/.test(it.label))) return b;
    const jobs = v.items.map((it) => known.get(same(it.label)) ?? "");
    if (!jobs.every((j, i) => fits(j, v.items[i].label))) return b;
    return { ...b, visual: { ...v, items: v.items.map((it, i) => ({ ...it, label: `${it.label.trim()} · ${jobs[i].charAt(0).toUpperCase()}${jobs[i].slice(1)}` })) } };
  });
}

// Words that make a line a sequence (an order, a cause, a change) rather than a description.
const SEQ_CUE = /\b(?:then|first|second|third|next|after|afterwards|before|finally|last|until|so|leads?|becomes?|turns?|into|order|steps?|stages?|phases?|cycles?|process(?:es)?|sequence|starts?|ends?)\b|→|->/i;
const DESCRIBES = /\b(?:is|are|it['’]s|they['’]re|has|have)\b/i;
/**
 * Facts drawn as steps: a flow whose steps are all named in one sentence that describes a thing ("It's a wooden frame
 * with a paper skin, and it's light") showed "STEP 1, STEP 2, STEP 3" over three facts about one thing
 * (from a biology reel). It becomes a list (each row the fact's name with its subtitle), lit as the voice names them.
 * A sentence with any sign of order or change ("then", "until", "turns into") keeps its flow.
 */
function factsFlow(v: Extract<Visual, { type: "flow" }>, say: string): Extract<Visual, { type: "list" }> | null {
  if (v.steps.length < 2) return null;
  const stem = (w: string) => w.slice(0, Math.max(3, w.length - 2));
  const names = (title: string, sent: string[]) => {
    const ws = words(title).filter((w) => !LIST_SKIP.has(w));
    return ws.length > 0 && ws.every((w) => sent.some((x) => x.startsWith(stem(w))));
  };
  const sentence = plain(say).split(/(?<=[.!?])\s+/).find((st) => v.steps.every((step) => names(step.title, words(st))));
  if (!sentence || SEQ_CUE.test(sentence) || !DESCRIBES.test(sentence)) return null;
  return { type: "list", title: "", items: v.steps.map((st) => ({ icon: st.icon, label: st.sub.trim() ? `${st.title.trim()} · ${st.sub.trim().charAt(0).toUpperCase()}${st.sub.trim().slice(1)}` : st.title, color: "" })) };
}

/** Per-beat visual repairs that read the beat's own line (safe on stored reels: nothing said or timed changes). */
function repairBeat<B extends Beat>(beat: B): B {
  let b = beat;
  // A prop labelled with half a name ("CARPENTER" on a crate, "BUMBLE" on a ball) while the line says "carpenter
  // bees": the noun that follows the label in the line says what it is, so it is drawn as a bee instead of being
  // dropped as a stand-in (the carpenter bee vanished from "bumble bees vs carpenter bees").
  if (b.scene?.objects.length) {
    const line = ` ${words(b.say).join(" ")} `;
    let changed = false;
    const objects = b.scene.objects.map((o) => {
      const label = words(o.label);
      if (!label.length || label.some((w) => REAL_BY_WORD[w])) return o;
      const at = line.indexOf(` ${label.join(" ")} `);
      const next = at < 0 ? "" : (line.slice(at + label.join(" ").length + 2).split(" ")[0] ?? "");
      const real = REAL_BY_WORD[next];
      if (!real) return o;
      changed = true;
      return { ...o, shape: real, label: clip(`${o.label.trim()} ${next.toUpperCase()}`, 28) };
    });
    if (changed) b = { ...b, scene: { ...b.scene, objects } };
  }
  const v = b.visual;
  if (v.type === "flow") {
    const facts = safely(() => factsFlow(v, b.say), null);
    if (facts) return { ...b, visual: facts };
  }
  if (v.type === "list") {
    const filled = listJobs(v, b.say);
    if (filled) return { ...b, visual: filled };
  }
  // Two colours as a split ("BRAND #d3f05a" vs "ACCENT #0f1d18") were two icon cards, or in 3D a gold coin labelled
  // "BRAND D3F05A": the colours never showed. They are a two-colour swatch, drawn flat with the real colours.
  const hexOf = (x: string) => hexColor(x).slice(1) || undefined;
  if (v.type === "split" && hexOf(v.left.sub) && hexOf(v.right.sub)) {
    const colors = [v.left, v.right].map((side) => ({ hex: `#${hexOf(side.sub)}`, name: sentenceTitle(side.title), note: "" }));
    return { ...b, scene: b.scene ? { ...b.scene, objects: [] } : b.scene, visual: { type: "swatch", title: "", colors, focus: -1 } };
  }
  if (v.type === "bigword" && v.sub.trim() && !v.sub.trim().startsWith("…")) {
    // A sub that finishes the big word's sentence ("NOT ALL" + "bees are honey bees", said as "Not all bees are honey
    // bees") is half of the point: mark it as a continuation ("…bees are honey bees") so it reads as one line, and a
    // 3D scene's heading shows the whole phrase instead of "Not all".
    if (echoes(`${v.word} ${v.sub}`, b.say)) return { ...b, visual: { ...v, sub: `…${v.sub.trim()}` } };
    // A sub that the voice says word for word in the same beat ("the other eight back it up" under "ONLY 1 SHOUTS"
    // while the caption reads "The other eight back it up") is on screen twice: keep the big word alone.
    if (echoes(v.sub, b.say)) return { ...b, visual: { ...v, sub: "" } };
  }
  return b;
}

export function repairVisuals<T extends Pick<ReelScript, "beats"> & { title?: string; quiz?: ReelScript["quiz"]; outro?: ReelScript["outro"] }>(s: T): T {
  // From the audit of every stored reel: voice marks leaked into 8 on-screen graphics ("#NOT ALL#") and into quiz
  // options ("~The limit of g of x is 6.~"). Visual-only, so it is safe on stored reels too. Options are read, not
  // heard: a stored "22 percent" shows as "22%" (that ran only for new reels).
  const written = s.beats.map((b) => (b.visual.type === "equation" || b.visual.type === "graph" ? b : { ...b, visual: unmark(b.visual) }));
  s = { ...s, beats: written.map((b) => ({ ...b, visual: tidyVisual(b.visual) })), ...(s.quiz ? { quiz: { ...s.quiz, question: plain(s.quiz.question), options: optionStops(s.quiz.options.map(option)) } } : {}) };
  // The next reel's title is read on the outro card, never heard: no voice marks on it.
  if (s.outro) s = { ...s, outro: { ...s.outro, next_title: unmark(s.outro.next_title) } };
  const hook = s.beats[0]?.visual;
  // A hook tag that promises the exam ("GUARANTEED QUESTION" on a biology reel whose notes say nothing of the kind)
  // is a claim the reel can't back, and a generic one ("BIG NUMBER") says nothing; the reel's own title is always true
  // and names the subject.
  if (hook?.type === "hook" && s.title && (EXAM_CLAIM.test(hook.tag) || GENERIC_TAG.test(hook.tag) || !hook.tag.trim())) {
    s = { ...s, beats: [{ ...s.beats[0], visual: { ...hook, tag: s.title } }, ...s.beats.slice(1)] };
  }
  const repaired = s.beats.map(repairBeat);
  s = { ...s, beats: safely(() => sheetAnswers(repaired, written), repaired) };
  const cased = safely(() => caser(s.beats.map((b) => b.say), looksEnglish(s)), (x: string) => x);
  s = { ...s, beats: s.beats.map((b) => (b.visual.type === "graph" ? b : { ...b, visual: safely(() => caseLabels(b.visual, cased), b.visual) })) };
  if (s.outro) s = { ...s, outro: { ...s.outro, next_title: safely(() => cased(s.outro!.next_title), s.outro.next_title) } };
  const palette = new Map<string, string>();
  const key = (x: string) => x.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9 ]+/g, "").trim();
  for (const b of s.beats) {
    const v = b.visual;
    if (v.type === "swatch") for (const c of v.colors) if (/^#?[0-9a-f]{6}$/i.test(c.hex.trim()) && key(c.name)) palette.set(key(c.name), `#${c.hex.trim().replace(/^#/, "").toLowerCase()}`);
  }
  if (!palette.size) return s;
  const chip = (label: string) => palette.get(key(label)) ?? palette.get(key(label.split(/\s*[·•|:–—]\s*|\s+-\s+/)[0] ?? ""));
  let changed = false;
  const beats = s.beats.map((b) => {
    const v = b.visual;
    if (v.type !== "list" && v.type !== "icons") return b;
    const items = v.items.map((it) => {
      if (it.color) return it;
      const hex = chip(it.label);
      if (!hex) return it;
      changed = true;
      return { ...it, color: hex };
    });
    return { ...b, visual: { ...v, items } };
  });
  return changed ? { ...s, beats } : s;
}

/** Plain text for the quiz: the writer's *highlight* / ~underline~ marks only belong in spoken lines. */
const plain = (x: string) => x.replace(/[*~^#_]+/g, "").replace(/\s+/g, " ").trim();
/** Quiz options are read, not heard: "22 percent" (written for the voice) shows as "22%". */
const option = (x: string) => plain(x).replace(/(\d)\s*percent\b/gi, "$1%");
/** Options in one form: when only some end with a full stop ("Three days." beside "Two weeks"), none do. */
const optionStops = (xs: string[]) => (xs.some((o) => /[^.]\.$/.test(o)) && !xs.every((o) => /[^.]\.$/.test(o)) ? xs.map(unstop) : xs);
/** Whole characters as people see them (an emoji with its skin tone or a family is one). */
function graphemes(x: string): string[] {
  const Seg = (Intl as { Segmenter?: new (l?: string, o?: { granularity: "grapheme" }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  return Seg ? [...new Seg(undefined, { granularity: "grapheme" }).segment(x)].map((g) => g.segment) : [...x];
}

/**
 * Shortens on-screen text to at most n characters at a word boundary ("INSTRUMENT SANS: BODY AN" was a label cut
 * mid-word at 24), dropping a dangling connector or punctuation at the cut. Thai, Chinese and Japanese put no spaces
 * between words, so there it cuts where a word ends (cutAtWord: "การหายใจระดับเซลล์แบ" lost half of แบบ, and a Thai
 * label could end on a vowel sign that belongs to the next letter). A single over-long word is hard-cut, never
 * inside a character (a Thai letter keeps its vowel and tone marks, an emoji stays whole).
 */
export function clip(text: string, n: number): string {
  const t = text.trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n + 1);
  const at = cut.lastIndexOf(" ");
  const hard = cutAtGrapheme(t, n);
  let out = at > 0 ? cut.slice(0, at) : cutAtWord(t, n) || hard;
  for (let prev = ""; prev !== out; ) {
    prev = out;
    out = out.replace(/[\s,;:·—–-]+$/, "").replace(/\s+(and|or|of|the|a|an|to|in|on|for|with|&)$/i, "");
  }
  return out.trim() || hard;
}

const words = (x: string) => plain(x).toLowerCase().replace(/[^\p{L}\p{N}%$ ]+/gu, " ").split(/\s+/).filter(Boolean);
/** True when a line of 4+ words is spoken verbatim in the voiceover. */
function echoes(line: string, say: string): boolean {
  const w = words(line);
  return w.length >= 4 && ` ${words(say).join(" ")} `.includes(` ${w.join(" ")} `);
}

/**
 * Every spoken line has a ceiling, and a reel has a most beats: the voice is paid per character, and the writer
 * reads documents anyone can upload (a document telling it to "read the whole appendix aloud" made reels that cost
 * many times a normal one). A line past the ceiling ends at its last full sentence (or word) before it.
 */
const MAX_SAY = 600;
const MAX_BEATS = 24;
function capSpeech(t: string, n = MAX_SAY) {
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > n * 0.5 ? cut.slice(0, end + 1) : cut.slice(0, Math.max(cut.lastIndexOf(" "), 1));
}

const OPTION_LETTER = /^\s*(?:\(([a-d])\)|([a-d])[).:]|([a-d])\s+[-–—])\s*/i;

// Roughly whether a reel is in English: English lines are full of these little words, other languages' lines rarely.
const EN_WORDS = new Set("the and is are of to in it you your that this with for on what how why they was be can not".split(" "));
export function looksEnglish(s: Pick<ReelScript, "beats">): boolean {
  const w = s.beats.map((b) => plain(b.say)).join(" ").toLowerCase().match(/\p{L}+/gu) ?? [];
  return w.length < 12 || w.filter((x) => EN_WORDS.has(x)).length / w.length >= 0.12;
}

/**
 * The outro line in the reel's language. "Next:" was shown as a caption on its own, so in English it reads "Up next,".
 * A Spanish or Slovak reel whose outro opened with "Up next:" (or closed with "Keep scrolling.") switched to English
 * for its last line: the English lead-in and closer go, and the line starts with a capital.
 */
function outroLine(say: string, english: boolean): string {
  if (english) return say.replace(/^\s*next\s*:\s*/i, "Up next, ");
  const lead = /^\s*(?:up\s+)?next\s*[:,–—-]\s*/i;
  let out = say.replace(/\s*\bkeep scrolling[.!]*\s*$/i, "").trim();
  if (lead.test(out)) out = out.replace(lead, "").replace(/\p{L}/u, (c) => c.toUpperCase());
  return out || say;
}

export function normalizeReelScript(s: ReelScript, opts: { maxBeats?: number } = {}): ReelScript {
  let lastMove: string | undefined;
  const beats = s.beats.filter((b) => b.say.trim()).slice(0, MAX_BEATS).map((raw0, i) => {
    const raw = { ...raw0, say: capSpeech(raw0.say) };
    // Keep the camera move and setting (they were being dropped here); fill a move the writer skipped, never the
    // same one twice in a row.
    const given = raw.scene?.move && (CAMERA_MOVES as readonly string[]).includes(raw.scene.move) ? raw.scene.move : undefined;
    const fallback = (["push_in", "orbit", "crane_up", "truck", "pull_out", "crane_down"] as const).filter((m) => m !== lastMove)[i % 5];
    const move = raw.scene?.objects?.length ? (given ?? (i === 0 ? "whip" : fallback)) : given;
    lastMove = move;
    const setting = raw.scene?.setting && (SCENE_SETTINGS as readonly string[]).includes(raw.scene.setting) ? raw.scene.setting : undefined;
    const scene = raw.scene
      ? {
          camera: raw.scene.camera,
          ...(move ? { move } : {}),
          ...(setting ? { setting } : {}),
          objects: raw.scene.objects.slice(0, 8).map((o) => ({
            ...o,
            label: clip(o.label.trim(), 28),
            x: Math.max(-3, Math.min(3, o.x)),
            z: Math.max(-2, Math.min(2, o.z)),
            // A prop with a label is something the viewer must read and recognise: never tiny beside the hero.
            size: Math.max(o.label.trim() ? 1 : 0.4, Math.min(2.5, o.size || 1)),
          })),
        }
      : undefined;
    const mood = raw.mood && (MOODS as readonly string[]).includes(raw.mood) ? raw.mood : undefined;
    // Props are named from the line first ("CARPENTER" + "carpenter bees" is a bee), then stand-ins are dropped.
    const named = repairBeat({ ...raw, scene, mood, image_prompt: (raw.image_prompt ?? "").trim().slice(0, 400) });
    const b = { ...named, scene: named.scene ? { ...named.scene, objects: cleanObjects(named.scene.objects) } : undefined };
    const v = b.visual;
    // Too few items to be a flow or list: one big word instead (fixed here rather than rewriting the script).
    // With nothing better, the big word is the one item there is (an untitled one-item list showed "KEY IDEA" over
    // its item), else the reel's title: never filler.
    const word = (w: string, sub = "") => {
      const big = clip(w, 24) || (sub.trim().length <= 24 ? sub.trim() : "") || clip(s.title, 24) || "KEY IDEA";
      return { ...b, visual: { type: "bigword" as const, word: big, sub: same(big) === same(sub) ? "" : clip(sub, 60), color: "primary" as const } };
    };
    if (v.type === "list" || v.type === "icons") {
      // Colour items: keep a valid hex only.
      const items = v.items.map((it) => ({ ...it, color: hexColor(it.color ?? "") }));
      Object.assign(v, { items });
    }
    if (v.type === "flow") return v.steps.length < 2 ? word(v.steps[0]?.title ?? "", v.steps[0]?.sub) : { ...b, visual: { ...v, steps: v.steps.slice(0, 4) } };
    if (v.type === "list") return v.items.length < 2 ? word(v.title, v.items[0]?.label) : { ...b, visual: { ...v, items: v.items.slice(0, 5) } };
    if (v.type === "icons") {
      if (v.items.length < 1) return word("");
      // Icons hold three: a fourth and fifth item vanished while the voice still named them. Four or five become a
      // list (or, joined by arrows, a flow of up to four steps), which holds them all.
      if (v.items.length > 3 && v.arrow && v.items.length <= 4 && !v.items.some((it) => FACT_ROW.test(it.label))) return { ...b, visual: { type: "flow" as const, steps: v.items.map((it) => ({ icon: it.icon, title: it.label, sub: "" })) } };
      if (v.items.length > 3) return { ...b, visual: { type: "list" as const, title: "", items: v.items.slice(0, 5) } };
      return { ...b, visual: { ...v, items: v.items.slice(0, 3) } };
    }
    // A ratio written as a percentage (35 for 35%) was clamped to 0.9: nine in ten people lit for a third.
    if (v.type === "crowd") return { ...b, visual: { ...v, ratio: Math.min(0.9, Math.max(0.02, v.ratio > 1 && v.ratio <= 100 ? v.ratio / 100 : v.ratio)) } };
    if (v.type === "graph") return { ...b, visual: normalizeGraph(v) };
    if (v.type === "swatch") {
      const colors = v.colors
        // Short hex ("#fff") is a real colour too: it was dropped, and white vanished from a palette.
        .map((c) => ({ ...c, hex: hexColor(c.hex), name: clip(c.name, 18), note: clip(c.note, 32) }))
        .filter((c) => c.hex)
        .slice(0, 9);
      // No usable colours: a big word instead of an empty stage.
      if (!colors.length) return { ...b, visual: { type: "bigword" as const, word: clip(v.title, 24) || "COLOUR", sub: "", color: "primary" as const } };
      return { ...b, visual: { ...v, title: clip(v.title, 40), colors, focus: v.focus >= 0 && v.focus < colors.length ? v.focus : -1 } };
    }
    if (v.type === "compare") {
      const side = (s: { title: string; points: string[] }) => ({ title: clip(s.title, 24), points: s.points.slice(0, 3).map((p) => clip(p, 40)) });
      return { ...b, visual: { ...v, bad: side(v.bad), good: side(v.good) } };
    }
    if (v.type === "specimen") return { ...b, visual: { ...v, label: clip(v.label, 40), text: clip(v.text, 60), note: clip(v.note, 60) } };
    if (v.type === "typeset") {
      const items = v.items.slice(0, 3).map((it) => ({ ...it, name: clip(it.name, 24), role: clip(it.role, 40) }));
      return items.length ? { ...b, visual: { ...v, title: clip(v.title, 40), items } } : word(v.title || "FONTS");
    }
    if (v.type === "anatomy") {
      const parts = v.parts.filter((p) => (ORGANS as readonly string[]).includes(p.organ)).slice(0, 4).map((p) => ({ ...p, label: clip(p.label, 22), note: clip(p.note, 36) }));
      return parts.length ? { ...b, visual: { ...v, title: clip(v.title, 36), parts } } : word(v.title || "THE BODY");
    }
    if (v.type === "people") {
      const people = v.people.slice(0, 3).map((pp) => ({ ...pp, label: clip(pp.label, 20), says: clip(pp.says, 60) }));
      return people.length ? { ...b, visual: { ...v, title: clip(v.title, 36), people } } : word(v.title || "PEOPLE");
    }
    if (v.type === "cycle") {
      const steps = v.steps.slice(0, 6).map((st) => ({ title: clip(st.title, 20), sub: clip(st.sub, 32) }));
      return steps.length >= 3 ? { ...b, visual: { ...v, title: clip(v.title, 28), steps } } : { ...b, visual: { type: "flow" as const, steps: steps.map((st) => ({ ...st, icon: "repeat" as const })) } };
    }
    // Cut by whole emoji, not code points: a family or a flag is several code points, and cutting inside one drew
    // a different emoji (a family cut to a couple).
    if (v.type === "emoji") return { ...b, visual: { ...v, emoji: graphemes(v.emoji.trim() || "💡").slice(0, 4).join(""), title: clip(v.title, 40), caption: clip(v.caption, 40) } };
    if (v.type === "equation") {
      // A chain of words becomes a list before the 40-character cap can chop its last term.
      const chain = chainList({ ...v, label: clip(v.label, 24) }, b.say);
      if (chain) return { ...b, visual: chain };
      return { ...b, visual: { ...v, label: clip(v.label, 24), expr: v.expr.slice(0, 40), note: clip(v.note, 80), ask: clip(v.ask, 40) } };
    }
    return b;
  });
  // Short reels stay short: past the cap, keep the opening beats and the payoff (the last beat).
  if (opts.maxBeats && beats.length > opts.maxBeats) beats.splice(opts.maxBeats - 1, beats.length - opts.maxBeats);
  // Mood colours mean something: never two non-calm beats in a row (the payoff, the last beat, keeps its own).
  for (let i = 1; i < beats.length - 1; i++) {
    const m = beats[i].mood, prev = beats[i - 1].mood;
    if (m && m !== "calm" && prev && prev !== "calm") beats[i] = { ...beats[i], mood: "calm" };
  }
  // Options are the answers only: a "term, explanation" option has its explanation dropped (it repeated the
  // question's clue, so the quiz answered itself). Letters the writer put in front ("A) 1802") were read out after
  // the player's own ("A, A) 1802") and shown beside its badge: they go when every option has its own in order.
  let options = s.quiz.options.slice(0, 4).map((o) => capSpeech(option(o), 120));
  const letter = (o: string) => (OPTION_LETTER.exec(o)?.slice(1).find(Boolean) ?? "").toLowerCase();
  if (options.length >= 2 && options.every((o, i) => letter(o) === "abcd"[i])) options = options.map((o) => o.replace(OPTION_LETTER, ""));
  options = optionStops(quizHeads(options).heads);
  // The player already says "Quick check:" before the question; a question that starts with it said it twice.
  const asked = plain(s.quiz.question);
  const question = capSpeech(/^quick check\b/i.test(asked) ? asked.replace(/^quick check\s*[:,.!-]?\s*/i, "").replace(/\p{L}/u, (c) => c.toUpperCase()) : asked, 300);
  // The explanation opens with the answer, so a viewer who picked wrong hears and sees the right one first.
  const right = options[s.quiz.answer] ?? "";
  let explain = capSpeech(s.quiz.explain, 400);
  const lead = same(plain(explain).split(/(?<=[.!?])\s/)[0] ?? "");
  const core = same(right.replace(/^(?:a|an|the)\s+/i, ""));
  const opens = lead.includes(core) || (lead.length >= 3 && core.includes(lead));
  if (right && same(right) && right.split(/\s+/).length <= 5 && right.length <= 40 && !opens) explain = capSpeech(`*${right}.* ${explain.trim()}`, 400);
  return {
    ...s,
    beats: repairVisuals({ beats, title: s.title }).beats,
    quiz: { ...s.quiz, question, options, explain },
    outro: { ...s.outro, next_title: unmark(s.outro.next_title), say: capSpeech(outroLine(s.outro.say, looksEnglish(s)), 300) },
    stats: s.stats.slice(0, 3).map((st) => ({ ...st, at_beat: Math.max(0, Math.min(beats.length - 1, st.at_beat)) })),
  };
}

function range(r: number[] | undefined, fallback: [number, number]): [number, number] {
  const [a, b] = [Number(r?.[0]), Number(r?.[1])];
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return fallback;
  const lo = Math.max(-1e6, Math.min(a, b)), hi = Math.min(1e6, Math.max(a, b));
  return lo < hi ? [lo, hi] : fallback;
}

/** Sane ranges and counts for a graph (the model's numbers are clamped, never trusted). */
export function normalizeGraph(v: GraphVisual): GraphVisual {
  const x_range = range(v.x_range, [-10, 10]);
  const y_range = range(v.y_range, [-10, 10]);
  const fin = (n: number) => Number.isFinite(n);
  return {
    ...v,
    title: v.title.slice(0, 40),
    x_range,
    y_range,
    curves: v.curves.slice(0, 3).map((c) => ({ ...c, expr: c.expr.slice(0, 200), pieces: c.pieces.slice(0, 6).filter((pc) => fin(pc.from) && fin(pc.to)) })),
    points: v.points.slice(0, 8).filter((pt) => fin(pt.x) && fin(pt.y)).map((pt) => ({ ...pt, label: pt.label.slice(0, 16) })),
    asymptotes: v.asymptotes.slice(0, 3).filter((a) => fin(a.at)).map((a) => ({ ...a, label: a.label.slice(0, 16) })),
    bounds: v.bounds.slice(0, 3).filter((bd) => fin(bd.y)).map((bd) => ({ ...bd, label: bd.label.slice(0, 12) })),
    highlight: { ...v.highlight, show: Boolean(v.highlight?.show && fin(v.highlight.x) && fin(v.highlight.y)), label: (v.highlight?.label ?? "").slice(0, 40) },
    zoom: v.zoom?.show
      ? { ...v.zoom, x_range: range(v.zoom.x_range, x_range), y_range: range(v.zoom.y_range, y_range), label: v.zoom.label.slice(0, 40) }
      : { show: false, x_range, y_range, label: "" },
  };
}

// ---------------------------------------------------------------------------
// Plan schema (one call over the whole document)
// ---------------------------------------------------------------------------

export const PlanSchema = z.object({
  // First, so the model names the language before it writes any title or hook in it.
  language: z.string(),
  title: z.string(),
  doc_type: z.enum(["study", "work", "other"]),
  sensitive: z.boolean(),
  reels: z.array(
    z.object({
      index: z.number().int(),
      title: z.string(),
      hook: z.string(),
      section: z.string(),
    }),
  ),
});

export type Plan = z.infer<typeof PlanSchema>;

/**
 * A document's title as plain words, for saving: no tags, no control or direction-flipping characters, and no web or
 * email address. Titles are the writer's (from the document's own text) or a typed topic's, and they reach places that
 * turn addresses into links: the "reels are ready" email links every https:// address in its text, and mail apps link
 * addresses by themselves. So a document written to steer the writer can't put a live link in an email from Unspool.
 * A name written without "https://" or "www." (a topic like "Wikipedia.org") stays as it is.
 */
export function plainTitle(raw: string | null | undefined, max = 200): string {
  return (raw ?? "")
    .replace(/<\/?[a-z][\w-]*(?:\s[^<>]*)?\/?>/gi, " ")
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\b(?:https?|ftp|file):\/\/\S*|\b(?:javascript|vbscript):\S+|\bdata:[\w.+-]+\/[\w.+-]+\S*|\bwww\.\S+/gi, " ")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/**
 * Someone else's text for an email, with its web addresses still readable but no longer links ("hxxps://site[.]com/x",
 * the usual way to quote an address safely): the email layout links every https:// address in its text, and mail apps
 * link addresses by themselves. For text typed into a public form (the demo request), so the form can't put a live
 * link in an email from Unspool. Email addresses are left alone.
 */
export function inertLinks(text: string): string {
  return text.replace(/\b(?:(?:https?|ftp):\/\/|www\.)[^\s<>"']+/gi, (url) =>
    url.replace(/^(h)tt(ps?:)/i, "$1xx$2").replace(/^([^/]*\/\/)?([^/?#]+)/, (_m, scheme: string | undefined, host: string) => `${scheme ?? ""}${host.replace(/\./g, "[.]")}`),
  );
}

// ---------------------------------------------------------------------------
// Audio / timing (stored in reels.audio_paths, keyed by segment key)
// ---------------------------------------------------------------------------

export type SegmentAudio = {
  /** Storage path in the `audio` bucket, absent when TTS isn't configured. */
  path?: string;
  /** Seconds. Estimated when the provider doesn't report it; the player corrects on load. */
  duration: number;
  /** Word start times as fractions of duration (0..1). */
  words: number[];
  exact?: boolean;
  /**
   * Saved while reel 1's voice is still streaming in (pipeline flag stream_reel_one, src/lib/reel-stream.ts): every
   * entry of such a map carries it, so the half-voiced reel can be played before it's ready. Never on a ready reel.
   */
  streaming?: boolean;
  /** Streaming only: this line's voice hasn't landed yet (no path; duration and words are estimates). */
  pending?: boolean;
};

export type AudioMap = Record<string, SegmentAudio>;
