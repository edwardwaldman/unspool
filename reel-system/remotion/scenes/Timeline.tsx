import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, actionAt, color } from "../lib/anim";
import { Icon } from "../lib/Icon";

// Two calendar rows: the same study sessions crammed into one day vs spread out.
// props: days (labels), cram{label, day, sessions}, spaced{label, days[]}
// beats: cram (show the crammed row), space (show the spaced row), win (highlight the spaced row)
export const Timeline: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const days: string[] = p.days || ["M", "T", "W", "T", "F", "S", "S"];
  const cram = p.cram || { label: "CRAM", day: 6, sessions: 4 };
  const spaced = p.spaced || { label: "SPACED", days: [0, 2, 4, 6] };
  const cell = 112, gap = 14;
  const W = days.length * cell + (days.length - 1) * gap;
  const x0 = (1080 - W) / 2;
  const rowY = [700, 1080];
  const cramF = actionAt(shot, beats, "cram", 0);
  const spaceF = actionAt(shot, beats, "space", 1e9);
  const winF = actionAt(shot, beats, "win", 1e9);
  const c = style.colors;
  const row = (y: number, label: string, at: number, blocks: number[], col: string, win: number) => {
    const a = prog(f, at, 10, easeOut);
    return (
      <div style={{ position: "absolute", left: 0, top: 0, opacity: a }}>
        <div style={{ position: "absolute", left: x0, top: y - 70, fontFamily: style.fonts.family, fontWeight: 700, fontSize: 32, letterSpacing: style.labels.tracking,
          color: col, display: "flex", alignItems: "center", gap: 14 }}>
          <Icon name={label === cram.label ? "bolt" : "calendar"} size={40} color={col} stroke={2} />{label}
        </div>
        {days.map((d, i) => {
          const n = blocks.filter((b) => b === i).length;
          return (
            <div key={i} style={{ position: "absolute", left: x0 + i * (cell + gap), top: y, width: cell, height: 230, borderRadius: 14,
              border: `2px solid ${c.dim}`, background: "rgba(10,20,48,0.6)" }}>
              <div style={{ position: "absolute", top: 10, width: cell, textAlign: "center", fontFamily: style.fonts.family, fontWeight: 600, fontSize: 24, color: c.muted }}>{d}</div>
              {Array.from({ length: n }).map((_, k) => {
                const bp = prog(f, at + 4 + k * 3 + i * 2, 10, easeOut);
                return <div key={k} style={{ position: "absolute", left: 14, width: cell - 28, height: 34, borderRadius: 8, bottom: 14 + k * 42,
                  background: col, opacity: bp, transform: `translateY(${(1 - bp) * -60}px)`, boxShadow: win ? `0 0 ${24 * win}px ${col}` : undefined }} />;
              })}
            </div>
          );
        })}
      </div>
    );
  };
  const cramBlocks = Array.from({ length: cram.sessions || 4 }).map(() => cram.day ?? 6);
  return (
    <>
      {row(rowY[0], cram.label, cramF, cramBlocks, color(style, cram.color, "loss"), 0)}
      {row(rowY[1], spaced.label, spaceF, spaced.days, color(style, spaced.color, "gold"), prog(f, winF, 10, easeOut))}
      {winF < 1e8 && (
        <div style={{ position: "absolute", top: rowY[1] + 260, width: 1080, textAlign: "center", opacity: prog(f, winF, 10, easeOut),
          fontFamily: style.fonts.family, fontWeight: 600, fontSize: 30, letterSpacing: style.labels.tracking, color: c.text }}>{p.winLabel || "SAME HOURS"}</div>
      )}
    </>
  );
};
