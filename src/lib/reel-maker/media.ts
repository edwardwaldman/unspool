import "server-only";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveFfmpeg } from "@/lib/video/render";
import { OUT_H, OUT_W, videoRect, type Box, type ReelSpec } from "./spec";

// ffmpeg for the before/after reel maker: read a clip's facts, find its cuts and its biggest audio change, grab
// frames, and render the edit (the clip and its own sound untouched, a dark plate with the new caption on top).
// Uses the ffmpeg-static binary the app already ships (it has libass and delogo, but no ffprobe or drawtext).

export class MediaError extends Error {}

type Run = { code: number | null; stdout: Buffer; stderr: string };

export async function ffmpeg(args: string[], opts: { timeoutMs?: number; signal?: AbortSignal; env?: NodeJS.ProcessEnv } = {}): Promise<Run> {
  const bin = await resolveFfmpeg();
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ["-hide_banner", "-nostdin", ...args], { stdio: ["ignore", "pipe", "pipe"], ...(opts.env ? { env: opts.env } : {}) });
    const out: Buffer[] = [];
    let err = "";
    child.stdout.on("data", (d: Buffer) => out.push(d));
    child.stderr.on("data", (d: Buffer) => {
      err += d.toString();
      if (err.length > 400_000) err = err.slice(-200_000);
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), opts.timeoutMs ?? 120_000);
    const abort = () => child.kill("SIGKILL");
    opts.signal?.addEventListener("abort", abort, { once: true });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new MediaError(`ffmpeg didn't start: ${e.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", abort);
      resolve({ code, stdout: Buffer.concat(out), stderr: err });
    });
  });
}

export type Probe = { duration: number; width: number; height: number; fps: number; hasAudio: boolean };

/** Duration, size, frame rate and whether there's sound, read from `ffmpeg -i` (ffmpeg-static has no ffprobe). */
export async function probe(file: string): Promise<Probe> {
  const { stderr } = await ffmpeg(["-i", file], { timeoutMs: 30_000 });
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  const v = /Stream #\d+:\d+[^\n]*Video:[^\n]*?(\d{2,5})x(\d{2,5})[^\n]*/.exec(stderr);
  if (!d || !v) throw new MediaError("That file isn't a video ffmpeg can read.");
  const fps = /([\d.]+) fps/.exec(v[0]) ?? /([\d.]+) tbr/.exec(v[0]);
  // A rotated phone video reports its stored size; the displaymatrix says it plays turned.
  const rotated = /rotation of -?90/.test(stderr);
  const w = Number(v[1]);
  const h = Number(v[2]);
  return {
    duration: Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]),
    width: rotated ? h : w,
    height: rotated ? w : h,
    fps: fps ? Math.min(60, Number(fps[1])) || 30 : 30,
    hasAudio: /Stream #\d+:\d+[^\n]*Audio:/.test(stderr),
  };
}

/** Scene cuts (seconds), from ffmpeg's scene-change score on a small copy of the picture. */
export async function sceneCuts(file: string, threshold = 0.2): Promise<number[]> {
  const { stderr } = await ffmpeg(["-i", file, "-an", "-vf", `scale=160:-2,select='gt(scene,${threshold})',showinfo`, "-f", "null", "-"], { timeoutMs: 90_000 });
  const cuts = [...stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1])).filter((t) => t > 0.05);
  return [...new Set(cuts.map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);
}

/** A signal sampled every `step` seconds. */
export type Series = { name: string; step: number; values: number[] };

/** Brightness and colourfulness of every frame, averaged into 0.1 s steps. */
export async function pictureSeries(file: string): Promise<Series[]> {
  const { stdout } = await ffmpeg(["-i", file, "-an", "-vf", "scale=64:-2,signalstats,metadata=print:file=-", "-f", "null", "-"], { timeoutMs: 90_000 });
  const step = 0.1;
  const bins = new Map<number, { y: number; sat: number; n: number }>();
  let t = 0;
  let cur: { y?: number; u?: number; v?: number } = {};
  const flush = () => {
    if (cur.y === undefined || cur.u === undefined || cur.v === undefined) return;
    const k = Math.floor(t / step);
    const b = bins.get(k) ?? { y: 0, sat: 0, n: 0 };
    b.y += cur.y;
    b.sat += Math.hypot(cur.u - 128, cur.v - 128);
    b.n++;
    bins.set(k, b);
  };
  for (const line of stdout.toString().split("\n")) {
    const f = /pts_time:([\d.]+)/.exec(line);
    if (f) {
      flush();
      t = Number(f[1]);
      cur = {};
      continue;
    }
    const m = /signalstats\.(YAVG|UAVG|VAVG)=([\d.]+)/.exec(line);
    if (m) cur[m[1] === "YAVG" ? "y" : m[1] === "UAVG" ? "u" : "v"] = Number(m[2]);
  }
  flush();
  const n = bins.size ? Math.max(...bins.keys()) + 1 : 0;
  const fill = (pick: (b: { y: number; sat: number; n: number }) => number) => {
    const out: number[] = [];
    let last = 0;
    for (let i = 0; i < n; i++) {
      const b = bins.get(i);
      if (b) last = pick(b) / b.n;
      out.push(last);
    }
    return out;
  };
  return n ? [{ name: "brightness", step, values: fill((b) => b.y) }, { name: "colour", step, values: fill((b) => b.sat) }] : [];
}

/** Loudness (dB) of the clip's sound in 0.1 s steps, full range and highs only (hi-hats, risers). Empty with no sound. */
export async function soundSeries(file: string): Promise<Series[]> {
  const rate = 8000;
  const read = async (filter: string | null) => {
    const { stdout, code } = await ffmpeg(["-i", file, "-vn", "-ac", "1", ...(filter ? ["-af", filter] : []), "-ar", String(rate), "-f", "s16le", "-"], { timeoutMs: 60_000 });
    if (code !== 0 || stdout.length < 4) return null;
    const win = rate / 10;
    const samples = stdout.length >> 1;
    const out: number[] = [];
    for (let i = 0; i + win <= samples; i += win) {
      let sum = 0;
      for (let j = i; j < i + win; j++) {
        const s = stdout.readInt16LE(j * 2) / 32768;
        sum += s * s;
      }
      out.push(10 * Math.log10(sum / win + 1e-10));
    }
    return out;
  };
  const [full, highs] = await Promise.all([read(null), read("highpass=f=2500")]);
  const out: Series[] = [];
  if (full) out.push({ name: "loudness", step: 0.1, values: full });
  if (highs) out.push({ name: "highs", step: 0.1, values: highs });
  return out;
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};

/** How sharply a series changes level at `t`: the gap between its average before and after, in its own spread. */
function stepScore(s: Series, t: number, lo: number, hi: number) {
  const i = Math.round(t / s.step);
  const a = s.values.slice(Math.round(lo / s.step), i);
  const b = s.values.slice(i, Math.round(hi / s.step));
  if (a.length < 5 || b.length < 5) return 0;
  const spread = Math.sqrt((sd(a) ** 2 + sd(b) ** 2) / 2) + 1e-6;
  return Math.abs(mean(a) - mean(b)) / spread;
}

/** How much faster (or slower) the editing gets at a cut: the ratio of typical shot lengths before and after. */
function paceScore(cuts: number[], at: number, duration: number) {
  const edges = [0, ...cuts, duration];
  const k = edges.indexOf(at);
  if (k < 1) return 0;
  const shots = (from: number, to: number) => edges.slice(from, to + 1).map((e, j, all) => (j ? e - all[j - 1] : 0)).slice(1);
  const before = shots(0, k);
  const after = shots(k, edges.length - 1);
  if (before.length < 1 || after.length < 1) return 0;
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const r = med(before) / med(after);
  return Math.abs(Math.log2(r));
}

/**
 * The best moment for the caption to swap. Before/after edits change everything at once on one frame: the music
 * drops, the picture's mood flips (dark to bright), the editing speeds up. So this scores every point in the middle
 * 60% of the clip by how sharply the sound, brightness and colour change level there and how much the editing pace
 * changes, prefers scene cuts, and snaps to the nearest cut. With nothing to go on, the cut nearest the middle.
 */
export function guessSwitch(duration: number, cuts: number[], series: Series[]): { at: number; why: string } {
  const lo = duration * 0.2;
  const hi = duration * 0.8;
  const mid = duration / 2;
  const nearestCut = (t: number, within: number) => {
    let best: number | null = null;
    for (const c of cuts) if (Math.abs(c - t) <= within && (best === null || Math.abs(c - t) < Math.abs(best - t))) best = c;
    return best;
  };
  const WEIGHT: Record<string, number> = { loudness: 1, highs: 1, brightness: 1, colour: 0.8 };
  const candidates = new Set<number>(cuts.filter((c) => c >= lo && c <= hi));
  for (let t = Math.ceil(lo * 10) / 10; t <= hi; t += 0.1) candidates.add(Math.round(t * 10) / 10);
  let best = { t: mid, score: 0, parts: [] as string[] };
  for (const t of candidates) {
    let score = 0;
    const parts: { name: string; v: number }[] = [];
    for (const s of series) {
      const v = Math.min(3, stepScore(s, t, 0, duration)) * (WEIGHT[s.name] ?? 1);
      score += v;
      parts.push({ name: s.name, v });
    }
    const onCut = cuts.includes(t);
    if (onCut) {
      const pace = Math.min(2, paceScore(cuts, t, duration));
      score += pace + 0.5;
      parts.push({ name: "editing pace", v: pace });
    }
    score -= (Math.abs(t - mid) / duration) * 0.5;
    if (score > best.score) best = { t, score, parts: parts.sort((a, b) => b.v - a.v).filter((p) => p.v > 0.6).map((p) => p.name).slice(0, 3) };
  }
  if (best.score > 1) {
    const snapped = cuts.includes(best.t) ? best.t : nearestCut(best.t, 0.35);
    const what = best.parts.length ? best.parts.join(", ") : "the picture and sound";
    return { at: snapped ?? best.t, why: `biggest change in ${what}${snapped !== null ? ", on a scene cut" : ""}` };
  }
  const inside = cuts.filter((c) => c >= lo && c <= hi);
  if (inside.length) return { at: inside.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a)), why: "the scene cut nearest the middle" };
  return { at: Math.round(mid * 10) / 10, why: "the middle of the clip" };
}

// ---------------------------------------------------------------------------
// The clip's own caption: text laid over the video stays put while the shots under it change, so it shows up as
// pixels that hardly move from one sample to the next but have sharp edges (letters). The caption is the widest such
// patch near the middle of the frame (a corner sticker or a meter doesn't count). Where that patch changes is where
// the meme flips from "before" to "after".
// ---------------------------------------------------------------------------

type Gray = { w: number; h: number; frames: Uint8Array[]; times: number[] };

async function grayFrames(file: string, p: Probe, opts: { count?: number; from?: number; to?: number; crop?: { x: number; y: number; w: number; h: number }; width?: number } = {}): Promise<Gray> {
  const from = opts.from ?? 0;
  const to = Math.min(opts.to ?? p.duration, p.duration);
  const span = Math.max(0.05, to - from);
  const rate = opts.count ? opts.count / span : p.fps;
  const w = opts.width ?? 144;
  const srcW = opts.crop ? opts.crop.w * p.width : p.width;
  const srcH = opts.crop ? opts.crop.h * p.height : p.height;
  const h = Math.max(2, Math.round(((srcH / srcW) * w) / 2) * 2);
  const vf = [
    ...(opts.crop ? [`crop=iw*${opts.crop.w.toFixed(4)}:ih*${opts.crop.h.toFixed(4)}:iw*${opts.crop.x.toFixed(4)}:ih*${opts.crop.y.toFixed(4)}`] : []),
    `fps=${rate.toFixed(4)}`,
    `scale=${w}:${h}`,
    "format=gray",
  ].join(",");
  const { stdout } = await ffmpeg(["-ss", from.toFixed(3), "-t", span.toFixed(3), "-i", file, "-an", "-vf", vf, "-f", "rawvideo", "-"], { timeoutMs: 90_000 });
  const size = w * h;
  const n = Math.floor(stdout.length / size);
  const frames: Uint8Array[] = [];
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    frames.push(new Uint8Array(stdout.subarray(i * size, (i + 1) * size)));
    times.push(from + (i + 0.5) / rate);
  }
  return { w, h, frames, times };
}

/** Pixels that barely change between samples yet have sharp edges: text and stickers laid over the clip. */
function overlayMask(g: Gray): Uint8Array {
  const { w, h, frames } = g;
  const n = frames.length;
  const mask = new Uint8Array(w * h);
  if (n < 4) return mask;
  const diffs = new Uint8Array(n - 1);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      for (let i = 1; i < n; i++) diffs[i - 1] = Math.abs(frames[i][k] - frames[i - 1][k]);
      diffs.sort();
      // still in at least 80% of the steps (a caption changes once or twice; the picture behind it keeps changing)
      if (diffs[Math.floor((n - 1) * 0.8)] >= 5) continue;
      let grad = 0;
      for (let i = 0; i < n; i++) {
        const f = frames[i];
        grad += Math.abs(f[k + 1] - f[k - 1]) + Math.abs(f[k + w] - f[k - w]);
      }
      if (grad / n > 30) mask[k] = 1;
    }
  }
  return mask;
}

type Rect = { x0: number; y0: number; x1: number; y1: number; n: number };

/** Patches of the mask (8-connected after growing each pixel by `grow`), as bounding boxes with their pixel counts. */
function patches(mask: Uint8Array, w: number, h: number, grow = 3): Rect[] {
  const grown = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mask[y * w + x])
        for (let dy = -grow; dy <= grow; dy++)
          for (let dx = -grow; dx <= grow; dx++) {
            const yy = y + dy;
            const xx = x + dx;
            if (yy >= 0 && yy < h && xx >= 0 && xx < w) grown[yy * w + xx] = 1;
          }
  const seen = new Uint8Array(w * h);
  const out: Rect[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!grown[start] || seen[start]) continue;
    const r: Rect = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % w;
      const y = (k - x) / w;
      if (mask[k]) {
        r.n++;
        r.x0 = Math.min(r.x0, x);
        r.y0 = Math.min(r.y0, y);
        r.x1 = Math.max(r.x1, x);
        r.y1 = Math.max(r.y1, y);
      }
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const kk = yy * w + xx;
          if (grown[kk] && !seen[kk]) {
            seen[kk] = 1;
            stack.push(kk);
          }
        }
    }
    if (r.n >= 12) out.push(r);
  }
  return out;
}

/** The caption among the overlay patches: wide, text-like and near the horizontal middle. Fractions of the clip. */
export function pickCaption(rects: Rect[], w: number, h: number): Box | null {
  let best: { r: Rect; score: number } | null = null;
  for (const r of rects) {
    const bw = (r.x1 - r.x0 + 1) / w;
    const bh = (r.y1 - r.y0 + 1) / h;
    const cx = (r.x0 + r.x1 + 1) / 2 / w;
    if (bw < 0.12 || bh > 0.35 || bw / bh < 1.6) continue;
    if (Math.abs(cx - 0.5) > 0.2) continue;
    const score = r.n * (1 - Math.abs(cx - 0.5) * 2);
    if (!best || score > best.score) best = { r, score };
  }
  if (!best) return null;
  // the lines of a multi-line caption can come out as separate patches: take in the ones just above and below
  let { x0, y0, x1, y1 } = best.r;
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of rects) {
      const overlapX = Math.min(x1, r.x1) - Math.max(x0, r.x0);
      const gap = Math.max(r.y0 - y1, y0 - r.y1);
      const cx = (r.x0 + r.x1 + 1) / 2 / w;
      if (overlapX > 0 && gap > 0 && gap < h * 0.05 && Math.abs(cx - 0.5) < 0.25 && (r.x0 < x0 || r.y0 < y0 || r.x1 > x1 || r.y1 > y1)) {
        x0 = Math.min(x0, r.x0);
        y0 = Math.min(y0, r.y0);
        x1 = Math.max(x1, r.x1);
        y1 = Math.max(y1, r.y1);
        changed = true;
      }
    }
  }
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}

/** Mean change inside `area` between consecutive frames (only the pixels set in `mask`, when given). */
function areaChanges(g: Gray, area: Box, mask?: Uint8Array): number[] {
  const x0 = Math.floor(area.x * g.w);
  const y0 = Math.floor(area.y * g.h);
  const x1 = Math.min(g.w, Math.ceil((area.x + area.w) * g.w));
  const y1 = Math.min(g.h, Math.ceil((area.y + area.h) * g.h));
  const out: number[] = [];
  for (let i = 1; i < g.frames.length; i++) {
    let sum = 0;
    let n = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const k = y * g.w + x;
        if (mask && !mask[k]) continue;
        sum += Math.abs(g.frames[i][k] - g.frames[i - 1][k]);
        n++;
      }
    out.push(n ? sum / n : 0);
  }
  return out;
}

export type CaptionFind = {
  /** The clip's caption, fractions of the clip's own picture. */
  box: Box | null;
  /** When that caption changes (the switch), if it does. */
  changeAt: number | null;
};

/** Finds the clip's own caption and the moment it changes. */
export async function findCaption(file: string, p: Probe, cuts: number[]): Promise<CaptionFind> {
  const samples = await grayFrames(file, p, { count: Math.min(40, Math.max(12, Math.round(p.duration * 2))) });
  if (samples.frames.length < 6) return { box: null, changeAt: null };
  const mask = overlayMask(samples);
  const box = pickCaption(patches(mask, samples.w, samples.h), samples.w, samples.h);
  if (!box) return { box: null, changeAt: null };
  // which pair of samples the caption changed between, read on its letters only (the shots behind them change at
  // every cut; the letters change once)
  const ch = areaChanges(samples, box, mask);
  const lo = p.duration * 0.1;
  const hi = p.duration * 0.9;
  let k = -1;
  for (let i = 0; i < ch.length; i++) {
    const t = samples.times[i + 1];
    if (t < lo || t > hi) continue;
    if (k < 0 || ch[i] > ch[k]) k = i;
  }
  const sorted = [...ch].sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 2)];
  if (k < 0 || ch[k] < Math.max(8, typical * 3)) return { box, changeAt: null };
  // the exact frame: every frame between those two samples, just the caption area
  const pad = 0.02;
  const crop = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), w: Math.min(1 - Math.max(0, box.x - pad), box.w + pad * 2), h: Math.min(1 - Math.max(0, box.y - pad), box.h + pad * 2) };
  const fine = await grayFrames(file, p, { from: samples.times[k] - 0.1, to: samples.times[k + 1] + 0.1, crop, width: 96 });
  const fch = areaChanges(fine, { x: 0, y: 0, w: 1, h: 1 });
  let j = 0;
  for (let i = 1; i < fch.length; i++) if (fch[i] > fch[j]) j = i;
  // frame j+1 is the first one with the new caption; its start time is its index over the frame rate
  let at = Math.floor((fine.times[j + 1] - 0.5 / p.fps) * p.fps + 0.25) / p.fps;
  const cut = cuts.find((c) => Math.abs(c - at) < 1.5 / p.fps);
  if (cut !== undefined) at = cut;
  return { box, changeAt: Math.round(at * 1000) / 1000 };
}

/**
 * Where the new plate goes on the 1080x1920 frame: over the clip's caption with some room around it, and wide enough
 * for the new caption at `textSize`.
 */
export function plateFor(caption: Box | null, src: { width: number; height: number }, texts: string[], textSize: number): Box {
  const rect = videoRect(src.width, src.height);
  const lines = texts.map((t) => t.split("\n"));
  const textW = Math.max(8, ...lines.flat().map((l) => l.trim().length)) * textSize * 0.52 + 70;
  const textH = Math.max(1, ...lines.map((l) => l.length)) * textSize * 1.3 + 50;
  let x: number, y: number, w: number, h: number;
  if (caption) {
    // the caption in frame fractions, grown on every side
    const cx0 = rect.x + caption.x * rect.w;
    const cy0 = rect.y + caption.y * rect.h;
    const cw = caption.w * rect.w;
    const ch = caption.h * rect.h;
    // centred captions (nearly all of them) get a centred plate, as wide as their farther edge needs: the finder can
    // miss a short word at one end, and the plate has to hide it too
    const mid = cx0 + cw / 2;
    const centred = Math.abs(mid - 0.5) < 0.15;
    const span = centred ? 2 * Math.max(0.5 - cx0, cx0 + cw - 0.5) : cw;
    w = Math.max(span + 0.1, textW / OUT_W);
    h = Math.max(ch + 0.04, textH / OUT_H);
    x = (centred ? 0.5 : mid) - w / 2;
    y = cy0 + ch / 2 - h / 2;
  } else {
    w = textW / OUT_W;
    h = textH / OUT_H;
    x = 0.5 - w / 2;
    y = rect.y + rect.h * 0.55 - h / 2;
  }
  w = Math.min(w, 0.98);
  h = Math.min(h, 0.5);
  return { x: Math.min(Math.max(x, 0), 1 - w), y: Math.min(Math.max(y, 0), 1 - h), w, h };
}

/** One frame as JPEG at most `maxEdge` px on its long side (for the caption finder). */
export async function frameAt(file: string, t: number, maxEdge = 1024): Promise<{ jpeg: Buffer; width: number; height: number } | null> {
  const { stdout, code } = await ffmpeg(
    ["-ss", t.toFixed(3), "-i", file, "-frames:v", "1", "-vf", `scale='if(gt(iw,ih),min(${maxEdge},iw),-2)':'if(gt(iw,ih),-2,min(${maxEdge},ih))'`, "-f", "image2pipe", "-vcodec", "mjpeg", "-q:v", "3", "-"],
    { timeoutMs: 30_000 },
  );
  if (code !== 0 || stdout.length < 100) return null;
  // JPEG SOF0/SOF2 marker carries the size
  for (let i = 2; i < stdout.length - 9; i++) {
    if (stdout[i] === 0xff && (stdout[i + 1] === 0xc0 || stdout[i + 1] === 0xc2)) {
      return { jpeg: stdout, height: stdout.readUInt16BE(i + 5), width: stdout.readUInt16BE(i + 7) };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------

const cs = (t: number) => {
  const c = Math.max(0, Math.floor(t * 100 + 1e-6));
  const h = Math.floor(c / 360000);
  const m = Math.floor((c % 360000) / 6000);
  const s = Math.floor((c % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}`;
};

/** Text for an ASS event: braces and backslashes can't start override tags, line breaks become \N. */
const assText = (s: string) =>
  s
    .replace(/\\/g, "\u29F5")
    .replace(/[{}]/g, (c) => (c === "{" ? "(" : ")"))
    .split("\n")
    .map((l) => l.trim())
    .join("\\N");

/** A rounded rectangle as an ASS vector drawing, w x h px, corner radius r. */
function roundedRect(w: number, h: number, r: number) {
  const R = Math.min(r, w / 2, h / 2);
  const n = (x: number) => Math.round(x);
  return [
    `m ${n(R)} 0`,
    `l ${n(w - R)} 0`,
    `b ${n(w)} 0 ${n(w)} 0 ${n(w)} ${n(R)}`,
    `l ${n(w)} ${n(h - R)}`,
    `b ${n(w)} ${n(h)} ${n(w)} ${n(h)} ${n(w - R)} ${n(h)}`,
    `l ${n(R)} ${n(h)}`,
    `b 0 ${n(h)} 0 ${n(h)} 0 ${n(h - R)}`,
    `l 0 ${n(R)}`,
    `b 0 0 0 0 ${n(R)} 0`,
  ].join(" ");
}

/** The subtitle file that draws the plate and the two captions on the 1080x1920 frame. */
export function buildAss(spec: ReelSpec, duration: number): string {
  const px = { x: spec.box.x * OUT_W, y: spec.box.y * OUT_H, w: spec.box.w * OUT_W, h: spec.box.h * OUT_H };
  const alpha = Math.round((1 - spec.opacity) * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
  const end = duration + 1;
  const sw = Math.min(Math.max(spec.switchAt, 0), duration);
  const cx = Math.round(px.x + px.w / 2);
  const cy = Math.round(px.y + px.h / 2);
  const lines: string[] = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${OUT_W}`,
    `PlayResY: ${OUT_H}`,
    "WrapStyle: 2",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Cap,Instrument Sans,${spec.textSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,${cs(0)},${cs(end)},Cap,,0,0,0,,{\\an7\\pos(${Math.round(px.x)},${Math.round(px.y)})\\p1\\bord0\\shad0\\1c&H0C0C0C&\\1a&H${alpha}&}${roundedRect(px.w, px.h, 26)}{\\p0}`,
  ];
  const cap = (from: number, to: number, s: string) => {
    if (to - from < 0.005 || !s.trim()) return;
    lines.push(`Dialogue: 1,${cs(from)},${cs(to)},Cap,,0,0,0,,{\\an5\\pos(${cx},${cy})\\q2}${assText(s)}`);
  };
  cap(0, sw, spec.before);
  cap(sw, end, spec.after);
  return lines.join("\n") + "\n";
}

/** The plate's area on the scaled clip (before padding), for smudging out what's under it; null when it misses the clip. */
function underPlate(box: Box, rect: Box, sw: number, sh: number) {
  const x0 = Math.max(box.x, rect.x);
  const y0 = Math.max(box.y, rect.y);
  const x1 = Math.min(box.x + box.w, rect.x + rect.w);
  const y1 = Math.min(box.y + box.h, rect.y + rect.h);
  if (x1 <= x0 || y1 <= y0) return null;
  const toX = (f: number) => ((f - rect.x) / rect.w) * sw;
  const toY = (f: number) => ((f - rect.y) / rect.h) * sh;
  // delogo needs the area strictly inside the picture
  const x = Math.max(1, Math.floor(toX(x0)));
  const y = Math.max(1, Math.floor(toY(y0)));
  const w = Math.min(sw - 2 - x, Math.ceil(toX(x1)) - x);
  const h = Math.min(sh - 2 - y, Math.ceil(toY(y1)) - y);
  return w > 4 && h > 4 ? { x, y, w, h } : null;
}

/** The ffmpeg video filter for an edit: scale to the frame width, smudge under the plate, letterbox, draw the ASS. */
export function videoFilter(spec: ReelSpec, src: { width: number; height: number }, assPath: string, fontsDir: string) {
  const rect = videoRect(src.width, src.height);
  const sw = Math.round(rect.w * OUT_W / 2) * 2;
  const sh = Math.round(rect.h * OUT_H / 2) * 2;
  const px = Math.round(rect.x * OUT_W);
  const py = Math.round(rect.y * OUT_H);
  const esc = (p: string) => p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
  const parts = [`scale=${sw}:${sh}:flags=lanczos`, "setsar=1"];
  const under = spec.hideUnder ? underPlate(spec.box, rect, sw, sh) : null;
  if (under) parts.push(`delogo=x=${under.x}:y=${under.y}:w=${under.w}:h=${under.h}`);
  parts.push(`pad=${OUT_W}:${OUT_H}:${px}:${py}:black`, `ass='${esc(assPath)}':fontsdir='${esc(fontsDir)}'`, "format=yuv420p");
  return parts.join(",");
}

export function reelFontsDir() {
  return process.env.REEL_MAKER_FONTS_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "assets", "reel-maker-fonts");
}

/**
 * A private fontconfig that knows only the caption font. Vercel's functions have no /etc/fonts and no fonts at all;
 * without this, libass there drew nothing (no plate, no caption) while the render still "succeeded".
 */
async function fontConfig(workDir: string) {
  const cache = path.join(workDir, "fc-cache");
  await mkdir(cache, { recursive: true });
  const conf = path.join(workDir, "fonts.conf");
  await writeFile(conf, `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n  <dir>${reelFontsDir()}</dir>\n  <cachedir>${cache}</cachedir>\n</fontconfig>\n`);
  return conf;
}

/** Renders the edit to `out` (H.264 + AAC, 1080x1920, the clip's own sound). */
export async function renderEdit(input: { file: string; out: string; assPath: string; spec: ReelSpec; probe: Probe; signal?: AbortSignal }) {
  const { file, out, assPath, spec, probe: p } = input;
  const fontsConf = await fontConfig(path.dirname(assPath));
  const vf = videoFilter(spec, p, assPath, reelFontsDir());
  const args = ["-y", "-i", file, "-map", "0:v:0", ...(p.hasAudio ? ["-map", "0:a:0"] : []), "-vf", vf];
  if (p.fps > 60 || !Number.isFinite(p.fps)) args.push("-r", "30");
  args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-profile:v", "high", "-pix_fmt", "yuv420p");
  if (p.hasAudio) args.push("-c:a", "aac", "-b:a", "192k");
  args.push("-movflags", "+faststart", out);
  const r = await ffmpeg(args, { timeoutMs: 270_000, signal: input.signal, env: { ...process.env, FONTCONFIG_FILE: fontsConf } });
  if (r.code !== 0) throw new MediaError(`The render failed: ${r.stderr.split("\n").filter(Boolean).slice(-3).join(" ").slice(0, 400)}`);
  await checkPlate(out, spec, p.duration);
}

/**
 * Looks at the finished video: the plate has to be there, dark, on a frame before and a frame after the switch. A
 * render where the captions didn't draw fails here instead of being handed over looking fine.
 */
export async function checkPlate(out: string, spec: ReelSpec, duration: number) {
  if (spec.opacity < 0.5) return;
  const b = spec.box;
  const crop = `crop=${Math.round(b.w * OUT_W)}:${Math.round(b.h * OUT_H)}:${Math.round(b.x * OUT_W)}:${Math.round(b.y * OUT_H)}`;
  const times = [Math.min(spec.switchAt / 2, duration - 0.1), Math.min((spec.switchAt + duration) / 2, duration - 0.1)].filter((t) => t > 0);
  for (const t of times) {
    const { stdout } = await ffmpeg(["-ss", t.toFixed(3), "-i", out, "-frames:v", "1", "-vf", `${crop},scale=96:-2,format=gray`, "-f", "rawvideo", "-"], { timeoutMs: 30_000 });
    if (stdout.length < 100) throw new MediaError("The render couldn't be checked. Try again.");
    const px = Uint8Array.from(stdout).sort();
    // three quarters of the plate is background (the letters are the rest): all of it has to be dark
    const dark = px[Math.floor(px.length * 0.75)];
    const bright = px[Math.floor(px.length * 0.995)];
    // a drawn plate: mostly dark, with the white letters on it
    const limit = 255 * (1 - spec.opacity) + 40;
    if (dark > limit || (bright < 150 && (t < spec.switchAt ? spec.before : spec.after).trim())) {
      throw new MediaError("The caption box didn't come out in the video, so it wasn't kept. Try again, and tell Claude if it keeps happening.");
    }
  }
}
