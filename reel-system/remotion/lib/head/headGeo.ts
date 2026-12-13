import { Pt } from "../art/paint";

// Shared geometry for the head subjects (head-side = the outside, lateral view; head-section = the same head cut down the
// middle, a midsagittal section). Both face the viewer's LEFT and share one 760 x 940 local canvas, so the exploded
// scene's `inside` can cross-fade from the outside to the cut without anything jumping.
//
// The lower jaw is "skinned": every point carries a weight w (0 = skull, 1 = rides fully on the mandible) and is turned
// round the jaw joint (TMJ, just in front of the ear) by w x the jaw angle. So the chin, lower lip and floor of the mouth
// swing down together and the cheek and the front of the neck stretch smoothly between them.
// Proportions follow refs.md ("human head profile", "head sagittal section"): face height (nasion-menton) about 0.55 of
// the head height, ear between brow and nose base, jaw joint just in front of the tragus, eye about a third of the way
// back from the nose tip to the ear.

export const SIZE: [number, number] = [760, 940];
export const TMJ: Pt = [432, 452];
export const JAW_MAX = -24; // degrees at a full yawn (screen: counter-clockwise, the chin swings down)
// the jaw joint also glides forward and down as the mouth opens wide (the condyle rides onto the bump in front of the
// socket), which keeps the chin from swinging back into the throat
export const GLIDE: Pt = [-34, 10];

export type WPt = [number, number, number]; // x, y, jaw weight

export function rot(p: Pt, deg: number, c: Pt = TMJ): Pt {
  const r = (deg * Math.PI) / 180, dx = p[0] - c[0], dy = p[1] - c[1];
  return [c[0] + dx * Math.cos(r) - dy * Math.sin(r), c[1] + dx * Math.sin(r) + dy * Math.cos(r)];
}
// a weighted point under the jaw angle
export const J = (p: WPt, jaw: number): Pt => {
  if (!p[2]) return [p[0], p[1]];
  const r = rot([p[0], p[1]], JAW_MAX * jaw * p[2]);
  return [r[0] + GLIDE[0] * jaw * p[2], r[1] + GLIDE[1] * jaw * p[2]];
};
export const Js = (ps: WPt[], jaw: number): Pt[] => ps.map((p) => J(p, jaw));
// a point that rides fully on the mandible
export const M = (p: Pt, jaw: number): Pt => J([p[0], p[1], 1], jaw);
export const lerpPts = (a: Pt[], b: Pt[], t: number): Pt[] => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
export const Ms = (ps: Pt[], jaw: number): Pt[] => ps.map((p) => M(p, jaw));

// The outline of the head and neck, clockwise from the crown. Facing left: forehead, nose and chin on the left.
export const OUTLINE: WPt[] = [
  [405, 58, 0], [520, 70, 0], [612, 122, 0], [676, 208, 0], [702, 312, 0], [694, 412, 0], [664, 492, 0], [626, 548, 0],
  [606, 620, 0], [598, 720, 0], [598, 830, 0], [604, 940, 0],
  [300, 940, 0], [290, 850, 0], [286, 790, 0.05], [280, 752, 0.3], [262, 732, 0.7], [226, 722, 0.95],
  [196, 712, 1], [172, 692, 1], [160, 660, 1], [164, 630, 1], [158, 612, 1], [150, 596, 1], [158, 582, 1], [170, 577, 1],
  // the lips meet here (stomion); upper lip and up are skull (w 0)
  [170, 572, 0], [150, 560, 0], [148, 544, 0], [156, 528, 0], [160, 512, 0], [140, 506, 0], [116, 492, 0], [104, 474, 0],
  [112, 452, 0], [136, 412, 0], [160, 378, 0], [176, 356, 0], [172, 334, 0], [180, 300, 0], [196, 240, 0], [230, 172, 0],
  [282, 110, 0], [338, 74, 0],
];
// index of the lower and upper lip points at the mouth (OUTLINE), so the mouth opening can be drawn between them
export const LIP_LOW = 25, LIP_UP = 26;

// The mouth cavity seen from the side when the jaw opens: upper inner lip line (fixed), lower inner lip line (rides on
// the jaw), back to the corner of the mouth (half weight: the corner stretches).
export const MOUTH_UP: WPt[] = [[170, 572, 0], [186, 571, 0], [204, 574, 0], [214, 580, 0.35]];
export const MOUTH_LOW: WPt[] = [[170, 577, 1], [186, 584, 1], [204, 586, 0.85], [214, 580, 0.35]];

// Points used by both views (label anchors, flow waypoints). Jaw points move with the jaw: use M() on them.
export const P = {
  eye: [250, 380] as Pt,
  ear: [478, 424] as Pt,
  nose: [110, 470] as Pt,
  mouth: [168, 575] as Pt,
  chin: [168, 664] as Pt,
  forehead: [215, 250] as Pt,
};
