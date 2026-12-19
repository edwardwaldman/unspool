#!/usr/bin/env node
// Unspool ad variants: new versions of one of our ads that change ONE thing and never what the ad says.
//
//   node scripts/social/variants.mjs <command> [--flags]
//
//   make --ad A --type hook --text "..." [--dur 2.5] [--hook-id h1]
//                       new on-screen hook text for the first 1.5-3 s (white card, burned in with ffmpeg drawtext)
//   make --ad A --type cold_open --at S --len L
//                       open on the most gripping moment (S..S+L of the ad, with its sound), then cut back to the start
//   make --ad A --type first_frame --at S [--hold 0.5]
//                       the first frame (and default cover) becomes the frame at S, held for 0.5 s, then the ad
//   make --ad A --type trim --cut a-b[,c-d]
//                       a tighter cut: drops the given ranges (never the last 3 s, which carry unspool.cc)
//   make --ad A --type caption [--caption-short T] [--caption-ig T] [--title T]
//                       same file, new caption/title (follows the 14-day same-file rule, not the 10-day one)
//   host  --id V        upload to Ayrshare's media library (30 MB max, kept 90 days); falls back to the repo
//   verify --id V       download the hosted file, check size/duration/streams and decode it all the way through
//   build [--ad A]      make + host + verify every hook in social/hooks.json with status "planned"
//   list                every variant with its status
//
// One change per variant, so a result can be pinned on that change. Hooks must promise only what the ad pays off
// (brand/ads/README.md rule 1): they live in social/hooks.json with the payoff they rely on. The card sits inside
// the TikTok/Instagram safe zone (rule 3): below the top bar, above the side buttons and the caption.
// The registry is social/variants.json; the autoposter posts variants (scripts/social/autoposter.mjs).

import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, unlinkSync, copyFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== "1") {
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status ?? 1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ADS = path.join(ROOT, "social/ads.json");
const VARIANTS = path.join(ROOT, "social/variants.json");
const HOOKS = path.join(ROOT, "social/hooks.json");
const REPO_DIR = path.join(ROOT, "social/variants");
const WORK = process.env.VARIANTS_WORK || path.join(os.tmpdir(), "unspool-variants");
const FONT = path.join(ROOT, "brand/fonts/InstrumentSans-600.ttf");
const API = "https://api.ayrshare.com/api";
const REPO_RAW = "https://raw.githubusercontent.com/edwardwaldman/unspool";

// Safe zone for the 720x1280 posted files: TikTok/Reels keep the top ~10% for the tabs/search bar, the right
// ~13% from mid-height down for the buttons, and the bottom ~22% for the caption. The hook card is centred,
// at most 560 px wide, starting at y=150, so it stays clear of all three.
const SAFE = { width: 720, height: 1280, cardTop: 150, cardMaxW: 560, fontSize: 44, lineGap: 10, padX: 26, padY: 20 };

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith("--")) {
    const k = rest[i].slice(2);
    args[k] = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true;
  }
}

const readJson = (p, fb) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fb);
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 1) + "\n");
const nowIso = () => new Date().toISOString();
const sha256 = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);

function registry() {
  return readJson(VARIANTS, { note: "Ad variants made by scripts/social/variants.mjs. One change each. Posted by the autoposter; results filled in by `autoposter.mjs rank`.", variants: [] });
}
function adById(id) {
  const ad = readJson(ADS, { ads: [] }).ads.find((a) => a.id === id);
  if (!ad) throw new Error(`no ad ${id} in social/ads.json`);
  if (!ad.eligible) throw new Error(`${id} is not usable (${ad.excluded_reason || "excluded"})`);
  return ad;
}
function probe(file) {
  const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate", "-of", "json", file]).toString());
  const v = j.streams.find((s) => s.codec_type === "video");
  const a = j.streams.find((s) => s.codec_type === "audio");
  return { duration: Number(j.format.duration), size: Number(j.format.size), width: v?.width, height: v?.height, fps: v?.r_frame_rate, video: v?.codec_name, audio: a?.codec_name || null };
}
const ff = (argv) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...argv], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.slice(-800)}`);
};
// Same settings for every variant: H.264 high, yuv420p, 30 fps, AAC, moov atom first (fast start).
const ENC = ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart"];

// Wrap hook text to the card width with the real font metrics (PIL), so no line runs past the safe zone.
function wrapLines(text, maxW, size) {
  const py = `
import sys, json
from PIL import ImageFont
f = ImageFont.truetype(sys.argv[1], int(sys.argv[2]))
maxw = int(sys.argv[3]); words = sys.argv[4].split()
lines, cur = [], ""
for w in words:
    t = (cur + " " + w).strip()
    if f.getlength(t) <= maxw or not cur: cur = t
    else: lines.append(cur); cur = w
if cur: lines.append(cur)
print(json.dumps({"lines": lines, "widths": [f.getlength(l) for l in lines]}))
`;
  return JSON.parse(execFileSync("python3", ["-I", "-c", py, FONT, String(size), String(maxW), text]).toString());
}

function hookFilter(text, dur, tmp) {
  let size = SAFE.fontSize;
  let w;
  // shrink the type until the hook fits in 3 lines
  for (; size >= 32; size -= 2) {
    w = wrapLines(text, SAFE.cardMaxW - 2 * SAFE.padX, size);
    if (w.lines.length <= 3) break;
  }
  if (w.lines.length > 3) throw new Error(`hook too long for the safe zone (${w.lines.length} lines at ${size}px): shorten it`);
  const tf = path.join(tmp, "hook.txt");
  writeFileSync(tf, w.lines.join("\n"));
  const fade = `if(lt(t,0.12),t/0.12,if(lt(t,${dur - 0.2}),1,max(0,(${dur}-t)/0.2)))`;
  const esc = (p) => p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
  // drawtext's box wraps the whole block; text_align=C centres each line inside it
  const filter = `drawtext=fontfile='${esc(FONT)}':textfile='${esc(tf)}':fontsize=${size}:fontcolor=0x111111:line_spacing=${SAFE.lineGap}:text_align=C:box=1:boxcolor=white:boxborderw=${SAFE.padY}|${SAFE.padX}:x=(w-text_w)/2:y=${SAFE.cardTop + SAFE.padY}:alpha='${fade}':enable='lt(t,${dur})'`;
  const boxH = w.lines.length * size * 1.18 + (w.lines.length - 1) * SAFE.lineGap + 2 * SAFE.padY;
  return { filter, lines: w.lines, size, box: { top: SAFE.cardTop, bottom: Math.round(SAFE.cardTop + boxH), maxWidth: Math.round(Math.max(...w.widths) + 2 * SAFE.padX) } };
}

function nextId(reg, ad, type, hint) {
  const base = `${ad}--${type.replace("_", "-")}${hint ? "-" + slug(hint) : ""}`;
  let id = base;
  for (let i = 2; reg.variants.some((v) => v.id === id); i++) id = `${base}-${i}`;
  return id;
}

function make(opts) {
  const ad = adById(opts.ad);
  const src = path.join(ROOT, ad.file);
  const info = probe(src);
  const type = opts.type;
  const reg = registry();
  mkdirSync(WORK, { recursive: true });
  const tmp = path.join(WORK, `tmp-${Date.now()}`);
  mkdirSync(tmp, { recursive: true });
  const v = { id: null, parent: ad.id, parent_file: ad.file, parent_sha256: sha256(src), change_type: type, made_at: nowIso(), status: "made" };
  let out = null;
  if (type === "hook") {
    const text = String(opts.text || "").trim();
    if (!text) throw new Error("--text is required");
    const dur = Math.min(3, Math.max(1.5, Number(opts.dur || 2.5)));
    v.id = nextId(reg, ad.id, type, opts["hook-id"] || text.split(/\s+/).slice(0, 3).join(" "));
    out = path.join(WORK, `${v.id}.mp4`);
    const h = hookFilter(text, dur, tmp);
    ff(["-i", src, "-vf", h.filter, ...ENC, out]);
    Object.assign(v, { hook_text: text, hook_id: opts["hook-id"] || null, hook_style: opts["hook-style"] || null, hook_seconds: dur, change: `on-screen hook "${text}" for the first ${dur}s`, safe_zone: { card_top_px: h.box.top, card_bottom_px: h.box.bottom, card_width_px: h.box.maxWidth, font_px: h.size, lines: h.lines, ok: h.box.top >= 128 && h.box.bottom <= 640 && h.box.maxWidth <= 600 } });
  } else if (type === "cold_open") {
    const at = Number(opts.at);
    const len = Number(opts.len || 2.5);
    if (!(at >= 0) || at + len > info.duration - 3) throw new Error("--at/--len must be inside the ad and end 3 s before its end");
    v.id = nextId(reg, ad.id, type, `${at}s`);
    out = path.join(WORK, `${v.id}.mp4`);
    ff(["-ss", String(at), "-t", String(len), "-i", src, "-i", src, "-filter_complex",
      "[0:v]setpts=PTS-STARTPTS,fps=30,format=yuv420p[v0];[0:a]asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=stereo[a0];" +
      "[1:v]setpts=PTS-STARTPTS,fps=30,format=yuv420p[v1];[1:a]asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=stereo[a1];" +
      "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]", ...ENC, out]);
    Object.assign(v, { cold_open: { at, len }, change: `opens on ${at}-${at + len}s of the ad, then cuts back to the start` });
  } else if (type === "first_frame") {
    const at = Number(opts.at);
    const hold = Number(opts.hold || 0.5);
    if (!(at >= 0 && at < info.duration - 3)) throw new Error("--at must be inside the ad");
    v.id = nextId(reg, ad.id, type, `${at}s`);
    out = path.join(WORK, `${v.id}.mp4`);
    const still = path.join(tmp, "still.png");
    ff(["-ss", String(at), "-i", src, "-frames:v", "1", still]);
    ff(["-loop", "1", "-t", String(hold), "-i", still, "-f", "lavfi", "-t", String(hold), "-i", "anullsrc=r=44100:cl=stereo", "-i", src, "-filter_complex",
      "[0:v]fps=30,format=yuv420p,setsar=1[v0];[2:v]setpts=PTS-STARTPTS,fps=30,format=yuv420p,setsar=1[v1];[2:a]aresample=44100,aformat=channel_layouts=stereo[a1];" +
      "[v0][1:a][v1][a1]concat=n=2:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]", ...ENC, out]);
    Object.assign(v, { first_frame: { at, hold }, cover_offset_ms: 0, change: `first frame and cover = the frame at ${at}s, held ${hold}s` });
  } else if (type === "trim") {
    const cuts = String(opts.cut || "").split(",").filter(Boolean).map((r) => r.split("-").map(Number));
    if (!cuts.length || cuts.some(([a, b]) => !(a >= 0 && b > a && b <= info.duration - 3))) throw new Error("--cut a-b[,c-d] must lie inside the ad and end 3 s before its end");
    v.id = nextId(reg, ad.id, type, cuts.map(([a, b]) => `${a}-${b}`).join("_"));
    out = path.join(WORK, `${v.id}.mp4`);
    const keep = cuts.map(([a, b]) => `between(t,${a},${b})`).join("+");
    ff(["-i", src, "-vf", `select='not(${keep})',setpts=N/FRAME_RATE/TB`, "-af", `aselect='not(${keep})',asetpts=N/SR/TB`, ...ENC, out]);
    Object.assign(v, { cuts, change: `tighter cut: drops ${cuts.map(([a, b]) => `${a}-${b}s`).join(", ")}` });
  } else if (type === "caption") {
    v.id = nextId(reg, ad.id, type, opts["hook-id"] || "copy");
    Object.assign(v, { same_file: true, caption_short_form: opts["caption-short"] || undefined, caption_instagram: opts["caption-ig"] || undefined, title: opts.title || undefined, change: "new caption/title, same video" });
    v.status = "ready";
    v.verified = { ok: true, note: "same file as the parent (already checked by the autoposter's urlExists before every post)" };
    v.hosting = "parent";
    reg.variants.push(v);
    writeJson(VARIANTS, reg);
    console.log(JSON.stringify(v, null, 1));
    return v;
  } else {
    throw new Error(`unknown --type ${type}`);
  }
  const p = probe(out);
  v.file_local = out;
  v.duration_s = Number(p.duration.toFixed(3));
  v.size_bytes = p.size;
  v.sha256 = sha256(out);
  v.local_check = { width: p.width, height: p.height, video: p.video, audio: p.audio, ok: p.width === 720 && p.height === 1280 && p.video === "h264" && Boolean(p.audio) };
  if (v.safe_zone && !v.safe_zone.ok) v.local_check.ok = false;
  reg.variants.push(v);
  writeJson(VARIANTS, reg);
  try { unlinkSync(path.join(tmp, "hook.txt")); } catch { /* none */ }
  console.log(JSON.stringify({ id: v.id, change: v.change, file: out, duration_s: v.duration_s, size_mb: (v.size_bytes / 1e6).toFixed(1), local_check: v.local_check, safe_zone: v.safe_zone }, null, 1));
  return v;
}

async function upload(file, name) {
  const fd = new FormData();
  fd.append("file", new Blob([readFileSync(file)], { type: "video/mp4" }), name);
  fd.append("fileName", name);
  fd.append("description", "Unspool ad variant");
  const r = await fetch(`${API}/media/upload`, { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  return { http: r.status, ...j };
}

async function host(id) {
  const reg = registry();
  const v = reg.variants.find((x) => x.id === id);
  if (!v) throw new Error(`no variant ${id}`);
  if (v.same_file) return v;
  if (!v.file_local || !existsSync(v.file_local)) throw new Error(`${id}: local file missing (${v.file_local}); make it again`);
  const size = statSync(v.file_local).size;
  if (size <= 30e6) {
    const r = await upload(v.file_local, `${v.id}.mp4`);
    if (r.http === 200 && r.url) {
      Object.assign(v, { hosting: "ayrshare", media_url: r.url, ayrshare_media_id: r.id, uploaded_at: nowIso(), expires_at: new Date(Date.now() + 88 * 86400000).toISOString(), status: "hosted" });
      writeJson(VARIANTS, reg);
      console.log(`${id}: uploaded to Ayrshare (${(size / 1e6).toFixed(1)} MB), kept until about ${v.expires_at.slice(0, 10)}`);
      return v;
    }
    console.error(`${id}: Ayrshare upload failed (HTTP ${r.http} ${r.message || ""}); committing to the repo instead`);
  }
  // fallback: commit to social/variants/ and pin the URL to the pushed commit (the caller commits and pushes)
  mkdirSync(REPO_DIR, { recursive: true });
  const dest = path.join(REPO_DIR, `${v.id}.mp4`);
  copyFileSync(v.file_local, dest);
  Object.assign(v, { hosting: "repo", repo_file: path.relative(ROOT, dest), media_url: null, status: "needs_push", note: "commit and push, then run `variants.mjs pin --id` to set the pinned raw URL" });
  writeJson(VARIANTS, reg);
  console.log(`${id}: copied to ${v.repo_file}; commit, push, then pin`);
  return v;
}

function pin(id) {
  const reg = registry();
  const v = reg.variants.find((x) => x.id === id);
  if (!v?.repo_file) throw new Error(`${id} is not repo-hosted`);
  const sha = execFileSync("git", ["log", "-1", "--format=%H", "--remotes", "--", v.repo_file], { cwd: ROOT }).toString().trim();
  if (!sha) throw new Error(`${v.repo_file} is not on a pushed branch yet`);
  Object.assign(v, { media_url: `${REPO_RAW}/${sha}/${v.repo_file}`, status: "hosted" });
  writeJson(VARIANTS, reg);
  console.log(v.media_url);
}

// Download from the hosted URL (what the networks will fetch), then check the bytes match what we made, the
// streams are right and every frame decodes. Only verified variants are ever posted.
async function verify(id) {
  const reg = registry();
  const v = reg.variants.find((x) => x.id === id);
  if (!v) throw new Error(`no variant ${id}`);
  if (v.same_file) return v;
  if (!v.media_url) throw new Error(`${id} has no hosted URL yet`);
  mkdirSync(WORK, { recursive: true });
  const dl = path.join(WORK, `verify-${v.id}.mp4`);
  const res = await fetch(v.media_url);
  const checks = { at: nowIso(), http: res.status };
  if (res.ok) {
    writeFileSync(dl, Buffer.from(await res.arrayBuffer()));
    const p = probe(dl);
    const dec = spawnSync("ffmpeg", ["-v", "error", "-i", dl, "-f", "null", "-"], { encoding: "utf8" });
    Object.assign(checks, {
      bytes: statSync(dl).size, same_bytes: sha256(dl) === v.sha256, duration_s: Number(p.duration.toFixed(3)),
      size: `${p.width}x${p.height}`, audio: p.audio, full_decode: dec.status === 0 && !dec.stderr.trim(), decode_errors: dec.stderr.trim().slice(0, 300) || undefined,
    });
    checks.ok = checks.same_bytes && checks.full_decode && p.width === 720 && p.height === 1280 && Boolean(p.audio) && Math.abs(p.duration - v.duration_s) < 0.2 && v.local_check?.ok !== false;
    try { unlinkSync(dl); } catch { /* gone */ }
  } else {
    checks.ok = false;
    checks.error = `download failed: HTTP ${res.status}`;
  }
  v.verified = checks;
  v.status = checks.ok ? "ready" : "failed_check";
  writeJson(VARIANTS, reg);
  console.log(`${id}: ${checks.ok ? "verified (downloaded, same bytes, every frame decodes)" : "FAILED " + JSON.stringify(checks)}`);
  return v;
}

async function build() {
  const hooks = readJson(HOOKS, null);
  if (!hooks) throw new Error("social/hooks.json is missing");
  for (const [adId, h] of Object.entries(hooks.ads || {})) {
    if (args.ad && args.ad !== adId) continue;
    for (const o of h.options || []) {
      if (o.status !== "planned") continue;
      const v = make({ ad: adId, type: "hook", text: o.text, dur: o.seconds || 2.5, "hook-id": o.id, "hook-style": o.style });
      await host(v.id);
      const done = await verify(v.id);
      o.status = done.status === "ready" ? "testing" : done.status;
      o.variant = v.id;
      writeJson(HOOKS, hooks);
    }
  }
}

async function main() {
  switch (cmd) {
    case "make": {
      const v = make(args);
      if (args.host) { await host(v.id); await verify(v.id); }
      break;
    }
    case "host": await host(args.id); break;
    case "pin": pin(args.id); break;
    case "verify": await verify(args.id); break;
    case "build": await build(); break;
    case "list":
      for (const v of registry().variants) console.log(`${v.id.padEnd(48)} ${String(v.status).padEnd(12)} ${v.change}`);
      break;
    default:
      console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 27).join("\n"));
  }
}
main().catch((e) => { console.error(e.stack || String(e)); process.exit(1); });
