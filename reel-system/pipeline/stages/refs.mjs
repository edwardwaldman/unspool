// Stage 2 (after research): reference images, so subject art is drawn from real references instead of memory.
//
//   1. subjects   - what the video will draw (Claude from research.md, or --subject flags, or a "subjects:" line in research.md)
//   2. search     - free-licensed sources: Openverse (CC / public domain, many collections) and Wikimedia Commons
//   3. download   - the best 4-8 images per subject into output/<slug>/refs/<subject>/ (GITIGNORED: study material, not assets)
//   4. record     - refs/refs.json (committed): source page, licence, creator, attribution for every image
//   5. contact    - refs/<subject>/sheet.jpg (gitignored) to look at in one go
//   6. look       - refs.md (committed): Claude vision writes the drawing notes per subject (orientation, parts and
//                   where they sit, proportions, colours, the cutaway, common mistakes, a "draw it like this" checklist).
//                   Without a Claude key it writes a skeleton for a person / Claude Code to fill in by looking at the sheets.
//
// Privacy: every request is generic. Never put the owner's name, email, domain, project or brand in a header,
// URL or payload sent to these services.
import fs from "node:fs";
import path from "node:path";
import { ask, hasClaude } from "../lib/claude.mjs";
import { ensureDir, slugify, writeJson } from "../lib/paths.mjs";
import { ffmpeg } from "../lib/proc.mjs";

const UA = "reel-system/1.0 (reference image research)";
// Owner, 2026-12-13: "Make sure to always do a lot of internet reference for reels": up to 12 images per subject, from
// both sources, 5-8 searches each, and every thing the video shows (objects, screens, charts) is a subject.
const PER_SUBJECT = 12;
const MIN_SIDE = 300;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- sources ----------

// A source that answers 429 with a long Retry-After (Openverse's anonymous daily quota says "come back in hours")
// is dropped for the rest of the run instead of being waited on; short waits are honoured (capped at 30 s).
const blocked = new Set();
class QuotaError extends Error {}
const MAX_WAIT_S = 120;

async function getJson(url, { tries = 3 } = {}) {
  const host = new URL(url).host;
  if (blocked.has(host)) throw new QuotaError(`${host}: quota exhausted earlier in this run`);
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      const ra = Number(res.headers.get("retry-after"));
      if (res.status === 429 && ra > MAX_WAIT_S) {
        blocked.add(host);
        throw new QuotaError(`${host}: HTTP 429, retry-after ${Math.round(ra / 60)} min: quota exhausted, not using it for the rest of this run`);
      }
      const wait = Math.min(ra * 1000 || 2000 * 2 ** i, 30000);
      console.log(`  ${host}: HTTP ${res.status}, waiting ${Math.round(wait / 1000)} s`);
      await sleep(wait);
      continue;
    }
    throw new Error(`${host}: HTTP ${res.status}`);
  }
  throw new Error(`${host}: still rate-limited after ${tries} tries`);
}

async function openverse(q) {
  const u = new URL("https://api.openverse.org/v1/images/");
  u.search = new URLSearchParams({ q, page_size: "20", license_type: "commercial,modification", mature: "false" });
  const j = await getJson(u);
  return (j.results || []).map((r) => ({
    source: "openverse", id: r.id, title: r.title || "", page: r.foreign_landing_url || r.url,
    file: `https://api.openverse.org/v1/images/${r.id}/thumb/`, // originals are on many hosts; the thumb is served by Openverse
    license: r.license, license_version: r.license_version || "", creator: r.creator || "",
    attribution: r.attribution || "", width: r.width || 0, height: r.height || 0, provider: r.provider || r.source || "",
  }));
}

// Commons now hands out thumbnails on thumb.wikimedia.org; the same path is served by upload.wikimedia.org, which is the
// host a cloud environment allows (and the one the README lists). Tracking parameters are dropped.
export function commonsFile(u) {
  if (!u) return u;
  const x = new URL(u);
  if (x.host === "thumb.wikimedia.org") x.host = "upload.wikimedia.org";
  for (const k of [...x.searchParams.keys()]) if (k.startsWith("utm_")) x.searchParams.delete(k);
  return x.toString();
}

let lastCommons = 0;
// Commons searches go one at a time, >= 4 s apart (Wikimedia's API answers bursts from a shared address with 429 and
// a short Retry-After); a 429 is waited out (up to 4 tries) instead of dropping Commons for the run, because when
// Openverse's daily quota is gone Commons is the only source left.
async function commons(q) {
  const gap = Date.now() - lastCommons;
  if (gap < 4000) await sleep(4000 - gap);
  lastCommons = Date.now();
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  u.search = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: `${q} filetype:bitmap|drawing`, gsrnamespace: "6", gsrlimit: "15",
    prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "960", // a standard thumbnail width: odd widths are throttled harder
  });
  const j = await getJson(u, { tries: 4 });
  const strip = (s) => String(s || "").replace(/<[^>]+>/g, "").trim();
  return Object.values(j.query?.pages || {}).map((p) => {
    const ii = p.imageinfo?.[0] || {}, m = ii.extmetadata || {};
    return {
      source: "wikimedia", id: String(p.pageid), title: p.title.replace(/^File:/, ""), page: ii.descriptionurl,
      file: commonsFile(ii.thumburl || ii.url), license: strip(m.LicenseShortName?.value), license_version: "",
      creator: strip(m.Artist?.value).slice(0, 120), attribution: strip(m.Attribution?.value || m.Credit?.value).slice(0, 200),
      width: ii.thumbwidth || ii.width || 0, height: ii.thumbheight || ii.height || 0, provider: "Wikimedia Commons",
    };
  });
}

// Prefer clear diagrams and illustrations; drop tiny images and obvious non-matches.
function score(r, q) {
  const t = `${r.title}`.toLowerCase();
  let s = 0;
  for (const w of ["diagram", "illustration", "labeled", "labelled", "anatomy", "section", "cutaway", "schematic", "drawing", "svg"]) if (t.includes(w)) s += 2;
  let hits = 0;
  for (const w of q.toLowerCase().split(/\s+/)) if (w.length > 3 && t.includes(w.replace(/s$/, ""))) { s += 1; hits++; }
  // Commons also matches descriptions, so "wooden desk" brings back staircases and churches: a title that names none of
  // the query's words is dropped unless it is a diagram or illustration
  if (!hits && s < 2) s -= 1;
  if (/\b(cake|tattoo|emoji|logo|valentine|love|icon set|cartoon)\b/.test(t)) s -= 6;
  if (Math.min(r.width, r.height) && Math.min(r.width, r.height) < MIN_SIDE) s -= 4;
  return s;
}

// Same creator and mostly the same title words: the same picture from a second source.
function sameImage(a, b) {
  const words = (r) => new Set(`${r.title}`.toLowerCase().replace(/\.(jpe?g|png|svg|gif|tiff?)$/, "").split(/[^a-z0-9]+/).filter((w) => w.length > 3));
  const who = (r) => `${r.creator || ""}`.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!who(a) || who(a) !== who(b)) return false;
  const A = words(a), B = words(b);
  const common = [...A].filter((w) => B.has(w)).length;
  return common / Math.max(1, Math.min(A.size, B.size)) >= 0.6;
}

// Image downloads. upload.wikimedia.org throttles bursts hard (HTTP 429), so Commons files are fetched one at a time,
// 5 s apart, a 429 is retried up to three times after its Retry-After (15-60 s), and after eight 429s in a row the run
// stops asking Commons for files (the candidates from Openverse are still tried).
let lastUpload = 0, upload429 = 0;
async function download(r) {
  if (r.source === "wikimedia") {
    if (upload429 >= 8) throw new Error("skipped: upload.wikimedia.org kept answering 429 in this run");
    const gap = Date.now() - lastUpload;
    if (gap < 5000) await sleep(5000 - gap);
  }
  for (let i = 0; i < 4; i++) {
    if (r.source === "wikimedia") lastUpload = Date.now();
    const res = await fetch(r.file, { headers: { "User-Agent": UA } });
    if (res.ok) { if (r.source === "wikimedia") upload429 = 0; return res; }
    if (res.status === 429 && i < 3) {
      const wait = Math.min(Math.max(Number(res.headers.get("retry-after")) * 1000 || 15000, 15000), 60000);
      console.log(`  ${new URL(r.file).host}: HTTP 429 on a download, waiting ${Math.round(wait / 1000)} s`);
      await sleep(wait);
      continue;
    }
    if (res.status === 429 && r.source === "wikimedia") upload429++;
    throw new Error(`HTTP ${res.status}`);
  }
}

// ---------- subjects ----------

const PLAN_SCHEMA = {
  type: "object", additionalProperties: false, required: ["subjects"],
  properties: {
    subjects: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["name", "queries"],
        properties: { name: { type: "string" }, queries: { type: "array", items: { type: "string" } } },
      },
    },
  },
};

async function planSubjects(topic, P, given) {
  // "name" -> the name plus diagram / illustration searches; "name|query|query" -> exactly those searches (real objects
  // often need plain photo searches: "yellow highlighter pen|highlighter pen|highlighter marker")
  if (given.length) return given.map((g) => {
    const [name, ...qs] = g.split("|").map((x) => x.trim()).filter(Boolean);
    return { name, queries: qs.length ? qs : [name, `${name} photo`, `${name} close up`, `${name} diagram`, `${name} illustration`] };
  });
  const research = fs.existsSync(P.research) ? fs.readFileSync(P.research, "utf8") : "";
  const line = research.match(/^subjects:\s*(.+)$/im);
  if (line) return planSubjects(topic, P, line[1].split(/[;,]/).map((s) => s.trim()).filter(Boolean));
  if (!hasClaude()) return [{ name: topic, queries: [topic, `${topic} diagram`, `${topic} illustration`, `${topic} photo`, `${topic} infographic`] }];
  const { json } = await ask({
    label: "refs-plan", effort: "medium", schema: PLAN_SCHEMA,
    user: `<topic>${topic}</topic>\n<research>\n${research}\n</research>\n\nList EVERYTHING this video will have to draw (rules/visuals.md "Subject art", "Always look it up"): 3-8 subjects, most important first: the real objects and props, anything shown on a screen (an app screen, a phone UI, a website), and every kind of chart or diagram it will show (a forgetting curve, a bar chart, a cross-section). For each, give 5-8 short image-search queries that will find clear photos, diagrams and illustrations from different views (outside view, close-up, in use, cutaway/section, labeled parts, the process in motion). Plain English search terms only.`,
  });
  return json.subjects.slice(0, 8);
}

// ---------- look ----------

function imageBlock(file) {
  return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: fs.readFileSync(file).toString("base64") } };
}

async function look(subjects, P) {
  const parts = [];
  for (const s of subjects) {
    const content = [{ type: "text", text: `Reference images for the subject "${s.name}":` }];
    for (const r of s.images) { content.push({ type: "text", text: `${r.local} - "${r.title}" (${r.provider}, ${r.license})` }); content.push(imageBlock(r.jpg)); }
    content.push({ type: "text", text: `These are references for drawing "${s.name}" as an original layered illustration (rules/visuals.md "Subject art"). Write the drawing notes in markdown, citing the image file for each point:
### Orientation and view
### Silhouette and proportions
### Parts and where each sits (relative to the others)
### Colours, materials, texture
### The inside / section view
### Common mistakes to avoid
### Draw it like this (checklist)
Only describe what the references actually show; say where they disagree. Do not describe watermarks or text styling.` });
    const { text } = await ask({ user: content, effort: "high", label: `refs-look:${s.slug}` });
    parts.push(`## ${s.name}\n\nContact sheet: refs/${s.slug}/sheet.jpg (gitignored)\n\n${text.trim()}\n`);
  }
  return parts.join("\n");
}

function skeleton(subjects) {
  return subjects.map((s) => [`## ${s.name}`, "", `Contact sheet: refs/${s.slug}/sheet.jpg (gitignored). Look at it, then fill in every heading, citing the image file for each point.`, "",
    ...s.images.map((r) => `- ${r.local}: "${r.title}" (${r.provider}, ${r.license})`), "",
    "### Orientation and view", "", "### Silhouette and proportions", "", "### Parts and where each sits (relative to the others)", "",
    "### Colours, materials, texture", "", "### The inside / section view", "", "### Common mistakes to avoid", "", "### Draw it like this (checklist)", ""].join("\n")).join("\n");
}

// ---------- stage ----------

export async function refs(topic, P, { subjects: given = [], perSubject = PER_SUBJECT, sources = ["openverse", "wikimedia"] } = {}) {
  const root = path.join(P.dir, "refs");
  ensureDir(root);
  const plan = await planSubjects(topic, P, given);
  const out = [];
  for (const s of plan) {
    const slug = slugify(s.name);
    const dir = path.join(root, slug);
    fs.rmSync(dir, { recursive: true, force: true });
    ensureDir(dir);
    const seen = new Set();
    const cands = [];
    for (const q of s.queries) {
      for (const src of sources) {
        try {
          const rs = src === "openverse" ? await openverse(q) : await commons(q);
          for (const r of rs) {
            const k = `${r.source}:${r.id}`;
            if (seen.has(k) || !r.file) continue;
            seen.add(k);
            cands.push({ ...r, query: q, score: score(r, q) });
          }
        } catch (e) {
          console.log(`  ${src} "${q}": ${e.message} (skipped)`);
          if (e instanceof QuotaError || (src !== "wikimedia" && /rate-limited/.test(e.message))) sources = sources.filter((x) => x !== src);
        }
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const images = [];
    for (const r of cands) {
      if (images.length >= perSubject) break;
      if (r.score < 0) continue;
      // the same photo is often on both Openverse (from Flickr) and Commons: skip it the second time
      if (images.some((im) => sameImage(im, r))) continue;
      try {
        const res = await download(r);
        const n = String(images.length + 1).padStart(2, "0");
        const raw = path.join(dir, `${n}.src`);
        fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
        const jpg = path.join(dir, `${n}.jpg`);
        ffmpeg(["-i", raw, "-vf", "scale='min(900,iw)':-2", "-q:v", "3", jpg]);
        fs.rmSync(raw);
        images.push({ ...r, local: `refs/${slug}/${n}.jpg`, jpg });
      } catch (e) {
        console.log(`  download failed (${r.source} ${r.id}): ${e.message}`);
      }
    }
    if (images.length) {
      // contact sheet: every image padded into a 400x400 cell, 4 across
      const tmp = path.join(dir, "_cells");
      ensureDir(tmp);
      images.forEach((r, i) => ffmpeg(["-i", r.jpg, "-vf", "scale=400:400:force_original_aspect_ratio=decrease,pad=400:400:(ow-iw)/2:(oh-ih)/2:color=0x101522", path.join(tmp, `${String(i + 1).padStart(2, "0")}.png`)]));
      const cols = Math.min(4, images.length), rows = Math.ceil(images.length / cols);
      ffmpeg(["-framerate", "1", "-i", path.join(tmp, "%02d.png"), "-vf", `tile=${cols}x${rows}:padding=6:color=0x101522`, "-frames:v", "1", "-q:v", "3", path.join(dir, "sheet.jpg")]);
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(`  refs: "${s.name}" - ${images.length} image(s) from ${cands.length} candidate(s)`);
    out.push({ name: s.name, slug, queries: s.queries, images });
  }

  // refs.json keeps the subjects of earlier runs that this run did not redo (so one subject can be refreshed alone)
  const jsonPath = path.join(root, "refs.json");
  const earlier = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, "utf8")).subjects || [] : [];
  const fresh = out.map((s) => ({
    name: s.name, slug: s.slug, queries: s.queries, sheet: `refs/${s.slug}/sheet.jpg`, searched_at: new Date().toISOString(),
    sources_used: [...new Set(s.images.map((r) => r.source))],
    images: s.images.map(({ jpg, score, ...r }) => r),
  }));
  writeJson(jsonPath, {
    note: "Reference images for drawing only: study material, never assets. The image files are gitignored; this file keeps where each came from.",
    subjects: [...earlier.filter((e) => !fresh.some((f) => f.slug === e.slug)), ...fresh],
  });

  const head = `# Reference notes: ${topic}\n\nFound by the refs stage (pipeline/stages/refs.mjs). Sources and licences: refs/refs.json. Image files and contact sheets are local only (gitignored).\nRules: references inform anatomy, shape and style only; the art stays original (rules/visuals.md "Subject art").\n\n`;
  const filled = hasClaude() && out.some((s) => s.images.length);
  const body = filled ? await look(out.filter((s) => s.images.length), P) : skeleton(out);
  // per-subject sections: a refresh of one subject replaces only its own section and keeps the notes on the others
  const sections = (md) => md.split(/\n(?=## )/).filter((x) => x.startsWith("## "));
  const name = (sec) => sec.split("\n")[0].slice(3).trim();
  const before = fs.existsSync(P.refsMd) ? sections(fs.readFileSync(P.refsMd, "utf8")) : [];
  const now = sections(body);
  const kept = before.filter((b) => !now.some((n) => name(n) === name(b)));
  fs.writeFileSync(P.refsMd, head + [...kept, ...now].map((x) => x.trim() + "\n").join("\n"));
  if (!filled) console.log(`  refs.md is a skeleton: look at the sheets in ${path.relative(process.cwd(), root)} and fill it in (no Claude key)`);
  return out;
}

// Is refs.md filled in? (make-reel runs no shots stage without it, unless --no-refs.) Every subject section needs its
// "Draw it like this" checklist written, and no section may still carry the skeleton's "fill in every heading" note.
export function refsReady(P) {
  if (!fs.existsSync(P.refsMd)) return { ok: false, why: "no refs.md" };
  const md = fs.readFileSync(P.refsMd, "utf8");
  const sections = md.split(/^## /m).slice(1).filter((x) => /### Draw it like this/.test(x));
  if (!sections.length) return { ok: false, why: "refs.md has no subject sections" };
  const empty = sections.filter((x) => /fill in every heading/.test(x) || !/### Draw it like this[^\n]*\n+\s*\S/.test(x.replace(/\n## [\s\S]*$/, "")));
  return empty.length ? { ok: false, why: `refs.md not filled in for: ${empty.map((x) => x.split("\n")[0]).join(", ")}` } : { ok: true };
}
