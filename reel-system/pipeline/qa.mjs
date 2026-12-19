#!/usr/bin/env node
// QA pass (rules/qa.md). Runs inside make-reel after every render, and standalone:
//   node pipeline/qa.mjs output/<slug> [--vision] [--round N] [--fixed "what changed since last round"] [--no-stills]
// - extracts stills (0.0, 0.5, 1.0, every visual change +5 frames, last frame) + contact sheets into frames/
// - pixel checks (text in safe zones, blank stage, edge cut-off), timing check, audio levels, file format
// - visual review: --vision sends the stills to Claude with rules/qa.md (needs ANTHROPIC_API_KEY);
//   otherwise a hand-written visual-review.md in the output folder is used (lines "- <still>.png: PASS|FAIL - note")
// Writes qa-report.md + qa.json. Exit code 1 if any must-check fails.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { outPaths, readJson, writeJson, ensureDir, RULES, loadStyle } from "./lib/paths.mjs";
import { ffmpeg, probe, loudness, run } from "./lib/proc.mjs";
import { FPS } from "./lib/timeline.mjs";
import { timingCheck, timingMarkdown } from "./timing-check.mjs";
import { hasClaude, ask, imageBlock } from "./lib/claude.mjs";
import { mascotBox } from "./lib/layout.mjs";

const W = 1080, H = 1920, TOP = 250, BOTTOM = 1920 - 400;

function stillsPlan(t, totalFrames) {
  const stage = t.events.filter((e) => e.kind !== "mascot");
  const want = [
    { frame: 0, tag: "start" },
    { frame: 15, tag: "0.5s" },
    { frame: 30, tag: "1.0s" },
    ...stage.map((e) => ({ frame: e.frame + 5, tag: `${e.kind}-${e.id}-${e.label.replace(/[^a-z0-9]+/gi, "")}`.slice(0, 40) })),
    { frame: totalFrames - 1, tag: "last" },
  ];
  // mascot pose changes get a still too (8 frames in, once the pose has landed), unless another still is that close
  for (const e of t.events.filter((x) => x.kind === "mascot")) {
    const fr = e.frame + 8;
    if (!want.some((w) => Math.abs(w.frame - fr) <= 6)) want.push({ frame: fr, tag: `mascot-${e.id}-${e.label.replace(/[^a-z0-9]+/gi, "")}`.slice(0, 40) });
  }
  want.forEach((s) => { s.frame = Math.min(totalFrames - 1, Math.max(0, s.frame)); });
  const seen = new Map();
  for (const s of want.sort((a, b) => a.frame - b.frame)) if (!seen.has(s.frame)) seen.set(s.frame, s);
  return [...seen.values()].sort((a, b) => a.frame - b.frame).map((s, i) => ({
    ...s, file: `${String(i).padStart(2, "0")}_t${(s.frame / FPS).toFixed(2)}_${s.tag}.png`,
  }));
}

function extractStills(video, dir, plan) {
  ensureDir(dir);
  for (const f of fs.readdirSync(dir)) if (/\.(png|jpg)$/.test(f)) fs.unlinkSync(path.join(dir, f));
  const sel = plan.map((s) => `eq(n\\,${s.frame})`).join("+");
  const tmp = path.join(dir, "_tmp_%03d.png");
  ffmpeg(["-i", video, "-vf", `select='${sel}'`, "-fps_mode", "passthrough", tmp]);
  plan.forEach((s, i) => fs.renameSync(path.join(dir, `_tmp_${String(i + 1).padStart(3, "0")}.png`), path.join(dir, s.file)));
  // contact sheets: 4x2 cells per sheet, safe-zone guides drawn in red
  const per = 8;
  for (let k = 0; k * per < plan.length; k++) {
    const part = plan.slice(k * per, (k + 1) * per);
    const args = [];
    part.forEach((s) => args.push("-i", path.join(dir, s.file)));
    const cells = part.map((_, i) =>
      `[${i}:v]drawbox=x=0:y=${TOP - 2}:w=iw:h=4:color=red@0.8:t=fill,drawbox=x=0:y=${BOTTOM - 2}:w=iw:h=4:color=red@0.8:t=fill,scale=360:640[c${i}]`).join(";");
    const pad = per - part.length;
    let extra = "";
    for (let i = 0; i < pad; i++) extra += `;color=c=black:s=360x640:d=1[p${i}]`;
    const inputsLbl = part.map((_, i) => `[c${i}]`).join("") + Array.from({ length: pad }, (_, i) => `[p${i}]`).join("");
    const layout = Array.from({ length: per }, (_, i) => `${(i % 4) * 360}_${Math.floor(i / 4) * 640}`).join("|");
    ffmpeg([...args, "-filter_complex", `${cells}${extra};${inputsLbl}xstack=inputs=${per}:layout=${layout}[o]`, "-map", "[o]", "-frames:v", "1",
      path.join(dir, `contact-sheet-${k + 1}.png`)]);
  }
}

// zones: the mascot's reach box is allowed in the bottom band (it is not text); the right-hand Instagram column
// (x >= 1080 - igColumn.width, y >= igColumn.top) must stay clear of text and graphics.
// photo: the still is a photographic scene (style qa.photoTypes, default the desk): paper, notes and lamp glow are bright
// by design there, so bright pixels in the safe zones, at the edges and in the IG column are reported as a note for the
// visual review (which checks the text itself), not as a failure. A shot can also set "photo": true (full-height 3D macro
// beats, rules/visuals.md "Real 3D for objects": the rendered picture runs through the bottom band; text stays out by design).
function pixelChecks(file, zones = {}, photo = false) {
  const r = run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "gray", "-"], { binary: true });
  const px = r.stdout;
  const m = zones.mascot || [];
  const inMascot = (x, y) => m.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  const igX = zones.igX ?? W, igY = zones.igY ?? H;
  let top = 0, bottom = 0, edge = 0, stage = 0, sum = 0, sum2 = 0, ig = 0;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const v = px[row + x];
      sum += v; sum2 += v * v;
      if (v > 190) {
        if (y < TOP) top++;
        else if (y >= BOTTOM) { if (!inMascot(x, y)) bottom++; }
        else if (x < 12 || x >= W - 12) edge++;
        if (x >= igX && y >= igY && y < BOTTOM) ig++;
      }
      if (y >= 520 && y < 1440 && v > 120) stage++;
    }
  }
  const n = W * H, mean = sum / n, sd = Math.sqrt(sum2 / n - mean * mean);
  const issues = [];
  let level = "PASS";
  const bump = (l) => { if (l === "FAIL" || (l === "WARN" && level === "PASS")) level = l; };
  if (photo) {
    if (top > 100 || bottom > 100 || edge > 60 || ig > 150) issues.push(`photographic scene: bright props in the safe zones / edges / IG column (top ${top}, bottom ${bottom}, edge ${edge}, ig ${ig}); text checked by eye`);
    if (sd < 4) { bump("FAIL"); issues.push(`near-uniform frame (sd ${sd.toFixed(1)}): blank`); }
    return { level, issues, top, bottom, edge, stage, ig, sd: +sd.toFixed(1), photo: true };
  }
  if (top > 400 || bottom > 400) { bump("FAIL"); issues.push(`bright text-like pixels in safe zone (top ${top}, bottom ${bottom})`); }
  else if (top > 100 || bottom > 100) { bump("WARN"); issues.push(`some bright pixels in safe zone (top ${top}, bottom ${bottom})`); }
  if (edge > 60) { bump("WARN"); issues.push(`bright pixels at the left/right edge (${edge}): possible cut-off`); }
  if (ig > 150) { bump("WARN"); issues.push(`bright pixels in the right IG column (${ig})`); }
  if (stage < 500) { bump("WARN"); issues.push(`stage area looks empty (${stage} lit pixels)`); }
  if (sd < 4) { bump("FAIL"); issues.push(`near-uniform frame (sd ${sd.toFixed(1)}): blank`); }
  return { level, issues, top, bottom, edge, stage, ig, sd: +sd.toFixed(1) };
}

function audioChecks(P, finalFile) {
  const R = [];
  const add = (level, check, detail) => R.push({ level, check, detail });
  try {
    const mix = fs.existsSync(P.mixLog) ? readJson(P.mixLog) : null;
    const ducked = path.join(P.render, "music-ducked.wav");
    if (mix && fs.existsSync(ducked) && fs.existsSync(P.voice)) {
      const v = loudness(P.voice).I;
      const m = loudness(ducked, `volume=${mix.music_gain_db}dB`).I;
      const under = v - m;
      add(under >= 18 && under <= 22 ? "PASS" : "FAIL", "music 18-22 dB under voice", `voice ${v} LUFS, music stem ${m} LUFS -> ${under.toFixed(1)} dB under (source: ${mix.music_source})`);
      add(mix.key_line_spans_s?.length ? "PASS" : "WARN", "extra duck on key lines", `${mix.key_line_spans_s?.length || 0} key-line span(s), -4 dB plus sidechain ducking under the voice`);
      add("PASS", "sfx placed", `${mix.sfx.length} sfx: ${mix.sfx.map((s) => `${s.name}@${s.t}s`).join(", ") || "none"}`);
    } else add("WARN", "music 18-22 dB under voice", "stems not found (render/ folder missing); level not re-measured");
    const f = loudness(finalFile);
    add(Math.abs(f.I + 14) <= 1.5 ? "PASS" : "WARN", "final loudness about -14 LUFS", `${f.I} LUFS integrated, true peak ${f.TP} dBTP`);
    add(f.TP <= -1 ? "PASS" : "WARN", "true peak below -1 dBTP", `${f.TP} dBTP`);
  } catch (e) {
    add("WARN", "audio measurement", e.message.split("\n")[0]);
  }
  return R;
}

function fileChecks(info) {
  const v = info.streams.find((s) => s.codec_type === "video");
  const a = info.streams.find((s) => s.codec_type === "audio");
  const [num, den] = (v?.r_frame_rate || "0/1").split("/").map(Number);
  const fps = num / den;
  const ok = v && v.width === 1080 && v.height === 1920 && Math.abs(fps - 30) < 0.01 && v.codec_name === "h264" && v.pix_fmt === "yuv420p" && a && a.codec_name === "aac";
  return [{ level: ok ? "PASS" : "FAIL", check: "1080x1920, 30 fps, H.264 yuv420p + AAC",
    detail: `${v?.width}x${v?.height}, ${fps.toFixed(3)} fps, ${v?.codec_name} ${v?.pix_fmt}, audio ${a ? `${a.codec_name} ${a.sample_rate} Hz ${a.channels}ch` : "none"}, ${Number(info.format.duration).toFixed(2)} s` }];
}

function parseVisualNotes(file) {
  if (!fs.existsSync(file)) return null;
  const md = fs.readFileSync(file, "utf8");
  const stills = {};
  for (const m of md.matchAll(/^- (\S+\.png): (PASS|FAIL)(?: - (.*))?$/gm)) stills[m[1]] = { verdict: m[2], issues: m[3] || "" };
  const hook = md.match(/^First frame hooks:\s*(yes|no)\b(.*)$/im);
  return { source: path.basename(file), stills, firstFrameHooks: hook ? hook[1].toLowerCase() === "yes" : null, firstFrameNote: hook ? hook[2].replace(/^\s*[-:]\s*/, "") : "", body: md };
}

const VISION_SCHEMA = {
  type: "object", additionalProperties: false, required: ["stills", "first_frame_hooks", "first_frame_note", "summary"],
  properties: {
    stills: { type: "array", items: { type: "object", additionalProperties: false, required: ["file", "verdict", "issues"],
      properties: { file: { type: "string" }, verdict: { type: "string", enum: ["PASS", "FAIL"] }, issues: { type: "string" } } } },
    first_frame_hooks: { type: "boolean" }, first_frame_note: { type: "string" }, summary: { type: "string" },
  },
};

async function visionReview(P, plan) {
  const script = fs.existsSync(P.script) ? fs.readFileSync(P.script, "utf8") : "";
  const content = [];
  const tmp = path.join(P.frames, "_vision");
  ensureDir(tmp);
  for (const s of plan) {
    const jpg = path.join(tmp, s.file.replace(/\.png$/, ".jpg"));
    ffmpeg(["-i", path.join(P.frames, s.file), "-vf", "scale=540:960", "-q:v", "3", jpg]);
    content.push({ type: "text", text: `Still ${s.file} (frame ${s.frame}, ${(s.frame / FPS).toFixed(2)} s, ${s.tag}). Shown at half size: the top safe-zone line is y=125, the bottom one y=760 in this image.` });
    content.push(imageBlock(jpg));
  }
  const refsMd = fs.existsSync(P.refsMd) ? fs.readFileSync(P.refsMd, "utf8") : "";
  if (refsMd) {
    content.push({ type: "text", text: `<reference_notes file="refs.md">\n${refsMd}\n</reference_notes>` });
    for (const sheet of fs.existsSync(path.join(P.dir, "refs")) ? fs.readdirSync(path.join(P.dir, "refs")).map((d) => path.join(P.dir, "refs", d, "sheet.jpg")).filter((f) => fs.existsSync(f)) : []) {
      content.push({ type: "text", text: `Reference contact sheet ${path.relative(P.dir, sheet)}:` });
      content.push(imageBlock(sheet));
    }
  }
  content.push({ type: "text", text: `<script>\n${script}\n</script>\n\n${refsMd ? "Also compare every still that shows a real subject with the reference notes and sheets: correct orientation, every part present and in the right place, labels on the right parts, plausible proportions; a mismatch is a FAIL. " : ""}Run section 2 of rules/qa.md ("Look at every still") on each still above. For every still give PASS or FAIL and a one-line reason for anything that isn't clean (safe zones, readability, spelling vs the script, cut-off, overlap, blank, the mascot covering captions, labels or the focal point, anything in the right-hand Instagram column, index numbers that disagree with earlier stills). Then say whether the first still (0.0 s) hooks. Be strict: a FAIL is anything a viewer would notice.` });
  const { json } = await ask({ user: content, schema: VISION_SCHEMA, effort: "high", label: "qa-vision" });
  fs.rmSync(tmp, { recursive: true, force: true });
  const stills = Object.fromEntries(json.stills.map((s) => [s.file, { verdict: s.verdict, issues: s.issues }]));
  const body = `Claude (${new Date().toISOString().slice(0, 16)}Z): ${json.summary}`;
  fs.writeFileSync(P.visualNotes, [`# Visual review (Claude vision)`, "", body, "", `First frame hooks: ${json.first_frame_hooks ? "yes" : "no"} - ${json.first_frame_note}`, "",
    ...json.stills.map((s) => `- ${s.file}: ${s.verdict}${s.issues ? ` - ${s.issues}` : ""}`), ""].join("\n"));
  return { source: "Claude vision", stills, firstFrameHooks: json.first_frame_hooks, firstFrameNote: json.first_frame_note, body };
}

export async function qa(dir, { vision = false, round = null, fixed = "", stills = true, stylePath = null } = {}) {
  const P = outPaths(dir);
  if (!fs.existsSync(P.final)) throw new Error(`no final.mp4 in ${dir}`);
  const style = loadStyle(stylePath, readJson(P.shots));
  const info = probe(P.final);
  const v = info.streams.find((s) => s.codec_type === "video");
  const totalFrames = Number(v.nb_frames) || Math.round(Number(info.format.duration) * FPS);
  const t = timingCheck(dir, { videoFrames: totalFrames, style });
  const plan = stillsPlan(t, totalFrames);
  if (stills) extractStills(P.final, P.frames, plan);
  writeJson(path.join(P.frames, "index.json"), plan);
  const shotsFile = readJson(P.shots);
  const mascotOn = style.mascot?.enabled !== false && shotsFile.mascot !== false;
  const sides = new Set([style.mascot?.side || "left", ...(Array.isArray(shotsFile.mascot) ? shotsFile.mascot.map((c) => c.side).filter(Boolean) : [])]);
  const zones = {
    mascot: mascotOn ? [...sides].map((sd) => mascotBox(style, sd).reach) : [],
    igX: 1080 - (style.safe.igColumn?.width ?? 140), igY: style.safe.igColumn?.top ?? 1000,
  };
  const photoTypes = style.qa?.photoTypes || ["desk"];
  const shotAt = (fr) => [...shotsFile.shots].reverse().find((sh, i, arr) => (arr.length - 1 - i === 0 ? 0 : sh.frame ?? 0) <= fr);
  const pix = Object.fromEntries(plan.map((s) => [s.file, pixelChecks(path.join(P.frames, s.file), zones, photoTypes.includes(shotAt(s.frame)?.type) || !!shotAt(s.frame)?.photo)]));

  let visual = null;
  if (vision && hasClaude()) visual = await visionReview(P, plan);
  else visual = parseVisualNotes(P.visualNotes);

  const audio = audioChecks(P, P.final);
  const file = fileChecks(info);
  const pixFail = Object.values(pix).some((p) => p.level === "FAIL");
  const visFail = visual ? Object.values(visual.stills).some((s) => s.verdict === "FAIL") || visual.firstFrameHooks === false : false;
  const missingVis = visual ? plan.filter((s) => !visual.stills[s.file]).map((s) => s.file) : plan.map((s) => s.file);
  const must = [...t.results, ...audio, ...file].filter((r) => r.level === "FAIL");
  const fail = must.length > 0 || pixFail || visFail;

  const hist = fs.existsSync(P.qaJson) ? readJson(P.qaJson).rounds || [] : [];
  const roundNo = round ?? hist.length + 1;
  const entry = { round: roundNo, at: new Date().toISOString(), result: fail ? "FAIL" : visual && !missingVis.length ? "PASS" : "PASS (visual review pending)",
    fails: [...must.map((r) => `${r.check}: ${r.detail}`), ...(pixFail ? ["pixel check FAIL on a still"] : []), ...(visFail ? ["visual review FAIL"] : [])], fixed };
  const rounds = [...hist.filter((h) => h.round !== roundNo), entry].sort((a, b) => a.round - b.round);
  writeJson(P.qaJson, { rounds, stills: plan, pixels: pix, timing: t.results, audio, file });

  const L = [];
  L.push(`# QA report: ${path.basename(dir)}`, "");
  L.push(`**Result: ${entry.result}** (round ${roundNo}; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on ${entry.at.slice(0, 16)}Z`, "");
  if (entry.fails.length) L.push("Failing:", ...entry.fails.map((f) => `- ${f}`), "");
  L.push("## 1. File", "| Result | Check | Detail |", "|---|---|---|", ...file.map((r) => `| ${r.level} | ${r.check} | ${r.detail} |`), "");
  L.push("## 2. Timing and layout (shots.json vs words.json and the style file)", timingMarkdown(t), "");
  L.push("## 3. Audio", "| Result | Check | Detail |", "|---|---|---|", ...audio.map((r) => `| ${r.level} | ${r.check} | ${r.detail} |`), "");
  L.push(`## 4. Stills (${plan.length} in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)`, "");
  L.push(`Visual review: ${visual ? visual.source : "PENDING - no visual review yet (run with --vision, or write visual-review.md)"}`, "");
  if (visual) L.push(`First frame hooks: **${visual.firstFrameHooks === null ? "not stated" : visual.firstFrameHooks ? "yes" : "NO"}**${visual.firstFrameNote ? ` - ${visual.firstFrameNote}` : ""}`, "");
  L.push("| Still | Time | Pixel check | Visual review |", "|---|---|---|---|");
  for (const s of plan) {
    const p = pix[s.file];
    const vr = visual?.stills[s.file];
    L.push(`| ${s.file} | ${(s.frame / FPS).toFixed(2)} s | ${p.level}${p.issues.length ? `: ${p.issues.join("; ")}` : ""} | ${vr ? `${vr.verdict}${vr.issues ? `: ${vr.issues}` : ""}` : "-"} |`);
  }
  L.push("");
  if (visual?.body && visual.source !== "Claude vision") {
    const notes = visual.body.split("\n").filter((l) => !/^- \S+\.png: (PASS|FAIL)/.test(l) && !/^# /.test(l) && !/^First frame hooks:/i.test(l)).join("\n").trim();
    if (notes) L.push("### Visual review notes", "", notes, "");
  }
  L.push("## 5. Rounds", "| Round | Result | Failing | Fixed before this round |", "|---|---|---|---|");
  for (const r of rounds) L.push(`| ${r.round} | ${r.result} | ${r.fails.join("; ").replace(/\|/g, "/") || "-"} | ${r.fixed || "-"} |`);
  L.push("");
  fs.writeFileSync(P.qa, L.join("\n"));
  return { fail, entry, plan, visualPending: !visual || missingVis.length > 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const dir = a.find((x) => !x.startsWith("--") && !/^\d+$/.test(x) && !["--fixed", "--style"].includes(a[a.indexOf(x) - 1]));
  if (!dir) { console.error("usage: node pipeline/qa.mjs output/<slug> [--vision] [--round N] [--fixed \"...\"] [--no-stills] [--style <style.json>]"); process.exit(2); }
  const opt = { vision: a.includes("--vision"), stills: !a.includes("--no-stills") };
  if (a.includes("--round")) opt.round = Number(a[a.indexOf("--round") + 1]);
  if (a.includes("--fixed")) opt.fixed = a[a.indexOf("--fixed") + 1];
  if (a.includes("--style")) opt.stylePath = path.resolve(a[a.indexOf("--style") + 1]);
  qa(path.resolve(dir), opt).then((r) => {
    console.log(`QA ${r.entry.result} - report: ${path.join(path.resolve(dir), "qa-report.md")}`);
    process.exit(r.fail ? 1 : 0);
  }).catch((e) => { console.error(e.message); process.exit(2); });
}
