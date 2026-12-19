import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, countUp, actions, actionAt, color } from "../lib/anim";
import { Icon } from "../lib/Icon";

// Vertical comparison bars with count-up values.
// props: bars[{label, value, color, icon, sub}], max, unit ("%"), decimals, title
// beats: title (show the title; default shot start), bar:<i> (grow bar i; bars without a bar beat are there from the start; with no bar beats at all, bars grow on beats in order), win:<i> (glow + check on bar i), dim:<i>
export const Bars: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const bars = p.bars || [];
  const max = p.max || 100;
  const n = bars.length;
  const w = n <= 2 ? 250 : 200;
  const gap = n <= 2 ? 150 : 70;
  const total = n * w + (n - 1) * gap;
  const left0 = (1080 - total) / 2;
  // labels with a sub line need more room above the footnote (baseline 1490)
  const base = bars.some((b: any) => b.sub) ? 1220 : 1290, top = base - 590;
  const H = base - top;
  const barBeats = actions(shot, beats, "bar");
  const at = (i: number) => {
    const b = barBeats.find((x) => x.arg === String(i));
    if (b) return b.frame;
    if (barBeats.length) return 0; // bars without their own beat are there from the start
    return i === 0 ? 0 : beats[i - 1] ?? 1e9;
  };
  const win = actions(shot, beats, "win").filter((a) => f >= a.frame).pop();
  const dims = actions(shot, beats, "dim").filter((a) => f >= a.frame).map((a) => Number(a.arg));
  const axis = prog(f, 0, 10, easeOut);
  const titleF = actionAt(shot, beats, "title", 0);
  const tp = prog(f, titleF, 10, easeOut);
  return (
    <>
      {p.title && (
        <div style={{ position: "absolute", top: top - 150, width: 1080, textAlign: "center", opacity: tp, transform: `scale(${0.9 + 0.1 * tp})`, fontFamily: style.fonts.family,
          fontWeight: 700, fontSize: p.titleSize || 34, letterSpacing: style.labels.tracking, color: p.titleColor ? color(style, p.titleColor) : style.colors.muted }}>{p.title}</div>
      )}
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <line x1={left0 - 60} x2={left0 + total + 60} y1={base} y2={base} stroke={style.colors.muted} strokeWidth={3} opacity={axis} />
      </svg>
      {bars.map((b: any, i: number) => {
        const a = at(i);
        const g = prog(f, a, style.motion.countUpFrames + 4, easeOut);
        const h = (H * b.value) / max * g;
        const c = color(style, b.color, i === n - 1 ? "gold" : "accent");
        const isWin = win && Number(win.arg) === i;
        const wp = isWin ? prog(f, win!.frame, 10, easeOut) : 0;
        const dimmed = dims.includes(i) ? 0.35 : 1;
        const x = left0 + i * (w + gap);
        return (
          <div key={i} style={{ position: "absolute", left: x, top: 0, width: w, height: 1920, opacity: dimmed * Math.max(0.3 * axis, Math.min(1, g * 3)) }}>
            {/* empty slot until the bar grows, so the stage is never blank */}
            <div style={{ position: "absolute", bottom: 1920 - base, width: w, height: H * 0.92, borderRadius: "18px 18px 4px 4px",
              border: `2px dashed ${style.colors.dim}`, opacity: 1 - g }} />
            <div style={{
              position: "absolute", bottom: 1920 - base, width: w, height: h, borderRadius: "18px 18px 4px 4px",
              background: `linear-gradient(180deg, ${c} 0%, ${c}AA 100%)`, boxShadow: `0 0 ${30 + 40 * wp}px ${c}${wp ? "AA" : "55"}`,
            }} />
            <div style={{
              position: "absolute", top: base - h - 118, width: w, textAlign: "center", opacity: g > 0 ? 1 : 0, fontFamily: style.fonts.family, fontWeight: 800,
              fontSize: 96, color: c, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em",
            }}>
              {countUp(f, a, 0, b.value, style.motion.countUpFrames + 4).toFixed(p.decimals || 0)}<span style={{ fontSize: 52 }}>{p.unit || ""}</span>
            </div>
            <div style={{ position: "absolute", top: base + 26, width: w, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              {b.icon && <Icon name={b.icon} size={58} color={c} stroke={1.8} />}
              <div style={{ fontFamily: style.fonts.family, fontWeight: 700, fontSize: 30, letterSpacing: "0.16em", color: style.colors.text, textAlign: "center" }}>{b.label}</div>
              {b.sub && <div style={{ fontFamily: style.fonts.family, fontWeight: 500, fontSize: 24, color: style.colors.muted, textAlign: "center" }}>{b.sub}</div>}
            </div>
            {isWin && (
              <div style={{ position: "absolute", top: base - h - 190, left: w / 2 - 34, transform: `scale(${0.6 + 0.4 * wp})`, opacity: wp }}>
                <div style={{ width: 68, height: 68, borderRadius: 34, background: c, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="check" size={44} color="#0B1530" stroke={3} />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};
