import React from "react";
import { AbsoluteFill, random } from "remotion";
import { SceneProps } from "../types";
import { SketchDefs, inkOf, dp, Line } from "../lib/sketch/ink";
import { PARTS, Ev } from "../lib/sketch/parts";

// "sketch" scene: the explain mode of owner reference #4. A charcoal background with soft blurred bokeh, and ONE
// growing diagram drawn in wobbly chalk line art. The diagram is a list of parts (props.parts); beats address a part by
// its index: `draw:<k>` draws it on in the main area, `header:<k>:<slot>` shrinks it up into a slot of the header strip
// (style sketch.header) to make room for the next part, `main:<k>` brings it back down, `hide:<k>` rubs it out. Any
// other verb (`fill:<k>`, `bar:<k>:1`, `values:<k>:81,75|5 MIN LATER`...) goes to the part itself (remotion/lib/sketch/parts.tsx).

type Place = { x: number; y: number; s: number; o: number };

export const SketchBackground: React.FC<{ style: any; f: number }> = ({ style, f }) => {
  const sk = style.sketch || {};
  const b = sk.bokeh || { count: 14, minR: 60, maxR: 190, opacity: 0.07, blur: 38, drift: 0.12 };
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 60% at 50% 42%, ${sk.bgInner || "#2B3038"} 0%, ${sk.bg || "#1A1D22"} 70%, #111316 100%)` }}>
      {Array.from({ length: b.count }).map((_, i) => {
        const r = b.minR + random(`bk-r${i}`) * (b.maxR - b.minR);
        const x = random(`bk-x${i}`) * 1080 + Math.sin((f + i * 40) / 160) * 30 * b.drift * 10;
        const y = random(`bk-y${i}`) * 1920 - f * b.drift * (0.4 + random(`bk-s${i}`));
        const yy = ((y % 2100) + 2100) % 2100 - 90;
        const warm = random(`bk-w${i}`) > 0.7;
        return <div key={i} style={{ position: "absolute", left: x - r, top: yy - r, width: 2 * r, height: 2 * r, borderRadius: "50%",
          background: warm ? "#C9B08A" : "#AFC0D4", opacity: b.opacity * (0.6 + 0.8 * random(`bk-o${i}`)), filter: `blur(${b.blur}px)` }} />;
      })}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 75% at 50% 45%, transparent 55%, rgba(0,0,0,0.45) 100%)" }} />
    </AbsoluteFill>
  );
};

export const Sketch: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const P = shot.props || {};
  const parts: any[] = P.parts || [];
  const ink = inkOf(style);
  const H = style.sketch?.header || { y: 300, height: 150, slots: [[200, 0], [540, 0], [880, 0]], scale: 0.3, frames: 16 };
  const main = style.sketch?.main || { top: 470, bottom: 1100 };
  // beats -> per-part events
  const evs: { verb: string; k: number; arg: string; frame: number }[] = (shot.beats || []).map((b: any, i: number) => {
    const [verb, k, ...rest] = String(b.action || "").split(":");
    return { verb, k: Number(k), arg: rest.join(":"), frame: beats[i] };
  });
  const placeAt = (k: number, part: any): Place | null => {
    const home: Place = { x: part.x ?? 540, y: part.y ?? (main.top + main.bottom) / 2, s: part.scale ?? 1, o: 1 };
    // a part coming back to the main area waits until the one leaving it is mostly gone (sketch.header.clear)
    const leaving = (e: { k: number; frame: number }) => evs.some((o) => o.k !== e.k && ["header", "hide"].includes(o.verb) && Math.abs(o.frame - e.frame) <= 2);
    const mine = evs.filter((e) => e.k === k && ["draw", "header", "main", "hide"].includes(e.verb))
      .map((e) => (e.verb === "main" && leaving(e) ? { ...e, frame: e.frame + (H.clear ?? 6) } : e)).sort((a, b) => a.frame - b.frame);
    const start = mine.find((e) => e.verb === "draw")?.frame ?? (part.from === "header" ? 0 : 0);
    if (f < start - 1 && mine.some((e) => e.verb === "draw")) return null;
    let cur: Place = part.slot != null ? slot(part.slot) : home;
    let pos = cur;
    for (const e of mine) {
      if (f < e.frame) break;
      const len = e.verb === "hide" ? 8 : H.frames;
      const p = dp(f, e.frame, len);
      const target = e.verb === "header" ? slot(Number(e.arg)) : e.verb === "main" ? home : e.verb === "hide" ? { ...pos, o: 0 } : cur;
      pos = { x: cur.x + (target.x - cur.x) * p, y: cur.y + (target.y - cur.y) * p, s: cur.s + (target.s - cur.s) * p, o: cur.o + (target.o - cur.o) * p };
      cur = p >= 1 ? target : pos;
    }
    return pos;
  };
  function slot(i: number): Place {
    const sl = H.slots[Math.max(0, Math.min(H.slots.length - 1, i))];
    return { x: sl[0], y: H.y + H.height / 2 + (sl[1] || 0), s: H.scale, o: H.opacity ?? 0.78 };
  }
  return (
    <AbsoluteFill>
      <SketchBackground style={style} f={f} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <SketchDefs id="sk" />
        <g filter="url(#sk-chalk)">
          {/* the header strip: a faint chalk rule under the shrunken parts, drawn when the first part moves up */}
          {(() => {
            const first = evs.filter((e) => e.verb === "header").sort((a, b) => a.frame - b.frame)[0];
            if (!first) return null;
            const y = H.y + H.height + 18;
            return <Line pts={[[110, y], [970, y]]} p={dp(f, first.frame + 4, 14)} seed={`${shot.id}-hdr`} ink={ink} color={ink.dim} w={2} j={1.2} />;
          })()}
          {parts.map((part, k) => {
            const Part = PARTS[part.kind];
            const pl = placeAt(k, part);
            if (!Part || !pl || pl.o <= 0.01) return null;
            // a part that starts drawing while another one is leaving for the header waits until that one is mostly out
            // of the main area (style sketch.header.clear, 6 frames), so the two never draw over each other
            const clear = H.clear ?? 6;
            const at = (verb: string) => {
              const fr = evs.find((e) => e.k === k && e.verb === verb)?.frame ?? (verb === "draw" && !evs.some((e) => e.k === k && e.verb === "draw") ? 0 : 1e9);
              if (verb === "draw" && evs.some((e) => e.k !== k && ["header", "hide"].includes(e.verb) && Math.abs(e.frame - fr) <= 2)) return fr + clear;
              return fr;
            };
            const all = (verb: string): Ev[] => evs.filter((e) => e.k === k && e.verb === verb).map((e) => ({ frame: e.frame, arg: e.arg }));
            return (
              <g key={k} opacity={pl.o} transform={`translate(${pl.x.toFixed(2)} ${pl.y.toFixed(2)}) scale(${pl.s.toFixed(4)})`}>
                <Part f={f} P={part} ink={ink} style={style} id={`${shot.id}-p${k}`} at={at} all={all} />
              </g>
            );
          })}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
