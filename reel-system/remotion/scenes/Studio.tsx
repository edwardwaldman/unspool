import React from "react";
import { SceneProps } from "../types";
import { actions } from "../lib/anim";
import { viewAt } from "../lib/view";
import { params } from "../lib/studio/common";
import { StudioLaptop, LaptopLabel, ChipBadge } from "../lib/studio/laptops";
import { PcWorld, PkgWorld, MacroWorld } from "../lib/studio/world";
import { DeskWorld, LibraryWorld, HallwayWorld, TableWorld } from "../lib/studio/school";
import { Stage3D, LaptopOnFloor, Cam } from "../lib/studio/three";
import { BoardWorld3D, PkgWorld3D, RamWorld3D } from "../lib/studio/iso";
import { Journey } from "../lib/studio/journey";
import { TouchJourney } from "../lib/studio/touch";
import { XSecWorld, HandScene } from "../lib/studio/touchx";
import { ServerJourney } from "../lib/studio/server";
import { UsbJourney } from "../lib/studio/usb";
import { LessonAd } from "../lib/studio/lesson";
import { SpoolAd } from "../lib/studio/spoolad";
import { Layer3D } from "../lib/3d/Layer3D";
import { useCurrentFrame } from "remotion";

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
  const abs = useCurrentFrame();
  const P = shot.props || {};
  const V = viewAt(shot, beats, f, style);
  const q = params(shot, beats, f);
  // the product ad notes-to-lesson-in-minutes (lib/studio/lesson.tsx): its own full-frame stage on the reel clock, no top/bottom bands
  if (P.setup === "lesson") return <LessonAd T={abs / 30} />;
  // the Spool explainer ad forty-pages (lib/studio/spoolad.tsx): its own stage on the reel clock, data from make-shots.py
  if (P.setup === "spoolad") return <SpoolAd T={abs / 30} ad={P.ad} />;
  const t = f;
  // 3D setups: the in-shot camera (cam:x,y,z beats) is the focus point on the plane and the zoom; tilt rx and orbit rz
  // come from params (set:rx / set:rz beats) plus a slow continuous orbit (props.spin degrees per frame) and push-in.
  const cam3 = (): Cam => {
    const d = style.camera?.drift ?? 0;
    const push = 1 + Math.min(P.pushMax ?? 0.12, (P.push ?? d) * Math.max(0, f));
    const s = V.z / (1 + Math.min(style.camera?.driftMax ?? 0.05, d * Math.max(0, f))) * push, rx = q.rx ?? P.rx ?? 55;
    // the near edge of the plane must stay in front of the eye (a point behind it blanks the whole frame in Chrome):
    // perspective > the plane's reach toward the camera (setup extent `reach`, plane px from the focus) with margin
    const persp = Math.max(P.persp ?? 2200, s * (P.reach ?? 700) * Math.sin((rx * Math.PI) / 180) * 1.25);
    return { fx: V.x, fy: V.y, s, rx, rz: (q.rz ?? P.rz ?? 0) + (P.spin ?? 0) * f,
      ry: (q.ry ?? P.ry ?? 0) + (P.yaw ?? 0) * f, cx: P.cx ?? 540, cy: P.cy ?? 900, persp };
  };
  const world3 = (() => {
    switch (P.setup) {
      case "race3d": {
        const mode = P.mode || "race";
        const go = actions(shot, beats, "go")[0]?.frame ?? P.start ?? 0;
        const laps: any[] = P.laptops || [];
        const winner = laps.find((l) => l.win);
        const winAt = mode !== "race" || !winner ? 1e9 : go + (winner.finish ?? 60);
        return { stage: <Stage3D cam={cam3()}>{laps.map((L, i) => <LaptopOnFloor key={i} L={L} mode={mode} f={f} t0={go} winAt={winAt} />)}</Stage3D>,
          over: <>{laps.map((L, i) => L.chip && <ChipBadge key={`b${i}`} L={L} x={L.bx} y={P.badgeY ?? 560} toY={L.by ?? 700} f={f} />)}
            {laps.map((L, i) => <LaptopLabel key={`l${i}`} L={L} mode={mode} x={L.bx} y={L.ly ?? 1250} f={f} />)}</> };
      }
      // the continuous journey (round 10): one world, one camera on the reel's own clock, shared by every shot that uses it
      case "journey": return { stage: <Journey P={P} T={abs / 30} f={abs} style={style} /> };
      // the touchscreen journey (how-touchscreens-work): the same one-camera idea in a phone's world (lib/studio/touch.tsx)
      case "touch": return { stage: <TouchJourney P={P} T={abs / 30} f={abs} style={style} /> };
      // round 2: the screen cut through from the side, and the real-world hand shots (lib/studio/touchx.tsx)
      case "xsec": return { stage: <XSecWorld P={P} T={abs / 30} f={abs} style={style} /> };
      case "hand": return { stage: <HandScene P={P} T={abs / 30} f={abs} style={style} /> };
      // the server journey (what-happens-to-a-new-server): a new server, the bots that find it, the fixes (lib/studio/server.tsx)
      case "server": return { stage: <ServerJourney P={P} T={abs / 30} f={abs} style={style} /> };
      // real 3D (rules/visuals.md "Real 3D for objects"): a pre-rendered three.js layer plus projected 2D labels (lib/3d)
      case "usb3d": return { stage: <Layer3D W={P.worldDef} f={abs} /> };
      case "usb": return { stage: <UsbJourney P={P} T={abs / 30} f={abs} style={style} /> };
      case "board3d": return { stage: <BoardWorld3D q={q} t={t} cam={cam3()} P={P} /> };
      case "pkg3d": return { stage: <PkgWorld3D q={q} t={t} cam={cam3()} P={P} /> };
      case "ram3d": return { stage: <RamWorld3D q={q} t={t} cam={cam3()} P={P} /> };
      default: return null;
    }
  })();
  const world = world3 ? null : (() => {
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
      {world3 ? <>{world3.stage}{world3.over}</> : (
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transformOrigin: "0 0",
        transform: `translate(540px, 960px) scale(${V.z}) translate(${-V.x}px, ${-V.y}px)` }}>
        {world}
      </div>)}
      {/* the top safe zone (y < 250) stays black too: only captions live up there, and nothing bright sits behind them */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 340,
        background: "linear-gradient(to bottom, #000 0px, #000 200px, rgba(0,0,0,0.85) 260px, rgba(0,0,0,0) 340px)" }} />
      {/* the footnote band stays black, so the source line reads over photos (rules/visuals.md, studio style) */}
      {P.setup !== "usb3d" && <div style={{ position: "absolute", left: 0, top: 1360, width: 1080, height: 560,
        background: "linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0.92) 100px, #000 150px)" }} />}
    </div>
  );
};
