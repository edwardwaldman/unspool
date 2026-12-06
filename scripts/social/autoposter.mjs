#!/usr/bin/env node
// Unspool social autoposter: schedules our own ads through Ayrshare, tests one variable per post,
// scores every post 48 h later against the account's own average, and reads/answers comments.
//
//   node scripts/social/autoposter.mjs <command> [--flags]
//
//   status                 linked accounts, X credits, tag-bank age, what's scheduled
//   plan [--date D] [--dry] [--platforms a,b]
//                          pick today's videos and schedule them (default: today, America/New_York)
//   sync                   update scheduled posts with their live status, ids and URLs
//   collect                pull analytics for posts >= 48 h old, score them, update winners
//   snapshot               save today's follower/view totals per platform (for the weekly report)
//   backfill               analytics for every post on each account (hand posts too), matched to an ad
//   rank                   rank every usable ad against each account's average -> social/ad-ranking.json
//   comments [--days N]    list new comments on our posts that still need an answer (JSON)
//   reply --platform P --comment-id C --text T [--video-id V] [--post-id ID]
//   ignore --platform P --comment-id C --reason R
//   escalate --platform P --comment-id C --reason R [--text T]
//   report [--send --to EMAIL]   weekly report (writes social/reports/<date>.html; --send emails it via Resend)
//
// Auth: the Ayrshare key (Authorization) is added by the network proxy. X needs two more headers on
// every X request: they're read from AYRSHARE_X_API_KEY / AYRSHARE_X_API_SECRET when set. Nothing
// secret is written to disk. State lives in social/log.json, tags in social/tag-bank.json.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
const API = "https://api.ayrshare.com/api";
const TZ = "America/New_York";
const REPO_RAW = "https://raw.githubusercontent.com/edwardwaldman/unspool";
const SITE = "https://unspool.cc";
const PRODUCT_LINE =
  "Unspool turns your notes, PDFs, slides or a typed topic into short study reels with a voiceover, captions and a quiz.";
const BENEFIT_HOOK = "study it in reels, not pages 📚";
const FIRST_COMMENT = "try it free at unspool.cc 📚";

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
function pickTags(bank, platform, cfg, setting) {
  const source = cfg.platforms[platform].tag_source;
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
    .replace(/\s*unspool\.cc \(link in bio\)\.?/i, "")
    .trim();
}

function buildPost(ad, platform, setting, tags) {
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
    else if (platform === "facebook" || platform === "youtube" || platform === "twitter")
      lines.push(`Turn your notes into study reels: ${SITE}`);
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
function postedRecently(log, platform, adId, days) {
  const manual = log.manual_history.exclusions.some(
    (e) => e.ad === adId && (e.platforms.includes(platform) || e.platforms.includes("all")) && daysAgo(e.posted) < days,
  );
  const ours = log.posts.some(
    (p) => p.platform === platform && p.video === adId && p.status !== "error" && daysAgo(p.scheduled_for) < days,
  );
  return manual || ours;
}
function familyRecently(log, platform, family, ads, days) {
  return log.posts.some((p) => {
    if (p.platform !== platform || p.status === "error" || daysAgo(p.scheduled_for) >= days) return false;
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

// Planner mix (config.planner_mix): ~60% top-third ads, ~25% untested ads, ~15% experiments. Top ads that haven't
// run on this platform yet go first, so a winner on one platform gets tried on the others.
function chooseMix(log, ads, platform, n, rand, taken, ranking) {
  const cfg = log.config;
  const mixCfg = cfg.planner_mix;
  const info = Object.fromEntries((ranking?.tested || []).map((r) => [r.ad, r]));
  const onPlatform = (id) => log.posts.some((p) => p.platform === platform && p.video === id) || (log.history_posts || []).some((h) => h.platform === platform && h.ad === id);
  const available = (a) => a.eligible && !taken.has(a.id) && info[a.id]?.tier !== "retired" &&
    !postedRecently(log, platform, a.id, cfg.repost_cooldown_days) && !familyRecently(log, platform, a.family, ads, cfg.family_cooldown_days);
  const byScore = (x, y) => (info[y.id]?.score ?? 0) - (info[x.id]?.score ?? 0) + (rand() - 0.5) * 0.02;
  const pools = {
    top: () => ads.filter((a) => available(a) && info[a.id]?.tier === "top").sort((x, y) => Number(onPlatform(x.id)) - Number(onPlatform(y.id)) || byScore(x, y)),
    untested: () => ads.filter((a) => available(a) && !info[a.id]).sort((x, y) => Number(onPlatform(x.id)) - Number(onPlatform(y.id)) || rand() - 0.5),
    middle: () => ads.filter((a) => available(a) && info[a.id]?.tier === "middle").sort(byScore),
    tested: () => ads.filter((a) => available(a) && info[a.id]).sort(byScore),
  };
  const out = [];
  const fams = new Set();
  for (let i = 0; i < n; i++) {
    const r = rand();
    const bucket = r < mixCfg.top ? "top" : r < mixCfg.top + mixCfg.untested ? "untested" : "experiment";
    // experiments run on already-tested ads where possible, so the changed variable is the only big difference
    // a top slot never falls back to a bottom-third ad: while top ads sit out their 30 days it takes middle, then untested
    const order = bucket === "top" ? ["top", "middle", "untested"] : bucket === "untested" ? ["untested", "middle", "tested"] : ["tested", "untested"];
    let pick = null;
    let from = null;
    for (const pool of order) {
      pick = pools[pool]().find((a) => !fams.has(a.family) && !out.some((o) => o.ad.id === a.id));
      if (pick) { from = pool; break; }
    }
    if (!pick) break;
    fams.add(pick.family);
    taken.add(pick.id);
    out.push({ ad: pick, bucket, pool: from });
  }
  return out;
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
    const trials = log.posts.filter((p) => p.platform === platform && p.variable_tested === q.variable && String(p.variant) === String(q.value) && p.status !== "error").length;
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
  console.log(JSON.stringify({ active: u.activeSocialAccounts, accounts, x_check: xOff ? "off (owner)" : xs ? `${xs.code}: ${xs.message}` : "ok", tag_bank_age_days: bankAge, scheduled: upcoming, auth_problem: u.auth_problem }, null, 1));
  return { xOk: !xOff && !xs, xs, xOff };
}

async function cmdPlan(log, bank, ads, ranking) {
  const cfg = log.config;
  const date = args.date || tzParts(new Date()).date;
  const only = args.platforms ? String(args.platforms).split(",") : null;
  if (!bank || !bank.platforms) throw new Error("social/tag-bank.json is missing: build the tag bank first (no made-up tags).");
  const results = [];
  for (const [platform, pc] of Object.entries(cfg.platforms)) {
    if (only && !only.includes(platform)) continue;
    if (!pc.enabled) {
      results.push({ platform, skipped: pc.disabled_reason || "disabled" });
      continue;
    }
    const already = log.posts.filter((p) => p.platform === platform && p.plan_date === date && p.status !== "error");
    const need = pc.per_day - already.length;
    if (need <= 0) {
      results.push({ platform, skipped: "already planned for " + date });
      continue;
    }
    const rand = rng(`${date}:${platform}`);
    const taken = new Set(already.map((p) => p.video));
    const useMix = cfg.planner_mix?.enabled;
    const picks = useMix
      ? chooseMix(log, ads, platform, need, rand, taken, ranking)
      : chooseVideos(log, ads, platform, need, rand, taken).map((ad) => ({ ad, bucket: null, pool: null }));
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
      // explore phase: every other post is an experiment; afterwards ~1 in 4
      const isExp = useMix ? picks[i].bucket === "experiment" : exploring ? totalSoFar % 2 === 1 : rand() < cfg.experiment_share_after_explore;
      const setting = { ...champ, slot: pc.default_slots[idx % pc.default_slots.length] };
      let variable = "none";
      let variant = null;
      if (isExp) {
        const e = pickExperiment(log, platform, rand, usedToday);
        if (e) {
          variable = e.v;
          variant = e.val;
          setting[e.v] = e.val;
          usedToday.add(`${e.v}=${e.val}`);
        }
      }
      // keep two posts on one platform apart in time
      if (slotsUsed.has(setting.slot)) setting.slot = cfg.slots.find((s) => !slotsUsed.has(s)) || setting.slot;
      slotsUsed.add(setting.slot);
      let when = zonedToUtc(date, setting.slot);
      if (when.getTime() < Date.now() + 15 * 60000) {
        results.push({ platform, video: ad.id, skipped: `slot ${setting.slot} already passed on ${date}` });
        continue;
      }
      const { tags, source } = pickTags(bank, platform, cfg, setting);
      if (!tags.length) {
        results.push({ platform, skipped: `no bank tags for ${source}` });
        continue;
      }
      const { text, title } = buildPost(ad, platform, setting, tags);
      // pin the media to the last pushed commit that has this file (so the URL never changes or 404s)
      const sha = pushedShaFor(ad.file);
      if (!sha) {
        results.push({ platform, video: ad.id, skipped: "file not on the pushed branch" });
        continue;
      }
      const mediaUrl = `${REPO_RAW}/${sha}/${ad.file}`;
      const body = {
        post: text,
        platforms: [platform],
        mediaUrls: [mediaUrl],
        scheduleDate: when.toISOString().replace(/\.\d{3}Z$/, "Z"),
        idempotencyKey: `unspool-${date}-${platform}-${idx}`,
        notes: `autoposter ${ad.id} ${variable}=${variant ?? "-"}`,
      };
      if (platform !== "twitter") body.firstComment = { comment: FIRST_COMMENT };
      if (platform === "youtube") {
        const ytTags = [...new Set([...tags, ...youtubeKeywords(bank)])];
        while (ytTags.join(",").length > 450) ytTags.pop(); // YouTube allows 500 characters of tags
        body.youTubeOptions = { title, visibility: "public", shorts: true, madeForKids: false, categoryId: 27, tags: ytTags };
      }
      if (platform === "instagram") body.instagramOptions = { shareReelsFeed: true };
      if (platform === "facebook") body.faceBookOptions = { reels: true, title };
      if (platform === "tiktok") body.tikTokOptions = { visibility: "public" };
      const entry = {
        plan_date: date,
        platform,
        slot: setting.slot,
        scheduled_for: body.scheduleDate,
        video: ad.id,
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
        status: "planned",
      };
      if (args.dry) {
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
      results.push({ platform, video: ad.id, slot: setting.slot, status: entry.status, id: entry.ayrshare_id, test: `${variable}=${variant ?? "-"}`, error: entry.error });
    }
  }
  console.log(JSON.stringify(results, null, 1));
  return results;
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

// Baseline = the account's own average. Until we have 5 scored autoposter posts on a platform it uses every
// earlier post on that account (lifetime numbers, from `backfill`), after that only our 48 h numbers.
async function baselineFor(log, platform) {
  const ours = log.posts.filter((p) => p.platform === platform && p.stats48h);
  if (ours.length >= 5) {
    return { source: `our last ${Math.min(ours.length, 30)} scored posts (48 h stats)`, avg: averageMetrics(ours.slice(-30).map((p) => p.stats48h)) };
  }
  const hist = (log.history_posts || []).filter((h) => h.platform === platform && h.metrics);
  return { source: `account history: ${hist.length} earlier posts (lifetime numbers) + ${ours.length} scored`, avg: averageMetrics([...hist.map((h) => h.metrics), ...ours.map((p) => p.stats48h)]) };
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
  const out = [];
  const keep = [];
  for (const platform of ["tiktok", "instagram", "youtube", "facebook", "twitter"]) {
    if (!log.config.platforms[platform].enabled) continue;
    const h = await api("GET", `/history/${platform}?limit=100`, null, [platform]);
    for (const post of h.posts || []) {
      if (ours.has(post.id)) continue;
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
    if (!posts.length) return { ad: a.id, title: a.title, status: "untested", n: 0, platforms: [] };
    const score = posts.reduce((x, y) => x + y.score, 0) / posts.length;
    const sumOf = (k) => posts.reduce((x, y) => x + (y.metrics[k] || 0), 0);
    return {
      ad: a.id, title: a.title, status: "tested", score: Number(score.toFixed(3)), n: posts.length,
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
    // retire only on real evidence: 2+ posts on 2+ platforms, every one under 0.6x that account's average
    if (r.n >= 2 && r.platforms.length >= 2 && r.posts.every((x) => x.score < 0.6)) r.tier = "retired";
  });
  return { generated_at: nowIso(), baseline: "each account's own average across all its posts", baselines: base, tested, untested: ranked.filter((r) => r.status === "untested").map((r) => r.ad) };
}
function cmdRank(log, ads) {
  const rk = computeRanking(log, ads);
  writeJson(RANKING, rk);
  log.ranking_summary = { at: rk.generated_at, tested: rk.tested.length, untested: rk.untested.length, top: rk.tested.filter((r) => r.tier === "top").map((r) => r.ad), retired: rk.tested.filter((r) => r.tier === "retired").map((r) => r.ad) };
  const line = (r) => `${String(r.rank).padStart(2)}. ${r.ad.padEnd(28)} score ${r.score.toFixed(2)} | ${r.n} post(s) on ${r.platforms.join("+")} | views ${r.views}, likes ${r.likes}, comments ${r.comments}, shares ${r.shares}, saves ${r.saves}, follows ${r.follows} | ${r.tier}`;
  console.log(`Tested ads: ${rk.tested.length}  Untested: ${rk.untested.length}`);
  console.log(rk.tested.map(line).join("\n"));
  return rk;
}

async function cmdSync(log) {
  const out = [];
  for (const p of log.posts.filter((x) => x.ayrshare_id && ["scheduled", "pending", "processing"].includes(x.status))) {
    if (new Date(p.scheduled_for).getTime() > Date.now()) continue;
    const h = await api("GET", `/history/${p.ayrshare_id}`, null, [p.platform]);
    const pi = (h.postIds || []).find((x) => x.platform === p.platform) || {};
    if (h.status === "success" || pi.status === "success") {
      p.status = "posted";
      p.posted_at = p.posted_at || h.publishDate || p.scheduled_for;
      p.social_id = pi.id || p.social_id || null;
      p.url = pi.postUrl || p.url || null;
    } else if (h.status === "error") {
      p.status = "error";
      p.error = h.errors || pi;
    } else {
      p.status = h.status || p.status;
    }
    out.push({ platform: p.platform, video: p.video, status: p.status, url: p.url, error: p.status === "error" ? p.error : undefined });
  }
  console.log(JSON.stringify(out, null, 1));
}

async function cmdCollect(log) {
  const cfg = log.config;
  const out = [];
  const baselines = {};
  for (const p of log.posts.filter((x) => x.status === "posted" && !x.stats48h && hoursAgo(x.posted_at) >= cfg.score_after_hours)) {
    const r = await api("POST", "/analytics/post", { id: p.ayrshare_id, platforms: [p.platform] }, [p.platform]);
    const node = r[p.platform];
    if (!node || node.status === "error") {
      p.analytics_error = node?.message || r.message || "no analytics";
      out.push({ platform: p.platform, video: p.video, error: p.analytics_error });
      continue;
    }
    const m = metricsFor(p.platform, node.analytics || node);
    baselines[p.platform] = baselines[p.platform] || (await baselineFor(log, p.platform));
    const b = baselines[p.platform];
    const s = scoreAgainst(m, b.avg);
    p.stats48h = m;
    p.stats_age_hours = Number(hoursAgo(p.posted_at).toFixed(1));
    p.not_measured = Object.keys(WEIGHTS).filter((k) => typeof m[k] !== "number");
    p.score = s.score;
    p.score_ratios = s.ratios;
    p.baseline = { source: b.source, avg: Object.fromEntries(Object.entries(b.avg).map(([k, v]) => [k, Number(v.toFixed(2))])) };
    p.scored_at = nowIso();
    out.push({ platform: p.platform, video: p.video, test: `${p.variable_tested}=${p.variant ?? "-"}`, score: p.score, stats: p.stats48h, not_measured: p.not_measured });
  }
  const changes = updateWinners(log);
  console.log(JSON.stringify({ scored: out, winner_changes: changes }, null, 1));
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
    if (ranked.length >= pc.per_day) {
      const best = ranked.slice(0, pc.per_day).map((r) => r[0]).sort();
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
  log.snapshots[date] = snap;
  console.log(JSON.stringify({ date, snap }, null, 1));
}

// Our own handles, so we never reply to ourselves.
const OWN = ["unspoolcc", "unspoolccads", "@unspoolcc", "unspool", "unspool.cc"];
async function cmdComments(log) {
  const days = Number(args.days || 14);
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
        });
      }
      for (const rp of c.replies || []) walk(rp, id);
    };
    for (const c of list) walk(c, null);
  }
  fresh.sort((a, b) => String(b.created).localeCompare(String(a.created)));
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
  const week = log.posts.filter((p) => inRange(p, start, end) && p.status !== "error");
  const prev = log.posts.filter((p) => inRange(p, prevStart, start) && p.status !== "error");
  const failed = log.posts.filter((p) => inRange(p, start, end) && p.status === "error");
  const snapDates = Object.keys(log.snapshots).sort();
  const latest = log.snapshots[snapDates[snapDates.length - 1]] || {};
  const weekAgoKey = snapDates.filter((d) => d <= tzParts(start).date).pop();
  const weekAgo = weekAgoKey ? log.snapshots[weekAgoKey] : null;
  const rows = Object.keys(log.config.platforms).map((pl) => {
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
  const scored = log.posts.filter((p) => typeof p.score === "number" && p.scored_at && new Date(p.scored_at) >= start);
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const why = (p) => {
    const r = Object.entries(p.score_ratios || {}).map(([k, v]) => `${k} ${v}x avg`).join(", ");
    return `${p.platform} · ${p.video} · tested ${p.variable_tested}=${p.variant ?? "champion"} · score ${p.score} (${r || "no ratios"})${p.url ? ` · ${p.url}` : ""}`;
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
  for (const [pl, c] of Object.entries(log.config.platforms)) if (!c.enabled) needs.push(`${pl} is off: ${c.disabled_reason || "disabled"}`);
  if (readJson(BANK, {}).platforms?.instagram?.status !== "ok")
    needs.push("Instagram hashtag search fails (Ayrshare code 380) because Instagram is linked with Instagram Login. Fix: link the Unspool Facebook Page to @unspoolcc (Page > Settings > Linked accounts), turn Instagram Login off in Ayrshare (Social Accounts > gear on the Instagram card), then unlink and relink Instagram.");
  for (const p of failed) needs.push(`Failed post ${p.platform} ${p.video}: ${JSON.stringify(p.error).slice(0, 200)}`);
  const bankAge = readJson(BANK, {}).checked_on;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const rk = readJson(RANKING, null);
  const rline = (r) => `${r.rank}. ${r.ad}: score ${r.score.toFixed(2)} (${r.n} post${r.n > 1 ? "s" : ""} on ${r.platforms.join("+")}; views ${r.views}, likes ${r.likes}, comments ${r.comments}, shares ${r.shares}, saves ${r.saves}, follows ${r.follows})`;
  // with fewer than 20 tested ads, split them in half so no ad shows in both lists
  const half = rk ? Math.min(10, Math.ceil(rk.tested.length / 2)) : 0;
  const rankTop = rk ? rk.tested.slice(0, half).map(rline) : [];
  const rankBottom = rk ? rk.tested.slice(Math.max(half, rk.tested.length - 10)).reverse().map(rline) : [];
  const retired = rk ? rk.tested.filter((r) => r.tier === "retired").map((r) => r.ad) : [];
  const metricNames = ["views", "watch", "likes", "comments", "shares", "saves", "follows", "follower_history"];
  const measuredTable = `<table border="1" cellpadding="5" style="border-collapse:collapse;font-size:12px"><tr><th>Metric</th>${Object.keys(MEASURED).map((p) => `<th>${p}</th>`).join("")}</tr>${metricNames.map((m) => `<tr><td>${m}</td>${Object.keys(MEASURED).map((p) => `<td>${esc(MEASURED[p][m])}</td>`).join("")}</tr>`).join("")}<tr><td><b>what would fix the gaps</b></td>${Object.keys(MEASURED).map((p) => `<td>${esc(MEASURED_FIX[p])}</td>`).join("")}</tr></table>`;
  const bankNow = readJson(BANK, {});
  const tagLines = ["tiktok", "youtube", "instagram"].map((pl) => {
    const b = bankNow.platforms?.[pl];
    if (!b) return `${pl}: no tags`;
    const posting = (b.tags || []).filter((t) => t.use_in_posts !== false).map((t) => "#" + t.tag);
    const how = pl === "instagram" ? "small list kept as is: Instagram hashtag search fails until Instagram is relinked through the Facebook Page, and no tags are guessed" : `${b.source || "organic sample + tag volumes, see social/tag-research/"}, checked ${b.checked_on || bankNow.checked_on || "?"}`;
    return `${pl} (${posting.length} posting tags; ${how}): ${posting.slice(0, 8).join(" ")}`;
  });
  const posted = week.map((p) => `${p.scheduled_for.slice(0, 16).replace("T", " ")} UTC · ${p.platform} · ${p.video} · ${p.status}${p.url ? " · " + p.url : ""}`);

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
<p>Planner: ${log.config.planner_mix?.enabled ? `on, ~${Math.round(log.config.planner_mix.top * 100)}% top-third ads, ~${Math.round(log.config.planner_mix.untested * 100)}% untested, ~${Math.round(log.config.planner_mix.experiment * 100)}% experiments; no ad repeats on a platform within ${log.config.repost_cooldown_days} days` : "mix off (older rule)"}.</p>
<h3>Measured vs not measured (through Ayrshare)</h3>${measuredTable}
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
  const run = { at: nowIso(), command: cmd };
  switch (cmd) {
    case "status": {
      const s = await cmdStatus(log, bank);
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
    case "collect": await cmdCollect(log); break;
    case "snapshot": await cmdSnapshot(log); break;
    case "comments": await cmdComments(log); return; // read-only
    case "backfill": await cmdBackfill(log, ads); break;
    case "rank": cmdRank(log, ads); break;
    case "reply": await cmdReply(log); break;
    case "ignore": cmdMark(log, "ignored"); break;
    case "escalate": cmdMark(log, "escalated"); break;
    case "report": {
      const rep = cmdReport(log);
      console.log(rep.text);
      console.log("written to", path.relative(ROOT, rep.file));
      if (args.send) run.sent = await sendReport(rep);
      break;
    }
    default:
      console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 22).join("\n"));
      return;
  }
  if (cmd !== "plan" || !args.dry) {
    log.runs.push({ at: run.at, command: cmd });
    log.runs = log.runs.slice(-200);
    writeJson(LOG, log);
  }
}

main().catch((e) => {
  console.error(e.stack || String(e));
  process.exit(1);
});
