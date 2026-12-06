#!/usr/bin/env node
// Hashtag research from official sources, for social/tag-bank.json.
//
//   node scripts/social/tag-research.mjs youtube [--days 30] [--write]
//       YouTube Data API v3: search.list (type=video, videoDuration=short, order=viewCount, last N days)
//       for a set of study queries, then videos.list for views, date, duration, tags and the creator's
//       paid-promotion declaration. Keeps Shorts (<= 180 s), marks each video organic or not, counts
//       hashtags on organic videos only. Costs about 100 quota units per query (free quota: 10,000/day).
//       Key: YOUTUBE_API_KEY env var, or a network secret on www.googleapis.com (header X-goog-api-key)
//       that the proxy adds. The key is never printed or written anywhere.
//   node scripts/social/tag-research.mjs tiktok-volume [--tags a,b,c]
//       Ayrshare /hashtags/recommend: TikTok post and view totals per hashtag (tag level, no videos).
//       Uses the Ayrshare key the proxy already adds.
//
// Output goes to social/tag-research/<source>-<date>.json. With --write, `youtube` also replaces the
// YouTube part of social/tag-bank.json (only when it finds 30+ organic Shorts; otherwise the bank is kept).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== "1") {
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status ?? 1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BANK = path.join(ROOT, "social/tag-bank.json");
const OUT_DIR = path.join(ROOT, "social/tag-research");
const YT = "https://www.googleapis.com/youtube/v3";

const QUERIES = ["study tips", "how to study", "exam prep", "studytok", "study hacks", "finals week", "college study tips", "study motivation"];
// Tags that say nothing about the niche, or only describe the format: kept out of posts.
const GENERIC = new Set(["fyp", "foryou", "foryoupage", "viral", "trending", "explore", "xyzbca", "fypシ", "viralvideo", "funny", "meme", "memes"]);
const FORMAT = new Set(["shorts", "short", "shortsfeed", "youtubeshorts", "ytshorts", "shortvideo", "shortsvideo"]);
// Words in a title, description or tag that mark a post as an ad, a paid partnership or a promo.
const AD_MARKERS = [
  /(^|[^a-z])#(ad|ads|sponsored|sponsor|paidpartnership|partner|partnership|promo|gifted|affiliate)\b/i,
  /\bsponsored by\b/i, /\bpaid partnership\b/i, /\bthanks to .{1,40} for sponsoring\b/i,
  /\b(use|with) (my )?code\b/i, /\bpromo code\b/i, /\bdiscount code\b/i, /\baffiliate link/i,
];

function flags() {
  const out = {};
  const a = process.argv.slice(3);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith("--")) continue;
    const k = a[i].slice(2);
    out[k] = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : true;
  }
  return out;
}

const today = () => new Date().toISOString().slice(0, 10);
const write = (f, d) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(d, null, 2) + "\n"); };

async function yt(endpoint, params) {
  const url = new URL(`${YT}/${endpoint}`);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, String(v));
  const headers = {};
  if (process.env.YOUTUBE_API_KEY) headers["X-goog-api-key"] = process.env.YOUTUBE_API_KEY; // else the proxy adds it
  const r = await fetch(url, { headers });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason = j?.error?.errors?.[0]?.reason || j?.error?.status || r.status;
    const msg = (j?.error?.message || "").replace(/key=[^&\s]+/g, "key=…");
    const hint = !process.env.YOUTUBE_API_KEY && [400, 401, 403].includes(r.status)
      ? " No YouTube key found: set YOUTUBE_API_KEY, or add a network secret for www.googleapis.com (header X-goog-api-key)." : "";
    throw new Error(`YouTube ${endpoint} failed (${r.status} ${reason}): ${msg}${hint}`);
  }
  return j;
}

function isoSeconds(d) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || "");
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null;
}

const hashtagsIn = (text) => [...new Set([...(text || "").matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase()))];

function organicCheck(v) {
  if (v.paidProductPlacementDetails?.hasPaidProductPlacement) return { organic: false, basis: "creator declared paid promotion (YouTube paidProductPlacementDetails)" };
  const text = [v.snippet?.title, v.snippet?.description, ...(v.snippet?.tags || []).map((t) => `#${t}`)].join("\n");
  const hit = AD_MARKERS.find((re) => re.test(text));
  if (hit) return { organic: false, basis: `ad or promo wording in title/description (${hit.source.slice(0, 40)})` };
  return { organic: true, basis: "no paid-promotion declaration and no ad or promo wording" };
}

function countTags(videos, key = "hashtags") {
  const by = new Map();
  for (const v of videos) {
    for (const t of v[key]) {
      const e = by.get(t) || { tag: t, video_count: 0, creators: new Set(), total_views: 0, sources: [] };
      e.video_count++; e.creators.add(v.creator); e.total_views += v.views || 0;
      e.sources.push({ url: v.url, creator: v.creator, views: v.views, posted: v.posted });
      by.set(t, e);
    }
  }
  return [...by.values()]
    .map((e) => ({ tag: e.tag, video_count: e.video_count, creator_count: e.creators.size, total_views: e.total_views, sources: e.sources.sort((a, b) => b.views - a.views) }))
    .sort((a, b) => b.video_count - a.video_count || b.total_views - a.total_views);
}

async function cmdYoutube(f) {
  const days = Number(f.days || 30);
  const after = new Date(Date.now() - days * 864e5).toISOString();
  const ids = new Map(); // videoId -> first query that found it
  const log = [];
  for (const q of QUERIES) {
    const s = await yt("search", { part: "snippet", type: "video", videoDuration: "short", order: "viewCount", publishedAfter: after, maxResults: 50, relevanceLanguage: "en", regionCode: "US", safeSearch: "moderate", q });
    const found = (s.items || []).map((i) => i.id?.videoId).filter(Boolean);
    for (const id of found) if (!ids.has(id)) ids.set(id, q);
    log.push({ query: q, results: found.length });
  }
  const all = [];
  const list = [...ids.keys()];
  for (let i = 0; i < list.length; i += 50) {
    const r = await yt("videos", { part: "snippet,statistics,contentDetails,paidProductPlacementDetails", id: list.slice(i, i + 50).join(","), maxResults: 50 });
    all.push(...(r.items || []));
  }
  const videos = all.map((v) => {
    const dur = isoSeconds(v.contentDetails?.duration);
    const oc = organicCheck(v);
    return {
      platform: "youtube",
      url: `https://www.youtube.com/shorts/${v.id}`,
      creator: v.snippet?.channelTitle || v.snippet?.channelId,
      channel_id: v.snippet?.channelId,
      title: (v.snippet?.title || "").slice(0, 140),
      views: Number(v.statistics?.viewCount || 0),
      likes: v.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null,
      comments: v.statistics?.commentCount != null ? Number(v.statistics.commentCount) : null,
      posted: (v.snippet?.publishedAt || "").slice(0, 10),
      duration_s: dur,
      organic: oc.organic,
      organic_basis: oc.basis,
      hashtags: hashtagsIn(`${v.snippet?.title}\n${v.snippet?.description}`),
      keywords: (v.snippet?.tags || []).map((t) => t.toLowerCase()).slice(0, 30),
      found_by: ids.get(v.id),
      source: "YouTube Data API v3 videos.list",
      checked: today(),
    };
  });
  const shorts = videos.filter((v) => v.duration_s != null && v.duration_s <= 180);
  const organic = shorts.filter((v) => v.organic);
  const counted = countTags(organic);
  const keep = (t) => t.video_count >= 3 && t.creator_count >= 2;
  const tags = counted.filter((t) => keep(t) && !GENERIC.has(t.tag)).map((t) => ({
    ...t,
    use_in_posts: !FORMAT.has(t.tag),
    ...(FORMAT.has(t.tag) ? { not_used_because: "format tag, not a topic" } : {}),
  }));
  const result = {
    source: "youtube",
    checked_on: today(),
    window: { from: after.slice(0, 10), to: today() },
    queries: log,
    quota_units_used: QUERIES.length * 100 + Math.ceil(list.length / 50),
    rule: "Shorts (<= 180 s) only; sponsored or ad posts are listed but left out of every count; a tag is kept when it is on >= 3 organic videos from >= 2 channels.",
    totals: { videos_found: videos.length, shorts: shorts.length, organic_shorts: organic.length, sponsored_or_ad: shorts.length - organic.length },
    tags,
    excluded_generic: counted.filter((t) => keep(t) && GENERIC.has(t.tag)).map((t) => t.tag),
    below_threshold: counted.filter((t) => !keep(t)).slice(0, 40).map((t) => ({ tag: t.tag, video_count: t.video_count, creator_count: t.creator_count })),
    keyword_counts: countTags(organic, "keywords").filter(keep).slice(0, 40).map((t) => ({ keyword: t.tag, video_count: t.video_count, creator_count: t.creator_count })),
    videos: shorts.sort((a, b) => b.views - a.views),
  };
  const out = path.join(OUT_DIR, `youtube-${today()}.json`);
  write(out, result);
  console.log(JSON.stringify({ wrote: path.relative(ROOT, out), ...result.totals, quota_units_used: result.quota_units_used, tags: tags.map((t) => `${t.tag}(${t.video_count}/${t.creator_count})`) }, null, 2));

  if (f.write) {
    if (organic.length < 30) { console.log(`Not writing the bank: only ${organic.length} organic Shorts (need 30). The current YouTube tags stay.`); return; }
    const bank = JSON.parse(readFileSync(BANK, "utf8"));
    bank.platforms.youtube = {
      videos_checked: shorts.length,
      organic_videos: organic.length,
      sponsored_or_ad_excluded: shorts.length - organic.length,
      distinct_creators: new Set(organic.map((v) => v.channel_id)).size,
      source: "YouTube Data API v3 (search.list + videos.list)",
      checked_on: today(),
      tags,
      excluded_generic: result.excluded_generic,
      below_threshold: result.below_threshold,
      status: "ok",
    };
    bank.videos = [...bank.videos.filter((v) => v.platform !== "youtube"), ...shorts.map((v) => { const c = { ...v }; delete c.keywords; delete c.title; return c; })];
    write(BANK, bank);
    console.log(`Replaced the YouTube part of social/tag-bank.json (${tags.filter((t) => t.use_in_posts).length} posting tags).`);
  }
}

async function cmdTiktokVolume(f) {
  const bank = JSON.parse(readFileSync(BANK, "utf8"));
  const tags = f.tags ? String(f.tags).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) : bank.platforms.tiktok.tags.map((t) => t.tag);
  const rows = [];
  for (const t of tags) {
    const r = await fetch(`https://api.ayrshare.com/api/hashtags/recommend?keyword=${encodeURIComponent(t)}`);
    const j = await r.json().catch(() => ({}));
    const exact = (j.recommendations || []).find((x) => String(x.name).toLowerCase() === t);
    rows.push({ tag: t, status: r.status, post_count: exact?.postCount ?? null, view_count: exact?.viewCount ?? null, related: (j.recommendations || []).filter((x) => x !== exact).slice(0, 5).map((x) => ({ tag: x.name, post_count: x.postCount, view_count: x.viewCount })) });
  }
  const result = { source: "ayrshare /hashtags/recommend (TikTok)", checked_on: today(), note: "Lifetime totals for each hashtag on TikTok. Tag level only: no per-video data, no dates, and no organic/sponsored split.", rows };
  const out = path.join(OUT_DIR, `tiktok-volume-${today()}.json`);
  write(out, result);
  console.log(JSON.stringify({ wrote: path.relative(ROOT, out), rows: rows.map((r) => `${r.tag}: ${r.post_count ?? "?"} posts, ${r.view_count ?? "?"} views`) }, null, 2));
}

const cmd = process.argv[2];
const f = flags();
try {
  if (cmd === "youtube") await cmdYoutube(f);
  else if (cmd === "tiktok-volume") await cmdTiktokVolume(f);
  else { console.log("usage: tag-research.mjs youtube [--days 30] [--write] | tiktok-volume [--tags a,b]"); process.exitCode = cmd ? 1 : 0; }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
