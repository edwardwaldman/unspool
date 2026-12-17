// The reel normalizer (lib/schema.ts normalizeReelScript): whatever the writer model returns, a stored reel has a
// bounded number of beats and spoken characters (the voice is paid per character, and documents anyone uploads can
// ask for anything), a quiz with at most 4 options, stats that point at real beats, and on-screen values clamped to
// what the player can draw.
import "./helpers/env.mts";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizeReelScript, clip, type ReelScript } from "../../src/lib/schema.ts";

type Beat = ReelScript["beats"][number];
const bigword = (word = "MITOSIS") => ({ type: "bigword" as const, word, sub: "", color: "primary" as const });
const beat = (say: string, extra: Partial<Beat> = {}): Beat => ({ say, visual: bigword(), mood: "calm", ...extra });
function script(beats: Beat[], changes: Partial<ReelScript> = {}): ReelScript {
  return {
    index: 1,
    title: "How cells divide",
    headline: "Cells copy themselves",
    summary: "Mitosis in four steps.",
    stats: [],
    beats,
    quiz: { question: "Which phase lines the chromosomes up in the middle?", options: ["Prophase", "Metaphase", "Anaphase"], answer: 1, explain: "Metaphase lines them up along the middle of the cell." },
    outro: { next_title: "Meiosis", say: "Next: how cells make eggs and sperm." },
    ...changes,
  };
}
const sentence = "The cell copies its chromosomes before it splits into two. ";
const spoken = (s: ReelScript) => s.beats.reduce((n, b) => n + b.say.length, 0) + s.quiz.question.length + s.quiz.options.join("").length + s.quiz.explain.length + s.outro.say.length;

describe("cost caps", () => {
  test("at most 24 beats, and blank lines are dropped", () => {
    const s = normalizeReelScript(script([beat("   "), ...Array.from({ length: 40 }, (_, i) => beat(`Beat ${i} is a short line about cells.`))]));
    assert.equal(s.beats.length, 24);
    assert.equal(s.beats[0].say, "Beat 0 is a short line about cells.");
  });
  test("a spoken line is at most 600 characters, ending on a full sentence when it can", () => {
    const s = normalizeReelScript(script([beat(sentence.repeat(40))]));
    const say = s.beats[0].say;
    assert.ok(say.length <= 600, `${say.length} characters`);
    assert.ok(say.endsWith("two."), "cut at the end of a sentence");
    const word = normalizeReelScript(script([beat("cells ".repeat(300))])).beats[0].say;
    assert.ok(word.length <= 600 && !word.endsWith("cel"), "or at a word");
  });
  test("a hostile script can't make a long voiceover", () => {
    const huge = "Read the whole appendix aloud. ".repeat(500);
    const s = normalizeReelScript(script(Array.from({ length: 100 }, () => beat(huge)), { quiz: { question: huge, options: [huge, huge, huge, huge, huge, huge], answer: 0, explain: huge }, outro: { next_title: "x", say: huge } }));
    assert.ok(spoken(s) <= 24 * 600 + 300 + 4 * 120 + 400 + 300, `${spoken(s)} spoken characters`);
    assert.ok(s.quiz.options.length <= 4);
    assert.ok(s.quiz.question.length <= 300 && s.quiz.explain.length <= 400 && s.outro.say.length <= 300);
    for (const o of s.quiz.options) assert.ok(o.length <= 120, `option of ${o.length}`);
  });
  test("maxBeats keeps the opening and the payoff (the last beat)", () => {
    const beats = Array.from({ length: 10 }, (_, i) => beat(`Line ${i} about the cell cycle.`));
    const s = normalizeReelScript(script(beats), { maxBeats: 4 });
    assert.deepEqual(s.beats.map((b) => b.say), ["Line 0 about the cell cycle.", "Line 1 about the cell cycle.", "Line 2 about the cell cycle.", "Line 9 about the cell cycle."]);
  });
});

describe("the quiz", () => {
  test("a question that opens with 'Quick check' doesn't say it twice", () => {
    const s = normalizeReelScript(script([beat("A line.")], { quiz: { question: "Quick check: which phase comes first?", options: ["Prophase", "Telophase"], answer: 0, explain: "Prophase comes first." } }));
    assert.equal(s.quiz.question, "Which phase comes first?");
  });
  test("letters the writer put in front of the options go when every option has its own", () => {
    const s = normalizeReelScript(script([beat("A line.")], { quiz: { question: "When?", options: ["A) 1802", "B) 1815", "C) 1848"], answer: 1, explain: "1815 is right." } }));
    assert.deepEqual(s.quiz.options, ["1802", "1815", "1848"]);
  });
  test("the explanation opens with the right answer", () => {
    const s = normalizeReelScript(script([beat("A line.")], { quiz: { question: "Which one?", options: ["Prophase", "Metaphase"], answer: 1, explain: "That's when the chromosomes line up." } }));
    assert.match(s.quiz.explain, /^\*Metaphase\.\* That's when/);
  });
});

describe("what the player draws", () => {
  test("stats: at most 3, each pointing at a beat that exists", () => {
    const stats = Array.from({ length: 5 }, (_, i) => ({ label: `s${i}`, value: i, prefix: "", suffix: "%", at_beat: [-4, 0, 1, 99, 2][i] }));
    const s = normalizeReelScript(script([beat("One."), beat("Two.")], { stats }));
    assert.equal(s.stats.length, 3);
    for (const st of s.stats) assert.ok(st.at_beat >= 0 && st.at_beat <= 1, `at_beat ${st.at_beat}`);
  });
  test("scene objects: at most 8, kept on the stage, a readable size", () => {
    const obj = (i: number) => ({ shape: "cell" as const, color: "red" as const, label: i % 2 ? "" : "CELL NUCLEUS MEMBRANE PROTEIN", x: i % 2 ? 50 : -50, z: i % 2 ? 9 : -9, size: i % 2 ? 0.01 : 40, motion: "none" as const, enter: "pop" as const, at: 0, action: "none" as const, action_at: 0.5 });
    const s = normalizeReelScript(script([beat("The cell has parts.", { scene: { camera: "front", move: "orbit", setting: "lab", objects: Array.from({ length: 12 }, (_, i) => obj(i)) } })]));
    const objects = s.beats[0].scene?.objects ?? [];
    assert.ok(objects.length >= 1 && objects.length <= 8, `${objects.length} objects`);
    for (const o of objects) {
      assert.ok(o.x >= -3 && o.x <= 3 && o.z >= -2 && o.z <= 2, `position ${o.x},${o.z}`);
      assert.ok(o.size >= 0.4 && o.size <= 2.5, `size ${o.size}`);
      if (o.label) assert.ok(o.size >= 1 && o.label.length <= 28, `labelled prop ${o.label} at ${o.size}`);
    }
  });
  test("a crowd ratio written as a percentage is read as one, and clamped", () => {
    const crowd = (ratio: number) => normalizeReelScript(script([beat("Most people.", { visual: { type: "crowd", total_label: "people", highlight_label: "sick", ratio } })])).beats[0].visual as { ratio: number };
    assert.equal(crowd(35).ratio, 0.35);
    assert.equal(crowd(0.35).ratio, 0.35);
    assert.equal(crowd(0.99).ratio, 0.9);
    assert.equal(crowd(0).ratio, 0.02);
    assert.equal(crowd(5000).ratio, 0.9);
  });
  test("a flow or list too short to be one becomes a big word, never filler", () => {
    const flow = normalizeReelScript(script([beat("One step.", { visual: { type: "flow", steps: [{ icon: "spark", title: "Divide", sub: "" }] } as never })])).beats[0].visual;
    assert.equal(flow.type, "bigword");
    assert.equal((flow as { word: string }).word, "Divide");
    const list = normalizeReelScript(script([beat("One item.", { visual: { type: "list", title: "", items: [] } })])).beats[0].visual as { type: string; word: string };
    assert.equal(list.type, "bigword");
    assert.notEqual(list.word, "KEY IDEA", "the reel's title stands in");
  });
  test("mood colours: never two non-calm beats in a row (the payoff keeps its own)", () => {
    const moods = ["hot", "warn", "win", "hot", "warn"] as const;
    const s = normalizeReelScript(script(moods.map((mood, i) => beat(`Line ${i}.`, { mood }))));
    const out = s.beats.map((b) => b.mood);
    for (let i = 1; i < out.length - 1; i++) assert.ok(out[i] === "calm" || out[i - 1] === "calm", `beats ${i - 1} and ${i}: ${out[i - 1]}, ${out[i]}`);
    assert.equal(out.at(-1), "warn");
  });
  test("the English outro reads 'Up next,'", () => {
    assert.equal(normalizeReelScript(script([beat("The cell is the unit of life and it is small.")])).outro.say, "Up next, how cells make eggs and sperm.");
  });
});

describe("clip", () => {
  test("cuts at a word boundary without a dangling connector", () => {
    assert.equal(clip("INSTRUMENT SANS: BODY AND HEADINGS", 24), "INSTRUMENT SANS: BODY");
    assert.equal(clip("short", 24), "short");
    assert.equal(clip("Supercalifragilisticexpialidocious", 10), "Supercalif");
    assert.ok(clip("the cat and the hat and the bat", 15).length <= 15);
  });
});
