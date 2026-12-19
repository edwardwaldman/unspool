// Subject art in shots.json (remotion/scenes/README.md, "Subject art"): fills in exploded parts that name a subject
// layer, and turns "@name" references in overlays into canvas points. The geometry comes from the same
// *.subject.json files the renderer draws with (remotion/lib/**), so labels, rings and flow arrows land on the parts.
//
//   props.subject: { art: "heart-exterior", x: 520, y: 1015, scale: 1.05, flip? }  (x, y: where the subject's centre goes; flip: mirrored)
//              or: { ext: { art: ..., x, y, scale }, sec: { art: ..., ... } }    (several subjects in one shot)
//   part:  { layer: "rightAtrium", subject?: "ext", move?: [dx, dy] (burst offset) | to?: [x, y], ... }
//          -> art, scale, at (layer centre on the canvas), to, w / h (layer box), anchor_off, bbox_off
//   refs:  "@tricuspid", "@sec.raCenter", "@lpaEnd+20,-10" (a layer's anchor or a named point, + a canvas-px offset)
//          allowed in overlay `at` (sets x, y), `anchor`, `points` [...], and in a part's `label_at`.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./paths.mjs";

let cache = null;
export function loadSubjects() {
  if (cache) return cache;
  cache = {};
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith(".subject.json")) { const g = JSON.parse(fs.readFileSync(p, "utf8")); cache[g.name] = g; }
    }
  };
  walk(path.join(ROOT, "remotion", "lib"));
  return cache;
}

const R = (v) => Math.round(v * 10) / 10;
const REF = /^@(?:([A-Za-z0-9_-]+)\.)?([A-Za-z0-9_-]+)(?:([+-]\d+(?:\.\d+)?),([+-]?\d+(?:\.\d+)?))?$/;

export function resolveSubjects(file, problems = []) {
  const S = loadSubjects();
  for (const shot of file.shots || []) {
    const P = shot.props || {};
    if (!P.subject) continue;
    const named = P.subject.art ? { main: P.subject } : P.subject;
    const keys = Object.keys(named);
    const place = (key) => {
      const s = named[key ?? keys[0]];
      const g = s && S[s.art];
      if (!g) { problems.push(`shot ${shot.id}: unknown subject ${key ? `"${key}"` : ""} ${s ? `art "${s.art}"` : ""}`.trim()); return null; }
      const sc = s.scale ?? 1, fx = s.flip ? -1 : 1; // flip: mirrored left-right (a second person facing the other way)
      return { s, g, sc, fx, W: (pt) => [R(s.x + (pt[0] - g.size[0] / 2) * sc * fx), R(s.y + (pt[1] - g.size[1] / 2) * sc)] };
    };
    const lookup = (pl, name) => pl.g.layers[name]?.anchor ?? pl.g.points?.[name];
    const ref = (v, where) => {
      if (typeof v !== "string") return v;
      const m = REF.exec(v);
      const pl = m && place(m[1]);
      const pt = pl && lookup(pl, m[2]);
      if (!pt) { problems.push(`shot ${shot.id} ${where}: cannot resolve "${v}"`); return [540, 960]; }
      const [x, y] = pl.W(pt);
      return [R(x + Number(m[3] ?? 0)), R(y + Number(m[4] ?? 0))];
    };
    (P.parts || []).forEach((p, i) => {
      if (typeof p.label_at === "string") p.label_at = ref(p.label_at, `part ${i} label_at`);
      if (!p.layer) return;
      const pl = place(p.subject);
      if (!pl) return;
      const [Wd, Ht] = pl.g.size;
      const info = p.layer === "whole" ? { center: [Wd / 2, Ht / 2], bbox: [0, 0, Wd, Ht], anchor: [Wd / 2, Ht / 2] } : pl.g.layers[p.layer];
      if (!info) { problems.push(`shot ${shot.id} part ${i}: ${pl.s.art} has no layer "${p.layer}"`); return; }
      p.art = pl.s.art;
      p.scale = pl.sc;
      if (pl.fx < 0) p.flip = true;
      if (!p.at || p._at) { p.at = pl.W(info.center); p._at = true; }
      if (p.move) p.to = [R(p.at[0] + p.move[0]), R(p.at[1] + p.move[1])];
      const b = info.bbox;
      p.w = R((b[2] - b[0]) * pl.sc); p.h = R((b[3] - b[1]) * pl.sc); p.depth = p.depth ?? 0;
      p.anchor_off = [R((info.anchor[0] - info.center[0]) * pl.sc * pl.fx), R((info.anchor[1] - info.center[1]) * pl.sc)];
      p.bbox_off = [R((pl.fx < 0 ? info.center[0] - b[2] : b[0] - info.center[0]) * pl.sc), R((b[1] - info.center[1]) * pl.sc)];
    });
    (shot.overlays || []).forEach((o, k) => {
      if (typeof o.at === "string") { const [x, y] = ref(o.at, `overlay ${k} at`); o.x = x; o.y = y; o._at = o.at; delete o.at; }
      if (typeof o.anchor === "string") o.anchor = ref(o.anchor, `overlay ${k} anchor`);
      if (Array.isArray(o.points)) o.points = o.points.map((pt, j) => ref(pt, `overlay ${k} point ${j}`));
    });
  }
  return problems;
}
