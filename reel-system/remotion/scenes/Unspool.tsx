import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, ease, actions } from "../lib/anim";
import { PhoneFlat } from "../lib/desk/props";
import { PhoneScreen } from "./Desk";

// The house CTA shot for the dark explainer style: a phone standing in the middle of the frame with the live Unspool
// screen of the desk scene (notes card -> the notes become a playing reel -> quiz card -> the right answer picked),
// so videos that never visit the desk still show "Unspool turns your notes into reels, then quizzes" working, in order,
// and can hold on it (timing.md 13).
// props: phone { w, h, app, subtitle, notes [3 short lines], reel { label, caption, bars [{label, value, h, code}] },
//        quizLabel, quiz { lines, options, correct }, quizWhy }, x (540), y (1000), scale (1)
// actions: ui:<step> (1 notes, 2 reel, 3 quiz, 4 answer picked), as in the desk scene's phone.
export const Unspool: React.FC<SceneProps> = ({ shot, f, beats }) => {
  const P = shot.props || {};
  const o = { w: 400, h: 820, ...(P.phone || {}), id: "phone" };
  const steps = actions(shot, beats, "ui").map((a) => ({ frame: a.frame, arg: `phone:${a.arg}` }));
  const inP = prog(f, 0, 14, easeOut);
  const x = P.x ?? 540, y = P.y ?? 1000, sc = (P.scale ?? 1) * (0.94 + 0.06 * inP);
  const float = Math.sin(f / 26) * 5;
  const tilt = (1 - inP) * -6 + Math.sin(f / 40) * 0.6;
  const halo = 0.6 + 0.4 * prog(f, steps.find((s) => s.arg.endsWith(":4"))?.frame ?? 1e9, 12, ease);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", overflow: "visible" }}>
      <defs>
        <filter id="desk-soft16" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16" /></filter>
        <filter id="desk-soft30" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="30" /></filter>
        <radialGradient id="un-halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0%" stopColor="#3B82F6" stopOpacity={0.35} /><stop offset="100%" stopColor="#3B82F6" stopOpacity={0} /></radialGradient>
      </defs>
      <ellipse cx={x} cy={y} rx={430} ry={520} fill="url(#un-halo)" opacity={inP * halo} />
      <g transform={`translate(${x} ${y + float + (1 - inP) * 140}) rotate(${tilt}) scale(${sc})`} opacity={inP}>
        <PhoneFlat w={o.w} h={o.h}><PhoneScreen o={o} f={f} steps={steps} style={{}} /></PhoneFlat>
      </g>
    </svg>
  );
};
