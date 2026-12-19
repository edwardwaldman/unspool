#!/usr/bin/env node
// ./make-reel "topic here" [options]
// Stages, in order, each writing into output/<slug>/:
//   research -> research.md        refs -> refs.md + refs/ (reference images)        script -> script.md          voice -> voice.mp3 + words.json
//   shots    -> shots.json         render -> render/video.mp4   mix -> final.mp4        qa -> frames/ + qa-report.md
// A stage is skipped when its output already exists (resume), so a person or Claude Code can write research.md,
// script.md or shots.json by hand and run the rest. --from <stage> forces that stage and everything after it
// (except voice, which is only ever re-generated with --regen-voice).
import fs from "node:fs";
import path from "node:path";
import { OUTPUT, ROOT, slugify, outPaths, ensureDir, exists, latestOutput, readJson } from "./lib/paths.mjs";
import { hasClaude } from "./lib/claude.mjs";

const STAGES = ["research", "refs", "script", "voice", "shots", "render", "mix", "qa"];

function parseArgs(argv) {
  const o = { subjects: [], topic: null, from: null, only: null, regenVoice: false, music: null, slug: null, style: null, vision: null, maxRounds: 4, feedback: null, fixed: "", round: 1 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === "--from") o.from = next();
    else if (a === "--only") o.only = next();
    else if (a === "--subject") o.subjects.push(next());
    else if (a === "--regen-voice") o.regenVoice = true;
    else if (a === "--no-refs") o.noRefs = true;
    else if (a === "--music") o.music = next();
    else if (a === "--slug") o.slug = next();
    else if (a === "--style") o.style = next();
    else if (a === "--vision") o.vision = true;
    else if (a === "--no-vision") o.vision = false;
    else if (a === "--rounds") o.maxRounds = Number(next());
    else if (a === "--feedback") o.feedback = next();
    else if (a === "--fixed") o.fixed = next();
    else if (a === "--round") o.round = Number(next());
    else if (a === "-h" || a === "--help") o.help = true;
    else if (!o.topic) o.topic = a;
    else throw new Error(`unexpected argument: ${a}`);
  }
  for (const s of [o.from, o.only]) if (s && !STAGES.includes(s)) throw new Error(`unknown stage "${s}" (stages: ${STAGES.join(", ")})`);
  return o;
}

const HELP = `usage: ./make-reel "topic" [--from <stage>] [--only <stage>] [--slug <slug>] [--music <file>] [--style <style.json>]
                    [--subject "thing to draw"]... [--no-refs] [--regen-voice] [--vision|--no-vision] [--rounds N (default 4: first render + 3 fixes)] [--round N --fixed "what changed"]
       ./make-reel --feedback "captions too small" [--slug <slug>]     (update the rules, log it, re-render)
stages: ${STAGES.join(" -> ")}`;

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help || (!o.topic && !o.slug && !o.feedback)) { console.log(HELP); return; }
  if (o.feedback) { const { feedback } = await import("./feedback.mjs"); return feedback(o); }

  const dir = path.join(OUTPUT, o.slug || slugify(o.topic));
  ensureDir(dir);
  const P = outPaths(dir);
  if (o.topic) fs.writeFileSync(P.topic, o.topic + "\n");
  const topic = o.topic || (exists(P.topic) ? fs.readFileSync(P.topic, "utf8").trim() : path.basename(dir));
  const fromIdx = o.from ? STAGES.indexOf(o.from) : 99;
  const output = { research: P.research, refs: P.refsMd, script: P.script, voice: P.voice, shots: P.shots, render: P.video, mix: P.final, qa: null };
  const shouldRun = (s) => {
    if (o.only) return s === o.only;
    const i = STAGES.indexOf(s);
    if (s === "voice") return !exists(P.voice) || o.regenVoice; // never re-buy a take implicitly
    if (i >= fromIdx) return true;
    return !output[s] || !exists(output[s]);
  };
  const needClaude = (s) => {
    if (!hasClaude()) throw new Error(`stage "${s}" calls the Claude API: set ANTHROPIC_API_KEY (environment or reel-system/.env), or write ${path.relative(ROOT, output[s])} by hand and run with --from ${STAGES[STAGES.indexOf(s) + 1]}`);
  };
  console.log(`reel: "${topic}" -> ${path.relative(ROOT, dir)}`);
  const vision = o.vision ?? hasClaude();
  const kept = (n, s, what) => console.log(`[${n}/8] ${s}: ` + (o.only && o.only !== s ? `skipped (--only ${o.only})` : `using existing ${what}`));

  if (shouldRun("research")) { needClaude("research"); console.log("[1/8] research"); const { research } = await import("./stages/research.mjs"); await research(topic, P); }
  else kept(1, "research", "research.md");
  if (shouldRun("refs")) { console.log("[2/8] refs (reference images)"); const { refs } = await import("./stages/refs.mjs"); await refs(topic, P, { subjects: o.subjects }); }
  else kept(2, "refs", "refs.md");
  if (shouldRun("script")) { needClaude("script"); console.log("[3/8] script"); const { script } = await import("./stages/script.mjs"); await script(topic, P); }
  else kept(3, "script", "script.md");
  if (shouldRun("voice")) { console.log("[4/8] voice"); const { voice } = await import("./stages/voice.mjs"); await voice(P, { regen: o.regenVoice }); }
  else { kept(4, "voice", "voice.mp3 + words.json"); if (o.from && fromIdx <= STAGES.indexOf("voice")) console.log("  (pass --regen-voice to buy a new take)"); }
  // a new take invalidates the shot list (word indices/times change)
  const voiceNewer = exists(P.shots) && exists(P.words) && fs.statSync(P.words).mtimeMs > fs.statSync(P.shots).mtimeMs;
  if (shouldRun("shots") || (voiceNewer && o.only !== "render")) {
    if (voiceNewer && !shouldRun("shots")) console.log("  words.json is newer than shots.json: rebuilding the shot list");
    // rules/visuals.md "Always look it up": no shot list without filled-in reference notes (owner, 2026-12-13)
    const { refsReady } = await import("./stages/refs.mjs");
    const rr = refsReady(P);
    if (!rr.ok && !o.noRefs) throw new Error(`refs first: ${rr.why}. Run ./make-reel --slug ${path.basename(dir)} --only refs, look at the sheets and fill in refs.md (or pass --no-refs for a video that draws nothing real)`);
    needClaude("shots"); console.log("[5/8] shots"); const { shots } = await import("./stages/shots.mjs"); await shots(P);
  } else kept(5, "shots", "shots.json");

  if (o.only && !["render", "mix", "qa"].includes(o.only)) return;
  const { render } = await import("./stages/render.mjs");
  const { mix } = await import("./stages/mix.mjs");
  const { qa } = await import("./qa.mjs");
  let fixed = o.fixed;
  for (let round = o.round; round < o.round + o.maxRounds; round++) {
    if (round > o.round || shouldRun("render")) { console.log(`[6/8] render (round ${round})`); await render(P, { stylePath: o.style }); }
    else console.log("[6/8] render: using existing render/video.mp4");
    if (round > o.round || shouldRun("mix") || shouldRun("render")) { console.log("[7/8] mix + mux"); await mix(P, { music: o.music }); }
    console.log(`[8/8] qa (round ${round})`);
    const r = await qa(dir, { vision, round, fixed, stylePath: o.style });
    console.log(`  QA: ${r.entry.result}`);
    if (!r.fail) {
      if (r.visualPending) console.log("  visual review pending: look at frames/ (or run with --vision and ANTHROPIC_API_KEY), then write visual-review.md and re-run: node pipeline/qa.mjs " + path.relative(ROOT, dir));
      break;
    }
    if (round === o.round + o.maxRounds - 1) { console.log(`  still failing after ${round} round(s): see ${path.relative(ROOT, P.qa)}`); process.exitCode = 1; break; }
    if (!hasClaude()) { console.log(`  QA failed; automatic fixes need ANTHROPIC_API_KEY. Fix shots.json (or the rules) and run: ./make-reel --slug ${path.basename(dir)} --from render`); process.exitCode = 1; break; }
    console.log("  QA failed: revising the shot list from the QA report and re-rendering");
    const { shots } = await import("./stages/shots.mjs");
    const qj = readJson(P.qaJson);
    const vis = fs.existsSync(P.visualNotes) ? fs.readFileSync(P.visualNotes, "utf8") : "";
    const fb = [...r.entry.fails, ...Object.entries(qj.pixels).filter(([, p]) => p.level !== "PASS").map(([f, p]) => `${f}: ${p.issues.join("; ")}`), vis].join("\n");
    await shots(P, { feedback: fb });
    fixed = `shot list revised from round ${round} QA: ${r.entry.fails.slice(0, 3).join("; ")}`;
  }
  console.log(`done: ${path.relative(ROOT, P.final)}  |  report: ${path.relative(ROOT, P.qa)}`);
}

main().catch((e) => {
  console.error(`\nmake-reel failed: ${e.message}`);
  process.exit(1);
});
