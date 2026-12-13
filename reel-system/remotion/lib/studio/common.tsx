import React from "react";
import { prog, ease } from "../anim";

// Shared helpers for the studio scene (remotion/scenes/Studio.tsx): the photoreal product look on black
// (rules/visuals.md "Real products, real references", owner 2026-12-13).

export type Pt = [number, number];
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left

// CSS matrix3d that maps a w x h box (transform-origin 0 0) onto any quadrilateral: puts a flat screen UI onto a
// photographed screen in perspective.
export function quadMatrix(w: number, h: number, q: Quad): string {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1];
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + hh * p3[0], c = p0[0];
  const d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + hh * p3[1], f = p0[1];
  const v = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${v.map((x) => x.toFixed(8)).join(",")})`;
}

// bilinear point inside a quad (u, v in 0..1): keys on a keyboard deck, shelves on a wall...
export const bil = (q: Quad, u: number, v: number): Pt => {
  const top: Pt = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u];
  const bot: Pt = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u];
  return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
};
export const quadPath = (q: Pt[]) => "M " + q.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ") + " Z";
export const sub = (q: Quad, u0: number, v0: number, u1: number, v1: number): Quad => [bil(q, u0, v0), bil(q, u1, v0), bil(q, u1, v1), bil(q, u0, v1)];

// subject-state values eased by `set:<name>:<value>[:<frames>]` beats, as in the exploded scene
export function params(shot: any, beats: number[], f: number, init: Record<string, number> = {}) {
  const out: Record<string, number> = { ...init, ...(shot.props?.params || {}) };
  const sets = (shot.beats || []).map((b: any, i: number) => ({ a: b.action || "", frame: beats[i] }))
    .filter((x: any) => x.a.startsWith("set:")).sort((a: any, b: any) => a.frame - b.frame);
  for (const s of sets) {
    const [, name, val, len] = s.a.split(":");
    if (f < s.frame) break;
    const from = out[name] ?? 0;
    out[name] = from + (Number(val) - from) * prog(f, s.frame, Number(len) || 12, ease);
  }
  return out;
}

// The two logo files from Wikimedia Commons (output/<slug>/assets, LICENSES.md): drawn only beside the real brand's
// product, never as an endorsement of Unspool.
export const AppleLogo: React.FC<{ size: number; color?: string }> = ({ size, color = "#fff" }) => (
  <svg width={size * 0.814} height={size} viewBox="0 0 814 1000" style={{ display: "inline-block", verticalAlign: "middle" }}>
    <path fill={color} d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" />
  </svg>
);
export const NvidiaWordmark: React.FC<{ height: number; color?: string }> = ({ height, color = "#fff" }) => (
  <svg width={(height * 630.2) / 118.2} height={height} viewBox="316.2 33.8 630.2 118.2" style={{ display: "inline-block", verticalAlign: "middle" }}>
    <path fill={color} d="M578.2 34v118h33.3V34h-33.3zm-262-.2v118.1h33.6V60.2l26.2.1c8.6 0 14.6 2.1 18.7 6.5 5.3 5.6 7.4 14.7 7.4 31.2v53.9h32.6V86.7c0-46.6-29.7-52.9-58.7-52.9h-59.8zm315.7.2v118h54c28.8 0 38.2-4.8 48.3-15.5 7.2-7.5 11.8-24.1 11.8-42.2 0-16.6-3.9-31.4-10.8-40.6C723 37.2 705.2 34 678.6 34h-46.7zm33 25.6h14.3c20.8 0 34.2 9.3 34.2 33.5s-13.4 33.6-34.2 33.6h-14.3V59.6zM530.2 34l-27.8 93.5L475.8 34h-36l38 118h48l38.4-118h-34zm231.4 118h33.3V34h-33.3v118zM855 34l-46.5 117.9h32.8l7.4-20.9h55l7 20.8h35.7L899.5 34H855zm21.6 21.5l20.2 55.2h-41l20.8-55.2z" />
  </svg>
);

export const C = { gold: "#F5B942", blue: "#4C8DFF", green: "#34D399", red: "#F87171", violet: "#A78BFA", teal: "#2DD4BF", orange: "#FB923C" };

// A small stack of photocopies (refs.md "photocopy stack"): the data being copied.
export const Paper: React.FC<{ x: number; y: number; s?: number; rot?: number; heat?: number; op?: number }> = ({ x, y, s = 1, rot = -6, heat = 0, op = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={op}>
    <rect x={-26} y={-32} width={52} height={66} rx={3} fill="#000" opacity={0.45} transform="translate(6 8)" filter="url(#st-blur4)" />
    {[3, 2, 1, 0].map((k) => <rect key={k} x={-26 + k * 2.5} y={-32 - k * 3} width={52} height={66} rx={2.5} fill={k ? "#DCD7CB" : "#FAF8F2"} stroke="#9C9686" strokeWidth={0.8} />)}
    {[0, 1, 2, 3, 4].map((j) => <rect key={j} x={-18} y={-30 + j * 11} width={j === 4 ? 20 : 36} height={4} rx={2} fill="#8E96A8" />)}
    {heat > 0.01 && <rect x={-30} y={-46} width={60} height={84} rx={6} fill={C.red} opacity={0.45 * heat} filter="url(#st-blur8)" />}
  </g>
);

