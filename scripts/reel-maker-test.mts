// The owner's before/after reel maker (src/lib/reel-maker): pure checks, and with a clip (a path, or a TikTok link
// to download) the whole run: read it, find its caption and switch, render, and check the output frame by frame.
// node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-maker-test.mts [clip.mp4 | https://www.tiktok.com/...]
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyAnswer } from "../src/lib/reel-maker/chat.ts";
import { fetchLinkVideo, instagramCode, linkKind } from "../src/lib/reel-maker/fetch-link.ts";
import { buildAss, ffmpeg, guessSwitch, probe, renderEdit } from "../src/lib/reel-maker/media.ts";
import { cleanSpec, DEFAULT_SPEC, OUT_H, OUT_W, videoRect, type ReelSpec } from "../src/lib/reel-maker/spec.ts";
import { analyzeFile } from "../src/lib/reel-maker/store.ts";

// ---- pure checks
assert.deepEqual(videoRect(1080, 1920), { x: 0, y: 0, w: 1, h: 1 });
const sq = videoRect(576, 576);
assert.equal(sq.w, 1);
assert.ok(Math.abs(sq.y - (1920 - 1080) / 2 / 1920) < 1e-9);
const c = cleanSpec({ switchAt: 99, box: { x: 0.9, y: -1, w: 0.5, h: 0.1 }, textSize: 5, before: 3 }, 15);
assert.equal(c.switchAt, 15);
assert.equal(c.box.x, 0.5);
assert.equal(c.box.y, 0);
assert.equal(c.textSize, 20);
assert.equal(c.before, DEFAULT_SPEC.before);
const ass = buildAss({ ...DEFAULT_SPEC, before: "a {\\pos(0,0)} b", switchAt: 8.2 }, 15.43);
assert.ok(!ass.includes("{\\pos(0,0)}"), "caption text can't add ASS override tags");
assert.ok(ass.includes("0:00:08.20"), "the after caption starts on the switch");
assert.equal(guessSwitch(10, [5], []).at, 5, "no sound or picture changes: the cut in the middle");
assert.equal(linkKind("https://vm.tiktok.com/ZMabc/")?.kind, "tiktok");
assert.equal(linkKind("https://www.instagram.com/reel/DAbc123xyz/")?.kind, "instagram");
assert.equal(linkKind("https://evil.example/tiktok.com"), null);
assert.equal(linkKind("https://tiktok.com.evil.example/x"), null);
assert.equal(linkKind("http://www.tiktok.com/x"), null, "https only");
assert.equal(instagramCode(new URL("https://www.instagram.com/someone/reel/DAbc123xyz/?igsh=1")), "DAbc123xyz");
const moved = applyAnswer(DEFAULT_SPEC, { after: "after:\n10 reels and done", switchAt: 6, box: null, textSize: null }, 15);
assert.equal(moved.after, "after:\n10 reels and done");
assert.equal(moved.switchAt, 6);
assert.deepEqual(moved.box, DEFAULT_SPEC.box, "null keeps the field");
assert.equal(applyAnswer(DEFAULT_SPEC, { switchAt: 40 }, 15).switchAt, 15, "kept inside the clip");
console.log("pure checks ok");

// ---- a real clip
const arg = process.argv[2];
if (arg) {
  const dir = await mkdtemp(path.join(tmpdir(), "reelmaker-"));
  let clip = arg;
  if (/^https:/.test(arg)) {
    const t = Date.now();
    const got = await fetchLinkVideo(arg);
    clip = path.join(dir, "source.mp4");
    await writeFile(clip, got.mp4);
    console.log(`downloaded ${got.kind} ${(got.mp4.length / 1e6).toFixed(1)} MB in ${Date.now() - t} ms`);
  }
  const t0 = Date.now();
  const { clip: info, spec } = await analyzeFile(clip, "test", { source: "upload" });
  console.log("analyzed in", Date.now() - t0, "ms", { switchAt: info.suggestedSwitch, why: info.switchWhy, cuts: info.cuts, captionBox: info.captionBox, plate: spec.box });
  const p = await probe(clip);

  const render = async (s: ReelSpec, name: string) => {
    const assPath = path.join(dir, `${name}.ass`);
    await writeFile(assPath, buildAss(s, p.duration));
    const out = path.join(dir, `${name}.mp4`);
    const t = Date.now();
    await renderEdit({ file: clip, out, assPath, spec: s, probe: p });
    console.log(`rendered ${name} in ${Date.now() - t} ms -> ${out}`);
    return out;
  };
  /** Luma of the plate area in every frame of an output, as small gray frames. */
  const plateFrames = async (file: string, s: ReelSpec) => {
    const b = s.box;
    const w = 120;
    const h = Math.max(2, Math.round((b.h * OUT_H) / ((b.w * OUT_W) / w) / 2) * 2);
    const crop = `crop=${Math.round(b.w * OUT_W)}:${Math.round(b.h * OUT_H)}:${Math.round(b.x * OUT_W)}:${Math.round(b.y * OUT_H)}`;
    const { stdout } = await ffmpeg(["-i", file, "-an", "-vf", `${crop},scale=${w}:${h},format=gray`, "-f", "rawvideo", "-"], { timeoutMs: 120_000 });
    const n = Math.floor(stdout.length / (w * h));
    return Array.from({ length: n }, (_, i) => stdout.subarray(i * w * h, (i + 1) * w * h));
  };

  // 1. the output: 1080x1920, same length, sound kept
  const out = await render(spec, "edit");
  const q = await probe(out);
  assert.equal(q.width, 1080);
  assert.equal(q.height, 1920);
  assert.ok(Math.abs(q.duration - p.duration) < 0.15, `same length (${q.duration} vs ${p.duration})`);
  assert.equal(q.hasAudio, p.hasAudio, "sound kept");

  // 2. with no text on it, the plate is dark on every frame: none of the old caption shows through
  const blank = await render({ ...spec, before: "", after: "" }, "blank");
  const frames = await plateFrames(blank, spec);
  let worst = 0;
  for (const f of frames) {
    const sorted = Uint8Array.from(f).sort();
    worst = Math.max(worst, sorted[Math.floor(sorted.length * 0.995)]);
  }
  console.log(`plate check: ${frames.length} frames, brightest 99.5th percentile luma ${worst}`);
  assert.ok(worst <= 80, "the old caption doesn't show through the plate");

  // 3. the caption swaps on the switch frame (on a solid plate, so cuts behind it don't count)
  const solid = { ...spec, opacity: 1 };
  const capFrames = await plateFrames(await render(solid, "solid"), solid);
  const diffs = capFrames.slice(1).map((f, i) => {
    let s = 0;
    for (let k = 0; k < f.length; k++) s += Math.abs(f[k] - capFrames[i][k]);
    return s / f.length;
  });
  const big = diffs.indexOf(Math.max(...diffs)) + 1;
  console.log(`caption swaps on frame ${big} (${(big / p.fps).toFixed(3)} s), switch ${spec.switchAt}`);
  assert.ok(Math.abs(big / p.fps - spec.switchAt) <= 1 / p.fps + 1e-6, "the caption swaps on the switch");
  console.log("clip checks ok");
}
