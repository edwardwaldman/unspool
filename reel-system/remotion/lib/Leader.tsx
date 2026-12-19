import React from "react";
import { prog, easeOut } from "./anim";

// Thin white leader line from an anchor point to a small-caps label.
// Coordinates are absolute canvas pixels. `at` is the frame (relative) it starts drawing.
export const Leader: React.FC<{
  f: number; at: number; from: [number, number]; to: [number, number]; text: string;
  style: any; align?: "left" | "right"; color?: string; sub?: string;
}> = ({ f, at, from, to, text, style, align, color, sub }) => {
  const p = prog(f, at, 12, easeOut);
  const t = prog(f, at + 6, 10, easeOut);
  if (p <= 0) return null;
  const [x1, y1] = from;
  const side = align || (to[0] >= x1 ? "left" : "right");
  // keep the label inside the side margins and below the top safe zone (rules/visuals.md)
  const fs = style.labels.fontSize, margin = style.safe.side;
  const chars = Math.max(text.length, sub ? sub.length * 0.8 : 0);
  const w = chars * fs * 0.68 + Math.max(0, chars - 1) * fs * 0.2;
  let x2 = to[0], y2 = to[1];
  y2 = Math.max(y2, style.safe.top + fs + 30 + (sub ? fs + 4 : 0));
  // below the top of Instagram's like/comment/share column, the right limit moves in by the column's width
  const ig = style.safe.igColumn;
  const rightLimit = ig && y2 > ig.top ? 1080 - ig.width - 16 : 1080 - margin;
  if (side === "right") x2 = Math.max(x2, margin + w); else x2 = Math.min(x2, rightLimit - w);
  const lw = style.labels.lineWidth;
  const elbow = 46; // short horizontal run under the label
  // where the leader meets the elbow: the label's near end, or (when clamping pushed the label past the anchor)
  // the point above the anchor, so the line never runs up into the text
  let lx = x2;
  if (side === "left" && x1 > x2) lx = Math.min(x1, x2 + w);
  if (side === "right" && x1 < x2) lx = Math.max(x1, x2 - w);
  const ex = side === "left" ? Math.max(x2 + elbow, lx) : Math.min(x2 - elbow, lx);
  const c = color || style.colors.text;
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <circle cx={x1} cy={y1} r={6 * p} fill={c} />
        <circle cx={x1} cy={y1} r={13 * p} fill="none" stroke={c} strokeOpacity={0.35} strokeWidth={lw} />
        <line x1={x1} y1={y1} x2={x1 + (lx - x1) * p} y2={y1 + (y2 - y1) * p} stroke={c} strokeWidth={lw} strokeOpacity={0.9} />
        {p >= 1 && <line x1={lx} y1={y2} x2={lx + ((lx === x2 ? ex : x2) - lx) * t} y2={y2} stroke={c} strokeWidth={lw} strokeOpacity={0.9} />}
      </svg>
      <div style={{
        // the whole label block (text + sub) sits above the elbow line, so the line never crosses it
        position: "absolute", top: y2 - style.labels.fontSize - 12 - (sub ? style.labels.fontSize * 0.8 * 1.25 + 4 : 0),
        ...(side === "left" ? { left: x2 } : { right: 1080 - x2 }),
        textAlign: side === "left" ? "left" : "right",
        opacity: t, transform: `translateY(${(1 - t) * 8}px)`,
        fontFamily: style.fonts.family, fontWeight: style.fonts.labelWeight, fontSize: style.labels.fontSize,
        letterSpacing: style.labels.tracking, color: c, textTransform: "uppercase", whiteSpace: "nowrap",
      }}>
        {text}
        {sub && <div style={{ fontSize: style.labels.fontSize * 0.8, color: style.colors.muted, marginTop: 4, letterSpacing: "0.12em" }}>{sub}</div>}
      </div>
    </>
  );
};
