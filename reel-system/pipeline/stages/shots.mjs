// Stage 4: shots.json - every visual beat mapped to the word it lands on (rules/timing.md + rules/visuals.md).
import fs from "node:fs";
import { ask } from "../lib/claude.mjs";
import { writeJson, readJson } from "../lib/paths.mjs";
import { resolveShots, FPS } from "../lib/timeline.mjs";
import { POSES } from "../lib/layout.mjs";

const SCENE_TYPES = ["stat", "curve", "bars", "syllables", "portrait", "timeline", "kinetic", "split", "phone", "cta", "exploded"];
const CAMERAS = ["punch", "slide-left", "slide-right", "slide-up", "zoom-out", "none", "pan-left", "pan-right", "pan-up", "pan-down", "dolly-in", "dolly-out", "switch", "join"];

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["shots", "caption_icons", "caption_keys", "hook_payload_index", "mascot"],
  properties: {
    hook_payload_index: { type: "integer", description: "word index of the hook's payload word (number/claim)" },
    caption_keys: { type: "array", items: { type: "integer" }, description: "word indices of key words that get the blue selection box (key nouns, numbers, the hook payload); about one per caption group at most" },
    mascot: {
      type: "array",
      description: "Spool mascot pose cues (rules/visuals.md, rules/timing.md): one cue per cue word, in time order",
      items: {
        type: "object", additionalProperties: false, required: ["word_index", "word", "pose", "side"],
        properties: {
          word_index: { type: "integer" }, word: { type: "string" },
          pose: { type: "string", enum: POSES },
          side: { type: "string", enum: ["", "left", "right"], description: "\"\" keeps the current side" },
        },
      },
    },
    caption_icons: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["word_index", "icon"], properties: { word_index: { type: "integer" }, icon: { type: "string" } } },
    },
    shots: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "type", "word_index", "word", "line", "key", "camera", "sfx", "source", "props_json", "overlays_json", "focus", "mascot", "beats"],
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: SCENE_TYPES },
          word_index: { type: "integer" },
          word: { type: "string" },
          line: { type: "string" },
          key: { type: "boolean" },
          camera: { type: "string", enum: CAMERAS, description: "cuts: punch/slide-*/zoom-out/none; camera moves through one world: pan-*/dolly-*" },
          sfx: { type: "string", enum: ["", "whoosh", "pop", "click"] },
          source: { type: "string" },
          props_json: { type: "string", description: "the scene props as a JSON object string" },
          overlays_json: { type: "string", description: "JSON array string of overlays (pill / spec / verdict / rings / flow / glyph, see remotion/scenes/README.md), \"[]\" for none" },
          focus: { type: "array", items: { type: "integer" }, description: "[x, y] of the shot's focal point in canvas px, or [] if it is the stage centre" },
          mascot: { type: "boolean", description: "false hides the mascot during this shot" },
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
  const refsMd = fs.existsSync(P.refsMd) ? fs.readFileSync(P.refsMd, "utf8") : "";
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
- caption_keys: the key words (numbers, key nouns, the hook payload) that get the blue selection box; at most one per caption group. All other words build up white, then grey (rules/visuals.md).
- mascot: the Spool mascot cue track (rules/visuals.md "Mascot"): a pose on each cue word - count-N on spoken counts 1-5, stop on "no"/"don't"/"stop"/"zero", point toward the focal object when a new thing appears, thumbs-up on a win, facepalm on a mistake, shrug on a surprise, hands-together on "only", wave on the brand name. Roughly one cue per 1-3 s, never two within 0.25 s.
- camera: use pan-*/dolly-* camera moves between shots that continue one idea (rules/visuals.md "Camera"), and cuts where the subject changes; at least a third of the shot changes should be camera moves.
- Lists, steps and parts: give each item a running index (pill overlays or exploded-view parts with "index"), and the same item keeps the same number all video. A count promise in the hook ("three habits") suits the exploded scene.
- Verdicts: a verdict overlay (cross on the wrong way, check on the right way) lands on the word that judges.
- Processes that move something (blood, air, signals, money): show it moving with flow overlays along the real path, revealed on the words that describe each leg; colour by state when the state matters (flow kind "poor" / "rich").
- In-shot camera: on an exploded shot, cam:<x>,<y>,<z> beats push into the part being described (z 1.1-1.3) and pull back out for a total; one move per beat of the walkthrough, never more often than every 1.5 s. Give overlay and label positions in the shot's world (they go through the view) and check that they land inside the safe area at each view.
- overlays_json: keep every overlay inside x 80-1000, y 250-1520, out of x > 940 below y 1000, and out of the mascot's corner (x < 330, y > 1540 with the default left side).
- props_json is a JSON object string with the scene props (all on-screen text in props must be spelled exactly and must not repeat the caption word for word).
${refsMd ? `\n<reference_notes file="refs.md">\n${refsMd}\n</reference_notes>\nDraw every real subject to these reference notes (orientation, parts and where they sit, proportions, colours) and point labels at the right parts; never from memory.\n` : ""}${feedback ? `\nFix these problems from the last QA round:\n${feedback}\n` : ""}`;
  const { json } = await ask({ user, schema: SCHEMA, effort: "high", label: "shots" });
  const file = {
    hook_payload_index: json.hook_payload_index,
    caption_icons: Object.fromEntries(json.caption_icons.map((c) => [String(c.word_index), c.icon])),
    caption_keys: json.caption_keys,
    mascot: json.mascot.map((c) => ({ word_index: c.word_index, word: c.word, pose: c.pose, ...(c.side ? { side: c.side } : {}) })),
    shots: json.shots.map((s) => {
      let props = {}, overlays = [];
      try { props = JSON.parse(s.props_json || "{}"); } catch { console.warn(`  shot ${s.id}: props_json did not parse; using {}`); }
      try { overlays = JSON.parse(s.overlays_json || "[]"); } catch { console.warn(`  shot ${s.id}: overlays_json did not parse; using []`); }
      const { props_json, overlays_json, focus, mascot, ...rest } = s;
      const beats = s.beats.map((b) => ({ ...b, sfx: b.sfx || undefined }));
      return {
        ...rest, sfx: s.sfx || undefined, props, beats,
        ...(Array.isArray(overlays) && overlays.length ? { overlays } : {}),
        ...(focus?.length === 2 ? { focus } : {}),
        ...(mascot === false ? { mascot: false } : {}),
      };
    }),
  };
  const { shots: resolved, problems } = resolveShots(file, words, FPS);
  if (problems.length) console.warn("  shot list problems:\n   - " + problems.join("\n   - "));
  resolved.shots.forEach((s) => { if (s.props) delete s.props.worldDef; }); // the renderer inlines worlds itself
  writeJson(P.shots, resolved);
  return resolved;
}
