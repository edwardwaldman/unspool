#!/usr/bin/env node
// Post one of our own videos as an Instagram Story (owner 2026-12-15: "make stories can you post those?").
// Stories go mostly to followers, so they carry the sales and demo videos; the viral reels are the top of the funnel.
// Instagram Stories take no caption, link sticker or poll through the API: the video itself must say unspool.cc.
//
//   node scripts/social/ig-story.mjs --ad snap-a-page [--at 2026-12-16T23:00:00Z] [--dry]
//   node scripts/social/ig-story.mjs --list          (stories posted so far)
//
// The Ayrshare key is added by the network proxy; this script never reads or prints one.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

// Node's built-in fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1: re-run self with it (as autoposter.mjs does)
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== "1") {
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status ?? 1);
}

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const ADS = path.join(ROOT, "social/ads.json");
const LOG = path.join(ROOT, "social/ig-stories.json");
const API = "https://api.ayrshare.com/api";
const REPO_RAW = "https://raw.githubusercontent.com/edwardwaldman/unspool";
const BRANCH = "claude/modest-ptolemy-wumgm8";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
    return acc;
  }, []),
);
const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
const log = readJson(LOG, { note: "Instagram Stories posted by scripts/social/ig-story.mjs (24 h, followers mostly).", stories: [] });

if (args.list) {
  console.log(JSON.stringify(log.stories, null, 1));
  process.exit(0);
}
const raw = readJson(ADS, []);
const ads = Array.isArray(raw) ? raw : raw.ads;
const ad = ads.find((a) => a.id === args.ad);
if (!ad) throw new Error(`no ad ${args.ad}`);
if (!ad.file) throw new Error(`${ad.id} has no file`);
// pin the media to the last pushed commit that has this file, so the link never changes
const sha = execFileSync("git", ["log", "-1", "--format=%H", `origin/${BRANCH}`, "--", ad.file], { cwd: ROOT, encoding: "utf8" }).trim();
if (!sha) throw new Error(`${ad.file} is not on the pushed branch`);
const mediaUrl = `${REPO_RAW}/${sha}/${ad.file}`;
const body = { post: ad.id, platforms: ["instagram"], mediaUrls: [mediaUrl], instagramOptions: { stories: true } };
if (args.at) body.scheduleDate = new Date(args.at).toISOString();
if (args.dry) {
  console.log(JSON.stringify({ dry: true, body }, null, 1));
  process.exit(0);
}
const res = await fetch(`${API}/post`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const json = await res.json().catch(() => ({}));
const entry = {
  ad: ad.id,
  at: body.scheduleDate || new Date().toISOString(),
  media_url: mediaUrl,
  ayrshare_id: json.id || null,
  status: res.ok && json.status !== "error" ? (body.scheduleDate ? "scheduled" : "sent") : "error",
  error: res.ok && json.status !== "error" ? undefined : JSON.stringify(json.errors || json).slice(0, 300),
};
log.stories.push(entry);
fs.writeFileSync(LOG, JSON.stringify(log, null, 2) + "\n");
console.log(JSON.stringify({ http: res.status, ...entry, post_ids: json.postIds }, null, 1));
