// Checks the January 2027 exam-season pack as it sits in the repo: the 20 reel files, their QA results and the
// posting plan written by exam-season-posts.mjs. Reads files only; nothing is rendered, posted or queued.
//
//   node --test scripts/social/exam-season.test.mjs
//
// Run it after `node scripts/social/exam-season.mjs` and `node scripts/social/exam-season-posts.mjs`.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "social/exam-season");
const plan = JSON.parse(readFileSync(path.join(DIR, "posts.json"), "utf8"));
const qa = JSON.parse(readFileSync(path.join(DIR, "qa.json"), "utf8"));
const md = readFileSync(path.join(DIR, "POSTS.md"), "utf8");
const FFPROBE = process.env.FFPROBE || "ffprobe";

const THEMES = ["UK January mocks", "GCSE/A-level revision", "US midterms and finals", "AP prep starting"];
const FORMATS = ["bar", "snap", "tip", "quiz"];
const PLATFORMS = ["tiktok", "instagram", "youtube", "facebook"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const label = (d) => `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;

test("20 reels: five per theme and five per format, none queued", () => {
  assert.equal(plan.status, "not_queued");
  assert.equal(plan.campaign, "exam_jan27");
  assert.equal(plan.reels.length, 20);
  assert.equal(new Set(plan.reels.map((r) => r.slug)).size, 20);
  for (const t of THEMES) assert.equal(plan.reels.filter((r) => r.theme === t).length, 5, t);
  for (const f of FORMATS) assert.equal(plan.reels.filter((r) => r.format === f).length, 5, f);
  for (const r of plan.reels) {
    assert.equal(r.status, "not_queued", r.slug);
    const info = JSON.parse(readFileSync(path.join(DIR, `${r.slug}.json`), "utf8"));
    assert.equal(info.status, "not_queued", r.slug);
  }
});

test("every file: 1080x1920 H.264 + AAC, 12 to 15 s, under 1 MB; the folder stays under 25 MB", () => {
  for (const r of plan.reels) {
    const file = path.join(ROOT, r.file);
    assert.ok(existsSync(file), r.file);
    const bytes = statSync(file).size;
    assert.ok(bytes < 1_000_000, `${r.slug}: ${bytes} bytes`);
    const p = spawnSync(FFPROBE, ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", file], { encoding: "utf8" });
    assert.equal(p.status, 0, p.stderr);
    const j = JSON.parse(p.stdout);
    const v = j.streams.find((s) => s.codec_type === "video");
    const a = j.streams.find((s) => s.codec_type === "audio");
    assert.equal(`${v.width}x${v.height}`, "1080x1920", r.slug);
    assert.equal(v.codec_name, "h264", r.slug);
    assert.equal(a?.codec_name, "aac", r.slug);
    const dur = Number(j.format.duration);
    assert.ok(dur >= 12 && dur <= 15, `${r.slug}: ${dur} s`);
  }
  const total = readdirSync(DIR).reduce((n, f) => n + statSync(path.join(DIR, f)).size, 0);
  assert.ok(total < 25_000_000, `folder is ${total} bytes`);
});

test("QA passed for every reel and none was dropped", () => {
  assert.deepEqual(qa.dropped, []);
  assert.equal(qa.reels.length, 20);
  for (const r of qa.reels) {
    assert.ok(r.pass, `${r.slug}: ${r.problems?.join("; ")}`);
    assert.equal(r.text.frames, 420, r.slug);
    assert.equal(r.outside_safe_area.frames_with_pixels_outside, 0, r.slug);
  }
  assert.deepEqual(new Set(qa.reels.map((r) => r.slug)), new Set(plan.reels.map((r) => r.slug)));
});

test("each reel has a hook, on-screen text and alt text; nothing on screen names a price or 'free'", () => {
  for (const r of plan.reels) {
    assert.ok(r.hook && r.hook.length > 5, r.slug);
    assert.equal(r.hook, r.on_screen_text[0], r.slug);
    assert.ok(r.on_screen_text.length >= 5, r.slug);
    assert.ok(r.alt_text.length > 80, r.slug);
    const screen = r.on_screen_text.join(" ");
    assert.doesNotMatch(screen, /\$|£|€|\bfree\b|\bno card\b/i, r.slug);
    assert.match(screen, /unspool\.cc/, r.slug);
    assert.match(screen, /First reel in about 13 seconds/, r.slug);
  }
});

test("each post: platform, ET and UK time that agree with UTC, caption with hashtags and alt text, UTM link", () => {
  const perDay = new Map();
  for (const r of plan.reels) {
    for (const p of r.posts) {
      assert.ok(PLATFORMS.includes(p.platform), p.platform);
      const utc = new Date(p.utc);
      assert.ok(!Number.isNaN(utc.getTime()), p.utc);
      // January 2027: the UK is on GMT (UTC+0) and New York on EST (UTC-5) all month.
      assert.equal(p.uk, label(utc), `${r.slug} ${p.platform} UK`);
      assert.equal(p.et, label(new Date(utc.getTime() - 5 * 3600e3)), `${r.slug} ${p.platform} ET`);
      const etDate = new Date(utc.getTime() - 5 * 3600e3).toISOString().slice(0, 10);
      assert.ok(etDate >= "2027-01-02" && etDate <= "2027-01-31", `${r.slug} ${p.platform} ${etDate}`);
      assert.equal(p.cta_link, `https://www.unspool.cc/go?utm_source=${p.platform}&utm_campaign=exam_jan27`);
      assert.ok(p.text.includes(`Image description: ${r.alt_text}`), `${r.slug} ${p.platform}: alt text missing`);
      const tags = p.text.match(/#[a-z0-9]+/g) || [];
      assert.ok(tags.length >= 3 && tags.length <= 5, `${r.slug} ${p.platform}: ${tags.length} hashtags`);
      assert.deepEqual(tags, p.hashtags.map((t) => `#${t}`));
      if (p.platform === "facebook") assert.ok(p.text.includes(p.cta_link), `${r.slug}: Facebook text needs the link`);
      if (p.platform === "instagram") assert.ok(p.text.length <= 2200, `${r.slug}: Instagram caption ${p.text.length} chars`);
      if (p.platform === "youtube") {
        assert.ok(p.title && p.title.length <= 100, `${r.slug}: YouTube title`);
        assert.ok(p.text.length <= 5000);
      }
      if (p.platform === "tiktok") assert.match(p.settings, /Your brand ON/);
      const key = `${p.platform} ${etDate}`;
      perDay.set(key, (perDay.get(key) || 0) + 1);
    }
    const pls = r.posts.map((p) => p.platform);
    assert.ok(pls.includes("tiktok") && pls.includes("instagram"), r.slug);
    if (r.format === "bar") assert.ok(!pls.includes("youtube"), `${r.slug}: games stay off YouTube`);
  }
  for (const [key, n] of perDay) assert.equal(n, 1, `${key}: more than one exam-season post`);
});

test("a US evening post on 31 Jan is labelled 1 Feb in the UK (month comes from the date)", () => {
  const last = plan.reels.find((r) => r.slug === "ap-quiz-us-history").posts.find((p) => p.platform === "tiktok");
  assert.equal(last.et, "Sun 31 Jan 19:00");
  assert.equal(last.uk, "Mon 1 Feb 00:00");
  assert.equal(last.uk_next_day, true);
});

test("POSTS.md has the calendar, every post, the AI-label table, what to measure and the owner's posting rules", () => {
  for (const h of ["## 4-week calendar, 2 to 31 January 2027", "## The 20 posts", "## AI-content labelling", "## What to measure", "## Things to decide before activating",
    // the reels have no voiceover, which the owner's standing rules on the posting branch hold back: the owner decides first
    "**First, the owner's standing posting rules.**"]) {
    assert.ok(md.includes(h), h);
  }
  for (const r of plan.reels) {
    assert.ok(md.includes(`\`${r.slug}\``), r.slug);
    for (const p of r.posts) assert.ok(md.includes(p.text), `${r.slug} ${p.platform}: caption not in POSTS.md`);
  }
  for (const pl of PLATFORMS) assert.ok(md.includes(`utm_source=${pl}&utm_campaign=exam_jan27`), pl);
  assert.doesNotMatch(md, /\b1 Jan 00:/, "no post on 1 Jan");
});

test("no email addresses in the plan or the reel files' JSON", () => {
  const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  assert.doesNotMatch(md, email);
  assert.doesNotMatch(JSON.stringify(plan), email);
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json"))) assert.doesNotMatch(readFileSync(path.join(DIR, f), "utf8"), email, f);
});
