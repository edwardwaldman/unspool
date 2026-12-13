import React from "react";
import { SceneProps } from "../types";
import { actions } from "../lib/anim";
import { viewAt } from "../lib/view";
import { params } from "../lib/studio/common";
import { StudioLaptop, LaptopLabel, ChipBadge } from "../lib/studio/laptops";
import { PcWorld, PkgWorld, MacroWorld } from "../lib/studio/world";
import { DeskWorld, LibraryWorld, HallwayWorld, TableWorld } from "../lib/studio/school";

// Studio: extremely realistic animated products on pure black (rules/visuals.md "Real products and real logos", owner
// 2026-12-13: "extremely realistic animated not photos"). One scene type, several setups; every real thing is drawn and
// animated in code from the reference photos recorded in the video's refs.md (photos are references only).
// props: setup ("race" | "pc" | "pkg" | "desk" | "library" | "hallway" | "macro" | "table"), params {name: value},
//        view [x, y, z] (in-shot camera start; `cam:x,y,z` beats move it, lib/view.ts)
//   race: mode ("race" | "idle" | "bars"), laptops [{ kind ("mac" | "pc"), x, y (bottom centre), scale, label, logo,
//         finish (frames to 100%), win, chip, chipSub, chipLogo ("apple" | "nvidia"), chipColor, value, max, screenSub,
//         barLabel, barLogo }], start
//   pkg: intro (true: starts on the MacBook and pushes into its chip with set:inside:1), thumbs (true: the PC's three
//        parts fly into the package with set:merge:1)
// actions: go (race start), set:<name>:<value>[:<frames>] (pc: lift, cpu, gpu, ram, vram (the locker), lane, copy, heat;
//          pkg: inside, merge, shared, die, read, hiCpu, hiGpu, hiMem; hallway: copy, narrow, heat, travel;
//          macro: heat; table: read, gone; library: scan; desk: think), cam:<x>,<y>,<z>
const Defs = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      {[4, 8, 12, 24].map((b) => <filter key={b} id={`st-blur${b}`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={b} /></filter>)}
      <linearGradient id="st-silicon" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#3A4560" /><stop offset="40%" stopColor="#1B2133" /><stop offset="70%" stopColor="#2B2440" /><stop offset="100%" stopColor="#141826" /></linearGradient>
      <pattern id="st-logic" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="3" height="2" fill="#8FA3C8" opacity="0.35" /><rect x="3" y="3" width="2" height="3" fill="#6B7BA0" opacity="0.3" /></pattern>
    </defs>
  </svg>
);

export const Studio: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const P = shot.props || {};
  const V = viewAt(shot, beats, f, style);
  const q = params(shot, beats, f);
  const t = f;
  const world = (() => {
    switch (P.setup) {
      case "race": {
        const mode = P.mode || "race";
        const go = actions(shot, beats, "go")[0]?.frame ?? P.start ?? 0;
        const laps: any[] = P.laptops || [];
        const winner = laps.find((l) => l.win);
        const winAt = mode !== "race" || !winner ? 1e9 : go + (winner.finish ?? 60);
        return (<>
          {laps.map((L, i) => <StudioLaptop key={i} L={L} mode={mode} f={f} t0={go} winAt={winAt} scale={L.scale ?? 0.44} />)}
          {laps.map((L, i) => <ChipBadge key={`b${i}`} L={L} x={L.x} y={P.badgeY ?? 560} toY={L.y - 1112 * (L.scale ?? 0.44) + 12} f={f} />)}
          {laps.map((L, i) => <LaptopLabel key={`l${i}`} L={L} mode={mode} x={L.x} y={L.y + 22} f={f} />)}
        </>);
      }
      case "pc": return <PcWorld q={q} t={t} />;
      case "pkg": return <PkgWorld q={q} t={t} intro={!!P.intro} thumbs={!!P.thumbs} />;
      case "macro": return <MacroWorld q={q} t={t} />;
      case "desk": return <DeskWorld q={q} t={t} />;
      case "library": return <LibraryWorld q={q} t={t} />;
      case "hallway": return <HallwayWorld q={q} t={t} />;
      case "table": return <TableWorld q={q} t={t} />;
      default: return null;
    }
  })();
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, overflow: "visible" }}>
      <Defs />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transformOrigin: "0 0",
        transform: `translate(540px, 960px) scale(${V.z}) translate(${-V.x}px, ${-V.y}px)` }}>
        {world}
      </div>
      {/* the top safe zone (y < 250) stays black too: only captions live up there, and nothing bright sits behind them */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 340,
        background: "linear-gradient(to bottom, #000 0px, #000 200px, rgba(0,0,0,0.85) 260px, rgba(0,0,0,0) 340px)" }} />
      {/* the footnote band stays black, so the source line reads over photos (rules/visuals.md, studio style) */}
      <div style={{ position: "absolute", left: 0, top: 1360, width: 1080, height: 560,
        background: "linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0.92) 100px, #000 150px)" }} />
    </div>
  );
};
