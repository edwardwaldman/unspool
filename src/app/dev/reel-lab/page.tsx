import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { SAMPLE_SPOOL } from "@/lib/sample";
import { normalizeReelScript, type ReelScript } from "@/lib/schema";
import { LabPlayer } from "./lab-player";

// Reel lab, step 2 (development only): plays a saved script in the real player, so a generated reel can be
// looked at, screenshotted and judged. /dev/reel-lab?file=<doc>/reel-1.json (relative to scripts/reel-lab/out).
export default async function ReelLab({ searchParams }: PageProps<"/dev/reel-lab">) {
  if (process.env.NODE_ENV !== "development" && process.env.REEL_LAB !== "1") notFound();
  const { file, raw, sample, gate, multi, net, speech, lead, tail } = await searchParams;
  // ?speech=1: a locally made spoken voiceover (./speech) instead of the silent clock; ?lead= / ?tail= set the silence
  // (seconds) before and after the words in every clip, like the real voice clips have.
  const voice = speech === "1" ? { lead: lead ? Number(lead) : undefined, tail: tail ? Number(tail) : undefined } : undefined;
  // ?sample=N plays the built-in sample reel N (no file needed); ?gate=1 shows it as a signed-out preview (play gate).
  const sampled = sample ? SAMPLE_SPOOL.reels.find((r) => r.index === Number(sample))?.script : undefined;
  if (sampled) return <LabPlayer script={sampled} gate={gate === "old" ? "old" : gate === "1"} multi={multi === "1"} speech={voice} siblings={SAMPLE_SPOOL.reels} />;
  const root = path.resolve("scripts/reel-lab/out");
  const target = path.resolve(root, String(file ?? ""));
  if (!file || !target.startsWith(root + path.sep) || !fs.existsSync(target)) notFound();
  const stored = JSON.parse(fs.readFileSync(target, "utf8")) as ReelScript;
  // gen.ts saves the plan beside the reels: its titles and hooks stand in for the document's other reels.
  const planFile = path.join(path.dirname(target), "plan.json");
  const siblings = fs.existsSync(planFile) ? ((JSON.parse(fs.readFileSync(planFile, "utf8")) as { reels?: { index: number; title: string; hook: string }[] }).reels ?? []) : [];
  // ?raw=1 plays the script as stored; by default it goes through today's normalizer, like a freshly written reel.
  return <LabPlayer script={raw ? stored : normalizeReelScript(stored, { maxBeats: 9 })} gate={gate === "old" ? "old" : gate === "1"} multi={multi === "1" || net === "1"} net={net === "1"} speech={voice} siblings={siblings} />;
}
