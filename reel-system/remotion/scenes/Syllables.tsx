import React from "react";
import { random } from "remotion";
import { SceneProps } from "../types";
import { prog, easeOut, actionAt, actions, color } from "../lib/anim";
import { Leader } from "../lib/Leader";
import { Icon } from "../lib/Icon";

// Grid of flash cards with nonsense syllables.
// props: items[], label (leader text), cols
// beats: learn (cards flip in, staggered; default shot start), fade:<pct> (that share of cards fades to red/dim), timer (stopwatch badge + leader), label
export const Syllables: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const items: string[] = p.items || ["DAX", "BOK", "ZUF", "KEM", "LIP", "ROV", "TAS", "WUG", "FEN", "JOP", "MIK", "SUD"];
  const cols = p.cols || 3;
  const cw = 230, ch = 132, gx = 34, gy = 30;
  const rows = Math.ceil(items.length / cols);
  const W = cols * cw + (cols - 1) * gx, H = rows * ch + (rows - 1) * gy;
  const x0 = (1080 - W) / 2, y0 = 960 - H / 2 + 20;
  const learnF = actionAt(shot, beats, "learn", 0);
  const fade = actions(shot, beats, "fade").filter((a) => f >= a.frame).pop();
  const order = items.map((_, i) => i).sort((a, b) => random(`syl${a}`) - random(`syl${b}`));
  const nFade = fade ? Math.round((Number(fade.arg || 60) / 100) * items.length) : 0;
  const timerF = actionAt(shot, beats, "timer");
  const labelF = actionAt(shot, beats, "label", learnF + 10);
  return (
    <>
      {items.map((s, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const inP = prog(f, learnF + i * 2, 10, easeOut);
        const rank = order.indexOf(i);
        const fp = fade && rank < nFade ? prog(f, fade.frame + rank * 2, 10, easeOut) : 0;
        return (
          <div key={i} style={{
            position: "absolute", left: x0 + c * (cw + gx), top: y0 + r * (ch + gy), width: cw, height: ch, borderRadius: 18,
            border: `3px solid ${fp ? style.colors.loss : style.colors.accent}`, background: "rgba(16,32,74,0.75)",
            boxShadow: fp ? "none" : `0 0 26px ${style.colors.accentSoft}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: style.fonts.family, fontWeight: 800, fontSize: 60, letterSpacing: "0.08em",
            color: style.colors.text, opacity: inP * (1 - 0.72 * fp),
            transform: `translateY(${(1 - inP) * 40 + fp * 14}px) rotateX(${(1 - inP) * 70}deg) scale(${1 - 0.08 * fp})`,
            filter: fp ? `blur(${fp * 3}px)` : undefined,
          }}>{s}</div>
        );
      })}
      {p.label && <Leader f={f} at={labelF} from={[x0 + W - 30, y0 + 6]} to={[x0 + W - 120, y0 - 120]} align="right" text={p.label} sub={p.sub} style={style} />}
      {timerF < 1e8 && (
        <div style={{ position: "absolute", left: x0 - 10, top: y0 + H + 40, display: "flex", alignItems: "center", gap: 18,
          opacity: prog(f, timerF, 10, easeOut), transform: `translateX(${(1 - prog(f, timerF, 10, easeOut)) * -60}px)` }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, border: `3px solid ${style.colors.gold}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="clock" size={50} color={style.colors.gold} stroke={2} />
          </div>
          <div style={{ fontFamily: style.fonts.family, fontWeight: 600, fontSize: 30, letterSpacing: style.labels.tracking, color: style.colors.text }}>
            {p.timerLabel || "TIME TO RELEARN"}
          </div>
        </div>
      )}
    </>
  );
};
