"use client";

import { useEffect, useRef } from "react";
import { mutedColor, threadHex } from "./accent";
import { useReelLive } from "./reel-live";

/** The same "random" number for the same dot every time, so a rebuild never reshuffles the crowd. */
const hash = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * A stadium-like field of tiny dots seen from above (the whole group), with a glowing wave sweeping
 * around it and a highlighted subset lighting up (the sample / who it applies to).
 */
export function CrowdCanvas({ ratio, progress }: { ratio: number; progress: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(progress);
  const live = useReelLive();
  const liveRef = useRef(live);
  useEffect(() => {
    progressRef.current = progress;
    liveRef.current = live;
  }, [progress, live]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const accent = threadHex(canvas);
    const base = mutedColor(canvas);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    type Dot = { x: number; y: number; angle: number; picked: boolean; jitter: number };
    let dots: Dot[] = [];

    // Sized from the layout box: the on-screen box grows and shrinks with the picture's pop-in scale, so it was rebuilt
    // (and the canvas cleared) on every frame of the entrance. Only a real change of size rebuilds it, and the frame
    // is drawn again at once rather than left blank until the next one.
    const build = () => {
      const nw = canvas.clientWidth, nh = canvas.clientHeight;
      if (nw === w && nh === h && dots.length) return;
      w = nw;
      h = nh;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const cx = w / 2;
      const cy = h / 2;
      const rx = w * 0.46;
      const ry = h * 0.44;
      const rings = 15;
      for (let r = 0; r < rings; r++) {
        const t = 0.45 + (r / rings) * 0.55; // inner field is empty, like the pitch
        const count = Math.round(70 + r * 9);
        for (let k = 0; k < count; k++) {
          const angle = (k / count) * Math.PI * 2 + r * 0.13;
          dots.push({
            x: cx + Math.cos(angle) * rx * t,
            y: cy + Math.sin(angle) * ry * t,
            angle,
            picked: false,
            jitter: hash(dots.length),
          });
        }
      }
      // Deterministic-ish sample spread around the bowl.
      const target = Math.round(dots.length * ratio);
      const order = dots.map((_, i) => i).sort((a, b) => dots[a].jitter - dots[b].jitter);
      for (let i = 0; i < target; i++) dots[order[i]].picked = true;
    };
    let raf = 0;
    // The wave's clock only runs while the reel plays, so a pause holds it where it is.
    let time = 0;
    let last = 0;
    const draw = (now: number, loop = true) => {
      if (loop) {
        raf = requestAnimationFrame(draw);
        if (last && liveRef.current) time += Math.min(0.1, (now - last) / 1000);
        last = now;
      }
      const p = progressRef.current;
      ctx.clearRect(0, 0, w, h);
      const waveAngle = (time * 1.1) % (Math.PI * 2);
      const reveal = Math.min(1, Math.max(0, (p - 0.25) / 0.45));
      for (const d of dots) {
        let diff = Math.abs(((d.angle - waveAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        diff = Math.PI - diff;
        const wave = Math.max(0, 1 - diff / 0.55);
        const lit = d.picked && d.jitter / Math.max(ratio, 0.001) <= reveal * 1.0001;
        // The whole group must read at a glance: at 1.2px and 16% opacity the population was a near-black frame
        // until the sample lit up. The accent colour means "in the share" and nothing else, so the picture shows the
        // share the number says: a glow on every lit dot and the sweeping wave painted in the accent too made a third
        // of the crowd look like most of it. Flat dots like the rest of the reel; the wave only brightens.
        const size = 1.7 + wave * 0.6 + (lit ? 0.4 : 0);
        ctx.globalAlpha = lit ? 1 : 0.42 + wave * 0.45;
        ctx.fillStyle = lit ? accent : base;
        ctx.beginPath();
        ctx.arc(d.x, d.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const rebuild = () => {
      const before = w * 10000 + h;
      build();
      if (w * 10000 + h !== before) draw(performance.now(), false);
    };
    build();
    const ro = new ResizeObserver(rebuild);
    ro.observe(canvas);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [ratio]);

  return <canvas ref={ref} className="h-full w-full" aria-hidden />;
}
