import React from "react";
import { AbsoluteFill, random, useCurrentFrame } from "remotion";

export const Background: React.FC<{ style: any }> = ({ style }) => {
  const f = useCurrentFrame();
  const n = style.motion.particles;
  const c = style.colors;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 60% at 50% 46%, ${c.bgInner} 0%, #08112A 45%, ${c.bgOuter} 100%)` }}>
      {/* faint blueprint grid, very low contrast */}
      <AbsoluteFill style={{
        opacity: 0.06,
        backgroundImage: `linear-gradient(${c.accent} 1px, transparent 1px), linear-gradient(90deg, ${c.accent} 1px, transparent 1px)`,
        backgroundSize: "90px 90px", backgroundPosition: `0px ${(f * 0.25) % 90}px`,
        maskImage: "radial-gradient(ellipse 70% 50% at 50% 50%, black 0%, transparent 75%)",
        WebkitMaskImage: "radial-gradient(ellipse 70% 50% at 50% 50%, black 0%, transparent 75%)",
      }} />
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        {Array.from({ length: n }).map((_, i) => {
          const x0 = random(`px${i}`) * 1080;
          const y0 = random(`py${i}`) * 1920;
          const sp = 0.15 + random(`ps${i}`) * 0.45;
          const r = 1 + random(`pr${i}`) * 2.4;
          const y = (((y0 - f * sp) % 1920) + 1920) % 1920;
          const x = x0 + Math.sin((f + i * 37) / 70) * 14;
          const tw = 0.35 + 0.65 * Math.abs(Math.sin((f + i * 53) / 45));
          return <circle key={i} cx={x} cy={y} r={r} fill={c.particle} opacity={tw} />;
        })}
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 70% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};
