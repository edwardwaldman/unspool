import React from "react";
import { random } from "remotion";

// Painted desk props for the "desk" scene (the real-world cold open of owner reference #4). Original illustrations in
// SVG, drawn from the reference notes in output/<slug>/refs.md (refs stage): a wedge-bodied highlighter with a dark
// cone and chisel felt tip, an open textbook with a gutter shadow and stacked page edges, ruled index cards (red header
// line, blue rules), a square yellow sticky note with its darker adhesive band, a phone, a mug.
// Flat props are drawn in desk-plane units (the scene tilts the plane in 3D); upright props in screen pixels.

export const SERIF = "'Source Serif 4', Georgia, serif";
export const HAND = "'Caveat', 'Patrick Hand', cursive";

// ---------------------------------------------------------------- wood (desk surface)
export const WoodDefs: React.FC<{ wood: any }> = ({ wood }) => {
  const d = hex(wood.dark), l = hex(wood.light);
  const k = 2.4;
  // every output channel reads the noise's red channel: c = mid + k * (light - dark) * (n - 0.5)
  const row = (i: number) => `${((k * (l[i] - d[i])) / 255).toFixed(3)} 0 0 0 ${((l[i] + d[i]) / 510 - (k * (l[i] - d[i])) / 510).toFixed(3)}`;
  return (
    <defs>
      {/* long grain: fractal noise stretched along the planks, mapped dark -> light walnut */}
      <filter id="desk-wood" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.0016 0.034" numOctaves={4} seed={9} result="g" />
        <feColorMatrix in="g" type="matrix" values={`${row(0)}  ${row(1)}  ${row(2)}  0 0 0 0 1`} />
      </filter>
      <filter id="desk-wood-fine" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.004 0.22" numOctaves={2} seed={21} result="n" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.03  0 0 0 0 0.01  0 0 0 -2.2 1.25" />
      </filter>
      <filter id="desk-paper" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={5} result="n" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.22  0 0 0 -0.9 0.55" />
      </filter>
      <filter id="desk-soft6" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6" /></filter>
      <filter id="desk-soft16" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16" /></filter>
      <filter id="desk-soft30" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="30" /></filter>
      <filter id="desk-stamp" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves={3} seed={12} result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="m" />
        <feComposite in="SourceGraphic" in2="m" operator="in" />
      </filter>
    </defs>
  );
};

export const Wood: React.FC<{ w: number; h: number; wood: any }> = ({ w, h, wood }) => (
  <g>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={wood.mid} />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} filter="url(#desk-wood)" opacity={wood.grain ?? 0.55} />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} filter="url(#desk-wood-fine)" opacity={0.5} />
    {/* plank seams */}
    {Array.from({ length: Math.ceil(h / 330) + 1 }).map((_, i) => {
      const y = -h / 2 + 120 + i * 330;
      return <g key={i}><rect x={-w / 2} y={y} width={w} height={3} fill="#1E0D05" opacity={0.65} /><rect x={-w / 2} y={y + 3} width={w} height={2} fill="#C98A55" opacity={0.18} /></g>;
    })}
    {/* varnish sheen */}
    <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="url(#desk-sheen)" />
    <defs>
      <linearGradient id="desk-sheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFE2B8" stopOpacity={0.16} />
        <stop offset="45%" stopColor="#FFE2B8" stopOpacity={0.02} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.25} />
      </linearGradient>
    </defs>
  </g>
);

// ---------------------------------------------------------------- open textbook
export type BookText = { left: string[]; right: string[]; heading?: string; page?: [number, number]; runL?: string; runR?: string };

export const Book: React.FC<{ w: number; h: number; text: BookText; id: string; hl?: { line: number; p: number; from?: number; to?: number }[] }> = ({ w, h, text, id, hl = [] }) => {
  const pw = w / 2, top = -h / 2;
  const lineH = 33, fs = 22, mx = 64, y0 = top + 120;
  const pageShape = (side: -1 | 1) => {
    // the page rises towards the spine and the outer corners lift a little (a soft curve on top and bottom edges)
    const x1 = side * pw;
    return `M 0 ${top + 14} C ${side * pw * 0.25} ${top - 6}, ${side * pw * 0.7} ${top + 2}, ${x1} ${top + 6} L ${x1} ${-top - 4} C ${side * pw * 0.7} ${-top + 4}, ${side * pw * 0.25} ${-top - 2}, 0 ${-top + 10} Z`;
  };
  const words = (s: string, x: number, y: number, k: string, anchor: "start" | "end" = "start") => (
    <text key={k} x={x} y={y} fontFamily={SERIF} fontSize={fs} fill="#2B2620" textAnchor={anchor} opacity={0.88}>{s}</text>
  );
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-gutL`} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stopColor="#5A4630" stopOpacity={0.55} />
          <stop offset="14%" stopColor="#7A6248" stopOpacity={0.18} />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity={0} />
          <stop offset="100%" stopColor="#6B5638" stopOpacity={0.12} />
        </linearGradient>
        <linearGradient id={`${id}-gutR`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#5A4630" stopOpacity={0.5} />
          <stop offset="14%" stopColor="#7A6248" stopOpacity={0.15} />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity={0} />
          <stop offset="100%" stopColor="#6B5638" stopOpacity={0.12} />
        </linearGradient>
      </defs>
      {/* contact shadow, cover board peeking out, stacked page edges */}
      <rect x={-pw - 30} y={top - 18} width={w + 60} height={h + 50} rx={18} fill="#000" opacity={0.45} filter="url(#desk-soft30)" />
      <rect x={-pw - 14} y={top - 10} width={w + 28} height={h + 24} rx={10} fill="#5B2A22" />
      <rect x={-pw - 14} y={top - 10} width={w + 28} height={h + 24} rx={10} fill="none" stroke="#2C120E" strokeWidth={3} />
      {[8, 5, 2].map((o, i) => (
        <g key={i}>
          <path d={pageShape(-1)} transform={`translate(${-o} ${o * 0.9})`} fill={i % 2 ? "#E2D9C6" : "#EDE5D3"} stroke="#B8AA90" strokeWidth={0.8} />
          <path d={pageShape(1)} transform={`translate(${o} ${o * 0.9})`} fill={i % 2 ? "#E2D9C6" : "#EDE5D3"} stroke="#B8AA90" strokeWidth={0.8} />
        </g>
      ))}
      {([-1, 1] as const).map((side) => (
        <g key={side}>
          <path d={pageShape(side)} fill="#F4EEE0" />
          <path d={pageShape(side)} filter="url(#desk-paper)" opacity={0.5} />
          <path d={pageShape(side)} fill={`url(#${id}-gut${side < 0 ? "L" : "R"})`} />
        </g>
      ))}
      {/* running heads + page numbers */}
      {text.runL && words(text.runL.toUpperCase(), -pw + mx, top + 58, "rl")}
      {text.runR && words(text.runR.toUpperCase(), pw - mx, top + 58, "rr", "end")}
      {text.heading && <text x={-pw + mx} y={y0 + 6} fontFamily={SERIF} fontWeight={700} fontSize={40} fill="#231E18">{text.heading}</text>}
      {text.left.map((s, i) => words(s, -pw + mx, y0 + (text.heading ? 70 : 0) + i * lineH, `l${i}`))}
      {/* highlighter strokes sit under the ink of the right page */}
      {hl.map((s, k) => {
        const y = y0 + s.line * lineH;
        const x0 = 40 + (s.from ?? 0), x1 = 40 + (s.to ?? pw - 2 * mx + 24);
        const xe = x0 + (x1 - x0) * Math.min(1, s.p);
        if (s.p <= 0) return null;
        const j = (n: number) => (random(`${id}hl${k}${n}`) - 0.5) * 5;
        return (
          <path key={k} d={`M ${x0} ${y - 22 + j(1)} L ${xe} ${y - 23 + j(2)} Q ${xe + 6} ${y - 8} ${xe + 1} ${y + 9 + j(3)} L ${x0 + 2} ${y + 8 + j(4)} Q ${x0 - 5} ${y - 6} ${x0} ${y - 22 + j(1)} Z`}
            fill="#F6E83A" opacity={0.62} style={{ mixBlendMode: "multiply" }} />
        );
      })}
      {text.right.map((s, i) => words(s, 40, y0 + i * lineH, `r${i}`))}
      {text.page && <>{words(String(text.page[0]), -pw + mx, -top - 40, "pl")}{words(String(text.page[1]), pw - mx, -top - 40, "pr", "end")}</>}
      {/* the gutter crease */}
      <line x1={0} y1={top + 12} x2={0} y2={-top + 8} stroke="#6E5B44" strokeWidth={2} opacity={0.6} />
    </g>
  );
};

// A rubber-stamp verdict on paper: rounded double border, spaced caps, uneven ink.
export const Stamp: React.FC<{ text: string; sub?: string; color: string; w?: number; h?: number }> = ({ text, sub, color, w = 420, h = 130 }) => (
  <g filter="url(#desk-stamp)" style={{ mixBlendMode: "multiply" }}>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill="none" stroke={color} strokeWidth={8} />
    <rect x={-w / 2 + 12} y={-h / 2 + 12} width={w - 24} height={h - 24} rx={8} fill="none" stroke={color} strokeWidth={3} />
    <text x={0} y={sub ? 4 : 18} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={800} fontSize={sub ? 50 : 56} letterSpacing="0.12em" fill={color}>{text}</text>
    {sub && <text x={0} y={42} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={700} fontSize={22} letterSpacing="0.3em" fill={color}>{sub}</text>}
  </g>
);

// ---------------------------------------------------------------- index cards (a fanned stack)
export const Cards: React.FC<{ w: number; h: number; text?: string; id: string }> = ({ w, h, text }) => (
  <g>
    <rect x={-w / 2 - 10} y={-h / 2 - 6} width={w + 30} height={h + 30} rx={8} fill="#000" opacity={0.4} filter="url(#desk-soft16)" />
    {[[-14, 10, -7], [10, 4, 5], [0, 0, 0]].map(([dx, dy, r], i) => (
      <g key={i} transform={`translate(${dx} ${dy}) rotate(${r})`}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} fill={i === 2 ? "#FBF9F2" : "#EEEADF"} stroke="#CFC8B6" strokeWidth={1} />
        {i === 2 && <>
          <line x1={-w / 2} y1={-h / 2 + 46} x2={w / 2} y2={-h / 2 + 46} stroke="#E0675F" strokeWidth={2} />
          {Array.from({ length: Math.floor((h - 60) / 30) }).map((_, k) => (
            <line key={k} x1={-w / 2} y1={-h / 2 + 76 + k * 30} x2={w / 2} y2={-h / 2 + 76 + k * 30} stroke="#8FB3D9" strokeWidth={1.4} opacity={0.8} />
          ))}
          {text && <text x={-w / 2 + 22} y={-h / 2 + 100} fontFamily={HAND} fontSize={38} fill="#23324F">{text}</text>}
        </>}
      </g>
    ))}
  </g>
);

// ---------------------------------------------------------------- mug (seen from above)
// Upright props are drawn side-on in their own units with the origin at the point where they touch the desk; Desk.tsx
// scales them by their depth. Light comes from the lamp, upper left.
export const MugUpright: React.FC<{ r: number; id: string; color?: string }> = ({ r, id, color = "#E9E2D4" }) => {
  const h = r * 2.1, ry = r * 0.32;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.55} /><stop offset="35%" stopColor={color} stopOpacity={0} />
          <stop offset="80%" stopColor="#000" stopOpacity={0.35} /><stop offset="100%" stopColor="#000" stopOpacity={0.5} />
        </linearGradient>
        <radialGradient id={`${id}-coffee`} cx="0.4" cy="0.4" r="0.7"><stop offset="0%" stopColor="#7A4A26" /><stop offset="100%" stopColor="#1C0C04" /></radialGradient>
      </defs>
      <ellipse cx={r * 0.5} cy={4} rx={r * 1.5} ry={ry * 1.2} fill="#000" opacity={0.45} filter="url(#desk-soft16)" />
      <path d={`M ${r * 0.92} ${-h * 0.75} C ${r * 1.75} ${-h * 0.78}, ${r * 1.75} ${-h * 0.25}, ${r * 0.92} ${-h * 0.28}`} fill="none" stroke={color} strokeWidth={r * 0.2} strokeLinecap="round" />
      <path d={`M ${r * 0.92} ${-h * 0.75} C ${r * 1.75} ${-h * 0.78}, ${r * 1.75} ${-h * 0.25}, ${r * 0.92} ${-h * 0.28}`} fill="none" stroke="#000" strokeOpacity={0.3} strokeWidth={r * 0.2} strokeLinecap="round" />
      <path d={`M ${-r} ${-h} L ${-r} 0 A ${r} ${ry} 0 0 0 ${r} 0 L ${r} ${-h} Z`} fill={color} />
      <path d={`M ${-r} ${-h} L ${-r} 0 A ${r} ${ry} 0 0 0 ${r} 0 L ${r} ${-h} Z`} fill={`url(#${id}-body)`} />
      <ellipse cx={0} cy={-h} rx={r} ry={ry} fill="#D8D0C0" />
      <ellipse cx={0} cy={-h + 3} rx={r * 0.86} ry={ry * 0.8} fill={`url(#${id}-coffee)`} />
    </g>
  );
};

// An architect's desk lamp seen from the side (after the refs: round weighted base, two straight arms with joints, a
// cone shade pointing down at the desk with the bulb showing in its mouth). Far behind the focus, so it is mostly a
// silhouette and a glow.
export const Lamp: React.FC<{ id: string; on?: number }> = ({ id, on = 1 }) => {
  const metal = "#23272A";
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-glow`}><stop offset="0%" stopColor="#FFF4D8" stopOpacity={0.95} /><stop offset="35%" stopColor="#FFD9A0" stopOpacity={0.45} /><stop offset="100%" stopColor="#FFB060" stopOpacity={0} /></radialGradient>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#3E4A44" /><stop offset="100%" stopColor="#141A17" /></linearGradient>
      </defs>
      <ellipse cx={20} cy={6} rx={150} ry={30} fill="#000" opacity={0.5} filter="url(#desk-soft16)" />
      <path d="M -110 0 L -100 -26 L 100 -26 L 110 0 A 110 22 0 0 1 -110 0 Z" fill={metal} />
      <ellipse cx={0} cy={-26} rx={100} ry={20} fill="#3A4044" />
      <ellipse cx={-30} cy={-30} rx={50} ry={8} fill="#FFF" opacity={0.12} />
      <path d="M 0 -30 L -70 -380" stroke={metal} strokeWidth={16} strokeLinecap="round" />
      <path d="M -70 -380 L -360 -450" stroke={metal} strokeWidth={14} strokeLinecap="round" />
      <path d="M 6 -40 L -60 -370" stroke="#FFF" strokeOpacity={0.12} strokeWidth={4} />
      <circle cx={-70} cy={-380} r={16} fill="#3A4044" />
      <circle cx={0} cy={-30} r={14} fill="#3A4044" />
      <g transform="translate(-360 -450) rotate(30)">
        <path d="M -30 -10 L 30 -10 L 120 170 L -120 170 Z" fill={`url(#${id}-shade)`} />
        <ellipse cx={0} cy={170} rx={120} ry={30} fill="#FFF1CC" opacity={on} />
        <ellipse cx={0} cy={168} rx={60} ry={16} fill="#FFFFFF" opacity={on} />
      </g>
      <circle cx={-445} cy={-303} r={360} fill={`url(#${id}-glow)`} opacity={0.55 * on} style={{ mixBlendMode: "screen" }} />
    </g>
  );
};

// ---------------------------------------------------------------- phone lying on the desk, with a live app screen
export const PhoneFlat: React.FC<{ w: number; h: number; children?: React.ReactNode; glow?: number }> = ({ w, h, children, glow = 1 }) => (
  <g>
    <rect x={-w / 2 + 10} y={-h / 2 + 16} width={w} height={h} rx={56} fill="#000" opacity={0.55} filter="url(#desk-soft16)" />
    <rect x={-w / 2 - 30} y={-h / 2 - 30} width={w + 60} height={h + 60} rx={80} fill="#7FB0FF" opacity={0.07 * glow} filter="url(#desk-soft30)" />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={52} fill="#17181C" />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={52} fill="none" stroke="#4A4D55" strokeWidth={3} />
    <rect x={-w / 2 + 14} y={-h / 2 + 14} width={w - 28} height={h - 28} rx={40} fill="#0B0D14" />
    <g>{children}</g>
    <rect x={-w / 2 + 14} y={-h / 2 + 14} width={w - 28} height={h - 28} rx={40} fill="url(#desk-glass)" />
    <rect x={-46} y={-h / 2 + 26} width={92} height={24} rx={12} fill="#000" />
    <defs>
      <linearGradient id="desk-glass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFF" stopOpacity={0.16} /><stop offset="35%" stopColor="#FFF" stopOpacity={0.03} />
        <stop offset="36%" stopColor="#FFF" stopOpacity={0} /><stop offset="100%" stopColor="#FFF" stopOpacity={0.04} />
      </linearGradient>
    </defs>
  </g>
);

// ---------------------------------------------------------------- upright props (screen space)

// The highlighter, held at an angle with its chisel tip at (0, 0): a flattened wedge barrel (wider at the back), a dark
// translucent cone, a felt chisel tip; lit from the top-left (the lamp).
export const Highlighter: React.FC<{ len?: number; ang?: number; color?: string; id: string }> = ({ len = 420, ang = -58, color = "#F4E21C", id }) => {
  const L = len;
  return (
    <g transform={`rotate(${ang})`}>
      <defs>
        <linearGradient id={`${id}-bar`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF9A8" /><stop offset="22%" stopColor={color} /><stop offset="70%" stopColor="#D8B90E" /><stop offset="100%" stopColor="#8A7006" />
        </linearGradient>
        <linearGradient id={`${id}-cone`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6B6A5A" /><stop offset="35%" stopColor="#2A2A26" /><stop offset="100%" stopColor="#0E0E0C" />
        </linearGradient>
      </defs>
      {/* the pen runs along +x from the tip */}
      <path d={`M 10 -7 L 26 -9 L 26 9 L 10 7 Z`} fill="#F7EC4A" stroke="#B8A30C" strokeWidth={1.2} />
      <path d={`M 2 -3 L 12 -8 L 12 8 L 2 4 Z`} fill="#FFF36A" />
      <path d={`M 26 -11 L 92 -26 L 92 26 L 26 11 Z`} fill={`url(#${id}-cone)`} />
      <path d={`M 30 -9 L 90 -22`} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={3} />
      <path d={`M 92 -28 L ${L} -38 Q ${L + 12} -38 ${L + 12} -24 L ${L + 12} 24 Q ${L + 12} 38 ${L} 38 L 92 28 Z`} fill={`url(#${id}-bar)`} />
      <path d={`M 100 -22 L ${L - 6} -30`} stroke="#FFFFF0" strokeOpacity={0.7} strokeWidth={5} strokeLinecap="round" />
      <path d={`M 92 -28 L 92 28`} stroke="#6E5A04" strokeWidth={3} opacity={0.6} />
      <rect x={L - 70} y={-38} width={10} height={76} fill="#C9AA0A" opacity={0.5} />
      <path d={`M 92 -28 L ${L} -38 Q ${L + 12} -38 ${L + 12} -24 L ${L + 12} 24 Q ${L + 12} 38 ${L} 38 L 92 28 Z`} fill="none" stroke="#7A6204" strokeWidth={2} />
    </g>
  );
};

// Square yellow sticky note on a little wooden stand; children = what is written on it (its own 340 x 340 units).
export const NoteOnStand: React.FC<{ size?: number; id: string; children?: React.ReactNode }> = ({ size = 340, id, children }) => {
  const S = size;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF3A0" /><stop offset="60%" stopColor="#FBE470" /><stop offset="100%" stopColor="#E9C946" />
        </linearGradient>
        <linearGradient id={`${id}-band`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8CF55" stopOpacity={0.9} /><stop offset="100%" stopColor="#F7E37A" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-stand`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3A3D42" /><stop offset="100%" stopColor="#0E0F11" />
        </linearGradient>
      </defs>
      {/* shadow on the desk behind/below */}
      <ellipse cx={30} cy={S / 2 + 30} rx={S * 0.62} ry={40} fill="#000" opacity={0.5} filter="url(#desk-soft16)" />
      {/* paper, leaning back a touch: a slight trapezoid, the bottom-right corner curling */}
      <path d={`M ${-S / 2 + 6} ${-S / 2} L ${S / 2 - 6} ${-S / 2} L ${S / 2} ${S / 2 - 30} Q ${S / 2 - 6} ${S / 2 - 4} ${S / 2 - 40} ${S / 2} L ${-S / 2} ${S / 2} Z`} fill={`url(#${id}-paper)`} />
      <path d={`M ${-S / 2 + 6} ${-S / 2} L ${S / 2 - 6} ${-S / 2} L ${S / 2 - 5} ${-S / 2 + 60} L ${-S / 2 + 5} ${-S / 2 + 60} Z`} fill={`url(#${id}-band)`} />
      <path d={`M ${S / 2} ${S / 2 - 30} Q ${S / 2 - 6} ${S / 2 - 4} ${S / 2 - 40} ${S / 2} Q ${S / 2 - 30} ${S / 2 - 20} ${S / 2} ${S / 2 - 30} Z`} fill="#D9B738" />
      <g filter="url(#desk-paper)" opacity={0.35}><rect x={-S / 2} y={-S / 2} width={S} height={S} /></g>
      <g>{children}</g>
      {/* the stand: a black slotted holder like the index-card holders in the refs, in front of the paper's foot */}
      <path d={`M ${-S * 0.42} ${S / 2 - 26} L ${S * 0.42} ${S / 2 - 26} L ${S * 0.46} ${S / 2 + 30} L ${-S * 0.46} ${S / 2 + 30} Z`} fill={`url(#${id}-stand)`} />
      <path d={`M ${-S * 0.42} ${S / 2 - 26} L ${S * 0.42} ${S / 2 - 26}`} stroke="#8A9098" strokeWidth={3} opacity={0.7} />
      <path d={`M ${-S * 0.46} ${S / 2 + 30} L ${S * 0.46} ${S / 2 + 30}`} stroke="#200C04" strokeWidth={4} />
    </g>
  );
};

function hex(c: string): [number, number, number] {
  const m = c.replace("#", "");
  return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)];
}
