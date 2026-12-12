import React from "react";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { ReelProps, Shot } from "./types";
import { Background } from "./lib/Background";
import { Captions } from "./lib/Captions";
import { SCENES } from "./scenes";
import { prog, easeOut, ease } from "./lib/anim";

// Frame a shot/beat lands on: always computed from words.json (never trusted from shots.json).
export const wordFrame = (words: ReelProps["words"], i: number, fps: number) =>
  Math.max(0, Math.round((words[Math.max(0, Math.min(words.length - 1, i))]?.start ?? 0) * fps));

const Footnote: React.FC<{ style: any; source?: string; opacity: number }> = ({ style, source, opacity }) => {
  const fn = style.footnote;
  return (
    <div style={{ position: "absolute", left: fn.left, top: fn.baseline - fn.fontSize, fontFamily: style.fonts.family, fontWeight: 500,
      fontSize: fn.fontSize, color: style.colors.muted, opacity: 0.85 * opacity, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
      {fn.text}{source ? <span style={{ opacity: 0.8 }}>{"  ·  "}{source}</span> : null}
    </div>
  );
};

export const Reel: React.FC<ReelProps> = ({ shots, words, style }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const [handle] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    (document as any).fonts.ready.then(() => continueRender(handle));
  }, [handle]);

  const list: Shot[] = shots.shots;
  const starts = list.map((s, i) => (i === 0 ? 0 : wordFrame(words, s.word_index, fps)));
  const T = style.motion.transitionFrames;
  // active shot = last shot whose start has passed
  let cur = 0;
  for (let i = 0; i < list.length; i++) if (starts[i] <= frame) cur = i;

  const renderShot = (i: number) => {
    const s = list[i];
    const Scene = SCENES[s.type];
    if (!Scene) return null;
    const start = starts[i];
    const end = i + 1 < list.length ? starts[i + 1] : durationInFrames;
    const preroll = i === 0 ? (s as any).preroll ?? 8 : 0; // frame 0 is already mid-motion
    const f = frame - start + preroll;
    const beats = (s.beats || []).map((b) => wordFrame(words, b.word_index, fps) - start + preroll);
    // enter
    const cam = s.camera || (i === 0 ? "punch" : "slide-left");
    const e = prog(f, 0, T, easeOut);
    let tx = 0, ty = 0, sc = 1;
    if (cam === "slide-left") tx = (1 - e) * style.motion.slideDistance;
    if (cam === "slide-right") tx = -(1 - e) * style.motion.slideDistance;
    if (cam === "slide-up") ty = (1 - e) * style.motion.slideDistance;
    if (cam === "punch") sc = 0.9 + 0.1 * e;
    if (cam === "zoom-out") sc = 1.12 - 0.12 * e;
    // punch-in on beats marked punch (and on key shots' first beat)
    for (const [k, b] of (s.beats || []).entries()) {
      if (!b.punch) continue;
      const bf = beats[k];
      const up = prog(f, bf, 6, easeOut), down = prog(f, bf + 6, 12, ease);
      sc *= 1 + (style.motion.punchScale - 1) * (up - down);
    }
    // exit: quick fade + shrink while the next shot enters
    const x = prog(frame, end, Math.round(T * 0.8), ease);
    const opacity = (cam === "none" ? 1 : Math.min(1, e * 1.6)) * (1 - x);
    if (frame >= end + T) return null;
    return (
      <AbsoluteFill key={s.id} style={{ opacity, transform: `translate(${tx}px, ${ty}px) scale(${sc * (1 - 0.05 * x)})`, transformOrigin: "540px 960px" }}>
        <Scene shot={s} f={f} dur={end - start} beats={beats} style={style} />
      </AbsoluteFill>
    );
  };

  const curShot = list[cur];
  return (
    <AbsoluteFill style={{ backgroundColor: style.colors.bgOuter, fontFamily: style.fonts.family }}>
      <Background style={style} />
      {cur > 0 && renderShot(cur - 1)}
      {renderShot(cur)}
      <Captions words={words} style={style} icons={shots.caption_icons} />
      <Footnote style={style} source={curShot?.source} opacity={1} />
    </AbsoluteFill>
  );
};
