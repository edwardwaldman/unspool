"use client";

import { useEffect, useRef } from "react";
import { mutedColor, threadHex } from "./accent";

/**
 * The reel's backdrop: a slow field of faint dots and hairline connections on ink, a few tinted
 * with the thread accent. `pulse` changes (e.g. per beat) send a soft ripple through it.
 *
 * A pause freezes it where it is: the dots are made once and only the drawing loop stops and starts. It used to be
 * built again on every pause and resume, which cleared the canvas for the whole pause and brought the dots back in
 * new random places.
 */
export function ParticleField({ active, pulse }: { active: boolean; pulse: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pulseRef = useRef({ value: pulse, at: 0 });
  const activeRef = useRef(active);
  /** Restarts the drawing loop (set by the setup effect). */
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    if (pulseRef.current.value !== pulse) pulseRef.current = { value: pulse, at: performance.now() };
  }, [pulse]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const accent = threadHex(canvas);
    const base = mutedColor(canvas);
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    type P = { x: number; y: number; vx: number; vy: number; r: number; a: number; hot: boolean };
    let parts: P[] = [];

    // Sized from the layout box, which the reel's punch and push-in scales don't change (the on-screen box does, so
    // it was rebuilt at 401x861 mid-punch). Only a real change of size rebuilds it; the dots that still fit stay put.
    const resize = () => {
      const nw = canvas.clientWidth, nh = canvas.clientHeight;
      if (nw === w && nh === h) return;
      w = nw;
      h = nh;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * h) / 5200);
      parts = parts.filter((p) => p.x <= w + 5 && p.y <= h + 5).slice(0, n);
      while (parts.length < n)
        parts.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.12,
          vy: (Math.random() - 0.5) * 0.12 - 0.04,
          r: Math.random() * 1.3 + 0.35,
          a: Math.random() * 0.3 + 0.08,
          hot: Math.random() < 0.08,
        });
      // Setting the size cleared the canvas: draw the frame again at once, not a blank frame first.
      draw(performance.now(), false);
    };

    const draw = (now: number, loop = true) => {
      const active = activeRef.current;
      ctx.clearRect(0, 0, w, h);
      const since = (now - pulseRef.current.at) / 1000;
      const ripple = pulseRef.current.at ? since * Math.max(w, h) * 0.9 : -1;
      const cx = w / 2;
      const cy = h * 0.58;

      // Faint connecting lines between near "hot" particles.
      ctx.lineWidth = 0.6;
      for (let i = 0; i < parts.length; i++) {
        const a = parts[i];
        if (!a.hot) continue;
        for (let j = i + 1; j < parts.length; j++) {
          const b = parts[j];
          if (!b.hot) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 110 * 110) {
            ctx.strokeStyle = accent;
            ctx.globalAlpha = (1 - Math.sqrt(d2) / 110) * 0.1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const p of parts) {
        if (active && loop) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -5) p.x = w + 5;
          if (p.x > w + 5) p.x = -5;
          if (p.y < -5) p.y = h + 5;
          if (p.y > h + 5) p.y = -5;
        }
        let boost = 0;
        if (ripple >= 0 && since < 1.6) {
          const d = Math.hypot(p.x - cx, p.y - cy);
          const band = Math.abs(d - ripple);
          if (band < 40) boost = (1 - band / 40) * (1 - since / 1.6);
        }
        ctx.globalAlpha = Math.min(0.7, p.a + boost * 0.45);
        ctx.fillStyle = p.hot || boost > 0.2 ? accent : base;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + boost * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!loop) return;
      // Paused: the last frame stays on the canvas, and the loop waits for wake().
      raf = active ? requestAnimationFrame((t) => draw(t)) : 0;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    wake.current = () => {
      if (!raf) raf = requestAnimationFrame((t) => draw(t));
    };
    raf = requestAnimationFrame((t) => draw(t));
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      wake.current = () => {};
    };
  }, []);

  useEffect(() => {
    activeRef.current = active;
    if (active) wake.current();
  }, [active]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
}
