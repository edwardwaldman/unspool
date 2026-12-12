import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, actions, color } from "../lib/anim";
import { Icon } from "../lib/Icon";

// Big kinetic type in the stage area, one line per beat.
// props: lines[{text, color, size, icon}]
// beats: line:<k> (show line k; without line beats, line 0 shows at shot start and line k on beat k-1), strike:<k> (strike line k through)
export const Kinetic: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const lines = p.lines || [];
  const lb = actions(shot, beats, "line");
  const strikes = actions(shot, beats, "strike");
  const at = (k: number) => {
    const b = lb.find((x) => x.arg === String(k));
    if (b) return b.frame;
    if (lb.length) return k === 0 ? 0 : 1e9;
    return k === 0 ? 0 : beats[k - 1] ?? 1e9;
  };
  const totalH = lines.reduce((a: number, l: any) => a + (l.size || 120) * 1.15, 0);
  let y = 980 - totalH / 2;
  return (
    <>
      {lines.map((l: any, k: number) => {
        const a = at(k);
        const pIn = prog(f, a, 9, easeOut);
        const size = l.size || 120;
        const top = y; y += size * 1.15;
        const st = strikes.find((s) => s.arg === String(k));
        const sp = st ? prog(f, st.frame, 8, easeOut) : 0;
        const col = color(style, l.color, "text");
        return (
          <div key={k} style={{ position: "absolute", top, left: 0, width: 1080, display: "flex", justifyContent: "center", opacity: pIn * (sp ? 1 - 0.45 * sp : 1),
            transform: `translateY(${(1 - pIn) * 40}px) scale(${0.86 + 0.14 * pIn})` }}>
            <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 24, fontFamily: style.fonts.family, fontWeight: 800, fontSize: size,
              lineHeight: 1.05, letterSpacing: "-0.02em", color: col, textShadow: l.color ? `0 0 40px ${col}55` : undefined }}>
              {l.icon && <Icon name={l.icon} size={size * 0.8} color={col} stroke={2} />}
              {l.text}
              {st && sp > 0 && <div style={{ position: "absolute", left: -12, top: "52%", height: 10, borderRadius: 5, width: `calc(${sp * 100}% + 24px)`, background: style.colors.loss }} />}
            </div>
          </div>
        );
      })}
    </>
  );
};
