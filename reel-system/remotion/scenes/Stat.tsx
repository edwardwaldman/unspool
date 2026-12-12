import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, countUp, actionAt, actions, color, pop } from "../lib/anim";
import { Leader } from "../lib/Leader";
import { Icon } from "../lib/Icon";

// Big number inside a "magnifier" ring whose arc fills with the value.
// props: value, from, decimals, prefix, suffix, color, ringColor, fraction (0..1), label, icon, leaders[{text, angle, sub}]
// beats: count (start the count-up), color:<name> (re-tint number, e.g. loss), leader:<k>, label
export const Stat: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const cx = 540, cy = 960, R = 300;
  const countF = actionAt(shot, beats, "count", 0);
  const v = countUp(f, countF, p.from ?? 0, p.value, style.motion.countUpFrames + 6);
  const frac = (p.fraction ?? (p.suffix === "%" ? p.value / 100 : 1)) * prog(f, countF, style.motion.countUpFrames + 6, easeOut);
  const recolor = actions(shot, beats, "color").filter((a) => f >= a.frame).pop();
  const numColor = color(style, recolor ? recolor.arg : p.color, "gold");
  const ringColor = color(style, recolor ? recolor.arg : p.ringColor || p.color, "gold");
  const ringIn = prog(f, 0, 14, easeOut);
  const labelF = actionAt(shot, beats, "label", countF + 14);
  const C = 2 * Math.PI * R;
  const leaders = p.leaders || [];
  const lead = actions(shot, beats, "leader");
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
        </defs>
        <circle cx={cx} cy={cy} r={R + 34} fill="none" stroke={style.colors.dim} strokeWidth={2} strokeDasharray="4 14" opacity={ringIn} />
        <circle cx={cx} cy={cy} r={R} fill="rgba(10,20,48,0.55)" stroke={style.colors.dim} strokeWidth={10} opacity={ringIn} />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={ringColor} strokeWidth={14} strokeLinecap="round"
          strokeDasharray={`${C * frac} ${C}`} transform={`rotate(-90 ${cx} ${cy})`} filter="url(#glow)" opacity={0.6} />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={ringColor} strokeWidth={10} strokeLinecap="round"
          strokeDasharray={`${C * frac} ${C}`} transform={`rotate(-90 ${cx} ${cy})`} />
        {/* tick marks like a dial */}
        {Array.from({ length: 60 }).map((_, i) => {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const r1 = R - 34, r2 = R - (i % 5 === 0 ? 56 : 44);
          return <line key={i} x1={cx + r1 * Math.cos(a)} y1={cy + r1 * Math.sin(a)} x2={cx + r2 * Math.cos(a)} y2={cy + r2 * Math.sin(a)}
            stroke={style.colors.muted} strokeWidth={i % 5 === 0 ? 3 : 1.5} opacity={0.5 * ringIn} />;
        })}
      </svg>
      {p.icon && (
        <div style={{ position: "absolute", left: cx - 36, top: cy - 200, ...pop(f, 2, 10) }}>
          <Icon name={p.icon} size={72} color={style.colors.muted} stroke={1.6} />
        </div>
      )}
      <div style={{
        position: "absolute", left: 0, width: 1080, top: cy - 120, textAlign: "center",
        fontFamily: style.fonts.family, fontWeight: style.fonts.numberWeight, fontSize: p.fontSize || 200, lineHeight: 1,
        color: numColor, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums", opacity: f < countF ? 0.3 : 1,
        textShadow: `0 0 40px ${numColor}55`,
      }}>
        {p.prefix || ""}{v.toFixed(p.decimals || 0)}<span style={{ fontSize: (p.fontSize || 200) * 0.5 }}>{p.suffix || ""}</span>
      </div>
      {p.label && (
        <div style={{
          position: "absolute", left: 0, width: 1080, top: cy + 110, textAlign: "center", ...pop(f, labelF, 10),
          fontFamily: style.fonts.family, fontWeight: style.fonts.labelWeight, fontSize: style.labels.fontSize + 4,
          letterSpacing: style.labels.tracking, color: style.colors.text, textTransform: "uppercase",
        }}>{p.label}</div>
      )}
      {leaders.map((l: any, k: number) => {
        const at = lead.find((a) => a.arg === String(k))?.frame ?? 1e9;
        const a = ((l.angle ?? (k ? 40 : 220)) * Math.PI) / 180;
        const from: [number, number] = [cx + R * Math.cos(a), cy + R * Math.sin(a)];
        const to: [number, number] = [cx + (R + 110) * Math.cos(a), cy + (R + 110) * Math.sin(a)];
        return <Leader key={k} f={f} at={at} from={from} to={to} text={l.text} sub={l.sub} style={style} color={l.color ? color(style, l.color) : undefined} />;
      })}
    </>
  );
};
