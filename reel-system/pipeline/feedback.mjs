// Part 4: feedback loop. ./make-reel --feedback "hook is weak" [--slug <slug>]
// Maps the note to the rules file(s) it belongs to, edits them so the fix sticks for every future video,
// logs it in rules/changelog.md, then re-runs the affected stages of the reel.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { RULES, ROOT, latestOutput, OUTPUT } from "./lib/paths.mjs";
import { hasClaude, ask } from "./lib/claude.mjs";

const FILES = ["hook.md", "script.md", "timing.md", "visuals.md", "sound.md", "qa.md", "style-default.json"];
// stage to re-run from, per file (a script change needs a new voice take, which costs credits)
const RERUN = { "hook.md": "script", "script.md": "script", "timing.md": "shots", "visuals.md": "shots", "style-default.json": "render", "sound.md": "mix", "qa.md": "qa" };

// Fallback routing when no API key is available (or to sanity-check Claude's choice).
export function route(note) {
  const n = note.toLowerCase();
  const hits = [];
  if (/hook|first (line|frame|second)|opening|intro/.test(n)) hits.push("hook.md");
  if (/script|wordy|boring|cta|ending|loop|claim|fact|source|sentence/.test(n)) hits.push("script.md");
  if (/slow|fast|pace|pacing|middle|drag|static|timing|sync|late|early/.test(n)) hits.push("timing.md");
  if (/caption|font|text|color|colour|small|big|size|safe|clutter|icon|label|visual|look|style|mascot|spool|pose|camera|pill|callout|index|tick|cross|flow|arrow|zoom/.test(n)) hits.push("visuals.md", "style-default.json");
  if (/music|sound|sfx|whoosh|loud|quiet|voice|duck/.test(n)) hits.push("sound.md");
  return [...new Set(hits)].length ? [...new Set(hits)] : ["visuals.md"];
}

const SCHEMA = {
  type: "object", additionalProperties: false, required: ["edits", "changelog", "rerun_from"],
  properties: {
    edits: { type: "array", items: { type: "object", additionalProperties: false, required: ["file", "content"],
      properties: { file: { type: "string", enum: FILES }, content: { type: "string", description: "the complete new file content" } } } },
    changelog: { type: "string", description: "2-4 bullet lines: what changed in which file and why" },
    rerun_from: { type: "string", enum: ["script", "shots", "render", "mix", "qa"] },
  },
};

export async function feedback(o) {
  const note = o.feedback;
  const dir = o.slug ? path.join(OUTPUT, o.slug) : latestOutput();
  const files = route(note);
  if (!hasClaude()) {
    console.log(`feedback: "${note}"\n  belongs in: ${files.map((f) => "rules/" + f).join(", ")}`);
    console.log("  Editing rules automatically needs ANTHROPIC_API_KEY. In Claude Code, say the note and ask it to update those files,");
    console.log("  add an entry to rules/changelog.md, and re-run: ./make-reel --slug " + (dir ? path.basename(dir) : "<slug>") + ` --from ${RERUN[files[0]]}`);
    process.exitCode = 2;
    return;
  }
  const current = FILES.map((f) => `<file name="${f}">\n${fs.readFileSync(path.join(RULES, f), "utf8")}\n</file>`).join("\n");
  const user = `The owner watched a render and said: "${note}"

Current rules files:
${current}

Update the rules so this fix applies to every future video. Change the smallest set of files that fixes it (the system's best guess is ${files.join(", ")}), make the rule concrete and checkable (numbers, not adjectives), and keep everything else unchanged. Return each changed file's complete new content, a changelog entry, and the earliest stage that must re-run for the current reel to pick up the change (script if spoken words change, shots if shot timing/choices change, render for style-only changes, mix for sound).`;
  const { json } = await ask({ user, schema: SCHEMA, effort: "high", label: "feedback" });
  for (const e of json.edits) {
    if (e.file.endsWith(".json")) JSON.parse(e.content); // never write a broken style file
    fs.writeFileSync(path.join(RULES, e.file), e.content.endsWith("\n") ? e.content : e.content + "\n");
    console.log(`  updated rules/${e.file}`);
  }
  const log = path.join(RULES, "changelog.md");
  const today = new Date().toISOString().slice(0, 10);
  const md = fs.readFileSync(log, "utf8");
  const entry = `## ${today} - ${json.edits.map((e) => e.file).join(", ")}\nFeedback: "${note}"\n${json.changelog.trim()}\n\n`;
  const at = md.indexOf("\n## ");
  fs.writeFileSync(log, at >= 0 ? md.slice(0, at + 1) + entry + md.slice(at + 1) : md + "\n" + entry);
  console.log(`  logged in rules/changelog.md; re-running from "${json.rerun_from}"`);
  if (!dir) { console.log("  no reel in output/ to re-render"); return; }
  const args = ["pipeline/make-reel.mjs", "--slug", path.basename(dir), "--from", json.rerun_from];
  if (json.rerun_from === "script") {
    console.log("  NOTE: a script change needs a new voice take (costs credits). Re-running script only; review script.md, then run with --from voice --regen-voice.");
    spawnSync(process.execPath, [...args, "--only", "script"], { cwd: ROOT, stdio: "inherit" });
    return;
  }
  spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" });
}
