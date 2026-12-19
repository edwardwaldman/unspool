// Isometric projection for the board subjects (remotion/lib/board): world units u (to the lower right), v (to the lower
// left) on the board plane and h (up), seen from the front corner. Shared by the renderer (PcBoard.tsx) and the geometry
// script that writes pc-board.subject.json, so labels and flows land on the drawn parts.
export const ISO = { ox: 500, oy: 120, s: 0.56, c: 0.8660254 };

export type P3 = [number, number, number];
export const iso = (u: number, v: number, h = 0): [number, number] => [ISO.ox + (u - v) * ISO.c * ISO.s, ISO.oy + (u + v) * 0.5 * ISO.s - h * ISO.s];
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
export const pts = (list: P3[]) => list.map(([u, v, h]) => iso(u, v, h).map(f1).join(" ")).join(" ");
export const poly = (list: P3[]) => "M " + list.map(([u, v, h]) => iso(u, v, h).map(f1).join(" ")).join(" L ") + " Z";

// The three visible faces of a box [u0, u1] x [v0, v1] x [h0, h1]: top, front-left (the v = v1 face) and front-right
// (the u = u1 face).
export const boxFaces = (u0: number, u1: number, v0: number, v1: number, h0: number, h1: number) => ({
  top: poly([[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]]),
  left: poly([[u0, v1, h0], [u1, v1, h0], [u1, v1, h1], [u0, v1, h1]]),
  right: poly([[u1, v0, h0], [u1, v1, h0], [u1, v1, h1], [u1, v0, h1]]),
});

// A point on the top face of a box, or anywhere: screen point of (u, v, h).
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
