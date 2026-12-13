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

export function latestOutput() {
  if (!fs.existsSync(OUTPUT)) return null;
  const dirs = fs.readdirSync(OUTPUT).map((d) => path.join(OUTPUT, d)).filter((d) => fs.statSync(d).isDirectory());
  dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return dirs[0] || null;
}
