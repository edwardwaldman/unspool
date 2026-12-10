#!/usr/bin/env node
// Adds finished rage-story shorts (brand/ads/shorts/ready/<id>.json, written by the shorts pipeline once a short passes
// its checks) to social/ads.json and to the Instagram queue in social/log.json. The owner, 2026-12-09: "Post the stories
// 3 times an hour make new stories and make sure they are always different for the next 24h".
// Skips anything already in ads.json, anything whose mp4 is missing, and anything that fails the ad rules
// (story-series, says_snap_line, ElevenLabs voice). Prints what it added as JSON.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const READY = path.join(ROOT, "brand/ads/shorts/ready");
const ADS = path.join(ROOT, "social/ads.json");
const LOG = path.join(ROOT, "social/log.json");
const dry = process.argv.includes("--dry");

const readJson = (f) => JSON.parse(readFileSync(f, "utf8"));
const writeJson = (f, v) => writeFileSync(f, JSON.stringify(v, null, 1) + "\n");

const adsDoc = readJson(ADS);
const ads = Array.isArray(adsDoc) ? adsDoc : adsDoc.ads;
const log = readJson(LOG);
const have = new Set(ads.map((a) => a.id));
const out = { added: [], recut: [], skipped: [] };
// a finished mp4 opens in ffprobe; one still being written (no moov atom yet) does not
const playable = (f) => Boolean(f) && existsSync(path.join(ROOT, f)) && spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(ROOT, f)]).status === 0;

const files = existsSync(READY) ? readdirSync(READY).filter((f) => f.endsWith(".json")).sort() : [];
for (const f of files) {
  const e = readJson(path.join(READY, f));
  const why = !e.id ? "no id"
    : have.has(e.id) ? null
    : !e.file || !existsSync(path.join(ROOT, e.file)) ? `mp4 missing (${e.file})`
    : !playable(e.file) ? `mp4 not playable yet (${e.file}), still being written?`
    : e.format !== "story-series" ? `format ${e.format}, Instagram takes story-series only`
    : e.says_snap_line !== true ? "says_snap_line is not true (rule 0)"
    : e.voice_engine !== "elevenlabs" ? "voice is not ElevenLabs"
    : null;
  if (have.has(e.id)) {
    // a re-cut with the "You guys chose ___" opener (the owner, 2026-12-09): copy the opener fields onto the library
    // entry, and free its Instagram queue slot if the old cut's post was cancelled, so the re-cut gets scheduled
    const cur = ads.find((a) => a.id === e.id);
    if (e.opens_you_chose === true && (!cur.opens_you_chose || (e.opener_bg && e.opener_bg !== cur.opener_bg)) && e.says_snap_line === true && playable(e.file)) {
      for (const k of ["opens_you_chose", "opens_you_chose_line", "opener_bg", "duration_s", "elevenlabs_characters", "elevenlabs_characters_why", "says_snap_line_note", "voice_why"]) if (e[k] !== undefined) cur[k] = e[k];
      cur.eligible = true;
      for (const q of (log.config.queued_ads || []).filter((x) => x.ad === e.id)) {
        const id = (q.done || {}).instagram;
        const post = id && log.posts.find((x) => x.ayrshare_id === id);
        if (id && post && post.status === "deleted") delete q.done.instagram;
      }
      out.recut.push({ id: e.id, line: e.opens_you_chose_line, duration_s: e.duration_s });
    }
    continue;
  }
  if (why) { out.skipped.push({ id: e.id || f, why }); continue; }
  e.family = e.family || e.id;
  e.eligible = true;
  ads.unshift(e);
  have.add(e.id);
  log.config.queued_ads = log.config.queued_ads || [];
  if (!log.config.queued_ads.some((q) => q.ad === e.id)) {
    log.config.queued_ads.push({ ad: e.id, platforms: ["instagram"], done: {}, why: 'owner 2026-12-09: "Post the stories 3 times an hour make new stories" (rage-story short)' });
  }
  out.added.push({ id: e.id, duration_s: e.duration_s });
}
if ((out.added.length || out.recut.length) && !dry) {
  log.decisions = log.decisions || [];
  if (out.recut.length) log.decisions.push({ at: new Date().toISOString(), kind: "schedule", platform: "instagram", decision: `re-cut with the "You guys chose" opener, back in the Instagram queue: ${out.recut.map((a) => a.id).join(", ")}`, why: 'owner 2026-12-09: "every story must start with you guys chose ___"' });
  if (out.added.length)
  log.decisions.push({ at: new Date().toISOString(), kind: "schedule", platform: "instagram", decision: `added ${out.added.length} new rage-story short(s) to the library and the Instagram queue: ${out.added.map((a) => a.id).join(", ")}`, why: 'owner 2026-12-09: "Post the stories 3 times an hour make new stories and make sure they are always different"' });
  writeJson(ADS, adsDoc);
  writeJson(LOG, log);
}
console.log(JSON.stringify(out, null, 1));
