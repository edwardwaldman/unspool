import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, actionAt, color, countUp } from "../lib/anim";
import { Icon } from "../lib/Icon";

// Two panels side by side (this vs that).
// props: left{icon, title, sub, value, unit, color, verdict:"cross"|"check"}, right{...}, vs (text between)
// beats: left, right (reveal panel; defaults: left at shot start, right on first beat), verdict (show cross/check marks)
export const Split: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const lf = actionAt(shot, beats, "left", 0);
  const rf = actionAt(shot, beats, "right", beats[0] ?? 1e9);
  const vf = actionAt(shot, beats, "verdict", 1e9);
  const c = style.colors;
  const panel = (d: any, side: number, at: number) => {
    const a = prog(f, at, 10, easeOut);
    const v = prog(f, vf, 10, easeOut);
    const col = color(style, d.color, side ? "gold" : "accent");
    const x = side ? 560 : 100;
    const good = d.verdict === "check";
    return (
      <div style={{ position: "absolute", left: x, top: 640, width: 420, height: 640, opacity: a * (v && !good ? 1 - 0.4 * v : 1),
        transform: `translateX(${(1 - a) * (side ? 120 : -120)}px)` }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 32, border: `3px solid ${col}`, background: "rgba(12,24,58,0.72)",
          boxShadow: good && v ? `0 0 ${50 * v}px ${col}66` : `0 0 20px ${col}22` }} />
        <div style={{ position: "absolute", top: 70, width: 420, display: "flex", justifyContent: "center" }}>
          <Icon name={d.icon || "sparkle"} size={170} color={col} stroke={1.5} draw={prog(f, at, 18)} />
        </div>
        {d.value !== undefined && (
          <div style={{ position: "absolute", top: 280, width: 420, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 800, fontSize: 110, color: col }}>
            {countUp(f, at, 0, d.value, 15).toFixed(d.decimals || 0)}<span style={{ fontSize: 56 }}>{d.unit || ""}</span>
          </div>
        )}
        <div style={{ position: "absolute", top: d.value !== undefined ? 430 : 330, width: 420, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 800,
          fontSize: 44, letterSpacing: "0.1em", color: c.text, padding: "0 20px", boxSizing: "border-box" }}>{d.title}</div>
        {d.sub && <div style={{ position: "absolute", top: d.value !== undefined ? 500 : 400, width: 420, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 500,
          fontSize: 28, color: c.muted, padding: "0 30px", boxSizing: "border-box" }}>{d.sub}</div>}
        {d.verdict && v > 0 && (
          <div style={{ position: "absolute", top: -44, left: 210 - 44, width: 88, height: 88, borderRadius: 44, background: good ? c.gold : c.loss,
            display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.5 + 0.5 * v})`, opacity: v }}>
            <Icon name={good ? "check" : "cross"} size={54} color="#0B1530" stroke={3.2} />
          </div>
        )}
      </div>
    );
  };
  return (
    <>
      {panel(p.left || {}, 0, lf)}
      {panel(p.right || {}, 1, rf)}
      {p.vs && (
        <div style={{ position: "absolute", top: 930, width: 1080, textAlign: "center", opacity: prog(f, rf, 10), fontFamily: style.fonts.family, fontWeight: 800,
          fontSize: 34, color: c.muted }}>{p.vs}</div>
      )}
    </>
  );
};
