// Layout checks that can be done from shots.json + the style file alone (rules/qa.md section 3b): the mascot's place
// on screen, overlays inside the safe areas and out of Instagram's right-hand column, running index numbers that agree
// across the video, and mascot poses that exist. The geometry mirrors the renderer (remotion/lib/Mascot.tsx mascotBox,
// remotion/lib/Overlays.tsx pillSize / specSize / clampBox); keep the two in step.
export const POSES = ["idle", "point", "point-left", "point-right", "point-up", "count-1", "count-2", "count-3", "count-4", "count-5",
  "stop", "thumbs-up", "facepalm", "shrug", "hands-together", "wave", "yawn", "off", "think", "hold", "open-palm", "arms-wide", "lean"];
const REACH = { x: 0.32, top: 0.12 };

export function mascotBox(style, side = "left") {
  const m = style.mascot;
  const w = m.width, h = Math.round(w * (m.aspect ?? 1.3));
  const y = 1920 - m.bottom - h;
  const pad = w * REACH.x;
  const igW = style.safe?.igColumn?.width ?? 140;
  const x = side === "left" ? m.left : 1080 - igW - (m.rightGap ?? 24) - pad - w;
  return { x, y, w, h, reach: { x: x - pad, y: y - h * REACH.top, w: w + 2 * pad, h: h * (1 + REACH.top) + (m.bottom ?? 0) } };
}

const pillSize = (style, text, index) => {
  const ps = style.pill;
  return { w: String(text).length * ps.fontSize * 0.56 + 2 * ps.padX + (index != null ? ps.indexSize * 1.4 + 8 : 0), h: ps.fontSize * 1.25 + 2 * ps.padY };
};
const specSize = (style, o) => {
  const s = style.spec;
  const w1 = String(o.value ?? "").length * s.numberSize * 0.6 + (o.unit ? o.unit.length * s.unitSize * 0.56 + 10 : 0);
  const w2 = String(o.sub || "").length * s.subSize * 0.56;
  return { w: Math.max(w1, w2) + 2 * s.padX, h: s.numberSize * 1.02 + (o.sub ? s.subSize * 1.5 : 0) + 2 * s.padY };
};
const clampBox = (style, x, y, w, h) => {
  const side = style.safe.side, ig = style.safe.igColumn || { width: 140, top: 1000 };
  const right = y + h > ig.top ? 1080 - ig.width - 16 : 1080 - side;
  return { x: Math.min(Math.max(x, side), right - w), y: Math.min(Math.max(y, style.safe.top + 8), 1920 - style.safe.bottom - h - 8) };
};
// The caption band: "build"/"box" captions sit at captions.top (2 lines); "quiet" captions are centred on
// captions.quiet.y (remotion/lib/Captions.tsx).
export function captionBox(style) {
  const cs = style.captions;
  if (cs.mode === "quiet") {
    const q = cs.quiet, h = 2 * q.fontSize * q.lineHeight + 10;
    return { x: (1080 - q.maxWidth) / 2, y: q.y - h / 2, w: q.maxWidth, h };
  }
  return { x: (1080 - cs.maxWidth) / 2, y: cs.top, w: cs.maxWidth, h: 2 * cs.fontSize * cs.lineHeight + 2 * cs.boxPadY + 10 };
}
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const r = (o) => `[${Math.round(o.x)},${Math.round(o.y)} ${Math.round(o.w)}x${Math.round(o.h)}]`;

// Boxes (canvas px) an overlay or exploded part covers, in its shot's own space (the camera is at rest on the shot).
// In-shot camera views of a shot (mirror of remotion/lib/view.ts): [{ from, to, v: {x, y, z} }] in absolute frames.
export function shotViews(shot) {
  const init = shot.props?.view;
  const out = [{ from: -1e9, v: { x: init?.[0] ?? 540, y: init?.[1] ?? 960, z: init?.[2] ?? 1 } }];
  for (const b of shot.beats || []) {
    const [name, arg] = String(b.action || "").split(/:(.*)/s);
    if (name !== "cam" || !arg) continue;
    const [x, y, z] = arg.split(",").map(Number);
    const prev = out[out.length - 1].v;
    out.push({ from: b.frame ?? 0, v: { x: x ?? prev.x, y: y ?? prev.y, z: z || prev.z } });
  }
  return out.map((o, i) => ({ ...o, to: i + 1 < out.length ? out[i + 1].from : 1e9 }));
}
const mapPt = (v, x, y) => [540 + (x - v.x) * v.z, 960 + (y - v.y) * v.z];
const beatFrame = (shot, name, arg) => (shot.beats || []).find((b) => b.action === `${name}:${arg}`)?.frame;

// Boxes (screen pixels) of everything a shot places on the stage, once per in-shot camera view the element is visible in.
const SKETCH_PART_SIZE = { ratings: [880, 620], recall: [860, 560], compare: [760, 640], spacing: [880, 640], grids: [880, 620] };

export function shotBoxes(shot, style) {
  const out = [];
  const views = shotViews(shot);
  const many = views.length > 1;
  const during = (a, b) => views.filter((w) => w.to > a && w.from < b);
  const vtag = (w) => (many ? ` [view ${Math.round(w.v.x)},${Math.round(w.v.y)},${w.v.z}]` : "");
  (shot.overlays || []).forEach((o, k) => {
    const tag0 = `${shot.id} overlay ${k} (${o.type}${o.text ? ` "${o.text}"` : ""})`;
    const show = beatFrame(shot, "show", k) ?? -1e9, hide = beatFrame(shot, "hide", k) ?? 1e9;
    for (const w of during(show, hide)) {
      const M = (x, y) => mapPt(w.v, x, y);
      const MO = (x, y) => (o.fixed ? [x, y] : M(x, y)); // fixed: screen-space position (remotion/lib/Overlays.tsx)
      const tag = tag0 + vtag(w);
      if (o.type === "pill") {
        const { w: pw, h } = pillSize(style, o.text || "", o.index);
        const [x, y] = MO(o.x, o.y);
        const want = { x: x - pw / 2, y: y - h / 2 };
        const b = clampBox(style, want.x, want.y, pw, h);
        out.push({ tag, box: { ...b, w: pw, h }, moved: Math.hypot(b.x - want.x, b.y - want.y) });
        if (o.anchor) { const [ax, ay] = M(o.anchor[0], o.anchor[1]); out.push({ tag: `${tag} anchor`, box: { x: ax - 10, y: ay - 10, w: 20, h: 20 }, moved: 0 }); }
      } else if (o.type === "spec") {
        const { w: sw, h } = specSize(style, o);
        const [x, y] = MO(o.x ?? 120, o.y ?? 600);
        const b = clampBox(style, x, y, sw, h);
        out.push({ tag, box: { ...b, w: sw, h }, moved: Math.hypot(b.x - x, b.y - y) });
      } else if (o.type === "verdict") {
        const S = o.size || style.verdict.size;
        const [x, y] = MO(o.x, o.y);
        const b = clampBox(style, x - S / 2, y - S / 2, S, S);
        out.push({ tag, box: { ...b, w: S, h: S }, moved: Math.hypot(b.x - (x - S / 2), b.y - (y - S / 2)) });
      } else if (o.type === "rings") {
        const R = (o.r || style.rings.radius) * w.v.z;
        (o.points || []).forEach(([px, py], j) => { const [x, y] = M(px, py); out.push({ tag: `${tag} ring ${j}`, box: { x: x - R, y: y - R, w: 2 * R, h: 2 * R }, moved: 0 }); });
      } else if (o.type === "flow") {
        const pts = (o.points || []).map(([px, py]) => M(px, py));
        if (pts.length) {
          const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
          out.push({ tag, box: { x: Math.min(...xs) - 12, y: Math.min(...ys) - 12, w: Math.max(...xs) - Math.min(...xs) + 24, h: Math.max(...ys) - Math.min(...ys) + 24 }, moved: 0, path: true });
        }
      } else if (o.type === "glyph") {
        const S = o.size ?? 110;
        const [x, y] = MO(o.x, o.y);
        const b = clampBox(style, x - S / 2, y - S / 2, S, S + (o.text ? 40 : 0));
        out.push({ tag, box: { ...b, w: S, h: S + (o.text ? 40 : 0) }, moved: Math.hypot(b.x - (x - S / 2), b.y - (y - S / 2)) });
      }
    }
  });
  if (shot.type === "exploded") {
    (shot.props?.parts || []).forEach((p, i) => {
      const hide = beatFrame(shot, "unlabel", i) ?? 1e9;
      const lab = beatFrame(shot, "label", i) ?? -1e9;
      for (const w of views) {
        const z = w.v.z;
        const pw0 = (p.w ?? 300) * z, ph0 = (p.h ?? 90) * z, d = (p.depth ?? 26) * z;
        for (const [k, pos] of [["assembled", p.at], ["exploded", p.to]]) {
          if (!pos) continue;
          const [x, y] = mapPt(w.v, pos[0], pos[1]);
          // subject-art parts carry their layer box relative to the part centre (pipeline/lib/subjects.mjs)
          const bx = p.bbox_off ? x + p.bbox_off[0] * z : x - pw0 / 2, by = p.bbox_off ? y + p.bbox_off[1] * z : y - ph0 / 2;
          out.push({ tag: `${shot.id} part ${i} "${p.label || p.layer || ""}" (${k})${vtag(w)}`, box: { x: bx, y: by, w: pw0, h: ph0 + d }, moved: 0, part: true });
        }
        if (p.label && w.to > lab && w.from < hide) {
          const { w: pw, h: ph } = pillSize(style, p.label, p.index);
          const q = p.to || p.at || [540, 960];
          const [qx, qy] = mapPt(w.v, q[0], q[1]);
          const la = p.label_at ? mapPt(w.v, p.label_at[0], p.label_at[1]) : null;
          const lx = la ? la[0] : qx + (qx < 540 ? -1 : 1) * (pw0 / 2 + 40 + pw / 2);
          const ly = la ? la[1] : qy - ph0 / 2 - 20;
          const want = { x: lx - pw / 2, y: ly - ph / 2 };
          const b = clampBox(style, want.x, want.y, pw, ph);
          out.push({ tag: `${shot.id} label "${p.label}"${vtag(w)}`, box: { ...b, w: pw, h: ph }, moved: Math.hypot(b.x - want.x, b.y - want.y) });
        }
      }
    });
  }
  if (shot.type === "sketch") {
    // sketch parts (remotion/lib/sketch/parts.tsx PART_SIZE, keep in sync): in the main area at their own place and
    // scale, and as header-strip thumbnails (style.sketch.header)
    const H = style.sketch?.header || { y: 300, height: 150, slots: [[200, 0], [540, 0], [880, 0]], scale: 0.3 };
    (shot.props?.parts || []).forEach((p, i) => {
      const [pw, ph] = SKETCH_PART_SIZE[p.kind] || [800, 600];
      const s = p.scale ?? 1, x = p.x ?? 540, y = p.y ?? 785;
      out.push({ tag: `${shot.id} sketch part ${i} (${p.kind})`, box: { x: x - (pw * s) / 2, y: y - (ph * s) / 2, w: pw * s, h: ph * s }, moved: 0, part: true });
      (shot.beats || []).filter((b) => b.action.startsWith(`header:${i}:`)).forEach((b) => {
        const sl = H.slots[Number(b.action.split(":")[2])] || H.slots[0];
        const cx = sl[0], cy = H.y + H.height / 2 + (sl[1] || 0);
        out.push({ tag: `${shot.id} sketch part ${i} (${p.kind}) in the header`, box: { x: cx - (pw * H.scale) / 2, y: cy - (ph * H.scale) / 2, w: pw * H.scale, h: ph * H.scale }, moved: 0, part: true });
      });
    });
  }
  if (shot.focus) out.push({ tag: `${shot.id} focal point`, box: { x: shot.focus[0] - 60, y: shot.focus[1] - 60, w: 120, h: 120 }, moved: 0 });
  return out;
}

export function layoutCheck(file, style, words) {
  const R = [];
  const add = (level, check, detail = "") => R.push({ level, check, detail });
  const mascotOn = style.mascot?.enabled !== false && file.mascot !== false;
  const track = Array.isArray(file.mascot) ? file.mascot : [];

  // poses + sides exist; cues not stacked
  if (mascotOn) {
    const bad = track.filter((c) => !POSES.includes(c.pose)).map((c) => `"${c.pose}" at word ${c.word_index}`);
    const badSide = track.filter((c) => c.side && !["left", "right"].includes(c.side)).map((c) => `"${c.side}" at word ${c.word_index}`);
    add(bad.length || badSide.length ? "FAIL" : "PASS", "mascot poses exist", bad.length || badSide.length ? [...bad, ...badSide].join("; ") : `${track.length} cue(s); poses: ${[...new Set(track.map((c) => c.pose))].join(", ") || "idle only"}`);
    const close = [];
    for (let i = 1; i < track.length; i++) if ((track[i].frame ?? 0) - (track[i - 1].frame ?? 0) < 8) close.push(`${track[i - 1].word} -> ${track[i].word}`);
    add(close.length ? "WARN" : "PASS", "mascot cues >= 0.25 s apart", close.join("; ") || "ok");
  } else add("PASS", "mascot", "off for this video");

  // mascot box vs captions, Instagram column, footnote, overlays, parts, focal points
  if (mascotOn) {
    const sides = new Set([style.mascot.side || "left", ...track.map((c) => c.side).filter(Boolean)]);
    const cs = style.captions;
    const capBox = captionBox(style);
    const ig = style.safe.igColumn || { width: 140, top: 1000 };
    const igBox = { x: 1080 - ig.width, y: ig.top, w: ig.width, h: 1920 - ig.top };
    const fn = style.footnote;
    const longest = Math.max(0, ...file.shots.flatMap((s) => [s.source || "", ...(s.sources || []).map((x) => x.source || "")].map((t) => t.length)));
    const fnBox = { x: fn.left, y: fn.baseline - fn.fontSize - 2, w: (fn.text.length + 5 + longest) * fn.fontSize * 0.56, h: fn.fontSize + 10 };
    const clash = { cap: [], ig: [], fn: [], stage: [] };
    for (const side of sides) {
      const m = mascotBox(style, side).reach;
      if (hit(m, capBox)) clash.cap.push(`${side} ${r(m)} vs captions ${r(capBox)}`);
      if (hit(m, igBox)) clash.ig.push(`${side} ${r(m)} reaches x ${Math.round(m.x + m.w)} (column starts at ${igBox.x})`);
      if (hit(m, fnBox)) clash.fn.push(`${side} ${r(m)} vs footnote ${r(fnBox)}`);
    }
    // per shot: the side in effect while the shot is on screen
    const hideIn = style.mascot?.hideIn || [];
    file.shots.forEach((s, i) => {
      if (s.mascot === false || hideIn.includes(s.type)) return;
      const end = i + 1 < file.shots.length ? file.shots[i + 1].frame : Infinity;
      const sidesHere = new Set();
      let cur = style.mascot.side || "left";
      for (const c of track) { if (c.frame <= s.frame && c.side) cur = c.side; }
      sidesHere.add(cur);
      track.filter((c) => c.frame > s.frame && c.frame < end && c.side).forEach((c) => sidesHere.add(c.side));
      for (const side of sidesHere) {
        const m = mascotBox(style, side).reach;
        for (const b of shotBoxes(s, style)) if (hit(m, b.box)) clash.stage.push(`${b.tag} ${r(b.box)} under the ${side} mascot ${r(m)}`);
      }
    });
    add(clash.cap.length ? "FAIL" : "PASS", "mascot clear of captions", clash.cap.join("; ") || "caption band and mascot never meet");
    add(clash.ig.length ? "FAIL" : "PASS", "mascot clear of the right IG column", clash.ig.join("; ") || `mascot stays left of x ${igBox.x}`);
    add(clash.fn.length ? "FAIL" : "PASS", "mascot clear of the footnote", clash.fn.join("; ") || "ok");
    add(clash.stage.length ? "FAIL" : "PASS", "mascot clear of labels, callouts, parts and focal points", clash.stage.join("; ") || "no overlay, part, label or focal point under the mascot");
  }

  // overlays: requested positions that the renderer had to pull back inside the safe area
  const moved = [];
  file.shots.forEach((s) => shotBoxes(s, style).forEach((b) => { if (b.moved > 40) moved.push(`${b.tag} moved ${Math.round(b.moved)} px`); }));
  add(moved.length ? "WARN" : "PASS", "labels and callouts placed inside the safe area", moved.join("; ") || "no element needed clamping");

  // index numbers consistent across the video
  const byLabel = new Map(), byIndex = new Map(), conflicts = [];
  const note = (label, index, where) => {
    if (index == null || !label) return;
    const L = String(label).trim().toLowerCase();
    if (byLabel.has(L) && byLabel.get(L).index !== index) conflicts.push(`"${label}" is ${byLabel.get(L).index} in ${byLabel.get(L).where} but ${index} in ${where}`);
    if (byIndex.has(index) && byIndex.get(index).label !== L) conflicts.push(`index ${index} is "${byIndex.get(index).label}" in ${byIndex.get(index).where} but "${label}" in ${where}`);
    if (!byLabel.has(L)) byLabel.set(L, { index, where });
    if (!byIndex.has(index)) byIndex.set(index, { label: L, where });
  };
  file.shots.forEach((s) => {
    (s.props?.parts || []).forEach((p) => note(p.label, p.index, s.id));
    (s.overlays || []).forEach((o) => o.type === "pill" && note(o.text, o.index, s.id));
  });
  const idx = [...byIndex.keys()].sort((a, b) => a - b);
  const gaps = idx.length && idx.some((v, i) => v !== idx[0] + i);
  if (!idx.length) add("PASS", "index numbers consistent", "no running index in this video");
  else add(conflicts.length ? "FAIL" : gaps ? "WARN" : "PASS", "index numbers consistent", conflicts.join("; ") || `${idx.length} indexed item(s): ${idx.map((i) => `${String(i).padStart(2, "0")} ${byIndex.get(i).label}`).join(", ")}${gaps ? " (numbers skip)" : ""}`);
  return R;
}
