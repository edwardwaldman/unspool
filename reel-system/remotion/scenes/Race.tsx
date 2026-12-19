import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, ease, actions } from "../lib/anim";

// A head-to-head race between two plain, unbranded laptops: each screen shows one big live progress number and a bar.
// Made for hooks (rules/hook.md "Open on a contest"): motion from frame 0, one thing to read per laptop, the winner's
// number green, the loser's red. No logos, no brand shapes.
// props: laptops [{ label ("16 GB"), w (screen width, 380), x, y (screen centre), finish (frames from the start to
//          reach 100), win (bool) }], start (frame the race starts, 0), idle (true: both stay at 0%, e.g. the loop shot)
// actions: go (start the race at this beat instead of `start`), win (extra pop on the winner, optional)
const GREEN = "#34D399", RED = "#F87171";

const Laptop: React.FC<{ L: any; f: number; t0: number; idle: boolean; winAt: number }> = ({ L, f, t0, idle, winAt }) => {
  const w = L.w ?? 380, h = Math.round(w * 0.64);
  const col = L.win ? GREEN : RED;
  const run = idle ? 0 : Math.max(0, f - t0);
  const p = Math.min(1, run / Math.max(1, L.finish ?? 60));
  const pct = Math.floor(p * 100);
  const done = p >= 1;
  const glow = L.win ? prog(f, winAt, 10, easeOut) : 0;
  const pop = L.win ? 1 + 0.06 * Math.sin(Math.min(1, Math.max(0, (f - winAt) / 10)) * Math.PI) : 1;
  const baseW = w * 1.16, baseH = h * 0.12, bez = 14;
  const fs = w * 0.3;
  return (
    <g transform={`translate(${L.x} ${L.y}) scale(${pop})`}>
      {/* winner halo */}
      {glow > 0 && <ellipse cx={0} cy={h * 0.1} rx={w * 0.78} ry={h * 0.9} fill={GREEN} opacity={0.18 * glow} filter="url(#race-soft40)" />}
      {/* lid */}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={18} fill="url(#race-lid)" stroke="#0A0D12" strokeWidth={3} />
      <rect x={-w / 2 + bez} y={-h / 2 + bez} width={w - 2 * bez} height={h - 2 * bez - 6} rx={8} fill="#080C18" />
      <rect x={-w / 2 + bez} y={-h / 2 + bez} width={w - 2 * bez} height={h - 2 * bez - 6} rx={8} fill={col} opacity={0.06 + (done && L.win ? 0.06 : 0)} />
      <circle cx={0} cy={-h / 2 + 7} r={2.6} fill="#3A4150" />
      {/* the one number */}
      <text x={0} y={fs * 0.28} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={800} fontSize={fs} fill={col} style={{ fontVariantNumeric: "tabular-nums" }}>
        {pct}<tspan fontSize={fs * 0.45} dx={4}>%</tspan>
      </text>
      {/* progress bar */}
      <rect x={-w / 2 + 40} y={h / 2 - 56} width={w - 80} height={12} rx={6} fill="#1C2333" />
      <rect x={-w / 2 + 40} y={h / 2 - 56} width={(w - 80) * p} height={12} rx={6} fill={col} />
      {/* hinge + base (keyboard deck seen a little from above) */}
      <rect x={-w / 2 + 10} y={h / 2} width={w - 20} height={6} fill="#141820" />
      <path d={`M ${-w / 2} ${h / 2 + 6} L ${w / 2} ${h / 2 + 6} L ${baseW / 2} ${h / 2 + 6 + baseH} L ${-baseW / 2} ${h / 2 + 6 + baseH} Z`} fill="url(#race-deck)" stroke="#0A0D12" strokeWidth={2.5} />
      {[0, 1, 2].map((r) => (
        <line key={r} x1={-w * 0.4 - r * 6} x2={w * 0.4 + r * 6} y1={h / 2 + 12 + r * baseH * 0.2} y2={h / 2 + 12 + r * baseH * 0.2} stroke="#2A303B" strokeWidth={baseH * 0.12} strokeDasharray="10 4" opacity={0.8} />
      ))}
      <rect x={-baseW / 2} y={h / 2 + 6 + baseH} width={baseW} height={8} rx={4} fill="#20252E" />
      {/* memory label */}
      <text x={0} y={h / 2 + baseH + 78} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={800} fontSize={52} fill="#FFFFFF">{L.label}</text>
    </g>
  );
};

export const Race: React.FC<SceneProps> = ({ shot, f, beats }) => {
  const P = shot.props || {};
  const go = actions(shot, beats, "go")[0]?.frame ?? P.start ?? 0;
  const idle = !!P.idle;
  const laps: any[] = P.laptops || [];
  const winner = laps.find((l) => l.win);
  const winAt = idle || !winner ? 1e9 : go + (winner.finish ?? 60);
  const inP = prog(f, -12, 12, ease);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute" }}>
      <defs>
        <filter id="race-soft40" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="40" /></filter>
        <linearGradient id="race-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3A414D" /><stop offset="100%" stopColor="#1E232B" /></linearGradient>
        <linearGradient id="race-deck" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4A525F" /><stop offset="100%" stopColor="#2C323C" /></linearGradient>
      </defs>
      <g opacity={inP}>
        {laps.map((L, i) => <Laptop key={i} L={L} f={f} t0={go} idle={idle} winAt={winAt} />)}
      </g>
    </svg>
  );
};
