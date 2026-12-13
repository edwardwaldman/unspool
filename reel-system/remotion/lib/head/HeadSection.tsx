import React from "react";
import { Body, Pt, smooth } from "../art/paint";
import { LayerProps, Subject } from "../art/subject";
import geometry from "./head-section.subject.json";
import { OUTLINE, J, Js, M, Ms, WPt, lerpPts, TMJ } from "./headGeo";

// The same head cut down the middle (midsagittal section), facing the viewer's LEFT, on head-side's canvas so the
// exploded scene's `inside` cross-fades straight from the outside into the cut. Drawn after refs.md ("head sagittal
// section", "pharynx airway", "brain sagittal", "middle ear eustachian tube"): the brain with its corpus callosum,
// cerebellum and brainstem; the skull cut through, with the base of the skull and the sphenoid; the nasal cavity with
// its three turbinates; the hard and soft palate; the tongue on the floor of the mouth; the airway behind it
// (nasopharynx, oropharynx, laryngopharynx) in front of the neck vertebrae; epiglottis, larynx and windpipe in front of
// the gullet; the chin's bone; and a magnified inset of the middle ear and its Eustachian tube, which opens into the
// side wall of the nasopharynx.
// State (q): jaw 0..1 opens the mouth; phx 0..1 widens the throat (the tongue's root comes forward and down, the voice
// box drops, the soft palate lifts; a dashed line keeps the resting airway for comparison); tube 0..1 opens the ear
// tube; heat 0..1 tints the brain hot (false-colour, like a thermal camera); cool 0..1 sweeps a cool front up through it.

const FLESH = { hi: "#F3C6B6", mid: "#D7907F", lo: "#93493F", edge: "#5A2620" };
const BONE = { hi: "#FFF8E6", mid: "#EAD8B4", lo: "#A88C62", edge: "#5E4A2C" };
const BRAIN = { hi: "#F8D9D2", mid: "#DCA8A6", lo: "#94606C", edge: "#583246" };
const CEREB = { hi: "#F0C6C2", mid: "#C98C92", lo: "#7E4858", edge: "#4A2638" };
const TONGUE = { hi: "#F59A92", mid: "#CC5A60", lo: "#7A2232", edge: "#46101A" };
const MUCOSA = { hi: "#F7B4AE", mid: "#DE7C7C", lo: "#9A3C46", edge: "#5A1A24" };
const CORD = { hi: "#FFF6EE", mid: "#EEDACB", lo: "#B39684", edge: "#6E5848" };
const AIR = "#12070F";

const box = (pts: Pt[]): [number, number, number, number] => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const qv = (q: Record<string, number> | undefined, k: string) => Math.max(0, Math.min(1.2, q?.[k] ?? 0));
const add = (p: Pt, d: Pt, t: number): Pt => [p[0] + d[0] * t, p[1] + d[1] * t];

// ---- shapes ----
// skull: the outer surface of the cut bone, and the cavity the brain sits in
const SKULL_OUT: Pt[] = [[190, 352], [184, 300], [198, 236], [234, 168], [288, 112], [350, 80], [405, 70], [522, 82], [612, 130], [670, 212], [692, 312],
  [686, 404], [658, 468], [616, 498], [566, 490], [520, 480], [490, 470], [452, 396], [420, 382], [380, 372], [300, 356], [236, 352]];
const CAVITY: Pt[] = [[236, 330], [228, 262], [252, 196], [302, 140], [362, 108], [405, 98], [518, 110], [596, 154], [648, 228], [668, 314], [662, 398], [634, 452],
  [590, 470], [540, 466], [506, 462], [470, 398], [440, 372], [392, 360], [300, 346]];
const FRONTAL_SINUS: Pt[] = [[200, 300], [214, 282], [228, 296], [226, 330], [206, 336]];
const SPHENOID_SINUS: Pt[] = [[376, 382], [420, 390], [436, 420], [420, 446], [386, 444], [370, 414]];

const NASAL_AIR: Pt[] = [[128, 494], [140, 446], [168, 396], [196, 372], [250, 362], [330, 364], [372, 380], [384, 440], [380, 500], [300, 504], [196, 508], [156, 506]];
const CONCHAE: Pt[][] = [
  [[236, 398], [290, 386], [344, 396], [334, 412], [280, 410], [244, 414]],
  [[214, 438], [280, 426], [352, 438], [344, 458], [276, 456], [222, 458]],
  [[196, 476], [270, 466], [360, 476], [352, 494], [268, 494], [202, 494]],
];
const HARD_PALATE: Pt[] = [[178, 508], [260, 502], [366, 502], [370, 514], [262, 518], [186, 522]];

// air in the mouth and the throat (the tongue, palate and epiglottis are drawn over its front edge)
const AIR_REST: WPt[] = [[186, 518, 0], [366, 514, 0], [382, 404, 0], [426, 398, 0], [450, 420, 0], [456, 470, 0], [454, 530, 0], [452, 600, 0], [450, 660, 0],
  [446, 700, 0], [442, 730, 0], [430, 728, 0], [424, 706, 0], [418, 690, 0.15], [396, 674, 0.3], [330, 664, 0.6], [240, 654, 0.95], [200, 630, 1], [186, 600, 1], [184, 572, 0.6]];
// where those points go at a full yawn (on top of the jaw's own swing): the lower throat drops with the voice box
const AIR_YAWN_D: Pt[] = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 30], [0, 46], [0, 52], [0, 52], [0, 50], [0, 46], [0, 40],
  [0, 20], [0, 0], [0, 0], [0, 0], [0, 0]];
// the resting front wall of the throat (dashed comparison line once it widens)
const THROAT_FRONT_REST: Pt[] = [[418, 548], [414, 574], [416, 604], [420, 640], [428, 668]];

const TONGUE_PTS: WPt[] = [[192, 574, 1], [212, 554, 0.95], [252, 534, 0.85], [302, 522, 0.7], [352, 524, 0.55], [392, 540, 0.4], [412, 566, 0.3], [416, 600, 0.25],
  [420, 638, 0.2], [402, 660, 0.25], [378, 668, 0.3], [330, 664, 0.6], [270, 656, 0.85], [228, 650, 1], [206, 626, 1], [196, 598, 1]];
// extra movement at a full yawn: the tip pulls back from the teeth, the root comes forward and down (the throat widens)
const TONGUE_YAWN_D: Pt[] = [[22, 6], [16, 6], [6, 10], [-6, 16], [-24, 26], [-46, 34], [-62, 40], [-70, 46], [-66, 52], [-56, 54], [-46, 52], [-20, 30], [0, 10],
  [0, 0], [0, 0], [10, 4]];

const SOFT_PALATE: Pt[] = [[364, 502], [386, 510], [404, 532], [416, 556], [412, 566], [398, 556], [380, 534], [364, 516]];
const SOFT_PALATE_UP: Pt[] = [[364, 502], [390, 500], [418, 498], [440, 506], [438, 518], [414, 516], [388, 514], [364, 516]];

const EPIGLOTTIS: Pt[] = [[414, 676], [420, 652], [430, 632], [436, 636], [430, 660], [424, 684]];
const THYROID: Pt[] = [[372, 690], [392, 684], [400, 706], [398, 744], [380, 750], [370, 724]];
const HYOID: Pt[] = [[356, 666], [384, 662], [390, 672], [360, 678]];

// neck vertebrae: C2 (with the dens) to T2, front edge just behind the throat's back wall
const VERT: { y: number; h: number; x: number }[] = [
  { y: 500, h: 72, x: 464 }, { y: 582, h: 46, x: 462 }, { y: 636, h: 46, x: 461 }, { y: 690, h: 46, x: 461 }, { y: 744, h: 46, x: 463 },
  { y: 798, h: 46, x: 466 }, { y: 852, h: 46, x: 470 }, { y: 906, h: 34, x: 474 },
];

// brain (medial surface): cerebrum, the corpus callosum arc, thalamus, cerebellum, brainstem down into the cord
const CEREBRUM: Pt[] = [[240, 326], [236, 262], [258, 200], [306, 146], [364, 116], [408, 106], [516, 118], [592, 160], [640, 230], [658, 312], [650, 380],
  [620, 404], [570, 392], [520, 372], [480, 352], [440, 350], [396, 350], [330, 342], [270, 338]];
const CALLOSUM: Pt[] = [[322, 286], [340, 254], [400, 234], [470, 236], [528, 252], [556, 282], [540, 302], [520, 282], [470, 266], [400, 266], [350, 282], [342, 304]];
const CEREBELLUM: Pt[] = [[520, 402], [570, 396], [624, 410], [650, 438], [636, 462], [590, 468], [540, 458], [514, 432]];
const STEM: Pt[] = [[452, 352], [486, 350], [500, 378], [498, 420], [508, 462], [512, 480], [494, 482], [486, 452], [468, 420], [456, 388]];

const MANDIBLE_CUT: Pt[] = [[178, 604], [198, 594], [222, 604], [234, 640], [232, 690], [212, 714], [186, 708], [172, 680], [168, 640]];
// the rest of the lower jaw is off to the side of the cut: drawn as a faint ghost so the viewer sees what swings open
const MANDIBLE_GHOST: Pt[] = [[176, 616], [230, 680], [320, 668], [400, 636], [420, 600], [416, 520], [432, 466], [446, 470], [440, 520], [430, 470], [396, 472],
  [404, 540], [392, 610], [330, 650], [240, 660], [196, 640]];

// ---- layers ----
const Shadow: React.FC<LayerProps> = () => (
  <path d={smooth(OUTLINE.map((p) => [p[0], p[1]] as Pt))} transform="translate(26 34)" fill="#000" opacity={0.42} filter="url(#art-shadow)" />
);

const Soft: React.FC<LayerProps> = ({ id, q }) => {
  const jaw = qv(q, "jaw");
  const out = Js(OUTLINE, jaw);
  return <Body id={`${id}-f`} d={smooth(out)} tone={FLESH} box={box(out)} fiber={20} fiberOpacity={0.22} inner={16} light={[0.3, 0.22]} spec={[280, 240, 70, 30, -30]} rim={0.8} />;
};

const Airway: React.FC<LayerProps> = ({ id, q }) => {
  const jaw = qv(q, "jaw"), phx = qv(q, "phx");
  const air = Js(AIR_REST, jaw).map((p, i) => add(p, AIR_YAWN_D[i], phx));
  const rest = THROAT_FRONT_REST;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-ag`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#24101C" /><stop offset="100%" stopColor={AIR} /></linearGradient>
      </defs>
      {/* nasal cavity with its turbinates */}
      <path d={smooth(NASAL_AIR)} fill={`url(#${id}-ag)`} stroke="#6E2A30" strokeWidth={2} />
      {CONCHAE.map((c, k) => <Body key={k} id={`${id}-c${k}`} d={smooth(c)} tone={MUCOSA} box={box(c)} fiberOpacity={0} inner={5} spec={null} rim={0.4} />)}
      {/* mouth and throat air */}
      <path d={smooth(air)} fill={`url(#${id}-ag)`} stroke="#7A2E36" strokeWidth={2.4} />
      {/* the throat's back wall: a pink lining in front of the vertebrae */}
      <path d={smooth([[426, 398], [450, 420], [456, 470], [454, 530], [452, 600], [450, 660], [446, 700], [442, 730]], false)} fill="none" stroke="#E58C8C" strokeWidth={5} opacity={0.75} />
      {/* resting front wall, kept as a dashed line once the throat widens */}
      {phx > 0.05 && <path d={smooth(rest, false)} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeDasharray="8 8" opacity={0.7 * Math.min(1, phx * 2)} />}
      {/* windpipe (front) and the gullet behind it */}
      <path d={`M 402 ${730 + 46 * phx} L 436 ${730 + 46 * phx} L 440 940 L 404 940 Z`} fill={`url(#${id}-ag)`} stroke="#7A2E36" strokeWidth={2} />
      {[0, 1, 2, 3, 4].map((k) => <ellipse key={k} cx={400} cy={790 + k * 32 + 20 * phx * (1 - k / 5)} rx={7} ry={11} fill="#F2E6D4" stroke="#9A8462" strokeWidth={1.5} />)}
      <path d={`M 446 ${738 + 46 * phx} L 458 ${738 + 46 * phx} L 460 940 L 448 940 Z`} fill="#C26A6E" />
      {/* the ear tube's opening on the side wall of the nasopharynx (a raised rim round a slit) */}
      <ellipse cx={420} cy={458} rx={17} ry={21} fill="#E8A2A0" stroke="#8A3A40" strokeWidth={2} />
      <ellipse cx={424} cy={460} rx={6 + 4 * qv(q, "tube")} ry={10 + 3 * qv(q, "tube")} fill="#2A0A14" />
    </g>
  );
};

const Skull: React.FC<LayerProps> = ({ id }) => (
  <g>
    <defs><clipPath id={`${id}-cc`}><path d={smooth(CAVITY)} /></clipPath></defs>
    <path d={smooth(SKULL_OUT) + " " + smooth(CAVITY)} fillRule="evenodd" fill="#E8D5AE" stroke="#6E5434" strokeWidth={2} />
    {/* spongy middle layer of the skull bone (diploe): a dotted band */}
    <path d={smooth(SKULL_OUT.map(([x, y]) => [x + (405 - x) * 0.03, y + (330 - y) * 0.04] as Pt))} fill="none" stroke="#C7AE84" strokeWidth={5} strokeDasharray="2 6" opacity={0.8} />
    <path d={smooth(SKULL_OUT)} fill="none" stroke="#FFF7E4" strokeWidth={3} opacity={0.6} />
    <path d={smooth(FRONTAL_SINUS)} fill={AIR} opacity={0.85} />
    <path d={smooth(SPHENOID_SINUS)} fill="#E8D5AE" stroke="#6E5434" strokeWidth={2} />
    <path d={smooth(SPHENOID_SINUS.map(([x, y]) => [x + (404 - x) * 0.25, y + (416 - y) * 0.25] as Pt))} fill={AIR} opacity={0.85} />
    {/* the lining under the skull (dura): a thin dark rim inside the cavity */}
    <path d={smooth(CAVITY)} fill="#3A1824" />
    {/* nasal bone */}
    <path d={smooth([[184, 352], [170, 384], [150, 420], [158, 424], [178, 390], [194, 360]])} fill="#EAD8B4" stroke="#6E5434" strokeWidth={1.6} />
    <Body id={`${id}-hp`} d={smooth(HARD_PALATE)} tone={BONE} box={box(HARD_PALATE)} fiberOpacity={0} inner={3} spec={null} rim={0} />
    {/* upper front tooth */}
    <path d={smooth([[176, 516], [190, 514], [188, 552], [178, 574], [170, 560]])} fill="#F7F1E4" stroke="#8C7A5C" strokeWidth={1.6} />
  </g>
);

const Spine: React.FC<LayerProps> = ({ id }) => (
  <g>
    {/* spinal canal and posterior arches */}
    <path d={smooth([[516, 486], [526, 600], [532, 720], [540, 840], [546, 940], [580, 940], [574, 830], [566, 720], [560, 600], [552, 486]])} fill="#3A1824" />
    {VERT.map((v, k) => (
      <g key={k}>
        <Body id={`${id}-v${k}`} d={`M ${v.x + 6} ${v.y} L ${v.x + 44} ${v.y + 2} Q ${v.x + 52} ${v.y + 4} ${v.x + 52} ${v.y + 12} L ${v.x + 52} ${v.y + v.h - 8} Q ${v.x + 50} ${v.y + v.h} ${v.x + 42} ${v.y + v.h} L ${v.x + 8} ${v.y + v.h - 2} Q ${v.x} ${v.y + v.h - 4} ${v.x} ${v.y + v.h - 12} L ${v.x} ${v.y + 10} Q ${v.x} ${v.y} ${v.x + 6} ${v.y} Z`}
          tone={BONE} box={[v.x, v.y, v.x + 52, v.y + v.h]} fiberOpacity={0} inner={5} spec={null} rim={0} />
        {/* disc below */}
        {k < VERT.length - 1 && <rect x={v.x + 3} y={v.y + v.h + 1} width={48} height={7} rx={3} fill="#9DB4C8" opacity={0.85} />}
        {/* spinous process behind the canal */}
        <path d={`M ${v.x + 96} ${v.y + 8} L ${v.x + 130} ${v.y + 18} L ${v.x + 128} ${v.y + 34} L ${v.x + 96} ${v.y + 30} Z`} fill="#E8D5AE" stroke="#6E5434" strokeWidth={1.4} />
      </g>
    ))}
    {/* the dens of C2 pokes up behind the front arch of C1 */}
    <path d={smooth([[472, 500], [474, 470], [488, 462], [500, 474], [500, 500]])} fill="#EAD8B4" stroke="#6E5434" strokeWidth={1.4} />
    <ellipse cx={460} cy={482} rx={9} ry={13} fill="#EAD8B4" stroke="#6E5434" strokeWidth={1.4} />
    <ellipse cx={584} cy={480} rx={14} ry={10} fill="#EAD8B4" stroke="#6E5434" strokeWidth={1.4} />
  </g>
);

const Brain: React.FC<LayerProps> = ({ id, q, t = 0 }) => {
  const heat = qv(q, "heat"), cool = qv(q, "cool");
  const sulci: Pt[][] = [
    [[262, 230], [300, 210], [330, 228], [360, 200]], [[300, 168], [340, 178], [380, 150], [420, 160]], [[440, 140], [480, 160], [520, 146], [560, 176]],
    [[570, 200], [600, 230], [598, 270], [630, 300]], [[600, 330], [620, 360], [590, 380]], [[260, 290], [292, 300], [312, 320]], [[380, 210], [430, 206], [480, 214], [530, 222]],
    [[256, 262], [280, 252], [300, 268]], [[520, 330], [560, 340], [590, 320]],
  ];
  return (
    <g>
      <defs>
        <clipPath id={`${id}-bc`}><path d={smooth(CEREBRUM)} /><path d={smooth(CEREBELLUM)} /><path d={smooth(STEM)} /></clipPath>
        <radialGradient id={`${id}-hot`} cx="0.48" cy="0.45" r="0.62">
          <stop offset="0%" stopColor="#FFF6C8" /><stop offset="28%" stopColor="#FFC23A" /><stop offset="58%" stopColor="#FF5A1E" /><stop offset="85%" stopColor="#B8165E" /><stop offset="100%" stopColor="#5A0A5A" />
        </radialGradient>
        <linearGradient id={`${id}-cold`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#7FE3FF" stopOpacity={0.95} />
          <stop offset={Math.max(0, cool * 1.15 - 0.15)} stopColor="#2F8CFF" stopOpacity={0.9} />
          <stop offset={Math.min(1, cool * 1.15)} stopColor="#2F8CFF" stopOpacity={0} />
          <stop offset="100%" stopColor="#2F8CFF" stopOpacity={0} />
        </linearGradient>
      </defs>
      <Body id={`${id}-cb`} d={smooth(CEREBELLUM)} tone={CEREB} box={box(CEREBELLUM)} fiberOpacity={0} inner={8} spec={null} rim={0.4} />
      {/* the cerebellum's branching white matter (arbor vitae) */}
      {[[[536, 432], [570, 424], [610, 420]], [[536, 432], [574, 438], [616, 444]], [[536, 432], [566, 452], [596, 458]]].map((s, k) => (
        <path key={k} d={smooth(s as Pt[], false)} fill="none" stroke="#F6E2DA" strokeWidth={4} opacity={0.8} strokeLinecap="round" />
      ))}
      <Body id={`${id}-ce`} d={smooth(CEREBRUM)} tone={BRAIN} box={box(CEREBRUM)} fiber={0} fiberOpacity={0} inner={14} light={[0.3, 0.2]} spec={[360, 170, 70, 26, -15]} rim={0.6}>
        {sulci.map((s, k) => <path key={k} d={smooth(s, false)} fill="none" stroke="#8E5460" strokeWidth={4} opacity={0.55} strokeLinecap="round" />)}
        {sulci.map((s, k) => <path key={`h${k}`} d={smooth(s.map(([x, y]) => [x + 2, y - 4] as Pt), false)} fill="none" stroke="#FFF0EC" strokeWidth={2} opacity={0.35} strokeLinecap="round" />)}
      </Body>
      <Body id={`${id}-cc`} d={smooth(CALLOSUM)} tone={{ hi: "#FFF8F2", mid: "#F0DCD0", lo: "#B89A92", edge: "#6E5050" }} box={box(CALLOSUM)} fiberOpacity={0} inner={4} spec={null} rim={0} />
      <ellipse cx={450} cy={318} rx={40} ry={24} fill="#C98C92" stroke="#7E4858" strokeWidth={1.6} />
      <Body id={`${id}-st`} d={smooth(STEM)} tone={CEREB} box={box(STEM)} fiberOpacity={0} inner={6} spec={null} rim={0.4} />
      {/* spinal cord continuing down the canal */}
      <path d={smooth([[500, 478], [520, 560], [532, 680], [544, 800], [556, 940]], false)} fill="none" stroke="#EEDACB" strokeWidth={22} strokeLinecap="round" />
      <path d={smooth([[498, 478], [518, 560], [530, 680], [542, 800], [554, 940]], false)} fill="none" stroke="#FFF8F0" strokeWidth={6} opacity={0.6} />
      {/* thermal-camera tint: hot (yellow-white core to magenta rim), then a cool front sweeping up from the base */}
      {(heat > 0.01 || cool > 0.01) && (
        <g clipPath={`url(#${id}-bc)`}>
          <rect x={220} y={90} width={460} height={400} fill={`url(#${id}-hot)`} opacity={0.82 * heat} style={{ mixBlendMode: "screen" }} />
          <rect x={220} y={90} width={460} height={400} fill={`url(#${id}-hot)`} opacity={0.5 * heat} />
          {cool > 0.01 && <rect x={220} y={90} width={460} height={400} fill={`url(#${id}-cold)`} opacity={0.9} />}
          {/* isotherm rings, drifting slowly */}
          {heat > 0.05 && [0, 1, 2].map((k) => (
            <ellipse key={k} cx={450} cy={270} rx={70 + k * 60 + 4 * Math.sin(t / 9 + k)} ry={46 + k * 40} fill="none" stroke="#FFFFFF" strokeWidth={1.6} opacity={0.22 * heat} strokeDasharray="5 7" />
          ))}
        </g>
      )}
    </g>
  );
};

const Tongue: React.FC<LayerProps> = ({ id, q }) => {
  const jaw = qv(q, "jaw"), phx = qv(q, "phx");
  const pts = Js(TONGUE_PTS, jaw).map((p, i) => add(p, TONGUE_YAWN_D[i], phx));
  const sp = add(J([380, 668, 0.3], jaw), [-46, 52], phx);
  return (
    <g>
      <Body id={`${id}-t`} d={smooth(pts)} tone={TONGUE} box={box(pts)} fiber={-40} fiberOpacity={0.5} inner={12} light={[0.35, 0.15]} spec={[290, 540, 46, 10, -6]} rim={0.5} />
      {/* fibres fanning up from the chin (genioglossus) */}
      {[0, 1, 2, 3].map((k) => {
        const a = J([220, 640, 1], jaw), b = pts[2 + k * 2];
        return <path key={k} d={`M ${a[0]} ${a[1]} Q ${(a[0] + b[0]) / 2 + 20} ${(a[1] + b[1]) / 2 + 10} ${b[0]} ${b[1] + 14}`} fill="none" stroke="#FFC0B8" strokeWidth={1.6} opacity={0.35} />;
      })}
      {/* hyoid bone under the tongue's root: it drops in a yawn */}
      <path d={smooth(HYOID.map((p) => add(add(p, [sp[0] - 380, sp[1] - 668], 1), [0, 0], 0)))} fill="#EAD8B4" stroke="#6E5434" strokeWidth={1.6} />
    </g>
  );
};

const Palate: React.FC<LayerProps> = ({ id, q }) => {
  const phx = qv(q, "phx");
  const sp = lerpPts(SOFT_PALATE, SOFT_PALATE_UP, Math.min(1, phx));
  return <Body id={`${id}-sp`} d={smooth(sp)} tone={MUCOSA} box={box(sp)} fiberOpacity={0} inner={5} spec={null} rim={0.4} />;
};

const Larynx: React.FC<LayerProps> = ({ id, q }) => {
  const phx = qv(q, "phx"), jaw = qv(q, "jaw");
  const dy = 46 * phx;
  const ep = EPIGLOTTIS.map(([x, y]) => [x - 26 * phx, y + dy] as Pt);
  const th = THYROID.map(([x, y]) => [x, y + dy] as Pt);
  return (
    <g>
      <Body id={`${id}-ep`} d={smooth(ep)} tone={{ hi: "#FFE3D2", mid: "#EDB49C", lo: "#A8705A", edge: "#6A3E2E" }} box={box(ep)} fiberOpacity={0} inner={3} spec={null} rim={0} />
      <Body id={`${id}-th`} d={smooth(th)} tone={{ hi: "#F8F4EA", mid: "#D8E2E8", lo: "#8EA0AE", edge: "#4E5E6A" }} box={box(th)} fiberOpacity={0} inner={4} spec={null} rim={0} />
      {/* vocal folds: a small notch across the airway */}
      <path d={`M 404 ${722 + dy} L 420 ${716 + dy} L 436 ${722 + dy}`} fill="none" stroke="#F2C4BE" strokeWidth={4} strokeLinecap="round" />
      {/* the chin's bone (cut) with the lower front tooth; it rides the jaw */}
      <Body id={`${id}-md`} d={smooth(Ms(MANDIBLE_CUT, jaw))} tone={BONE} box={box(Ms(MANDIBLE_CUT, jaw))} fiberOpacity={0} inner={6} spec={null} rim={0} />
      <path d={smooth(Ms([[184, 606], [196, 600], [194, 576], [186, 578]], jaw))} fill="#F7F1E4" stroke="#8C7A5C" strokeWidth={1.6} />
    </g>
  );
};

// ghost of the lower jaw beside the cut: the bone that swings down, with the jaw joint marked
const JawGhost: React.FC<LayerProps> = ({ q }) => {
  const jaw = qv(q, "jaw"), g = qv(q, "jawGhost");
  if (g < 0.01) return null;
  const pts = Ms(MANDIBLE_GHOST, jaw);
  return (
    <g opacity={g}>
      <path d={smooth(pts)} fill="#FFF4DC" opacity={0.28} stroke="#FFF4DC" strokeWidth={3} strokeOpacity={0.9} />
      <circle cx={TMJ[0]} cy={TMJ[1]} r={12} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.9} />
      <circle cx={TMJ[0]} cy={TMJ[1]} r={4} fill="#FFFFFF" />
    </g>
  );
};

// magnified middle ear (textbook front view): ear canal from the left, eardrum, the three tiny bones, the inner ear's
// snail shell, and the Eustachian tube running down to the throat at the bottom right. tube 0..1 opens the tube.
export const EAR_INSET = { cx: 96, cy: 214, r: 104 };
// the inset is drawn 1.5x so the ear's parts read at full-frame framing (no camera push into the bottom safe zone)
const INSET_SCALE = 1.5;
const EarInset: React.FC<LayerProps> = ({ id, q }) => {
  const o = qv(q, "tube"), vis = qv(q, "inset");
  if (vis < 0.01) return null;
  const { cx, cy, r } = EAR_INSET;
  const tubeW = 3 + 11 * o;
  const k = INSET_SCALE;
  return (
    <g opacity={Math.min(1, vis)}>
      <g transform={`translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`}>
      <defs><clipPath id={`${id}-ic`}><circle cx={cx} cy={cy} r={r} /></clipPath></defs>
      <circle cx={cx} cy={cy} r={r + 6} fill="#0B1530" stroke="#FFFFFF" strokeWidth={3} />
      <g clipPath={`url(#${id}-ic)`}>
        <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill="#E2A08E" />
        {/* skull bone around the middle ear */}
        <path d={`M ${cx - r} ${cy - r} L ${cx + r} ${cy - r} L ${cx + r} ${cy - 30} Q ${cx + 20} ${cy - 50} ${cx - 10} ${cy - 30} L ${cx - r} ${cy - 30} Z`} fill="#EAD8B4" opacity={0.9} />
        {/* ear canal */}
        <path d={`M ${cx - r} ${cy - 14} L ${cx - 26} ${cy - 10} L ${cx - 26} ${cy + 16} L ${cx - r} ${cy + 22} Z`} fill={AIR} />
        {/* middle ear cavity */}
        <path d={smooth([[cx - 18, cy - 30], [cx + 26, cy - 34], [cx + 40, cy - 6], [cx + 30, cy + 26], [cx - 18, cy + 30]])} fill="#3A1224" />
        {/* eardrum: a thin membrane, bowing in a touch, flattening as the tube opens */}
        <path d={`M ${cx - 24} ${cy - 22} Q ${cx - 16 + 6 * (1 - o)} ${cy + 3} ${cx - 24} ${cy + 28}`} fill="none" stroke="#F6E6D8" strokeWidth={4} strokeLinecap="round" />
        {/* ossicles: hammer on the drum, anvil, stirrup to the inner ear */}
        <path d={`M ${cx - 18} ${cy + 2} L ${cx - 10} ${cy - 16} L ${cx + 2} ${cy - 20}`} fill="none" stroke="#FFF4DC" strokeWidth={5} strokeLinecap="round" />
        <path d={`M ${cx + 2} ${cy - 20} L ${cx + 12} ${cy - 10} L ${cx + 10} ${cy + 4}`} fill="none" stroke="#FFF4DC" strokeWidth={5} strokeLinecap="round" />
        <path d={`M ${cx + 10} ${cy + 4} L ${cx + 28} ${cy + 2}`} fill="none" stroke="#FFF4DC" strokeWidth={4} strokeLinecap="round" />
        {/* inner ear snail shell */}
        <path d={`M ${cx + 52} ${cy + 2} m -18 0 a 18 18 0 1 0 36 0 a 12 12 0 1 0 -24 0 a 6 6 0 1 0 12 0`} fill="none" stroke="#F3E2C8" strokeWidth={5} />
        {/* the Eustachian tube, from the middle ear down to the throat */}
        <path d={smooth([[cx + 18, cy + 26], [cx + 36, cy + 58], [cx + 66, cy + 88], [cx + 100, cy + 108]], false)} fill="none" stroke="#B0505A" strokeWidth={tubeW + 8} strokeLinecap="round" />
        <path d={smooth([[cx + 18, cy + 26], [cx + 36, cy + 58], [cx + 66, cy + 88], [cx + 100, cy + 108]], false)} fill="none" stroke={AIR} strokeWidth={tubeW} strokeLinecap="round" />
        {/* the click: three small arcs at the tube's mouth once it opens */}
        {o > 0.3 && [0, 1, 2].map((k) => (
          <path key={k} d={`M ${cx + 40 + k * 8} ${cy + 50 - k * 8} q 14 -6 18 8`} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={(o - 0.3) / 0.7} strokeLinecap="round" />
        ))}
      </g>
      <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke="url(#art-rim)" strokeWidth={3} />
      </g>
      {/* leader from the inset to the tube's opening in the throat */}
      <path d={`M ${cx + 76 * k} ${cy + 76 * k} L 404 446`} stroke="#FFFFFF" strokeWidth={2.4} strokeDasharray="6 6" opacity={0.85} />
      <circle cx={420} cy={458} r={26} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.9} />
    </g>
  );
};

export const HeadSection: Subject = {
  geometry: geometry as any,
  order: ["shadow", "soft", "airway", "skull", "spine", "brain", "palate", "tongue", "larynx", "jawGhost", "earInset", "pinJaw", "pinThroat", "pinTube", "pinBrain", "pinBreath", "pinStretch"],
  layers: {
    shadow: Shadow, soft: Soft, airway: Airway, skull: Skull, spine: Spine, brain: Brain, palate: Palate, tongue: Tongue, larynx: Larynx,
    jawGhost: JawGhost, earInset: EarInset,
    pinJaw: () => null, pinThroat: () => null, pinTube: () => null, pinBrain: () => null, pinBreath: () => null, pinStretch: () => null,
  },
};
