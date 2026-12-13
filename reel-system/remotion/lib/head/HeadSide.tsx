import React from "react";
import { Body, Pt, smooth } from "../art/paint";
import { LayerProps, Subject } from "../art/subject";
import geometry from "./head-side.subject.json";
import { OUTLINE, MOUTH_UP, MOUTH_LOW, J, Js, M, Ms, WPt, rot, JAW_MAX } from "./headGeo";

// A person's head, outside view from the side (lateral view, facing the viewer's LEFT), painted in code: skin, short
// hair, the ear, the eye and brow, and an "x-ray" layer with the two big jaw muscles (temporalis, masseter) that light
// up for the stretch. Original art, drawn after refs.md ("human head profile", "person yawning", "jaw muscles").
// State (q, from set: beats): jaw 0..1 opens the mouth (a yawn), eyes 0..1 squeezes the eyes shut, brow 0..1 lifts the
// brows, mus 0..1 shows the muscles. Local canvas 760 x 940 (shared with head-section).

const SKIN = { hi: "#F3CDB2", mid: "#D49A7B", lo: "#8A5540", edge: "#5A3022" };
const HAIR = { hi: "#6B4A36", mid: "#3A2619", lo: "#1C110B", edge: "#0E0805" };
const EAR = { hi: "#F2C3A6", mid: "#CF8F70", lo: "#8E5440", edge: "#5A2E20" };
const MUSCLE = { hi: "#E8705C", mid: "#B0332A", lo: "#5E0E10", edge: "#2E0406" };

const box = (pts: Pt[]): [number, number, number, number] => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const q0 = (q: Record<string, number> | undefined, k: string) => Math.max(0, Math.min(1.2, q?.[k] ?? 0));

const Shadow: React.FC<LayerProps> = () => (
  <g>
    <path d={smooth(OUTLINE.map((p) => [p[0], p[1]] as Pt))} transform="translate(26 34)" fill="#000" opacity={0.4} filter="url(#art-shadow)" />
  </g>
);

// skin + the open mouth
const Skin: React.FC<LayerProps> = ({ id, q }) => {
  const jaw = q0(q, "jaw");
  const out = Js(OUTLINE, jaw);
  const b = box(out);
  // mouth cavity between the inner lip lines
  const cav = [...Js(MOUTH_UP, jaw), ...Js(MOUTH_LOW, jaw).reverse()];
  const open = jaw > 0.04;
  const jl: WPt[] = [[200, 706, 1], [262, 690, 1], [340, 660, 1], [410, 628, 0.9], [436, 560, 0.5], [438, 500, 0.15]];
  return (
    <g>
      <Body id={`${id}-s`} d={smooth(out)} tone={SKIN} box={b} fiberOpacity={0} inner={20} light={[0.28, 0.22]} spec={[262, 300, 70, 46, -30]} rim={0.8} rimSide="right" outline="rgba(60,24,14,0.75)">
        {/* form shading: eye socket, cheekbone light, under-jaw shadow on the neck, the side of the neck */}
        <ellipse cx={262} cy={372} rx={48} ry={30} fill="#7A3E2C" opacity={0.28} filter="url(#art-soft8)" />
        <ellipse cx={318} cy={452} rx={70} ry={34} fill="#FFE3D0" opacity={0.22} filter="url(#art-soft14)" />
        <path d={smooth(Js(jl, jaw), false)} fill="none" stroke="#5E2C1E" strokeWidth={34} opacity={0.32} filter="url(#art-soft14)" />
        <path d={smooth(Js([[258, 744, 0.4], [330, 720, 0.6], [420, 690, 0.5], [540, 640, 0.1], [596, 600, 0]], jaw), false)} fill="none" stroke="#4A2016" strokeWidth={60} opacity={0.3} filter="url(#art-soft14)" />
        {/* the neck muscle running from behind the ear down to the collarbone */}
        <path d={smooth([[470, 520], [440, 640], [380, 780], [330, 930]], false)} fill="none" stroke="#FFE0CB" strokeWidth={26} opacity={0.14} filter="url(#art-soft8)" />
        <path d={smooth([[486, 530], [462, 650], [404, 790], [356, 930]], false)} fill="none" stroke="#5E2C1E" strokeWidth={14} opacity={0.18} filter="url(#art-soft8)" />
        {/* cheek blush */}
        <ellipse cx={282} cy={492} rx={52} ry={34} fill="#E0745E" opacity={0.18} filter="url(#art-soft14)" />
      </Body>
      {/* nostril wing and the fold from the nose to the corner of the mouth */}
      <path d={smooth([[150, 486], [168, 478], [184, 488], [180, 504], [160, 508]], false)} fill="none" stroke="#6E3424" strokeWidth={3.2} opacity={0.7} strokeLinecap="round" />
      <ellipse cx={156} cy={500} rx={11} ry={5} fill="#3E1A10" opacity={0.6} transform="rotate(-14 156 500)" />
      <path d={smooth(Js([[188, 504, 0], [204, 540, 0.1], [216, 576, 0.4], [214, 600, 0.7]], jaw), false)} fill="none" stroke="#7A3A28" strokeWidth={3} opacity={0.45} strokeLinecap="round" filter="url(#art-soft2)" />
      {/* chin crease below the lower lip */}
      <path d={smooth(Js([[160, 614, 1], [176, 620, 1], [190, 616, 1]], jaw), false)} fill="none" stroke="#7A3A28" strokeWidth={2.6} opacity={0.45} strokeLinecap="round" />
      {/* lips: a little colour on the upper and lower lip */}
      <path d={smooth([[150, 552], [158, 546], [176, 552], [190, 566], [170, 572]])} fill="#B5605A" opacity={0.55} />
      <path d={smooth(Js([[152, 592, 1], [158, 582, 1], [176, 580, 1], [192, 586, 0.9], [178, 598, 1]], jaw))} fill="#B5605A" opacity={0.5} />
      {open && (
        <g>
          <defs><clipPath id={`${id}-mc`}><path d={smooth(cav)} /></clipPath></defs>
          <path d={smooth(cav)} fill="#2A0A0C" stroke="#5A1C18" strokeWidth={2} />
          <g clipPath={`url(#${id}-mc)`}>
            {/* upper teeth just inside the upper lip; lower teeth ride on the jaw; the tongue low in the mouth */}
            <path d={smooth([[166, 568], [222, 572], [224, 584], [168, 584]])} fill="#F4EEE2" opacity={0.95} />
            <path d={smooth(Ms([[170, 590], [214, 594], [216, 580], [172, 576]], jaw))} fill="#EDE5D6" opacity={0.9} />
            <ellipse cx={0} cy={0} rx={40} ry={16} fill="#C4545A" transform={`translate(${M([206, 596], jaw).join(" ")}) rotate(${JAW_MAX * jaw})`} />
            <ellipse cx={0} cy={0} rx={30} ry={46} fill="#000" opacity={0.6} filter="url(#art-soft8)" transform={`translate(${J([226, 600, 0.6], jaw).join(" ")})`} />
          </g>
        </g>
      )}
    </g>
  );
};

// short hair: a cap over the crown and the back, a sideburn in front of the ear
const HAIR_PTS: Pt[] = [[224, 214], [246, 150], [298, 98], [362, 62], [410, 48], [524, 58], [626, 112], [694, 204], [718, 312], [708, 418],
  [676, 500], [640, 548], [612, 520], [578, 470], [548, 420], [530, 366], [500, 340], [462, 338], [446, 360], [446, 408], [430, 414],
  [424, 360], [404, 310], [360, 268], [300, 236], [256, 226]];
const Hair: React.FC<LayerProps> = ({ id }) => (
  <g>
    <Body id={`${id}-h`} d={smooth(HAIR_PTS)} tone={HAIR} box={box(HAIR_PTS)} fiber={-28} fiberOpacity={0.6} inner={12} light={[0.3, 0.18]} spec={[360, 110, 90, 22, -18]} rim={0.7} outline="rgba(10,5,2,0.8)" />
    {/* strands: a few lighter flicks along the flow of the hair */}
    {[[[260, 200], [320, 130], [400, 86]], [[300, 222], [380, 150], [470, 100]], [[420, 300], [480, 220], [580, 150]], [[520, 380], [600, 300], [660, 220]], [[560, 450], [640, 380], [690, 300]]].map((s, k) => (
      <path key={k} d={smooth(s as Pt[], false)} fill="none" stroke="#9C7558" strokeWidth={2.2} opacity={0.35} strokeLinecap="round" />
    ))}
  </g>
);

// the ear: helix rim, the inner ridge (antihelix), the dark bowl (concha), tragus in front, lobe at the bottom
const EAR_OUT: Pt[] = [[456, 352], [484, 340], [516, 346], [536, 370], [540, 408], [530, 448], [514, 482], [500, 508], [480, 516], [462, 506], [458, 478], [450, 452], [446, 412], [448, 374]];
const Ear: React.FC<LayerProps> = ({ id }) => (
  <g>
    <path d={smooth(EAR_OUT)} transform="translate(8 10)" fill="#3A160C" opacity={0.35} filter="url(#art-soft4)" />
    <Body id={`${id}-e`} d={smooth(EAR_OUT)} tone={EAR} box={box(EAR_OUT)} fiberOpacity={0} inner={9} light={[0.3, 0.25]} spec={[480, 360, 20, 8, -10]} rim={0.7} outline="rgba(70,28,16,0.8)" />
    {/* helix fold */}
    <path d={smooth([[462, 362], [490, 352], [518, 362], [528, 396], [522, 440], [506, 476]], false)} fill="none" stroke="#7E3E2A" strokeWidth={4} opacity={0.6} strokeLinecap="round" />
    {/* antihelix ridge and the concha bowl */}
    <path d={smooth([[476, 380], [500, 376], [510, 404], [500, 440], [486, 462]], false)} fill="none" stroke="#FFE2CF" strokeWidth={5} opacity={0.4} strokeLinecap="round" />
    <path d={smooth([[466, 410], [488, 402], [496, 428], [486, 456], [468, 454], [462, 432]])} fill="#6A2C1C" opacity={0.75} filter="url(#art-soft2)" />
    <ellipse cx={466} cy={436} rx={7} ry={9} fill="#2A0C06" opacity={0.8} />
    {/* tragus: the small flap in front of the ear hole */}
    <path d={smooth([[452, 424], [460, 418], [462, 440], [454, 446]])} fill="#D9997A" stroke="#7E3E2A" strokeWidth={1.4} />
    {/* lobe */}
    <ellipse cx={482} cy={498} rx={14} ry={11} fill="#E8AE90" opacity={0.5} filter="url(#art-soft2)" />
  </g>
);

// the eye in profile: lids, a side-on iris, the brow above; eyes 0..1 squeezes it shut (crow's feet), brow lifts it
const Eye: React.FC<LayerProps> = ({ q }) => {
  const sh = q0(q, "eyes"), bl = q0(q, "brow");
  const lidY = 372 + 12 * sh; // upper lid comes down
  const lowY = 392 - 8 * sh;
  const by = -10 * bl + 4 * sh;
  return (
    <g>
      {/* eyebrow: a thick hair stroke following the brow ridge */}
      <path d={smooth([[214, 344 + by], [240, 336 + by], [272, 338 + by], [298, 348 + by]], false)} fill="none" stroke="#2E1B10" strokeWidth={11} strokeLinecap="round" opacity={0.9} />
      <path d={smooth([[218, 342 + by], [244, 334 + by], [270, 336 + by]], false)} fill="none" stroke="#6A4630" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      {bl > 0.05 && [0, 1].map((k) => <path key={k} d={smooth([[208, 300 - k * 16], [240, 294 - k * 16], [276, 298 - k * 16]], false)} fill="none" stroke="#7A3A28" strokeWidth={2} opacity={0.35 * bl} />)}
      {/* the opening: from the front of the eyeball (cornea) back to the outer corner */}
      {sh < 0.95 && (
        <g>
          <path d={`M 230 ${(lidY + lowY) / 2} Q 248 ${lidY - 6} 276 ${380 + 3 * sh} Q 252 ${lowY + 4} 230 ${(lidY + lowY) / 2} Z`} fill="#F4EEE8" />
          <ellipse cx={240} cy={(lidY + lowY) / 2} rx={6} ry={Math.max(0.5, 9 * (1 - sh))} fill="#3E2A1C" />
          <ellipse cx={238} cy={(lidY + lowY) / 2 - 2} rx={2} ry={Math.max(0.3, 2.5 * (1 - sh))} fill="#FFF" opacity={0.8} />
        </g>
      )}
      {/* upper lid with lashes, lower lid */}
      <path d={`M 228 ${(lidY + lowY) / 2} Q 248 ${lidY - 6} 278 ${380 + 3 * sh}`} fill="none" stroke="#2A140C" strokeWidth={3.6} strokeLinecap="round" />
      <path d={`M 224 ${(lidY + lowY) / 2 - 3} L 216 ${(lidY + lowY) / 2 - 8} M 230 ${lidY - 2} L 224 ${lidY - 9}`} stroke="#2A140C" strokeWidth={2} strokeLinecap="round" />
      <path d={`M 232 ${(lidY + lowY) / 2 + 2} Q 252 ${lowY + 4} 276 ${382 + 3 * sh}`} fill="none" stroke="#7A3A28" strokeWidth={2} opacity={0.7} />
      {/* lid crease above */}
      <path d={`M 236 ${lidY - 10} Q 256 ${lidY - 18} 280 ${374}`} fill="none" stroke="#7A3A28" strokeWidth={2} opacity={0.4} />
      {/* squeezed shut: crow's feet at the outer corner */}
      {sh > 0.3 && [[-10, -14], [0, -2], [8, 12]].map(([a, b], k) => (
        <path key={k} d={`M 284 ${382 + a * 0.3} Q 300 ${380 + a} 314 ${382 + b}`} fill="none" stroke="#6E3424" strokeWidth={2.2} opacity={0.55 * (sh - 0.3) / 0.7} strokeLinecap="round" />
      ))}
    </g>
  );
};

// x-ray: the two big jaw muscles, with the cheekbone arch they hang from. temporalis: a fan on the side of the skull
// that narrows under the arch onto the jaw's front spike (coronoid); masseter: the thick block from the arch to the
// angle of the jaw. Both ride the jaw where they attach to it.
const Muscles: React.FC<LayerProps> = ({ id, q }) => {
  const m = q0(q, "mus"), jaw = q0(q, "jaw");
  if (m < 0.01) return null;
  // a broad flat fan over the side of the skull (temporal fossa, refs.md "jaw muscles"), narrowing to a tendon that dives
  // under the cheekbone arch onto the jaw's front spike (coronoid)
  const temporalis: Pt[] = [[304, 352], [300, 280], [336, 220], [410, 186], [492, 190], [566, 232], [598, 296], [588, 360], [548, 396], [478, 420], [418, 446],
    ...Ms([[392, 478], [372, 500], [350, 494]], jaw), [338, 446], [318, 404]];
  const masseter: Pt[] = [[318, 452], [402, 444], [428, 458], ...Ms([[442, 540], [446, 612], [428, 648], [350, 656], [314, 630], [300, 560]], jaw)];
  return (
    <g opacity={m * 0.92}>
      <Body id={`${id}-t`} d={smooth(temporalis)} tone={MUSCLE} box={box(temporalis)} fiber={-70} fiberOpacity={0.6} inner={10} light={[0.35, 0.25]} spec={[380, 270, 50, 16, -10]} rim={0.6} />
      {/* the fan's fibres converge on the jaw */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const ang = Math.PI * (1.02 + (k / 7) * 0.9), c = M([372, 486], jaw);
        const a: Pt = [452 + Math.cos(ang) * 146, 330 + Math.sin(ang) * 136];
        return <path key={k} d={`M ${a[0]} ${a[1]} Q ${(a[0] + c[0]) / 2 + 10} ${(a[1] + c[1]) / 2} ${c[0]} ${c[1]}`} fill="none" stroke="#FFB4A0" strokeWidth={1.6} opacity={0.35} />;
      })}
      <Body id={`${id}-m`} d={smooth(masseter)} tone={MUSCLE} box={box(masseter)} fiber={-80} fiberOpacity={0.6} inner={10} light={[0.3, 0.22]} spec={[360, 500, 30, 30, -70]} rim={0.6} />
      {/* cheekbone arch (zygomatic arch): ivory bone bar in front of the ear */}
      <path d={smooth([[290, 446], [330, 438], [390, 440], [440, 452]], false)} fill="none" stroke="#E9DCC0" strokeWidth={18} strokeLinecap="round" />
      <path d={smooth([[292, 442], [330, 434], [390, 436], [436, 448]], false)} fill="none" stroke="#FFF8EA" strokeWidth={5} strokeLinecap="round" opacity={0.7} />
    </g>
  );
};

export const HeadSide: Subject = {
  geometry: geometry as any,
  order: ["shadow", "skin", "hair", "ear", "muscles", "eye", "pinJaw", "pinMuscleT", "pinMuscleM", "pinEye"],
  layers: {
    shadow: Shadow, skin: Skin, hair: Hair, ear: Ear, eye: Eye, muscles: Muscles,
    pinJaw: () => null, pinMuscleT: () => null, pinMuscleM: () => null, pinEye: () => null,
  },
};
// re-exported for the section view (same outline)
export { rot };
