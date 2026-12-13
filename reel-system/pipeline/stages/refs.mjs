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
const PER_SUBJECT = 8;
const MIN_SIDE = 300;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- sources ----------

async function getJson(url, { tries = 3 } = {}) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 2000 * 2 ** i;
      console.log(`  ${new URL(url).host}: HTTP ${res.status}, waiting ${Math.round(wait / 1000)} s`);
      await sleep(Math.min(wait, 30000));
      continue;
    }
    throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
  }
  throw new Error(`${new URL(url).host}: still rate-limited after ${tries} tries`);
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

let lastCommons = 0;
async function commons(q) {
  const gap = Date.now() - lastCommons; // one request at a time, >= 1.5 s apart (Wikimedia rate limits)
  if (gap < 1500) await sleep(1500 - gap);
  lastCommons = Date.now();
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  u.search = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: `${q} filetype:bitmap|drawing`, gsrnamespace: "6", gsrlimit: "15",
    prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "800",
  });
  const j = await getJson(u, { tries: 2 });
  const strip = (s) => String(s || "").replace(/<[^>]+>/g, "").trim();
  return Object.values(j.query?.pages || {}).map((p) => {
    const ii = p.imageinfo?.[0] || {}, m = ii.extmetadata || {};
    return {
      source: "wikimedia", id: String(p.pageid), title: p.title.replace(/^File:/, ""), page: ii.descriptionurl,
      file: ii.thumburl || ii.url, license: strip(m.LicenseShortName?.value), license_version: "",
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
  for (const w of q.toLowerCase().split(/\s+/)) if (w.length > 3 && t.includes(w)) s += 1;
  if (/\b(cake|tattoo|emoji|logo|valentine|love|icon set|cartoon)\b/.test(t)) s -= 6;
  if (Math.min(r.width, r.height) && Math.min(r.width, r.height) < MIN_SIDE) s -= 4;
  return s;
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
  if (given.length) return given.map((name) => ({ name, queries: [name, `${name} diagram`, `${name} illustration`] }));
  const research = fs.existsSync(P.research) ? fs.readFileSync(P.research, "utf8") : "";
  const line = research.match(/^subjects:\s*(.+)$/im);
  if (line) return planSubjects(topic, P, line[1].split(/[;,]/).map((s) => s.trim()).filter(Boolean));
  if (!hasClaude()) return [{ name: topic, queries: [`${topic} diagram`, `${topic} illustration`] }];
  const { json } = await ask({
    label: "refs-plan", effort: "medium", schema: PLAN_SCHEMA,
    user: `<topic>${topic}</topic>\n<research>\n${research}\n</research>\n\nList the real subjects/objects this video will have to DRAW (rules/visuals.md "Subject art"), 1-3 of them, most important first. For each, give 3-5 short image-search queries that will find clear reference diagrams and illustrations from different views (outside view, cutaway/section, labeled parts, the process in motion). Plain English search terms only.`,
  });
  return json.subjects.slice(0, 3);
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
          if (src === "wikimedia" && /rate-limited|429/.test(e.message)) sources = sources.filter((x) => x !== "wikimedia");
        }
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const images = [];
    for (const r of cands) {
      if (images.length >= perSubject) break;
      if (r.score < 0) continue;
      try {
        const res = await fetch(r.file, { headers: { "User-Agent": UA } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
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

  writeJson(path.join(root, "refs.json"), {
    note: "Reference images for drawing only: study material, never assets. The image files are gitignored; this file keeps where each came from.",
    subjects: out.map((s) => ({
      name: s.name, slug: s.slug, queries: s.queries, sheet: `refs/${s.slug}/sheet.jpg`,
      images: s.images.map(({ jpg, score, ...r }) => r),
    })),
  });

  const head = `# Reference notes: ${topic}\n\nFound by the refs stage (pipeline/stages/refs.mjs). Sources and licences: refs/refs.json. Image files and contact sheets are local only (gitignored).\nRules: references inform anatomy, shape and style only; the art stays original (rules/visuals.md "Subject art").\n\n`;
  const filled = hasClaude() && out.some((s) => s.images.length);
  fs.writeFileSync(P.refsMd, head + (filled ? await look(out.filter((s) => s.images.length), P) : skeleton(out)));
  if (!filled) console.log(`  refs.md is a skeleton: look at the sheets in ${path.relative(process.cwd(), root)} and fill it in (no Claude key)`);
  return out;
}
