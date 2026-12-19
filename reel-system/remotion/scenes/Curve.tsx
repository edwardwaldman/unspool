import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, ease, actionAt, actions, color } from "../lib/anim";
import { Leader } from "../lib/Leader";

// Line chart (e.g. a forgetting curve).
// props: points[{t, y, label?, sub?}], compare?{points[{t,y}], label}, ticks[{t,label}], yLabel, xScale "log"|"linear", yMax, color
// beats: draw (start drawing the line; default shot start), mark:<i> (dot + leader on point i), zone:<i> (shade from start to point i),
//        compare (draw the comparison series), stamp (gold stamp badge: props.stamp / stampSub / stampX / stampY), trace (gold sweep along the line)
// X1 leaves the right-hand Instagram column (x > 940 below y 1000) clear for the tick labels
const X0 = 170, X1 = 900, Y0 = 640, Y1 = 1330;

function path(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export const Curve: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const pts = p.points || [];
  const maxT = Math.max(...pts.map((q: any) => q.t), ...(p.compare?.points || []).map((q: any) => q.t));
  const yMax = p.yMax || 100;
  const xs = (t: number) => (p.xScale === "linear" ? t / maxT : Math.log10(1 + t) / Math.log10(1 + maxT));
  const X = (t: number) => X0 + (X1 - X0) * xs(t);
  const Y = (y: number) => Y1 - (Y1 - Y0) * (y / yMax);
  const xy = (q: any): [number, number] => [X(q.t), Y(q.y)];
  const main = pts.map(xy);
  const drawF = actionAt(shot, beats, "draw", 0);
  const draw = prog(f, drawF, p.drawFrames || 28, ease);
  const axes = prog(f, 0, 12, easeOut);
  const lc = color(style, p.color, "accent");
  const zone = actions(shot, beats, "zone").filter((a) => f >= a.frame).pop();
  const zp = zone ? prog(f, zone.frame, 12, easeOut) : 0;
  const cmpF = actionAt(shot, beats, "compare");
  const cmp = prog(f, cmpF, 24, ease);
  const marks = actions(shot, beats, "mark");
  const stampF = actionAt(shot, beats, "stamp");
  const sp = prog(f, stampF, 10, easeOut);
  const traceF = actionAt(shot, beats, "trace");
  const tr = prog(f, traceF, 22, ease);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="fillg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={lc} stopOpacity={0.28} /><stop offset="100%" stopColor={lc} stopOpacity={0} />
          </linearGradient>
          <clipPath id="drawclip"><rect x={X0 - 20} y={0} width={(X1 - X0 + 40) * draw} height={1920} /></clipPath>
          <filter id="cglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8" /></filter>
        </defs>
        {/* axes + grid */}
        <g opacity={axes}>
          {[25, 50, 75, 100].map((g) => (
            <g key={g}>
              <line x1={X0} x2={X1} y1={Y(g)} y2={Y(g)} stroke={style.colors.dim} strokeWidth={1.5} strokeDasharray="3 10" />
              <text x={X0 - 18} y={Y(g) + 9} textAnchor="end" fill={style.colors.muted} fontFamily={style.fonts.family} fontSize={26} fontWeight={600}>{g}</text>
            </g>
          ))}
          <line x1={X0} x2={X0} y1={Y0 - 30} y2={Y1} stroke={style.colors.muted} strokeWidth={2.5} />
          <line x1={X0} x2={X1 + 20} y1={Y1} y2={Y1} stroke={style.colors.muted} strokeWidth={2.5} />
          {(p.ticks || []).map((tk: any, i: number) => (
            <g key={i}>
              <line x1={X(tk.t)} x2={X(tk.t)} y1={Y1} y2={Y1 + 12} stroke={style.colors.muted} strokeWidth={2} />
              <text x={X(tk.t)} y={Y1 + 48} textAnchor="middle" fill={style.colors.muted} fontFamily={style.fonts.family} fontSize={26} fontWeight={600}
                letterSpacing="0.08em">{tk.label}</text>
            </g>
          ))}
        </g>
        {zone && (() => {
          const i = Number(zone.arg) || 1;
          const xEnd = main[Math.min(i, main.length - 1)][0];
          return <rect x={X0} y={Y0 - 30} width={(xEnd - X0) * zp} height={Y1 - Y0 + 30} fill={style.colors.loss} opacity={0.12} />;
        })()}
        <g clipPath="url(#drawclip)">
          <path d={`${path(main)} L ${main[main.length - 1][0]} ${Y1} L ${main[0][0]} ${Y1} Z`} fill="url(#fillg)" />
          <path d={path(main)} fill="none" stroke={lc} strokeWidth={14} opacity={0.45} filter="url(#cglow)" />
          <path d={path(main)} fill="none" stroke={lc} strokeWidth={7} strokeLinecap="round" />
        </g>
        {tr > 0 && (
          <path d={path(main)} fill="none" stroke={style.colors.gold} strokeWidth={9} strokeLinecap="round" pathLength={1000}
            style={{ strokeDasharray: `${1000 * tr} 1000` }} opacity={1 - 0.5 * prog(f, traceF + 30, 20)} />
        )}
        {p.compare && cmp > 0 && (
          <path d={path(p.compare.points.map(xy))} fill="none" stroke={color(style, p.compare.color, "gold")} strokeWidth={5}
            strokeDasharray="14 12" pathLength={1000} style={{ strokeDasharray: `${1000 * cmp} 1000` }} opacity={0.95} />
        )}
        {/* travelling head on the line while drawing */}
        {draw > 0 && draw < 1 && (() => {
          const hx = X0 + (X1 - X0) * draw;
          let k = main.findIndex((q: any) => q[0] >= hx);
          if (k <= 0) k = 1;
          const a = main[k - 1], b = main[k] || a;
          const tt = b[0] === a[0] ? 0 : (hx - a[0]) / (b[0] - a[0]);
          return <circle cx={hx} cy={a[1] + (b[1] - a[1]) * tt} r={11} fill={style.colors.text} />;
        })()}
      </svg>
      {p.yLabel && (
        <div style={{ position: "absolute", left: X0 - 10, top: Y0 - 92, opacity: axes, fontFamily: style.fonts.family, fontWeight: 600,
          fontSize: 26, letterSpacing: style.labels.tracking, color: style.colors.muted }}>{p.yLabel}</div>
      )}
      {marks.map((m, k) => {
        const i = Number(m.arg);
        const q = pts[i];
        if (!q) return null;
        const [x, y] = main[i];
        const toLeft = x > 700;
        return <Leader key={k} f={f} at={m.frame} from={[x, y]} to={[toLeft ? x - 120 : x + 90, y - 150]} align={toLeft ? "right" : "left"}
          text={q.label || `${q.y}%`} sub={q.sub} style={style} color={q.color ? color(style, q.color) : undefined} />;
      })}
      {p.stamp && sp > 0 && (
        <div style={{ position: "absolute", left: p.stampX ?? 600, top: p.stampY ?? 700, opacity: sp, transform: `rotate(-8deg) scale(${1.4 - 0.4 * sp})`,
          border: `5px solid ${style.colors.gold}`, borderRadius: 18, padding: "14px 26px", fontFamily: style.fonts.family, fontWeight: 800, fontSize: 44,
          letterSpacing: "0.12em", color: style.colors.gold, background: "rgba(10,20,48,0.85)", boxShadow: `0 0 40px ${style.colors.goldSoft}`, textAlign: "center" }}>
          {p.stamp}
          {p.stampSub && <div style={{ fontSize: 24, letterSpacing: "0.14em", fontWeight: 600, color: style.colors.text, marginTop: 6 }}>{p.stampSub}</div>}
        </div>
      )}
      {p.compare && cmp > 0 && (
        <div style={{ position: "absolute", right: 1080 - X1, top: Y0 - 92, opacity: cmp, fontFamily: style.fonts.family, fontWeight: 600, fontSize: 26,
          letterSpacing: style.labels.tracking, color: color(style, p.compare.color, "gold"), display: "flex", alignItems: "center", gap: 12 }}>
          <svg width={50} height={8}><line x1={0} x2={50} y1={4} y2={4} stroke="currentColor" strokeWidth={5} strokeDasharray="12 8" /></svg>
          {p.compare.label}
        </div>
      )}
    </>
  );
};
