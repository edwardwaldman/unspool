import React from "react";
import { spring } from "remotion";
import { SceneProps } from "../types";
import { prog, ease, easeOut, actions, actionAt, color, clamp } from "../lib/anim";
import { Icon } from "../lib/Icon";
import { Pill, Verdict, pillSize } from "../lib/Overlays";
import { viewAt, mapPt } from "../lib/view";
import { SUBJECTS } from "../lib/art/registry";
import { SubjectLayer } from "../lib/art/subject";
import { ArtDefs } from "../lib/art/paint";

// Exploded view: an object made of simple 2.5D parts (layered SVG slabs, cards, discs, orbs with soft shadows) that starts
// assembled, bursts apart with stagger + one overshoot, then labels and running index tags pop on, one by one. Generic:
// the parts list, positions and labels all come from shots.json, so it works for a brain's parts, a cell, the steps of
// a method, a study week...
//
// props: parts[{ label, index, shape ("slab" | "card" | "block" | "disc" | "orb" | "blob" | "tube" | "valve" | "heart"), w, h, depth, color, text,
//               at [x, y] (assembled centre), to [x, y] (exploded centre), tilt (deg when exploded), label_at [x, y],
//               textOnBurst (show `text` only once apart), awayDir [dx, dy], dropTilt, z (draw order),
//               rot (deg, always), ghost (a soft backdrop shape, e.g. shape "heart", that fades while the parts are apart),
//               leaflets (valve: 2 or 3), beat ("a" | "v": which half of the heartbeat-style pulse moves it) }],
//        startExploded (false), stagger (3 frames), title, pulse { bpm, amount } (a rhythmic squeeze: "a" parts, then
//        "v" parts), view [x, y, z] (in-shot camera start, see lib/view.ts)
// actions: burst (default: shot start), assemble (back together: "lock into place"), labels (all labels, staggered),
//          label:<i>, index (running index tags, staggered), focus:<i> (that part forward, the rest dim and soften),
//          unfocus, drop:<i> (part i drops in from above, tips, then locks), away:<i> (part i flies off and fades),
//          dim:<i>, check:<i> / cross:<i> (verdict circle on part i), unlabel:<i> (its label leaves), open:<i> (a valve
//          opens for about half a second, then shuts), cam:<x>,<y>,<z> (in-shot camera move, lib/view.ts),
//          inside (go inside: `cover` parts fade out and grow slightly while the parts under them settle in),
//          set:<name>:<value>[:<frames>] (ease a subject-art state value, e.g. set:jaw:1:24 opens a jaw over 24 frames;
//          set:<placement>.<name>:<value> only for the parts of that placement; start values in props.params)
// Subject art: a part with `layer` (filled in by pipeline/lib/subjects.mjs: art, scale, at, w, h, anchor_off) is drawn
// as that layer of a painted subject (remotion/lib/art, e.g. the heart's right atrium) instead of a 2.5D shape. Its
// label leader lands on the layer's anchor; focus / dim darken the other layers instead of fading them.

const shade = (hex: string, k: number) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (s: number) => Math.round(clamp(k < 0 ? s * (1 + k) : s + (255 - s) * k, 0, 255));
  return `rgb(${ch((n >> 16) & 255)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
};

const Part: React.FC<{ p: any; x: number; y: number; rot: number; sc: number; op: number; blur: number; glow: number; style: any; id: string; textOp: number; open?: number; bright?: number; f?: number; q?: Record<string, number> }> = ({
  p, x, y, rot, sc, op, blur, glow, style, id, textOp, open = 0, bright = 1, f = 0, q,
}) => {
  if (p.art) {
    const S = SUBJECTS[p.art];
    const filt = [blur > 0.2 ? `blur(${blur.toFixed(2)}px)` : "", bright < 0.99 || bright > 1.01 ? `brightness(${bright.toFixed(3)})` : "",
      glow > 0.02 ? `drop-shadow(0 0 ${(16 * glow).toFixed(1)}px ${style.colors.accent})` : ""].filter(Boolean).join(" ");
    if (op <= 0.003 || !S) return null;
    return (
      <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${sc * (p.scale ?? 1) * (p.flip ? -1 : 1)} ${sc * (p.scale ?? 1)})`} opacity={Math.min(1, op)} style={{ filter: filt || undefined }}>
        <SubjectLayer subject={S} layer={p.layer} id={id} open={open} t={f} q={q} />
      </g>
    );
  }
  const w = p.w ?? 300, h = p.h ?? 90, d = p.depth ?? (p.shape === "card" ? 10 : p.shape === "block" ? 60 : 26);
  const base = color(style, p.color, "accent");
  const top = shade(base, 0.18), side = shade(base, -0.45), side2 = shade(base, -0.3);
  const shape = p.shape || "slab";
  // blob: a soft, very round chamber; tube: a vessel with fully round ends
  const r = shape === "blob" ? Math.min(w, h) * 0.44 : shape === "tube" ? Math.min(w, h) / 2 : Math.min(22, h / 3);
  const face = (() => {
    if (shape === "heart") {
      // a rounded heart silhouette, apex down; used as a ghost backdrop behind the chambers
      const W2 = w / 2, H2 = h / 2;
      const dPath = `M 0 ${H2} C ${-W2 * 0.3} ${H2 * 0.62} ${-W2} ${H2 * 0.18} ${-W2} ${-H2 * 0.3} C ${-W2} ${-H2 * 0.82} ${-W2 * 0.4} ${-H2 * 1.02} 0 ${-H2 * 0.6} C ${W2 * 0.4} ${-H2 * 1.02} ${W2} ${-H2 * 0.82} ${W2} ${-H2 * 0.3} C ${W2} ${H2 * 0.18} ${W2 * 0.3} ${H2 * 0.62} 0 ${H2} Z`;
      return (<>
        <path d={dPath} transform={`translate(0 ${d})`} fill={side} opacity={0.8} />
        <path d={dPath} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.22)" strokeWidth={2} />
      </>);
    }
    if (shape === "valve") {
      // a ring with 2 or 3 leaflets meeting in the middle; `open` (0..1) pulls them back to show the opening
      const R = w / 2, ry = h / 2, inner = 0.74, n = p.leaflets ?? 3;
      const hole = open * inner * 0.82;
      return (<>
        <ellipse cx={0} cy={d} rx={R} ry={ry} fill={side} />
        <rect x={-R} y={0} width={w} height={d} fill={side} />
        <ellipse cx={0} cy={0} rx={R} ry={ry} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} />
        <ellipse cx={0} cy={0} rx={R * inner} ry={ry * inner} fill="#0B1534" opacity={0.9} />
        {Array.from({ length: n }).map((_, k) => {
          const a = (k / n) * Math.PI * 2 - Math.PI / 2;
          return <line key={k} x1={0} y1={0} x2={Math.cos(a) * R * inner} y2={Math.sin(a) * ry * inner} stroke={shade(base, 0.5)} strokeWidth={3} strokeLinecap="round" opacity={1 - open * 0.7} />;
        })}
        <ellipse cx={0} cy={0} rx={R * inner * 0.98} ry={ry * inner * 0.98} fill="none" stroke={shade(base, 0.3)} strokeWidth={2} opacity={0.6} />
        {hole > 0.01 && <ellipse cx={0} cy={0} rx={R * hole} ry={ry * hole} fill="#02060F" stroke={shade(base, 0.55)} strokeWidth={2} />}
      </>);
    }
    if (shape === "orb") return (<>
      <circle cx={0} cy={d * 0.3} r={w / 2} fill={side} />
      <circle cx={0} cy={0} r={w / 2} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.25)" strokeWidth={1.5} />
    </>);
    if (shape === "disc") return (<>
      <ellipse cx={0} cy={d} rx={w / 2} ry={h / 2} fill={side} />
      <rect x={-w / 2} y={0} width={w} height={d} fill={side} />
      <ellipse cx={0} cy={0} rx={w / 2} ry={h / 2} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.28)" strokeWidth={1.5} />
    </>);
    return (<>
      <rect x={-w / 2} y={-h / 2 + d} width={w} height={h} rx={r} fill={side} />
      <rect x={-w / 2} y={-h / 2 + d / 2} width={w} height={h} rx={r} fill={side2} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} fill={`url(#g-${id})`} stroke="rgba(255,255,255,0.28)" strokeWidth={1.5} />
      <path d={`M ${-w / 2 + r} ${-h / 2 + 2.5} L ${w / 2 - r} ${-h / 2 + 2.5}`} stroke="rgba(255,255,255,0.45)" strokeWidth={2} strokeLinecap="round" />
      {shape === "blob" && <ellipse cx={-w * 0.16} cy={-h * 0.2} rx={w * 0.2} ry={h * 0.1} fill="#fff" opacity={0.16} />}
      {shape === "card" && Array.from({ length: Math.max(1, Math.floor((h - 30) / 26)) }).map((_, i) => (
        <rect key={i} x={-w / 2 + 24} y={-h / 2 + 22 + i * 26} width={(w - 48) * (i % 3 === 2 ? 0.55 : 0.85)} height={9} rx={4.5} fill="rgba(255,255,255,0.35)" />
      ))}
    </>);
  })();
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${sc})`} opacity={op} style={{ filter: blur > 0.2 ? `blur(${blur}px)` : undefined }}>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor={shade(base, 0.35)} /><stop offset="55%" stopColor={top} /><stop offset="100%" stopColor={base} />
        </linearGradient>
      </defs>
      {/* soft contact shadow */}
      <ellipse cx={0} cy={(shape === "orb" ? w / 2 : h / 2) + d + 26} rx={w * 0.5} ry={Math.max(10, h * 0.12)} fill="#000" opacity={0.45} filter="url(#xshadow)" />
      {glow > 0 && <rect x={-w / 2 - 10} y={-h / 2 - 10} width={w + 20} height={h + d + 20} rx={r + 10} fill="none" stroke={style.colors.accent} strokeWidth={4} opacity={glow} filter="url(#xglow)" />}
      {face}
      {p.text && (
        <text opacity={textOp} x={0} y={shape === "disc" || shape === "orb" ? 10 : 12} textAnchor="middle" fill={p.textColor ? color(style, p.textColor) : "#fff"}
          fontFamily={style.fonts.family} fontWeight={800} fontSize={p.textSize || Math.min(44, h * 0.42)} letterSpacing="0.06em">{p.text}</text>
      )}
    </g>
  );
};

export const Exploded: React.FC<SceneProps> = ({ shot, f, beats, style, exit = 0 }) => {
  const P = shot.props || {};
  const parts: any[] = P.parts || [];
  const stagger = P.stagger ?? 3;
  const fps = 30;
  const burstF = P.startExploded ? -1e9 : actionAt(shot, beats, "burst", 0);
  const assembleF = actionAt(shot, beats, "assemble");
  const labelsF = actionAt(shot, beats, "labels");
  const indexF = actionAt(shot, beats, "index");
  const labelOne = actions(shot, beats, "label");
  const focus = [...actions(shot, beats, "focus"), ...actions(shot, beats, "unfocus").map((a) => ({ ...a, arg: "-1" }))]
    .filter((a) => f >= a.frame).sort((a, b) => a.frame - b.frame).pop();
  const focusIdx = focus ? Number(focus.arg) : -1;
  const focusP = focus ? prog(f, focus.frame, 10, easeOut) : 0;
  const drops = actions(shot, beats, "drop"), aways = actions(shot, beats, "away"), dims = actions(shot, beats, "dim");
  const verdicts = [...actions(shot, beats, "check").map((a) => ({ ...a, kind: "check" })), ...actions(shot, beats, "cross").map((a) => ({ ...a, kind: "cross" }))];
  const V = viewAt(shot, beats, f, style);
  const unlabels = actions(shot, beats, "unlabel"), opens = actions(shot, beats, "open");
  // heartbeat-style pulse: "a" parts squeeze first, "v" parts just after (lub-dub), once per beat
  const pulse = P.pulse;
  const beatPhase = pulse ? ((((f + (pulse.offset ?? 0)) / fps) * (pulse.bpm ?? 72)) / 60) % 1 : 0;
  const squeeze = (grp: string) => {
    if (!pulse || !grp) return 0;
    const [a, b] = grp === "a" ? [0, 0.16] : [0.14, 0.42];
    if (beatPhase < a || beatPhase > b) return 0;
    return Math.sin(((beatPhase - a) / (b - a)) * Math.PI);
  };
  const sp = (at: number) => (f < at ? 0 : spring({ frame: f - at, fps, config: { damping: 12, stiffness: 150, mass: 0.7 } }));
  // "go inside": cover parts (e.g. the outside of an organ) fade out and grow slightly; the rest settle in under them
  const insideF = actionAt(shot, beats, "inside");
  const insideP = insideF < 1e8 ? prog(f, insideF - 2, P.insideFrames ?? 18) : 0;

  // subject-art state values (set:<name>:<value>[:<frames>]): each eases from where it was to the new value
  const sets = actions(shot, beats, "set").sort((a, b) => a.frame - b.frame);
  const params: Record<string, number> = { ...(P.params || {}) };
  for (const s of sets) {
    const [name, val, len] = s.arg.split(":");
    if (f < s.frame) break;
    const from = params[name] ?? 0;
    params[name] = from + (Number(val) - from) * prog(f, s.frame, Number(len) || 12, ease);
  }
  const qFor = (p: any): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(params)) {
      const dot = k.indexOf(".");
      if (dot < 0) { if (!(k in out)) out[k] = v; }
      else if (p.subject && k.slice(0, dot) === p.subject) out[k.slice(dot + 1)] = v;
    }
    return out;
  };

  const moving = parts.some((p) => p.to && p.at && (p.to[0] !== p.at[0] || p.to[1] !== p.at[1]));
  const placed = parts.map((p, i) => {
    const at = p.at || p.to || [540, 960], to = p.to || at;
    const bs = sp(burstF + i * stagger);
    const as = assembleF < 1e8 ? sp(assembleF + (parts.length - 1 - i) * stagger) : 0;
    const e = bs * (1 - as);
    let x = at[0] + (to[0] - at[0]) * e, y = at[1] + (to[1] - at[1]) * e;
    let rot = (p.rot ?? 0) + (p.tilt ?? 0) * e, op = 1, sc = 1;
    if (p.ghost) op *= 1 - 0.92 * (moving ? e : 0);
    if (p.burstOnly) op *= clamp(e * 1.6); // shown only while the parts are apart (e.g. the valves between the chambers)
    const drop = drops.find((a) => a.arg === String(i));
    if (drop) {
      const ds = sp(drop.frame);
      const tip = f >= drop.frame ? Math.max(0, 1 - prog(f, drop.frame + 6, 10, easeOut)) : 1;
      y -= (1 - ds) * 300;
      rot += (p.dropTilt ?? 14) * tip;
      op = f < drop.frame ? 0 : Math.min(1, prog(f, drop.frame, 5) * 1.5);
    }
    const away = aways.find((a) => a.arg === String(i));
    if (away) {
      const ap = prog(f, away.frame, 18, easeOut);
      x += (p.awayDir?.[0] ?? (to[0] < 540 ? -260 : 260)) * ap; y += (p.awayDir?.[1] ?? -160) * ap;
      rot += 25 * ap; op *= 1 - ap; sc *= 1 - 0.3 * ap;
    }
    let blur = 0, glow = 0, bright = 1;
    if (dims.some((a) => a.arg === String(i) && f >= a.frame)) { if (p.art) bright *= 0.45; else op *= 0.4; }
    if (insideF < 1e8) {
      if (p.cover) { op *= 1 - insideP; sc *= 1 + 0.08 * insideP; }
      else sc *= 0.965 + 0.035 * insideP;
    }
    if (focusIdx >= 0) {
      if (i === focusIdx) { sc *= 1 + (p.art ? 0.025 : 0.06) * focusP; glow = 0.8 * focusP; }
      else if (p.art) { bright *= 1 - 0.42 * focusP; blur = 1.6 * focusP; }
      else { op *= 1 - 0.55 * focusP; blur = 3 * focusP; }
    }
    // gentle float once exploded
    y += Math.sin((f + i * 17) / 18) * 3 * e;
    sc *= 1 - (pulse?.amount ?? 0.04) * squeeze(p.beat);
    // through the in-shot camera
    [x, y] = mapPt(V, x, y);
    sc *= V.z;
    const ow = opens.filter((a) => a.arg === String(i) && f >= a.frame).pop();
    const open = ow ? prog(f, ow.frame, 5, easeOut) * (1 - prog(f, ow.frame + 14, 8)) : 0;
    // text on a part: always, or (textOnBurst) only once the parts are apart, so a stacked face never shows clipped text
    const textOp = p.textOnBurst ? clamp(e * 1.5) : 1;
    return { p, i, x, y, rot, op, sc, blur, glow, textOp, open, bright };
  });
  const order = [...placed].sort((a, b) => (a.p.z ?? a.i) - (b.p.z ?? b.i));
  // a subject-art part's anchor (its layer's anchor point), following the part as it moves, turns and scales
  const artAnchor = (q: any): [number, number] | null => {
    const ao = q.p.anchor_off;
    if (!ao) return null;
    const r = (q.rot * Math.PI) / 180;
    return [q.x + (ao[0] * Math.cos(r) - ao[1] * Math.sin(r)) * q.sc, q.y + (ao[0] * Math.sin(r) + ao[1] * Math.cos(r)) * q.sc];
  };

  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", overflow: "visible" }}>
        <ArtDefs />
        <defs>
          <filter id="xshadow" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="12" /></filter>
          <filter id="xglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8" /></filter>
        </defs>
        {order.map((q) => <Part key={q.i} id={`${shot.id}-${q.i}`} p={q.p} x={q.x} y={q.y} rot={q.rot} sc={q.sc} op={q.op} blur={q.blur} glow={q.glow} style={style} textOp={q.textOp} open={q.open} bright={q.bright} f={f} q={qFor(q.p)} />)}
      </svg>
      {P.title && (
        <div style={{ position: "absolute", top: 540, width: 1080, textAlign: "center", opacity: prog(f, 0, 10), fontFamily: style.fonts.family,
          fontWeight: 700, fontSize: 32, letterSpacing: style.labels.tracking, color: style.colors.muted }}>{P.title}</div>
      )}
      {placed.map((q) => {
        const p = q.p;
        if (!p.label) return null;
        const own = labelOne.find((a) => a.arg === String(q.i))?.frame;
        const at = own ?? (labelsF < 1e8 ? labelsF + q.i * 4 : 1e9);
        if (at >= 1e8) return null;
        const w = (p.w ?? 300) * V.z, h = (p.h ?? 90) * V.z;
        const { w: pw } = pillSize(style, p.label, p.index);
        const la = p.label_at ? mapPt(V, p.label_at[0], p.label_at[1]) : null;
        const lx = la ? la[0] : q.x + (q.x < 540 ? -1 : 1) * (w / 2 + 40 + pw / 2);
        const ly = la ? la[1] : q.y - h / 2 - 20;
        const gone = unlabels.find((a) => a.arg === String(q.i))?.frame ?? 1e9;
        const ia = p.index != null ? (indexF < 1e8 ? indexF + q.i * 4 : at) : undefined;
        const hl = q.i === focusIdx ? focusP : 0;
        const fade = focusIdx >= 0 && q.i !== focusIdx ? 1 - 0.55 * focusP : 1;
        return (
          <div key={q.i} style={{ position: "absolute", inset: 0, opacity: (1 - exit) * (Math.min(q.op, 1) > 0.05 ? fade * Math.min(1, q.op + 0.4) : 0) }}>
            <Pill f={f} at={at} x={lx} y={ly} text={p.label} index={p.index} indexAt={ia}
              anchor={p.anchor === false ? null : artAnchor(q) ?? [q.x, q.y - (p.shape === "disc" || p.shape === "valve" || p.shape === "blob" ? 0 : h / 4)]} highlight={hl} style={style} hideAt={gone} />
          </div>
        );
      })}
      {verdicts.map((v, k) => {
        const q = placed[Number(v.arg)];
        if (!q) return null;
        const w = (q.p.w ?? 300) * V.z;
        const gone = aways.find((a) => a.arg === v.arg)?.frame ?? 1e9; // the mark leaves with its part
        return <div key={k} style={{ position: "absolute", inset: 0, opacity: 1 - exit }}><Verdict f={f} at={v.frame} kind={v.kind as any} x={q.x + w / 2 - 10} y={q.y - ((q.p.h ?? 90) * V.z) / 2 - 10} style={style} size={78} hideAt={gone} /></div>;
      })}
    </>
  );
};
