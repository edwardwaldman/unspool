import "server-only";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { splitWords } from "@/lib/timing";

// Reel lab only (development): a stand-in voiceover made locally with ffmpeg's flite voice, so the lab can test real
// <audio> playback, pauses between lines and caption sync without the paid voice service. Each word is spoken on its
// own and joined with set gaps, so every word's start time is known exactly (the real clips get theirs from Whisper).

const RATE = 16000;
const DIR = path.join(os.tmpdir(), "reel-lab-speech");

export const labEnabled = () => process.env.NODE_ENV === "development" || process.env.REEL_LAB === "1";

export type LabClip = { url: string; duration: number; words: number[] };

function run(cmd: string, args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    const out: Buffer[] = [];
    let err = "";
    p.stdout.on("data", (d: Buffer) => out.push(d));
    p.stderr.on("data", (d: Buffer) => (err += d.toString()));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`${cmd} exited ${code}: ${err.slice(0, 300)}`))));
  });
}

const words = new Map<string, Int16Array>();

async function spokenWord(word: string): Promise<Int16Array> {
  const hit = words.get(word);
  if (hit) return hit;
  const said = word.replace(/[*#^~_]/g, "").trim();
  if (!/[\p{L}\p{N}]/u.test(said)) return new Int16Array(0);
  await fs.mkdir(DIR, { recursive: true });
  const file = path.join(DIR, `w-${createHash("sha1").update(said).digest("hex")}.txt`);
  await fs.writeFile(file, said);
  const pcm = await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", `flite=textfile=${file}:voice=slt`, "-ar", String(RATE), "-ac", "1", "-f", "s16le", "-"]);
  const all = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.byteLength & ~1)));
  // Trim flite's own silence at both ends: the gaps between words are set below.
  let a = 0;
  let b = all.length - 1;
  while (a < all.length && Math.abs(all[a]) < 300) a++;
  while (b > a && Math.abs(all[b]) < 300) b--;
  const trimmed = all.slice(Math.max(0, a - 60), Math.min(all.length, b + 60));
  words.set(word, trimmed);
  return trimmed;
}

function wav(samples: Int16Array): Buffer {
  const data = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** One segment's clip: `lead`/`tail` seconds of silence around the words, like a real voice clip has. */
export async function labClip(text: string, opts: { lead: number; tail: number }): Promise<{ id: string; duration: number; words: number[] }> {
  const id = createHash("sha1").update(JSON.stringify([text, opts.lead, opts.tail, RATE])).digest("hex").slice(0, 20);
  const meta = path.join(DIR, `${id}.json`);
  const cached = await fs.readFile(meta, "utf8").then((s) => JSON.parse(s) as { duration: number; words: number[] }).catch(() => null);
  if (cached) return { id, ...cached };
  const list = splitWords(text);
  const parts: Int16Array[] = [];
  const starts: number[] = [];
  let at = Math.round(opts.lead * RATE);
  parts.push(new Int16Array(at));
  for (const w of list) {
    const s = await spokenWord(w);
    starts.push(at / RATE);
    parts.push(s);
    at += s.length;
    // A short gap between words, longer after a comma and longer still after a full stop.
    const gap = /[.!?]["')\]]*$/.test(w) ? 0.3 : /[,;:—–-]["')\]]*$/.test(w) ? 0.16 : 0.06;
    const g = new Int16Array(Math.round(gap * RATE));
    parts.push(g);
    at += g.length;
  }
  const tail = new Int16Array(Math.round(opts.tail * RATE));
  parts.push(tail);
  at += tail.length;
  const total = new Int16Array(at);
  let o = 0;
  for (const p of parts) {
    total.set(p, o);
    o += p.length;
  }
  const duration = at / RATE;
  const fractions = starts.map((s) => Math.min(1, s / duration));
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${id}.wav`), wav(total));
  await fs.writeFile(meta, JSON.stringify({ duration, words: fractions }));
  return { id, duration, words: fractions };
}

export async function labWav(id: string): Promise<Buffer | null> {
  if (!/^[0-9a-f]{20}$/.test(id)) return null;
  return fs.readFile(path.join(DIR, `${id}.wav`)).catch(() => null);
}
