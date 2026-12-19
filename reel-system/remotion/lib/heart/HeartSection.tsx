import React from "react";
import { Body, Tube, Pt, smooth, sample, ribbon, Tone } from "../art/paint";
import { LayerProps, Subject } from "../art/subject";
import { SILHOUETTE, T_AORTA, T_PT, T_VEIN, T_PV } from "./HeartExterior";
import geometry from "./heart-section.subject.json";

// The heart cut open front to back (coronal section), drawn in the same painted style and the same local canvas
// (620 x 790) as HeartExterior, so a cross-fade from the outside to this view reads as the camera going inside.
// Viewer's left = the heart's right side: right atrium (top) and right ventricle (bottom); viewer's right: left atrium
// and left ventricle. The left ventricle's wall is about three times the right's. Four valves as leaflets: tricuspid
// and mitral (flaps on chordae to papillary muscles), pulmonary and aortic (pocket cusps). Vessels cut open.

const WALL = { hi: "#F09080", mid: "#C24C42", lo: "#7E1C1E", edge: "#4A0A0E" };
const CAV_R = { hi: "#7E3E62", mid: "#43203E", lo: "#1E0B1E", edge: "#0C0410" }; // oxygen-poor side
const CAV_L = { hi: "#9A2C36", mid: "#540E18", lo: "#24040A", edge: "#100204" }; // oxygen-rich side
const LEAF: Tone = { lo: "#B98B72", base: "#F4D8C4", hi: "#FFF4EA", edge: "rgba(70,20,14,0.7)" };

const RA_CAV: Pt[] = [[124, 318], [160, 306], [198, 312], [228, 336], [244, 385], [250, 440], [256, 500], [260, 548], [222, 552], [184, 548], [150, 530], [114, 500],
  [92, 450], [88, 395], [100, 348]];
const RV_CAV: Pt[] = [[186, 552], [222, 556], [262, 552], [280, 520], [282, 470], [282, 432], [304, 424], [326, 432], [328, 480], [334, 548], [350, 612], [366, 664],
  [378, 704], [356, 694], [318, 668], [272, 636], [232, 610], [204, 588], [182, 568]];
const LA_CAV: Pt[] = [[408, 262], [452, 246], [500, 246], [532, 268], [542, 305], [534, 350], [512, 392], [470, 402], [434, 398], [412, 366], [400, 322], [400, 285]];
const LV_CAV: Pt[] = [[352, 414], [376, 396], [402, 404], [426, 410], [466, 408], [508, 412], [516, 462], [512, 532], [502, 602], [484, 662], [460, 702], [440, 700],
  [426, 652], [418, 582], [414, 504], [404, 456], [372, 436]];
const SEPTUM: Pt[] = [[328, 440], [352, 420], [372, 438], [404, 458], [414, 504], [418, 582], [426, 652], [440, 702], [410, 712], [378, 704], [366, 664], [350, 612],
  [334, 548], [328, 480]];

const box = (pts: Pt[]): [number, number, number, number] => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// a vessel cut open lengthwise: its wall, then the lumen inside it
// `open`: the far end runs into a chamber, so the lumen continues past the wall's end (an opening, not a closed tube)
const CutTube: React.FC<{ pts: Pt[]; w: number | [number, number]; tone: Tone; lumen: string; cap?: "end" | "start" | null; open?: boolean }> = ({ pts, w, tone, lumen, cap = "end", open = false }) => {
  const c = sample(pts, 10);
  const [w0, w1] = typeof w === "number" ? [w, w] : w;
  const W = (t: number) => w0 + (w1 - w0) * t;
  const last = c[c.length - 1], prev = c[c.length - 4] ?? c[0];
  const dx = last[0] - prev[0], dy = last[1] - prev[1], L = Math.hypot(dx, dy) || 1;
  const lumenLine = open ? [...c, [last[0] + (dx / L) * 14, last[1] + (dy / L) * 14] as Pt] : c;
  return (
    <g>
      <Tube pts={pts} w={w} tone={tone} cap={cap} spec={false} />
      <path d={ribbon(lumenLine, (t) => W(Math.min(1, t)) * 0.62)} fill={lumen} />
      <path d={ribbon(c, (t) => W(t) * 0.22, (t) => -W(t) * 0.12)} fill="#FFFFFF" opacity={0.08} />
      <path d={ribbon(lumenLine, (t) => W(Math.min(1, t)) * 0.62)} fill="none" stroke="rgba(255,200,190,0.32)" strokeWidth={1.3} />
    </g>
  );
};

// a cavity (the inside of a chamber): dark and glossy, lit from the lower right like a hollow, with a pale cut edge
const Cavity: React.FC<{ id: string; pts: Pt[]; tone: typeof CAV_R; trab?: Pt[][] }> = ({ id, pts, tone, trab = [] }) => (
  <g>
    <Body id={id} d={smooth(pts)} tone={tone} box={box(pts)} light={[0.62, 0.72]} fiberOpacity={0} inner={10} spec={null} rim={0} outline="rgba(0,0,0,0)">
      {trab.map((t, i) => <path key={i} d={smooth(t, false)} fill="none" stroke="rgba(150,60,70,0.45)" strokeWidth={5} strokeLinecap="round" />)}
    </Body>
    <path d={smooth(pts)} fill="none" stroke="rgba(255,196,184,0.55)" strokeWidth={2.4} />
  </g>
);

// atrioventricular valve (tricuspid / mitral) seen side-on: two leaflets hanging from the annulus into the ventricle, tied by
// chordae to papillary muscles; open (0..1) swings the leaflet tips apart.
const AVValve: React.FC<{ a: Pt; b: Pt; closed: Pt; openA: Pt; openB: Pt; pap: [Pt, Pt]; open: number; id: string }> = ({ a, b, closed, openA, openB, pap, open, id }) => {
  const ta = lerp([closed[0] - 4, closed[1]], openA, open), tb = lerp([closed[0] + 4, closed[1]], openB, open);
  const midA = lerp(a, ta, 0.5), midB = lerp(b, tb, 0.5);
  const leafA: Pt[] = [a, [midA[0] + 4, midA[1] - 2], ta], leafB: Pt[] = [b, [midB[0] - 4, midB[1] - 2], tb];
  return (
    <g>
      {pap.map((p, i) => (
        <Body key={i} id={`${id}-p${i}`} d={smooth([[p[0] - 16, p[1] + 22], [p[0] - 9, p[1] - 4], [p[0], p[1] - 12], [p[0] + 9, p[1] - 4], [p[0] + 16, p[1] + 22]])}
          tone={WALL} box={[p[0] - 16, p[1] - 12, p[0] + 16, p[1] + 22]} fiberOpacity={0} inner={4} spec={null} rim={0} />
      ))}
      {[[ta, pap[0]], [tb, pap[1]], [lerp(a, ta, 0.75), pap[0]], [lerp(b, tb, 0.75), pap[1]]].map(([s, e], i) => (
        <line key={i} x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1] - 10} stroke="#F7E9DC" strokeWidth={1.4} opacity={0.75} />
      ))}
      <Tube pts={leafA} w={[11, 4]} tone={LEAF} per={8} />
      <Tube pts={leafB} w={[11, 4]} tone={LEAF} per={8} />
      {[a, b].map((p, i) => <ellipse key={i} cx={p[0]} cy={p[1]} rx={7} ry={5} fill="#F2D9B8" stroke="rgba(70,20,14,0.6)" strokeWidth={1} />)}
    </g>
  );
};

// semilunar valve (pulmonary / aortic): two pocket-shaped cusps at the root of the artery, free edges pointing into it;
// closed: the edges meet in the middle; open: the cusps lie back against the wall.
const SemilunarValve: React.FC<{ c: Pt; w: number; angle: number; open: number; id: string }> = ({ c, w, angle, open, id }) => {
  const h = w / 2;
  // each cusp is a pocket: hinged low on the wall, its free edge rising to meet the other cusp in the middle (closed),
  // or lying back against the wall (open). Up (-y) points into the artery.
  const cusp = (side: number) => {
    const hinge: Pt = [side * h, 4];
    const tip = lerp([side * 1.5, -16], [side * (h - 5), -22], open);
    const belly = lerp([side * h * 0.42, 14], [side * (h - 3), 4], open);
    const d = `M ${hinge[0]} ${hinge[1] - 14} L ${hinge[0]} ${hinge[1]} Q ${belly[0]} ${belly[1] + 10} ${tip[0]} ${tip[1]} Q ${(tip[0] + hinge[0]) / 2} ${(tip[1] + hinge[1]) / 2 - 8} ${hinge[0]} ${hinge[1] - 14} Z`;
    const rim = `M ${hinge[0]} ${hinge[1]} Q ${belly[0]} ${belly[1] + 10} ${tip[0]} ${tip[1]}`;
    return (
      <g key={side}>
        <path d={d} fill="#3A0A1A" opacity={0.85} />
        <path d={rim} fill="none" stroke="#B88C74" strokeWidth={8} strokeLinecap="round" />
        <path d={rim} fill="none" stroke={`url(#${id}-lf)`} strokeWidth={5.5} strokeLinecap="round" />
      </g>
    );
  };
  return (
    <g transform={`translate(${c[0]} ${c[1]}) rotate(${angle})`}>
      <defs><linearGradient id={`${id}-lf`} x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#F0CDB6" /><stop offset="100%" stopColor="#FFF6EC" /></linearGradient></defs>
      {cusp(-1)}{cusp(1)}
      {[-1, 1].map((s) => <ellipse key={s} cx={s * h} cy={4} rx={5.5} ry={7} fill="#F2D9B8" stroke="rgba(70,20,14,0.6)" strokeWidth={1} />)}
    </g>
  );
};

// ---- layers ----
const Shadow: React.FC<LayerProps> = () => (
  <g>
    <ellipse cx={330} cy={770} rx={250} ry={36} fill="#000" opacity={0.5} filter="url(#art-shadow)" />
    <path d={smooth(SILHOUETTE)} transform="translate(22 30)" fill="#000" opacity={0.42} filter="url(#art-shadow)" />
  </g>
);
const Wall: React.FC<LayerProps> = ({ id }) => (
  <g>
    <Body id={id} d={smooth(SILHOUETTE)} tone={WALL} box={box(SILHOUETTE)} fiber={40} fiberOpacity={0.5} inner={12} light={[0.3, 0.25]} spec={[230, 400, 60, 22, -30]}>
      {/* epicardium: a darker skin round the cut muscle */}
      <path d={smooth(SILHOUETTE)} fill="none" stroke="#5E0B12" strokeWidth={14} opacity={0.75} />
    </Body>
  </g>
);
// the veins are drawn over the chamber they empty into and stop at its edge, so their lumen opens into it
const Svc: React.FC<LayerProps> = () => <CutTube pts={[[202, 78], [204, 150], [208, 230], [211, 318]]} w={62} tone={T_VEIN} lumen="#2A1838" cap="start" open />;
const Ivc: React.FC<LayerProps> = () => <CutTube pts={[[128, 632], [131, 586], [133, 524]]} w={58} tone={T_VEIN} lumen="#2A1838" cap="start" open />;
const PulmonaryVeins: React.FC<LayerProps> = () => (
  <g>
    <CutTube pts={[[612, 280], [570, 284], [532, 292]]} w={30} tone={T_PV} lumen="#4A0A12" cap="start" open />
    <CutTube pts={[[612, 344], [572, 340], [530, 334]]} w={30} tone={T_PV} lumen="#4A0A12" cap="start" open />
  </g>
);
const Aorta: React.FC<LayerProps> = () => (
  <g>
    <CutTube pts={[[300, 150], [282, 100], [262, 52], [250, 14]]} w={[40, 34]} tone={T_AORTA} lumen="#4A0A12" />
    <CutTube pts={[[350, 126], [348, 76], [350, 18]]} w={[30, 26]} tone={T_AORTA} lumen="#4A0A12" />
    <CutTube pts={[[398, 136], [414, 92], [432, 52], [450, 22]]} w={[32, 28]} tone={T_AORTA} lumen="#4A0A12" />
    <CutTube pts={[[372, 416], [334, 344], [300, 290], [276, 230], [278, 172], [310, 136], [360, 120], [412, 130], [452, 162], [470, 212], [474, 262]]} w={64} tone={T_AORTA} lumen="#4A0A12" cap={null} />
  </g>
);
const PulmonaryTrunk: React.FC<LayerProps> = () => (
  <g>
    <CutTube pts={[[384, 246], [350, 222], [318, 212]]} w={[44, 40]} tone={T_PT} lumen="#2E1030" cap={null} />
    <CutTube pts={[[304, 430], [312, 352], [334, 294], [376, 252], [440, 226], [496, 218], [552, 222]]} w={[66, 50]} tone={T_PT} lumen="#2E1030" />
  </g>
);
const RaCavity: React.FC<LayerProps> = ({ id }) => <Cavity id={id} pts={RA_CAV} tone={CAV_R} trab={[[[110, 380], [130, 420], [124, 470]], [[230, 360], [238, 410]]]} />;
const RvCavity: React.FC<LayerProps> = ({ id }) => <Cavity id={id} pts={RV_CAV} tone={CAV_R} trab={[[[214, 598], [250, 618], [290, 640]], [[318, 560], [330, 610], [352, 660]]]} />;
const LaCavity: React.FC<LayerProps> = ({ id }) => <Cavity id={id} pts={LA_CAV} tone={CAV_L} />;
const LvCavity: React.FC<LayerProps> = ({ id }) => <Cavity id={id} pts={LV_CAV} tone={CAV_L} trab={[[[506, 480], [500, 560], [486, 630]], [[424, 520], [428, 600], [440, 660]]]} />;
const Septum: React.FC<LayerProps> = ({ id }) => (
  <g>
    <Body id={id} d={smooth(SEPTUM)} tone={{ hi: "#F49A88", mid: "#C9554A", lo: "#8E2626", edge: "#6A1418" }} box={box(SEPTUM)} fiber={70} fiberOpacity={0.45} inner={6}
      light={[0.4, 0.3]} spec={null} rim={0} outline="rgba(0,0,0,0)" />
  </g>
);
const Tricuspid: React.FC<LayerProps> = ({ id, open = 0 }) => (
  <AVValve id={id} a={[188, 550]} b={[258, 550]} closed={[224, 590]} openA={[198, 616]} openB={[262, 612]} pap={[[236, 612], [300, 634]]} open={open} />
);
const Mitral: React.FC<LayerProps> = ({ id, open = 0 }) => (
  <AVValve id={id} a={[432, 408]} b={[508, 410]} closed={[470, 452]} openA={[440, 478]} openB={[500, 470]} pap={[[428, 604], [500, 596]]} open={open} />
);
const Pulmonary: React.FC<LayerProps> = ({ id, open = 0 }) => <SemilunarValve id={id} c={[304, 420]} w={50} angle={4} open={open} />;
const Aortic: React.FC<LayerProps> = ({ id, open = 0 }) => <SemilunarValve id={id} c={[368, 408]} w={50} angle={-32} open={open} />;

export const HeartSection: Subject = {
  geometry: geometry as any,
  order: ["shadow", "wall", "aorta", "pulmonaryTrunk", "raCavity", "laCavity", "rvCavity", "lvCavity", "septum", "ivc", "svc", "pulmonaryVeins",
    "tricuspidValve", "mitralValve", "pulmonaryValve", "aorticValve"],
  layers: {
    shadow: Shadow, wall: Wall, svc: Svc, ivc: Ivc, pulmonaryVeins: PulmonaryVeins, aorta: Aorta, pulmonaryTrunk: PulmonaryTrunk,
    raCavity: RaCavity, rvCavity: RvCavity, laCavity: LaCavity, lvCavity: LvCavity, septum: Septum,
    tricuspidValve: Tricuspid, mitralValve: Mitral, pulmonaryValve: Pulmonary, aorticValve: Aortic,
  },
};
