import React from "react";
import { Easing } from "remotion";
import { prog, easeOut, actions, color } from "./anim";
import { Icon } from "./Icon";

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

// Shot-level overlays: shot.overlays = [{type: "pill"|"spec"|"verdict"|"rings", ...}]. Beat actions `show:<k>` and
// `hide:<k>` reveal / remove overlay k; an overlay with no show beat is there from the shot start.
export const Overlays: React.FC<{ shot: any; f: number; beats: number[]; style: any }> = ({ shot, f, beats, style }) => {
  const list: any[] = shot.overlays || [];
  if (!list.length) return null;
  const shows = actions(shot, beats, "show"), hides = actions(shot, beats, "hide");
  return (
    <>
      {list.map((o, k) => {
        const at = shows.find((s) => s.arg === String(k))?.frame ?? 0;
        const hideAt = hides.find((s) => s.arg === String(k))?.frame ?? 1e9;
        if (o.type === "pill") return <Pill key={k} f={f} at={at} x={o.x} y={o.y} text={o.text} index={o.index} anchor={o.anchor} style={style} hideAt={hideAt} color={o.color} />;
        if (o.type === "spec") return <Spec key={k} f={f} at={at} o={o} style={style} hideAt={hideAt} />;
        if (o.type === "verdict") return <Verdict key={k} f={f} at={at} kind={o.kind === "check" ? "check" : "cross"} x={o.x} y={o.y} size={o.size} style={style} hideAt={hideAt} />;
        if (o.type === "rings") return <Rings key={k} f={f} at={at} points={o.points || []} r={o.r} color={o.color} style={style} hideAt={hideAt} />;
        return null;
      })}
    </>
  );
};
