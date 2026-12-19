import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, countUp, actionAt, actions, pop } from "../lib/anim";
import { Leader } from "../lib/Leader";

// Stylised portrait (generic silhouette built from shapes, never a likeness) with a year badge and leader labels.
// props: name, year, yearSuffix ("s" for "1880s"), from (year count start), leaders[{text, sub}], beard (bool)
// beats: year (count the year up), leader:<k>, name
export const Portrait: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const cx = 540, cy = 900;
  const inP = prog(f, 0, 14, easeOut);
  const yearF = actionAt(shot, beats, "year", 1e9);
  const nameF = actionAt(shot, beats, "name", 6);
  const lead = actions(shot, beats, "leader");
  const c = style.colors;
  // a decade ("1880s") is shown whole: counting through 1872s would put a wrong number on screen
  const year = yearF < 1e8 ? (p.yearSuffix ? Number(p.year) : Math.round(countUp(f, yearF, p.from || 1800, Number(p.year), style.motion.countUpFrames))) : null;
  const anchors: [number, number][] = [[cx + 150, cy - 150], [cx - 175, cy + 120], [cx + 170, cy + 140]];
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", opacity: inP, transform: `scale(${0.94 + 0.06 * inP})`, transformOrigin: `${cx}px ${cy}px` }}>
        <defs>
          <clipPath id="oval"><ellipse cx={cx} cy={cy} rx={260} ry={320} /></clipPath>
          <radialGradient id="pg" cx="50%" cy="35%" r="70%"><stop offset="0%" stopColor="#1C3370" /><stop offset="100%" stopColor="#0A1430" /></radialGradient>
        </defs>
        <ellipse cx={cx} cy={cy} rx={260} ry={320} fill="url(#pg)" />
        <g clipPath="url(#oval)" fill="#060B1C" stroke={c.accent} strokeWidth={4}>
          {/* shoulders + coat */}
          <path d={`M ${cx - 300} ${cy + 360} C ${cx - 270} ${cy + 170}, ${cx - 150} ${cy + 120}, ${cx} ${cy + 115} C ${cx + 150} ${cy + 120}, ${cx + 270} ${cy + 170}, ${cx + 300} ${cy + 360} Z`} />
          <path d={`M ${cx - 40} ${cy + 118} L ${cx} ${cy + 240} L ${cx + 40} ${cy + 118}`} fill="none" stroke={c.muted} strokeWidth={3} />
          {/* head */}
          <ellipse cx={cx} cy={cy - 70} rx={112} ry={136} />
          {/* beard */}
          {p.beard !== false && <path d={`M ${cx - 100} ${cy - 40} C ${cx - 105} ${cy + 80}, ${cx - 40} ${cy + 140}, ${cx} ${cy + 145} C ${cx + 40} ${cy + 140}, ${cx + 105} ${cy + 80}, ${cx + 100} ${cy - 40} C ${cx + 60} ${cy + 10}, ${cx - 60} ${cy + 10}, ${cx - 100} ${cy - 40} Z`} fill="#0B1430" />}
          {/* round spectacles */}
          <circle cx={cx - 45} cy={cy - 80} r={28} fill="none" stroke={c.gold} strokeWidth={4} />
          <circle cx={cx + 45} cy={cy - 80} r={28} fill="none" stroke={c.gold} strokeWidth={4} />
          <line x1={cx - 17} x2={cx + 17} y1={cy - 82} y2={cy - 82} stroke={c.gold} strokeWidth={4} />
        </g>
        <ellipse cx={cx} cy={cy} rx={260} ry={320} fill="none" stroke={c.accent} strokeWidth={5} />
        <ellipse cx={cx} cy={cy} rx={290} ry={350} fill="none" stroke={c.dim} strokeWidth={2} strokeDasharray="4 14" />
      </svg>
      {year !== null && (
        <div style={{ position: "absolute", left: cx + 120, top: cy + 190, ...pop(f, yearF, 8),
          background: c.gold, color: "#0B1530", borderRadius: 16, padding: "10px 26px", fontFamily: style.fonts.family, fontWeight: 800, fontSize: 64,
          fontVariantNumeric: "tabular-nums", boxShadow: `0 0 40px ${c.goldSoft}` }}>{year}{p.yearSuffix || ""}</div>
      )}
      {p.name && (
        <div style={{ position: "absolute", top: cy + 370, width: 1080, textAlign: "center", ...pop(f, nameF, 10), fontFamily: style.fonts.family,
          fontWeight: 700, fontSize: 40, color: c.text, letterSpacing: "0.04em" }}>{p.name}</div>
      )}
      {(p.leaders || []).map((l: any, k: number) => {
        const at = lead.find((a) => a.arg === String(k))?.frame ?? 1e9;
        const from = anchors[k % anchors.length];
        const right = from[0] > cx;
        return <Leader key={k} f={f} at={at} from={from} to={[right ? from[0] + 70 : from[0] - 70, from[1] - 120]} align={right ? "left" : "right"}
          text={l.text} sub={l.sub} style={style} />;
      })}
    </>
  );
};
