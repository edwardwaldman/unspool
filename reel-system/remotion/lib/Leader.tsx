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
  const [x1, y1] = from; const [x2, y2] = to;
  const side = align || (x2 >= x1 ? "left" : "right");
  const lw = style.labels.lineWidth;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const elbow = 46; // short horizontal run under the label
  const ex = side === "left" ? x2 + elbow : x2 - elbow;
  const c = color || style.colors.text;
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <circle cx={x1} cy={y1} r={6 * p} fill={c} />
        <circle cx={x1} cy={y1} r={13 * p} fill="none" stroke={c} strokeOpacity={0.35} strokeWidth={lw} />
        <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={c} strokeWidth={lw} strokeOpacity={0.9} />
        {p >= 1 && <line x1={x2} y1={y2} x2={x2 + (ex - x2) * t} y2={y2} stroke={c} strokeWidth={lw} strokeOpacity={0.9} />}
      </svg>
      <div style={{
        position: "absolute", top: y2 - style.labels.fontSize - 12,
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
