import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, actionAt, actions, color, countUp } from "../lib/anim";
import { Verdict } from "../lib/Overlays";
import { Icon } from "../lib/Icon";

// Two panels side by side (this vs that).
// props: left{icon, title, sub, value, unit, color, verdict:"cross"|"check"}, right{...}, vs (text between)
// beats: left, right (reveal panel; defaults: left at shot start, right on first beat), verdict (both cross/check circles),
//        verdict:left / verdict:right (one side's circle, each on its own judging word; the cross side dims)
export const Split: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const lf = actionAt(shot, beats, "left", 0);
  const rf = actionAt(shot, beats, "right", beats[0] ?? 1e9);
  const vb = actions(shot, beats, "verdict");
  const vAt = (side: number) => vb.find((a) => a.arg === (side ? "right" : "left"))?.frame ?? vb.find((a) => !a.arg)?.frame ?? 1e9;
  const c = style.colors;
  const panel = (d: any, side: number, at: number) => {
    const a = prog(f, at, 10, easeOut);
    const vf = vAt(side);
    const v = prog(f, vf, 10, easeOut);
    const col = color(style, d.color, side ? "gold" : "accent");
    // panels stay inside the side margin on the left and clear of the Instagram column on the right
    const PW = 380, x = side ? 1080 - (style.safe.igColumn?.width ?? 80) - 20 - PW : 100;
    const good = d.verdict === "check";
    return (
      <div style={{ position: "absolute", left: x, top: 640, width: PW, height: 640, opacity: a * (v && !good ? 1 - 0.4 * v : 1),
        transform: `translateX(${(1 - a) * (side ? 120 : -120)}px)` }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 32, border: `3px solid ${col}`, background: "rgba(12,24,58,0.72)",
          boxShadow: good && v ? `0 0 ${50 * v}px ${col}66` : `0 0 20px ${col}22` }} />
        <div style={{ position: "absolute", top: 70, width: PW, display: "flex", justifyContent: "center" }}>
          <Icon name={d.icon || "sparkle"} size={170} color={col} stroke={1.5} draw={prog(f, at, 18)} />
        </div>
        {d.value !== undefined && (
          <div style={{ position: "absolute", top: 280, width: PW, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 800, fontSize: 110, color: col }}>
            {countUp(f, at, 0, d.value, 15).toFixed(d.decimals || 0)}<span style={{ fontSize: 56 }}>{d.unit || ""}</span>
          </div>
        )}
        <div style={{ position: "absolute", top: d.value !== undefined ? 430 : 330, width: PW, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 800,
          fontSize: 44, letterSpacing: "0.1em", color: c.text, padding: "0 20px", boxSizing: "border-box" }}>{d.title}</div>
        {d.sub && <div style={{ position: "absolute", top: d.value !== undefined ? 500 : 400, width: PW, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 500,
          fontSize: 28, color: c.muted, padding: "0 30px", boxSizing: "border-box" }}>{d.sub}</div>}
        {d.verdict && <Verdict f={f} at={vf} kind={good ? "check" : "cross"} x={PW / 2} y={0} style={style} size={92} local />}
      </div>
    );
  };
  return (
    <>
      {panel(p.left || {}, 0, lf)}
      {panel(p.right || {}, 1, rf)}
      {p.vs && (
        <div style={{ position: "absolute", top: 930, left: 0, width: 1060 - (style.safe.igColumn?.width ?? 80) + 80, textAlign: "center", opacity: prog(f, rf, 10), fontFamily: style.fonts.family, fontWeight: 800,
          fontSize: 34, color: c.muted }}>{p.vs}</div>
      )}
    </>
  );
};
