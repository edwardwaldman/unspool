import { prog, ease, actions } from "./anim";

// In-shot camera ("cam" beats): the shot's own world is seen through a view {x, y, z}: world point (x, y) sits at the
// stage centre (540, 960), scaled z. Default view: shot.props.view [x, y, z] or [540, 960, 1] (no change).
// A beat `cam:x,y,z` moves the view there, starting style.camera.moveLead frames before its word and taking
// style.camera.moveFrames frames (eased in-out), like the cut-to-cut camera. Exploded parts and every overlay are
// placed through the view, then clamped in screen space, so pills and callouts keep their size and stay in the safe area.
export type View = { x: number; y: number; z: number };

export function viewAt(shot: any, beats: number[], f: number, style: any): View {
  const init = shot.props?.view as number[] | undefined;
  let v: View = { x: init?.[0] ?? 540, y: init?.[1] ?? 960, z: init?.[2] ?? 1 };
  const lead = style.camera?.moveLead ?? 6;
  for (const a of actions(shot, beats, "cam")) {
    const [x, y, z] = a.arg.split(",").map(Number);
    const len = shot.props?.camFrames ?? Math.round((style.camera?.moveFrames ?? 14) * 1.4);
    const p = prog(f, a.frame - lead, len, ease);
    if (p <= 0) break;
    v = { x: v.x + ((x ?? v.x) - v.x) * p, y: v.y + ((y ?? v.y) - v.y) * p, z: v.z + ((z || v.z) - v.z) * p };
  }
  // slow continuous push-in (style camera.drift per frame, capped at camera.driftMax), so a held shot never sits still
  const d = style.camera?.drift ?? 0;
  if (d) v = { ...v, z: v.z * (1 + Math.min(style.camera?.driftMax ?? 0.05, d * Math.max(0, f))) };
  return v;
}

export const mapPt = (v: View, x: number, y: number): [number, number] => [540 + (x - v.x) * v.z, 960 + (y - v.y) * v.z];
