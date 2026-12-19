import React from "react";
import { Body, Tube, Branches, Branch, Pt, smooth, scallop, Tone } from "../art/paint";
import { LayerProps, Subject } from "../art/subject";
import geometry from "./heart-exterior.subject.json";

// The heart, anterior view (as if the person faces you: the heart's own right side is on the viewer's LEFT, the apex
// points down and to the viewer's right). Original art drawn in code: painted muscle, flesh-toned atria and auricles,
// the great vessels with cut ends, coronary arteries (light red) and veins (blue-grey) on the surface.
// Every layer is a separate part (see heart-exterior.subject.json for centres, boxes and anchors), so the exploded scene
// can burst the heart apart and put it back together. Local canvas: 620 x 790.

const MUSCLE_RV = { hi: "#E35C4C", mid: "#A9231F", lo: "#5A0A0E", edge: "#2C0306" };
const MUSCLE_LV = { hi: "#D64C41", mid: "#991C1C", lo: "#4C070B", edge: "#280205" };
const FLESH = { hi: "#F7CFBA", mid: "#DC957D", lo: "#9E4B3E", edge: "#6A281F" };
const AURICLE = { hi: "#FCE0CF", mid: "#E9AA91", lo: "#B4624F", edge: "#7C3428" };
export const T_AORTA: Tone = { lo: "#650C10", base: "#B92A2A", hi: "#F27E6B", cut: "#F0AD9B", lumen: "#3A0508" };
export const T_PT: Tone = { lo: "#4A0F26", base: "#902A45", hi: "#DA6B7E", cut: "#EBB2BA", lumen: "#2A0612" };
export const T_VEIN: Tone = { lo: "#211F45", base: "#474984", hi: "#8E92C8", cut: "#C2B6D6", lumen: "#171230" };
export const T_PV: Tone = { lo: "#6E1414", base: "#C0383A", hi: "#F4907E", cut: "#F2B2A2", lumen: "#3A0508" };
const T_CA: Tone = { lo: "#7A1414", base: "#DA4A3E", hi: "#FF9F8C", edge: "rgba(40,3,6,0.55)" };
const T_CV: Tone = { lo: "#363E60", base: "#7684A8", hi: "#C6CFEA", edge: "rgba(16,18,40,0.5)" };

// ---- outlines (local px) ----
export const SILHOUETTE: Pt[] = [[165, 285], [118, 300], [80, 345], [62, 420], [66, 490], [92, 545], [135, 580], [200, 602], [270, 652], [340, 706], [400, 748],
  [452, 781], [482, 770], [526, 724], [561, 650], [578, 560], [575, 470], [552, 405], [528, 372], [538, 328], [548, 285], [530, 240], [470, 222], [420, 240],
  [380, 300], [300, 316], [240, 292]];
const RA: Pt[] = [[180, 296], [136, 304], [98, 336], [74, 395], [70, 462], [86, 522], [116, 560], [156, 580], [196, 578], [218, 542], [226, 470], [229, 400], [238, 344], [214, 304]];
// the right auricle: a flat, ear-shaped flap reaching up and across the root of the aorta
const RA_AURICLE: Pt[] = [[168, 318], [178, 290], [206, 268], [246, 254], [286, 252], [300, 268], [290, 292], [268, 318], [246, 336], [218, 342], [192, 336]];
const RV: Pt[] = [[234, 334], [290, 346], [340, 339], [382, 352], [400, 392], [405, 470], [410, 560], [416, 650], [432, 752], [446, 776], [410, 766], [354, 730], [292, 686],
  [238, 642], [196, 600], [213, 552], [227, 480], [231, 400]];
const LV: Pt[] = [[396, 374], [440, 370], [490, 378], [530, 390], [559, 425], [577, 482], [579, 562], [563, 642], [528, 714], [488, 763], [455, 783], [430, 771],
  [418, 742], [412, 650], [406, 540], [400, 450]];
const LA: Pt[] = [[410, 256], [456, 236], [506, 234], [540, 250], [553, 286], [541, 324], [506, 343], [455, 346], [420, 331], [404, 296]];
// the left auricle: an ear-shaped flap curling forward round the left side of the pulmonary trunk
const LA_AURICLE: Pt[] = [[404, 330], [418, 304], [450, 290], [492, 292], [522, 312], [530, 340], [516, 368], [488, 386], [452, 392], [424, 382], [404, 360]];

const box = (pts: Pt[]): [number, number, number, number] => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

// ---- layers ----
const Shadow: React.FC<LayerProps> = () => (
  <g>
    <ellipse cx={330} cy={770} rx={250} ry={36} fill="#000" opacity={0.5} filter="url(#art-shadow)" />
    <path d={smooth(SILHOUETTE)} transform="translate(22 30)" fill="#000" opacity={0.42} filter="url(#art-shadow)" />
  </g>
);

// dark fill behind the chambers, so seams between assembled parts never show the background
const Underlay: React.FC<LayerProps> = () => <path d={smooth(SILHOUETTE)} fill="#3A070C" />;

const Svc: React.FC<LayerProps> = () => <Tube pts={[[212, 316], [208, 230], [204, 150], [202, 78]]} w={62} tone={T_VEIN} cap="end" />;
const Ivc: React.FC<LayerProps> = () => <Tube pts={[[134, 540], [131, 590], [128, 630]]} w={58} tone={T_VEIN} cap="end" capTilt={0.34} />;

const Aorta: React.FC<LayerProps> = () => (
  <g>
    {/* the three branches of the arch: brachiocephalic, left common carotid, left subclavian */}
    <Tube pts={[[300, 150], [282, 100], [262, 52], [250, 14]]} w={[40, 34]} tone={T_AORTA} cap="end" />
    <Tube pts={[[350, 126], [348, 76], [350, 18]]} w={[30, 26]} tone={T_AORTA} cap="end" />
    <Tube pts={[[398, 136], [414, 92], [432, 52], [450, 22]]} w={[32, 28]} tone={T_AORTA} cap="end" />
    <Tube pts={[[294, 352], [276, 290], [268, 226], [278, 172], [310, 136], [360, 120], [412, 130], [452, 162], [470, 212], [474, 262]]} w={68} tone={T_AORTA} />
  </g>
);

const PulmonaryTrunk: React.FC<LayerProps> = () => (
  <g>
    <Tube pts={[[392, 236], [356, 214], [318, 206]]} w={[46, 42]} tone={T_PT} />
    <Tube pts={[[326, 378], [340, 322], [362, 272], [394, 238], [442, 222], [496, 216], [552, 222]]} w={[76, 52]} tone={T_PT} cap="end" capTilt={0.5} />
  </g>
);

const PulmonaryVeins: React.FC<LayerProps> = () => (
  <g>
    <Tube pts={[[520, 258], [568, 246], [610, 240]]} w={30} tone={T_PV} cap="end" capTilt={0.55} />
    <Tube pts={[[526, 302], [572, 302], [612, 306]]} w={30} tone={T_PV} cap="end" capTilt={0.55} />
  </g>
);

const RightAtrium: React.FC<LayerProps> = ({ id }) => (
  <g>
    <Body id={`${id}-b`} d={smooth(RA)} tone={FLESH} box={box(RA)} fiber={70} fiberOpacity={0.35} inner={14} light={[0.3, 0.22]} rimSide="left" spec={[118, 380, 34, 50, 10]} />
    <Body id={`${id}-a`} d={smooth(RA_AURICLE)} tone={AURICLE} box={box(RA_AURICLE)} fiber={-20} fiberOpacity={0.3} inner={9} light={[0.3, 0.2]} rim={0} spec={[236, 280, 34, 9, -18]} />
    {/* crinkled free edge of the auricle */}
    <path d={scallop([[296, 276], [280, 304], [256, 328], [226, 340], [196, 336]], 3.2, 10)} fill="none" stroke="#8C3A2E" strokeWidth={2.2} opacity={0.75} strokeLinecap="round" />
    <path d={scallop([[282, 272], [264, 296], [238, 316], [210, 322]], 2.5, 12)} fill="none" stroke="#FFE6DA" strokeWidth={1.4} opacity={0.45} />
  </g>
);

const RightVentricle: React.FC<LayerProps> = ({ id }) => (
  <Body id={id} d={smooth(RV)} tone={MUSCLE_RV} box={box(RV)} fiber={38} fiberOpacity={0.55} inner={14} light={[0.3, 0.2]} rim={0} spec={[290, 430, 52, 22, -35]} />
);

const LeftVentricle: React.FC<LayerProps> = ({ id }) => (
  <Body id={id} d={smooth(LV)} tone={MUSCLE_LV} box={box(LV)} fiber={-48} fiberOpacity={0.55} inner={18} light={[0.25, 0.22]} spec={[470, 470, 34, 16, -60]} />
);

const LeftAtrium: React.FC<LayerProps> = ({ id }) => (
  <g>
    <Body id={`${id}-b`} d={smooth(LA)} tone={{ hi: "#E48C76", mid: "#B85448", lo: "#6E1E1E", edge: "#3E0A0C" }} box={box(LA)} fiber={10} fiberOpacity={0.35} inner={12} light={[0.35, 0.3]} spec={null} />
    <Body id={`${id}-a`} d={smooth(LA_AURICLE)} tone={AURICLE} box={box(LA_AURICLE)} fiber={-30} fiberOpacity={0.3} inner={9} light={[0.3, 0.25]} spec={[462, 314, 28, 9, -10]} />
    <path d={scallop([[526, 352], [506, 374], [478, 388], [448, 390], [420, 378]], 3.2, 10)} fill="none" stroke="#8C3A2E" strokeWidth={2.2} opacity={0.75} strokeLinecap="round" />
    <path d={scallop([[512, 328], [492, 350], [462, 362], [430, 358]], 2.5, 12)} fill="none" stroke="#FFE6DA" strokeWidth={1.4} opacity={0.45} />
  </g>
);

// coronary arteries (light red) and cardiac veins (blue-grey), tapering, along the grooves and over the ventricles
const ARTERIES: Branch[] = [
  // right coronary artery down the right atrioventricular groove, then the marginal branch along the lower border
  { pts: [[246, 342], [236, 384], [231, 440], [227, 500], [215, 556], [201, 594]], w: [11, 8] },
  { pts: [[201, 594], [250, 638], [308, 684], [362, 716]], w: [7.5, 2.4] },
  { pts: [[230, 432], [262, 450], [300, 470], [334, 484]], w: [5, 1.4] },
  { pts: [[224, 520], [258, 542], [296, 558]], w: [4.5, 1.2] },
  { pts: [[244, 356], [278, 364], [312, 360]], w: [4, 1.2] },
  // left anterior descending artery in the interventricular groove, with diagonal branches onto the left ventricle
  { pts: [[390, 352], [397, 400], [402, 470], [406, 560], [411, 650], [424, 748]], w: [11, 3.5] },
  { pts: [[400, 430], [440, 448], [488, 470], [534, 494]], w: [6, 1.5] },
  { pts: [[405, 520], [448, 546], [498, 570], [544, 590]], w: [5.5, 1.4] },
  { pts: [[409, 610], [446, 640], [490, 670]], w: [4.5, 1.2] },
  { pts: [[413, 690], [440, 712], [462, 730]], w: [3, 1] },
  { pts: [[402, 470], [374, 500], [352, 532]], w: [3, 1] },
  { pts: [[408, 588], [382, 620], [362, 652]], w: [3, 1] },
  // circumflex under the left auricle, and its marginal branch down the left border
  { pts: [[416, 392], [468, 400], [518, 412], [552, 440]], w: [7, 4.5] },
  { pts: [[552, 440], [566, 492], [566, 556], [552, 622]], w: [4.5, 1.4] },
  { pts: [[508, 408], [520, 456], [522, 520]], w: [3.6, 1.2] },
];
const VEINS: Branch[] = [
  // great cardiac vein beside the LAD, turning into the left atrioventricular groove
  { pts: [[436, 744], [428, 650], [421, 560], [417, 470], [415, 404], [430, 388], [478, 384]], w: [3, 8.5] },
  { pts: [[418, 520], [454, 506], [500, 500]], w: [4, 1.2] },
  { pts: [[422, 628], [456, 612], [496, 602]], w: [3.6, 1] },
  // anterior cardiac veins over the right ventricle
  { pts: [[236, 470], [268, 492], [296, 516]], w: [4, 1.2] },
  { pts: [[240, 610], [276, 584], [312, 566]], w: [3.6, 1] },
  { pts: [[214, 604], [256, 646], [292, 668]], w: [4, 1.4] },
];
// the anterior interventricular groove (a soft fatty furrow the LAD and great cardiac vein run in)
const GROOVE: Pt[] = [[388, 352], [400, 400], [405, 470], [410, 560], [415, 650], [428, 740], [442, 772]];
const Coronaries: React.FC<LayerProps> = () => (
  <g>
    <path d={smooth(GROOVE, false)} fill="none" stroke="#3A0A0C" strokeWidth={16} opacity={0.55} filter="url(#art-soft4)" strokeLinecap="round" />
    <path d={smooth(GROOVE, false)} fill="none" stroke="#E8B48A" strokeWidth={7} opacity={0.22} filter="url(#art-soft2)" strokeLinecap="round" />
    <Branches list={VEINS} tone={T_CV} />
    <Branches list={ARTERIES} tone={T_CA} />
  </g>
);

// A valve seen end-on (the "doors" between the rooms, shown in the exploded hook): a cream annulus and 2 or 3 leaflets
// whose curved seams meet in the middle; `open` pulls the leaflets back to show the dark opening.
export const ValveFace: React.FC<{ cx: number; cy: number; r: number; leaflets: number; open?: number; id: string }> = ({ cx, cy, r, leaflets, open = 0, id }) => {
  const seams: React.ReactNode[] = [];
  const hole = open * 0.62 * r;
  for (let k = 0; k < leaflets; k++) {
    const a = (k / leaflets) * Math.PI * 2 - Math.PI / 2 + (leaflets === 2 ? Math.PI / 2 : 0);
    const ex = Math.cos(a) * r * 0.8, ey = Math.sin(a) * r * 0.8;
    const bx = Math.cos(a + 0.5) * r * 0.35, by = Math.sin(a + 0.5) * r * 0.35;
    seams.push(<path key={k} d={`M 0 0 Q ${bx} ${by} ${ex} ${ey}`} fill="none" stroke="#7A5233" strokeWidth={2.4} strokeLinecap="round" opacity={0.85 * (1 - open * 0.6)} />);
  }
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <defs>
        <radialGradient id={`${id}-vg`} cx="0.38" cy="0.32" r="0.8">
          <stop offset="0%" stopColor="#FFF4DE" /><stop offset="55%" stopColor="#EED3A8" /><stop offset="100%" stopColor="#A9804F" />
        </radialGradient>
      </defs>
      <circle r={r + 7} fill="#7E2A24" />
      <circle r={r + 7} fill="none" stroke="#3A0A0A" strokeWidth={2} />
      <circle r={r} fill={`url(#${id}-vg)`} />
      {seams}
      {hole > 0.5 && <ellipse rx={hole} ry={hole * 0.8} fill="#1A0306" />}
      <ellipse cx={-r * 0.3} cy={-r * 0.35} rx={r * 0.32} ry={r * 0.16} fill="#FFF" opacity={0.35} transform="rotate(-25)" />
      <circle r={r + 7} fill="none" stroke="url(#art-rim)" strokeWidth={2.5} />
    </g>
  );
};
const Tricuspid: React.FC<LayerProps> = ({ id, open }) => <ValveFace id={id} cx={232} cy={470} r={30} leaflets={3} open={open} />;
const Pulmonary: React.FC<LayerProps> = ({ id, open }) => <ValveFace id={id} cx={330} cy={352} r={26} leaflets={3} open={open} />;
const Aortic: React.FC<LayerProps> = ({ id, open }) => <ValveFace id={id} cx={292} cy={334} r={26} leaflets={3} open={open} />;
const Mitral: React.FC<LayerProps> = ({ id, open }) => <ValveFace id={id} cx={430} cy={392} r={30} leaflets={2} open={open} />;

export const HeartExterior: Subject = {
  geometry: geometry as any,
  order: ["shadow", "underlay", "tricuspidValve", "pulmonaryValve", "aorticValve", "mitralValve", "pulmonaryVeins", "svc", "aorta", "ivc", "leftVentricle",
    "rightVentricle", "leftAtrium", "rightAtrium", "pulmonaryTrunk", "coronaries"],
  layers: {
    shadow: Shadow, underlay: Underlay, svc: Svc, ivc: Ivc, aorta: Aorta, pulmonaryTrunk: PulmonaryTrunk, pulmonaryVeins: PulmonaryVeins,
    rightAtrium: RightAtrium, rightVentricle: RightVentricle, leftVentricle: LeftVentricle, leftAtrium: LeftAtrium, coronaries: Coronaries,
    tricuspidValve: Tricuspid, pulmonaryValve: Pulmonary, aorticValve: Aortic, mitralValve: Mitral,
  },
};
