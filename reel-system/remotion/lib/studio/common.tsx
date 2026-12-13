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


// The full NVIDIA logo from Commons "NVIDIA logo.svg" (Nvidia, Apache 2.0; a trademark of NVIDIA): the green eye mark
// (#76B900) and the wordmark, in its own proportions (164 x 30), never squashed. On a dark tile the wordmark is white.
const NV_EYE = "M16.889,8.985L16.889,6.28C17.151,6.26 17.417,6.247 17.687,6.238C25.087,6.006 29.942,12.597 29.942,12.597C29.942,12.597 24.698,19.879 19.076,19.879C18.333,19.882 17.594,19.764 16.889,19.529L16.889,11.325C19.769,11.673 20.349,12.945 22.081,15.833L25.933,12.585C25.933,12.585 23.121,8.897 18.381,8.897C17.866,8.897 17.373,8.933 16.889,8.985ZM16.889,0.047L16.889,4.09C17.154,4.069 17.42,4.052 17.687,4.042C27.977,3.696 34.682,12.482 34.682,12.482C34.682,12.482 26.982,21.846 18.959,21.846C18.224,21.846 17.535,21.778 16.889,21.663L16.889,24.161C17.442,24.231 18.015,24.273 18.613,24.273C26.078,24.273 31.477,20.461 36.705,15.948C37.572,16.642 41.121,18.331 41.85,19.071C36.879,23.231 25.295,26.586 18.727,26.586C18.113,26.584 17.5,26.552 16.889,26.49L16.889,30L45.264,30L45.264,0.047L16.889,0.047ZM16.889,19.529L16.889,21.662C9.984,20.432 8.067,13.254 8.067,13.254C8.067,13.254 11.383,9.58 16.889,8.985L16.889,11.325L16.878,11.324C13.988,10.977 11.731,13.677 11.731,13.677C11.731,13.677 12.996,18.221 16.889,19.529ZM4.625,12.943C4.625,12.943 8.717,6.903 16.889,6.28L16.889,4.088C7.838,4.815 0,12.48 0,12.48C0,12.48 4.439,25.313 16.889,26.488L16.889,24.16C7.753,23.011 4.625,12.943 4.625,12.943Z";
const NV_WORD = "M96.374,5.707L96.376,25.367L101.928,25.367L101.928,5.707L96.374,5.707ZM52.697,5.681L52.697,25.367L58.3,25.367L58.3,10.086L62.67,10.1C64.107,10.1 65.1,10.445 65.793,11.184C66.672,12.12 67.03,13.628 67.03,16.389L67.03,25.367L72.457,25.367L72.457,14.49C72.457,6.727 67.509,5.68 62.668,5.68L52.698,5.68L52.697,5.681ZM105.314,5.708L105.314,25.367L114.32,25.367C119.118,25.367 120.684,24.569 122.377,22.78C123.575,21.524 124.348,18.766 124.348,15.753C124.348,12.99 123.693,10.525 122.551,8.99C120.494,6.245 117.531,5.708 113.106,5.708L105.314,5.708ZM110.822,9.988L113.209,9.988C116.672,9.988 118.912,11.544 118.912,15.579C118.912,19.616 116.672,21.171 113.209,21.171L110.822,21.171L110.822,9.988ZM88.369,5.708L83.735,21.288L79.295,5.709L73.302,5.708L79.642,25.367L87.645,25.367L94.036,5.708L88.369,5.708ZM126.932,25.367L132.485,25.367L132.485,5.709L126.93,5.708L126.932,25.367ZM142.496,5.715L134.743,25.36L140.218,25.36L141.445,21.888L150.62,21.888L151.781,25.36L157.725,25.36L149.913,5.714L142.496,5.715ZM146.1,9.3L149.464,18.504L142.631,18.504L146.101,9.3L146.1,9.3Z";
export const NvidiaEye: React.FC<{ height: number }> = ({ height }) => (
  <svg width={(height * 45.264) / 30} height={height} viewBox="0 0 45.264 30" style={{ display: "block", fillRule: "evenodd" }}><path fill="#76B900" d={NV_EYE} /></svg>
);
export const NvidiaLogo: React.FC<{ height: number; word?: string }> = ({ height, word = "#fff" }) => (
  <svg width={(height * 158) / 30} height={height} viewBox="0 0 158 30" style={{ display: "block", fillRule: "evenodd" }}>
    <path fill="#76B900" d={NV_EYE} /><path fill={word} d={NV_WORD} />
  </svg>
);
// Just the wordmark letters of the same file (for tight spots), same proportions.
export const NvidiaWord: React.FC<{ height: number; color?: string }> = ({ height, color = "#fff" }) => (
  <svg width={(height * (158 - 52.6)) / 19.7} height={height} viewBox="52.6 5.68 105.2 19.7" style={{ display: "block" }}><path fill={color} d={NV_WORD} /></svg>
);

// A slow light sweep across metal or glass: a bright diagonal band whose position moves with the frame.
export const sweepStops = (t: number, period = 150, width = 0.16) => {
  const c = ((t % period) / period) * 1.8 - 0.4;
  return [Math.max(0, c - width), Math.min(1, Math.max(0, c)), Math.min(1, c + width)];
};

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

