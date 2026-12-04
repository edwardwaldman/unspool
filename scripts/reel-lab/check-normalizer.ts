// Reel lab: tiny checks for the normalizer's in-place repairs, each with a minimal input that used to come out wrong.
//   npx tsx scripts/reel-lab/check-normalizer.ts
import assert from "node:assert/strict";
import { normalizeReelScript, repairVisuals, type Beat, type ReelScript } from "../../src/lib/schema";

const beat = (say: string, visual: Beat["visual"]): Beat => ({ say, visual });
const list = (title: string, labels: string[]): Beat["visual"] => ({ type: "list", title, items: labels.map((label) => ({ icon: "check", label, color: "" })) });
const labels = (b: Beat) => (b.visual.type === "list" || b.visual.type === "icons" ? b.visual.items.map((it) => it.label) : []);
/** One beat through the stored-reel repair (what the player runs on reels people already have). */
const fix = (say: string, visual: Beat["visual"]) => repairVisuals({ beats: [beat(say, visual)] }).beats[0];
/** A whole made-up script through the writer's normalizer (fresh reels only). */
const script = (over: Partial<ReelScript> = {}): ReelScript => ({
  index: 1,
  title: "HOW KITES FLY",
  headline: "",
  summary: "",
  stats: [],
  beats: [
    beat("Kites fly because the wind pushes up on them and the string holds them in place.", { type: "hook", icon: "wind", tag: "WHY KITES FLY", color: "primary" }),
    beat("The wind is the engine of the kite, and you are the anchor at the other end.", { type: "bigword", word: "WIND", sub: "", color: "primary" }),
    beat("A longer tail keeps the kite steady when the gusts get strong.", { type: "bigword", word: "TAIL", sub: "", color: "primary" }),
  ],
  quiz: { question: "What holds a kite in place?", options: ["The tail", "The string", "The wind"], answer: 1, explain: "*The string.* It anchors the kite." },
  outro: { next_title: "BUILD YOUR OWN KITE", say: "Up next: the cheapest kite you can build. Keep scrolling." },
  ...over,
});
const twice = <T>(f: (x: T) => T, x: T) => assert.deepEqual(f(f(x)), f(x));

// A cheat-sheet list whose line answers each item: every row gets its answer.
{
  const [b] = repairVisuals({ beats: [beat("Mitochondria? They make energy. Ribosomes? Build proteins. The *nucleus*? Stores DNA.", list("CHEAT SHEET", ["Mitochondria", "Ribosomes", "Nucleus"]))] }).beats;
  assert.deepEqual(labels(b), ["Mitochondria · Make energy", "Ribosomes · Build proteins", "Nucleus · Stores DNA"]);
}
// "sage for buttons, coral for warnings, and butter for highlights": answers between commas.
{
  const [b] = repairVisuals({ beats: [beat("Sage for buttons, coral for warnings, and butter for highlights.", list("THREE JOBS", ["SAGE", "CORAL", "BUTTER"]))] }).beats;
  assert.deepEqual(labels(b), ["SAGE · For buttons", "CORAL · For warnings", "BUTTER · For highlights"]);
}
// A line that only names the items (or answers some of them) leaves the list alone.
{
  const [a, c, d] = repairVisuals({
    beats: [
      beat("You need a pen, paper and a calculator for the exam.", list("BRING", ["Pen", "Paper", "Calculator"])),
      beat("Apples, pears and plums.", list("THE FRUIT", ["Apples", "Pears", "Plums"])),
      beat("Sage is the background colour.", list("COLOURS", ["Sage · background", "Coral · warnings"])),
    ],
  }).beats;
  assert.deepEqual(labels(a), ["Pen", "Paper", "Calculator"]);
  assert.deepEqual(labels(c), ["Apples", "Pears", "Plums"]);
  assert.deepEqual(labels(d), ["Sage · background", "Coral · warnings"]);
}
// Running the repair twice changes nothing more (the player repairs reels the writer already normalized).
{
  const once = repairVisuals({ beats: [beat("Mitochondria? They make energy. Ribosomes? Build proteins.", list("", ["Mitochondria", "Ribosomes"]))] });
  assert.deepEqual(repairVisuals(once), once);
}

// Words added up are a list of terms, not maths; a term chopped by the old 40-character cut goes.
{
  const stored = fix("Pack the bag: map, torch, water, snacks, rope.", { type: "equation", label: "PACK LIST", expr: "Map + Torch + Water + Snacks + Rope + Hat", note: "", ask: "" });
  assert.equal(stored.visual.type, "list");
  assert.deepEqual(labels(stored), ["Map", "Torch", "Water", "Snacks", "Rope"]);
  const cut = fix("Pack the bag.", { type: "equation", label: "", expr: "Paddles + Goggles + Whistle + Map + Kett", note: "", ask: "" });
  assert.equal(cut.visual.type === "equation" ? "" : labels(cut).join(","), "Paddles,Goggles,Whistle,Map");
  const fresh = normalizeReelScript(script({ beats: [...script().beats, beat("Pack it all.", { type: "equation", label: "KIT", expr: "Paddles + Goggles + Whistle + Matches + Knife + Rope", note: "", ask: "" })] })).beats[3];
  assert.deepEqual(labels(fresh), ["Paddles", "Goggles", "Whistle", "Matches", "Knife"]);
  // Real maths stays an equation.
  assert.equal(fix("Add them.", { type: "equation", label: "", expr: "Water + Heat → Steam", note: "", ask: "" }).visual.type, "equation");
  assert.equal(fix("Add them.", { type: "equation", label: "", expr: "a + b + c = 180°", note: "", ask: "" }).visual.type, "equation");
}
// A specimen label that only repeats its sample: the sample's meaning takes the label's place.
{
  const b = fix("Hola means hello.", { type: "specimen", label: "HOLA", text: "hola", style: "sans", note: "hello" });
  assert.deepEqual(b.visual.type === "specimen" && [b.visual.label, b.visual.note], ["hello", ""]);
  const keep = fix("Hola means hello.", { type: "specimen", label: "SAY HI", text: "hola", style: "sans", note: "hello" });
  assert.deepEqual(keep.visual.type === "specimen" && [keep.visual.label, keep.visual.note], ["SAY HI", "hello"]);
}
// Facts in a row ("LAUNCH: 2030") get no arrows between them; real steps keep theirs.
{
  const facts = fix("It launches in 2030 and flies 9,000 km.", { type: "icons", arrow: true, items: [{ icon: "calendar", label: "LAUNCH: 2030", color: "" }, { icon: "globe", label: "9,000 KM", color: "" }] });
  assert.equal(facts.visual.type === "icons" && facts.visual.arrow, false);
  const steps = fix("Mix, bake, then cool.", { type: "icons", arrow: true, items: [{ icon: "check", label: "STEP 1: MIX", color: "" }, { icon: "check", label: "STEP 2: BAKE", color: "" }] });
  assert.equal(steps.visual.type === "icons" && steps.visual.arrow, true);
}
// A non-English reel's outro loses its English lead-in and closer (fresh reels only); English reels keep theirs.
{
  const es = script({
    beats: [
      beat("Las cometas vuelan porque el viento las empuja hacia arriba y la cuerda las sujeta.", { type: "hook", icon: "wind", tag: "COMETAS", color: "primary" }),
      beat("El viento es el motor de la cometa y tú eres el ancla al otro lado.", { type: "bigword", word: "VIENTO", sub: "", color: "primary" }),
      beat("Una cola más larga mantiene la cometa estable cuando sopla fuerte.", { type: "bigword", word: "COLA", sub: "", color: "primary" }),
    ],
    outro: { next_title: "TU PROPIA COMETA", say: "Up next: la cometa más barata que puedes hacer. Keep scrolling." },
  });
  assert.equal(normalizeReelScript(es).outro.say, "La cometa más barata que puedes hacer.");
  assert.equal(normalizeReelScript(script()).outro.say, "Up next: the cheapest kite you can build. Keep scrolling.");
  assert.equal(normalizeReelScript(script({ outro: { next_title: "X", say: "Next: kites. Keep scrolling." } })).outro.say, "Up next, kites. Keep scrolling.");
  twice(normalizeReelScript, es);
}
// Blank rows and the same row twice go (as long as enough rows are left to be a list).
{
  assert.deepEqual(labels(fix("Bring a hat and a coat.", list("PACK", ["Hat", "Coat", "hat", " "]))), ["Hat", "Coat"]);
  const flow = fix("Plan, then build.", { type: "flow", steps: [{ icon: "check", title: "PLAN", sub: "" }, { icon: "check", title: "PLAN", sub: "" }, { icon: "check", title: "BUILD", sub: "" }] });
  assert.deepEqual(flow.visual.type === "flow" && flow.visual.steps.map((s) => s.title), ["PLAN", "BUILD"]);
}
// Labels are phrases: one closing full stop goes ("Hat." → "Hat"), abbreviations and sentences keep theirs.
{
  assert.deepEqual(labels(fix("Bring a hat and a coat.", list("PACK.", ["Hat.", "Coat", "Gloves etc."]))), ["Hat", "Coat", "Gloves etc."]);
  const b = fix("It rains.", { type: "split", mode: "vs", left: { icon: "sun", title: "DRY.", sub: "" }, right: { icon: "cloud", title: "WET", sub: "" } });
  assert.equal(b.visual.type === "split" && b.visual.left.title, "DRY");
}
// Sibling rows open the same way: a lower-case row among capitalised ones gets its capital; one name among
// lower-case rows changes nothing.
{
  assert.deepEqual(labels(fix("Hats, coats and gloves.", list("PACK", ["Hats", "Coats", "gloves"]))), ["Hats", "Coats", "Gloves"]);
  assert.deepEqual(labels(fix("x", list("PACK", ["Paris trip", "a coat", "a hat"]))), ["Paris trip", "a coat", "a hat"]);
  assert.deepEqual(labels(fix("x", list("PACK", ["Hats", "Coats", "iPhone"]))), ["Hats", "Coats", "iPhone"]);
}
// A stat with no figure in it is a big word.
{
  const b = fix("Entry is free for everyone.", { type: "stat", value: "FREE ENTRY FOR ALL", label: "EVERY VISITOR", color: "primary" });
  assert.deepEqual(b.visual, { type: "bigword", word: "FREE ENTRY FOR ALL", sub: "EVERY VISITOR", color: "primary" });
  assert.equal(fix("It costs $5.", { type: "stat", value: "$5", label: "A TICKET", color: "primary" }).visual.type, "stat");
}
// Short hex colours are real colours: kept on a swatch and on a list chip.
{
  const s = normalizeReelScript(script({ beats: [...script().beats, beat("White and teal.", { type: "swatch", title: "", colors: [{ hex: "#fff", name: "White", note: "" }, { hex: "0AF", name: "Teal", note: "" }], focus: -1 })] }));
  const sw = s.beats[3].visual;
  assert.deepEqual(sw.type === "swatch" && sw.colors.map((c) => c.hex), ["#ffffff", "#00aaff"]);
  const chip = fix("White.", { type: "list", title: "", items: [{ icon: "check", label: "White", color: "#FFF" }, { icon: "check", label: "Black", color: "#000000" }] });
  assert.deepEqual(chip.visual.type === "list" && chip.visual.items.map((it) => it.color), ["#ffffff", "#000000"]);
}
// Speech bubbles never show the quote marks around them.
{
  const b = fix("She asked the time.", { type: "people", title: "", people: [{ label: "SAM", pose: "think", face: "neutral", says: "“What time is it?”" }] });
  assert.equal(b.visual.type === "people" && b.visual.people[0].says, "What time is it?");
}
// The next reel's title on the outro card never shows voice marks.
{
  const out = repairVisuals({ beats: [], outro: { next_title: "THE *REAL* COST", say: "Up next." } });
  assert.equal(out.outro?.next_title, "THE REAL COST");
}
// Odd whitespace: a non-breaking space, a newline or a zero-width mark inside a label is one plain space.
{
  assert.deepEqual(labels(fix("x", list("PACK", ["Warm wool hat", "Rain\ncoat", "Gl​oves"]))), ["Warm wool hat", "Rain coat", "Gloves"]);
}
// A crowd ratio written as a percentage (35) is 35%, not the 90% it was clamped to.
{
  const s = normalizeReelScript(script({ beats: [...script().beats, beat("A third of fliers lose a kite.", { type: "crowd", total_label: "FLIERS", highlight_label: "LOSE ONE", ratio: 35 })] }));
  const v = s.beats[3].visual;
  assert.equal(v.type === "crowd" && v.ratio, 0.35);
}
// Quiz (fresh reels): the writer's own letters go, "Quick check:" isn't said twice, and the explanation opens with
// the answer.
{
  const q = normalizeReelScript(script({ quiz: { question: "Quick check: what holds a kite in place?", options: ["A) The tail", "B) The string", "C) The wind"], answer: 1, explain: "It anchors the kite to you." } })).quiz;
  assert.deepEqual(q.options, ["The tail", "The string", "The wind"]);
  assert.equal(q.question, "What holds a kite in place?");
  assert.equal(q.explain, "*The string.* It anchors the kite to you.");
  // Already opening with the answer (with or without its article): unchanged.
  assert.equal(normalizeReelScript(script()).quiz.explain, "*The string.* It anchors the kite.");
  assert.equal(normalizeReelScript(script({ quiz: { ...script().quiz, explain: "*String.* It anchors the kite." } })).quiz.explain, "*String.* It anchors the kite.");
  // An option that happens to start with a letter word is left alone.
  assert.deepEqual(normalizeReelScript(script({ quiz: { ...script().quiz, options: ["A kite", "The string", "The wind"] } })).quiz.options, ["A kite", "The string", "The wind"]);
}
// ALL-CAPS labels the player can't case (accented capitals, names) are cased from the reel's own lines; others stay.
{
  const out = repairVisuals({
    beats: [
      beat("Mañana viajamos a Perú con mis primos.", { type: "hook", icon: "plane", tag: "VIAJE A PERÚ", color: "primary" }),
      beat("We flew from Lisbon to Oslo in May, and the trip took a day.", list("THE TRIP", ["LEFT LISBON", "LANDED IN OSLO", "ONE DAY"])),
      beat("The ATP count rose.", { type: "bigword", word: "MORE ATP NOW", sub: "", color: "primary" }),
    ],
    outro: { next_title: "LA CIUDAD PERDIDA", say: "x" },
  });
  assert.equal(out.beats[0].visual.type === "hook" && out.beats[0].visual.tag, "Viaje a Perú");
  assert.deepEqual(labels(out.beats[1]), ["Left Lisbon", "Landed in Oslo", "ONE DAY"]);
  assert.equal(out.beats[2].visual.type === "bigword" && out.beats[2].visual.word, "MORE ATP NOW");
  assert.equal(out.outro?.next_title, "LA CIUDAD PERDIDA");
  // A specimen's sample keeps its capitals even when it names a place.
  const sample = repairVisuals({ beats: [beat("Mañana viajamos a Perú con mis primos.", { type: "specimen", label: "TITULAR", text: "VIAJE A PERÚ", style: "display", note: "" })] }).beats[0];
  assert.equal(sample.visual.type === "specimen" && sample.visual.text, "VIAJE A PERÚ");
  twice((x: typeof out) => repairVisuals(x), out);
}
// "X means Y" in a list's own line: the row's answer is "Y", not "Means Y".
{
  assert.deepEqual(labels(fix("Hola means hello. Adiós means goodbye.", list("WORDS", ["Hola", "Adiós"]))), ["Hola · Hello", "Adiós · Goodbye"]);
}
// A cheat sheet whose line only names its rows takes each row's answer from earlier beats; all rows or none.
{
  const reel = (third: string) =>
    repairVisuals({
      beats: [
        beat("Say hola to greet.", { type: "specimen", label: "GREETING", text: "hola", style: "sans", note: "hello" }),
        beat("Then thank them.", { type: "flow", steps: [{ icon: "check", title: "GRACIAS", sub: "thank you" }, { icon: "check", title: "DE NADA", sub: "you're welcome" }] }),
        beat("Adiós means goodbye.", { type: "bigword", word: "ADIÓS", sub: "", color: "primary" }),
        beat("Screenshot these three words.", list("CHEAT SHEET", ["hola", "gracias", third])),
      ],
    }).beats[3];
  assert.deepEqual(labels(reel("adiós")), ["hola · Hello", "gracias · Thank you", "adiós · Goodbye"]);
  assert.deepEqual(labels(reel("perro")), ["hola", "gracias", "perro"]);
}
// A subtitle that only repeats its title goes (big word, step, split side, anatomy note, emoji caption).
{
  const big = fix("Heat it up.", { type: "bigword", word: "HEAT", sub: "heat", color: "primary" });
  assert.equal(big.visual.type === "bigword" && big.visual.sub, "");
  const flow = fix("Heat, then cool.", { type: "flow", steps: [{ icon: "sun", title: "HEAT", sub: "Heat" }, { icon: "snowflake", title: "COOL", sub: "let it rest" }] });
  assert.deepEqual(flow.visual.type === "flow" && flow.visual.steps.map((st) => st.sub), ["", "let it rest"]);
  const emoji = fix("x", { type: "emoji", emoji: "🔥", title: "Too hot.", caption: "too hot", motion: "pulse" });
  assert.deepEqual(emoji.visual.type === "emoji" && [emoji.visual.title, emoji.visual.caption], ["Too hot", ""]);
}
// An English date keeps its month's capital ("1 MAR 1990" is "1 Mar 1990", not "1 mar 1990"); other words and other
// languages are left to the player.
{
  const en = repairVisuals({ beats: [beat("The bridge opened on the first of March, 1990, after years of work.", { type: "stat", value: "1 MAR 1990", label: "BRIDGE OPENS", color: "primary" })] }).beats[0];
  assert.equal(en.visual.type === "stat" && en.visual.value, "1 Mar 1990");
  const es = repairVisuals({ beats: [beat("El puente se abrió en marzo de mil novecientos noventa, después de muchos años de trabajo duro.", { type: "stat", value: "1 MAR 1990", label: "EL PUENTE", color: "primary" })] }).beats[0];
  assert.equal(es.visual.type === "stat" && es.visual.value, "1 MAR 1990");
  const may = repairVisuals({ beats: [beat("You may want to check the bridge before you cross it today.", { type: "bigword", word: "YOU MAY", sub: "", color: "primary" })] }).beats[0];
  assert.equal(may.visual.type === "bigword" && may.visual.word, "YOU MAY");
}
// No "KEY IDEA" filler: an untitled one-item list shows its item, an empty icons beat the reel's title, and a stored
// "KEY IDEA" over a short item shows the item.
{
  const s = normalizeReelScript(script({ beats: [...script().beats, beat("Lift is what keeps it up.", list("", ["Lift"])), beat("x", { type: "icons", arrow: false, items: [] })] }));
  assert.deepEqual(s.beats[3].visual, { type: "bigword", word: "Lift", sub: "", color: "primary" });
  assert.equal(s.beats[4].visual.type === "bigword" && s.beats[4].visual.word, "HOW KITES FLY");
  const stored = fix("Lift keeps it up.", { type: "bigword", word: "KEY IDEA", sub: "Lift", color: "primary" });
  assert.equal(stored.visual.type === "bigword" && stored.visual.word, "Lift");
}
// Quiz options share one form: a full stop on only some of them goes from all; all with one are left alone.
{
  const opts = (o: string[]) => repairVisuals({ beats: [], quiz: { question: "How long?", options: o, answer: 0, explain: "" } }).quiz?.options;
  assert.deepEqual(opts(["Three days.", "Two weeks", "Six days"]), ["Three days", "Two weeks", "Six days"]);
  assert.deepEqual(opts(["It rises.", "It falls.", "It stays."]), ["It rises.", "It falls.", "It stays."]);
}
// An emoji is cut whole: a family stays a family, and at most four emoji are kept.
{
  const em = (e: string) => {
    const v = normalizeReelScript(script({ beats: [...script().beats, beat("x", { type: "emoji", emoji: e, title: "", caption: "", motion: "pulse" })] })).beats[3].visual;
    return v.type === "emoji" ? v.emoji : "";
  };
  assert.equal(em("👨‍👩‍👧‍👦"), "👨‍👩‍👧‍👦");
  assert.equal(em("🌿🌱🌳🌲🍀"), "🌿🌱🌳🌲");
}
// Icons with four or five items keep them all: a list, or a flow when arrows join up to four.
{
  const items = (n: number) => ["Map", "Torch", "Water", "Rope", "Hat"].slice(0, n).map((label) => ({ icon: "check" as const, label, color: "" }));
  const s = normalizeReelScript(script({ beats: [...script().beats, beat("Map, torch, water, rope and a hat.", { type: "icons", arrow: false, items: items(5) }), beat("Map, then torch, then water, then rope.", { type: "icons", arrow: true, items: items(4) })] }));
  assert.deepEqual(labels(s.beats[3]), ["Map", "Torch", "Water", "Rope", "Hat"]);
  const flow = s.beats[4].visual;
  assert.deepEqual(flow.type === "flow" && flow.steps.map((st) => st.title), ["Map", "Torch", "Water", "Rope"]);
  const three = normalizeReelScript(script({ beats: [...script().beats, beat("x", { type: "icons", arrow: false, items: items(3) })] })).beats[3].visual;
  assert.equal(three.type, "icons");
}
// Facts drawn as steps: a flow naming three facts about one thing in one describing sentence becomes a list; real
// sequences (an order word, or no describing verb) keep their flow.
{
  const steps = (t: string[]): Beat["visual"] => ({ type: "flow", steps: t.map((title, i) => ({ icon: "check" as const, title, sub: i === 0 ? "light and strong" : "" })) });
  const facts = fix("A kite is a frame. It's light paper on a frame with a tail, and it's cheap.", steps(["PAPER", "TAIL", "CHEAP"]));
  assert.deepEqual(labels(facts), ["PAPER · Light and strong", "TAIL", "CHEAP"]);
  assert.equal(fix("It's paper, then a tail, then string.", steps(["PAPER", "TAIL", "STRING"])).visual.type, "flow");
  assert.equal(fix("Fold the paper, tie the tail and add the string.", steps(["FOLD", "TIE", "STRING"])).visual.type, "flow");
  assert.equal(fix("It's paper. The tail is long. The string is strong.", steps(["PAPER", "TAIL", "STRING"])).visual.type, "flow");
}
// A stored reel with a field an old writer left out is shown as it is, never a crash in the player.
{
  const odd = { type: "flow", steps: [{ icon: "check", sub: "no title" }, { icon: "check", title: "B", sub: "" }] } as unknown as Beat["visual"];
  assert.doesNotThrow(() => repairVisuals({ beats: [beat("A, then B.", odd), beat("x", { type: "compare", bad: { title: "X" }, good: { title: "Y", points: [] } } as unknown as Beat["visual"])] }));
}
// Reasoning tacked onto an option with an -ing clause goes (fresh reels); a list of -ing words stays.
{
  const opts = (o: string[]) => normalizeReelScript(script({ quiz: { question: "What lifts a kite?", options: o, answer: 0, explain: "*Wind.* It pushes up." } })).quiz.options;
  assert.deepEqual(opts(["Wind", "Gravity, pulling the kite down", "The tail"]), ["Wind", "Gravity", "The tail"]);
  assert.deepEqual(opts(["Swimming, cycling and running", "Rest", "Sleep"]), ["Swimming, cycling and running", "Rest", "Sleep"]);
}
// Every repair is idempotent on a whole script.
{
  twice(normalizeReelScript, script());
}
// A bubble that quotes words inside it keeps every mark (only one pair around the whole text goes).
{
  const b = fix("They meet.", { type: "people", title: "", people: [{ label: "TOURIST", pose: "think", face: "neutral", says: '"Ciao" means "hi"' }] });
  assert.equal(b.visual.type === "people" && b.visual.people[0].says, '"Ciao" means "hi"');
  const c = fix("She sighs.", { type: "people", title: "", people: [{ label: "SAM", pose: "think", face: "neutral", says: "‘It’s late’" }] });
  assert.equal(c.visual.type === "people" && c.visual.people[0].says, "It’s late");
}
// One-letter words in an accented label follow the lines: Slovak "v" and Spanish "y" go small, English "I" stays.
{
  const word = (say: string, w: string) => {
    const v = repairVisuals({ beats: [beat(say, { type: "bigword", word: w, sub: "", color: "primary" })] }).beats[0].visual;
    return v.type === "bigword" ? v.word : "";
  };
  assert.equal(word("Kométa letí v noci a svieti nad lesom.", "KOMÉTA V NOCI"), "Kométa v noci");
  assert.equal(word("Juan y Ana cantan una canción en la plaza.", "CANCIÓN Y PLAZA"), "Canción y plaza");
  assert.equal(word("I think the café in Lisbon is the best one in town.", "WHAT I ORDER IN LISBON"), "What I order in Lisbon");
}
// Prepositions ending in -ing ("including", "during") are part of the answer, not a gloss to cut.
{
  const opts = (o: string[]) => normalizeReelScript(script({ quiz: { question: "Which?", options: o, answer: 0, explain: "" } })).quiz.options;
  assert.deepEqual(opts(["Birds, including the owl", "Fish", "Frogs"]), ["Birds, including the owl", "Fish", "Frogs"]);
  assert.deepEqual(opts(["Open, during the day", "Shut", "Half open"]), ["Open, during the day", "Shut", "Half open"]);
  assert.deepEqual(opts(["Rain, following the wind", "Snow", "Hail"]), ["Rain", "Snow", "Hail"]);
}
// Four facts joined by arrows are still facts on a fresh reel: a list, never numbered steps.
{
  const items = ["DATE: 1802", "PLACE: HILL", "WIND: WEST", "HEIGHT: 40 M"].map((label) => ({ icon: "check" as const, label, color: "" }));
  const b = normalizeReelScript(script({ beats: [...script().beats, beat("The day it flew.", { type: "icons", arrow: true, items })] })).beats[3];
  assert.equal(b.visual.type, "list");
}
// A fresh chain that happens to be exactly 40 characters keeps its last term when the line says it; a stored chain
// cut there (re-normalized in the lab) still loses the fragment its line never says.
{
  const expr = "Torch + Kettles + Water + Snacks + Ropes";
  assert.equal(expr.length, 40);
  const chain = (say: string, e: string) => labels(normalizeReelScript(script({ beats: [...script().beats, beat(say, { type: "equation", label: "KIT", expr: e, note: "", ask: "" })] })).beats[3]);
  assert.deepEqual(chain("Pack a torch, kettles, water, snacks and ropes.", expr), ["Torch", "Kettles", "Water", "Snacks", "Ropes"]);
  assert.deepEqual(chain("Pack everything you need.", "Paddles + Goggles + Whistle + Map + Kett"), ["Paddles", "Goggles", "Whistle", "Map"]);
}
// Rows of symbols are not blank rows.
{
  const b = fix("Plus and minus.", list("SIGNS", ["+", "−", "Plus", "Minus"]));
  assert.deepEqual(labels(b), ["+", "−", "Plus", "Minus"]);
}
// A sentence that names phases or a cycle is a sequence: its flow keeps its steps.
{
  const steps = ["Bud", "Bloom", "Seed"].map((title) => ({ icon: "check" as const, title, sub: "" }));
  const b = fix("The flower has three phases: bud, bloom and seed.", { type: "flow", steps });
  assert.equal(b.visual.type, "flow");
}

console.log("normalizer checks passed");
