import React from "react";
import { Img, staticFile } from "remotion";
// @ts-ignore plain JS module shared with the 3D page (lib/3d/page.html): the same camera maths projects the labels
import { project, clamp, fullAt } from "./rig.js";
// @ts-ignore
import { PIN_NAME } from "./spec.js";

// The real-3D layer (rules/visuals.md "Real 3D for objects", 2026-12-13). pipeline/render3d.mjs renders the world
// (lib/3d/scenes/<scene>.js, three.js PBR, shadows, DOF, motion blur) frame by frame into output/<slug>/render/public/3d;
// this component shows the frame for the reel's own clock and draws the 2D layer on top: part labels with leaders to
// projected 3D points, pin tags, readouts and honesty tags. 2D is only for words, never for the objects.
// worldDef (shots.json worlds.<name>): { layer: { dir, size [w, h], fade [y0, y1] }, cam: [...keys], over: { labels, pins, readouts, tags } }
const sans = "Inter, 'DejaVu Sans', sans-serif";

export const Layer3D: React.FC<{ W: any; f: number }> = ({ W, f }) => {
  const L = W.layer || {};
  const [w, h] = L.size || [1080, 1500];
  const T = f / 30;
  const dir = L.dir || "3d";
  const src = staticFile(`${dir}/f${String(f).padStart(5, "0")}.jpg`);
  const O = W.over || {};
  const pr = (pt: number[]) => project(T, W.cam, pt, w, h, L.frame) as [number, number, boolean];
  // full-height macro beats (owner 2026-12-13): inside L.frame.full the picture runs to the bottom and the band below fades away
  const full = L.frame ? fullAt(T, L.frame.full || []) : 0;
  const [f0, f1] = L.fade || [h - 200, h];
  return (
    <>
      <Img src={src} style={{ position: "absolute", left: 0, top: 0, width: w, height: h }} />
      {/* the frame's bottom edge melts into the black band (Spool and the footnote live below it); on full-height beats
          the band fades away and only a soft shade stays under the footnote */}
      <div style={{ position: "absolute", left: 0, top: f0, width: 1080, height: f1 - f0 + 2, opacity: 1 - full, background: "linear-gradient(to bottom, rgba(0,0,0,0), #000)" }} />
      <div style={{ position: "absolute", left: 0, top: f1, width: 1080, height: 1920 - f1, opacity: 1 - full, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, top: 1400, width: 1080, height: 160, opacity: 0.5 * full, background: "linear-gradient(to bottom, rgba(0,0,0,0), #000 45%, rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: 0, top: 1700, width: 1080, height: 220, opacity: full, background: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.7))" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: `radial-gradient(ellipse 80% 55% at 50% ${48 + 2 * full}%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.5) 100%)` }} />
      {(O.labels || []).map((lb: any, i: number) => {
        if (T < lb.t0 - 0.1 || T > lb.t1 + 0.4) return null;
        const a = clamp((T - lb.t0) / 0.25) * (1 - clamp((T - lb.t1) / 0.35));
        const [x, y, front] = pr(lb.at);
        if (!front) return null;
        const side = lb.side ?? -1, lw = 360, lh = 112;
        const lx = side < 0 ? 64 : 1080 - 150 - lw, ly = lb.ly ?? 500;
        const ln = (t?: number) => (t === undefined ? 1 : clamp((T - t) / 0.25));
        const col = lb.col || "#FFFFFF";
        const ex = side < 0 ? lx + 4 : lx + lw - 4, ey = ly + lh + 4;
        const draw = clamp((T - lb.t0) / 0.35);
        return (
          <div key={`l${i}`} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: a }}>
            <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
              <line x1={x} y1={y} x2={x + (ex - x) * draw} y2={y + (ey - y) * draw} stroke="rgba(255,255,255,0.75)" strokeWidth={1.6} />
              <circle cx={x} cy={y} r={10} fill="none" stroke={col} strokeWidth={2.6} />
              <circle cx={x} cy={y} r={3.4} fill={col} />
            </svg>
            <div style={{ position: "absolute", left: lx - 50, top: ly - 40, width: lw + 120, height: lh + 80, background: "radial-gradient(closest-side, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%)" }} />
            <div style={{ position: "absolute", left: lx, top: ly, width: lw, fontFamily: sans, whiteSpace: "nowrap", textShadow: "0 2px 10px rgba(0,0,0,0.95)" }}>
              <div style={{ fontSize: 27, letterSpacing: "0.2em", fontWeight: 600, color: "#F4F5F7" }}><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 6, background: col, marginRight: 12, verticalAlign: "middle", boxShadow: `0 0 12px ${col}` }} />{lb.name}</div>
              {lb.model && <div style={{ fontSize: 23, color: "#A4AAB6", marginTop: 6, opacity: ln(lb.tm), transform: `translateY(${(1 - ln(lb.tm)) * 6}px)` }}>{lb.model}</div>}
              {lb.role && <div style={{ fontSize: 23, color: "#727986", marginTop: 4, opacity: ln(lb.tr), transform: `translateY(${(1 - ln(lb.tr)) * 6}px)` }}>{lb.role}</div>}
            </div>
          </div>
        );
      })}
      {/* small pin tags: NAME + number (the number dimmer), a short leader to the contact */}
      {(O.pins || []).map((pt: any, i: number) => {
        if (T < pt.t0 - 0.05 || T > pt.t1 + 0.3 || !pt.at) return null;
        const o = clamp((T - pt.t0) / 0.2) * (1 - clamp((T - pt.t1) / 0.3));
        const [x, y, front] = pr(pt.at);
        if (!front) return null;
        // keep the tag inside the stage: above the bottom safe zone (tags end above y 1500) and clear of the side edges, flipping the
        // leader upward when the full-height picture puts the contact low in the frame
        let dx = pt.dx ?? 0, dy = pt.dy ?? -70; const col = pt.col || "#fff";
        if (y + dy > 1470) dy = -Math.abs(dy);
        dx = Math.max(140 - x, Math.min(940 - x, dx));
        return <div key={`p${i}`} style={{ position: "absolute", left: 0, top: 0, opacity: o }}>
          <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={x} y1={y} x2={x + dx} y2={y + dy} stroke="rgba(255,255,255,0.75)" strokeWidth={1.5} />
            <circle cx={x} cy={y} r={5} fill="none" stroke={col} strokeWidth={2} />
          </svg>
          <div style={{ position: "absolute", left: x + dx - 120, top: y + dy - (dy < 0 ? 34 : -4), width: 240, textAlign: "center", fontFamily: sans, fontSize: 25, fontWeight: 700, color: "#F4F6F8", whiteSpace: "nowrap", textShadow: "0 2px 8px #000, 0 0 3px #000" }}>
            <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 5, background: col, marginRight: 8, verticalAlign: "middle", boxShadow: `0 0 10px ${col}` }} />
            {pt.name || PIN_NAME[pt.pin]}<span style={{ color: "#8D949E", fontWeight: 500, marginLeft: 7 }}>{pt.num ?? pt.pin}</span></div>
        </div>;
      })}
      {/* readouts: big white number, small unit, counting with ease-out */}
      {(O.readouts || []).map((r: any, i: number) => {
        if (T < r.t0 - 0.1 || T > r.t1 + 0.3) return null;
        const o = clamp((T - r.t0) / 0.2) * (1 - clamp((T - r.t1) / 0.3));
        const u = 1 - Math.pow(1 - clamp((T - r.t0) / (r.run ?? 0.6)), 3);
        const v = (r.from ?? 0) + (r.to - (r.from ?? 0)) * u;
        const txt = u >= 1 && r.final ? r.final : v.toFixed(r.dec ?? 0);
        return <div key={`r${i}`} style={{ position: "absolute", left: r.x, top: r.y, opacity: o, fontFamily: sans, textShadow: "0 2px 14px rgba(0,0,0,0.95)", textAlign: r.align || "left", width: r.w ?? 360 }}>
          {r.label && <div style={{ fontSize: 22, letterSpacing: "0.18em", fontWeight: 600, color: r.lcol || "#A9B3C2" }}>{r.label}</div>}
          <div style={{ fontSize: r.size ?? 96, fontWeight: 800, color: r.col || "#FFFFFF", fontVariantNumeric: "tabular-nums", lineHeight: 1.0 }}>{txt}<span style={{ fontSize: (r.size ?? 96) * 0.36, fontWeight: 700, color: "#C9CED6", marginLeft: 10 }}>{r.unit}</span></div>
          {r.sub && <div style={{ fontSize: 21, color: "#8F98A6", marginTop: 6 }}>{r.sub}</div>}
          {r.bar && <div style={{ marginTop: 10, height: 12, width: 340, background: "#23262B", borderRadius: 6 }}><div style={{ height: 12, width: 340 * r.bar * u, background: r.col || "#fff", borderRadius: 6, boxShadow: `0 0 14px ${r.col || "#fff"}` }} /></div>}
        </div>;
      })}
      {/* small honesty tags: "3D model · not to scale", "X-ray view", "Cut cable" */}
      {(O.tags || []).map((g: any, i: number) => {
        if (T < g.t0 || T > g.t1 + 0.2) return null;
        const o = clamp((T - g.t0) / 0.2) * (1 - clamp((T - g.t1) / 0.2));
        return <div key={`t${i}`} style={{ position: "absolute", left: g.x ?? 520, top: (g.y ?? 1336) + 260 * full, opacity: o * 0.9, fontFamily: sans, fontSize: 21, color: "#8E959F", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{g.text}</div>;
      })}
    </>
  );
};
