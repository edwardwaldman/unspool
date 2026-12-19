#!/usr/bin/env node
// Unspool social autoposter: schedules our own ads through Ayrshare, tests one variable per post,
// scores every post 48 h later against the account's own average, and reads/answers comments.
//
//   node scripts/social/autoposter.mjs <command> [--flags]
//
//   status                 linked accounts, how Instagram is linked, tag-bank age, what's scheduled
//   plan [--date D] [--dry] [--platforms a,b] [--breakouts] [--extra N] [--at HH:MM] [--over-max] [--gap M] [--max N] [--ad ID (a queued ad the owner named)] [--now (with --ad: post it right away, owner request only)]
//                          pick today's videos (originals and variants) and schedule them (default: today,
//                          America/New_York); --breakouts only pushes breakout ads to the platforms they're not on
//   sync                   update scheduled posts with their live status, ids and URLs; tag live YouTube
//                          descriptions with the post's code (/go?utm_source=youtube-<code>)
//   cancel --id ID --why W cancel one of our scheduled posts (kept in the log as "deleted")
//   nightly [--dry] [--date D]   end of day: plan tomorrow from today's results (formats weak in the last 36 h left out,
//                          story slots kept) and write social/plans/<date>.md
//   replan [--dry] [--platforms a,b]   midday change of plan: later posts in formats doing badly today are swapped
//                          for other ads in the same slots; breakouts take the next untested/experiment slot
//   retag [--dry] [--platforms a,b]   re-create scheduled posts whose ad now has topic_tags, with those tags
//   refile --ad ID [--dry]  re-create scheduled posts of an ad whose video file changed (e.g. re-voiced), with the new file
//   relabel [--dry]        re-create scheduled posts that need the AI label (AI video or AI voice) but were made without it
//   collect                analytics at 6 h, 24 h, 48 h and 7 days per post, scores, breakouts, winners
//   snapshot               follower/view totals per platform (every run; the last one per day is kept by date)
//   backfill               analytics for every post on each account (hand posts too), matched to an ad
//   rank                   rank every usable ad -> social/ad-ranking.json, variant results, volume decisions
//   runway                 fresh content left per platform
//   comments [--days N]    list new comments on our posts that still need an answer (JSON)
//   reply --platform P --comment-id C --text T [--video-id V] [--post-id ID]
//   ignore --platform P --comment-id C --reason R
//   escalate --platform P --comment-id C --reason R [--text T]
//   report [--send --to EMAIL]   weekly report (writes social/reports/<date>.html; --send emails it via Resend)
//   daily [--send --to EMAIL]   daily report: posts per day, what worked and what didn't, changes, trends, today's plan
//                          -> social/daily/<date>.md and .html; --send emails it via Resend
//   approval-email [--batch N] [--send --to EMAIL]   the owner's approval email for a batch of new trend ads
//
// Auth: the Ayrshare key (Authorization) is added by the network proxy. X needs two more headers on
// every X request: they're read from AYRSHARE_X_API_KEY / AYRSHARE_X_API_SECRET when set. Nothing
// secret is written to disk. State lives in social/log.json, tags in social/tag-bank.json.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

// Node's built-in fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1 (Node >= 22.21): re-run self with it.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== "1") {
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status ?? 1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LOG = path.join(ROOT, "social/log.json");
const BANK = process.env.AUTOPOSTER_BANK || path.join(ROOT, "social/tag-bank.json"); // override only for dry-run tests
const ADS = path.join(ROOT, "social/ads.json");
const RANKING = path.join(ROOT, "social/ad-ranking.json");
const VARIANTS = path.join(ROOT, "social/variants.json");
const HOOKS = path.join(ROOT, "social/hooks.json");
const TREND_ADS = path.join(ROOT, "social/trend-ads.json");
// analytics checkpoints per post (name, hours after posting)
const CHECKPOINTS = [["6h", 6], ["24h", 24], ["48h", 48], ["7d", 168]];
const API = "https://api.ayrshare.com/api";
const TZ = "America/New_York";
const REPO_RAW = "https://raw.githubusercontent.com/edwardwaldman/unspool";
const SITE = "https://unspool.cc";
const PRODUCT_LINE =
  "Unspool turns your notes, PDFs, slides or a typed topic into short study reels with a voiceover, captions and a quiz.";
const BENEFIT_HOOK = "study it in reels, not pages 📚";
// Every link in a caption, description or comment is tagged for the owner panel (src/lib/social-attribution.ts):
// /go?utm_source=<platform>-<code>, code = the first 8 characters of the post's Ayrshare id, lower-cased. The id only
// exists once the post is created, so the post goes out with utm_source=<platform>; on YouTube the description is then
// patched to carry the code (PATCH /post can change a YouTube description; other networks can't be edited).
// TikTok and Instagram captions can't hold a clickable link, so they keep the plain "unspool.cc" text.
const LINK_PLATFORMS = new Set(["youtube", "facebook", "linkedin", "twitter"]);
const goLink = (platform, ayrshareId) => `${SITE}/go?utm_source=${platform}${ayrshareId ? "-" + ayrshareId.slice(0, 8).toLowerCase() : ""}`;
// AI-made videos (ads.json ai_generated: true) carry each platform's own AI label: YouTube's "altered or synthetic
// content" disclosure (youTubeOptions.containsSyntheticMedia), TikTok's "Creator labeled as AI-generated"
// (tikTokOptions.isAIGenerated), and Instagram's and Facebook's "AI info" label (instagramOptions.isAIGenerated,
// faceBookOptions.isAIGenerated; Ayrshare added them on 2026-08-06 and 2026-12-01). All are set when a post is
// created; YouTube's can be changed later in YouTube Studio, Instagram's can't be added once a post is live. The
// platforms say the label itself doesn't cut reach. Instagram and Facebook posts created before
// IG_FB_AI_LABEL_SINCE went out without it: `relabel` re-creates the ones still scheduled.
// AI voices are labelled too (the owner, 2026-12-08, "do all" on the research report's "label voices"): Instagram lists
// "a Reel narrated with a realistic AI voiceover" as needing the label, Meta may stop recommending unlabelled realistic
// AI content (updated 2 Dec 2026) and TikTok requires it "for realistic images, audio, and video". So an ad narrated by
// a text-to-speech voice (ads.json voice "narrated", voice_engine elevenlabs or kokoro) gets the same label as an
// AI-made video. The owner's own voice (voice_engine owner_video) needs none.
const AI_VOICE_ENGINES = new Set(["elevenlabs", "kokoro"]);
const aiVoice = (ad) => Boolean(ad && ad.voice === "narrated" && AI_VOICE_ENGINES.has(ad.voice_engine));
const needsAiLabel = (ad) => Boolean(ad?.ai_generated || aiVoice(ad));
const aiFlags = (ad, platform) => (!needsAiLabel(ad) ? {} : platform === "youtube" ? { containsSyntheticMedia: true } : ["tiktok", "instagram", "facebook"].includes(platform) ? { isAIGenerated: true } : {});
const IG_FB_AI_LABEL_SINCE = "2026-12-07T23:20:00Z";
const dayAfter = (d) => new Date(Date.parse(d + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
const pausedFor = (pc, date) => {
  const pz = pc?.paused;
  if (!pz) return null;
  if (pz.until == null) return `paused until the owner lifts it: ${pz.why}`;
  return date <= pz.until ? `paused through ${pz.until}: ${pz.why}` : null;
};
const firstDayBack = (pc, date) => Boolean(pc?.paused?.until && pc.paused.first_day_posts && date === dayAfter(pc.paused.until));
const AI_VOICE_LABEL_SINCE = "2026-12-08T04:30:00Z";
// Whether a post made at createdAt was sent with the label it needs now.
const labelWasSent = (ad, platform, createdAt) => {
  const at = String(createdAt || "");
  if (ad?.ai_generated && (["tiktok", "youtube"].includes(platform) || at >= IG_FB_AI_LABEL_SINCE)) return true;
  return at >= AI_VOICE_LABEL_SINCE;
};
// Every TikTok post is an Unspool ad, i.e. "promoting yourself or your own business": TikTok requires the content
// disclosure setting ("Your brand", labelled "Promotional content") on those, says it may remove or restrict posts
// without it, and says the label doesn't affect distribution (TikTok Support FAQ 7636670088170904085). Ayrshare sends it
// as tikTokOptions.isBrandOrganic. Posts made before 2026-12-07 23:40 UTC went out without it.
const TIKTOK_DISCLOSURE = { isBrandOrganic: true };
// The first comment: a series part asks for the next part's vote (owner, 2026-12-06), everything else points to the site.
// The poll comment carries no link (the owner, 2026-12-06: a link in brackets read like a bot, and YouTube took the ")"
// into the URL so it broke); the caption or description already has the link.
function firstComment(platform, ad) {
  if (ad?.series && ad.poll) return `${String(ad.poll).replace(/\.?\s*comment A or B\.?$/i, "")} 👇 most votes picks the next part`;
  return LINK_PLATFORMS.has(platform) ? `try it free: ${goLink(platform)} 📚` : "try it free at unspool.cc 📚";
}

// ---------- args ----------
const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith("--")) {
    const k = a.slice(2);
    const v = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true;
    args[k] = v;
  }
}

// ---------- io ----------
const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fallback);
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 1) + "\n");
const nowIso = () => new Date().toISOString();

function defaultLog() {
  return {
    note: "State for scripts/social/autoposter.mjs. One entry per platform post. Edited by the script; safe to read.",
    config: {
      timezone: TZ,
      slots: ["07:30", "12:30", "16:00", "18:30", "20:30"],
      platforms: {
        tiktok: { enabled: true, per_day: 2, default_slots: ["16:00", "20:30"], tag_source: "tiktok" },
        instagram: { enabled: true, per_day: 2, default_slots: ["12:30", "18:30"], tag_source: "instagram" },
        youtube: { enabled: true, per_day: 2, default_slots: ["16:00", "20:30"], tag_source: "youtube" },
        facebook: { enabled: true, per_day: 1, default_slots: ["18:30"], tag_source: "instagram" },
        twitter: { enabled: false, per_day: 1, default_slots: ["12:30"], tag_source: "tiktok", disabled_reason: "" },
      },
      repost_cooldown_days: 30,
      family_cooldown_days: 7,
      score_after_hours: 48,
      experiment_share_after_explore: 0.25,
      explore_until_scored: 10,
    },
    champions: {},
    dropped: {},
    manual_history: { note: "", exclusions: [] },
    posts: [],
    comments: { handled: [] },
    escalations: [],
    snapshots: {},
    runs: [],
  };
}

const VARIABLES = {
  hook: ["caption", "title", "benefit"],
  length: ["short", "standard", "long"],
  tag_count: [3, 4, 5],
  tag_set: ["top", "next"],
  description: ["cta", "no_cta"],
  slot: null, // filled from config.slots
};
const CHAMPION_DEFAULT = { hook: "caption", length: "standard", tag_count: 4, tag_set: "top", description: "cta" };
const CHAMPION_OVERRIDES = { youtube: { hook: "title" }, twitter: { tag_count: 2, length: "short" } };
const TWITTER_TAG_COUNTS = [1, 2, 3];

// ---------- http ----------
function headersFor(platforms) {
  const h = { "Content-Type": "application/json" };
  const needsX = !platforms || platforms.includes("twitter");
  if (needsX && process.env.AYRSHARE_X_API_KEY && process.env.AYRSHARE_X_API_SECRET) {
    h["X-Twitter-OAuth1-Api-Key"] = process.env.AYRSHARE_X_API_KEY;
    h["X-Twitter-OAuth1-Api-Secret"] = process.env.AYRSHARE_X_API_SECRET;
  }
  return h;
}

async function api(method, p, body, platforms) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(API + p, {
      method,
      headers: headersFor(platforms),
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { status: "error", raw: text.slice(0, 500) };
    }
    if ((res.status === 401 || res.status === 403) && attempt === 0) {
      console.error(`[ayrshare] ${res.status} on ${p}, retrying once in 60 s`);
      await new Promise((r) => setTimeout(r, 60000));
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      json.auth_problem = `HTTP ${res.status}: the Ayrshare key (Authorization header) looks missing or rejected`;
    }
    json._http = res.status;
    return json;
  }
}

// ---------- time ----------
function tzParts(date, tz = TZ) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const o = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour === "24" ? "00" : o.hour}:${o.minute}` };
}
// Local wall-clock time in TZ -> UTC Date (two passes handle DST).
function zonedToUtc(dateStr, timeStr, tz = TZ) {
  // a slot past "24:00" is the next morning of that posting day (owner 2026-12-18: posting runs "from 3pm to 3am")
  const [hh, mm] = String(timeStr).split(":").map(Number);
  if (hh >= 24) {
    dateStr = new Date(Date.parse(`${dateStr}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
    timeStr = `${String(hh - 24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }
  const guess = new Date(`${dateStr}T${timeStr}:00Z`);
  let t = guess.getTime();
  for (let i = 0; i < 2; i++) {
    const p = tzParts(new Date(t), tz);
    const shown = new Date(`${p.date}T${p.time}:00Z`).getTime();
    t += guess.getTime() - shown;
  }
  return new Date(t);
}
const daysAgo = (iso) => (Date.now() - new Date(iso).getTime()) / 86400000;
const hoursAgo = (iso) => (Date.now() - new Date(iso).getTime()) / 3600000;

// ---------- rng (seeded per day so a re-run picks the same things) ----------
function rng(seedStr) {
  let h = 2166136261;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- tags ----------
function bankTags(bank, source) {
  const p = bank?.platforms?.[source];
  if (!p || !Array.isArray(p.tags)) return [];
  return p.tags.filter((t) => t.use_in_posts !== false).map((t) => t.tag.replace(/^#/, "").toLowerCase());
}
// Topic tags (the owner, 2026-12-06): an ad whose content isn't studying (a story, a non-study explainer) carries
// `topic_tags` in social/ads.json, tags that match what the video is about (The Text: #relationship #cheating
// #loyalty #school #girl, the owner's own set). Those go on every platform in place of the study bank tags, and
// tag_set/tag_count tests skip those posts. Study-content ads keep the bank's study tags.
// `topic_tags_by_platform` {platform: [tags]} replaces topic_tags on that platform only (the owner, 2026-12-13: the
// timing-challenge pause tags are for Instagram only; every other platform keeps topic_tags).
function topicTags(ad, platform) {
  const list = platform && Array.isArray(ad?.topic_tags_by_platform?.[platform]) ? ad.topic_tags_by_platform[platform] : ad?.topic_tags;
  return Array.isArray(list) ? list.map((t) => String(t).replace(/^#/, "").toLowerCase()).filter(Boolean) : [];
}
function pickTags(bank, platform, cfg, setting, ad) {
  const source = cfg.platforms[platform].tag_source;
  const topic = topicTags(ad, platform);
  if (topic.length) return { tags: topic, source: "topic" };
  let pool = bankTags(bank, source);
  if (!pool.length && platform === "twitter") pool = bankTags(bank, "instagram");
  const n = Number(setting.tag_count);
  // "swap:<tag>": the usual top tags with the last one replaced by <tag> (one change). The tag must be in this
  // platform's bank with sources (an experiment_only tag is allowed here and nowhere else).
  const swap = String(setting.tag_set).startsWith("swap:") ? String(setting.tag_set).slice(5) : null;
  if (swap) {
    const known = (bank?.platforms?.[source]?.tags || []).some((t) => t.tag === swap && (t.use_in_posts !== false || t.experiment_only));
    if (!known) return { tags: pool.slice(0, n), source, note: `#${swap} is not in the ${source} tag bank: champion tags used` };
    const base = pool.filter((t) => t !== swap).slice(0, n);
    base[Math.max(0, n - 1)] = swap;
    return { tags: base, source };
  }
  const start = setting.tag_set === "next" ? Math.min(2, Math.max(0, pool.length - n)) : 0;
  return { tags: pool.slice(start, start + n), source };
}
// Hidden YouTube keywords (snippet.tags seen on 3+ organic Shorts from 2+ channels), sent as youTubeOptions.tags.
function youtubeKeywords(bank, limit = 8) {
  return (bank?.platforms?.youtube?.keyword_tags || []).slice(0, limit).map((k) => k.keyword);
}

// ---------- captions ----------
const firstSentence = (s) => {
  const m = s.match(/^(.+?[.!?…](?:\s|$)|.+?(?:💀|😭|😤|😳|💔|🤯|😡|😶|📈|🧠|🪐|📚)(?:\s|$))/u);
  return (m ? m[1] : s).trim();
};
function stripCta(s) {
  return s
    .replace(/\s*turn your notes into reels at unspool\.cc \(link in bio\)\.?/i, "")
    // the whole sentence that ends in the link, not just the link (else "...quizzes at" is left dangling)
    .replace(/(^|[.!?…]|\p{Extended_Pictographic})\s*[^.!?…\n\p{Extended_Pictographic}]*?unspool\.cc \(link in bio\)\.?/iu, "$1")
    .trim();
}

function buildPost(ad, platform, setting, tags) {
  // caption_exact {platform: text}: the owner's own description, posted word for word with its own tags (owner
  // 2026-12-14, bee-sting: "use these tags exactly this is full desc"); no hook line, CTA or bank tags are added.
  const exact = ad.caption_exact?.[platform];
  if (typeof exact === "string" && exact.trim()) return { text: exact, title: platform === "youtube" || platform === "facebook" ? [...firstSentence(exact)].slice(0, 95).join("").trim() : null };
  const isMeta = platform === "instagram" || platform === "facebook";
  let body = isMeta ? ad.caption_instagram : ad.caption_short_form;
  const hasCta = /unspool\.cc/i.test(body);
  body = stripCta(body);
  if (setting.length === "short") body = firstSentence(body);
  let hookLine = "";
  if (setting.hook === "title" && platform !== "youtube") hookLine = ad.title;
  if (setting.hook === "benefit") hookLine = BENEFIT_HOOK;
  const lines = [];
  if (hookLine && hookLine.toLowerCase() !== body.toLowerCase()) lines.push(hookLine);
  lines.push(body);
  if (setting.length === "long") lines.push(PRODUCT_LINE);
  if (setting.description === "cta") {
    if (platform === "instagram") lines.push("turn your notes into reels at unspool.cc (link in bio)");
    // Facebook: no link in the caption (the owner, 2026-12-08, "do all" on the research report): Meta says Reels
    // captions without a link do best. The tagged /go link stays in the first comment, so visits are still counted.
    else if (platform === "facebook") lines.push("turn your notes into study reels at unspool.cc");
    else if (LINK_PLATFORMS.has(platform)) lines.push(`Turn your notes into study reels: ${goLink(platform)}`);
    else lines.push("turn your notes into study reels at unspool.cc");
  } else if (hasCta && isMeta) {
    // no_cta: the CTA sentence was stripped above on purpose
  }
  const hashLine = tags.map((t) => "#" + t).join(" ");
  const sep = platform === "youtube" || platform === "facebook" ? "\n\n" : " ";
  let text = lines.join(platform === "youtube" || platform === "facebook" ? "\n\n" : " ");
  if (hashLine) text += sep + hashLine;

  let title = null;
  if (platform === "youtube" || platform === "facebook") {
    const base = setting.hook === "caption" ? firstSentence(ad.caption_short_form) : setting.hook === "benefit" ? `${ad.title} | study tips` : ad.title;
    title = [...base].slice(0, 95).join("").trim();
  }
  if (platform === "twitter" && text.length > 270) text = text.slice(0, 267).trim() + "…";
  return { text, title };
}

// Last pushed commit that has this file: the branch's upstream, or else any remote branch (a fresh branch has no upstream).
function pushedShaFor(file) {
  for (const ref of ["@{u}", "--remotes"]) {
    try {
      const sha = execSync(`git log -1 --format=%H ${ref} -- "${file}"`, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
      if (sha) return sha;
    } catch { /* no upstream: try the next ref */ }
  }
  return "";
}

// tags available per platform (set in main) so tag_count tests never ask for more than the bank has
const poolSize = {};

// ---------- selection ----------
// posts that never went out: rejected by the network, or cancelled by us (cancel command)
const DEAD = new Set(["error", "deleted"]);
function postedRecently(log, platform, adId, days) {
  const manual = log.manual_history.exclusions.some(
    (e) => e.ad === adId && (e.platforms.includes(platform) || e.platforms.includes("all")) && daysAgo(e.posted) < days,
  );
  const ours = log.posts.some(
    (p) => p.platform === platform && p.video === adId && !DEAD.has(p.status) && daysAgo(p.scheduled_for) < days,
  );
  return manual || ours;
}
// No repeats (config.platforms.<p>.no_repeats; 2026-12-07, after TikTok and YouTube stopped showing our posts): on
// these platforms an ad goes up once per account, ever. No second upload of the same video, no hook variant of a
// video the account already posted, nothing from the same family (the -long / -angry cuts of one story). TikTok doesn't
// recommend "duplicated content" or "unoriginal or reproduced content that does not have any new or creative changes",
// and accounts that keep posting it can lose recommendations altogether; YouTube's Shorts feed has downranked re-uploads
// since October 2026. Counts our posts (not cancelled), the account's older posts matched to an ad (history_posts) and
// hand posts (manual_history). Returns a filter that keeps the ads still allowed on the platform.
// Since 2026-12-07 this is the rule on every platform (config.no_repeats.on, the owner: "no more reposts from now on
// make that a rule"); a platform's own no_repeats flag still works on its own.
// An owner-ordered repeat (config.queued_ads[].repeat = { dates: ["YYYY-MM-DD", ...], why }): the owner asked for this
// one ad to go out again on these plan dates (2026-12-13: "keep it circulation throughout the week just in case low
// numbers because of the time and day"). Due on a listed date until a live post of it is planned that day. Only for
// entries the owner asked for; the no-reposts rule still holds for every other ad.
function repeatDue(log, q, platform, date) {
  if (!q.repeat || !(q.repeat.dates || []).includes(date)) return false;
  return !log.posts.some((p) => p.platform === platform && p.video === q.ad && !DEAD.has(p.status) && p.plan_date === date);
}
const noRepeatsOn = (log, platform) => Boolean(log.config.no_repeats?.on || log.config.platforms[platform]?.no_repeats);
function repeatFilter(log, platform, ads) {
  if (!noRepeatsOn(log, platform)) return () => true;
  const ids = new Set([
    ...log.posts.filter((p) => p.platform === platform && !DEAD.has(p.status)).map((p) => p.video),
    ...(log.history_posts || []).filter((h) => h.platform === platform && h.ad).map((h) => h.ad),
    ...log.manual_history.exclusions.filter((e) => e.platforms.includes(platform) || e.platforms.includes("all")).map((e) => e.ad),
  ]);
  const fams = new Set(ads.filter((a) => ids.has(a.id)).map((a) => a.family));
  return (a) => !ids.has(a.id) && !fams.has(a.family);
}
function familyRecently(log, platform, family, ads, days) {
  return log.posts.some((p) => {
    if (p.platform !== platform || DEAD.has(p.status) || daysAgo(p.scheduled_for) >= days) return false;
    const a = ads.find((x) => x.id === p.video);
    return a && a.family === family;
  });
}
function adScore(log, adId) {
  const s = log.posts.filter((p) => p.video === adId && typeof p.score === "number").map((p) => p.score);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
}
function chooseVideos(log, ads, platform, n, rand, taken) {
  const cfg = log.config;
  const pool = ads.filter(
    (a) =>
      a.eligible &&
      !taken.has(a.id) &&
      !postedRecently(log, platform, a.id, cfg.repost_cooldown_days) &&
      !familyRecently(log, platform, a.family, ads, cfg.family_cooldown_days),
  );
  const ranked = pool
    .map((a) => {
      const s = adScore(log, a.id);
      const everOnPlatform = log.posts.some((p) => p.platform === platform && p.video === a.id);
      // winners first (by their average score); never-tried ads count as slightly above average
      const pri = s !== null ? s : everOnPlatform ? 0.95 : 1.05;
      return { a, pri: pri + rand() * 0.1 };
    })
    .sort((x, y) => y.pri - x.pri);
  const out = [];
  const fams = new Set();
  for (const r of ranked) {
    if (fams.has(r.a.family)) continue;
    out.push(r.a);
    fams.add(r.a.family);
    if (out.length >= n) break;
  }
  return out;
}

// ---------- variants (scripts/social/variants.mjs writes social/variants.json) ----------
// A variant is a new file made from one of our ads (new hook text, cold open, first frame, tighter cut). It counts as
// a different file, so it may run on a platform 10 days after its parent ad was last there (config.top_variant_after_days),
// but never the same variant twice within the repost cooldown.
function lastPostOfAd(log, platform, adId) {
  const ours = log.posts.filter((p) => p.platform === platform && p.video === adId && !DEAD.has(p.status)).map((p) => p.scheduled_for);
  const manual = log.manual_history.exclusions.filter((e) => e.ad === adId && (e.platforms.includes(platform) || e.platforms.includes("all"))).map((e) => e.posted);
  const all = [...ours, ...manual].sort();
  return all.length ? all[all.length - 1] : null;
}
// A variant is a copy of its parent's file with one change. When the parent is rebuilt (e.g. re-voiced with ElevenLabs),
// variants cut from the old file are stale: they would bring the old voice back. Only variants whose parent_sha256
// matches the parent file as it is now are used.
const shaCache = new Map();
function fileSha(rel) {
  if (!shaCache.has(rel)) {
    const f = path.join(ROOT, rel);
    shaCache.set(rel, existsSync(f) ? createHash("sha256").update(readFileSync(f)).digest("hex") : null);
  }
  return shaCache.get(rel);
}
const variantCurrent = (v) => v.same_file || !v.parent_sha256 || !v.parent_file || fileSha(v.parent_file) === v.parent_sha256;
function usableVariants(log, platform, variants, adId) {
  const cfg = log.config;
  const last = lastPostOfAd(log, platform, adId);
  const rested = (v) => !last || daysAgo(last) >= (v.same_file ? cfg.repost_cooldown_days : cfg.top_variant_after_days || 10);
  return (variants || []).filter((v) =>
    v.parent === adId && rested(v) && ["ready", "winner"].includes(v.status) && v.verified?.ok && (v.media_url || v.same_file) && variantCurrent(v) &&
    (!v.expires_at || new Date(v.expires_at).getTime() > Date.now() + 3 * 86400000) &&
    !log.posts.some((p) => p.platform === platform && p.variant_id === v.id && !DEAD.has(p.status) && daysAgo(p.scheduled_for) < cfg.repost_cooldown_days),
  ).sort((a, b) => Number(b.status === "winner") - Number(a.status === "winner") || (a.posts_count || 0) - (b.posts_count || 0));
}

// Planner mix (config.planner_mix): ~60% top-third ads, ~25% untested ads, ~15% experiments. Top ads that haven't
// run on this platform yet go first, so a winner on one platform gets tried on the others. Breakout ads (3x+ the
// account average) go before everything on platforms they haven't been on. While a top ad sits out its 14 days, its
// top slot can take a new variant of it (10+ days after it last ran there). Experiment slots try one hook variant
// (one change to the video) when there is one, otherwise one caption/setting change.
function chooseMix(log, ads, platform, n, rand, taken, ranking, extra = {}) {
  const cfg = log.config;
  const mixCfg = cfg.planner_mix;
  const variants = extra.variants || [];
  const info = Object.fromEntries((ranking?.tested || []).map((r) => [r.ad, r]));
  const onPlatform = (id) => log.posts.some((p) => p.platform === platform && p.video === id && !DEAD.has(p.status)) || (log.history_posts || []).some((h) => h.platform === platform && h.ad === id) ||
    log.manual_history.exclusions.some((e) => e.ad === id && (e.platforms.includes(platform) || e.platforms.includes("all")));
  const familyOk = (a) => !familyRecently(log, platform, a.family, ads, cfg.family_cooldown_days);
  const available = (a) => a.eligible && !taken.has(a.id) && info[a.id]?.tier !== "retired" &&
    !postedRecently(log, platform, a.id, cfg.repost_cooldown_days) && familyOk(a);
  const byScore = (x, y) => (info[y.id]?.score ?? 0) - (info[x.id]?.score ?? 0) + (rand() - 0.5) * 0.02;
  // a format's score on this platform once it has 2+ posts here, else across all platforms (formats_by_platform)
  const fmtScore = (a) => { const pf = ranking?.formats_by_platform?.[platform]?.[a.format]; return pf && pf.posts >= 2 ? pf.score : ranking?.formats?.[a.format]?.score ?? 1; };
  const pools = {
    top: () => ads.filter((a) => available(a) && info[a.id]?.tier === "top").sort((x, y) => Number(onPlatform(x.id)) - Number(onPlatform(y.id)) || byScore(x, y)),
    // untested ads: not yet on this platform first, then formats that score best for us (ranking.formats), with some chance
    untested: () => ads.filter((a) => available(a) && !info[a.id]).sort((x, y) => Number(onPlatform(x.id)) - Number(onPlatform(y.id)) || fmtScore(y) - fmtScore(x) + (rand() - 0.5) * 0.4),
    middle: () => ads.filter((a) => available(a) && info[a.id]?.tier === "middle").sort(byScore),
    tested: () => ads.filter((a) => available(a) && info[a.id]).sort(byScore),
  };
  // a variant of a top (or any tested, for experiments) ad whose original is resting
  // needParent: a hook test only means something where the original has already run (its posts are the comparison)
  const variantPick = (tiers, used, needParent = false) => {
    for (const a of ads.filter((x) => x.eligible && !taken.has(x.id) && familyOk(x) && tiers.includes(info[x.id]?.tier) && !used.has(x.family) && (!needParent || onPlatform(x.id))).sort(byScore)) {
      const v = usableVariants(log, platform, variants, a.id)[0];
      if (v) return { ad: a, variant: v };
    }
    return null;
  };
  const out = [];
  const fams = new Set();
  // breakouts first: flagged in the last 24 h, never on this platform (original), else a variant
  for (const b of extra.breakouts || []) {
    if (out.length >= n) break;
    const a = ads.find((x) => x.id === b.ad);
    if (!a || taken.has(a.id) || fams.has(a.family) || b.platform === platform) continue;
    if (!onPlatform(a.id) && !postedRecently(log, platform, a.id, cfg.repost_cooldown_days)) {
      out.push({ ad: a, bucket: "breakout", pool: `breakout from ${b.platform}` });
    } else {
      const v = usableVariants(log, platform, variants, a.id)[0];
      if (!v) continue;
      out.push({ ad: a, variant: v, bucket: "breakout", pool: `breakout from ${b.platform} (variant)` });
    }
    fams.add(a.family);
    taken.add(a.id);
  }
  // queued ads (config.queued_ads: a series part people are waiting for, an owner upload) go next, once per platform
  for (const q of extra.queued || []) {
    if (out.length >= n) break;
    const a = ads.find((x) => x.id === q.ad);
    if (!a || taken.has(a.id) || fams.has(a.family) || (!q.repeat && postedRecently(log, platform, a.id, cfg.repost_cooldown_days))) continue;
    out.push({ ad: a, bucket: "queued", pool: q.why || "queued" });
    fams.add(a.family);
    taken.add(a.id);
  }
  // owner-approved trend ads that pass the checklist (social/trend-ads.json) count as untested ads
  for (const t of extra.trendAds || []) {
    if (out.length >= n) break;
    const a = ads.find((x) => x.id === t.ad);
    if (!a || !available(a) || fams.has(a.family) || onPlatform(a.id)) continue;
    out.push({ ad: a, bucket: "untested", pool: "new trend ad (approved)" });
    fams.add(a.family);
    taken.add(a.id);
  }
  if (extra.breakoutsOnly) return out;
  if (mixCfg.lineup) return dailyLineup(log, ads, platform, n, rand, taken, extra, { out, fams, info, onPlatform, familyOk, available, pools, fmtScore, variants });
  while (out.length < n) {
    const r = rand();
    const bucket = r < mixCfg.top ? "top" : r < mixCfg.top + mixCfg.untested ? "untested" : "experiment";
    let pick = null;
    let from = null;
    let variant = null;
    if (bucket === "experiment") {
      const vp = variantPick(["top", "middle", "bottom"], fams, true);
      if (vp) { pick = vp.ad; variant = vp.variant; from = "variant (hook test)"; }
    }
    if (!pick) {
      // experiments run on already-tested ads where possible, so the changed variable is the only big difference
      // a top slot never falls back to a bottom-third ad: while top ads rest it takes a top-ad variant, then middle, then untested
      const order = bucket === "top" ? ["top", "top-variant", "middle", "untested"] : bucket === "untested" ? ["untested", "middle", "tested"] : ["tested", "untested"];
      for (const pool of order) {
        if (pool === "top-variant") {
          const vp = variantPick(["top"], fams);
          if (vp) { pick = vp.ad; variant = vp.variant; from = pool; break; }
          continue;
        }
        pick = pools[pool]().find((a) => !fams.has(a.family) && !out.some((o) => o.ad.id === a.id));
        if (pick) {
          from = pool;
          // an ad that already ran on this platform comes back as a new variant when there is one, not the same file
          if (onPlatform(pick.id)) {
            const v = usableVariants(log, platform, variants, pick.id)[0];
            if (v) { variant = v; from = `${pool} (new variant; the original already ran here)`; }
          }
          break;
        }
      }
    }
    if (!pick) break;
    fams.add(pick.family);
    taken.add(pick.id);
    out.push({ ad: pick, variant, bucket, pool: from });
  }
  return out;
}

// Post pattern (config.platforms.<p>.pattern = { cycle: ["story","timing",...,"ai"], why }): the owner, 2026-12-13,
// Instagram: "for every 1 Jake story (or any other successful story) is 1 timing and every 6 posts is a experiment ai
// one". The day's posts follow the cycle in order (12 a day = one cycle: 5 stories, 5 timing challenges, 2 AI reels).
// Each role takes the owner's queue first (queued_ads in order, repeats on their dates), then the best-scoring ad of
// that kind this account hasn't had. A role with nothing left gives its slot to the other kind (AI -> whichever of
// story/timing is behind today; timing <-> story), and the plan says so.
const TIMING_RE = /0 ms|timing challenge|pause (it )?(right )?before/i;
function patternKind(a, storyFmts) {
  if (a.ai_reel_test) return "ai";
  if (TIMING_RE.test(a.format_why || "")) return "timing";
  if (storyFmts.has(a.format)) return "story";
  return "other";
}
// Proven stories only (the owner, 2026-12-13: "only successful stories so yes Jake check statistics for successful ones
// don't make up new stories or use unproven ones"): a story-series ad may fill a story slot only if its series already
// reached pattern.proven_min_views views on one post on this platform (the best checkpoint or live reading in the log),
// or the series is in pattern.proven_series (set from the stats). Other stories are not planned here at all.
const seriesOf = (a) => a.series || String(a.id).replace(/-part-\d+.*$/, "");
function provenSeries(log, allAds, platform) {
  const pat = log.config.platforms[platform]?.pattern || {};
  const min = pat.proven_min_views ?? 5000;
  const out = new Set(pat.proven_series || []);
  for (const p of log.posts) {
    if (p.platform !== platform || p.status !== "posted") continue;
    const a = allAds.find((x) => x.id === p.video);
    if (!a || a.format !== "story-series") continue;
    const cps = Object.values(p.checkpoints || {});
    const best = Math.max(0, ...cps.map((c) => c?.metrics?.views ?? 0), p.live_views ?? 0);
    if (best >= min) out.add(seriesOf(a));
  }
  return out;
}
function patternPicks(log, ads, platform, n, taken, queued, already, allAds, info) {
  const pc = log.config.platforms[platform] || {};
  const cycle = pc.pattern.cycle;
  const storyFmts = new Set(pc.lineup?.story_formats || ["story-series"]);
  const proven = provenSeries(log, allAds, platform);
  const kindOf = (a) => { const k = patternKind(a, storyFmts); return k === "story" && !proven.has(seriesOf(a)) ? "unproven" : k; };
  const counts = { story: 0, timing: 0, ai: 0 };
  for (const p of already) { const a = allAds.find((x) => x.id === p.video); if (a) counts[kindOf(a)] = (counts[kindOf(a)] || 0) + 1; }
  const fams = new Set(already.map((p) => allAds.find((x) => x.id === p.video)?.family).filter(Boolean));
  const used = new Set(taken);
  const score = (a) => info[a.id]?.score ?? 0;
  const ok = (a) => a && !used.has(a.id) && !fams.has(a.family);
  const pick = (kind) => {
    for (const q of queued) {
      const a = ads.find((x) => x.id === q.ad);
      if (ok(a) && kindOf(a) === kind) return { ad: a, bucket: "queued", pool: `${kind} (queued) ${q.why || ""}`.trim() };
    }
    const a = ads.filter((x) => x.eligible && ok(x) && kindOf(x) === kind).sort((x, y) => score(y) - score(x))[0];
    return a ? { ad: a, bucket: kind === "ai" ? "experiment" : kind === "story" ? "story" : "top", pool: `${kind} (best not yet on ${platform})` } : null;
  };
  const out = [], notes = [];
  let skipped = 0;
  for (let i = 0; out.length < n && i < n + cycle.length; i++) {
    const role = cycle[(already.length + out.length + skipped) % cycle.length];
    const order = role === "ai" ? ["ai", counts.story <= counts.timing ? "story" : "timing", counts.story <= counts.timing ? "timing" : "story"]
      : role === "story" ? ["story", "timing"] : ["timing", "story"];
    let got = null, k = null;
    for (k of order) if ((got = pick(k))) break;
    if (!got) { notes.push(`${role}: nothing left of any kind`); skipped++; continue; }
    if (k !== role) notes.push(`${role} slot -> ${k} (no ${role} ad left)`);
    out.push({ ...got, pattern_role: role });
    used.add(got.ad.id); fams.add(got.ad.family); counts[k]++;
  }
  return { picks: out, notes };
}

// Daily lineup (config.planner_mix.lineup; the owner, 2026-12-06: "post every variation of ads during the day: one can
// be the story, more experimental ads you think will do well"). Each platform's day is a set of roles instead of
// random draws, so every day covers a proven ad, a story and an experiment, with no format twice where avoidable:
//   1 post:  proven
//   2 posts: proven, experiment
//   3 posts: proven, story, experiment
//   4+:      proven, story, experiment, experiment, untested, ...
// proven     = a top-third ad (a new variant of it while the original rests), else middle, else untested
// story      = a story-series part or a trend explainer (our two best formats), best score or format score first
// experiment = a hook variant (story/curiosity hooks first, best-scoring parent formats first) where the original has
//              already run here; else an untested ad from our best-scoring format; else a setting test on a tested ad
const STORYISH = new Set(["story-series", "trend-explainer"]);
// A platform can set its own day (config.platforms.<p>.lineup = { roles, story_formats, why }), from how each format
// does there: e.g. Instagram and Facebook take two story-series parts a day because stories get several times the
// views of anything else there. roles are read in order and repeat from the start past their end.
function lineupRoles(n, pl) {
  if (pl?.lineup?.roles?.length) return Array.from({ length: n }, (_, i) => pl.lineup.roles[i % pl.lineup.roles.length]);
  const base = n <= 1 ? ["proven"] : n === 2 ? ["proven", "experiment"] : ["proven", "story", "experiment"];
  const more = ["experiment", "untested", "story", "experiment", "untested"];
  for (let i = 0; base.length < n; i++) base.push(more[i % more.length]);
  return base;
}
function dailyLineup(log, ads, platform, n, rand, taken, extra, m) {
  const { out, fams, info, onPlatform, familyOk, available, pools, fmtScore, variants } = m;
  const alreadyCount = extra.alreadyCount || 0;
  // posts already planned today and breakouts/queued/trend ads picked above fill roles first: a story-format one fills
  // the story role, anything else the proven role
  const pc = log.config.platforms[platform] || {};
  const roles = lineupRoles(alreadyCount + n, pc);
  const storyFmts = pc.lineup?.story_formats?.length ? new Set(pc.lineup.story_formats) : STORYISH;
  for (const f of [...(extra.alreadyFormats || []).map((format) => ({ format })), ...out.map((o) => o.ad)]) {
    const i = storyFmts.has(f.format) && roles.includes("story") ? roles.indexOf("story") : roles.includes("proven") ? roles.indexOf("proven") : 0;
    roles.splice(i, 1);
  }
  const fmts = new Set([...(extra.alreadyFormats || []), ...out.map((o) => o.ad.format)]);
  const fresh = (a) => !fams.has(a.family) && !out.some((o) => o.ad.id === a.id) && !taken.has(a.id);
  const firstOf = (list) => list.find((a) => fresh(a) && !fmts.has(a.format)) || list.find(fresh);
  const score = (a) => info[a.id]?.score ?? fmtScore(a);
  // an ad that already ran on this platform comes back as a new variant when there is one, not the same file
  const asNew = (a, pool) => {
    if (onPlatform(a.id)) {
      const v = usableVariants(log, platform, variants, a.id)[0];
      if (v) return { ad: a, variant: v, pool: `${pool} (new variant; the original already ran here)` };
    }
    return { ad: a, variant: null, pool };
  };
  const variantOf = (cands, pool) => {
    for (const a of cands) {
      if (!fresh(a)) continue;
      const v = usableVariants(log, platform, variants, a.id)[0];
      if (v) return { ad: a, variant: v, pool };
    }
    return null;
  };
  const hookTest = () => {
    const STY = { story: 2, curiosity: 2, question: 1, pov: 1 };
    const cands = [];
    for (const a of ads) {
      if (!a.eligible || !fresh(a) || !familyOk(a) || info[a.id]?.tier === "retired" || !onPlatform(a.id)) continue;
      for (const v of usableVariants(log, platform, variants, a.id)) {
        if (v.change_type !== "hook") continue;
        cands.push({ a, v, pri: (STY[v.hook_style] || 0) + fmtScore(a) + (info[a.id]?.score ?? 0) * 0.5 - (v.posts_count || 0) * 0.5 + rand() * 0.3 });
      }
    }
    cands.sort((x, y) => Number(!fmts.has(y.a.format)) - Number(!fmts.has(x.a.format)) || y.pri - x.pri);
    return cands.length ? { ad: cands[0].a, variant: cands[0].v, pool: `variant (hook test, ${cands[0].v.hook_style || "hook"})` } : null;
  };
  for (const role of roles) {
    if (out.length >= n) break;
    let got = null;
    let bucket = role === "proven" ? "top" : role;
    if (role === "proven") {
      let a = firstOf(pools.top());
      if (a) got = asNew(a, "top");
      if (!got) got = variantOf(ads.filter((x) => x.eligible && familyOk(x) && info[x.id]?.tier === "top").sort((x, y) => score(y) - score(x)), "top-variant");
      if (!got && (a = firstOf(pools.middle()))) got = asNew(a, "middle");
      if (!got && (a = firstOf(pools.untested()))) { got = asNew(a, "untested"); bucket = "untested"; }
    } else if (role === "story") {
      // not yet on this platform first; then 45 s or shorter (story watch time runs about 11-20 s, 2026-12-06), so a
      // long cut only goes out when no short one is left; then series parts (they drew the views and comments on
      // Instagram, Facebook and YouTube), earliest part first so newcomers can catch up; then score
      const partNo = (x) => Number((x.id.match(/part-(\d+)/) || [])[1] || 0);
      const long = (x) => (x.duration_s || 0) > 45;
      const cands = ads.filter((x) => available(x) && storyFmts.has(x.format))
        .sort((x, y) => Number(onPlatform(x.id)) - Number(onPlatform(y.id)) || Number(long(x)) - Number(long(y)) || Number(!x.series) - Number(!y.series)
          || (x.series && x.series === y.series ? partNo(x) - partNo(y) : 0) || score(y) - score(x) + (rand() - 0.5) * 0.1);
      const a = firstOf(cands);
      if (a) got = asNew(a, `story (${a.format})`);
      if (!got) got = variantOf(ads.filter((x) => x.eligible && familyOk(x) && storyFmts.has(x.format) && info[x.id]?.tier !== "retired").sort((x, y) => score(y) - score(x)), "story (new variant)");
    } else if (role === "experiment") {
      got = hookTest();
      if (!got) {
        // no hook test due here: an untested ad from our best-scoring format is the experiment
        const a = firstOf(pools.untested().sort((x, y) => fmtScore(y) - fmtScore(x) + (rand() - 0.5) * 0.2));
        if (a) { got = { ad: a, variant: null, pool: `untested (best format: ${a.format})` }; bucket = "untested"; }
      }
      if (!got) { const a = firstOf(pools.tested()); if (a) got = { ad: a, variant: null, pool: "tested (setting test)" }; }
    } else {
      const a = firstOf(pools.untested().sort((x, y) => fmtScore(y) - fmtScore(x) + (rand() - 0.5) * 0.4));
      if (a) got = asNew(a, "untested");
    }
    if (!got) {
      const a = firstOf(pools.tested()) || firstOf(pools.untested());
      if (a) { got = asNew(a, "fallback"); bucket = info[a.id] ? "top" : "untested"; }
    }
    if (!got) break;
    fams.add(got.ad.family);
    taken.add(got.ad.id);
    fmts.add(got.ad.format);
    out.push({ ...got, bucket });
  }
  return out;
}

// ---------- time slots ----------
const toMin = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + m; };
// First of `wanted`, then the platform's slots, then every slot, that is still ahead today and at least
// config.min_gap_minutes from the platform's other posts that day.
// config.platforms.<p>.quiet_hours {from, to} (ET, may wrap midnight): no post is planned in that window.
// Instagram: owner 2026-12-14 4:22 am ET (correcting 3:37 am): posts only 3 PM-3 AM ET, so quiet_hours is 03:00-15:00.
// 2026-12-19 to 2027-01-02 (temp_window, school break): 12 PM-3 AM ET on every posting platform.
function inQuiet(q, s) {
  if (!q?.from || !q?.to || !s) return false;
  const m = toMin(s), a = toMin(q.from), b = toMin(q.to);
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
function pickSlot(cfg, date, wanted, platformSlots, used, only = false) {
  const gap = cfg.min_gap_minutes || 90;
  const future = (s) => zonedToUtc(date, s).getTime() >= Date.now() + 15 * 60000;
  const ok = (s) => future(s) && !inQuiet(cfg.quiet_hours, s) && [...used].every((u) => Math.abs(toMin(u) - toMin(s)) >= gap);
  for (const s of only ? [wanted] : [wanted, ...platformSlots, ...cfg.slots]) if (s && ok(s)) return s;
  return null;
}

function champion(log, platform) {
  if (!log.champions[platform]) {
    log.champions[platform] = { ...CHAMPION_DEFAULT, ...(CHAMPION_OVERRIDES[platform] || {}) };
  }
  return log.champions[platform];
}
function variableValues(log, platform, v) {
  if (v === "slot") return log.config.slots;
  if (v === "tag_count" && platform === "twitter") return TWITTER_TAG_COUNTS;
  return VARIABLES[v];
}
function pickExperiment(log, platform, rand, usedToday) {
  const champ = champion(log, platform);
  // owner-queued experiments (config.platforms.<p>.queued_experiments) go first until each has 3 posts
  for (const q of log.config.platforms[platform].queued_experiments || []) {
    if (String(champ[q.variable]) === String(q.value) || usedToday.has(`${q.variable}=${q.value}`)) continue;
    if ((log.dropped[platform] || []).some((d) => d.variable === q.variable && String(d.value) === String(q.value))) continue;
    const trials = log.posts.filter((p) => p.platform === platform && p.variable_tested === q.variable && String(p.variant) === String(q.value) && !DEAD.has(p.status)).length;
    if (trials < (q.posts || 3)) return { v: q.variable, val: q.value, trials, queued: true };
  }
  const cands = [];
  for (const v of Object.keys(VARIABLES)) {
    for (const val of variableValues(log, platform, v)) {
      if (v !== "slot" && String(champ[v]) === String(val)) continue;
      if (v === "slot" && log.config.platforms[platform].default_slots.includes(val)) continue;
      if (v === "tag_count" && poolSize[platform] !== undefined && Number(val) > poolSize[platform]) continue;
      if (v === "tag_set" && poolSize[platform] !== undefined && poolSize[platform] < Number(champ.tag_count) + 2) continue;
      if ((log.dropped[platform] || []).some((d) => d.variable === v && String(d.value) === String(val))) continue;
      if (usedToday.has(`${v}=${val}`)) continue;
      const trials = log.posts.filter((p) => p.platform === platform && p.variable_tested === v && String(p.variant) === String(val)).length;
      cands.push({ v, val, trials, r: rand() });
    }
  }
  cands.sort((a, b) => a.trials - b.trials || a.r - b.r);
  return cands[0] || null;
}

// ---------- commands ----------
async function cmdStatus(log, bank) {
  const u = await api("GET", "/user");
  const accounts = (u.displayNames || []).map((d) => ({
    platform: d.platform,
    handle: d.handle || d.username,
    page_or_channel: d.pageName || d.channelTitle || d.displayName,
    profile: d.profileUrl,
  }));
  // X switched off by the owner: no check at all (no API call, no X headers sent).
  const xOff = Boolean(log.config.platforms.twitter?.owner_off);
  const x = xOff ? {} : await api("POST", "/analytics/social", { platforms: ["twitter"] }, ["twitter"]);
  const xs = xOff ? null : x.twitter && x.twitter.status === "error" ? x.twitter : x.status === "error" ? x : null;
  const bankAge = bank?.checked_on ? daysAgo(bank.checked_on + "T00:00:00Z").toFixed(1) : "none";
  const upcoming = log.posts.filter((p) => p.status === "scheduled").map((p) => `${p.platform} ${p.scheduled_for} ${p.video}`);
  // How Instagram is linked. Meta's audio API answers code 514 only when the account is linked with Instagram
  // Login; hashtag search, brand lookups and music need the Facebook Page (Facebook Login) link.
  let igLink = null;
  if ((u.activeSocialAccounts || []).includes("instagram")) {
    const a = await api("GET", "/media/instagram/audio/search?query=study&limit=1", null, ["instagram"]);
    igLink = a.code === 514 ? "Instagram Login (hashtag search, brand lookups and music unavailable)" : a.status === "success" || Array.isArray(a.audio) ? "Facebook Page (Facebook Login)" : `unknown: ${a.code || a._http} ${a.message || ""}`.trim();
    log.config.platforms.instagram.link_type = igLink;
    log.config.platforms.instagram.link_checked_at = nowIso();
  }
  const linkedin = (u.activeSocialAccounts || []).includes("linkedin");
  console.log(JSON.stringify({ active: u.activeSocialAccounts, accounts, instagram_link: igLink, linkedin_linked: linkedin, x_check: xOff ? "off (owner)" : xs ? `${xs.code}: ${xs.message}` : "ok", tag_bank_age_days: bankAge, monthly_post_count: u.monthlyPostCount, monthly_post_quota: u.monthlyPostQuota ?? "not returned (Ayrshare omits it when the quota is 10,000+)", scheduled: upcoming, auth_problem: u.auth_problem }, null, 1));
  return { xOk: !xOff && !xs, xs, xOff, linkedin };
}

// The owner, 2026-12-06: voiceless ads don't work. Only ads with a voiceover are planned; ads.json marks each one
// narrated, demo_only (silent hook, only the demo reel talks) or none. An ad without the field (an owner upload) is allowed.
const VOICELESS = new Set(["none", "demo_only"]);
// The owner, 2026-12-06: "make sure to use eleven labs" (the Kokoro voices sounded choppy). Ads whose voice_engine in
// ads.json is not ElevenLabs are held until they are re-voiced (brand/ads/tools/take.py), and so are their variants.
const notElevenLabs = (a) => ["kokoro", "unknown"].includes(a.voice_engine);
// config.platforms.<p>.only (the owner's call): that platform plans only ads in these formats, or AI-made ads when
// ai_generated is true (the owner, 2026-12-08, Instagram: "only story + the ai stuff we made for insta").
const onlyOk = (pc, a) => !pc?.only || (((pc.only.formats || []).includes(a.format) || Boolean(pc.only.ai_generated && a.ai_generated) || (pc.only.ads || []).includes(a.id)) && requireOk(pc.only.require, a)); // only.ads: single ads the owner let through by name
// only.require {flag, except}: every ad on that platform must carry the flag (the owner, 2026-12-09: every Instagram
// story opens "You guys chose ___", except the cheating one), else it is not planned there at all
// only.require.equals {field: value}: also required (the owner, 2026-12-09: the opener card sits over the reel's clear first
// frame, opener_bg "first-frame")
const requireOk = (req, a) => !req || (req.except || []).includes(a.id) || (Boolean(a[req.flag]) && Object.entries(req.equals || {}).every(([k, v]) => a[k] === v));
// The voice and snap-line rules (both above and in cmdPlan) are the owner's, so the owner can pass one ad as it is:
// ads.json owner_approved_as_is {date, quote} (only ever set from the owner's own words, never by the agent alone).
const voiceRulesOk = (a) => (!VOICELESS.has(a.voice) && a.says_snap_line === true) || Boolean(a.owner_approved_as_is?.quote);
// New trend ads (social/trend-ads.json) only post once approved: the first batch needs the owner's "approve"; after a
// batch has been approved (first_batch_approved), later ads that pass the checklist may post (owner, 2026-12-06).
function trendAdOk(tj, t) {
  return Boolean(t.checklist_ok && t.status !== "retired" && (t.approved || tj.all_ads_approved || (tj.first_batch_approved && t.batch !== 1)));
}
// opts (used by replan): date, platforms, dry, refill {platform: n} (plan exactly n more there, replacing posts replan
// takes out), slots {platform: [HH:MM]} (where each new post goes, falling back to the next free slot), avoid {platform:
// Set of formats} (formats doing badly there today), exclude {platform: Set of ad ids}, keySuffix, replan {platform: why}
async function cmdPlan(log, bank, allAds, ranking, opts = {}) {
  const tj = readJson(TREND_ADS, { ads: [] });
  const held = new Set((tj.ads || []).filter((t) => !trendAdOk(tj, t)).map((t) => t.ad));
  // config.hold_ads: ads kept out of every plan until taken off the list (each entry has its reason)
  // an entry with allow_on (owner's call) is held everywhere except those platforms
  for (const h of log.config.hold_ads || []) if (!h.allow_on?.length) held.add(h.ad);
  const heldOn = (a, platform) => (log.config.hold_ads || []).some((h) => h.ad === a.id && h.allow_on?.length && !h.allow_on.includes(platform));
  // Owner rule (2026-12-08, "MUST ALWAYS HAVE THAT ... PUT IT IN THE STORY"): every ad says Unspool and "take a picture
  // of your notes and turn it into reels and quizzes" inside the story. Only ads checked for it (ads.json
  // says_snap_line: true, set after reading the final transcript) are planned.
  const ads = allAds.filter((a) => voiceRulesOk(a) && !notElevenLabs(a) && !held.has(a.id));
  const cfg = log.config;
  const date = opts.date || args.date || tzParts(new Date()).date;
  const only = opts.platforms || (args.platforms ? String(args.platforms).split(",") : null);
  const dry = opts.dry ?? Boolean(args.dry);
  if (!bank || !bank.platforms) throw new Error("social/tag-bank.json is missing: build the tag bank first (no made-up tags).");
  if (!dry) { const gd = []; spamGuard(log, gd); log.decisions = [...(log.decisions || []), ...gd].slice(-500); }
  const results = [];
  for (const [platform, pc] of Object.entries(cfg.platforms)) {
    if (only && !only.includes(platform)) continue;
    if (!pc.enabled) {
      results.push({ platform, skipped: pc.disabled_reason || "disabled" });
      continue;
    }
    // config.platforms[p].paused: nothing new is planned there through paused.until (an ET date), or at all while
    // paused.until is null (only the owner lifts it). Under no reposts each ad gets one shot per account, so posting into
    // an account the platform is holding back wastes it. The first day back carries paused.first_day_posts (a test post).
    const pz = pausedFor(pc, date);
    if (pz) {
      results.push({ platform, skipped: pz });
      continue;
    }
    const already = log.posts.filter((p) => p.platform === platform && p.plan_date === date && !DEAD.has(p.status));
    const breakoutsOnly = Boolean(args.breakouts);
    // a breakout push may go one over the day's count; `--extra N` (owner asks for more posts that day, e.g. approved
    // ads to go out today) may go N over, never past the platform's max_per_day
    const extra = Number(args.extra || 0);
    // `--over-max` (only on the owner's request, e.g. an owner upload to go out next): N more than already planned,
    // even past max_per_day (our own cap; Ayrshare allows TikTok 15, YouTube 10, Instagram 50 a day)
    let cap = breakoutsOnly ? pc.per_day + 1 : args["over-max"] ? already.length + extra : Math.min(pc.per_day + extra, pc.max_per_day || pc.per_day + extra);
    // replan: as many new posts as it took out, so the day's count stays the same
    if (opts.refill) cap = already.length + (opts.refill[platform] || 0);
    if (firstDayBack(pc, date)) cap = Math.min(cap, pc.paused.first_day_posts);
    // the spam guard is on (posts stopped being seen): nothing over safe_per_day, not even breakouts; only an owner --over-max
    if (guardOn(pc) && !args["over-max"]) cap = Math.min(cap, guardDayCap(pc, date));
    // `--max N`: plan at most N posts on this run (the rest of the day's slots stay open for parts still being made); never more than the cap
    const need0 = breakoutsOnly ? Math.min(1, cap - already.length) : cap - already.length;
    const need = args.max != null ? Math.max(0, Math.min(need0, Number(args.max) || 0)) : need0;
    if (need <= 0) {
      results.push({ platform, skipped: "already planned for " + date });
      continue;
    }
    const rand = rng(`${date}:${platform}${breakoutsOnly ? ":b" : ""}`);
    const taken = new Set([...already.map((p) => p.video), ...(opts.exclude?.[platform] || [])]);
    const useMix = cfg.planner_mix?.enabled || breakoutsOnly;
    // `plan --ad ID` (owner: "post that"): only that queued ad is planned this run, ahead of breakouts
    const breakouts = args.ad ? [] : (log.breakouts || []).filter((b) => hoursAgo(b.at) < 24 && !(b.pushed || []).includes(platform));
    const trendAds = (tj.ads || []).filter((t) => trendAdOk(tj, t));
    // queued ads (new ads the owner approved, owner uploads) wait while the spam guard is on: a new video gets one first
    // upload per account (a re-upload is a duplicate), so it isn't spent on a feed that isn't showing our posts
    const queued = breakoutsOnly || guardOn(pc) ? [] : (cfg.queued_ads || []).filter((q) => (q.platforms || []).includes(platform) && (!(q.done || {})[platform] || repeatDue(log, q, platform, date)) && (!args.ad || q.ad === args.ad));
    // owner-ordered repeats (queued_ads[].repeat.dates) get past the no-reposts filter on their dates only
    const repeatIds = new Set(queued.filter((q) => repeatDue(log, q, platform, date)).map((q) => q.ad));
    // replan: formats doing badly on this platform today are left out (a breakout still goes)
    const avoid = opts.avoid?.[platform];
    const notRepeat = repeatFilter(log, platform, allAds);
    const adsHere = (avoid?.size ? ads.filter((a) => !avoid.has(a.format) || breakouts.some((b) => b.ad === a.id)) : ads).filter((a) => notRepeat(a) || repeatIds.has(a.id))
      .filter((a) => !heldOn(a, platform) && onlyOk(pc, a));
    const pat = pc.pattern?.cycle?.length && !breakoutsOnly && !args.ad
      ? patternPicks(log, adsHere, platform, need, taken, queued, already, allAds, Object.fromEntries((ranking?.tested || []).map((r) => [r.ad, r])))
      : null;
    if (pat?.notes.length) results.push({ platform, pattern: pat.notes.join("; ") });
    const picks = pat ? pat.picks : useMix
      ? chooseMix(log, adsHere, platform, need, rand, taken, ranking, { variants: readJson(VARIANTS, { variants: [] }).variants, breakouts, trendAds, breakoutsOnly, queued,
        alreadyCount: already.length, alreadyFormats: already.map((p) => allAds.find((a) => a.id === p.video)?.format).filter(Boolean) })
      : chooseVideos(log, adsHere, platform, need, rand, taken).map((ad) => ({ ad, bucket: null, pool: null }));
    if (breakoutsOnly && !picks.length) {
      results.push({ platform, skipped: "no breakout to push" });
      continue;
    }
    if (!breakoutsOnly && !opts.refill && picks.length < need && noRepeatsOn(log, platform)) {
      results.push({ platform, short: `${need - picks.length} of ${need} not planned on ${date}: no ads left that this account hasn't had (no reposts). New ads needed, new story parts first.` });
    }
    const videos = picks.map((x) => x.ad);
    const champ = champion(log, platform);
    const scored = log.posts.filter((p) => p.platform === platform && typeof p.score === "number").length;
    const exploring = scored < cfg.explore_until_scored;
    const usedToday = new Set(already.filter((p) => p.variable_tested !== "none").map((p) => `${p.variable_tested}=${p.variant}`));
    const slotsUsed = new Set(already.map((p) => p.slot));
    const priorCount = log.posts.filter((p) => p.platform === platform).length;
    for (let i = 0; i < videos.length; i++) {
      const ad = videos[i];
      const idx = already.length + i;
      const totalSoFar = priorCount + i;
      const vr = picks[i].variant || null;
      // explore phase: every other post is an experiment; afterwards ~1 in 4. A variant post is itself the
      // experiment (one change to the video), so its caption settings stay on the champion.
      const isExp = !vr && (useMix ? picks[i].bucket === "experiment" : exploring ? totalSoFar % 2 === 1 : rand() < cfg.experiment_share_after_explore);
      const setting = { ...champ, slot: pc.default_slots[idx % pc.default_slots.length] };
      let variable = "none";
      let variant = null;
      if (vr) {
        variable = "video";
        variant = `${vr.change_type}:${vr.id}`;
      } else if (isExp) {
        // an ad with topic tags can't test a tag setting: skip tag_set/tag_count for it
        const skipTags = topicTags(ad, platform).length ? new Set([...usedToday, ...["tag_set", "tag_count"].flatMap((v) => [...(variableValues(log, platform, v) || []), ...(cfg.platforms[platform].queued_experiments || []).filter((q) => q.variable === v).map((q) => q.value)].map((val) => `${v}=${val}`))]) : usedToday;
        const e = pickExperiment(log, platform, rand, skipTags);
        if (e) {
          variable = e.v;
          variant = e.val;
          setting[e.v] = e.val;
          usedToday.add(`${e.v}=${e.val}`);
        }
      }
      // keep posts on one platform at least min_gap_minutes apart, and only in slots still ahead today
      // `--at HH:MM` (owner: post this next): the first post planned on each platform goes at exactly that time
      // an owner-ordered repeat can name its time per date (queued_ads[].repeat.at[date]), so it goes out at a different hour each time
      const at = (i === 0 && args.at ? String(args.at) : null) || (cfg.queued_ads || []).find((q) => q.ad === ad.id && q.repeat)?.repeat?.at?.[date] || null;
      // `--gap M` (owner requests only) lowers the minimum gap between posts for this run
      // a platform's own min_gap_minutes (Instagram 20: the owner, 2026-12-09, "Post the stories 3 times an hour") wins over the global gap
      let gapCfg = args.gap ? { ...cfg, min_gap_minutes: Number(args.gap) } : pc.min_gap_minutes ? { ...cfg, min_gap_minutes: pc.min_gap_minutes } : cfg;
      if (pc.quiet_hours) gapCfg = { ...gapCfg, quiet_hours: pc.quiet_hours };
      // replan puts each new post in the slot of a post it took out
      const want = opts.slots?.[platform]?.[i];
      // --now with --ad: the owner asked for this one queued ad to go up right away (outside slots and quiet hours, once)
      const nowSlot = args.now && args.ad ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()) : null;
      const slot = nowSlot || (want && pickSlot(gapCfg, date, want, [], slotsUsed, true)) || pickSlot(gapCfg, date, at || setting.slot, pc.default_slots, slotsUsed);
      if (!nowSlot && at && slot !== at) {
        results.push({ platform, video: ad.id, skipped: `--at ${at} is under 15 minutes away or within ${gapCfg.min_gap_minutes || 90} minutes of another post on ${date}` });
        continue;
      }
      if (!slot) {
        results.push({ platform, video: ad.id, skipped: `no free slot left on ${date}` });
        continue;
      }
      if (variable === "slot" && slot !== setting.slot) { variable = "none"; variant = null; }
      setting.slot = slot;
      slotsUsed.add(setting.slot);
      const when = nowSlot ? new Date() : zonedToUtc(date, setting.slot);
      const { tags, source } = pickTags(bank, platform, cfg, setting, ad);
      if (!tags.length) {
        results.push({ platform, skipped: `no bank tags for ${source}` });
        continue;
      }
      const capAd = vr ? { ...ad, caption_short_form: vr.caption_short_form || ad.caption_short_form, caption_instagram: vr.caption_instagram || ad.caption_instagram, title: vr.title || ad.title } : ad;
      const { text, title } = buildPost(capAd, platform, setting, tags);
      let mediaUrl;
      if (vr && !vr.same_file) {
        mediaUrl = vr.media_url;
      } else {
        // pin the media to the last pushed commit that has this file (so the URL never changes or 404s)
        const sha = pushedShaFor(ad.file);
        if (!sha) {
          results.push({ platform, video: ad.id, skipped: "file not on the pushed branch" });
          continue;
        }
        mediaUrl = `${REPO_RAW}/${sha}/${ad.file}`;
      }
      const body = {
        post: text,
        platforms: [platform],
        mediaUrls: [mediaUrl],
        scheduleDate: when.toISOString().replace(/\.\d{3}Z$/, "Z"),
        // the media URL is in the key: a re-cut of the same ad (new commit) in the same slot is a different request
        idempotencyKey: `unspool-${date}-${platform}-${idx}-${vr ? vr.id : ad.id}-${createHash("sha1").update(mediaUrl).digest("hex").slice(0, 8)}${opts.keySuffix || (args.ad ? `-a${Date.now().toString(36)}` : "")}`, // --ad re-times an ad already sent once: a fresh key
        notes: `autoposter ${vr ? vr.id : ad.id} ${variable}=${variant ?? "-"}`,
      };
      if (nowSlot) delete body.scheduleDate; // posts immediately
      if (platform !== "twitter") body.firstComment = { comment: firstComment(platform, ad) };
      if (platform === "youtube") {
        const ytTags = [...new Set(source === "topic" ? tags : [...tags, ...youtubeKeywords(bank)])]; // study keywords only on study ads
        while (ytTags.join(",").length > 450) ytTags.pop(); // YouTube allows 500 characters of tags
        body.youTubeOptions = { title, visibility: "public", shorts: true, madeForKids: false, categoryId: 27, tags: ytTags, ...aiFlags(ad, "youtube") };
      }
      if (platform === "instagram") body.instagramOptions = { shareReelsFeed: true, ...aiFlags(ad, "instagram") };
      if (platform === "facebook") body.faceBookOptions = { reels: true, title, ...aiFlags(ad, "facebook") };
      if (platform === "tiktok") body.tikTokOptions = { visibility: "public", ...TIKTOK_DISCLOSURE, ...aiFlags(ad, "tiktok") };
      const entry = {
        plan_date: date,
        platform,
        slot: setting.slot,
        scheduled_for: body.scheduleDate,
        video: ad.id,
        variant_id: vr ? vr.id : null,
        hook_text: vr ? vr.hook_text || null : null,
        video_url: mediaUrl,
        caption: text,
        title,
        tags,
        tag_source: source,
        setting,
        variable_tested: variable,
        variant,
        is_experiment: variable !== "none",
        bucket: picks[i].bucket,
        bucket_pool: picks[i].pool,
        format: ad.format || null,
        series: ad.series || null,
        utm_source: LINK_PLATFORMS.has(platform) ? platform : null,
        link: LINK_PLATFORMS.has(platform) ? goLink(platform) : null,
        status: "planned",
      };
      if (opts.replan?.[platform]) entry.replan = opts.replan[platform];
      if (dry) {
        results.push({ dry: true, ...entry });
        continue;
      }
      const check = await api("POST", "/media/urlExists", { mediaUrl }, [platform]);
      if (check.status !== "success") {
        results.push({ platform, video: ad.id, skipped: `media URL not reachable: ${check.message || check.statusText}` });
        continue;
      }
      const r = await api("POST", "/post", body, [platform]);
      entry.ayrshare_id = r.id || null;
      entry.status = r.status === "scheduled" || r.status === "success" ? "scheduled" : "error";
      if (entry.status === "error") entry.error = r.errors || r.message || r;
      entry.created_at = nowIso();
      log.posts.push(entry);
      if (entry.status === "scheduled" && picks[i].bucket === "queued") {
        for (const q of (cfg.queued_ads || []).filter((x) => x.ad === ad.id)) (q.done ||= {})[platform] = entry.ayrshare_id;
      }
      if (entry.status === "scheduled" && picks[i].bucket === "breakout") {
        for (const b of (log.breakouts || []).filter((x) => x.ad === ad.id)) (b.pushed ||= []).push(platform);
      }
      results.push({ platform, video: vr ? `${ad.id} (variant ${vr.id})` : ad.id, bucket: picks[i].bucket, slot: setting.slot, status: entry.status, id: entry.ayrshare_id, test: `${variable}=${variant ?? "-"}`, error: entry.error });
    }
  }
  console.log(JSON.stringify(results, null, 1));
  return results;
}

// Once a YouTube post is live, give its description the per-post code (utm_source=youtube-<code>). Ayrshare can only
// edit a YouTube description after the video exists (a pending post answers code 305), so sync does it. The new
// description is checked on YouTube itself (Data API, 1 unit); if it didn't take, the post keeps utm_source=youtube.
async function tagYoutubeLink(p) {
  if (p.platform !== "youtube" || !p.ayrshare_id || !p.caption || p.link_tagged_at || (p.link_tries || 0) >= 3) return;
  const coded = goLink("youtube", p.ayrshare_id);
  const description = p.caption.split(goLink("youtube")).join(coded);
  if (description === p.caption) return;
  p.link_tries = (p.link_tries || 0) + 1;
  const r = await api("PATCH", "/post", { id: p.ayrshare_id, youTubeOptions: { title: p.title, description, categoryId: 27, visibility: "public" } }, ["youtube"]);
  let onYoutube = null;
  if (r.status === "success" && p.social_id) {
    const yt = await googleGet(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(p.social_id)}`);
    onYoutube = Boolean(yt?.items?.[0]?.snippet?.description?.includes(coded));
  }
  if (r.status === "success" && onYoutube !== false) {
    p.caption = description;
    p.utm_source = `youtube-${p.ayrshare_id.slice(0, 8).toLowerCase()}`;
    p.link = coded;
    p.link_tagged_at = nowIso();
    if (onYoutube === null) p.link_note = "Ayrshare accepted the new description; not checked on YouTube (no video id or API answer)";
  } else {
    p.link_note = `description not re-tagged yet (${r.status === "success" ? "YouTube still shows the old description" : r.message || r.code || "PATCH refused"}); utm_source=youtube`;
  }
}
async function googleGet(url) {
  try {
    // the key is added by the network proxy for www.googleapis.com, or comes from YOUTUBE_API_KEY
    const key = process.env.YOUTUBE_API_KEY ? `&key=${process.env.YOUTUBE_API_KEY}` : "";
    const res = await fetch(url + key);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function flattenNumbers(o, out = {}, prefix = "") {
  if (!o || typeof o !== "object") return out;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "number") out[prefix + k] = v;
    else if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length < 40) flattenNumbers(v, out, prefix + k + ".");
  }
  return out;
}
// Per-platform metric names, taken from real Ayrshare responses (checked 2026-12-06). "watch" is per platform:
// TikTok = share of views that watched to the end, YouTube = average % viewed, Instagram = average seconds watched,
// Facebook = average seconds per video view. So "watch" is only ever compared within one platform.
const NUM = (v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
function metricsFor(platform, a) {
  if (!a || typeof a !== "object") return {};
  let m;
  if (platform === "tiktok") {
    m = { views: NUM(a.videoViews), watch: NUM(a.fullVideoWatchedRate), avg_watch_s: NUM(a.averageTimeWatched), likes: NUM(a.likeCount), comments: NUM(a.commentsCount), shares: NUM(a.shareCount), saves: NUM(a.favorites), follows: NUM(a.newFollowers), reach: NUM(a.reach), duration_s: NUM(a.videoDuration) };
  } else if (platform === "instagram") {
    const ms = NUM(a.igReelsAvgWatchTimeCount);
    m = { views: NUM(a.viewsCount), watch: ms !== undefined ? ms / 1000 : undefined, avg_watch_s: ms !== undefined ? ms / 1000 : undefined, likes: NUM(a.likeCount), comments: NUM(a.commentsCount), shares: NUM(a.sharesCount), saves: NUM(a.savedCount), reach: NUM(a.reachCount) };
  } else if (platform === "youtube") {
    m = { views: NUM(a.views), watch: NUM(a.averageViewPercentage), avg_watch_s: NUM(a.averageViewDuration), likes: NUM(a.likes), comments: NUM(a.comments), shares: NUM(a.shares), saves: NUM(a.videosAddedToPlaylists), follows: NUM(a.subscribersGained) };
  } else if (platform === "facebook") {
    const vv = NUM(a.videoViews);
    const vt = NUM(a.videoViewTime);
    const avg = vv && vt !== undefined ? vt / vv / 1000 : undefined;
    m = { views: NUM(a.mediaView), watch: avg, avg_watch_s: avg, likes: NUM(a.likeCount), comments: NUM(a.commentsCount), shares: NUM(a.sharesCount), reach: NUM(a.totalMediaViewUnique) };
  } else {
    // X: names as Ayrshare documents them for X; checked again once X has credits
    const f = flattenNumbers(a);
    const pick = (...ks) => { for (const k of ks) { const hit = Object.keys(f).find((x) => x === k || x.endsWith("." + k)); if (hit) return f[hit]; } return undefined; };
    m = { views: pick("impressionCount", "impressions", "viewCount"), likes: pick("likeCount", "favoriteCount"), comments: pick("replyCount"), shares: pick("retweetCount", "repostCount"), saves: pick("bookmarkCount") };
  }
  return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined));
}
// What each platform gives through Ayrshare, and what would close each gap. Re-checked 2026-12-06 against the
// backfill (25 TikTok, 15 Instagram, 2 YouTube, 3 Facebook posts); see social/README.md.
const MEASURED = {
  tiktok: { views: "yes", watch: "yes (completion rate + avg seconds + retention curve)", likes: "yes", comments: "yes", shares: "yes", saves: "yes (favorites)", follows: "yes (new followers per video)", follower_history: "daily series, but recent days often read 0 (TikTok lag)" },
  instagram: { views: "yes", watch: "avg seconds only (no completion rate)", likes: "yes", comments: "yes", shares: "yes", saves: "yes", follows: "no", follower_history: "no (current count only)" },
  youtube: { views: "yes", watch: "yes (avg % viewed + avg seconds)", likes: "yes", comments: "yes", shares: "yes (reads 0 so far)", saves: "proxy: added to playlists", follows: "yes (subscribers gained)", follower_history: "daily subscribers gained/lost (about 3 days behind)" },
  facebook: { views: "yes (media views)", watch: "no (video view time reads 0; the 3 Page posts so far are photos, not Reels)", likes: "yes (reactions)", comments: "yes", shares: "yes", saves: "no", follows: "no per post", follower_history: "daily page follows" },
  twitter: { views: "not checked yet (X link needs relinking)", watch: "no", likes: "not checked yet", comments: "not checked yet", shares: "not checked yet", saves: "not checked yet", follows: "no", follower_history: "not checked yet" },
};
const MEASURED_FIX = {
  tiktok: "Nothing to fix. Follower history lag is on TikTok's side.",
  instagram: "Follows per post: Instagram's API has none, no fix. Completion rate: none in the API either; avg seconds is used. Follower history: Meta gives daily follower counts only to accounts with 100+ followers. Hashtag search and brand data: relink Instagram through the Facebook Page with Instagram Login off (see Needs you).",
  youtube: "Saves: YouTube's API has no save count; playlist adds is the closest number, no fix. Nothing to reconnect.",
  facebook: "Watch time: check again once a Reel posted by the autoposter is 48 h old (the first one goes out today); if it still reads 0, relink Facebook in Ayrshare granting every Page permission (read_insights). Saves and per-post follows: not in Facebook's API, no fix.",
  twitter: "Unlink and relink X in Ayrshare (Social Accounts), signed in as @unspoolcc, after the developer-app keys are set. Then every number except watch time and follows should come through.",
};
const WEIGHTS = { views: 0.3, watch: 0.2, likes: 0.1, comments: 0.1, shares: 0.1, saves: 0.1, follows: 0.1 };

// Baseline = the account's own rolling average at the same checkpoint (our last 30 posts with that checkpoint).
// Until a platform has 5 of them it falls back to every earlier post on that account (lifetime numbers from
// `backfill`), which is a strict bar for the 6 h and 24 h checkpoints; the source says which one was used.
async function baselineFor(log, platform, checkpoint = "48h") {
  const ours = log.posts.filter((p) => p.platform === platform && p.checkpoints?.[checkpoint]?.metrics);
  if (ours.length >= 5) {
    const last = ours.slice(-30);
    return { source: `rolling: our last ${last.length} posts at ${checkpoint}`, avg: averageMetrics(last.map((p) => p.checkpoints[checkpoint].metrics)) };
  }
  const hist = (log.history_posts || []).filter((h) => h.platform === platform && h.metrics);
  return { source: `account history: ${hist.length} earlier posts (lifetime numbers) + ${ours.length} of ours at ${checkpoint}`, avg: averageMetrics([...hist.map((h) => h.metrics), ...ours.map((p) => p.checkpoints[checkpoint].metrics)]) };
}
function averageMetrics(list) {
  const avg = {};
  for (const name of Object.keys(WEIGHTS)) {
    const vals = list.map((m) => m && m[name]).filter((v) => typeof v === "number");
    if (vals.length) avg[name] = vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  return avg;
}
function scoreAgainst(m, avg) {
  let num = 0;
  let den = 0;
  const parts = {};
  for (const [name, w] of Object.entries(WEIGHTS)) {
    if (typeof m[name] !== "number" || !avg[name] || avg[name] <= 0) continue;
    const ratio = Math.min(5, m[name] / avg[name]);
    parts[name] = Number(ratio.toFixed(2));
    num += w * ratio;
    den += w;
  }
  return den ? { score: Number((num / den).toFixed(3)), ratios: parts } : { score: null, ratios: parts };
}

// ---------- backfill: every earlier post on every account, with per-post analytics, matched to an ad ----------
const words = (t) => new Set(String(t || "").toLowerCase().replace(/#\w+/g, " ").replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter((w) => w.length > 2));
function similarity(a, b) {
  const A = words(a);
  const B = words(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n >= 4 ? n / Math.min(A.size, B.size) : 0; // need 4+ shared words, so generic study words don't match
}
function matchAd(platform, post, metrics, ads, overrides) {
  const key = `${platform}:${post.id}`;
  if (overrides[key]) return { ad: overrides[key].ad, method: "manual", confidence: "high", note: overrides[key].why };
  const text = [post.title, post.post, post.caption, post.description].filter(Boolean).join(" ");
  let cap = null;
  const sims = ads.map((a) => ({ id: a.id, s: Math.max(similarity(text, a.caption_short_form), similarity(text, a.caption_instagram), similarity(text, a.title)) })).sort((x, y) => y.s - x.s);
  if (sims[0] && sims[0].s >= 0.6 && sims[0].s - (sims[1]?.s || 0) >= 0.15) cap = sims[0].id;
  let dur = null;
  if (typeof metrics.duration_s === "number") {
    const d = ads.map((a) => ({ id: a.id, d: Math.abs(a.duration_s - metrics.duration_s) })).sort((x, y) => x.d - y.d);
    if (d[0].d <= 0.1 && (d[1]?.d ?? 99) >= 0.15) dur = d[0].id;
  }
  if (dur && cap && dur !== cap) return { ad: null, method: "conflict", confidence: "none", note: `length says ${dur}, caption says ${cap}` };
  if (cap && !dur && typeof metrics.duration_s === "number") {
    const capAd = ads.find((a) => a.id === cap);
    if (capAd && Math.abs(capAd.duration_s - metrics.duration_s) > 0.5)
      return { ad: null, method: "older cut", confidence: "none", note: `caption matches ${cap} but the video is ${metrics.duration_s}s, not ${capAd.duration_s}s (an earlier version)` };
  }
  if (dur && cap) return { ad: dur, method: "length+caption", confidence: "high" };
  if (dur) return { ad: dur, method: "video length", confidence: "high" };
  if (cap) return { ad: cap, method: "caption", confidence: "medium" };
  return { ad: null, method: "none", confidence: "none" };
}
async function cmdBackfill(log, ads) {
  const overrides = log.manual_matches || {};
  const ours = new Set(log.posts.map((p) => p.social_id).filter(Boolean));
  // Facebook lists our Reels under the Page post id, not the video id we store, so a post of ours is also known by
  // going out within 10 minutes of one of our posts on the same platform
  const ourTimes = log.posts.filter((p) => p.posted_at && !DEAD.has(p.status)).map((p) => [p.platform, new Date(p.posted_at).getTime()]);
  const oursByTime = (platform, created) => created && ourTimes.some(([pl, t]) => pl === platform && Math.abs(t - new Date(created).getTime()) < 10 * 60000);
  const out = [];
  const keep = [];
  for (const platform of ["tiktok", "instagram", "youtube", "facebook", "twitter"]) {
    if (!log.config.platforms[platform].enabled) continue;
    const h = await api("GET", `/history/${platform}?limit=100`, null, [platform]);
    for (const post of h.posts || []) {
      if (ours.has(post.id) || oursByTime(platform, post.created || post.publishedAt)) continue;
      const r = await api("POST", "/analytics/post", { id: post.id, platforms: [platform], searchPlatformId: true }, [platform]);
      const node = r[platform];
      const a = node?.analytics || (platform === "tiktok" ? post : null);
      const metrics = metricsFor(platform, a);
      const match = matchAd(platform, post, metrics, ads, overrides);
      keep.push({
        platform, social_id: post.id, url: post.postUrl || node?.postUrl || null, created: post.created || post.publishedAt,
        caption: String(post.title || post.post || post.caption || "").slice(0, 140), ad: match.ad, match: match.method, confidence: match.confidence,
        match_note: match.note, metrics, fetched_at: nowIso(),
      });
    }
    out.push({ platform, posts: keep.filter((k) => k.platform === platform).length, matched: keep.filter((k) => k.platform === platform && k.ad).length });
  }
  log.history_posts = keep;
  console.log(JSON.stringify(out, null, 1));
}

// ---------- rank every usable ad against each account's own average ----------
function computeRanking(log, ads) {
  const platforms = Object.keys(log.config.platforms);
  const variants = readJson(VARIANTS, { variants: [] }).variants || [];
  const base = {};
  for (const pl of platforms) {
    const hist = (log.history_posts || []).filter((h) => h.platform === pl && h.metrics);
    const ours = log.posts.filter((p) => p.platform === pl && p.stats48h);
    base[pl] = averageMetrics([...hist.map((h) => h.metrics), ...ours.map((p) => p.stats48h)]);
  }
  const rows = [];
  for (const h of log.history_posts || []) if (h.ad && h.metrics) rows.push({ ad: h.ad, platform: h.platform, metrics: h.metrics, url: h.url, source: "by hand" });
  for (const p of log.posts) if (p.stats48h) rows.push({ ad: p.video, platform: p.platform, metrics: p.stats48h, url: p.url, source: "autoposter (48 h)" });
  const byAd = {};
  for (const r of rows) {
    const s = scoreAgainst(r.metrics, base[r.platform]);
    if (s.score === null) continue;
    (byAd[r.ad] ||= []).push({ ...r, score: s.score, ratios: s.ratios });
  }
  const ranked = ads.filter((a) => a.eligible).map((a) => {
    const posts = byAd[a.id] || [];
    if (!posts.length) return { ad: a.id, title: a.title, format: a.format || null, status: "untested", n: 0, platforms: [] };
    const score = posts.reduce((x, y) => x + y.score, 0) / posts.length;
    const sumOf = (k) => posts.reduce((x, y) => x + (y.metrics[k] || 0), 0);
    return {
      ad: a.id, title: a.title, format: a.format || null, series: a.series || null, status: "tested", score: Number(score.toFixed(3)), n: posts.length,
      platforms: [...new Set(posts.map((x) => x.platform))],
      best_platform: posts.slice().sort((x, y) => y.score - x.score)[0].platform,
      views: sumOf("views"), likes: sumOf("likes"), comments: sumOf("comments"), shares: sumOf("shares"), saves: sumOf("saves"), follows: sumOf("follows"),
      posts: posts.map((x) => ({ platform: x.platform, score: x.score, ratios: x.ratios, url: x.url, source: x.source })),
    };
  });
  const tested = ranked.filter((r) => r.status === "tested").sort((x, y) => y.score - x.score);
  const third = Math.ceil(tested.length / 3);
  tested.forEach((r, i) => {
    r.rank = i + 1;
    r.tier = i < third ? "top" : i >= tested.length - third ? "bottom" : "middle";
    // retire only on real evidence: 2+ posts on 2+ platforms, every one under 0.6x that account's average,
    // or a bottom-third ad with 3+ weak posts (under config.weak_score, 0.7x average)
    const weak = r.posts.filter((x) => x.score < (log.config.weak_score || 0.7)).length;
    let why = null;
    if (r.n >= 2 && r.platforms.length >= 2 && r.posts.every((x) => x.score < 0.6)) why = "2+ posts on 2+ platforms, all under 0.6x";
    else if (r.tier === "bottom" && weak >= (log.config.retire_bottom_after_weak_posts || 3)) why = `bottom third with ${weak} weak posts (under ${log.config.weak_score || 0.7}x)`;
    // the owner, 2026-12-06: before a weak ad is retired, test a story-style or curiosity hook in place of its
    // product-first opening (a hook variant with hook_style story/curiosity and at least one scored post)
    if (why && !storyHookTested(log, variants, r.ad)) { r.retire_blocked = `${why}, but no story/curiosity hook tested yet`; why = null; }
    if (why) { r.tier = "retired"; r.retired_why = why; }
  });
  return { generated_at: nowIso(), baseline: "each account's own average across all its posts", baselines: base, tested, untested: ranked.filter((r) => r.status === "untested").map((r) => r.ad), formats: formatSummary(ranked, ads), formats_by_platform: formatsByPlatform(log, ads, byAd) };
}
// Each format on each platform (the owner, 2026-12-07: "check how each type of video is performing on each platform"):
// our posts at their latest checkpoint (7 d, 48 h, 24 h or 6 h, scored against that account at the same age) plus
// posts made by hand (lifetime numbers against the account's average). The planner uses a platform's own number for
// a format once it has 2+ posts there, else the all-platform one.
function formatsByPlatform(log, ads, byAd) {
  const fmt = Object.fromEntries(ads.map((a) => [a.id, a.format || "untagged"]));
  const ours = new Set(log.posts.flatMap((p) => [p.url, p.social_id].filter(Boolean)));
  const pts = [];
  for (const p of log.posts.filter((x) => x.status === "posted" && x.checkpoints)) {
    const cp = ["7d", "48h", "24h", "6h"].map((k) => [k, p.checkpoints[k]]).find(([, c]) => c && typeof c.score === "number");
    if (cp) pts.push({ platform: p.platform, format: p.format || fmt[p.video] || "untagged", score: cp[1].score, views: cp[1].metrics?.views ?? null, at: cp[0], ad: p.variant_id || p.video, src: "ours" });
  }
  for (const r of Object.values(byAd).flat().filter((x) => x.source === "by hand" && !ours.has(x.url))) {
    pts.push({ platform: r.platform, format: fmt[r.ad] || "untagged", score: r.score, views: r.metrics?.views ?? null, at: "by hand", ad: r.ad, src: "by hand" });
  }
  const out = {};
  for (const x of pts) {
    const o = ((out[x.platform] ||= {})[x.format] ||= { posts: 0, score_sum: 0, views: [], ads: [] });
    o.posts++; o.score_sum += x.score; if (x.views !== null) o.views.push(x.views); o.ads.push(`${x.ad} (${x.at})`);
  }
  for (const pl of Object.values(out)) for (const o of Object.values(pl)) {
    o.score = Number((o.score_sum / o.posts).toFixed(3));
    const v = [...o.views].sort((a, b) => a - b); o.median_views = v.length ? v[Math.floor(v.length / 2)] : null;
    delete o.score_sum; delete o.views;
  }
  return out;
}
function storyHookTested(log, variants, adId) {
  const ids = new Set(variants.filter((v) => v.parent === adId && v.change_type === "hook" && ["story", "curiosity"].includes(v.hook_style)).map((v) => v.id));
  return log.posts.some((p) => ids.has(p.variant_id) && typeof p.score === "number");
}
// Performance by format (the owner's five: story-series, trend-explainer, relatable-rant, product-demo, direct-pitch).
// Score = mean of every scored post of that format against its own account's average. Small samples: read as a lead.
function formatSummary(ranked, ads) {
  const out = {};
  for (const a of ads.filter((x) => x.eligible)) {
    const f = a.format || "untagged";
    const o = (out[f] ||= { ads: 0, tested_ads: 0, posts: 0, score_sum: 0, views: 0, comments: 0, saves: 0, best: null, worst: null });
    o.ads++;
    const r = ranked.find((x) => x.ad === a.id);
    if (!r || r.status !== "tested") continue;
    o.tested_ads++;
    o.posts += r.n;
    o.score_sum += r.score * r.n;
    o.views += r.views || 0;
    o.comments += r.comments || 0;
    o.saves += r.saves || 0;
    if (!o.best || r.score > o.best.score) o.best = { ad: r.ad, score: r.score };
    if (!o.worst || r.score < o.worst.score) o.worst = { ad: r.ad, score: r.score };
  }
  for (const o of Object.values(out)) {
    o.score = o.posts ? Number((o.score_sum / o.posts).toFixed(3)) : null;
    delete o.score_sum;
  }
  return out;
}
// Variant results: each variant's posts (48 h scores) against its parent's own non-variant posts on the same
// platforms. A variant with 2+ posts at 1.1x+ its parent becomes a winner and its hook is promoted in
// social/hooks.json; one with 3+ posts under 0.8x is dropped.
function variantResults(log, decisions) {
  const vs = readJson(VARIANTS, null);
  if (!vs?.variants?.length) return [];
  const hooks = readJson(HOOKS, null);
  const rows = [];
  for (const v of vs.variants) {
    const mine = log.posts.filter((p) => p.variant_id === v.id && typeof p.score === "number");
    v.posts_count = log.posts.filter((p) => p.variant_id === v.id && !DEAD.has(p.status)).length;
    v.results = mine.map((p) => ({ platform: p.platform, score: p.score, url: p.url || null, at: p.scored_at }));
    if (!mine.length) { rows.push({ id: v.id, parent: v.parent, change: v.change_type, hook: v.hook_text, posts: v.posts_count, scored: 0 }); continue; }
    const avg = mine.reduce((a, p) => a + p.score, 0) / mine.length;
    const plats = new Set(mine.map((p) => p.platform));
    const parent = log.posts.filter((p) => p.video === v.parent && !p.variant_id && typeof p.score === "number" && plats.has(p.platform)).map((p) => p.score);
    const pAvg = parent.length ? parent.reduce((a, b) => a + b, 0) / parent.length : null;
    const vsParent = pAvg ? avg / pAvg : null;
    v.avg_score = Number(avg.toFixed(3));
    v.vs_parent = vsParent === null ? null : Number(vsParent.toFixed(2));
    if (v.status === "ready" && vsParent !== null && mine.length >= 2 && vsParent >= 1.1) {
      v.status = "winner";
      decisions.push({ at: nowIso(), kind: "variant", decision: `${v.id} is a winner (${v.change_type})`, why: `${mine.length} posts average ${avg.toFixed(2)} vs the parent's ${pAvg.toFixed(2)}` });
      if (hooks && v.hook_text) {
        hooks.winning ||= [];
        if (!hooks.winning.some((w) => w.text === v.hook_text)) hooks.winning.push({ text: v.hook_text, ad: v.parent, variant: v.id, vs_parent: v.vs_parent, at: nowIso() });
      }
    } else if (v.status === "ready" && vsParent !== null && mine.length >= 3 && vsParent < 0.8) {
      v.status = "dropped";
      decisions.push({ at: nowIso(), kind: "variant", decision: `${v.id} dropped`, why: `${mine.length} posts average ${avg.toFixed(2)} vs the parent's ${pAvg.toFixed(2)}` });
    }
    rows.push({ id: v.id, parent: v.parent, change: v.change_type, hook: v.hook_text, posts: v.posts_count, scored: mine.length, avg: v.avg_score, vs_parent: v.vs_parent, status: v.status });
  }
  writeJson(VARIANTS, vs);
  if (hooks) writeJson(HOOKS, hooks);
  return rows;
}

// Volume: per platform, views per post at 48 h over the last 7 days vs the 7 days before. Steps a platform back
// by 1 a day when views per post fall under half while volume went up, or when 2+ posts were rejected in 3 days;
// steps up by 1 (to max_per_day) when the last 7 days average 1.2x+ the account with 6+ scored posts and no throttling.
function throttleCheck(log) {
  const out = {};
  const med = (a) => { if (!a.length) return null; const x = [...a].sort((p, q) => p - q); return x[Math.floor(x.length / 2)]; };
  for (const [pl, pc] of Object.entries(log.config.platforms)) {
    if (!pc.enabled) continue;
    const posts = log.posts.filter((p) => p.platform === pl);
    const inDays = (p, a, b) => { const d = daysAgo(p.posted_at || p.scheduled_for); return d >= a && d < b; };
    const cur = posts.filter((p) => p.stats48h && inDays(p, 2, 9));
    const prev = posts.filter((p) => p.stats48h && inDays(p, 9, 16));
    const curViews = med(cur.map((p) => p.stats48h.views).filter((v) => typeof v === "number"));
    const prevViews = med(prev.map((p) => p.stats48h.views).filter((v) => typeof v === "number"));
    const rejected = posts.filter((p) => p.status === "error" && !ownRequestError(p) && daysAgo(p.created_at || p.scheduled_for) < 3).length;
    const curScore = cur.length ? cur.reduce((a, p) => a + (p.score || 0), 0) / cur.length : null;
    const volUp = cur.length > prev.length;
    const drop = curViews !== null && prevViews ? curViews / prevViews : null;
    out[pl] = { scored_last7: cur.length, scored_prev7: prev.length, median_views_last7: curViews, median_views_prev7: prevViews, views_ratio: drop === null ? null : Number(drop.toFixed(2)), rejected_3d: rejected, avg_score_last7: curScore === null ? null : Number(curScore.toFixed(2)),
      throttled: (drop !== null && drop < 0.5 && volUp && cur.length >= 4 && prev.length >= 4) || rejected >= 2 };
  }
  return out;
}
// Spam guard (the owner, 2026-12-06: "be more aggressive with posting but don't do it too much that we risk getting
// shadow banned for spam"). Posting above a platform's safe_per_day only holds while the posts keep getting seen. It
// trips when 2 of the last 3 posts are held back at the 6 h checkpoint (10 views or fewer, or 5% of the account's usual
// views if that's more: on 2026-12-07 TikTok posts sat at 8, 0, 1 and 2 views and an exact-0 test never fired), or the last 3 posts
// at 24 h all sit at a fifth or less of the account's usual views. A trip drops the platform to safe_per_day at once,
// blocks step-ups and extra posts for 72 h, and flags it for the owner. Accounts that usually get under 50 views a post
// (the Facebook Page so far) can't show a drop, so the guard waits until they do. Only posts made after the last trip
// count towards the next one, so one bad patch trips it once. A trip takes effect at once: enforceGuard cancels that
// platform's scheduled posts past safe_per_day (latest first), and a queued ad among them goes back in the queue.
const GUARD_HOURS = 72;
const guardOn = (pc) => Boolean(pc.spam_guard_until && new Date(pc.spam_guard_until).getTime() > Date.now());
function spamGuard(log, decisions = []) {
  const out = {};
  const med = (a) => { if (!a.length) return null; const x = [...a].sort((p, q) => p - q); return x[Math.floor(x.length / 2)]; };
  for (const [pl, pc] of Object.entries(log.config.platforms)) {
    // spam_guard_off: the owner turned the guard off for this platform (Instagram, 2026-12-09: "just remove the spam block")
    // spam_guard_off (owner): the signs are still worked out and reported, but nothing is cut or cancelled (see below)
    if (!pc.enabled || !pc.safe_per_day) continue;
    const views = (p, cp) => p.checkpoints?.[cp]?.metrics?.views;
    const since = pc.spam_guard_at ? new Date(pc.spam_guard_at).getTime() : 0;
    const mine = log.posts.filter((p) => p.platform === pl && p.status === "posted" && p.posted_at && new Date(p.posted_at).getTime() > since)
      .sort((a, b) => String(b.posted_at).localeCompare(String(a.posted_at)));
    const at6 = mine.filter((p) => typeof views(p, "6h") === "number").slice(0, 3);
    const at24 = mine.filter((p) => typeof views(p, "24h") === "number").slice(0, 3);
    const usual = med([...(log.history_posts || []).filter((h) => h.platform === pl).map((h) => h.metrics?.views), ...log.posts.filter((p) => p.platform === pl).map((p) => p.stats48h?.views)].filter((v) => typeof v === "number"));
    const heldMax = Math.max(10, Math.round((usual || 0) * 0.05));
    const zero6 = at6.filter((p) => views(p, "6h") <= heldMax).length;
    const low24 = at24.length === 3 && at24.every((p) => views(p, "24h") <= usual / 5);
    const watching = usual !== null && usual >= 50;
    // stop_all_on_one_trip (Instagram, the owner, 2026-12-09: "If one reel trips the spam stop all"): one post held back
    // at 6 h, or one post rejected by the platform in the last 24 h, stops the platform: it is paused until the owner
    // lifts it and enforceGuard cancels every scheduled post there
    // our own request errors (a reused idempotency key, a bad file link) are not the platform rejecting a post
    const ownErr = ownRequestError;
    const rejected24 = log.posts.filter((p) => p.platform === pl && p.status === "error" && !ownErr(p) && p.created_at && hoursAgo(p.created_at) < 24 && new Date(p.created_at).getTime() > since);
    // any post that reached its 6 h checkpoint in the last 12 h counts, not just the last 3 (at 3 posts an hour several reach it between checks)
    const held12 = mine.filter((p) => typeof views(p, "6h") === "number" && hoursAgo(p.posted_at) < 12 && views(p, "6h") <= heldMax);
    const oneStrike = Boolean(pc.stop_all_on_one_trip) && !pc.paused && (held12.length >= 1 || rejected24.length >= 1);
    const trip = (watching && (zero6 >= 2 || low24)) || oneStrike;
    out[pl] = { usual_views: usual, watching, held_max: heldMax, zero_at_6h: zero6, last3_at_6h: at6.map((p) => views(p, "6h")), last3_at_24h: at24.map((p) => views(p, "24h")), tripped: trip, on_until: guardOn(pc) ? pc.spam_guard_until : null };
    if (!trip) continue;
    // the owner turned the guard off here (Instagram 2026-12-09; Instagram and YouTube 2026-12-18 "Yes spam guard off"): report the trip, change nothing
    if (pc.spam_guard_off) { out[pl].report_only = true; continue; }
    const was = pc.per_day;
    pc.per_day = Math.min(pc.per_day, pc.safe_per_day);
    pc.spam_guard_at = nowIso();
    pc.spam_guard_until = new Date(Date.now() + GUARD_HOURS * 3600000).toISOString();
    out[pl].on_until = pc.spam_guard_until;
    if (oneStrike) {
      const what = held12.length ? `${held12.length} post(s) held back at 6 h (${held12.map((p) => `${p.video} ${views(p, "6h")} views`).join(", ")}; held back is ${heldMax} or fewer)` : `${rejected24.length} post(s) rejected in the last 24 h (${rejected24.map((p) => p.video).join(", ")})`;
      pc.paused = { until: null, stop_all: true, at: nowIso(), why: `one-strike spam stop: ${what}` };
      out[pl].stopped_all = true;
      decisions.push({ at: nowIso(), kind: "volume", platform: pl, decision: `SPAM STOP: ${pl} paused and every scheduled ${pl} post cancelled, until the owner lifts it`, why: `${what}; owner 2026-12-09: "If one reel trips the spam stop all"`, needs_owner: true });
      continue;
    }
    decisions.push({ at: nowIso(), kind: "volume", platform: pl, decision: `spam guard: ${pl} ${was === pc.per_day ? "held at" : `cut from ${was} to`} ${pc.per_day} a day for ${GUARD_HOURS} h`,
      why: zero6 >= 2 ? `${zero6} of the last 3 posts were held back at 6 h (${at6.map((p) => views(p, "6h")).join(", ")} views; held back is ${heldMax} or fewer, the usual is ${usual})` : `the last 3 posts had ${at24.map((p) => views(p, "24h")).join(", ")} views at 24 h, a fifth or less of the usual ${usual}`, needs_owner: true });
  }
  return out;
}
const spamLine = (log, pl, g) => {
  const pc = log.config.platforms[pl] || {};
  if (guardOn(pc)) return `; SPAM GUARD ON until ${pc.spam_guard_until}: held at ${pc.per_day} a day`;
  if (!g) return "";
  return g.watching ? `; spam guard watching (usual ${g.usual_views} views; ${g.zero_at_6h} of the last 3 held back at 6 h (${g.held_max ?? 0} views or fewer); last 3 at 24 h: ${g.last3_at_24h.join(", ") || "n/a"})` : `; spam guard waiting (usual views ${g.usual_views ?? "n/a"}, under 50)`;
};
function adjustVolume(log, decisions) {
  const t = throttleCheck(log);
  const g = spamGuard(log, decisions);
  for (const [pl, x] of Object.entries(t)) {
    const pc = log.config.platforms[pl];
    x.spam_guard = g[pl] || null;
    if (guardOn(pc)) continue; // the guard has it: no step up or down until it ends
    // owner_fixed_per_day: the owner fixed the daily count ("keep it 9 for yt and 15 for insta no matter what"): no step up or down
    if (pc.owner_fixed_per_day) { pc.per_day = pc.owner_fixed_per_day.n; continue; }
    if (x.throttled && pc.per_day > 1) {
      pc.per_day -= 1;
      decisions.push({ at: nowIso(), kind: "volume", platform: pl, decision: `${pl} stepped back to ${pc.per_day} a day`, why: x.rejected_3d >= 2 ? `${x.rejected_3d} posts rejected in 3 days` : `median views per post fell to ${x.views_ratio}x the week before while volume rose`, needs_owner: true });
    } else if (!x.throttled && x.scored_last7 >= 6 && x.avg_score_last7 >= 1.2 && pc.per_day < (pc.max_per_day || pc.per_day)) {
      pc.per_day += 1;
      decisions.push({ at: nowIso(), kind: "volume", platform: pl, decision: `${pl} up to ${pc.per_day} a day`, why: `last 7 days average ${x.avg_score_last7}x the account over ${x.scored_last7} posts, no throttling` });
    }
  }
  return t;
}

function cmdRank(log, ads) {
  const prevRank = readJson(RANKING, null);
  const rk = computeRanking(log, ads);
  writeJson(RANKING, rk);
  const decisions = [];
  const prevTier = Object.fromEntries((prevRank?.tested || []).map((r) => [r.ad, r.tier]));
  for (const r of rk.tested) {
    if (prevTier[r.ad] !== r.tier) {
      decisions.push({ at: nowIso(), kind: "ad", decision: `${r.ad}: ${prevTier[r.ad] || "untested"} -> ${r.tier}`, why: r.retired_why || `score ${r.score} over ${r.n} post(s) on ${r.platforms.join("+")}; ${r.tier === "top" ? "more top slots" : r.tier === "retired" ? "no more posts" : r.tier === "bottom" ? "fewer slots" : "normal rotation"}` });
    }
  }
  rk.variants = variantResults(log, decisions);
  rk.throttle = adjustVolume(log, decisions);
  writeJson(RANKING, rk);
  log.decisions = [...(log.decisions || []), ...decisions].slice(-500);
  console.log(`Decisions this run: ${decisions.length ? "\n" + decisions.map((d) => `- ${d.decision} (${d.why})`).join("\n") : "none"}`);
  log.ranking_summary = { at: rk.generated_at, tested: rk.tested.length, untested: rk.untested.length, top: rk.tested.filter((r) => r.tier === "top").map((r) => r.ad), retired: rk.tested.filter((r) => r.tier === "retired").map((r) => r.ad) };
  const line = (r) => `${String(r.rank).padStart(2)}. ${r.ad.padEnd(28)} score ${r.score.toFixed(2)} | ${r.n} post(s) on ${r.platforms.join("+")} | views ${r.views}, likes ${r.likes}, comments ${r.comments}, shares ${r.shares}, saves ${r.saves}, follows ${r.follows} | ${r.tier}`;
  console.log(`Tested ads: ${rk.tested.length}  Untested: ${rk.untested.length}`);
  console.log(rk.tested.map(line).join("\n"));
  console.log("By format:\n" + Object.entries(rk.formats).map(([f, o]) => `  ${f.padEnd(16)} ${o.score !== null ? o.score.toFixed(2) + "x" : "untested"} (${o.posts} posts, ${o.tested_ads}/${o.ads} ads tested)`).join("\n"));
  return rk;
}

// Fresh content: per platform, usable ads never shown there (by us or by hand) and ready variants not yet posted
// there; days of fresh content at the current rate; and whether the library covers the 14-day no-repeat rule.
// With no repeats (every platform since 2026-12-07) a family goes up once per account: fresh counts the families still
// allowed there (the original or one hook variant of it, never both), and fresh_variants is 0.
function runway(log, ads) {
  const rk = readJson(RANKING, null);
  const retired = new Set((rk?.tested || []).filter((r) => r.tier === "retired").map((r) => r.ad));
  const heldFor = (a, pl) => (log.config.hold_ads || []).some((h) => h.ad === a.id && !(h.allow_on || []).includes(pl));
  const usableAll = ads.filter((a) => a.eligible && !retired.has(a.id) && voiceRulesOk(a) && !notElevenLabs(a));
  const vs = (readJson(VARIANTS, { variants: [] }).variants || []).filter((v) => ["ready", "winner"].includes(v.status) && v.verified?.ok);
  const out = {};
  for (const [pl, pc] of Object.entries(log.config.platforms)) {
    if (pl === "twitter") continue;
    const shown = new Set([...log.posts.filter((p) => p.platform === pl && !DEAD.has(p.status)).map((p) => p.video), ...(log.history_posts || []).filter((h) => h.platform === pl && h.ad).map((h) => h.ad)]);
    const perDay = pc.enabled ? pc.per_day : pc.target_per_day || pc.per_day;
    const usable = usableAll.filter((a) => !heldFor(a, pl) && onlyOk(pc, a));
    if (noRepeatsOn(log, pl)) {
      const allowed = repeatFilter(log, pl, ads);
      const fams = new Set(usable.filter(allowed).map((a) => a.family));
      out[pl] = { enabled: pc.enabled, per_day: perDay, no_repeats: true, fresh_ads: fams.size, fresh_variants: 0, days_of_fresh: Number((fams.size / perDay).toFixed(1)), usable_ads: usable.length };
      continue;
    }
    const fresh = usable.filter((a) => !shown.has(a.id)).length;
    const freshVariants = vs.filter((v) => !log.posts.some((p) => p.platform === pl && p.variant_id === v.id)).length;
    const need14 = perDay * log.config.repost_cooldown_days;
    out[pl] = { enabled: pc.enabled, per_day: perDay, fresh_ads: fresh, fresh_variants: freshVariants, days_of_fresh: Number(((fresh + freshVariants) / perDay).toFixed(1)), usable_ads: usable.length, needed_for_14_day_rule: need14, covers_14_day_rule: usable.length + vs.length >= need14 };
  }
  return out;
}

// Platforms close to running out of ads they haven't had (no reposts): lines for the owner's "needs you" lists.
function runwayNeeds(log, ads) {
  return Object.entries(runway(log, ads)).filter(([, x]) => x.enabled && x.no_repeats && x.days_of_fresh <= 3)
    .map(([pl, x]) => `${pl}: ${x.fresh_ads ? `only ${x.days_of_fresh} days of new ads left at ${x.per_day}/day` : "no new ads left, so nothing new is planned there"} (no reposts). New ads needed, new story parts first.`);
}

// Posts on Ayrshare made by another run of this script whose log.json was never saved (e.g. a scheduled session that
// couldn't push) are added to the log, so they're tracked and counted and nothing is planned twice. Ours carry
// notes "autoposter <ad or variant id> <variable>=<value>".
async function adoptUnlogged(log) {
  const h = await api("GET", "/history?lastDays=3&limit=200", null, ["tiktok"]);
  const known = new Set(log.posts.map((p) => p.ayrshare_id).filter(Boolean));
  const variants = readJson(VARIANTS, { variants: [] }).variants;
  const adsList = readJson(ADS, { ads: [] }).ads;
  const adopted = [];
  for (const x of h.history || []) {
    const m = String(x.notes || "").match(/^autoposter (\S+) (\S+)=(\S+)/);
    if (!m || known.has(x.id) || !["pending", "success", "error"].includes(x.status) || !x.scheduleDate) continue;
    const platform = (x.platforms || [])[0];
    if (!log.config.platforms[platform]) continue;
    const vr = variants.find((v) => v.id === m[1]);
    const when = new Date(x.scheduleDate);
    const t = tzParts(when);
    const entry = {
      plan_date: t.date, platform, slot: t.time, scheduled_for: x.scheduleDate, video: vr ? vr.parent : m[1], variant_id: vr ? vr.id : null,
      format: adsList.find((a) => a.id === (vr ? vr.parent : m[1]))?.format || null,
      video_url: (x.mediaUrls || [])[0] || null, caption: x.post || "", variable_tested: m[2], variant: m[3] === "-" ? null : m[3], is_experiment: m[2] !== "none",
      bucket: null, ayrshare_id: x.id, status: x.status === "pending" ? "scheduled" : x.status === "error" ? "error" : "scheduled", created_at: x.created || nowIso(),
      adopted: "found on Ayrshare, made by a run whose log wasn't saved",
    };
    log.posts.push(entry);
    known.add(x.id);
    for (const q of (log.config.queued_ads || []).filter((q) => q.ad === entry.video && (q.platforms || []).includes(platform))) (q.done ||= {})[platform] ||= x.id;
    for (const b of (log.breakouts || []).filter((b) => b.ad === entry.video && b.platform !== platform && !(b.pushed || []).includes(platform) && new Date(b.at) <= when)) (b.pushed ||= []).push(platform);
    adopted.push(`${platform} ${entry.plan_date} ${entry.slot} ${entry.variant_id || entry.video}`);
  }
  if (adopted.length) (log.decisions ||= []).push({ at: nowIso(), kind: "post", decision: `added ${adopted.length} post(s) found on Ayrshare but missing from the log: ${adopted.join("; ")}`, why: "another run scheduled them but couldn't save social/log.json; logged so they're tracked and nothing is planned twice" });
  return adopted;
}
async function cmdSync(log) {
  const out = [];
  const adopted = await adoptUnlogged(log);
  if (adopted.length) out.push({ adopted });
  // TikTok posts marked live before the pending check (no link) are looked at again
  for (const p of log.posts.filter((x) => x.platform === "tiktok" && x.status === "posted" && !x.url)) p.status = "processing";
  for (const p of log.posts.filter((x) => x.ayrshare_id && ["scheduled", "pending", "processing"].includes(x.status))) {
    if (new Date(p.scheduled_for).getTime() > Date.now()) continue;
    const h = await api("GET", `/history/${p.ayrshare_id}`, null, [p.platform]);
    const pi = (h.postIds || []).find((x) => x.platform === p.platform) || {};
    // TikTok accepts the upload first and publishes later: until it does, the id reads "pending" and there is no
    // link. That post isn't live yet, so it stays "processing" (and is flagged when it sits there over 2 hours).
    if (p.platform === "tiktok" && (h.status === "success" || pi.status === "success") && (!pi.id || pi.id === "pending" || pi.id === "failed")) {
      p.status = "processing";
      p.posted_at = null;
      const late = (Date.now() - new Date(p.scheduled_for).getTime()) / 3600000;
      p.note = late > 2 ? `TikTok has not published it ${late.toFixed(1)} h after upload (Ayrshare: still pending); check the TikTok app's inbox and drafts` : "TikTok is still processing it";
      out.push({ platform: p.platform, video: p.video, status: p.status, note: p.note });
      continue;
    }
    if (h.status === "success" || pi.status === "success") {
      p.status = "posted";
      // the owner panel matches visits to posts by this time, so take Ayrshare's publish time when it gives one
      p.posted_at = p.posted_at || pi.publishDate || pi.created || h.publishDate || p.scheduled_for;
      p.social_id = pi.id || p.social_id || null;
      p.url = (pi.postUrl || p.url || "").replace("/@@", "/@") || null; // Ayrshare sends TikTok links as /@@handle
    } else if (h.status === "error") {
      p.status = "error";
      p.error = h.errors || pi;
    } else {
      p.status = h.status || p.status;
    }
    out.push({ platform: p.platform, video: p.video, status: p.status, url: p.url, error: p.status === "error" ? p.error : undefined });
  }
  // live YouTube posts get the per-post code in their description link (see tagYoutubeLink)
  for (const p of log.posts.filter((x) => x.platform === "youtube" && x.status === "posted" && !x.link_tagged_at && (x.link_tries || 0) < 3)) {
    await tagYoutubeLink(p);
    out.push({ platform: p.platform, video: p.video, link: p.link, note: p.link_note });
  }
  console.log(JSON.stringify(out, null, 1));
}

// Analytics at 6 h, 24 h, 48 h and 7 days after posting. Each checkpoint is scored against the account's rolling
// average at that checkpoint. The 48 h checkpoint is the one experiments and the ranking use (stats48h / score).
// A post at 3x+ the average (score or views) at any checkpoint is a breakout: the planner puts its ad (or a variant)
// on the platforms it hasn't been on within 24 h (`plan --breakouts`, run by the comment check every 3 h).
async function cmdCollect(log) {
  const cfg = log.config;
  const out = [];
  const flagged = [];
  const baselines = {};
  log.breakouts ||= [];
  for (const p of log.posts.filter((x) => x.status === "posted" && x.posted_at && x.ayrshare_id)) {
    p.checkpoints ||= {};
    if (p.stats48h && !p.checkpoints["48h"]) p.checkpoints["48h"] = { at: p.scored_at, age_h: p.stats_age_hours, metrics: p.stats48h, score: p.score };
    const age = hoursAgo(p.posted_at);
    for (let k = 0; k < CHECKPOINTS.length; k++) {
      const [name, h] = CHECKPOINTS[k];
      if (p.checkpoints[name] || age < h) continue;
      const next = CHECKPOINTS[k + 1];
      if (next && age >= next[1]) { p.checkpoints[name] = { missed: true, note: `first checked at ${age.toFixed(1)} h` }; continue; }
      const r = await api("POST", "/analytics/post", { id: p.ayrshare_id, platforms: [p.platform] }, [p.platform]);
      const node = r[p.platform];
      if (!node || node.status === "error") {
        p.analytics_error = node?.message || r.message || "no analytics";
        out.push({ platform: p.platform, video: p.video, checkpoint: name, error: p.analytics_error });
        break; // try again next run
      }
      const m = metricsFor(p.platform, node.analytics || node);
      const key = `${p.platform}:${name}`;
      baselines[key] ||= await baselineFor(log, p.platform, name);
      const b = baselines[key];
      const sc = scoreAgainst(m, b.avg);
      const cp = { at: nowIso(), age_h: Number(age.toFixed(1)), metrics: m, score: sc.score, ratios: sc.ratios, baseline: b.source };
      // TikTok and YouTube can take 24-48 h to update numbers (Ayrshare docs); a 0 this early is lag, not a flop
      if (h <= 24 && (p.platform === "tiktok" || p.platform === "youtube") && !m.views) cp.lag_suspected = true;
      p.checkpoints[name] = cp;
      if (name === "48h") {
        p.stats48h = m;
        p.stats_age_hours = cp.age_h;
        p.not_measured = Object.keys(WEIGHTS).filter((x) => typeof m[x] !== "number");
        p.score = sc.score;
        p.score_ratios = sc.ratios;
        p.baseline = { source: b.source, avg: Object.fromEntries(Object.entries(b.avg).map(([x, v]) => [x, Number(v.toFixed(2))])) };
        p.scored_at = nowIso();
      }
      const ratio = Math.max(sc.score || 0, sc.ratios.views || 0);
      if (ratio >= (cfg.breakout_ratio || 3) && !log.breakouts.some((x) => x.post_id === p.ayrshare_id)) {
        const bo = { at: nowIso(), ad: p.video, variant_id: p.variant_id || null, platform: p.platform, post_id: p.ayrshare_id, url: p.url || null, checkpoint: name, score: sc.score, views_ratio: sc.ratios.views ?? null, pushed: [] };
        log.breakouts.push(bo);
        flagged.push(bo);
      }
      out.push({ platform: p.platform, video: p.variant_id || p.video, checkpoint: name, score: sc.score, views: m.views, lag_suspected: cp.lag_suspected });
    }
  }
  const changes = updateWinners(log);
  const gd = [];
  const guard = spamGuard(log, gd);
  const enforced = await enforceGuard(log, gd);
  log.decisions = [...(log.decisions || []), ...gd].slice(-500);
  console.log(JSON.stringify({ checkpoints: out, breakouts: flagged, winner_changes: changes, spam_guard: guard, spam_guard_tripped: [...gd.map((d) => `${d.decision} (${d.why})`), ...Object.entries(guard || {}).filter(([, g]) => g?.report_only).map(([pl, g]) => `${pl}: SIGNS OF A SPAM BLOCK (guard off by the owner, nothing cut): last 3 at 6 h ${(g.last3_at_6h || []).join(", ")} views, usual ${g.usual_views}`)], spam_guard_cancelled: enforced }, null, 1));
}

function updateWinners(log) {
  const changes = [];
  for (const platform of Object.keys(log.config.platforms)) {
    const champ = champion(log, platform);
    const scored = log.posts.filter((p) => p.platform === platform && typeof p.score === "number" && p.setting);
    for (const v of Object.keys(VARIABLES)) {
      if (v === "slot") continue; // slots are compared below via setting.slot too
      const byVal = {};
      for (const p of scored) (byVal[String(p.setting[v])] ||= []).push(p.score);
      const champVals = byVal[String(champ[v])] || [];
      if (champVals.length < 2) continue;
      const champAvg = champVals.reduce((a, b) => a + b, 0) / champVals.length;
      for (const [val, s] of Object.entries(byVal)) {
        if (val === String(champ[v]) || s.length < 3) continue;
        const avg = s.reduce((a, b) => a + b, 0) / s.length;
        if (avg > champAvg * 1.1) {
          changes.push({ platform, variable: v, from: champ[v], to: val, avg: avg.toFixed(2), was: champAvg.toFixed(2), n: s.length });
          champ[v] = isNaN(Number(val)) ? val : Number(val);
        } else if (avg < champAvg * 0.8) {
          const d = (log.dropped[platform] ||= []);
          if (!d.some((x) => x.variable === v && String(x.value) === val)) {
            d.push({ variable: v, value: val, avg: Number(avg.toFixed(2)), vs: Number(champAvg.toFixed(2)), n: s.length, at: nowIso() });
            changes.push({ platform, dropped: `${v}=${val}`, avg: avg.toFixed(2), vs: champAvg.toFixed(2) });
          }
        }
      }
    }
    // best posting slot
    const bySlot = {};
    for (const p of scored) (bySlot[p.setting.slot] ||= []).push(p.score);
    const ranked = Object.entries(bySlot).filter(([, s]) => s.length >= 3).map(([slot, s]) => [slot, s.reduce((a, b) => a + b, 0) / s.length]).sort((a, b) => b[1] - a[1]);
    const pc = log.config.platforms[platform];
    if (ranked.filter((r) => !inQuiet(pc.quiet_hours, r[0])).length >= pc.per_day) {
      const best = ranked.filter((r) => !inQuiet(pc.quiet_hours, r[0])).slice(0, pc.per_day).map((r) => r[0]).sort();
      if (best.join() !== [...pc.default_slots].sort().join()) {
        changes.push({ platform, slots: { from: pc.default_slots, to: best } });
        pc.default_slots = best;
      }
    }
  }
  return changes;
}

async function cmdSnapshot(log) {
  const date = tzParts(new Date()).date;
  const plats = Object.entries(log.config.platforms).filter(([, c]) => c.enabled).map(([p]) => p);
  const r = await api("POST", "/analytics/social", { platforms: plats }, plats);
  const snap = {};
  for (const p of plats) {
    const a = r[p]?.analytics || r[p];
    if (!a || a.status === "error") {
      snap[p] = { error: a?.message || "no data" };
      continue;
    }
    snap[p] = {
      followers: a.followersCount ?? a.followerCount ?? a.subscriberCount ?? a.fanCount ?? null,
      total_views: a.viewCountTotal ?? a.views ?? a.pageMediaView ?? null,
      total_likes: a.likeCountTotal ?? a.likeCount ?? a.likes ?? null,
      posts: a.videoCountTotal ?? a.mediaCount ?? a.videoCount ?? null,
    };
  }
  log.snapshots[date] = snap; // the last snapshot of the day is the one the weekly report compares
  log.snapshot_series = [...(log.snapshot_series || []), { at: nowIso(), snap }].slice(-400);
  console.log(JSON.stringify({ date, snap }, null, 1));
}

// Our own handles, so we never reply to ourselves.
const OWN = ["unspoolcc", "unspoolccads", "@unspoolcc", "unspool", "unspool.cc"];
// Each comment carries `series_poll` when its post is a part of a story series: the reply then asks for the vote
// ("A or B?") so people come back for the next part (the owner, 2026-12-06). `taking_off` marks posts flagged as
// breakouts in the last 24 h: answer those first.
//
// An ad that ends on "comment REELS if you want it" (ads.json comment_keyword) promised the app to whoever comments the
// word, so a comment carrying it gets `keyword_ask`: the word and the link to give (tagged /go link where links work,
// else unspool.cc). The reply itself is a few casual words around that link, written fresh each time.
function keywordAsk(ad, platform, text) {
  const kw = ad?.comment_keyword;
  if (!kw || !new RegExp(`\\b${kw.replace(/\W/g, "")}\\b`, "i").test(text)) return undefined;
  return { keyword: kw, link: LINK_PLATFORMS.has(platform) ? goLink(platform) : "unspool.cc" };
}
async function cmdComments(log, ads = []) {
  const days = Number(args.days || 14);
  const adById = Object.fromEntries(ads.map((a) => [a.id, a]));
  const hot = new Set((log.breakouts || []).filter((b) => hoursAgo(b.at) < 24).map((b) => b.post_id));
  const handled = new Set(log.comments.handled.map((h) => `${h.platform}:${h.comment_id}`));
  const targets = [];
  for (const p of log.posts.filter((x) => x.status === "posted" && daysAgo(x.posted_at) < days)) {
    targets.push({ platform: p.platform, path: `/comments/${p.ayrshare_id}`, post: p.ayrshare_id, video: p.video, url: p.url });
  }
  for (const platform of ["tiktok", "instagram", "youtube", "facebook"]) {
    if (!log.config.platforms[platform].enabled) continue;
    const h = await api("GET", `/history/${platform}?limit=30`, null, [platform]);
    for (const x of h.posts || []) {
      if (daysAgo(x.created) >= days) continue;
      if (log.posts.some((p) => p.social_id === x.id)) continue;
      if (platform !== "youtube" && !x.commentsCount) continue;
      targets.push({ platform, path: `/comments/${encodeURIComponent(x.id)}?searchPlatformId=true&platform=${platform}`, post: x.id, video: null, url: x.postUrl, manual: true });
    }
  }
  const fresh = [];
  for (const t of targets) {
    const r = await api("GET", t.path, null, [t.platform]);
    const list = r[t.platform] || [];
    const walk = (c, parent) => {
      const author = (c.username || c.userName || c.from?.name || c.displayName || "").toLowerCase();
      const own = c.owner === true || OWN.includes(author);
      const id = c.commentId || c.id;
      const repliedByUs = (c.replies || []).some((rp) => rp.owner === true || OWN.includes((rp.username || rp.userName || rp.from?.name || "").toLowerCase()));
      if (!own && id && !handled.has(`${t.platform}:${id}`) && !repliedByUs) {
        fresh.push({
          platform: t.platform, comment_id: id, parent_id: parent || null, video_id: c.videoId || null, post: t.post, post_url: t.url, ad: t.video,
          author: c.username || c.userName || c.displayName || c.from?.name || "", text: c.comment || c.text || "", created: c.created, likes: c.likeCount ?? c.likes ?? 0,
          series_poll: adById[t.video]?.series ? adById[t.video].poll || null : null, taking_off: hot.has(t.post) || undefined,
          keyword_ask: keywordAsk(adById[t.video], t.platform, c.comment || c.text || ""),
        });
      }
      for (const rp of c.replies || []) walk(rp, id);
    };
    for (const c of list) walk(c, null);
  }
  fresh.sort((a, b) => Number(Boolean(b.taking_off)) - Number(Boolean(a.taking_off)) || String(b.created).localeCompare(String(a.created)));
  console.log(JSON.stringify({ checked_posts: targets.length, needs_answer: fresh }, null, 1));
}

async function cmdReply(log) {
  const { platform } = args;
  const commentId = args["comment-id"];
  const text = args.text;
  if (!platform || !commentId || !text) throw new Error("reply needs --platform --comment-id --text");
  const body = { platforms: [platform], comment: String(text), searchPlatformId: true };
  if (platform === "tiktok") body.videoId = args["video-id"];
  const r = await api("POST", `/comments/reply/${encodeURIComponent(commentId)}`, body, [platform]);
  const ok = r.status === "success" || r[platform]?.status === "success";
  log.comments.handled.push({ platform, comment_id: commentId, action: ok ? "replied" : "reply_failed", reply: String(text), at: nowIso(), error: ok ? undefined : r[platform]?.message || r.message });
  console.log(JSON.stringify({ ok, response: r }, null, 1));
}
function cmdMark(log, action) {
  const { platform } = args;
  const commentId = args["comment-id"];
  if (!platform || !commentId) throw new Error(`${action} needs --platform --comment-id`);
  log.comments.handled.push({ platform, comment_id: commentId, action, reason: args.reason || "", at: nowIso() });
  if (action === "escalated") {
    log.escalations.push({ platform, comment_id: commentId, reason: args.reason || "", text: args.text || "", post_url: args.url || "", at: nowIso(), resolved: false });
  }
  console.log(`${action} ${platform}:${commentId}`);
}

// ---------- weekly report ----------
function sum(list, k) {
  return list.reduce((a, p) => a + (p.stats48h?.[k] || 0), 0);
}
function cmdReport(log) {
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 86400000);
  const prevStart = new Date(start.getTime() - 7 * 86400000);
  const inRange = (p, a, b) => p.scheduled_for && new Date(p.scheduled_for) >= a && new Date(p.scheduled_for) < b;
  const week = log.posts.filter((p) => inRange(p, start, end) && !DEAD.has(p.status));
  const prev = log.posts.filter((p) => inRange(p, prevStart, start) && !DEAD.has(p.status));
  const failed = log.posts.filter((p) => inRange(p, start, end) && p.status === "error");
  const snapDates = Object.keys(log.snapshots).sort();
  const latest = log.snapshots[snapDates[snapDates.length - 1]] || {};
  const weekAgoKey = snapDates.filter((d) => d <= tzParts(start).date).pop();
  const weekAgo = weekAgoKey ? log.snapshots[weekAgoKey] : null;
  // platforms that are on (X is off by the owner's choice and isn't reported on)
  const shown = Object.keys(log.config.platforms).filter((pl) => log.config.platforms[pl].enabled);
  const rows = shown.map((pl) => {
    const w = week.filter((p) => p.platform === pl);
    const pv = prev.filter((p) => p.platform === pl);
    const ws = w.filter((p) => p.stats48h);
    const ps = pv.filter((p) => p.stats48h);
    const eng = (l) => {
      const v = sum(l, "views");
      const e = sum(l, "likes") + sum(l, "comments") + sum(l, "shares") + sum(l, "saves");
      return v ? ((100 * e) / v).toFixed(1) + "%" : "n/a";
    };
    const f = latest[pl]?.followers;
    const f0 = weekAgo?.[pl]?.followers;
    return {
      platform: pl,
      posts: `${w.length} (prev ${pv.length})`,
      views48h: ws.length ? `${sum(ws, "views")} from ${ws.length} scored (prev ${ps.length ? sum(ps, "views") : "n/a"})` : "not scored yet",
      engagement: `${eng(ws)} (prev ${eng(ps)})`,
      followers: f == null ? "n/a" : f0 == null ? `${f} (no snapshot a week ago)` : `${f} (${f - f0 >= 0 ? "+" : ""}${f - f0})`,
    };
  });
  // each post at 48 h where it has that score, else at its latest checkpoint that isn't lag-suspected (marked)
  const scored = week.map((p) => (typeof p.score === "number" ? { p, score: p.score, at: "48h", ratios: p.score_ratios } : (() => { const ls = latestScore(p); return ls ? { p, score: ls.score, at: ls.checkpoint, ratios: p.checkpoints?.[ls.checkpoint]?.ratios } : null; })())).filter(Boolean);
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const why = ({ p, score, at, ratios }) => {
    const r = Object.entries(ratios || {}).map(([k, v]) => `${k} ${v}x avg`).join(", ");
    return `${p.platform} · ${p.variant_id || p.video} · tested ${p.variable_tested}=${p.variant ?? "champion"} · score ${score} at ${at}${at === "48h" ? "" : " (early)"} (${r || "no ratios"})${p.url ? ` · ${p.url}` : ""}`;
  };
  const top = sorted.slice(0, 3).map(why);
  const bottom = sorted.slice(-3).reverse().map(why);
  const next = Object.keys(log.config.platforms)
    .filter((pl) => log.config.platforms[pl].enabled)
    .map((pl) => {
      const e = pickExperiment(log, pl, rng("report" + pl), new Set());
      return `${pl}: champion ${JSON.stringify(champion(log, pl))}; next test ${e ? `${e.v}=${e.val}` : "none left"}`;
    });
  const needs = [];
  for (const e of log.escalations.filter((x) => !x.resolved)) needs.push(`Escalated ${e.platform} comment (${e.reason}): "${e.text}" ${e.post_url}`);
  for (const [pl, c] of Object.entries(log.config.platforms)) if (!c.enabled && !c.owner_off && pl !== "twitter") needs.push(`${pl} is off: ${c.disabled_reason || "disabled"}`);
  for (const [pl, c] of Object.entries(log.config.platforms)) if (c.enabled && c.paused) needs.push(`${pl} is paused${c.paused.until ? ` through ${c.paused.until}` : " until you lift it"}: ${c.paused.why}`);
  if (String(log.config.platforms.instagram.link_type || "").startsWith("Instagram Login"))
    needs.push("Instagram is still linked with Instagram Login (Ayrshare code 514 on the music check; hashtag search answers 380), so the Instagram tag bank can't be built from real Reels. Fix: in Ayrshare > Social Accounts, unlink Instagram, open the gear on the Instagram card and turn Instagram Login OFF, then link again and pick the Unspool Facebook Page (the Page must be linked to @unspoolcc in Meta Business Suite).");
  for (const d of (log.decisions || []).filter((x) => x.needs_owner && !x.resolved && new Date(x.at) >= start)) needs.push(`${d.decision}: ${d.why}`); // resolved: the owner already acted on it
  const ta = readJson(TREND_ADS, { ads: [] }).ads || [];
  if (ta.some((t) => !t.approved && t.batch === 1)) needs.push(`New trend ads waiting for your approval: ${ta.filter((t) => !t.approved && t.batch === 1).map((t) => t.ad).join(", ")} (reply "approve" in the session or in the scheduled task's prompt).`);
  for (const p of failed) needs.push(`Failed post ${p.platform} ${p.video}: ${JSON.stringify(p.error).slice(0, 200)}`);
  needs.push(...runwayNeeds(log, readJson(ADS, { ads: [] }).ads || []));
  const bankAge = readJson(BANK, {}).checked_on;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const rk = readJson(RANKING, null);
  const rline = (r) => `${r.rank}. ${r.ad}${r.format ? ` [${r.format}]` : ""}: score ${r.score.toFixed(2)} (${r.n} post${r.n > 1 ? "s" : ""} on ${r.platforms.join("+")}; views ${r.views}, likes ${r.likes}, comments ${r.comments}, shares ${r.shares}, saves ${r.saves}, follows ${r.follows})`;
  // with fewer than 20 tested ads, split them in half so no ad shows in both lists
  const half = rk ? Math.min(10, Math.ceil(rk.tested.length / 2)) : 0;
  const rankTop = rk ? rk.tested.slice(0, half).map(rline) : [];
  const rankBottom = rk ? rk.tested.slice(Math.max(half, rk.tested.length - 10)).reverse().map(rline) : [];
  const retired = rk ? rk.tested.filter((r) => r.tier === "retired").map((r) => r.ad) : [];
  const metricNames = ["views", "watch", "likes", "comments", "shares", "saves", "follows", "follower_history"];
  const mp = Object.keys(MEASURED).filter((p) => shown.includes(p));
  const measuredTable = `<table border="1" cellpadding="5" style="border-collapse:collapse;font-size:12px"><tr><th>Metric</th>${mp.map((p) => `<th>${p}</th>`).join("")}</tr>${metricNames.map((m) => `<tr><td>${m}</td>${mp.map((p) => `<td>${esc(MEASURED[p][m])}</td>`).join("")}</tr>`).join("")}<tr><td><b>what would fix the gaps</b></td>${mp.map((p) => `<td>${esc(MEASURED_FIX[p])}</td>`).join("")}</tr></table>`;
  const bankNow = readJson(BANK, {});
  const tagLines = ["tiktok", "youtube", "instagram"].map((pl) => {
    const b = bankNow.platforms?.[pl];
    if (!b) return `${pl}: no tags`;
    const posting = (b.tags || []).filter((t) => t.use_in_posts !== false).map((t) => "#" + t.tag);
    const how = pl === "instagram" ? "small list kept as is: Instagram hashtag search fails until Instagram is relinked through the Facebook Page, and no tags are guessed" : `${b.source || "organic sample + tag volumes, see social/tag-research/"}, checked ${b.checked_on || bankNow.checked_on || "?"}`;
    return `${pl} (${posting.length} posting tags; ${how}): ${posting.slice(0, 8).join(" ")}`;
  });
  const posted = week.map((p) => `${p.scheduled_for.slice(0, 16).replace("T", " ")} UTC · ${p.platform} · ${p.video} · ${p.status}${p.url ? " · " + p.url : ""}`);

  const ex = extraSections(log, readJson(ADS, { ads: [] }).ads, start);
  const list = (a) => (a.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "<p>None.</p>");
  const html = `<div style="font-family:system-ui,sans-serif;max-width:720px">
<h2>Unspool social: week to ${tzParts(end).date}</h2>
<h3>Per platform (vs the week before)</h3>
<table border="1" cellpadding="6" style="border-collapse:collapse;font-size:14px"><tr><th>Platform</th><th>Posts</th><th>Views (48 h)</th><th>Engagement</th><th>Followers</th></tr>
${rows.map((r) => `<tr><td>${r.platform}</td><td>${esc(r.posts)}</td><td>${esc(r.views48h)}</td><td>${esc(r.engagement)}</td><td>${esc(r.followers)}</td></tr>`).join("")}</table>
<p style="font-size:12px;color:#666">Engagement = (likes + comments + shares + saves) / views at 48 h, only where the platform reports them. Scores compare each post to that account's own average (1.0 = average).</p>
<h3>Top 3</h3>${list(top)}<h3>Bottom 3</h3>${list(bottom)}
<h3>Ad ranking (vs each account's own average; 1.0 = average)</h3>
<p>${rk ? `${rk.tested.length} ads tested, ${rk.untested.length} untested (no data yet, not guessed). Ranked ${esc(String(rk.generated_at).slice(0, 10))}.` : "No ranking yet."}</p>
<h4>Top 10</h4>${list(rankTop)}<h4>Bottom 10</h4>${list(rankBottom)}
<p>Retired: ${retired.length ? esc(retired.join(", ")) : "none (an ad is retired only after 2+ posts on 2+ platforms all score under 0.6)"}</p>
<p>Planner: ${log.config.planner_mix?.enabled ? `on, ~${Math.round(log.config.planner_mix.top * 100)}% top-third ads, ~${Math.round(log.config.planner_mix.untested * 100)}% untested, ~${Math.round(log.config.planner_mix.experiment * 100)}% experiments; ${log.config.no_repeats?.on ? "no reposts: each ad (and its family) goes up once per account, ever" : `no ad repeats on a platform within ${log.config.repost_cooldown_days} days`}` : "mix off (older rule)"}.</p>
<h3>By format (each post vs its account's average; a small sample, read as a lead)</h3>${list(ex.formats)}
${ex.blocked.length ? `<p>Kept from retiring until a story/curiosity hook is tested:</p>${list(ex.blocked)}` : ""}
<h3>Winning hooks and variants</h3>${list(ex.variants)}
<h3>Time slots (average 48 h score per slot)</h3>${list(ex.slots)}
<h3>Tags (tag experiments so far)</h3>${list(ex.tags)}
<h3>Breakouts (3x+ the account average)</h3>${list(ex.breakouts)}
<h3>Throttling signs</h3>${list(ex.throttle)}
<h3>Fresh content left</h3>${list(ex.runway)}
<h3>New trend ads</h3>${list(ex.trendAds)}
<h3>5 ideas to film this week</h3>${ex.ideasHtml}
<h3>Decisions this week</h3>${list(ex.decisions)}
<h3>Measured vs not measured (through Ayrshare)</h3>${measuredTable}
<p style="font-size:12px;color:#666">Analytics are pulled at 6 h, 24 h, 48 h and 7 days. TikTok and YouTube can take 24-48 h to update, so 6 h and 24 h numbers there can read low or 0 (marked lag_suspected in the log); scores and the ranking use the 48 h checkpoint.</p>
<h3>Hashtags in use</h3>${list(tagLines)}
<h3>Testing next</h3>${list(next)}
<h3>Needs you</h3>${list(needs)}
<h3>Posted this week</h3>${list(posted)}
<p style="font-size:12px;color:#666">Tag bank last checked ${esc(bankAge || "never")}. Data: social/log.json in the repo.</p></div>`;
  const text = html.replace(/<li>/g, "\n- ").replace(/<\/(h2|h3|p|tr)>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ");
  const dir = path.join(ROOT, "social/reports");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${tzParts(end).date}.html`);
  writeFileSync(file, html);
  return { html, text, file, subject: `Unspool social weekly: ${tzParts(start).date} to ${tzParts(end).date}` };
}

// Sections shared by the weekly report and the daily summary.
function extraSections(log, ads, since) {
  const rk = readJson(RANKING, null);
  const hooks = readJson(HOOKS, null);
  const variants = (rk?.variants || []).map((v) => `${v.id} (${v.change}${v.hook ? `: "${v.hook}"` : ""}) on ${v.parent}: ${v.posts} posted, ${v.scored} scored${v.avg !== undefined ? `, avg ${v.avg}, ${v.vs_parent ?? "?"}x parent` : ""} · ${v.status || "ready"}`);
  for (const w of hooks?.winning || []) variants.unshift(`WINNING HOOK: "${w.text}" (${w.ad}, ${w.vs_parent}x its parent)`);
  const slots = [];
  for (const pl of Object.keys(log.config.platforms)) {
    const by = {};
    for (const p of log.posts.filter((x) => x.platform === pl && typeof x.score === "number")) (by[p.setting?.slot || p.slot] ||= []).push(p.score);
    const row = Object.entries(by).map(([sl, a]) => [sl, a.reduce((x, y) => x + y, 0) / a.length, a.length]).sort((a, b) => b[1] - a[1]);
    if (row.length) slots.push(`${pl}: ${row.map(([sl, v, n]) => `${sl} ${v.toFixed(2)} (${n})`).join(", ")}`);
  }
  const tags = [];
  for (const pl of Object.keys(log.config.platforms)) {
    const t = log.posts.filter((p) => p.platform === pl && ["tag_set", "tag_count"].includes(p.variable_tested));
    if (!t.length) continue;
    const by = {};
    for (const p of t) (by[`${p.variable_tested}=${p.variant}`] ||= []).push(p.score);
    tags.push(`${pl}: champion ${log.champions[pl]?.tag_set}/${log.champions[pl]?.tag_count} tags; ${Object.entries(by).map(([k, a]) => { const sc = a.filter((x) => typeof x === "number"); return `${k}: ${a.length} posted, ${sc.length ? `avg ${(sc.reduce((x, y) => x + y, 0) / sc.length).toFixed(2)}` : "not scored yet"}`; }).join("; ")}`);
  }
  const breakouts = (log.breakouts || []).filter((b) => new Date(b.at) >= since).map((b) => `${b.platform} · ${b.variant_id || b.ad} · ${b.score}x at ${b.checkpoint} · pushed to ${b.pushed.length ? b.pushed.join(", ") : "nowhere yet"} ${b.url || ""}`);
  const thr = rk?.throttle ? Object.entries(rk.throttle).map(([pl, x]) => `${pl}: ${x.throttled ? "THROTTLING SIGNS" : "no signs"} (median views/post ${x.median_views_last7 ?? "n/a"} vs ${x.median_views_prev7 ?? "n/a"} the week before over ${x.scored_last7}/${x.scored_prev7} scored posts; ${x.rejected_3d} rejected in 3 days)${spamLine(log, pl, x.spam_guard)}`) : ["Not checked yet (runs with rank)."];
  const rw = Object.entries(runway(log, ads)).map(([pl, x]) => x.no_repeats
    ? `${pl}${x.enabled ? "" : " (off)"}: ${x.fresh_ads} ads never shown there (no reposts) = ${x.days_of_fresh} days at ${x.per_day}/day`
    : `${pl}${x.enabled ? "" : " (off)"}: ${x.fresh_ads} ads never shown there + ${x.fresh_variants} variants = ${x.days_of_fresh} days at ${x.per_day}/day; library ${x.usable_ads} ads vs ${x.needed_for_14_day_rule} needed for the 14-day rule (${x.covers_14_day_rule ? "covered" : "NOT covered"})`);
  const ta = readJson(TREND_ADS, { ads: [] }).ads || [];
  const tjAll = readJson(TREND_ADS, { ads: [] });
  const trendAds = ta.map((t) => `${t.ad} (${t.trend}): ${trendAdOk(tjAll, t) ? (log.posts.some((p) => p.video === t.ad && p.status === "posted") ? "posted" : t.approved ? "approved, queued" : "passed the checklist, queued (batch already approved)") : t.checklist_ok ? "waiting for your approval" : "failed the checklist, held"} · hook "${t.hook}" · ${t.file_url || t.file}`);
  const ideaFiles = existsSync(path.join(ROOT, "social/ideas")) ? readdirSync(path.join(ROOT, "social/ideas")).filter((f) => f.endsWith(".md")).sort() : [];
  const ideasMd = ideaFiles.length ? readFileSync(path.join(ROOT, "social/ideas", ideaFiles[ideaFiles.length - 1]), "utf8") : "";
  const escH = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const ideasHtml = ideasMd ? `<pre style="white-space:pre-wrap;font-family:inherit;font-size:13px">${escH(ideasMd)}</pre>` : "<p>No ideas file yet.</p>";
  const decisions = (log.decisions || []).filter((d) => new Date(d.at) >= since).map((d) => `${d.at.slice(0, 10)} ${d.decision} (${d.why})`);
  const formats = Object.entries(rk?.formats || {}).sort((a, b) => (b[1].score ?? -1) - (a[1].score ?? -1)).map(([f, o]) => `${f}: ${o.score !== null ? `${o.score}x over ${o.posts} post(s) of ${o.tested_ads} ad(s)` : "not tested yet"}; ${o.ads} ads in the library${o.best ? `; best ${o.best.ad} ${o.best.score}x, worst ${o.worst.ad} ${o.worst.score}x` : ""}; ${o.comments} comments, ${o.saves} saves`);
  const voiceless = ads.filter((a) => a.eligible && VOICELESS.has(a.voice)).map((a) => a.id);
  if (voiceless.length) formats.push(`Not posted (no voiceover; the owner says voiceless ads don't work): ${voiceless.join(", ")}`);
  const kokoro = ads.filter((a) => a.eligible && !VOICELESS.has(a.voice) && notElevenLabs(a)).map((a) => a.id);
  if (kokoro.length) formats.push(`Held until re-voiced with ElevenLabs (the owner: "make sure to use eleven labs"): ${kokoro.join(", ")}`);
  const blocked = (rk?.tested || []).filter((r) => r.retire_blocked).map((r) => `${r.ad}: ${r.retire_blocked}`);
  return { variants, slots, tags, breakouts, throttle: thr, runway: rw, trendAds, ideasHtml, ideasFile: ideaFiles[ideaFiles.length - 1] || null, decisions, formats, blocked };
}

// Daily report (the owner, 2026-12-07: "report to me what worked, what didn't, how many you posted every day"):
// social/daily/<date>.md and .html; `daily --send --to EMAIL` emails it through Resend. It covers how many posts went
// out yesterday and on each of the last 7 days per platform, what worked and what didn't (each post's latest checkpoint
// against its account's average), results by format on each platform, every change of plan in the last 24 h, the
// trends check, breakouts, the spam guard, today's plan and anything that needs the owner.
const LIVE_STATUSES = new Set(["scheduled", "planned", "pending", "processing"]);
function trendsCheck() {
  const dir = path.join(ROOT, "social/trends");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort() : [];
  if (!files.length) return { lines: ["No trends check yet."], date: null };
  const cur = readJson(path.join(dir, files[files.length - 1]), {});
  const prev = files.length > 1 ? readJson(path.join(dir, files[files.length - 2]), {}) : null;
  const was = new Set((prev?.trends || []).filter((t) => t.is_trend).map((t) => t.key));
  const fmtViews = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
  const live = (cur.trends || []).filter((t) => t.is_trend);
  const lines = live.map((t) => `${t.format || t.key}: ${t.youtube_videos} organic Shorts from ${t.channels} channels, median ${fmtViews(t.median_views || 0)} views, newest ${t.newest || "?"}${t.format_kind ? ` · ${t.format_kind}${t.format_kind === "animated" ? " (can become one of our ads)" : " (goes to the filming ideas)"}` : " · not looked at yet"}${prev && !was.has(t.key) ? " · NEW since the last check" : ""}`);
  if (prev) for (const t of (prev.trends || []).filter((x) => x.is_trend && !live.some((y) => y.key === x.key))) lines.push(`${t.format || t.key}: no longer a trend`);
  // the animated set (`trends --set animated`): the only trends that can become our ads (owner rule, 2026-12-06)
  const aFiles = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}-animated\.json$/.test(f)).sort() : [];
  const aCur = aFiles.length ? readJson(path.join(dir, aFiles[aFiles.length - 1]), {}) : null;
  for (const t of (aCur?.trends || []).filter((x) => x.is_trend)) lines.push(`${t.format || t.key} (animated set, checked ${aCur.checked_on || aFiles[aFiles.length - 1].slice(0, 10)}): ${t.youtube_videos} organic Shorts from ${t.channels} channels, median ${fmtViews(t.median_views || 0)} views, newest ${t.newest || "?"}${t.format_kind ? ` · ${t.format_kind}${t.format_kind === "animated" ? " (can become one of our ads)" : " (goes to the filming ideas)"}` : " · not looked at yet"}`);
  const date = cur.checked_on || files[files.length - 1].slice(0, 10);
  const age = Math.floor(daysAgo(date + "T12:00:00Z"));
  lines.unshift(`Checked ${date}${age >= 1 ? ` (${age} day${age > 1 ? "s" : ""} ago)` : ""}; ${cur.quota_units ? `${cur.quota_units} YouTube API units; ` : ""}${live.length} trends (3+ organic videos from 2+ channels, last 30 days).`);
  return { lines, date };
}
function cmdDaily(log, ads) {
  const now = new Date();
  const date = tzParts(now).date;
  const since = new Date(Date.now() - 86400000);
  const ex = extraSections(log, ads, since);
  const pls = Object.keys(log.config.platforms).filter((pl) => log.config.platforms[pl].enabled);
  const dayOf = (offset) => tzParts(new Date(zonedToUtc(date, "12:00").getTime() - offset * 86400000)).date;
  const yesterday = dayOf(1);
  const adById = Object.fromEntries(ads.map((a) => [a.id, a]));
  const name = (p) => (p.variant_id ? `${p.video} (variant ${p.variant_id})` : p.video);
  const fmtOf = (p) => p.format || adById[p.video]?.format || "?";

  // how many went out: the last 7 days by platform (our scheduled posts; status from sync)
  const count = (d, pl) => {
    const x = log.posts.filter((p) => p.plan_date === d && p.platform === pl);
    // posts made by hand on the account (backfill keeps them in history_posts, never one of ours)
    const hand = (log.history_posts || []).filter((h) => h.platform === pl && h.created && tzParts(new Date(h.created)).date === d).length;
    return { live: x.filter((p) => p.status === "posted").length, waiting: x.filter((p) => LIVE_STATUSES.has(p.status)).length, failed: x.filter((p) => p.status === "error").length, changed: x.filter((p) => p.status === "deleted").length, hand };
  };
  const days = Array.from({ length: 7 }, (_, i) => dayOf(6 - i));
  const cell = (c, d) => (d === date ? `${c.live + c.waiting}${c.live ? ` (${c.live} out)` : ""}` : `${c.live}${c.waiting ? ` +${c.waiting} waiting` : ""}${c.failed ? `, ${c.failed} failed` : ""}`) + (c.hand ? ` +${c.hand} by hand` : "");
  const table = days.map((d) => { const cs = pls.map((pl) => count(d, pl)); return { d, cells: cs.map((c) => cell(c, d)), total: cs.reduce((a, c) => a + c.live + (d === date ? c.waiting : 0), 0) }; });
  const yc = pls.map((pl) => [pl, count(yesterday, pl)]);
  const yLive = yc.reduce((a, [, c]) => a + c.live, 0);
  const todayPosts = log.posts.filter((p) => p.plan_date === date && !DEAD.has(p.status)).sort((a, b) => String(a.scheduled_for).localeCompare(String(b.scheduled_for)));

  // what worked / what didn't: posts out in the last 3 days, each at its latest checkpoint that isn't lag-suspected
  const recent = log.posts.filter((p) => p.status === "posted" && p.scheduled_for && hoursAgo(p.scheduled_for) <= 72).map((p) => ({ p, s: latestScore(p) }));
  const scored = recent.filter((x) => x.s).sort((a, b) => b.s.score - a.s.score);
  const weak = log.config.weak_score || 0.7;
  // an account that usually gets under 50 views a post (the Facebook Page so far) shows big multiples on small numbers
  const usual = Object.fromEntries(pls.map((pl) => { const v = [...(log.history_posts || []).filter((h) => h.platform === pl).map((h) => h.metrics?.views), ...log.posts.filter((p) => p.platform === pl).map((p) => p.stats48h?.views)].filter((x) => typeof x === "number").sort((a, b) => a - b); return [pl, v.length ? v[Math.floor(v.length / 2)] : null]; }));
  const small = (pl) => (usual[pl] !== null && usual[pl] < 50 ? ` (small account: ${pl} usually gets ${usual[pl]} views a post)` : "");
  const line = ({ p, s }) => `${p.platform} · ${name(p)} [${fmtOf(p)}] · ${s.views ?? "?"} views at ${s.checkpoint} · ${s.score}x the account average${small(p.platform)}${p.url ? ` · ${p.url}` : ""}`;
  const worked = scored.filter((x) => x.s.score >= 1).slice(0, 6).map(line);
  const didnt = scored.filter((x) => x.s.score < weak).reverse().slice(0, 6).map(line);
  const early = recent.filter((x) => !x.s).length;
  const fbp = readJson(RANKING, null)?.formats_by_platform || {};
  const byFormat = pls.map((pl) => `${pl}: ${Object.entries(fbp[pl] || {}).sort((a, b) => (b[1].score ?? -1) - (a[1].score ?? -1)).map(([f, o]) => `${f} ${o.score}x (${o.posts})`).join(", ") || "not scored yet"}`);

  const snapDates = Object.keys(log.snapshots).sort();
  const snap = log.snapshots[snapDates[snapDates.length - 1]] || {};
  const prevSnap = log.snapshots[snapDates[snapDates.length - 2]] || {};
  const followers = Object.entries(snap).filter(([pl]) => pls.includes(pl)).map(([pl, x]) => `${pl}: ${x.followers ?? "n/a"}${prevSnap[pl]?.followers != null && x.followers != null ? ` (${x.followers - prevSnap[pl].followers >= 0 ? "+" : ""}${x.followers - prevSnap[pl].followers} since ${snapDates[snapDates.length - 2]})` : ""}`);
  const trends = trendsCheck();
  const allChanges = (log.decisions || []).filter((d) => new Date(d.at) >= since && d.kind !== "report").reverse();
  const changes = allChanges.slice(0, 20).map((d) => `${tzParts(new Date(d.at)).date} ${d.decision ?? "owner order noted"} (${d.why})`);   // owner-order notes carry only a why
  if (allChanges.length > 20) changes.push(`...and ${allChanges.length - 20} older ones (social/log.json "decisions").`);
  const guard = pls.filter((pl) => guardOn(log.config.platforms[pl])).map((pl) => `${pl}: SPAM GUARD ON until ${log.config.platforms[pl].spam_guard_until}, held at ${log.config.platforms[pl].per_day} a day`);
  const errors = log.posts.filter((p) => p.status === "error" && daysAgo(p.created_at || p.scheduled_for) < 1);
  const stuck = log.posts.filter((p) => p.status === "processing" && p.platform === "tiktok" && hoursAgo(p.scheduled_for) >= 2);
  const needs = [
    ...guard,
    ...errors.map((p) => `Failed post ${p.platform} ${name(p)}: ${JSON.stringify(p.error).slice(0, 200)}`),
    ...stuck.map((p) => `TikTok hasn't published ${name(p)} (${p.slot} ${p.plan_date}) after 2+ hours: check the TikTok app's inbox and drafts`),
    ...(log.escalations || []).filter((e) => !e.resolved).map((e) => `Escalated ${e.platform} comment (${e.reason}): "${e.text}" ${e.post_url || ""}`),
    ...(log.decisions || []).filter((d) => d.needs_owner && !d.resolved && new Date(d.at) >= since).map((d) => `${d.decision}: ${d.why}`),
    ...runwayNeeds(log, ads),
    // a platform planned under its daily count today (no never-posted ad left that its lineup allows): the owner decides (new ads, a wider lineup or reposts)
    ...pls.filter((pl) => { const pc = log.config.platforms[pl] || {}; const n = pc.owner_fixed_per_day?.n ?? pc.per_day; return n && !pc.owner_off && todayPosts.filter((p) => p.platform === pl).length < n; })
      .map((pl) => { const pc = log.config.platforms[pl], n = pc.owner_fixed_per_day?.n ?? pc.per_day, k = todayPosts.filter((p) => p.platform === pl).length;
        return `${pl} is short today: ${k} of ${n} planned. No never-posted ad is left that its lineup allows (no reposts). Make new ads, widen the lineup, or allow reposts.`; }),
  ];
  const sections = [
    ["Posted", [`Yesterday (${yesterday}): ${yLive} posts went out${yc.map(([pl, c]) => ` · ${pl} ${c.live}${c.failed ? ` (${c.failed} failed)` : ""}${c.waiting ? ` (+${c.waiting} still waiting)` : ""}`).join("")}.`, `Today (${date}): ${todayPosts.length} planned${pls.map((pl) => ` · ${pl} ${todayPosts.filter((p) => p.platform === pl).length}`).join("")}.`]],
    ["What worked (last 3 days, 1.0x = the account's average)", worked.length ? worked : ["Nothing at or above the account average yet."]],
    ["What didn't", didnt.length ? didnt : [`Nothing under ${weak}x.`]],
    ...(early ? [["Too early to tell", [`${early} recent post${early > 1 ? "s have" : " has"} no reliable reading yet (TikTok and YouTube numbers lag 24-48 h; their 6 h readings are left out when they look stuck).`]]] : []),
    ["By format on each platform (score, posts)", byFormat],
    ["What I changed (last 24 h)", changes.length ? changes : ["Nothing."]],
    ["Trends", trends.lines],
    ["Breakouts (3x+ the account average)", ex.breakouts.length ? ex.breakouts : ["None."]],
    ["Spam guard and throttling", ex.throttle],
    ["Today's posts", todayPosts.length ? todayPosts.map((p) => `${p.slot} ET · ${p.platform} · ${name(p)} [${fmtOf(p)}] · ${p.bucket || "-"} · ${p.status}${p.url ? ` · ${p.url}` : ""}`) : ["Nothing planned."]],
    ["Followers", followers.length ? followers : ["No snapshot yet."]],
    ["Fresh content left", ex.runway],
    ["Needs you", needs.length ? needs : ["Nothing."]],
  ];
  const md = [`# Unspool social, ${date}`, "", "## Posts per day (live; today = planned)", "", `| Day | ${pls.join(" | ")} | Total |`, `|---|${pls.map(() => "---").join("|")}|---|`,
    ...table.map((r) => `| ${r.d} | ${r.cells.join(" | ")} | ${r.total} |`), "",
    ...sections.flatMap(([h, items]) => [`## ${h}`, ...items.map((x) => `- ${x}`), ""])].join("\n");
  const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const html = `<div style="font-family:system-ui,sans-serif;max-width:720px">
<h2>Unspool social: ${date}</h2>
<p><b>${yLive} posts went out yesterday; ${todayPosts.length} planned today.</b></p>
<h3>Posts per day (live; today = planned)</h3>
<table border="1" cellpadding="5" style="border-collapse:collapse;font-size:13px"><tr><th>Day</th>${pls.map((pl) => `<th>${pl}</th>`).join("")}<th>Total</th></tr>
${table.map((r) => `<tr><td>${r.d}</td>${r.cells.map((c) => `<td>${esc(c)}</td>`).join("")}<td><b>${r.total}</b></td></tr>`).join("\n")}</table>
${sections.map(([h, items]) => `<h3>${esc(h)}</h3><ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`).join("\n")}
<p style="font-size:12px;color:#666">Scores compare each post with its own account's average (1.0x = average). Data: social/log.json on the branch.</p></div>`;
  const text = md;
  const dir = path.join(ROOT, "social/daily");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${date}.md`);
  writeFileSync(file, md);
  writeFileSync(path.join(dir, `${date}.html`), html);
  console.log(md);
  return { html, text, file, subject: `Unspool daily ${date}: ${yLive} posted yesterday, ${todayPosts.length} planned today` };
}

async function sendReport(rep) {
  const to = args.to;
  if (!to || to === true) throw new Error("--to is required (kept out of the repo on purpose)");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ from: "Unspool <hello@unspool.cc>", to: [to], subject: rep.subject, html: rep.html, text: rep.text }),
  });
  const j = await res.json().catch(() => ({}));
  console.log(JSON.stringify({ http: res.status, response: j }, null, 1));
  return res.ok;
}

// The approval email for a batch of new trend ads (owner, 2026-12-06: the first batch is emailed before anything
// posts, with a link to each file, its hook, the trend it's based on and the source videos; it posts only after the
// owner replies "approve"). Writes social/reports/trend-ads-batch-<n>.html; --send emails it through Resend.
function approvalEmail(batch) {
  const tj = readJson(TREND_ADS, { ads: [] });
  const list = (tj.ads || []).filter((t) => t.batch === batch);
  if (!list.length) throw new Error(`no trend ads in batch ${batch}`);
  const missing = list.filter((t) => !t.file_url || !t.hook || !t.checklist_ok).map((t) => t.ad);
  if (missing.length) throw new Error(`not ready to send (file_url, hook and checklist_ok needed): ${missing.join(", ")}`);
  const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const n = (v) => Number(v).toLocaleString("en-US");
  const subject = `Unspool: ${list.length} new trend ad${list.length > 1 ? "s" : ""} waiting for your approval`;
  const blocks = list.map((t, i) => `
<h2 style="margin:28px 0 6px">${i + 1}. ${esc(t.title || t.ad)}</h2>
<p style="margin:4px 0"><b>Watch:</b> <a href="${esc(t.file_url)}">${esc(t.file_url)}</a></p>
<p style="margin:4px 0"><b>Hook:</b> &ldquo;${esc(t.hook)}&rdquo;</p>
<p style="margin:4px 0"><b>Format:</b> ${esc(t.format)}${t.series ? ` (series: ${esc(t.series)})` : ""}${t.duration_s ? ` &middot; ${esc(t.duration_s)} s` : ""}</p>
${t.summary ? `<p style="margin:4px 0"><b>What happens:</b> ${esc(t.summary)}</p>` : ""}
${t.series_basis ? `<p style="margin:4px 0"><b>Why this path:</b> ${esc(t.series_basis)}</p>` : ""}
${t.poll ? `<p style="margin:4px 0"><b>Ends on the poll:</b> ${esc(t.poll)}</p>` : ""}
<p style="margin:4px 0"><b>Trend:</b> ${esc(t.trend)}: ${esc(t.trend_why)}</p>
<p style="margin:4px 0"><b>Source videos</b> (format only; script, voice and visuals are ours):</p>
<ul style="margin:4px 0 4px 18px;padding:0">${(t.sources || []).map((s) => `<li><a href="${esc(s.url)}">${esc(s.title)}</a> &middot; ${esc(s.channel)} &middot; ${n(s.views)} views &middot; ${esc(s.posted)}</li>`).join("")}</ul>
${t.facts_source ? `<p style="margin:4px 0"><b>Facts from:</b> ${esc(t.facts_source)}</p>` : ""}
<p style="margin:4px 0"><b>Checklist</b> (brand/ads/README.md): ${esc(t.checklist_note || "passed")}</p>`).join("\n");
  const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:680px;margin:0 auto;padding:16px;color:#111;line-height:1.45">
<h1 style="font-size:22px;margin:0 0 8px">New trend ads: batch ${batch}</h1>
<p>These are the first new ads made from this week's trends. Nothing here has been posted. Reply <b>approve</b> in the Claude session (or write it in the daily run's scheduled-task prompt) and they go into the schedule; after this batch, new trend ads that pass the checklist may post on their own and are listed in the Monday report.</p>
${blocks}
<p style="margin-top:28px;color:#555;font-size:13px">Sent by the Unspool social autoposter.</p></body></html>`;
  const text = [`New trend ads: batch ${batch}. Nothing has been posted. Reply "approve" to schedule them.`, "",
    ...list.flatMap((t, i) => [`${i + 1}. ${t.title || t.ad}`, `   Watch: ${t.file_url}`, `   Hook: "${t.hook}"`, `   Trend: ${t.trend}: ${t.trend_why}`,
      ...(t.series_basis ? [`   Why this path: ${t.series_basis}`] : []), ...(t.poll ? [`   Poll: ${t.poll}`] : []),
      "   Source videos:", ...(t.sources || []).map((s) => `   - ${s.title} (${s.channel}, ${n(s.views)} views, ${s.posted}) ${s.url}`), ""])].join("\n");
  const dir = path.join(ROOT, "social/reports");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `trend-ads-batch-${batch}.html`);
  writeFileSync(file, html);
  return { subject, html, text, file, list };
}

// While a platform's spam guard is on, no day keeps more than safe_per_day posts there: scheduled posts past it are
// cancelled, latest first (never one due in the next 15 minutes). A queued ad that was in one of them goes back in the
// queue for that platform (it waits there until the guard ends). Returns what it cancelled.
// guard_owner_allow {date: n, why}: the owner's own yes to more posts on a day while the spam guard is on (only ever set
// from the owner's words, never by the agent alone). The guard then holds the platform at n that day instead of safe_per_day.
function guardDayCap(pc, day) {
  const safe = pc.safe_per_day || pc.per_day;
  const allow = Number(pc.guard_owner_allow?.[day]) || 0;
  return Math.max(safe, allow);
}

// our own request errors (a reused idempotency key, a bad file link) are not the platform rejecting a post: they never
// count as rejections for the spam guard or the volume step-back (on 2026-12-16 six re-plan key clashes stepped Instagram down)
function ownRequestError(p) {
  return /idempotency|mediaUrls|not on the pushed branch|404/i.test(String(p.error || ""));
}

async function enforceGuard(log, decisions = []) {
  const out = [];
  const today = tzParts(new Date()).date;
  for (const [pl, pc] of Object.entries(log.config.platforms)) {
    if (!pc.enabled) continue;
    // one-strike spam stop: cancel every scheduled post on the platform (never one due in the next 15 minutes)
    if (pc.paused?.stop_all) {
      for (const p of log.posts.filter((x) => x.platform === pl && x.status === "scheduled" && new Date(x.scheduled_for).getTime() > Date.now() + 15 * 60000)) {
        const id = p.ayrshare_id;
        const err = await cancelPost(p, `spam stop: ${pc.paused.why}`);
        if (err) { out.push({ platform: pl, video: p.variant_id || p.video, at: p.scheduled_for, error: err }); continue; }
        for (const q of log.config.queued_ads || []) if ((q.done || {})[pl] === id) delete q.done[pl];
        out.push({ platform: pl, video: p.variant_id || p.video, at: p.scheduled_for, cancelled: true });
      }
      continue;
    }
    if (!guardOn(pc) || !pc.safe_per_day) continue;
    const days = [...new Set(log.posts.filter((p) => p.platform === pl && p.plan_date >= today && p.status === "scheduled").map((p) => p.plan_date))];
    for (const day of days) {
      const live = log.posts.filter((p) => p.platform === pl && p.plan_date === day && !DEAD.has(p.status));
      const over = live.length - guardDayCap(pc, day);
      if (over <= 0) continue;
      const cut = live.filter((p) => p.status === "scheduled" && new Date(p.scheduled_for).getTime() > Date.now() + 15 * 60000)
        .sort((a, b) => b.scheduled_for.localeCompare(a.scheduled_for)).slice(0, over);
      for (const p of cut) {
        const id = p.ayrshare_id;
        const err = await cancelPost(p, `spam guard on until ${pc.spam_guard_until}: ${pl} held at ${guardDayCap(pc, day)} a day`);
        if (err) { out.push({ platform: pl, video: p.variant_id || p.video, at: p.scheduled_for, error: err }); continue; }
        for (const q of log.config.queued_ads || []) if ((q.done || {})[pl] === id) delete q.done[pl];
        out.push({ platform: pl, video: p.variant_id || p.video, at: p.scheduled_for, cancelled: true });
      }
      const done = out.filter((x) => x.platform === pl && x.cancelled && cut.some((p) => p.scheduled_for === x.at));
      if (done.length) decisions.push({ at: nowIso(), kind: "volume", platform: pl, decision: `spam guard: cancelled ${done.length} scheduled ${pl} post(s) on ${day} to stay at ${guardDayCap(pc, day)} that day (${done.map((x) => x.video).join(", ")})`, why: `the guard is on until ${pc.spam_guard_until}; queued ads among them wait in the queue`, needs_owner: true });
    }
  }
  return out;
}

// Cancel one of our scheduled posts (Ayrshare DELETE /post) and keep it in the log as "deleted", with the reason.
//   node scripts/social/autoposter.mjs cancel --id <ayrshare id> --why "<reason>"
// Take one of our scheduled posts off Ayrshare; it stays in the log as "deleted". Returns Ayrshare's refusal, or null.
async function cancelPost(p, why) {
  const r = await api("DELETE", "/post", { id: p.ayrshare_id }, [p.platform]);
  const ok = r.status === "success" || /deleted/i.test(JSON.stringify(r));
  if (!ok) return JSON.stringify(r).slice(0, 300);
  p.status = "deleted";
  p.deleted_at = nowIso();
  p.deleted_why = why;
  return null;
}
async function cmdCancel(log) {
  const p = log.posts.find((x) => x.ayrshare_id === args.id);
  if (!p) throw new Error(`no post with Ayrshare id ${args.id} in the log`);
  if (!["scheduled", "pending"].includes(p.status)) throw new Error(`post is ${p.status}, not scheduled`);
  const err = await cancelPost(p, typeof args.why === "string" ? args.why : "cancelled");
  if (err) throw new Error(`Ayrshare refused: ${err}`);
  (log.decisions ||= []).push({ at: nowIso(), kind: "post", decision: `cancelled ${p.platform} ${p.video} at ${p.scheduled_for}`, why: p.deleted_why });
  console.log(`cancelled ${p.platform} ${p.video} (${p.scheduled_for}): ${p.deleted_why}`);
}

// ---------- midday change of plan ----------
// The owner, 2026-12-07: "plan, post, analysis, change plan, post, check trends, every day". After the morning posts
// have been out a few hours, replan looks at how each format is doing on each platform and changes the rest of the day:
//   - a later post (1 h+ away) in a format scoring under weak_score on that platform is swapped for another ad, in the
//     same slot, from a format that isn't weak there (at most 2 swaps per platform per run);
//   - a breakout from the last 24 h that hasn't reached a platform takes the place of that platform's next untested or
//     experiment post, so it goes out today.
// The day's count never changes (one new post for each one taken out). Never touched: queued ads (owner uploads, a
// series part people are waiting for), breakouts, story slots (the owner's lineups) and new trend ads. The new post is
// scheduled first and the old one cancelled only once it is in; if the cancel fails, the new one is taken back out.
// A format's score here: its posts' latest checkpoint in the last 36 h (2+ posts, TikTok/YouTube "lag suspected"
// readings left out), else its score on that platform in ad-ranking.json (3+ posts). Every swap is a decision.
//   node scripts/social/autoposter.mjs replan [--dry] [--platforms a,b]
const MAX_SWAPS = 2;
function latestScore(p) {
  for (const [n] of [...CHECKPOINTS].reverse()) {
    const c = p.checkpoints?.[n];
    if (c && typeof c.score === "number" && !c.lag_suspected) return { checkpoint: n, score: c.score, views: c.metrics?.views ?? null };
  }
  return null;
}
function formatHealth(log, ranking, platform, ads, weak) {
  const fmtOf = (p) => p.format || ads.find((a) => a.id === p.video)?.format;
  const recent = {};
  for (const p of log.posts.filter((x) => x.platform === platform && x.status === "posted" && x.scheduled_for && hoursAgo(x.scheduled_for) <= 36)) {
    const s = latestScore(p);
    const f = fmtOf(p);
    if (s && f) (recent[f] ||= []).push(s.score);
  }
  const hist = ranking?.formats_by_platform?.[platform] || {};
  const out = {};
  for (const f of new Set([...Object.keys(recent), ...Object.keys(hist)])) {
    const r = recent[f] || [];
    const avg = r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
    const h = hist[f];
    let score = null;
    let evidence = "";
    if (r.length >= 2) { score = avg; evidence = `${avg.toFixed(2)}x the account average over its ${r.length} posts in the last 36 h`; }
    // one good post today outweighs an older weak average
    else if (h && h.posts >= 3 && typeof h.score === "number" && !(r.length === 1 && r[0] >= 1)) { score = h.score; evidence = `${h.score}x the account average over ${h.posts} posts`; }
    if (score !== null) out[f] = { score: Number(score.toFixed(3)), weak: score < weak, evidence };
  }
  return out;
}
// ---------- end of day: plan tomorrow from today's results ----------
// The owner, 2026-12-08: "at the end of everyday plan out tomorrows content with data from the past day". Run after
// sync, collect, snapshot and rank. For each platform, a format scoring under weak_score over its posts in the last
// 36 h (formatHealth, the same test the midday replan uses) is left out of tomorrow's plan, except the formats that
// fill that platform's story slots (the owner's lineups). Then tomorrow is planned as usual (no reposts, spam guard,
// lineups) and social/plans/<date>.md says what today's numbers were and what that changed.
//   node scripts/social/autoposter.mjs nightly [--dry] [--date YYYY-MM-DD]
async function cmdNightly(log, bank, allAds, ranking) {
  const cfg = log.config;
  const weak = cfg.weak_score || 0.7;
  const today = tzParts(new Date()).date;
  const date = args.date || new Date(Date.parse(today + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
  const dry = Boolean(args.dry);
  const avoid = {};
  const notes = {};
  for (const [platform, pc] of Object.entries(cfg.platforms)) {
    if (!pc.enabled) continue;
    const health = formatHealth(log, ranking, platform, allAds, weak);
    const storyFmts = new Set(pc.lineup?.story_formats || ["story-series"]);
    const weakFmts = Object.entries(health).filter(([f, h]) => h.weak && !storyFmts.has(f)).map(([f]) => f);
    avoid[platform] = new Set(weakFmts);
    notes[platform] = { health, left_out: weakFmts, protected: [...storyFmts], per_day: pc.per_day, guard_until: guardOn(pc) ? pc.spam_guard_until : null };
  }
  const results = await cmdPlan(log, bank, allAds, ranking, { date, dry, avoid });
  const fmtOf = (id) => allAds.find((a) => a.id === id)?.format || "?";
  const lines = [`# Plan for ${date}`, "", `Made ${nowIso()} from today's results (${today}, posts from the last 36 h; 1.0x = the account's average).${dry ? " DRY RUN: nothing scheduled." : ""}`, ""];
  for (const [platform, n] of Object.entries(notes)) {
    const picks = results.filter((r) => r.platform === platform && r.video);
    lines.push(`## ${platform}`, "");
    lines.push(`- Posts: ${picks.length} planned (${n.per_day} a day${n.guard_until ? `, spam guard on until ${n.guard_until}` : ""}).`);
    const h = Object.entries(n.health).sort((a, b) => b[1].score - a[1].score).map(([f, x]) => `${f} ${x.score}x${x.weak ? " (weak)" : ""}`);
    lines.push(`- Formats: ${h.length ? h.join(", ") : "no readings yet"}.`);
    lines.push(`- Left out tomorrow: ${n.left_out.length ? n.left_out.map((f) => `${f} (${n.health[f].evidence})`).join("; ") : "nothing"}. Story slots keep ${n.protected.join(", ")}.`);
    for (const r of results.filter((x) => x.platform === platform && (x.short || x.skipped))) lines.push(`- ${r.short || r.skipped}`);
    for (const r of picks) lines.push(`  - ${r.slot || ""} ${r.variant_id || r.video} [${r.format || fmtOf(r.video)}] ${r.bucket || ""}${r.pool ? ` (${r.pool})` : ""}`);
    lines.push("");
  }
  const holds = cfg.hold_ads || [];
  if (holds.length) lines.push("## Held out of every plan", "", ...holds.map((x) => `- ${x.ad}: ${x.why}`), "");
  const rw = runway(log, allAds);
  lines.push("## New ads left (no reposts)", "", ...Object.entries(rw).filter(([, x]) => x.enabled).map(([pl, x]) => `- ${pl}: ${x.fresh_ads} = ${x.days_of_fresh} days at ${x.per_day}/day`), "");
  if (!dry) {
    mkdirSync(path.join(ROOT, "social/plans"), { recursive: true });
    writeFileSync(path.join(ROOT, `social/plans/${date}.md`), lines.join("\n"));
    (log.decisions ||= []).push({ at: nowIso(), kind: "plan", decision: `planned ${date} at the end of ${today}`, why: Object.entries(notes).map(([pl, n]) => `${pl}: ${n.left_out.length ? `left out ${n.left_out.join(", ")}` : "no format left out"}`).join("; ") });
  }
  console.log(lines.join("\n"));
  return results;
}

async function cmdReplan(log, bank, allAds, ranking) {
  const cfg = log.config;
  const dry = Boolean(args.dry);
  const date = tzParts(new Date()).date;
  const weak = cfg.weak_score || 0.7;
  const only = args.platforms ? String(args.platforms).split(",") : null;
  const adById = Object.fromEntries(allAds.map((a) => [a.id, a]));
  const variants = readJson(VARIANTS, { variants: [] }).variants;
  const fmtOf = (p) => p.format || adById[p.video]?.format || "?";
  const opts = { date, dry, platforms: [], refill: {}, slots: {}, avoid: {}, exclude: {}, replan: {}, keySuffix: `-r${Date.now().toString(36)}` };
  const picked = {};
  const summary = [];
  for (const [platform, pc] of Object.entries(cfg.platforms)) {
    if (!pc.enabled || (only && !only.includes(platform))) continue;
    const health = formatHealth(log, ranking, platform, allAds, weak);
    const today = log.posts.filter((p) => p.platform === platform && p.plan_date === date && !DEAD.has(p.status));
    const later = today.filter((p) => p.status === "scheduled" && new Date(p.scheduled_for).getTime() >= Date.now() + 3600000);
    const movable = later.filter((p) => !["queued", "breakout", "story"].includes(p.bucket) && !adById[p.video]?.owner_upload && !String(p.bucket_pool || "").startsWith("new trend ad"));
    const out = [];
    for (const p of movable.filter((x) => health[fmtOf(x)]?.weak).sort((a, b) => health[fmtOf(a)].score - health[fmtOf(b)].score)) {
      if (out.length >= MAX_SWAPS) break;
      out.push({ p, why: `${fmtOf(p)} is weak on ${platform} (${health[fmtOf(p)].evidence}; weak is under ${weak}x)` });
    }
    // the same test the planner uses: under no reposts a breakout this account already had (or one of its family) can't
    // go, so no post is cancelled to make room for it
    const allowedHere = repeatFilter(log, platform, allAds);
    const pushable = (log.breakouts || []).filter((b) => hoursAgo(b.at) < 24 && b.platform !== platform && !(b.pushed || []).includes(platform)).filter((b) => {
      const a = adById[b.ad];
      if (!a || today.some((p) => p.video === a.id) || !allowedHere(a)) return false;
      if (noRepeatsOn(log, platform)) return true;
      return !postedRecently(log, platform, a.id, cfg.repost_cooldown_days) || usableVariants(log, platform, variants, a.id).length > 0;
    });
    if (pushable.length && !out.length) {
      const b = pushable[0];
      const p = movable.filter((x) => ["untested", "experiment"].includes(x.bucket)).sort((x, y) => x.scheduled_for.localeCompare(y.scheduled_for))[0];
      if (p) out.push({ p, why: `making room for breakout ${b.variant_id || b.ad} (${b.score}x the account average on ${b.platform} at ${b.checkpoint})` });
    }
    const weakList = Object.entries(health).filter(([, h]) => h.weak).map(([f, h]) => `${f} ${h.score}x`);
    summary.push({ platform, formats: Object.fromEntries(Object.entries(health).map(([f, h]) => [f, `${h.score}x${h.weak ? " (weak)" : ""}`])), later_posts: later.length, changing: out.map((x) => `${x.p.slot} ${x.p.variant_id || x.p.video} [${fmtOf(x.p)}]: ${x.why}`) });
    if (!out.length) continue;
    out.sort((a, b) => a.p.scheduled_for.localeCompare(b.p.scheduled_for));
    picked[platform] = out;
    opts.platforms.push(platform);
    opts.refill[platform] = out.length;
    opts.slots[platform] = out.map((x) => x.p.slot);
    opts.avoid[platform] = new Set(Object.entries(health).filter(([, h]) => h.weak).map(([f]) => f));
    opts.exclude[platform] = new Set(out.map((x) => x.p.video));
    opts.replan[platform] = out.map((x) => x.why).join("; ");
    if (weakList.length) console.log(`${platform}: weak today: ${weakList.join(", ")}`);
  }
  console.log(JSON.stringify(summary, null, 1));
  if (!opts.platforms.length) {
    console.log("replan: nothing to change (no later post in a weak format and no breakout waiting).");
    (log.decisions ||= []).push({ at: nowIso(), kind: "replan", decision: "midday check: plan kept", why: summary.map((s) => `${s.platform}: ${Object.entries(s.formats).map(([f, v]) => `${f} ${v}`).join(", ") || "no format scores yet"}`).join("; ") });
    return { changed: 0 };
  }
  // the old posts step aside while the new ones are planned (their slots and ads are free), then come back if not replaced
  const before = new Map();
  for (const list of Object.values(picked)) for (const { p } of list) { before.set(p, p.status); p.status = "deleted"; }
  const start = log.posts.length;
  let results;
  try {
    results = await cmdPlan(log, bank, allAds, ranking, opts);
  } finally {
    for (const [p, st] of before) p.status = st;
  }
  if (dry) return { dry: true, results };
  const made = log.posts.slice(start);
  let changed = 0;
  for (const [platform, list] of Object.entries(picked)) {
    const fresh = made.filter((p) => p.platform === platform && p.status === "scheduled").sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));
    for (let i = 0; i < list.length; i++) {
      const { p, why } = list[i];
      const n = fresh[i];
      if (!n) { console.log(`${platform} ${p.slot} ${p.video}: kept (nothing better to put there)`); continue; }
      const err = await cancelPost(p, `replan: ${why}`);
      if (err) {
        // the old post couldn't be cancelled: take the new one back out so nothing posts twice
        const undo = await cancelPost(n, "replan undone: the post it replaced couldn't be cancelled");
        console.log(`${platform} ${p.slot}: Ayrshare refused to cancel ${p.video} (${err}); new post ${undo ? "ALSO STILL SCHEDULED: " + undo : "taken back out"}`);
        continue;
      }
      p.replaced_by = n.ayrshare_id;
      n.replaces = p.ayrshare_id;
      changed++;
      (log.decisions ||= []).push({ at: nowIso(), kind: "replan", platform, decision: `${platform} ${n.slot}: ${p.variant_id || p.video} [${fmtOf(p)}] swapped for ${n.variant_id || n.video} [${fmtOf(n)}]`, why });
      console.log(`${platform} ${n.slot}: ${p.variant_id || p.video} -> ${n.variant_id || n.video} (${why})`);
    }
    // a new post whose old one was kept (cancel refused) is already out; any extra new post would change the count
    for (const n of fresh.slice(list.length)) await cancelPost(n, "replan: more new posts than posts taken out");
  }
  return { changed };
}

// Re-create our scheduled posts whose ad now carries topic tags (Ayrshare can't edit TikTok or Instagram text): the same
// video goes out at the same time with the topic tags and today's first comment; only once the new post is accepted is
// the old one cancelled (if that fails, the new one is removed again, so nothing posts twice).
//   node scripts/social/autoposter.mjs retag [--dry] [--platforms a,b]
async function cmdRetag(log, ads) {
  const only = args.platforms ? String(args.platforms).split(",") : null;
  const out = [];
  for (const p of [...log.posts]) {
    if (p.status !== "scheduled" || !p.ayrshare_id || new Date(p.scheduled_for).getTime() < Date.now() + 20 * 60000) continue;
    if (only && !only.includes(p.platform)) continue;
    const ad = ads.find((a) => a.id === p.video);
    const tags = topicTags(ad, p.platform);
    if (!tags.length || tags.join(" ") === (p.tags || []).join(" ")) continue;
    const oldLine = (p.tags || []).map((t) => "#" + t).join(" ");
    if (!oldLine || !String(p.caption).endsWith(oldLine)) {
      out.push({ platform: p.platform, video: p.video, skipped: "caption doesn't end in its tags" });
      continue;
    }
    const caption = p.caption.slice(0, -oldLine.length) + tags.map((t) => "#" + t).join(" ");
    const body = { post: caption, platforms: [p.platform], mediaUrls: [p.video_url], scheduleDate: p.scheduled_for, idempotencyKey: `unspool-retag-${p.ayrshare_id}`, notes: `autoposter retag ${p.variant_id || p.video}` };
    if (p.platform !== "twitter") body.firstComment = { comment: firstComment(p.platform, ad) };
    if (p.platform === "youtube") body.youTubeOptions = { title: p.title, visibility: "public", shorts: true, madeForKids: false, categoryId: 27, tags, ...aiFlags(ad, "youtube") };
    if (p.platform === "instagram") body.instagramOptions = { shareReelsFeed: true, ...aiFlags(ad, "instagram") };
    if (p.platform === "facebook") body.faceBookOptions = { reels: true, title: p.title, ...aiFlags(ad, "facebook") };
    if (p.platform === "tiktok") body.tikTokOptions = { visibility: "public", ...TIKTOK_DISCLOSURE, ...aiFlags(ad, "tiktok") };
    if (args.dry) {
      out.push({ dry: true, platform: p.platform, video: p.video, at: p.scheduled_for, caption, first_comment: body.firstComment?.comment });
      continue;
    }
    const r = await api("POST", "/post", body, [p.platform]);
    if (!r.id || !(r.status === "scheduled" || r.status === "success")) {
      out.push({ platform: p.platform, video: p.video, error: r.errors || r.message || r, kept: p.ayrshare_id });
      continue;
    }
    const d = await api("DELETE", "/post", { id: p.ayrshare_id }, [p.platform]);
    if (!(d.status === "success" || /deleted/i.test(JSON.stringify(d)))) {
      await api("DELETE", "/post", { id: r.id }, [p.platform]);
      out.push({ platform: p.platform, video: p.video, error: `couldn't cancel the old post: ${JSON.stringify(d).slice(0, 200)}`, kept: p.ayrshare_id });
      continue;
    }
    log.posts.push({ ...p, caption, tags, tag_source: "topic", ayrshare_id: r.id, status: "scheduled", created_at: nowIso(), retag_of: p.ayrshare_id });
    Object.assign(p, { status: "deleted", deleted_at: nowIso(), deleted_why: `re-created with topic tags as ${r.id}` });
    for (const q of log.config.queued_ads || []) for (const [pl, id] of Object.entries(q.done || {})) if (id === p.ayrshare_id) q.done[pl] = r.id;
    out.push({ platform: p.platform, video: p.video, at: p.scheduled_for, old: p.ayrshare_id, new: r.id, tags: tags.join(" ") });
  }
  const done = out.filter((o) => o.new);
  if (done.length) (log.decisions ||= []).push({ at: nowIso(), kind: "tags", decision: `re-created ${done.length} scheduled posts with topic tags`, why: "their ads now carry topic_tags (social/ads.json)" });
  console.log(JSON.stringify(out, null, 1));
}

// Re-create our scheduled posts of one ad with its current file (pinned to the last pushed commit that changed it), e.g.
// after a re-voice. Same caption, tags, time and today's first comment; new post first, then the old one is cancelled.
//   node scripts/social/autoposter.mjs refile --ad <id> [--dry]
async function cmdRefile(log, ads) {
  const ad = ads.find((a) => a.id === args.ad);
  if (!ad) throw new Error(`no ad ${args.ad}`);
  const sha = pushedShaFor(ad.file);
  if (!sha) throw new Error(`${ad.file} is not on the pushed branch`);
  const mediaUrl = `${REPO_RAW}/${sha}/${ad.file}`;
  const out = [];
  for (const p of [...log.posts]) {
    if (p.video !== ad.id || p.variant_id || p.status !== "scheduled" || !p.ayrshare_id || p.video_url === mediaUrl) continue;
    if (new Date(p.scheduled_for).getTime() < Date.now() + 20 * 60000) { out.push({ platform: p.platform, at: p.scheduled_for, skipped: "goes out within 20 minutes" }); continue; }
    const body = { post: p.caption, platforms: [p.platform], mediaUrls: [mediaUrl], scheduleDate: p.scheduled_for, idempotencyKey: `unspool-refile-${p.ayrshare_id}`, notes: `autoposter refile ${ad.id}` };
    if (p.platform !== "twitter") body.firstComment = { comment: firstComment(p.platform, ad) };
    if (p.platform === "youtube") body.youTubeOptions = { title: p.title, visibility: "public", shorts: true, madeForKids: false, categoryId: 27, tags: p.tag_source === "topic" ? p.tags : [...new Set([...(p.tags || []), ...youtubeKeywords(readJson(BANK, null))])].filter((t, i, l) => l.slice(0, i + 1).join(",").length <= 450), ...aiFlags(ad, "youtube") };
    if (p.platform === "instagram") body.instagramOptions = { shareReelsFeed: true, ...aiFlags(ad, "instagram") };
    if (p.platform === "facebook") body.faceBookOptions = { reels: true, title: p.title, ...aiFlags(ad, "facebook") };
    if (p.platform === "tiktok") body.tikTokOptions = { visibility: "public", ...TIKTOK_DISCLOSURE, ...aiFlags(ad, "tiktok") };
    if (args.dry) { out.push({ dry: true, platform: p.platform, at: p.scheduled_for, from: p.video_url, to: mediaUrl }); continue; }
    const check = await api("POST", "/media/urlExists", { mediaUrl }, [p.platform]);
    if (check.status !== "success") throw new Error(`media URL not reachable: ${check.message || check.statusText}`);
    const r = await api("POST", "/post", body, [p.platform]);
    if (!r.id || !(r.status === "scheduled" || r.status === "success")) { out.push({ platform: p.platform, error: r.errors || r.message || r, kept: p.ayrshare_id }); continue; }
    const d = await api("DELETE", "/post", { id: p.ayrshare_id }, [p.platform]);
    if (!(d.status === "success" || /deleted/i.test(JSON.stringify(d)))) {
      await api("DELETE", "/post", { id: r.id }, [p.platform]);
      out.push({ platform: p.platform, error: `couldn't cancel the old post: ${JSON.stringify(d).slice(0, 200)}`, kept: p.ayrshare_id });
      continue;
    }
    log.posts.push({ ...p, video_url: mediaUrl, ayrshare_id: r.id, status: "scheduled", created_at: nowIso(), refile_of: p.ayrshare_id });
    Object.assign(p, { status: "deleted", deleted_at: nowIso(), deleted_why: `re-created with the new file as ${r.id}` });
    for (const q of log.config.queued_ads || []) for (const [pl, id] of Object.entries(q.done || {})) if (id === p.ayrshare_id) q.done[pl] = r.id;
    out.push({ platform: p.platform, at: p.scheduled_for, old: p.ayrshare_id, new: r.id });
  }
  const done = out.filter((o) => o.new);
  if (done.length) (log.decisions ||= []).push({ at: nowIso(), kind: "post", decision: `re-created ${done.length} scheduled ${ad.id} posts with the new file`, why: args.why || "the ad's file changed" });
  console.log(JSON.stringify(out, null, 1));
}

// Scheduled posts of ads that need the AI label (AI-made video or AI voice) but were created without it are re-created
// with it at the same time, caption, file and first comment, on every platform; Instagram's and TikTok's label can't be
// added after a post is live.
//   node scripts/social/autoposter.mjs relabel [--dry]
function labelOpts(p, ad, label) {
  const f = (pl) => (label ? aiFlags(ad, pl) : {});
  if (p.platform === "youtube") return { youTubeOptions: { title: p.title, visibility: "public", shorts: true, madeForKids: false, categoryId: 27, ...(p.tags?.length ? { tags: p.tags } : {}), ...f("youtube") } };
  if (p.platform === "instagram") return { instagramOptions: { shareReelsFeed: true, ...f("instagram") } };
  if (p.platform === "facebook") return { faceBookOptions: { reels: true, title: p.title, ...f("facebook") } };
  if (p.platform === "tiktok") return { tikTokOptions: { visibility: "public", ...TIKTOK_DISCLOSURE, ...f("tiktok") } };
  return {};
}
async function cmdRelabel(log, ads) {
  const out = [];
  for (const p of [...log.posts]) {
    if (p.status !== "scheduled" || !p.ayrshare_id || !["instagram", "facebook", "tiktok", "youtube"].includes(p.platform)) continue;
    const ad = ads.find((a) => a.id === p.video);
    if (!needsAiLabel(ad) || labelWasSent(ad, p.platform, p.created_at)) continue;
    if (new Date(p.scheduled_for).getTime() < Date.now() + 20 * 60000) { out.push({ platform: p.platform, video: p.video, at: p.scheduled_for, skipped: "goes out within 20 minutes" }); continue; }
    const opts = (label) => labelOpts(p, ad, label);
    const body = (label) => ({ post: p.caption, platforms: [p.platform], mediaUrls: [p.video_url], scheduleDate: p.scheduled_for, idempotencyKey: `unspool-relabel-v3-${p.ayrshare_id}${label ? "" : "-plain"}`, notes: `autoposter relabel ${p.variant_id || p.video}`, firstComment: { comment: firstComment(p.platform, ad) }, ...opts(label) });
    if (args.dry) { out.push({ dry: true, platform: p.platform, video: p.video, at: p.scheduled_for, why: ad.ai_generated ? "AI-made video" : "AI voice", options: opts(true) }); continue; }
    // Ayrshare refuses an identical post while the old one is still scheduled (code 137, duplicate content), so the
    // old one is cancelled first; if the labelled copy is then refused, the original goes back without the label.
    const d = await api("DELETE", "/post", { id: p.ayrshare_id }, [p.platform]);
    if (!(d.status === "success" || /deleted/i.test(JSON.stringify(d)))) { out.push({ platform: p.platform, video: p.video, error: `couldn't cancel the old post: ${JSON.stringify(d).slice(0, 200)}`, kept: p.ayrshare_id }); continue; }
    const ok = (r) => r.id && (r.status === "scheduled" || r.status === "success");
    let r = await api("POST", "/post", body(true), [p.platform]);
    let refused = null;
    if (!ok(r)) {
      refused = JSON.stringify(r.errors || r.message || r).slice(0, 300);
      r = await api("POST", "/post", body(false), [p.platform]);
      if (!ok(r)) {
        Object.assign(p, { status: "deleted", deleted_at: nowIso(), deleted_why: `relabel: the labelled copy was refused (${refused}) and so was the original (${JSON.stringify(r.errors || r.message || r).slice(0, 200)})` });
        for (const q of log.config.queued_ads || []) for (const [pl, id] of Object.entries(q.done || {})) if (id === p.ayrshare_id) delete q.done[pl];
        out.push({ platform: p.platform, video: p.video, error: refused, lost: p.ayrshare_id });
        continue;
      }
    }
    log.posts.push({ ...p, ayrshare_id: r.id, status: "scheduled", created_at: nowIso(), relabel_of: p.ayrshare_id, ...(refused ? { ai_label_refused: refused } : {}) });
    Object.assign(p, { status: "deleted", deleted_at: nowIso(), deleted_why: refused ? `relabel: the labelled copy was refused, re-created unlabelled as ${r.id}` : `re-created with the AI label as ${r.id}` });
    for (const q of log.config.queued_ads || []) for (const [pl, id] of Object.entries(q.done || {})) if (id === p.ayrshare_id) q.done[pl] = r.id;
    out.push({ platform: p.platform, video: p.video, at: p.scheduled_for, old: p.ayrshare_id, new: r.id, labelled: !refused, ...(refused ? { refused } : {}) });
  }
  const done = out.filter((o) => o.new && o.labelled);
  if (done.length) (log.decisions ||= []).push({ at: nowIso(), kind: "post", decision: `re-created ${done.length} scheduled post(s) with the AI label: ${done.map((o) => `${o.video} on ${o.platform}`).join(", ")}`, why: "ads with an AI-made video or an AI voice carry each platform's AI label (owner rules, 2026-12-07 and 2026-12-08 'label voices'); Instagram's and TikTok's can't be added after a post is live" });
  console.log(JSON.stringify(out, null, 1));
}

// ---------- main ----------
async function main() {
  const log = readJson(LOG, defaultLog());
  const bank = readJson(BANK, null);
  const ads = readJson(ADS, { ads: [] }).ads;
  for (const [pl, pc] of Object.entries(log.config.platforms)) {
    let n = bankTags(bank, pc.tag_source).length;
    if (!n && pl === "twitter") n = bankTags(bank, "instagram").length;
    poolSize[pl] = n;
  }
  // config.platforms.<p>.temp_window {until, quote, after: {quiet_hours, default_slots}}: an owner-set posting
  // window for a few days (owner 2026-12-19: "for the next two weeks do 12 pm - 3 am ET"). The day after
  // `until` (ET), the `after` settings come back by themselves and the window is logged as ended.
  const today = tzParts(new Date()).date;
  for (const [pl, pc] of Object.entries(log.config.platforms)) {
    const tw = pc.temp_window;
    if (!tw?.until || today <= tw.until) continue;
    Object.assign(pc, tw.after || {});
    (pc.temp_window_ended ||= []).push({ ...tw, ended_at: nowIso() });
    delete pc.temp_window;
    (log.decisions ||= []).push({ at: nowIso(), kind: "slots", decision: `${pl}: the owner's temporary posting window ended (${tw.until}); back to ${JSON.stringify(tw.after)}`, why: tw.quote });
  }
  const run = { at: nowIso(), command: cmd };
  switch (cmd) {
    case "status": {
      const s = await cmdStatus(log, bank);
      const li = log.config.platforms.linkedin;
      if (li?.auto_enable_when_linked) {
        if (s.linkedin && !li.enabled) {
          li.enabled = true;
          li.disabled_reason = "";
          (log.decisions ||= []).push({ at: nowIso(), kind: "platform", decision: "LinkedIn on (1 a day)", why: "LinkedIn now shows as linked in Ayrshare" });
          console.log("LinkedIn is linked: enabled at 1 a day.");
        } else if (!s.linkedin && li.enabled) {
          li.enabled = false;
          li.disabled_reason = "LinkedIn is no longer linked in Ayrshare.";
        }
      }
      const tw = log.config.platforms.twitter;
      if (s.xOff) {
        // The owner turned X off: never switch it back on automatically.
        tw.enabled = false;
        tw.disabled_reason = "Turned off by the owner (no X API credits). Only the owner turns it back on.";
      } else if (s.xOk && !tw.enabled) {
        tw.enabled = true;
        tw.disabled_reason = "";
        console.log("X works now: enabled.");
      } else if (!s.xOk) {
        tw.enabled = false;
        tw.disabled_reason = `X check failed: ${s.xs.code} ${s.xs.message}`;
      }
      break;
    }
    case "plan": run.result = await cmdPlan(log, bank, ads, readJson(RANKING, null)); break;
    case "sync": await cmdSync(log); break;
    case "cancel": await cmdCancel(log); break;
    case "replan": run.result = await cmdReplan(log, bank, ads, readJson(RANKING, null)); if (args.dry) return; break;
    case "nightly": run.result = await cmdNightly(log, bank, ads, readJson(RANKING, null)); if (args.dry) return; break;
    case "retag": await cmdRetag(log, ads); if (args.dry) return; break;
    case "refile": await cmdRefile(log, ads); if (args.dry) return; break;
    case "relabel": await cmdRelabel(log, ads); if (args.dry) return; break;
    case "collect": await cmdCollect(log); break;
    case "snapshot": await cmdSnapshot(log); break;
    case "comments": await cmdComments(log, ads); return; // read-only
    case "backfill": await cmdBackfill(log, ads); break;
    case "rank": cmdRank(log, ads); break;
    case "runway": console.log(JSON.stringify(runway(log, ads), null, 1)); return;
    case "daily": {
      const rep = cmdDaily(log, ads);
      if (args.send) {
        run.sent = await sendReport(rep);
        (log.decisions ||= []).push({ at: nowIso(), kind: "report", decision: run.sent ? "daily report emailed to the owner" : "daily report email failed", why: "owner (2026-12-07): report what worked, what didn't and how many posted every day" });
      }
      break;
    }
    case "reply": await cmdReply(log); break;
    case "ignore": cmdMark(log, "ignored"); break;
    case "escalate": cmdMark(log, "escalated"); break;
    case "approval-email": {
      const batch = Number(args.batch || 1);
      const rep = approvalEmail(batch);
      console.log(rep.text);
      console.log("written to", path.relative(ROOT, rep.file));
      if (args.send) {
        const ok = await sendReport(rep);
        const tj = readJson(TREND_ADS, { ads: [] });
        for (const t of tj.ads.filter((x) => x.batch === batch)) if (ok) { t.emailed_at = nowIso(); t.status = "waiting for approval"; }
        writeJson(TREND_ADS, tj);
        (log.decisions ||= []).push({ at: nowIso(), kind: "trend-ads", decision: ok ? `batch ${batch} emailed to the owner for approval: ${rep.list.map((t) => t.ad).join(", ")}` : `batch ${batch} approval email failed`, why: "owner rule: the first batch of new trend ads is emailed and posts only after the owner replies approve" });
      }
      break;
    }
    case "report": {
      const rep = cmdReport(log);
      console.log(rep.text);
      console.log("written to", path.relative(ROOT, rep.file));
      if (args.send) run.sent = await sendReport(rep);
      break;
    }
    default:
      console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 28).join("\n"));
      return;
  }
  if (cmd !== "plan" || !args.dry) {
    log.runs.push({ at: run.at, command: cmd });
    log.runs = log.runs.slice(-200);
    writeJson(LOG, log);
    writeWidget(log);
  }
}

// social/widget.json: the owner's iPhone Home Screen widget (2026-12-15: "replace it with how many things have been posted").
// Public and read-only (served from GitHub raw), so it holds counts and times only: no views, ids, links or keys.
// Rewritten every time a command saves the log (sync runs at least every 2 hours).
const WIDGET = path.join(ROOT, "social/widget.json");
function writeWidget(log) {
  const dayEt = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  const now = Date.now();
  const today = dayEt(new Date(now).toISOString());
  const weekAgo = now - 7 * 864e5;
  const names = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", facebook: "Facebook" };
  const when = (p) => p.posted_at || p.scheduled_for;
  const platforms = {};
  for (const [k, name] of Object.entries(names)) {
    const posts = (log.posts || []).filter((p) => p.platform === k && when(p));
    const live = posts.filter((p) => p.status === "posted");
    const upcoming = posts.filter((p) => p.status === "scheduled" && Date.parse(p.scheduled_for) > now).map((p) => p.scheduled_for).sort();
    const lastLive = live.map(when).sort().pop() || null;
    platforms[k] = {
      name,
      today: live.filter((p) => dayEt(when(p)) === today).length,
      scheduled_today: upcoming.filter((t) => dayEt(t) === today).length,
      last_7_days: live.filter((p) => Date.parse(when(p)) >= weekAgo).length,
      all_time: live.length,
      last_post_at: lastLive,
      next_post_at: upcoming[0] || null,
    };
  }
  const sum = (f) => Object.values(platforms).reduce((n, p) => n + p[f], 0);
  writeJson(WIDGET, {
    updated_at: new Date(now).toISOString(),
    date_et: today,
    note: "Posts that went live (Ayrshare status posted), by platform. today and date_et use New York time. Refreshed every time the autoposter syncs (at least every 2 hours).",
    totals: { today: sum("today"), scheduled_today: sum("scheduled_today"), last_7_days: sum("last_7_days"), all_time: sum("all_time") },
    platforms,
  });
}

main().catch((e) => {
  console.error(e.stack || String(e));
  process.exit(1);
});
