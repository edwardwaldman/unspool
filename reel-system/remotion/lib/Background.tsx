import React from "react";
import { AbsoluteFill, random, useCurrentFrame } from "remotion";

// `cam` (already scaled by style.camera.parallax) shifts the grid and particles: the far layer moves slower than the
// shots during a camera move, which is what makes the world read as one continuous space.
export const Background: React.FC<{ style: any; cam?: { x: number; y: number; z: number } }> = ({ style, cam = { x: 0, y: 0, z: 0 } }) => {
  const f = useCurrentFrame();
  const n = style.motion.particles;
  const c = style.colors;
  // "studio" (style background.mode, owner 2026-12-13): a pure black product-photography stage: no grid, no particles,
  // one soft overhead key light and a faint floor glow, so photoreal products and saturated accents carry the frame
  if (style.background?.mode === "studio") {
    const b = style.background;
    return (
      <AbsoluteFill style={{ background: "#000" }}>
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 38% at 50% ${b.keyY ?? 40}%, ${b.key ?? "rgba(255,255,255,0.055)"} 0%, rgba(0,0,0,0) 70%)`,
          transform: `translate(${-cam.x * 0.5}px, ${-cam.y * 0.5}px)` }} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 60% at 50% 46%, ${c.bgInner} 0%, #08112A 45%, ${c.bgOuter} 100%)` }}>
      {/* faint blueprint grid, very low contrast */}
      <AbsoluteFill style={{
        opacity: 0.06,
        backgroundImage: `linear-gradient(${c.accent} 1px, transparent 1px), linear-gradient(90deg, ${c.accent} 1px, transparent 1px)`,
        backgroundSize: "90px 90px", backgroundPosition: `${-cam.x % 90}px ${(f * 0.25 - cam.y) % 90}px`,
        transform: `scale(${1 + 0.05 * cam.z})`,
        maskImage: "radial-gradient(ellipse 70% 50% at 50% 50%, black 0%, transparent 75%)",
        WebkitMaskImage: "radial-gradient(ellipse 70% 50% at 50% 50%, black 0%, transparent 75%)",
      }} />
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        {Array.from({ length: n }).map((_, i) => {
          const x0 = random(`px${i}`) * 1080;
          const y0 = random(`py${i}`) * 1920;
          const sp = 0.15 + random(`ps${i}`) * 0.45;
          const r = 1 + random(`pr${i}`) * 2.4;
          const depth = 0.6 + 0.8 * random(`pd${i}`); // particles at different depths drift at different speeds
          const y = (((y0 - f * sp - cam.y * depth) % 1920) + 1920) % 1920;
          const x = ((((x0 - cam.x * depth) % 1080) + 1080) % 1080) + Math.sin((f + i * 37) / 70) * 14;
          const tw = 0.35 + 0.65 * Math.abs(Math.sin((f + i * 53) / 45));
          return <circle key={i} cx={x} cy={y} r={r} fill={c.particle} opacity={tw} />;
        })}
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 70% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};
