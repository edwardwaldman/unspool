import React from "react";
import { Easing } from "remotion";
import { prog, easeOut, actions, color } from "./anim";
import { Icon } from "./Icon";
import { viewAt, mapPt, View } from "./view";

// Annotation layer shared by every scene: label pills (with optional running index), spec callouts, right/wrong
// verdict circles and ring markers. Coordinates are canvas pixels in the shot's own space (they move with the camera).
// Every element is clamped inside the side margins, the top/bottom safe zones and clear of the right-hand
// Instagram column (rules/visuals.md).

export const easeBack = Easing.bezier(0.34, 1.56, 0.64, 1); // one overshoot, then settle

const pad2 = (n: number) => String(n).padStart(2, "0");

// Clamp a box (x = left, y = top) into the allowed area for text/graphics.
export function clampBox(style: any, x: number, y: number, w: number, h: number) {
  const side = style.safe.side, ig = style.safe.igColumn || { width: 140, top: 1000 };
  const bottomLimit = 1920 - style.safe.bottom;
  const right = y + h > ig.top ? 1080 - ig.width - 16 : 1080 - side;
  const cx = Math.min(Math.max(x, side), right - w);
  const cy = Math.min(Math.max(y, style.safe.top + 8), bottomLimit - h - 8);
  return { x: cx, y: cy };
}

export const pillSize = (style: any, text: string, index?: number | null) => {
  const ps = style.pill;
  const w = text.length * ps.fontSize * 0.56 + 2 * ps.padX + (index != null ? ps.indexSize * 1.4 + 8 : 0);
  const h = ps.fontSize * 1.25 + 2 * ps.padY;
  return { w, h };
};

// A small dark translucent rounded pill with white sentence-case text, an optional superscript index ("02"), and an
// optional thin leader line to a dot on the thing it names. (x, y) is the pill's centre.
export const Pill: React.FC<{
  f: number; at: number; x: number; y: number; text: string; style: any; index?: number | null; indexAt?: number;
  anchor?: [number, number] | null; hideAt?: number; highlight?: number; color?: string;
}> = ({ f, at, x, y, text, style, index, indexAt, anchor, hideAt = 1e9, highlight = 0, color: col }) => {
  const ps = style.pill;
  const lineP = anchor ? prog(f, at, 7, easeOut) : 1;
  const pIn = prog(f, at + (anchor ? 4 : 0), 9, easeBack);
  const out = prog(f, hideAt, 6, easeOut);
  if (f < at || out >= 1) return null;
  const { w, h } = pillSize(style, text, index);
  const b = clampBox(style, x - w / 2, y - h / 2, w, h);
  const cx = b.x + w / 2, cy = b.y + h / 2;
  const ip = index != null ? prog(f, indexAt ?? at, 8, easeBack) : 0;
  // leader end: the pill edge facing the anchor
  let ex = cx, ey = cy;
  if (anchor) {
    const dx = anchor[0] - cx, dy = anchor[1] - cy;
    if (Math.abs(dy) * w > Math.abs(dx) * h) { ey = dy > 0 ? b.y + h : b.y; ex = Math.min(Math.max(anchor[0], b.x + 18), b.x + w - 18); }
    else { ex = dx > 0 ? b.x + w : b.x; ey = cy; }
  }
  const lc = col ? color(style, col) : "#FFFFFF";
  const op = 1 - out;
  return (
    <>
      {anchor && (
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: op }}>
          <circle cx={anchor[0]} cy={anchor[1]} r={ps.dot * Math.min(1, lineP * 2)} fill={lc} />
          <circle cx={anchor[0]} cy={anchor[1]} r={ps.dot * 2.2 * lineP} fill="none" stroke={lc} strokeOpacity={0.35} strokeWidth={ps.lineWidth} />
          <line x1={anchor[0]} y1={anchor[1]} x2={anchor[0] + (ex - anchor[0]) * lineP} y2={anchor[1] + (ey - anchor[1]) * lineP}
            stroke={lc} strokeOpacity={0.85} strokeWidth={ps.lineWidth} />
        </svg>
      )}
      <div style={{
        position: "absolute", left: b.x, top: b.y, width: w, height: h, boxSizing: "border-box",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        borderRadius: ps.radius, background: ps.bg, border: `1.5px solid ${highlight ? style.colors.accent : ps.border}`,
        boxShadow: `0 10px 30px rgba(0,0,0,0.45)${highlight ? `, 0 0 ${24 * highlight}px ${style.colors.accent}88` : ""}`,
        backdropFilter: "blur(6px)", opacity: Math.min(1, pIn * 1.4) * op, transform: `scale(${0.8 + 0.2 * pIn})`,
        fontFamily: style.fonts.family, fontWeight: ps.weight, fontSize: ps.fontSize, color: "#fff", whiteSpace: "nowrap",
      }}>
        {index != null && (
          <span style={{ fontSize: ps.indexSize, fontWeight: 600, color: style.colors.muted, alignSelf: "flex-start", marginTop: 2,
            fontVariantNumeric: "tabular-nums", letterSpacing: "0.04em", opacity: ip, transform: `scale(${0.6 + 0.4 * ip})` }}>{pad2(index)}</span>
        )}
        <span>{text}</span>
      </div>
    </>
  );
};

export const specSize = (style: any, o: any) => {
  const s = style.spec;
  const num = String(o.value ?? "");
  const w1 = num.length * s.numberSize * 0.6 + (o.unit ? o.unit.length * s.unitSize * 0.56 + 10 : 0);
  const w2 = (o.sub || "").length * s.subSize * 0.56;
  return { w: Math.max(w1, w2) + 2 * s.padX, h: s.numberSize * 1.02 + (o.sub ? s.subSize * 1.5 : 0) + 2 * s.padY };
};

// Spec callout: BIG number + small unit + tiny sub-line ("24-pin" / "> motherboard"). (x, y) is the top-left corner.
// A numeric value counts up over countUpFrames unless `count: false`.
export const Spec: React.FC<{ f: number; at: number; o: any; style: any; hideAt?: number }> = ({ f, at, o, style, hideAt = 1e9 }) => {
  const s = style.spec;
  if (f < at) return null;
  const pIn = prog(f, at, 9, easeBack);
  const out = prog(f, hideAt, 6, easeOut);
  if (out >= 1) return null;
  const { w, h } = specSize(style, o);
  const b = clampBox(style, o.x ?? 120, o.y ?? 600, w, h);
  const numeric = typeof o.value === "number" && o.count !== false;
  const dec = o.decimals ?? 0;
  const v = numeric ? (o.from ?? 0) + (o.value - (o.from ?? 0)) * prog(f, at, style.motion.countUpFrames, easeOut) : o.value;
  const col = color(style, o.color, "gold");
  const sub = String(o.sub || "");
  const chevron = sub.startsWith(">");
  return (
    <div style={{
      position: "absolute", left: b.x, top: b.y, minWidth: w, boxSizing: "border-box", padding: `${s.padY}px ${s.padX}px`,
      borderRadius: s.radius, background: s.bg, border: "1.5px solid rgba(255,255,255,0.12)", boxShadow: "0 16px 40px rgba(0,0,0,0.45)",
      backdropFilter: "blur(6px)", opacity: Math.min(1, pIn * 1.4) * (1 - out), transform: `scale(${0.82 + 0.18 * pIn})`, transformOrigin: "left top",
      fontFamily: style.fonts.family,
    }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, whiteSpace: "nowrap" }}>
        <span style={{ fontSize: s.numberSize, fontWeight: style.fonts.numberWeight, color: col, lineHeight: 1, letterSpacing: "-0.03em",
          fontVariantNumeric: "tabular-nums", textShadow: `0 0 30px ${col}44` }}>{numeric ? (v as number).toFixed(dec) : v}</span>
        {o.unit && <span style={{ fontSize: s.unitSize, fontWeight: 600, color: style.colors.text, opacity: 0.9 }}>{o.unit}</span>}
      </div>
      {sub && (
        <div style={{ marginTop: 6, fontSize: s.subSize, fontWeight: 500, color: style.colors.muted, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 8 }}>
          {chevron && <span style={{ color: style.colors.text, opacity: 0.7 }}>›</span>}{chevron ? sub.slice(1).trim() : sub}
        </div>
      )}
    </div>
  );
};

// Right / wrong verdict: a filled circle with a check (green) or a cross (soft red) that pops on with one overshoot
// and a ring pulse. (x, y) is the centre.
export const Verdict: React.FC<{ f: number; at: number; kind: "check" | "cross"; x: number; y: number; style: any; size?: number; hideAt?: number; local?: boolean }> = ({
  f, at, kind, x, y, style, size, hideAt = 1e9, local = false,
}) => {
  if (f < at) return null;
  const S = size || style.verdict.size;
  const p = prog(f, at, 10, easeBack);
  const draw = prog(f, at + 3, 9, easeOut);
  const pulse = prog(f, at, 18, easeOut);
  const out = prog(f, hideAt, 6, easeOut);
  if (out >= 1) return null;
  const col = kind === "check" ? style.colors.good : style.colors.loss;
  // `local`: x/y are inside a parent box (no canvas clamping)
  const b = local ? { x: x - S / 2, y: y - S / 2 } : clampBox(style, x - S / 2, y - S / 2, S, S);
  return (
    <div style={{ position: "absolute", left: b.x, top: b.y, width: S, height: S, opacity: (1 - out) * Math.min(1, p * 2) }}>
      <div style={{ position: "absolute", inset: -S * 0.35 * pulse, borderRadius: "50%", border: `3px solid ${col}`, opacity: 0.6 * (1 - pulse) }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: col, transform: `scale(${p})`,
        boxShadow: `0 0 34px ${col}88, 0 10px 24px rgba(0,0,0,0.45)`, display: "flex", alignItems: "center", justifyContent: "center",
        border: "3px solid rgba(255,255,255,0.85)" }}>
        <Icon name={kind} size={S * 0.58} color="#FFFFFF" stroke={3.4} draw={draw} />
      </div>
    </div>
  );
};

// White ring markers popping onto N points, staggered (style.rings.stagger frames apart).
export const Rings: React.FC<{ f: number; at: number; points: [number, number][]; style: any; r?: number; color?: string; hideAt?: number }> = ({
  f, at, points, style, r, color: col, hideAt = 1e9,
}) => {
  if (f < at) return null;
  const R = r || style.rings.radius;
  const out = prog(f, hideAt, 6, easeOut);
  if (out >= 1) return null;
  const c = col ? color(style, col) : "#FFFFFF";
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: 1 - out }}>
      {points.map(([x, y], k) => {
        const p = prog(f, at + k * style.rings.stagger, 9, easeBack);
        if (p <= 0) return null;
        return (
          <g key={k}>
            <circle cx={x} cy={y} r={R * (0.4 + 0.6 * p)} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={style.rings.stroke + 3} />
            <circle cx={x} cy={y} r={R * (0.4 + 0.6 * p)} fill="none" stroke={c} strokeWidth={style.rings.stroke} opacity={Math.min(1, p * 1.5)} />
          </g>
        );
      })}
    </svg>
  );
};

// Flow: blood (or anything) moving along a polyline. The path draws on from its first point, then dots stream along
// it with a soft glow and an arrowhead at the front. kind "poor" = oxygen-poor blue, "rich" = oxygen-rich red-gold
// (style.flow). Points are canvas pixels in the shot's space (already through the in-shot camera).
const along = (pts: [number, number][]) => {
  const seg: number[] = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = seg[seg.length - 1] || 1;
  const at = (s: number): [number, number, number] => {
    const t = Math.min(Math.max(s, 0), L);
    let i = 1;
    while (i < seg.length - 1 && seg[i] < t) i++;
    const a = pts[i - 1], b = pts[i], k = (t - seg[i - 1]) / Math.max(1e-6, seg[i] - seg[i - 1]);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])];
  };
  return { L, at };
};

export const Flow: React.FC<{ f: number; at: number; points: [number, number][]; style: any; kind?: string; hideAt?: number; dots?: number; speed?: number; z?: number }> = ({
  f, at, points, style, kind = "poor", hideAt = 1e9, dots, speed, z = 1,
}) => {
  if (f < at || points.length < 2) return null;
  const fl = style.flow || {};
  const out = prog(f, hideAt, 8, easeOut);
  if (out >= 1) return null;
  const { L, at: pos } = along(points);
  const shown = L * prog(f, at, fl.drawFrames ?? 16, easeOut);
  const cols: string[] = kind === "rich" ? fl.rich || ["#FF6B5B", "#F5B83D"] : [fl.poor || "#5B8CFF"];
  const main = cols[0];
  const n = dots ?? Math.max(3, Math.round(L / (fl.spacing ?? 64)));
  const v = (speed ?? fl.speed ?? 7) * z;
  const W = (fl.width ?? 8) * Math.min(1.4, z);
  // revealed part of the path, as a polyline
  const vis: [number, number][] = [points[0]];
  { let acc = 0; for (let i = 1; i < points.length; i++) { const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]); if (acc + d <= shown) { vis.push(points[i]); acc += d; } else { const q = pos(shown); vis.push([q[0], q[1]]); break; } } }
  const head = pos(shown);
  const dPath = vis.map((p, i) => `${i ? "L" : "M"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const A = 16 * Math.min(1.4, z);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: 1 - out }}>
      <defs><filter id="flowglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter></defs>
      <path d={dPath} fill="none" stroke="#040A1E" strokeOpacity={0.55} strokeWidth={W * 2.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d={dPath} fill="none" stroke={main} strokeOpacity={0.3} strokeWidth={W * 1.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d={dPath} fill="none" stroke={main} strokeOpacity={0.55} strokeWidth={W * 0.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${W * 1.2} ${W * 1.6}`} strokeDashoffset={-(f - at) * v} />
      {Array.from({ length: n }).map((_, k) => {
        const s = (((f - at) * v + (k * L) / n) % L + L) % L;
        if (s > shown) return null;
        const [x, y] = pos(s);
        const c = cols[k % cols.length];
        const fade = Math.min(1, s / 30, (L - s) / 30);
        return (
          <g key={k} opacity={fade}>
            <circle cx={x} cy={y} r={W * 1.5} fill={c} opacity={0.6} filter="url(#flowglow)" />
            <circle cx={x} cy={y} r={W * 0.95} fill={c} stroke="#FFFFFF" strokeWidth={2.5} />
          </g>
        );
      })}
      {shown > 4 && (
        <g transform={`translate(${head[0]} ${head[1]}) rotate(${(head[2] * 180) / Math.PI})`}>
          <path d={`M ${A * 0.9} 0 L ${-A * 0.6} ${-A * 0.75} L ${-A * 0.25} 0 L ${-A * 0.6} ${A * 0.75} Z`} fill={main} stroke="rgba(255,255,255,0.85)" strokeWidth={2} strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
};

// A glyph in a soft dark disc with an optional small label under it (for an off-screen destination: lungs, body...).
export const Glyph: React.FC<{ f: number; at: number; o: any; style: any; hideAt?: number; x: number; y: number }> = ({ f, at, o, style, hideAt = 1e9, x, y }) => {
  if (f < at) return null;
  const p = prog(f, at, 10, easeBack), out = prog(f, hideAt, 6, easeOut);
  if (out >= 1) return null;
  const S = o.size ?? 110;
  const b = clampBox(style, x - S / 2, y - S / 2, S, S + (o.text ? 40 : 0));
  const c = color(style, o.color, "accent");
  return (
    <div style={{ position: "absolute", left: b.x, top: b.y, width: S, opacity: Math.min(1, p * 1.5) * (1 - out), transform: `scale(${0.7 + 0.3 * p})` }}>
      <div style={{ width: S, height: S, borderRadius: "50%", background: "rgba(8,14,32,0.78)", border: `2px solid ${c}`, boxShadow: `0 0 30px ${c}55`,
        display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon name={o.name || "sparkle"} size={S * 0.58} color={c} stroke={2} />
      </div>
      {o.text && <div style={{ marginTop: 8, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 600, fontSize: 24, color: style.colors.text, whiteSpace: "nowrap", marginLeft: -60, marginRight: -60 }}>{o.text}</div>}
    </div>
  );
};

// Shot-level overlays: shot.overlays = [{type: "pill"|"spec"|"verdict"|"rings"|"flow"|"glyph", ...}]. Beat actions
// `show:<k>` and `hide:<k>` reveal / remove overlay k; an overlay with no show beat is there from the shot start.
// Coordinates are in the shot's world: they go through the in-shot camera (`cam` beats, lib/view.ts) and are then
// clamped in screen space, so sizes stay the same while the view moves. A pill, spec, verdict or glyph with
// `fixed: true` keeps its x, y in screen space instead (a callout that must stay clear of the captions while the camera
// pushes in); a pill's anchor still goes through the view.
export const Overlays: React.FC<{ shot: any; f: number; beats: number[]; style: any }> = ({ shot, f, beats, style }) => {
  const list: any[] = shot.overlays || [];
  if (!list.length) return null;
  const shows = actions(shot, beats, "show"), hides = actions(shot, beats, "hide");
  const V: View = viewAt(shot, beats, f, style);
  const M = (x: number, y: number) => mapPt(V, x, y);
  return (
    <>
      {list.map((o, k) => {
        const at = shows.find((s) => s.arg === String(k))?.frame ?? 0;
        const hideAt = hides.find((s) => s.arg === String(k))?.frame ?? 1e9;
        // `fixed: true`: the overlay's own position is in screen space (it stays put while cam beats move the view);
        // its anchor still follows the world, so the leader keeps pointing at the part
        const MO = (x: number, y: number): [number, number] => (o.fixed ? [x, y] : M(x, y));
        if (o.type === "pill") {
          const [x, y] = MO(o.x, o.y);
          return <Pill key={k} f={f} at={at} x={x} y={y} text={o.text} index={o.index} anchor={o.anchor ? M(o.anchor[0], o.anchor[1]) : null} style={style} hideAt={hideAt} color={o.color} />;
        }
        if (o.type === "spec") { const [x, y] = MO(o.x ?? 120, o.y ?? 600); return <Spec key={k} f={f} at={at} o={{ ...o, x, y }} style={style} hideAt={hideAt} />; }
        if (o.type === "verdict") { const [x, y] = MO(o.x, o.y); return <Verdict key={k} f={f} at={at} kind={o.kind === "check" ? "check" : "cross"} x={x} y={y} size={o.size} style={style} hideAt={hideAt} />; }
        if (o.type === "rings") return <Rings key={k} f={f} at={at} points={(o.points || []).map((p: number[]) => M(p[0], p[1]))} r={(o.r || style.rings.radius) * V.z} color={o.color} style={style} hideAt={hideAt} />;
        if (o.type === "flow") return <Flow key={k} f={f} at={at} points={(o.points || []).map((p: number[]) => M(p[0], p[1]))} kind={o.kind} dots={o.dots} speed={o.speed} z={V.z} style={style} hideAt={hideAt} />;
        if (o.type === "glyph") { const [x, y] = MO(o.x, o.y); return <Glyph key={k} f={f} at={at} o={o} x={x} y={y} style={style} hideAt={hideAt} />; }
        return null;
      })}
    </>
  );
};
