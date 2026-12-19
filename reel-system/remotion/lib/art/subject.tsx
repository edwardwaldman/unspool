import React from "react";

// Subject art: a real thing (an organ, a device, a plant...) drawn as a layered ORIGINAL illustration with named parts.
// A subject is
//   - a geometry file (<name>.subject.json, read by the renderer AND by the pipeline): the local canvas size, and per
//     layer its centre (the point that sits at the part's position), bounding box [x0, y0, x1, y1] and anchor (where a
//     label's leader line or a ring lands); plus named `points` (valve centres, vessel ends, flow waypoints...);
//   - a React module that draws every layer in the subject's local coordinates.
// shots.json places a subject with props.subject { art, x, y, scale } and lists its layers as exploded parts
// ({ "layer": "rightAtrium", ... }); pipeline/lib/subjects.mjs fills in each part's position, size and anchor, and
// turns "@name" references in overlays into canvas points. See remotion/scenes/README.md ("Subject art").

export type Geometry = {
  name: string;
  size: [number, number];
  layers: Record<string, { center: [number, number]; bbox: [number, number, number, number]; anchor: [number, number]; z?: number }>;
  points?: Record<string, [number, number]>;
};
// What a layer is drawn with: a unique id prefix (clip paths / gradients), `open` 0..1 (valves, doors, lids), `t` (frame),
// `q` named pose / state values driven by `set:<name>:<value>` beats (e.g. q.jaw 0..1 opens a jaw, q.heat 0..1 tints a
// brain); a layer that ignores q draws as before.
export type LayerProps = { id: string; open?: number; t?: number; q?: Record<string, number> };
export type Subject = { geometry: Geometry; layers: Record<string, React.FC<LayerProps>>; order: string[] };

// Draw one layer so that its centre sits at (0, 0); "whole" draws every layer in order (a cover that cross-fades away).
export const SubjectLayer: React.FC<{ subject: Subject; layer: string; id: string; open?: number; t?: number; q?: Record<string, number> }> = ({ subject, layer, id, open = 0, t = 0, q = {} }) => {
  const g = subject.geometry;
  if (layer === "whole") {
    const [W, H] = g.size;
    return (
      <g transform={`translate(${-W / 2} ${-H / 2})`}>
        {subject.order.map((k) => { const L = subject.layers[k]; return L ? <L key={k} id={`${id}-${k}`} open={0} t={t} q={q} /> : null; })}
      </g>
    );
  }
  const L = subject.layers[layer];
  const info = g.layers[layer];
  if (!L || !info) return null;
  return (
    <g transform={`translate(${-info.center[0]} ${-info.center[1]})`}>
      <L id={id} open={open} t={t} q={q} />
    </g>
  );
};
