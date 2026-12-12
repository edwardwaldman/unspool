// Stage 4: shots.json - every visual beat mapped to the word it lands on (rules/timing.md + rules/visuals.md).
import fs from "node:fs";
import { ask } from "../lib/claude.mjs";
import { writeJson, readJson } from "../lib/paths.mjs";
import { resolveShots, FPS } from "../lib/timeline.mjs";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["shots", "caption_icons", "hook_payload_index"],
  properties: {
    hook_payload_index: { type: "integer", description: "word index of the hook's payload word (number/claim)" },
    caption_icons: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["word_index", "icon"], properties: { word_index: { type: "integer" }, icon: { type: "string" } } },
    },
    shots: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "type", "word_index", "word", "line", "key", "camera", "sfx", "source", "props_json", "beats"],
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: ["stat", "curve", "bars", "syllables", "portrait", "timeline", "kinetic", "split", "phone", "cta"] },
          word_index: { type: "integer" },
          word: { type: "string" },
          line: { type: "string" },
          key: { type: "boolean" },
          camera: { type: "string", enum: ["punch", "slide-left", "slide-right", "slide-up", "zoom-out", "none"] },
          sfx: { type: "string", enum: ["", "whoosh", "pop", "click"] },
          source: { type: "string" },
          props_json: { type: "string", description: "the scene props as a JSON object string" },
          beats: {
            type: "array",
            items: {
              type: "object", additionalProperties: false, required: ["word_index", "word", "action", "punch", "sfx"],
              properties: {
                word_index: { type: "integer" }, word: { type: "string" }, action: { type: "string" },
                punch: { type: "boolean" }, sfx: { type: "string", enum: ["", "whoosh", "pop", "click"] },
              },
            },
          },
        },
      },
    },
  },
};

export async function shots(P, { feedback = "" } = {}) {
  const words = readJson(P.words);
  const md = fs.readFileSync(P.script, "utf8");
  const list = words.map((w, i) => `${i}\t${w.word}\t${w.start.toFixed(2)}`).join("\n");
  const user = `<script>\n${md}\n</script>

<words>
index\tword\tstart_s
${list}
</words>

Build the shot list for this voiceover following rules/timing.md and rules/visuals.md, using only the scene types in remotion/scenes/README.md.
- One shot per spoken line is the default; shot.word_index = the line's first word (or first content word within 0.3 s).
- 1-3 beats per shot on key words (numbers, key nouns). A visual change at least every 1.5 s, never more than 3.0 s; a beat before 0.5 s; no two beats closer than 0.25 s.
- The first shot must show the hook payload on frame 0 (rules/hook.md). The last line's shot should lead back to the first frame's image (loop).
- word must equal words[word_index].word exactly.
- SFX on major changes only (rules/sound.md): at most one per 1.5 s.
- Mark key lines (hook, biggest number, twist) with key=true.
- Footnote source tags: short ("Ebbinghaus, 1885"), only on shots that show a claim; "" otherwise.
- caption_icons: 3-6 key nouns that get a small icon before them in the captions.
- props_json is a JSON object string with the scene props (all on-screen text in props must be spelled exactly and must not repeat the caption word for word).
${feedback ? `\nFix these problems from the last QA round:\n${feedback}\n` : ""}`;
  const { json } = await ask({ user, schema: SCHEMA, effort: "high", label: "shots" });
  const file = {
    hook_payload_index: json.hook_payload_index,
    caption_icons: Object.fromEntries(json.caption_icons.map((c) => [String(c.word_index), c.icon])),
    shots: json.shots.map((s) => {
      let props = {};
      try { props = JSON.parse(s.props_json || "{}"); } catch { console.warn(`  shot ${s.id}: props_json did not parse; using {}`); }
      const { props_json, ...rest } = s;
      const beats = s.beats.map((b) => ({ ...b, sfx: b.sfx || undefined }));
      return { ...rest, sfx: s.sfx || undefined, props, beats };
    }),
  };
  const { shots: resolved, problems } = resolveShots(file, words, FPS);
  if (problems.length) console.warn("  shot list problems:\n   - " + problems.join("\n   - "));
  writeJson(P.shots, resolved);
  return resolved;
}
