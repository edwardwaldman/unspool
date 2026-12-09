#!/usr/bin/env node
// Adds finished rage-story shorts (brand/ads/shorts/ready/<id>.json, written by the shorts pipeline once a short passes
// its checks) to social/ads.json and to the Instagram queue in social/log.json. The owner, 2026-12-09: "Post the stories
// 3 times an hour make new stories and make sure they are always different for the next 24h".
// Skips anything already in ads.json, anything whose mp4 is missing, and anything that fails the ad rules
// (story-series, says_snap_line, ElevenLabs voice). Prints what it added as JSON.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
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
const out = { added: [], skipped: [] };

const files = existsSync(READY) ? readdirSync(READY).filter((f) => f.endsWith(".json")).sort() : [];
for (const f of files) {
  const e = readJson(path.join(READY, f));
  const why = !e.id ? "no id"
    : have.has(e.id) ? null
    : !e.file || !existsSync(path.join(ROOT, e.file)) ? `mp4 missing (${e.file})`
    : e.format !== "story-series" ? `format ${e.format}, Instagram takes story-series only`
    : e.says_snap_line !== true ? "says_snap_line is not true (rule 0)"
    : e.voice_engine !== "elevenlabs" ? "voice is not ElevenLabs"
    : null;
  if (have.has(e.id)) continue;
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
if (out.added.length && !dry) {
  log.decisions = log.decisions || [];
  log.decisions.push({ at: new Date().toISOString(), kind: "schedule", platform: "instagram", decision: `added ${out.added.length} new rage-story short(s) to the library and the Instagram queue: ${out.added.map((a) => a.id).join(", ")}`, why: 'owner 2026-12-09: "Post the stories 3 times an hour make new stories and make sure they are always different"' });
  writeJson(ADS, adsDoc);
  writeJson(LOG, log);
}
console.log(JSON.stringify(out, null, 1));
