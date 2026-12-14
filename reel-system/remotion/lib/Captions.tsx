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

// Key words get the selection box. Explicit `caption_keys` (word indices) in shots.json win; otherwise numbers,
// words with a caption icon, and the hook payload word.
export function keySet(words: Word[], keys?: number[], icons: Record<string, string> = {}, hook?: number) {
  if (keys && keys.length) return new Set(keys);
  const s = new Set<number>(Object.keys(icons).map(Number));
  words.forEach((w, i) => { if (isNumberish(w.word)) s.add(i); });
  if (Number.isInteger(hook)) s.add(hook as number);
  return s;
}

// colour (optional): a per-word colour (shots.json caption_colors, word index -> hex) so the box matches the part that
// lights up on that word (processor purple, graphics green, RAM amber, shared memory lime); default the style accent.
const SelectionBox: React.FC<{ p: number; style: any; colour?: string }> = ({ p, style, colour }) => {
  const cs = style.captions, accent = colour || style.colors.accent, hs = cs.handleSize;
  const soft = colour ? colour + "33" : style.colors.accentSoft;
  return (
    <span style={{
      position: "absolute", inset: 0, border: `${cs.boxStroke}px solid ${accent}`, borderRadius: 3,
      background: soft, opacity: p, transform: `scale(${1.08 - 0.08 * p})`, boxShadow: `0 0 24px ${soft}`,
    }}>
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], j) => (
        <span key={j} style={{
          position: "absolute", width: hs, height: hs, background: "#fff", border: `2px solid ${accent}`,
          left: x ? undefined : -hs / 2 - 1, right: x ? -hs / 2 - 1 : undefined,
          top: y ? undefined : -hs / 2 - 1, bottom: y ? -hs / 2 - 1 : undefined,
        }} />
      ))}
    </span>
  );
};

// Captions, one group at a time in the caption band.
// mode "build" (default): the phrase builds word by word. Words not yet spoken are hidden (their space is kept, so the
// line never reflows); spoken words turn dim grey and lighter; the current word is bright white bold; key words keep the
// blue selection box from their first frame to the end of the group.
// mode "box": the older look, all words of the group visible, the box follows every word.
export const Captions: React.FC<{ words: Word[]; style: any; icons?: Record<string, string>; keys?: number[]; hook?: number; colours?: Record<string, string> }> = ({
  words, style, icons = {}, keys, hook, colours,
}) => {
  const cs = style.captions;
  // mode "none": the scene draws its own captions (the spool-ad stage, lib/studio/spoolad.tsx)
  if (cs.mode === "none") return null;
  if (cs.mode === "quiet") return <QuietCaptions words={words} style={style} />;
  return <BuildCaptions words={words} style={style} icons={icons} keys={keys} hook={hook} colours={colours} />;
};

// mode "quiet" (owner reference #4): short sentence chunks (up to captions.quiet.maxWords words, broken at punctuation),
// small white sentence case, centred on captions.quiet.y (about 62% of the height), no box, no colour: in a video with
// a colour code (gold = high utility, blue-grey = low) a gold number or a blue selection box would say something
// false. Words still appear on the frame they are spoken (a 3-frame fade), so captions never run ahead of the voice.
const QuietCaptions: React.FC<{ words: Word[]; style: any }> = ({ words, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const q = style.captions.quiet;
  const groups = React.useMemo(() => groupWords(words, q.maxWords, q.maxChars), [words]);
  if (!groups.length) return null;
  let gi = 0;
  for (let i = 0; i < groups.length; i++) if (groups[i].start <= t + 0.001) gi = i;
  const g = groups[gi];
  const gStartF = gi === 0 ? 0 : Math.round(g.start * fps);
  // a held pause (the gap to the next word over captions.quiet.holdClear s, default 1.0; timing.md 13): the line clears
  // 0.4 s after its last word so the held picture (the product on the brand shot) is read without words over it
  const lastEnd = words[g.last].end, next = words[g.last + 1]?.start;
  const clearAfter = q.holdClear ?? 1.0;
  const leave = next !== undefined && next - lastEnd > clearAfter ? 1 - prog(frame, Math.round((lastEnd + 0.4) * fps), 6, easeOut) : 1;
  const enter = (gi === 0 ? 1 : prog(frame, gStartF - 1, 4, easeOut)) * leave;
  const h = 2 * q.fontSize * q.lineHeight;
  // scrim (captions.quiet.scrim, 0-1): a soft dark ellipse behind the words, as wide as the chunk, so a quiet caption
  // stays readable over busy picture (textbook text, a lit desk) without becoming a box
  const chars = Array.from({ length: g.last - g.first + 1 }).reduce((n: number, _, k) => n + clean(words[g.first + k].word).length + 1, 0);
  const lines = chars * q.fontSize * 0.5 > q.maxWidth ? 2 : 1;
  const sw = Math.min(q.maxWidth + 140, (lines === 2 ? q.maxWidth : chars * q.fontSize * 0.5) + 200), sh = lines * q.fontSize * q.lineHeight + 90;
  return (
    <>
    {q.scrim ? <div style={{ position: "absolute", left: 540 - sw / 2, width: sw, top: q.y - sh / 2, height: sh, opacity: enter * q.scrim,
      background: "radial-gradient(ellipse closest-side, rgba(8,6,4,0.85) 0%, rgba(8,6,4,0.6) 55%, rgba(8,6,4,0) 100%)" }} /> : null}
    <div style={{
      position: "absolute", top: q.y - h / 2, height: h, left: (1080 - q.maxWidth) / 2, width: q.maxWidth,
      display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", columnGap: q.fontSize * 0.28,
      fontFamily: style.fonts.family, fontWeight: q.weight, fontSize: q.fontSize, lineHeight: q.lineHeight, letterSpacing: "-0.01em",
      color: q.color || style.colors.text, opacity: enter, textShadow: q.shadow,
    }}>
      {Array.from({ length: g.last - g.first + 1 }).map((_, k) => {
        const i = g.first + k;
        const wf = Math.round(words[i].start * fps);
        const op = gi === 0 && i === g.first ? 1 : prog(frame, wf - 1, 3, easeOut);
        return <span key={i} style={{ opacity: op }}>{clean(words[i].word)}</span>;
      })}
    </div>
    </>
  );
};

const BuildCaptions: React.FC<{ words: Word[]; style: any; icons?: Record<string, string>; keys?: number[]; hook?: number; colours?: Record<string, string> }> = ({
  words, style, icons = {}, keys, hook, colours = {},
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cs = style.captions;
  const groups = React.useMemo(() => groupWords(words, cs.maxWords, cs.maxChars), [words]);
  const keyed = React.useMemo(() => keySet(words, keys, icons, hook), [words, keys, icons, hook]);
  if (!groups.length) return null;
  const build = (cs.mode || "build") === "build";
  let gi = 0;
  for (let i = 0; i < groups.length; i++) if (groups[i].start <= t + 0.001) gi = i;
  const g = groups[gi];
  const gStartF = gi === 0 ? 0 : Math.round(g.start * fps);
  let wi = g.first;
  for (let i = g.first; i <= g.last; i++) if (words[i].start <= t + 0.001) wi = i;
  // opt-in (captions.holdClear, seconds): in a held pause longer than that (the brand shot's hold, timing.md 13) the
  // line clears 0.4 s after its last word, so the held picture is read without words over it (as quiet captions do)
  const lastEnd = words[g.last].end, next = words[g.last + 1]?.start;
  const leave = cs.holdClear != null && next !== undefined && next - lastEnd > cs.holdClear ? 1 - prog(frame, Math.round((lastEnd + 0.4) * fps), 6, easeOut) : 1;
  const enter = (gi === 0 ? 1 : prog(frame, gStartF, 5, easeOut)) * leave;
  const past = style.colors.pastWord || style.colors.muted;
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
        const wf = Math.round(words[i].start * fps);
        const active = i === wi;
        const spoken = i < wi;
        const isKey = keyed.has(i);
        const icon = icons[String(i)];
        const num = isNumberish(w);
        const numCol = style.colors[cs.numberColor] || style.colors.gold;
        // visibility + colour
        let opacity = 1, col = num ? numCol : style.colors.text, weight = style.fonts.captionWeight;
        if (build) {
          const shown = gi === 0 && i === g.first ? 1 : prog(frame, wf - 1, 4, easeOut);
          opacity = i > wi ? 0 : shown;
          if (spoken && !isKey) { col = num ? numCol : past; weight = cs.pastWeight ?? 500; opacity *= num ? 0.8 : 1; }
        }
        const boxOn = build ? isKey && i <= wi : active;
        const boxP = boxOn ? prog(frame, wf, 4, easeOut) : 0;
        const pop = build && active ? 1 + 0.06 * (1 - prog(frame, wf, 5, easeOut)) : 1;
        return (
          <span key={i} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 12, padding: `${cs.boxPadY}px ${cs.boxPadX}px`,
            opacity, transform: `scale(${pop})` }}>
            {icon && <Icon name={icon} size={cs.iconSize} color={style.colors.gold} stroke={2.1} />}
            {/* the bold copy sets the width so a lighter past word never reflows the line */}
            <span style={{ position: "relative" }}>
              <span style={{ visibility: "hidden" }}>{w}</span>
              <span style={{ position: "absolute", left: 0, right: 0, top: 0, textAlign: "center", color: col, fontWeight: weight }}>{w}</span>
            </span>
            {boxP > 0 && <SelectionBox p={boxP} style={style} colour={colours[String(i)]} />}
          </span>
        );
      })}
    </div>
  );
};
