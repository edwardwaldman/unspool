import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const RULES = path.join(ROOT, "rules");
export const OUTPUT = path.join(ROOT, "output");

export const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "reel";

export function outPaths(dir) {
  const p = (...x) => path.join(dir, ...x);
  return {
    dir,
    topic: p("topic.txt"),
    research: p("research.md"),
    script: p("script.md"),
    scriptJson: p("script.json"),
    voice: p("voice.mp3"),
    voiceRaw: p("render", "voice-raw.mp3"),
    voiceMeta: p("voice-meta.json"),
    words: p("words.json"),
    shots: p("shots.json"),
    final: p("final.mp4"),
    frames: p("frames"),
    qa: p("qa-report.md"),
    qaJson: p("qa.json"),
    visualNotes: p("visual-review.md"),
    refsMd: p("refs.md"),
    refsJson: p("refs", "refs.json"),
    render: p("render"),
    video: p("render", "video.mp4"),
    music: p("render", "music.wav"),
    sfxDir: p("render", "sfx"),
    mixLog: p("render", "mix.json"),
  };
}

export const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });
export const exists = (f) => fs.existsSync(f);
export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const writeJson = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + "\n");
export const readText = (f) => fs.readFileSync(f, "utf8");

// Style files may extend another one ("extends": "style-default.json", relative to the file) and override any part of
// it (objects merge key by key, everything else replaces). Which style a video uses: --style, else shots.json
// "style" (a path from reel-system/), else rules/style-default.json.
const merge = (a, b) => {
  if (!b || typeof b !== "object" || Array.isArray(b) || !a || typeof a !== "object" || Array.isArray(a)) return b ?? a;
  const o = { ...a };
  for (const [k, v] of Object.entries(b)) o[k] = merge(a[k], v);
  return o;
};
export function readStyle(file) {
  const s = readJson(file);
  if (!s.extends) return s;
  const { extends: base, ...rest } = s;
  return merge(readStyle(path.resolve(path.dirname(file), base)), rest);
}
export function styleFile(stylePath, shotsFile) {
  if (stylePath) return path.resolve(stylePath);
  if (shotsFile?.style) return path.resolve(ROOT, shotsFile.style);
  return path.join(RULES, "style-default.json");
}
export const loadStyle = (stylePath, shotsFile) => readStyle(styleFile(stylePath, shotsFile));

export function latestOutput() {
  if (!fs.existsSync(OUTPUT)) return null;
  const dirs = fs.readdirSync(OUTPUT).map((d) => path.join(OUTPUT, d)).filter((d) => fs.statSync(d).isDirectory());
  dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return dirs[0] || null;
}
