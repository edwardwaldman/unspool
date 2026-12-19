#!/usr/bin/env node
// Hashtag research from official sources, for social/tag-bank.json.
//
//   node scripts/social/tag-research.mjs youtube [--days 30] [--write]
//       YouTube Data API v3: search.list (type=video, videoDuration=short, order=viewCount, last N days,
//       relevanceLanguage=en, regionCode=US) for the study queries below (page 2 only while short of 30),
//       then videos.list for views, date, duration, tags and the creator's paid-promotion declaration.
//       Keeps Shorts (<= 180 s) with 50K+ views, leaves out sponsored / app-ad posts (each listed with the
//       reason), counts hashtags and snippet.tags on organic videos only. search = 100 units, videos = 1;
//       a run stops at 2,500 units (free quota: 10,000/day) and logs what it used in social/log.json.
//       Key: YOUTUBE_API_KEY env var, or a network secret on www.googleapis.com (header X-goog-api-key)
//       that the proxy adds. The key is never printed or written anywhere.
//   node scripts/social/tag-research.mjs tiktok-volume [--tags a,b,c]
//       Ayrshare /hashtags/recommend: TikTok post and view totals per hashtag (tag level, no videos).
//       Uses the Ayrshare key the proxy already adds.
//
// Output: social/tag-research/youtube-organic-<date>.json and tiktok-volume-<date>.json. With --write,
// `youtube` also replaces the YouTube part of social/tag-bank.json (only with 30+ organic 50K+ Shorts).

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

// The owner's query list (2026-12-06). Page 2 of each is fetched only while there are under 30 organic 50K+ Shorts.
const QUERIES = ["study tips", "studying", "AP exam", "finals week", "study with me", "active recall", "college tips"];
const MIN_VIEWS = 50000;
const MIN_ORGANIC = 30;
const QUOTA_BUDGET = 2500; // stay well under the free 10,000 units/day; search.list = 100, videos.list = 1
// Tags that say nothing about the niche, or only describe the format: kept out of posts.
const GENERIC = new Set(["fyp", "foryou", "foryoupage", "viral", "trending", "explore", "xyzbca", "fypシ", "viralvideo", "funny", "meme", "memes", "trend", "viralshorts", "trendingshorts"]);
const FORMAT = new Set(["shorts", "short", "shortsfeed", "youtubeshorts", "ytshorts", "shortvideo", "shortsvideo", "shortsviral", "shortsyoutube"]);
// Words in a title, description or tag that mark a post as an ad, a paid partnership or a promo.
const AD_MARKERS = [
  [/(^|[^\p{L}\p{N}_])#(ad|ads|sponsored|sponsor|paidpartnership|partner|partnership|promo|gifted|affiliate)(?![\p{L}\p{N}_])/iu, "#ad / #sponsored / #partner hashtag"],
  [/#[\p{L}\p{N}_]+partner(?![\p{L}\p{N}_])/iu, "brand #...partner hashtag"],
  [/\bsponsored by\b/i, "\"sponsored by\""], [/\bpaid partnership\b/i, "\"paid partnership\""],
  [/\bthanks to .{1,40} for sponsoring\b/i, "\"thanks to ... for sponsoring\""], [/\bin partnership with\b/i, "\"in partnership with\""],
  [/\b(use|with) (my )?code\b/i, "promo code"], [/\bpromo code\b/i, "promo code"], [/\bdiscount code\b/i, "discount code"],
  [/\baffiliate link/i, "affiliate link"], [/\b\d{1,2}% off\b/i, "\"% off\" offer"],
  [/apps\.apple\.com|play\.google\.com\/store/i, "links to an app store listing"], [/\bdownload (the|our|this) app\b/i, "\"download the app\""],
];
// Study and homework apps (and us): a channel named after one is a brand channel; a hashtag naming one is an app mention.
const STUDY_APPS = ["quizlet", "studyfetch", "studley", "solvely", "gauth", "gauthmath", "turbolearn", "turboai", "coconote", "knowt", "brainly", "chegg", "photomath", "mathway", "socratic", "coursehero", "studocu", "speechify", "goodnotes", "notability", "remnote", "anki", "notion", "grammarly", "quillbot", "duolingo", "opennote", "revisely", "studysmarter", "unspool", "mindgrasp", "nolej", "doctrina", "questionai", "answerai", "studyx", "transcribeme", "otterai", "shiken"];
const squash = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
// A channel or hashtag "is" an app when it equals the name or starts with it (studleyai, quizletpartner).
// Names under 5 letters must match exactly, so "anki" never matches #bankingexams.
const namesApp = (s) => { const x = squash(s); return STUDY_APPS.find((a) => x === a || (a.length >= 5 && x.startsWith(a))); };
// Tags with organic support that still don't go in our posts, and why. Applied on every refresh.
const NOT_FOR_POSTS = {
  format: [["studywithme", "studyvlog", "vlog", "minivlog", "dayinmylife", "morningroutine", "desksetup", "aestheticstudy", "aesthetic", "studyroutine", "comedy", "challenge", "kdrama", "studygram", "univlog", "collegevlog", "dailyvlog", "4amstudyvlog", "cozystudy", "morningstudy", "handwriting", "studyshorts", "productivestudy", "dailyroutine", "aestheticstudyvlog", "aestheticdesksetup"], "labels a video format or topic our ads are not"],
  india: [["cbse", "cbseclass10", "cbseboard", "class10", "class11", "class12", "class10maths", "uppsc", "upsc", "neet", "neetpreparation", "neetaspirant", "neet2027", "jeeaspirant", "jee", "boardexam", "boardexams", "boardexampreparation", "boardexam2027", "indianstudent", "toppersecrets", "topper", "apsa12026", "ssc"], "Indian exam or school-board tag; our audience is US high school/AP and college"],
  brand: [["pw", "physicswallah", "unacademy", "byjus", "vedantu"], "Indian coaching/ed-tech brand tag; never tag another company"],
  ambiguous: [["ap"], "on these videos #ap means Andhra Pradesh state exams or arithmetic progression, not AP courses"],
  broad: [["motivation", "productivity", "discipline", "mindset", "focus", "success", "successmindset", "nevergiveup", "selfimprovement", "obsession", "tips", "ego"], "broad self-help, not about studying"],
};
const notForPosts = (tag) => { for (const [list, why] of Object.values(NOT_FOR_POSTS)) if (list.includes(tag)) return why; return null; };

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

const quota = { units: 0, calls: [] };
async function yt(endpoint, params) {
  const cost = endpoint === "search" ? 100 : 1;
  if (quota.units + cost > QUOTA_BUDGET) throw new Error(`Stopping: this run would pass its ${QUOTA_BUDGET}-unit budget (used ${quota.units}).`);
  quota.units += cost;
  quota.calls.push({ endpoint, cost, q: params.q, page: params.pageToken ? 2 : 1 });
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
  if (v.paidProductPlacementDetails?.hasPaidProductPlacement) return { organic: false, basis: "creator declared paid promotion (YouTube paidProductPlacementDetails.hasPaidProductPlacement)" };
  const brand = namesApp(v.snippet?.channelTitle) || namesApp(v.snippet?.customUrl);
  if (brand) return { organic: false, basis: `study-app brand channel ("${v.snippet?.channelTitle}" = ${brand})` };
  const text = [v.snippet?.title, v.snippet?.description, ...(v.snippet?.tags || []).map((t) => `#${t}`)].join("\n");
  const hit = AD_MARKERS.find(([re]) => re.test(text));
  if (hit) {
    const m = text.match(hit[0]);
    return { organic: false, basis: `ad or promo wording: ${hit[1]} ("${String(m?.[0] || "").trim().slice(0, 60)}")` };
  }
  const appTag = hashtagsIn(text).find((t) => namesApp(t) && t !== "studysmarter"); // "#studysmarter" is also a plain phrase
  if (appTag) return { organic: false, basis: `names a study app in its hashtags (#${appTag})` };
  return { organic: true, basis: "no paid-promotion declaration, not a study-app channel, no ad/promo wording or app hashtag" };
}

function countTags(videos, key = "hashtags") {
  const by = new Map();
  for (const v of videos) {
    for (const t of v[key]) {
      const e = by.get(t) || { tag: t, video_count: 0, creators: new Set(), total_views: 0, sources: [] };
      e.video_count++; e.creators.add(v.channel_id || v.creator); e.total_views += v.views || 0;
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
  const after = new Date(Date.now() - days * 864e5).toISOString().replace(/\.\d{3}Z$/, "Z");
  const ids = new Map(); // videoId -> first query that found it
  const queryLog = [];
  const details = new Map(); // videoId -> videos.list item
  const fetchDetails = async (newIds) => {
    for (let i = 0; i < newIds.length; i += 50) {
      const r = await yt("videos", { part: "snippet,statistics,contentDetails,paidProductPlacementDetails", id: newIds.slice(i, i + 50).join(","), maxResults: 50 });
      for (const v of r.items || []) details.set(v.id, v);
    }
  };
  const searchParams = (q, pageToken) => ({ part: "snippet", type: "video", videoDuration: "short", order: "viewCount", publishedAfter: after, maxResults: 50, relevanceLanguage: "en", regionCode: "US", q, pageToken });
  const pending = [];
  const runSearch = async (q, pageToken) => {
    const s = await yt("search", searchParams(q, pageToken));
    const found = (s.items || []).map((i) => i.id?.videoId).filter(Boolean);
    const fresh = found.filter((id) => !ids.has(id));
    for (const id of fresh) ids.set(id, q);
    queryLog.push({ query: q, page: pageToken ? 2 : 1, results: found.length, new_videos: fresh.length });
    await fetchDetails(fresh);
    if (!pageToken && s.nextPageToken) pending.push([q, s.nextPageToken]);
  };
  const organicPopular = () => [...details.values()].filter((v) => {
    const d = isoSeconds(v.contentDetails?.duration);
    return d != null && d <= 180 && Number(v.statistics?.viewCount || 0) >= MIN_VIEWS && organicCheck(v).organic;
  }).length;
  for (const q of QUERIES) await runSearch(q);
  // page 2 only while we're short of the target, and only within the run's quota budget
  while (organicPopular() < MIN_ORGANIC && pending.length && quota.units + 101 <= QUOTA_BUDGET) await runSearch(...pending.shift());

  const videos = [...details.values()].map((v) => {
    const oc = organicCheck(v);
    return {
      platform: "youtube",
      id: v.id,
      url: `https://www.youtube.com/shorts/${v.id}`,
      creator: v.snippet?.channelTitle || v.snippet?.channelId,
      channel_id: v.snippet?.channelId,
      title: (v.snippet?.title || "").slice(0, 140),
      views: Number(v.statistics?.viewCount || 0),
      likes: v.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null,
      comments: v.statistics?.commentCount != null ? Number(v.statistics.commentCount) : null,
      posted: (v.snippet?.publishedAt || "").slice(0, 10),
      published_at: v.snippet?.publishedAt || null,
      duration_s: isoSeconds(v.contentDetails?.duration),
      language: v.snippet?.defaultAudioLanguage || v.snippet?.defaultLanguage || null,
      paid_promotion_declared: Boolean(v.paidProductPlacementDetails?.hasPaidProductPlacement),
      organic: oc.organic,
      organic_basis: oc.basis,
      hashtags: hashtagsIn(`${v.snippet?.title}\n${v.snippet?.description}`),
      keywords: [...new Set((v.snippet?.tags || []).map((t) => t.toLowerCase().trim()))],
      found_by: ids.get(v.id),
      source: "YouTube Data API v3 search.list + videos.list",
      checked: today(),
    };
  });
  const shorts = videos.filter((v) => v.duration_s != null && v.duration_s <= 180);
  const popular = shorts.filter((v) => v.views >= MIN_VIEWS);
  const organic = popular.filter((v) => v.organic).sort((a, b) => b.views - a.views);
  const excluded = popular.filter((v) => !v.organic).sort((a, b) => b.views - a.views)
    .map((v) => ({ url: v.url, creator: v.creator, title: v.title, views: v.views, posted: v.posted, reason: v.organic_basis }));
  const keep = (t) => t.video_count >= 3 && t.creator_count >= 2;
  const counted = countTags(organic);
  const tags = counted.filter((t) => keep(t) && !GENERIC.has(t.tag)).map((t) => ({
    ...t,
    organic_video_count: t.video_count, organic_creator_count: t.creator_count, organic_views: t.total_views, organic_support: true,
    use_in_posts: !FORMAT.has(t.tag) && !notForPosts(t.tag),
    ...(FORMAT.has(t.tag) ? { not_used_because: "format tag, not a topic (Ayrshare already adds #shorts to every Short)" } : notForPosts(t.tag) ? { not_used_because: notForPosts(t.tag) } : {}),
  }));
  const keywords = countTags(organic, "keywords").filter((t) => keep(t) && !GENERIC.has(squash(t.tag)) && !FORMAT.has(squash(t.tag)) && !notForPosts(squash(t.tag)))
    .map((t) => ({ keyword: t.tag, video_count: t.video_count, creator_count: t.creator_count, total_views: t.total_views }));
  const result = {
    source: "youtube",
    checked_on: today(),
    window: { from: after.slice(0, 10), to: today(), published_after: after },
    search_params: { type: "video", videoDuration: "short", order: "viewCount", relevanceLanguage: "en", regionCode: "US", maxResults: 50 },
    queries: queryLog,
    quota: { units_used: quota.units, budget: QUOTA_BUDGET, daily_limit: 10000, search_calls: quota.calls.filter((c) => c.endpoint === "search").length, videos_calls: quota.calls.filter((c) => c.endpoint === "videos").length },
    rule: `Shorts (<= 180 s) with ${MIN_VIEWS}+ views. Sponsored or app-ad posts (YouTube paid-promotion flag, study-app brand channels, #ad/#partner/promo-code/app-store wording, study-app hashtags) are listed in excluded_sponsored_or_app_ad and left out of every count. A tag is kept when it is on 3+ organic videos from 2+ channels (counted by channel id).`,
    totals: { videos_found: videos.length, shorts: shorts.length, shorts_50k_plus: popular.length, organic_50k_plus: organic.length, excluded_sponsored_or_app_ad: excluded.length, under_50k: shorts.length - popular.length, distinct_organic_channels: new Set(organic.map((v) => v.channel_id)).size },
    target_met: organic.length >= MIN_ORGANIC,
    tags,
    keyword_tags: keywords,
    excluded_generic: counted.filter((t) => keep(t) && GENERIC.has(t.tag)).map((t) => ({ tag: t.tag, video_count: t.video_count, creator_count: t.creator_count })),
    below_threshold: counted.filter((t) => !keep(t)).slice(0, 60).map((t) => ({ tag: t.tag, video_count: t.video_count, creator_count: t.creator_count })),
    excluded_sponsored_or_app_ad: excluded,
    videos: organic,
  };
  const out = path.join(OUT_DIR, `youtube-organic-${today()}.json`);
  write(out, result);
  console.log(JSON.stringify({ wrote: path.relative(ROOT, out), ...result.totals, quota_units_used: quota.units, tags: tags.map((t) => `${t.tag}(${t.video_count}/${t.creator_count})${t.use_in_posts ? "" : "[not posted]"}`), keyword_tags: keywords.slice(0, 20).map((k) => `${k.keyword}(${k.video_count}/${k.creator_count})`) }, null, 2));

  // quota log, kept with the posting state (every run, written to the bank or not)
  const LOGF = path.join(ROOT, "social/log.json");
  const qlog = JSON.parse(readFileSync(LOGF, "utf8"));
  (qlog.tag_research_runs ||= []).push({ at: new Date().toISOString(), source: "youtube", units_used: quota.units, organic_50k_plus: organic.length, wrote_bank: Boolean(f.write), file: path.relative(ROOT, out) });
  writeFileSync(LOGF, JSON.stringify(qlog, null, 1) + "\n");

  if (f.write) {
    const bank = JSON.parse(readFileSync(BANK, "utf8"));
    const prev = bank.platforms.youtube || {};
    if (organic.length < MIN_ORGANIC) {
      bank.platforms.youtube = { ...prev, api_sample: { checked_on: today(), file: path.relative(ROOT, out), organic_50k_plus: organic.length, target: MIN_ORGANIC, result: "target not met: posting tags kept" } };
      write(BANK, bank);
      console.log(`Not replacing the YouTube tags: only ${organic.length} organic 50K+ Shorts (need ${MIN_ORGANIC}).`);
    } else {
      bank.platforms.youtube = {
        videos_checked: shorts.length,
        organic_videos: organic.length,
        sponsored_or_ad_excluded: excluded.length,
        distinct_creators: result.totals.distinct_organic_channels,
        source: "YouTube Data API v3 (search.list + videos.list), organic Shorts with 50K+ views",
        checked_on: today(),
        research_file: path.relative(ROOT, out),
        rule: result.rule,
        tags: tags.map((t) => ({ ...t, sources: t.sources.slice(0, 10).map((x) => ({ ...x, checked: today() })), sources_note: t.sources.length > 10 ? `top 10 of ${t.sources.length} by views; all in research_file` : undefined })),
        keyword_tags: keywords,
        keyword_note: "snippet.tags (hidden YouTube keywords) on 3+ organic videos from 2+ channels; sent as youTubeOptions.tags, not shown in the caption.",
        excluded_generic: result.excluded_generic,
        below_threshold: result.below_threshold,
        replaced: { on: today(), previous_source: prev.source || "third-party trackers (vidIQ channel lists)", previous_tags: (prev.tags || []).map((t) => t.tag) },
        status: "ok",
      };
      bank.videos = [...bank.videos.filter((v) => v.platform !== "youtube"), ...organic.map((v) => ({
        platform: "youtube", url: v.url, creator: v.creator, channel_id: v.channel_id, views: v.views, posted: v.posted, tags: v.hashtags, checked: today(), organic: true, organic_basis: v.organic_basis,
      }))];
      write(BANK, bank);
      console.log(`Replaced the YouTube part of social/tag-bank.json (${tags.filter((t) => t.use_in_posts).length} posting tags, ${keywords.length} keywords).`);
    }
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

// ---------- weekly trend research (formats, hook styles, structures, topics) ----------
// Real organic study/student Shorts from the last 30 days with 50K+ views, grouped by format from their title and
// description. A format counts as a trend with 3+ such videos from 2+ channels. We use the format, never the
// content: no creator's video, likeness, script or audio is copied. Sounds can't be read from the YouTube API.
const TREND_QUERIES = [
  "pov student", "pov studying for finals", "things I wish I knew before college", "study tips I wish I knew",
  "rating study methods", "rate my study method", "night before exam", "finals week", "how I went from failing to straight A",
  "study hack that actually works", "teacher vs student", "how to remember everything you study",
];
// Animated-only search (the owner, 2026-12-06: new trend ads only copy formats whose source videos are animated:
// motion-graphic explainers, kinetic text, 2D/3D cartoon skits, whiteboard/diagram animation, screen recordings).
const ANIMATED_QUERIES = [
  "animated school story", "3d animation school", "roblox school story", "school animation funny", "animated study tips",
  "study tips animation", "whiteboard animation study", "explained in 60 seconds animation", "learn in 60 seconds",
  "science explained animation", "chart explained", "explained shorts animation",
];
const ANIMATED_FORMATS = [
  ["animated_story", "Animated school story / skit (3D, Roblox-style or cartoon)", /\b(story|storytime|pov|school|class|teacher|student|exam|test)\b/i, "a short school story told with animated characters, usually narrated"],
  ["animated_explainer", "Animated explainer (learn it fast)", /explain|in \d+ seconds|\bhow (does|do|is)\b|\bwhy (does|do|is|are)\b|\bwhat (is|are|happens)\b|science|chart|fact/i, "one question answered fast over motion graphics, usually narrated"],
  ["animated_study_tips", "Animated / illustrated study tips", /(study|studying|exam|memor\w+|focus|learn\w*) (hack|tip|trick|method|technique|rule)s?|\d+ (study )?(tips|hacks|tricks|rules)/i, "study technique explained over illustrations or animation, narrated"],
];
const FORMATS = [
  ["pov", "POV", /\bpov\b/i, "first-person setup line on screen (\"POV: ...\"), then the moment plays out"],
  ["wish_i_knew", "Things I wish I knew", /wish i (had )?kn[eo]wn?|nobody tells you|no one tells you|i wish someone told/i, "list of lessons learned the hard way, one per beat"],
  ["rate_method", "Rating study methods", /\brat(e|ing|ed)\b.{0,30}\b(stud(y|ying)|method|technique|note)/i, "tries several methods and scores each, ending on the best"],
  ["night_before", "Night before / last-minute exam", /(night|day|hour)s? before (the |my |an |your )?(exam|test|final)|last[- ]minute|\bcram/i, "panic moment the night before, then the fix"],
  ["finals_week", "Finals week / exam season moments", /finals?( week| season)|exam (season|szn|week)|finals szn/i, "relatable exam-season moment"],
  ["grade_glowup", "Grade glow-up (from X to A)", /from (an? )?(f|d|c|failing|failing grades)\b.{0,20}\bto\b|straight a'?s?|4\.0/i, "before/after: bad grade, what changed, the result"],
  ["study_hack", "Study hack / tip that actually works", /(study|studying|exam|memor\w+) (hack|tip|trick|method|technique)s?|\bhacks?\b.{0,20}\bstud|\d+ (study )?(tips|hacks|tricks)/i, "one concrete trick shown fast, often with a claim to test"],
  ["skit", "Teacher vs student / class skit", /teacher|\bvs\.?\b|\bwhen (the|your|my) (teacher|prof|professor|class)|\bme when\b|\bstudents? be like\b/i, "short skit with two roles"],
  ["how_to_remember", "How to remember / memorise", /how to (remember|memori[sz]e|retain|study|focus|learn)/i, "explainer answering one question"],
];
// YouTube often leaves the language empty: catch non-English titles (non-Latin script, common Hindi/Urdu words
// written in Latin letters, Indian festival topics) so the sample stays on a US high school/college audience.
const HINGLISH = /\b(jab|apki|apka|aapki|kaise|kaisa|hogi|hoga|tayyari|bhai|bhayi|yaar|mummy|nahi|nahin|hai|kya|wala|wali|padhai|didi|chashmish|tuition|diwali|holi|jayanti|navratri)\b/i;
function offAudience(text) {
  if (/[\u0900-\u097F\u0600-\u06FF\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u4E00-\u9FFF\uAC00-\uD7AF]/.test(text)) return "non-English title (script)";
  const m = text.match(HINGLISH);
  return m ? `non-US title ("${m[0]}")` : null;
}
async function cmdTrends(fl) {
  const days = Number(fl.days || 30);
  const after = new Date(Date.now() - days * 864e5).toISOString().replace(/\.\d{3}Z$/, "Z");
  const details = new Map();
  const foundBy = new Map();
  const queryLog = [];
  const animated = fl.set === "animated";
  const queries = animated ? ANIMATED_QUERIES : TREND_QUERIES;
  const formats = animated ? ANIMATED_FORMATS : FORMATS;
  for (const q of queries) {
    const s = await yt("search", { part: "snippet", type: "video", videoDuration: "short", order: "viewCount", publishedAfter: after, maxResults: 50, relevanceLanguage: "en", regionCode: "US", q });
    const found = (s.items || []).map((i) => i.id?.videoId).filter(Boolean);
    const fresh = found.filter((id) => !foundBy.has(id));
    for (const id of fresh) foundBy.set(id, q);
    queryLog.push({ query: q, results: found.length, new_videos: fresh.length });
    for (let i = 0; i < fresh.length; i += 50) {
      const r = await yt("videos", { part: "snippet,statistics,contentDetails,paidProductPlacementDetails", id: fresh.slice(i, i + 50).join(","), maxResults: 50 });
      for (const v of r.items || []) details.set(v.id, v);
    }
  }
  const all = [...details.values()].map((v) => {
    const oc = organicCheck(v);
    const text = `${v.snippet?.title || ""}\n${(v.snippet?.description || "").slice(0, 300)}`;
    const lang = v.snippet?.defaultAudioLanguage || v.snippet?.defaultLanguage || null;
    const india = hashtagsIn(text).find((t) => NOT_FOR_POSTS.india[0].includes(t)) || offAudience(`${v.snippet?.title || ""} ${v.snippet?.channelTitle || ""}`);
    return {
      url: `https://www.youtube.com/shorts/${v.id}`, title: (v.snippet?.title || "").slice(0, 140), channel: v.snippet?.channelTitle, channel_id: v.snippet?.channelId,
      views: Number(v.statistics?.viewCount || 0), likes: v.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null, comments: v.statistics?.commentCount != null ? Number(v.statistics.commentCount) : null,
      posted: (v.snippet?.publishedAt || "").slice(0, 10), duration_s: isoSeconds(v.contentDetails?.duration), language: lang,
      organic: oc.organic, organic_basis: oc.basis, off_audience: india ? (india.includes(" ") ? india : `Indian exam-board tag #${india}`) : lang && !/^en/i.test(lang) ? `language ${lang}` : null,
      formats: formats.filter(([, , re]) => re.test(text)).map(([k]) => k), found_by: foundBy.get(v.id), checked: today(),
    };
  });
  const keep = all.filter((v) => v.duration_s != null && v.duration_s <= 180 && v.views >= MIN_VIEWS && v.organic && !v.off_audience);
  const excluded = all.filter((v) => v.duration_s != null && v.duration_s <= 180 && v.views >= MIN_VIEWS && (!v.organic || v.off_audience)).map((v) => ({ url: v.url, title: v.title, channel: v.channel, views: v.views, why: v.organic ? v.off_audience : v.organic_basis }));
  // TikTok: the organic sample gathered for the tag bank (per-video URL, views, date from trackers)
  let tiktok = [];
  try {
    const t = JSON.parse(readFileSync(path.join(OUT_DIR, `tiktok-organic-${fl.tiktok || today()}.json`), "utf8"));
    tiktok = (t.videos || []).filter((v) => v.organic).map((v) => ({ url: v.url, creator: v.creator, views: v.views_num, posted: v.posted, caption: v.caption, formats: formats.filter(([, , re]) => re.test(v.caption || "")).map(([k]) => k), source_page: v.source_page }));
  } catch { /* no sample for that date */ }
  const trends = formats.map(([key, name, , structure]) => {
    const vids = keep.filter((v) => v.formats.includes(key)).sort((a, b) => b.views - a.views);
    const tt = tiktok.filter((v) => v.formats.includes(key));
    const channels = new Set(vids.map((v) => v.channel_id));
    const views = vids.map((v) => v.views).sort((a, b) => a - b);
    return {
      key, format: name, structure, is_trend: vids.length >= 3 && channels.size >= 2,
      youtube_videos: vids.length, channels: channels.size, median_views: views.length ? views[Math.floor(views.length / 2)] : 0, total_views: views.reduce((a, b) => a + b, 0),
      newest: vids.map((v) => v.posted).sort().pop() || null,
      // animated or live-action: set by `classify` after looking at the sources' frames (trend-sheets.py), never guessed
      format_kind: "unreviewed",
      sources: vids.slice(0, animated ? 12 : 8).map((v) => ({ url: v.url, title: v.title, channel: v.channel, views: v.views, posted: v.posted, duration_s: v.duration_s })),
      tiktok_sources: tt.map((v) => ({ url: v.url, creator: v.creator, views: v.views, posted: v.posted })),
    };
  }).sort((a, b) => Number(b.is_trend) - Number(a.is_trend) || b.total_views - a.total_views);
  const result = {
    checked_on: today(), window: `last ${days} days (published after ${after.slice(0, 10)})`,
    method: "YouTube Data API v3: search.list (type=video, videoDuration=short, order=viewCount, relevanceLanguage=en, regionCode=US) for each query, then videos.list. Kept: Shorts (<=180 s) with 50K+ views that are organic (no paid-promotion declaration, not a study-app channel, no ad/promo wording or app hashtag) and in English for a US audience. Format = regex on title + first 300 characters of the description. A format is a trend with 3+ kept videos from 2+ channels. TikTok: organic videos from the tag-bank sample, classified the same way. Instagram: hashtag search unavailable while Instagram is linked with Instagram Login (Ayrshare 380/514), so no Instagram data.",
    rules: "Use the format, never the content: no creator's video, likeness, script or audio is copied. Sounds are not exposed by the YouTube API.",
    queries: queryLog, quota_units: quota.units, kept_videos: keep.length, trends,
    instagram: { status: "not available", why: "Ayrshare hashtag search answers code 380 and the audio check code 514: Instagram is linked with Instagram Login, not the Facebook Page." },
    excluded_sponsored_or_off_audience: excluded,
  };
  if (animated) result.set = "animated: queries aimed at animated study/school Shorts (owner rule, 2026-12-06); each source's look is checked by eye with scripts/social/trend-sheets.py and recorded with `classify`";
  const out = path.join(ROOT, "social/trends", `${today()}${animated ? "-animated" : ""}.json`);
  write(out, result);
  const logPath = path.join(ROOT, "social/log.json");
  if (fl.log !== "no") {
    const lg = JSON.parse(readFileSync(logPath, "utf8"));
    (lg.tag_research_runs ||= []).push({ at: new Date().toISOString(), source: "youtube", purpose: animated ? "trend research (animated)" : "trend research", units_used: quota.units, organic_50k_plus: keep.length, wrote: path.relative(ROOT, out) });
    writeFileSync(logPath, JSON.stringify(lg, null, 1) + "\n");
  }
  console.log(JSON.stringify({ wrote: path.relative(ROOT, out), units: quota.units, kept: keep.length, trends: trends.map((t) => `${t.is_trend ? "TREND" : "     "} ${t.format}: ${t.youtube_videos} videos / ${t.channels} channels, median ${t.median_views}`) }, null, 2));
}

// Record whether a trend's source videos are animated or live-action, after looking at their frames
// (python3 scripts/social/trend-sheets.py social/trends/<file>.json <dir>, then open the sheets).
//   classify --file social/trends/<f>.json --trend <key> --kind animated|live-action|mixed --why "<reason>"
//            [--looks "1:animated,2:live-action,3:edit,..."]   (source numbers as on the sheet)
// Only "animated" trends may become new ads; live-action ones go to the weekly filming ideas.
function cmdClassify(fl) {
  const file = path.resolve(ROOT, String(fl.file));
  const j = JSON.parse(readFileSync(file, "utf8"));
  const t = (j.trends || []).find((x) => x.key === fl.trend);
  if (!t) throw new Error(`no trend ${fl.trend} in ${fl.file}`);
  if (!["animated", "live-action", "mixed"].includes(fl.kind)) throw new Error("--kind must be animated, live-action or mixed");
  if (!fl.why || fl.why === true) throw new Error("--why is required");
  t.format_kind = fl.kind;
  t.format_kind_why = String(fl.why);
  t.format_kind_checked = today();
  if (fl.looks && fl.looks !== true) {
    for (const part of String(fl.looks).split(",")) {
      const [n, look] = part.split(":").map((x) => x.trim());
      const src = t.sources[Number(n) - 1];
      if (src && look) src.look = look;
    }
  }
  t.use = fl.kind === "animated" ? "may become a new ad (animated format)" : "filming ideas only (live-action); not a new ad";
  write(file, j);
  console.log(`${t.key}: ${t.format_kind} (${t.format_kind_why})`);
}

const cmd = process.argv[2];
const f = flags();
try {
  if (cmd === "youtube") await cmdYoutube(f);
  else if (cmd === "tiktok-volume") await cmdTiktokVolume(f);
  else if (cmd === "trends") await cmdTrends(f);
  else if (cmd === "classify") cmdClassify(f);
  else { console.log("usage: tag-research.mjs youtube [--days 30] [--write] | tiktok-volume [--tags a,b] | trends [--days 30] [--tiktok <sample date>] [--set animated] | classify --file F --trend K --kind animated|live-action|mixed --why W [--looks 1:animated,2:live-action]"); process.exitCode = cmd ? 1 : 0; }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
