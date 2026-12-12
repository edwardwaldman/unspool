import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Word } from "../types";
import { Icon } from "./Icon";
import { prog, easeOut } from "./anim";

export type Group = { first: number; last: number; start: number; end: number };

const isNumberish = (w: string) => /\d/.test(w);
const clean = (w: string) => w.replace(/^["“(]+|["”)]+$/g, "");

// 2-3 words at a time; break on punctuation, on long groups, and on pauses.
export function groupWords(words: Word[], maxWords = 3, maxChars = 17): Group[] {
  const groups: Group[] = [];
  let cur: number[] = [];
  const flush = () => {
    if (!cur.length) return;
    groups.push({ first: cur[0], last: cur[cur.length - 1], start: words[cur[0]].start, end: words[cur[cur.length - 1]].end });
    cur = [];
  };
  words.forEach((w, i) => {
    const chars = cur.reduce((a, j) => a + words[j].word.length + 1, 0) + w.word.length;
    const gap = cur.length ? w.start - words[cur[cur.length - 1]].end : 0;
    if (cur.length && (cur.length >= maxWords || chars > maxChars || gap > 0.35)) flush();
    cur.push(i);
    if (/[.,!?;:…]$/.test(w.word) || /\.\.\.$/.test(w.word)) flush();
  });
  flush();
  return groups;
}

export const Captions: React.FC<{ words: Word[]; style: any; icons?: Record<string, string> }> = ({ words, style, icons = {} }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cs = style.captions;
  const groups = React.useMemo(() => groupWords(words, cs.maxWords, cs.maxChars), [words]);
  if (!groups.length) return null;
  // the group on screen: the last group whose first word has started (group 0 shows from frame 0)
  let gi = 0;
  for (let i = 0; i < groups.length; i++) if (groups[i].start <= t + 0.001) gi = i;
  const g = groups[gi];
  const gStartF = gi === 0 ? 0 : Math.round(g.start * fps);
  // current word: last word in the group whose start has passed (first word before it starts)
  let wi = g.first;
  for (let i = g.first; i <= g.last; i++) if (words[i].start <= t + 0.001) wi = i;
  const wStartF = Math.round(words[wi].start * fps);
  const enter = gi === 0 ? 1 : prog(frame, gStartF, 5, easeOut);
  const box = prog(frame, wStartF, 4, easeOut);
  const accent = style.colors.accent;
  const hs = cs.handleSize;
  return (
    <div style={{
      position: "absolute", top: cs.top, left: (1080 - cs.maxWidth) / 2, width: cs.maxWidth,
      display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 22, rowGap: 10,
      fontFamily: style.fonts.family, fontWeight: style.fonts.captionWeight, fontSize: cs.fontSize, lineHeight: cs.lineHeight,
      color: style.colors.text, opacity: enter, transform: `translateY(${(1 - enter) * 16}px)`,
      textShadow: "0 4px 18px rgba(0,0,0,0.55)",
    }}>
      {Array.from({ length: g.last - g.first + 1 }).map((_, k) => {
        const i = g.first + k;
        const w = clean(words[i].word);
        const active = i === wi;
        const icon = icons[String(i)];
        const col = isNumberish(w) ? style.colors[cs.numberColor] || style.colors.gold : style.colors.text;
        return (
          <span key={i} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 12, padding: `${cs.boxPadY}px ${cs.boxPadX}px`, color: col }}>
            {icon && <Icon name={icon} size={cs.iconSize} color={style.colors.gold} stroke={2.1} />}
            <span>{w}</span>
            {active && (
              <span style={{
                position: "absolute", inset: 0, border: `${cs.boxStroke}px solid ${accent}`, borderRadius: 3,
                background: style.colors.accentSoft, opacity: box, transform: `scale(${1.08 - 0.08 * box})`,
                boxShadow: `0 0 24px ${style.colors.accentSoft}`,
              }}>
                {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], j) => (
                  <span key={j} style={{
                    position: "absolute", width: hs, height: hs, background: "#fff", border: `2px solid ${accent}`,
                    left: x ? undefined : -hs / 2 - 1, right: x ? -hs / 2 - 1 : undefined,
                    top: y ? undefined : -hs / 2 - 1, bottom: y ? -hs / 2 - 1 : undefined,
                  }} />
                ))}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
};
