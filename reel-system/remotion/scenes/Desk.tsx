import React from "react";
import { AbsoluteFill, random } from "remotion";
import { SceneProps } from "../types";
import { prog, ease, easeOut, actions, clamp } from "../lib/anim";
import { viewAt } from "../lib/view";
import { WoodDefs, Wood, Book, Stamp, Cards, MugUpright, Lamp, PhoneFlat, Highlighter, NoteOnStand, SERIF, HAND } from "../lib/desk/props";
import { easeBack } from "../lib/Overlays";
import { BoardArt } from "../lib/studio/world";

// "desk" scene: the real-world cold open of owner reference #4. A warm wooden desk seen at a low macro angle (the desk
// is a plane tilted in 3D, style desk.tilt / desk.perspective), painted props lying on it (open textbook, highlighter
// strokes, stamps, index cards, phone with a live screen, mug) and upright props standing on it (a sticky note on a
// stand, the highlighter in use). Shallow depth of field: the plane is drawn twice, sharp and blurred, and the sharp
// copy is masked to a band around the focus distance; upright props blur by their own distance from it. A warm lamp
// pool, a vignette and grain make it read as a photograph of a real desk. The props come from refs.md (refs stage).
//
// props.world: { objects: [...] } (or a name in shots.json "worlds"); props.set: { <id>: {...} } overrides per shot;
// props.focus: object id or plane v; props.view [x, y, z]: screen-space camera (cam: beats move it, lib/view.ts).
// Beats (verb:<object id>[:arg]): stroke (highlight along its line), lift / lower (the highlighter), ring (a glow ring
// pops round the highlighter tip or an object), stamp (a stamp slams onto its book), focus:<id|v> (rack focus),
// write (note lines write on), circle:<id>:<line> (marker ring round a note line), ui:<id>:<step> (phone screen step),
// cam:x,y,z.

type Obj = any;
// Layers are larger than the frame by M on every side: a CSS filter (blur) clips at its element's box, and the camera
// moves and zooms the world, so a 1080 x 1920 box would show hard edges.
const M = 1200;
const BigSvg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1080 + 2 * M} height={1920 + 2 * M} viewBox={`${-M} ${-M} ${1080 + 2 * M} ${1920 + 2 * M}`} style={{ position: "absolute", left: -M, top: -M }}>{children}</svg>
);
const R = (deg: number) => (deg * Math.PI) / 180;

export const Desk: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const P: any = shot.props || {};
  const ds = style.desk || {};
  const world = P.worldDef || P.world || { objects: [] };
  const objs: Obj[] = (world.objects || []).map((o: Obj) => ({ ...o, ...(P.set?.[o.id] || {}) }));
  const byId: Record<string, Obj> = Object.fromEntries(objs.map((o) => [o.id, o]));
  const PW = world.w ?? 1800, PH = world.h ?? 2800, CY = world.cy ?? 1000;
  const tilt = R(ds.tilt ?? 34), persp = ds.perspective ?? 1500;
  // plane (u, v; v towards the viewer) -> screen, the same maths as the CSS transform on the plane
  const proj = (u: number, v: number) => {
    const z = v * Math.sin(tilt), s = persp / (persp - z);
    return { x: 540 + u * s, y: CY + v * Math.cos(tilt) * s, s };
  };
  const ev = (verb: string, id?: string) => actions(shot, beats, verb).filter((a) => id == null || a.arg.split(":")[0] === id);
  const first = (verb: string, id: string) => ev(verb, id)[0]?.frame ?? 1e9;

  // --- book-local -> plane
  const onBook = (book: Obj, x: number, y: number) => {
    const a = R(book.rot ?? 0);
    return { u: book.u + x * Math.cos(a) - y * Math.sin(a), v: book.v + x * Math.sin(a) + y * Math.cos(a) };
  };
  const lineY = (book: Obj, line: number) => -book.h / 2 + 120 + line * 33;

  // --- highlighters: stroke progress, tip position, lift
  const hls = objs.filter((o) => o.kind === "highlighter");
  const hlState = (o: Obj) => {
    const book = byId[o.book];
    const ts = first("stroke", o.id);
    const p = o.done ? 1 : prog(f, ts, o.frames ?? 40, ease);
    const from = o.from ?? 0, to = o.to ?? 430;
    const lx = 40 + from + (to - from) * p, ly = lineY(book, o.line) - 6;
    const tip = onBook(book, lx, ly);
    const lifted0 = o.lifted ? 1 : 0;
    const tl = first("lift", o.id), tw = first("lower", o.id);
    let lift = lifted0;
    if (f >= tl) lift = prog(f, tl, 14, ease);
    if (f >= tw) lift = 1 - prog(f, tw, 16, easeOut);
    return { p, tip, lift, book };
  };
  const highlightsOn = (book: Obj) => hls.filter((o) => o.book === book.id).map((o) => {
    const st = hlState(o);
    return { line: o.line, p: st.p, from: o.from ?? 0, to: o.to ?? 430 };
  }).concat((book.marked || []).map((m: any) => ({ ...m, p: 1 })));

  // --- focus (rack focus between objects): plane v of the sharp band
  const vOf = (k: string) => {
    const o = byId[k];
    if (o) return o.kind === "highlighter" ? hlState(o).tip.v : o.v;
    return Number(k);
  };
  let vf = vOf(String(P.focus ?? 0));
  for (const a of ev("focus")) {
    const p = prog(f, a.frame - 4, 16, ease);
    if (p <= 0) break;
    vf = vf + (vOf(a.arg) - vf) * p;
  }
  const Yf = proj(0, vf).y;
  const dof = ds.dof || { maxBlur: 11, band: 300 };
  const blurAt = (v: number) => {
    const dy = Math.abs(proj(0, v).y - Yf);
    return dof.maxBlur * clamp((dy - dof.band * 0.5) / 520);
  };

  // --- camera (screen space) + stamp shake
  const view = viewAt(shot, beats, f, style);
  let shakeX = 0, shakeY = 0;
  for (const a of ev("stamp")) {
    const k = f - a.frame;
    if (k >= 3 && k < 12) { const amp = 7 * (1 - (k - 3) / 9); shakeX += (random(`sx${a.frame}${k}`) - 0.5) * 2 * amp; shakeY += (random(`sy${a.frame}${k}`) - 0.5) * 2 * amp; }
  }

  const wood = ds.wood || { dark: "#3B1E0E", mid: "#6E3A1A", light: "#9A5A2C", grain: 0.55 };
  const codeLow = style.code?.low || "#8EA6C2";
  const far = ds.far || "#2E170A";

  // --- the flat plane content (drawn twice for depth of field)
  const planeSvg = (key: string) => (
    <svg key={key} width={PW} height={PH} viewBox={`${-PW / 2} ${-PH / 2} ${PW} ${PH}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <WoodDefs wood={wood} />
      <Wood w={PW} h={PH} wood={wood} />
      {/* the far end of the desk fades into the room (the background colour), so the plane has no visible edge */}
      <defs><linearGradient id={`desk-far-${key}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={far} stopOpacity={1} /><stop offset="0.12" stopColor={far} stopOpacity={0.85} /><stop offset="0.3" stopColor={far} stopOpacity={0} />
      </linearGradient></defs>
      <rect x={-PW / 2} y={-PH / 2} width={PW} height={PH} fill={`url(#desk-far-${key})`} />
      {objs.map((o) => {
        const tr = `translate(${o.u} ${o.v}) rotate(${o.rot ?? 0})`;
        if (o.kind === "book") return <g key={o.id} transform={tr}><Book id={`${shot.id}-${o.id}-${key}`} w={o.w} h={o.h} text={o.text} hl={highlightsOn(o)} /></g>;
        if (o.kind === "cards") return <g key={o.id} transform={tr}><Cards id={o.id} w={o.w} h={o.h} text={o.text} /></g>;
        if (o.kind === "phone") return <g key={o.id} transform={tr}><PhoneFlat w={o.w} h={o.h}><PhoneScreen o={o} f={f} steps={ev("ui", o.id)} style={style} /></PhoneFlat></g>;
        return null;
      })}
      {/* stamps on books */}
      {objs.filter((o) => o.kind === "stamp").map((o) => {
        const ts = o.done ? -1e9 : first("stamp", o.id);
        if (f < ts) return null;
        const k = prog(f, ts, 5, easeOut);
        const book = byId[o.on];
        const pt = onBook(book, o.x, o.y);
        return <g key={o.id} transform={`translate(${pt.u} ${pt.v}) rotate(${(book.rot ?? 0) + (o.rot ?? -8)}) scale(${1.5 - 0.5 * k})`} opacity={Math.min(1, k * 1.5) * 0.92}>
          <Stamp text={o.text} sub={o.sub} color={o.color || "#4E6A8C"} w={o.w} h={o.h} />
        </g>;
      })}
      {/* highlighter shadows on the page (light from the top-left: the shadow falls down-right) */}
      {hls.map((o) => {
        const st = hlState(o);
        const sh = 26 + 120 * st.lift;
        return <g key={o.id} opacity={0.42 * (1 - 0.6 * st.lift)} filter="url(#desk-soft6)">
          <path d={`M ${st.tip.u + 4 + sh * 0.3} ${st.tip.v + 6 + sh * 0.4} l 330 -230 l 26 34 l -330 230 Z`} fill="#1B0E04" />
        </g>;
      })}
    </svg>
  );
  const plane = (key: string, blur: number, mask?: string) => (
    <div key={key} style={{ position: "absolute", left: -M, top: -M, width: 1080 + 2 * M, height: 1920 + 2 * M, filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined, WebkitMaskImage: mask, maskImage: mask }}>
      <div style={{ position: "absolute", left: M + 540 - PW / 2, top: M + CY - PH / 2, width: PW, height: PH, transformOrigin: "50% 50%",
        transform: `perspective(${persp}px) rotateX(${(tilt * 180) / Math.PI}deg)` }}>
        {planeSvg(key)}
      </div>
    </div>
  );
  const band = dof.band;
  const mask = `linear-gradient(to bottom, transparent ${M + Yf - band - 320}px, black ${M + Yf - band * 0.5}px, black ${M + Yf + band * 0.5}px, transparent ${M + Yf + band + 320}px)`;

  // --- upright props (screen space, each blurred by its distance from the focus)
  const upright = objs.filter((o) => ["note", "highlighter", "mug", "lamp"].includes(o.kind)).map((o) => {
    if (o.kind === "mug" || o.kind === "lamp") {
      const b = proj(o.u, o.v);
      const k = b.s * (o.scale ?? 1);
      return { key: o.id, depth: o.v, blur: blurAt(o.v), el: (
        <BigSvg>
          <g transform={`translate(${b.x} ${b.y}) scale(${k.toFixed(4)})${o.flip ? " scale(-1 1)" : ""}`}>
            {o.kind === "mug" ? <MugUpright r={o.r ?? 90} id={`${shot.id}-${o.id}`} color={o.color} /> : <Lamp id={`${shot.id}-${o.id}`} />}
          </g>
        </BigSvg>) };
    }
    if (o.kind === "note") {
      const b = proj(o.u, o.v);
      const S = (o.size ?? 340) * b.s * (o.scale ?? 1);
      return { key: o.id, depth: o.v, blur: blurAt(o.v), el: (
        <BigSvg>
          <g transform={`translate(${b.x} ${b.y - S / 2}) scale(${(S / (o.size ?? 340)).toFixed(4)}) rotate(${o.rot ?? 0})`}>
            <NoteOnStand id={`${shot.id}-${o.id}`} size={o.size ?? 340}>
              <NoteText o={o} f={f} writeAt={first("write", o.id)} circles={ev("circle", o.id)} />
            </NoteOnStand>
          </g>
        </BigSvg>) };
    }
    const st = hlState(o);
    const b = proj(st.tip.u, st.tip.v);
    const lx = st.lift * 150, ly = -st.lift * 230;
    return { key: o.id, depth: st.tip.v, blur: blurAt(st.tip.v), el: (
      <BigSvg>
        <g transform={`translate(${b.x + lx} ${b.y + ly}) scale(${(b.s * (o.scale ?? 1.25)).toFixed(4)})`}>
          <Highlighter id={`${shot.id}-${o.id}`} ang={(o.ang ?? -38) - 8 * st.lift} len={o.len ?? 440} />
        </g>
      </BigSvg>) };
  }).sort((a, b) => a.depth - b.depth);

  // --- rings (glow ring popping round a point: the highlighter tip or an object)
  const rings = ev("ring").map((a, i) => {
    const id = a.arg.split(":")[0], o = byId[id];
    if (!o) return null;
    const pt = o.kind === "highlighter" ? (() => { const st = hlState(o); return proj(st.tip.u, st.tip.v); })() : proj(o.u, o.v);
    const p = prog(f, a.frame, 10, easeBack), out = prog(f, a.frame + 26, 12, ease);
    if (p <= 0 || out >= 1) return null;
    const r = (o.kind === "highlighter" ? 56 : 120) * pt.s * (0.7 + 0.3 * p);
    return <g key={i} opacity={(1 - out) * Math.min(1, p * 1.4)}>
      <circle cx={pt.x} cy={pt.y} r={r} fill="none" stroke="#FFE9B8" strokeWidth={7} opacity={0.35} filter="url(#desk-ringglow)" />
      <circle cx={pt.x} cy={pt.y} r={r} fill="none" stroke="#FFF4D6" strokeWidth={4} />
    </g>;
  });

  // --- lamp light pool (moves with the world)
  const lamp = ds.lamp || { x: 230, y: 260, color: "#FFD9A0", strength: 0.55 };
  const lampAt = world.lamp ? proj(world.lamp[0], world.lamp[1]) : { x: lamp.x, y: lamp.y, s: 1 };
  const camT = `translate(540px, 960px) scale(${view.z}) translate(${-view.x + shakeX}px, ${-view.y + shakeY}px)`;

  return (
    <AbsoluteFill style={{ background: far, overflow: "hidden" }}>
      <AbsoluteFill style={{ transformOrigin: "0 0", transform: camT }}>
        {plane("blur", dof.maxBlur)}
        {plane("sharp", 0, mask)}
        <div style={{ position: "absolute", left: -M, top: -M, width: 1080 + 2 * M, height: 1920 + 2 * M, background: `radial-gradient(circle 1100px at ${M + lampAt.x}px ${M + lampAt.y}px, ${lamp.color} 0%, rgba(255,200,140,0.35) 35%, rgba(0,0,0,0) 70%)`, mixBlendMode: "soft-light", opacity: lamp.strength * 1.6 }} />
        <div style={{ position: "absolute", left: -M, top: -M, width: 1080 + 2 * M, height: 1920 + 2 * M, background: `radial-gradient(circle 700px at ${M + lampAt.x}px ${M + lampAt.y}px, rgba(255,226,170,0.32) 0%, rgba(0,0,0,0) 70%)`, mixBlendMode: "screen", opacity: lamp.strength }} />
        {upright.map((u) => (
          <div key={u.key} style={{ position: "absolute", left: -M, top: -M, width: 1080 + 2 * M, height: 1920 + 2 * M, filter: u.blur > 0.3 ? `blur(${u.blur.toFixed(1)}px)` : undefined }}>
            <div style={{ position: "absolute", left: M, top: M, width: 0, height: 0, overflow: "visible" }}>{u.el}</div>
          </div>
        ))}
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <defs><filter id="desk-ringglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" /></filter></defs>
          {rings}
        </svg>
      </AbsoluteFill>
      {/* lens: warm bloom from the lamp side, darker corners */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 120% 80% at 20% 0%, rgba(255,210,150,0.10) 0%, rgba(0,0,0,0) 60%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 70% at 50% 48%, rgba(0,0,0,0) 50%, rgba(10,4,0,0.62) 100%)" }} />
    </AbsoluteFill>
  );
};

// What is written on the sticky note (its own 340 x 340 units, centred): lines of { text, font: "serif" | "hand" |
// "marker", size, y, color }, written on one by one from `write` (or there from the start), plus marker rings.
const NoteText: React.FC<{ o: any; f: number; writeAt: number; circles: { frame: number; arg: string }[] }> = ({ o, f, writeAt, circles }) => {
  const lines: any[] = o.lines || [];
  const t0 = writeAt < 1e8 ? writeAt : -1e9;
  return (
    <g>
      {lines.map((l, i) => {
        const p = prog(f, t0 + i * 6, 10, ease);
        const fam = l.font === "serif" ? SERIF : HAND;
        const W = 300;
        const cid = `${o.id}-nl${i}`;
        return (
          <g key={i}>
            <defs><clipPath id={cid}><rect x={-160} y={l.y - (l.size ?? 30)} width={(W + 20) * p} height={(l.size ?? 30) * 1.5} /></clipPath></defs>
            <text x={l.x ?? -140} y={l.y} fontFamily={fam} fontWeight={l.font === "marker" ? 700 : l.weight ?? 500} fontSize={l.size ?? 30} fill={l.color || "#2A2620"}
              clipPath={`url(#${cid})`} textAnchor={l.anchor || "start"} letterSpacing={l.font === "serif" ? "0.01em" : undefined}>{l.text}</text>
          </g>
        );
      })}
      {circles.map((c, k) => {
        const i = Number(c.arg.split(":")[1] ?? 0), l = lines[i];
        if (!l) return null;
        const w = (l.w ?? 260), h = (l.size ?? 30) * 1.25, cx = (l.x ?? -140) + w / 2, cy = l.y - (l.size ?? 30) * 0.32;
        const p = prog(f, c.frame, 12, ease);
        return <ellipse key={k} cx={cx} cy={cy} rx={w / 2 + 14} ry={h / 2 + 8} fill="none" stroke={l.ring || "#C4372E"} strokeWidth={4.5}
          pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} transform={`rotate(-4 ${cx} ${cy})`} strokeLinecap="round" />;
      })}
    </g>
  );
};

// The phone's live screen (app UI in its own units, centred on the phone): step 0 the app's home, then the steps named
// by ui:<id>:<n> beats: 1 the notes card, 2 the notes turn into a short reel (the card becomes a playing vertical
// video: progress bar, a chalk bar chart growing, a caption, side icons), 3 the quiz card slides up, 4 the right
// answer is picked with a gold check. (Unspool: notes -> reels -> quizzes.)
export const PhoneScreen: React.FC<{ o: any; f: number; steps: { frame: number; arg: string }[]; style: any }> = ({ o, f, steps, style }) => {
  const w = o.w - 28, h = o.h - 28;
  const stepAt = (n: number) => steps.find((s) => Number(s.arg.split(":")[1]) === n)?.frame ?? (o.step >= n ? -1e9 : 1e9);
  const s1 = prog(f, stepAt(1), 10, easeOut), s2 = prog(f, stepAt(2), 14, ease), s3 = prog(f, stepAt(3), 12, easeOut), s4 = prog(f, stepAt(4), 10, easeOut);
  const gold = style.code?.high || "#F2B544", blue = style.code?.low || "#8EA6C2";
  const x0 = -w / 2 + 34;
  const notes: string[] = o.notes || [];
  const q = o.quiz || { q: "", options: [], correct: 0 };
  const r = o.reel || {};
  // the reel: the notes card grows into a tall video card
  const cardTop = -h / 2 + 180, cardH0 = 300, cardH1 = h - 230;
  // o.snap (brand/ads/README.md rule 4, "snap a page -> reels"): step 1 is the phone's camera on a handwritten page
  // (viewfinder corners, a shutter button, the shutter flash), and the photo then turns into the reel
  const snap = !!o.snap;
  const cardH = snap ? cardH1 : cardH0 + (cardH1 - cardH0) * s2;
  const t2 = f - stepAt(2);
  const play = Math.max(0, Math.min(1, (t2 - 8) / 40));
  const bar = (k: number) => Math.max(0, Math.min(1, (t2 - 12 - k * 6) / 14));
  return (
    <g>
      <text x={x0} y={-h / 2 + 110} fontFamily="Inter, sans-serif" fontWeight={800} fontSize={34} fill="#FFFFFF">{o.app || "Unspool"}</text>
      <text x={x0} y={-h / 2 + 146} fontFamily="Inter, sans-serif" fontWeight={500} fontSize={20} fill="#8C97B3">{o.subtitle || ""}</text>
      {/* the address, in the header for the whole brand shot and never under a card (owner 2026-12-13: "it should say unspool.cc on the phone") */}
      {o.url !== false && <text x={w / 2 - 34} y={-h / 2 + 110} textAnchor="end" fontFamily="Inter, sans-serif" fontWeight={800} fontSize={24} fill="#C6F135">{o.url || "unspool.cc"}</text>}
      {/* notes card -> reel card; gone within the first third of the quiz card's slide, so nothing of it ghosts through */}
      <g opacity={Math.max(0, 1 - s3 * 3)} transform={`translate(0 ${(1 - s1) * 30 - s3 * 40})`}>
        <rect x={-w / 2 + 22} y={cardTop} width={w - 44} height={cardH} rx={22} fill={s2 > 0 ? "#1A1D22" : "#161B2B"} stroke="#2A3350" strokeWidth={2} opacity={0.4 + 0.6 * s1} />
        {snap && s1 > 0 && (() => {
          const fl = f - stepAt(1) - 12;
          const flash = fl >= 0 && fl < 8 ? 1 - fl / 8 : 0;
          const taken = prog(f, stepAt(1) + 12, 10, easeOut);
          const px = -w / 2 + 46, py = cardTop + 34, pw = w - 92, ph = cardH1 - 150;
          return <g opacity={Math.max(0, 1 - s2 * 2.5)}>
            <g transform={`rotate(${-3 + 2 * taken} ${px + pw / 2} ${py + ph / 2})`}>
              <rect x={px} y={py} width={pw} height={ph} rx={4} fill="#F3EEDF" />
              {[...Array(Math.floor(ph / 26))].map((_, k) => <line key={k} x1={px} x2={px + pw} y1={py + 40 + k * 26} y2={py + 40 + k * 26} stroke="#9DB6D8" strokeWidth={1.2} />)}
              <line x1={px + 34} x2={px + 34} y1={py} y2={py + ph} stroke="#E08A8A" strokeWidth={1.4} />
              {notes.map((n, i) => <text key={i} x={px + 44} y={py + 62 + i * 52} fontFamily="Caveat, cursive" fontWeight={700} fontSize={26} fill="#24366B">{n}</text>)}
              {/* o.sketch "server" (what-happens-to-a-new-server): a hand sketch of a server box, a brick firewall and
                  a key, the open port circled */}
              {o.sketch === "server" && <g transform={`translate(${px + 40} ${py + 236})`} stroke="#24366B" strokeWidth={1.6} fill="none">
                <rect x={0} y={20} width={120} height={46} rx={4} /><line x1={8} y1={34} x2={60} y2={34} /><line x1={8} y1={44} x2={60} y2={44} />
                {[0, 1, 2].map((k) => <rect key={k} x={72 + k * 15} y={42} width={11} height={11} />)}
                {[0, 1, 2, 3].map((j) => [0, 1].map((i) => <rect key={`${i}-${j}`} x={150 + i * 24 + (j % 2) * 12} y={-6 + j * 22} width={24} height={22} />))}
                <ellipse cx={78} cy={48} rx={16} ry={14} stroke="#B3362E" strokeWidth={2.2} />
                <circle cx={22} cy={104} r={10} /><line x1={32} y1={104} x2={80} y2={104} /><line x1={70} y1={104} x2={70} y2={114} /><line x1={60} y1={104} x2={60} y2={112} />
              </g>}
              {/* o.sketch "usb" (why-usb-3-ports-are-blue): a hand sketch of a USB-A port face on, the front row of five
                  pins circled, an arrow to "5 Gb/s" */}
              {o.sketch === "usb" && <g transform={`translate(${px + 40} ${py + 236})`} stroke="#24366B" strokeWidth={1.6} fill="none">
                <rect x={0} y={10} width={150} height={64} rx={5} /><rect x={14} y={20} width={122} height={22} rx={2} />
                {[0, 1, 2, 3].map((k) => <line key={`a${k}`} x1={40 + k * 24} x2={40 + k * 24} y1={46} y2={58} />)}
                {[0, 1, 2, 3, 4].map((k) => <rect key={`b${k}`} x={28 + k * 22} y={42} width={10} height={6} />)}
                <ellipse cx={72} cy={45} rx={62} ry={12} stroke="#B3362E" strokeWidth={2.2} />
                <path d="M 150 40 Q 180 30 196 10" /><path d="M 188 8 L 197 9 L 196 18" />
              </g>}
              {/* a small hand sketch: a grid of crossings with a finger's dip circled */}
              {o.sketch !== "server" && o.sketch !== "usb" && <g transform={`translate(${px + 60} ${py + 230})`} stroke="#24366B" strokeWidth={1.6} fill="none">
                {[0, 1, 2, 3, 4].map((k) => <line key={`h${k}`} x1={0} x2={170} y1={k * 30} y2={k * 30 + (k % 2) * 2} />)}
                {[0, 1, 2, 3, 4, 5].map((k) => <line key={`v${k}`} y1={-6} y2={126} x1={k * 34} x2={k * 34 + 2} />)}
                <ellipse cx={86} cy={60} rx={30} ry={24} stroke="#B3362E" strokeWidth={2.2} />
              </g>}
            </g>
            {/* viewfinder corners and the shutter button */}
            {[[px - 14, py - 14, 1, 1], [px + pw + 14, py - 14, -1, 1], [px - 14, py + ph + 14, 1, -1], [px + pw + 14, py + ph + 14, -1, -1]].map(([x, y, dx, dy], k) =>
              <path key={k} d={`M ${x} ${y + dy * 34} L ${x} ${y} L ${x + dx * 34} ${y}`} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={1 - taken * 0.7} />)}
            <circle cx={0} cy={cardTop + cardH1 - 62} r={30} fill="none" stroke="#fff" strokeWidth={5} opacity={1 - taken * 0.7} />
            <circle cx={0} cy={cardTop + cardH1 - 62} r={22 - 4 * flash} fill="#fff" opacity={1 - taken * 0.7} />
            {flash > 0 && <rect x={-w / 2 + 22} y={cardTop} width={w - 44} height={cardH1} rx={22} fill="#fff" opacity={flash * 0.9} />}
          </g>;
        })()}
        {!snap && notes.map((n, i) => {
          const p = prog(f, stepAt(1) + 3 + i * 4, 8, easeOut);
          return <g key={i} opacity={p * Math.max(0, 1 - s2 * 2.5)}><circle cx={x0 + 8} cy={-h / 2 + 232 + i * 56} r={5} fill="#8C97B3" />
            <text x={x0 + 26} y={-h / 2 + 240 + i * 56} fontFamily="Inter, sans-serif" fontWeight={500} fontSize={21} fill="#D9DEEA">{n}</text></g>;
        })}
        {s2 > 0 && (
          // the notes are gone before the reel fades in, so the two never sit on top of each other
          <g opacity={Math.max(0, (s2 - 0.4) / 0.6)}>
            <text x={x0} y={cardTop + 40} fontFamily="Inter, sans-serif" fontWeight={700} fontSize={17} letterSpacing="0.14em" fill={gold}>{r.label || "REEL · 0:24"}</text>
            {/* progress as a hairline along the bottom edge, as short-video players draw it (refs.md: vertical video) */}
            <rect x={-w / 2 + 36} y={cardTop + cardH1 - 16} width={w - 72} height={4} rx={2} fill="#3A3F48" />
            <rect x={-w / 2 + 36} y={cardTop + cardH1 - 16} width={(w - 72) * play} height={4} rx={2} fill="#F4F1EA" />
            {/* reel.art "board": a mini version of the video's own board shot playing in the reel, slowly pushing in,
                with a caption bar (round 9: the phone was blank while "turns your notes into reels" played) */}
            {r.art === "board" && (() => {
              const z = 1 + 0.25 * play, vw = 420 / z, vh = 470 / z, cx = 560, cy = 760;
              return <g>
                <svg x={-w / 2 + 24} y={cardTop + 56} width={w - 48} height={cardH1 - 130} viewBox={`${cx - vw / 2} ${cy - vh / 2} ${vw} ${vh}`} preserveAspectRatio="xMidYMid slice"><BoardArt t={f} lift={1} /></svg>
                <rect x={-w / 2 + 24} y={cardTop + cardH1 - 120} width={w - 48} height={64} fill="#000" opacity={0.75} />
              </g>;
            })()}
            {/* reel.art "touch" (how-touchscreens-work): a small grid of crossings whose readings dip under a fingertip */}
            {r.art === "touch" && (() => {
              const gx = -w / 2 + 60, gy = cardTop + 90, n = 6, m = 8, pitch = (w - 120) / (n - 1);
              const fx = gx + pitch * (2.4 + 0.8 * Math.sin(t2 / 22)), fy = gy + pitch * (3.6 + 0.6 * Math.cos(t2 / 26));
              return <g>
                {[...Array(m)].map((_, j) => <line key={`r${j}`} x1={gx - 16} x2={gx + pitch * (n - 1) + 16} y1={gy + j * pitch} y2={gy + j * pitch} stroke="#3FE0C8" strokeWidth={2} opacity={0.5} />)}
                {[...Array(n)].map((_, i) => <line key={`c${i}`} y1={gy - 16} y2={gy + pitch * (m - 1) + 16} x1={gx + i * pitch} x2={gx + i * pitch} stroke="#7AA7FF" strokeWidth={2} opacity={0.45} />)}
                {[...Array(m)].map((_, j) => [...Array(n)].map((__, i) => {
                  const x = gx + i * pitch, y = gy + j * pitch, d = Math.exp(-((x - fx) ** 2 + (y - fy) ** 2) / (2 * (pitch * 0.7) ** 2));
                  return <g key={`${i}-${j}`}><circle cx={x} cy={y} r={4 + 9 * d * play} fill={d * play > 0.2 ? "#A874FF" : "#3FE0C8"} opacity={0.8} />
                    <text x={x + 7} y={y - 7} fontSize={13} fontFamily="'DejaVu Sans Mono', monospace" fill="#E9EEF6" opacity={0.75}>{Math.round(100 - 38 * d * play)}</text></g>;
                }))}
                <ellipse cx={fx} cy={fy + 20} rx={34} ry={44} fill="#F2B79C" opacity={0.85 * play} />
                <ellipse cx={fx} cy={fy + 6} rx={18} ry={22} fill="#F8DCD2" opacity={0.8 * play} />
              </g>;
            })()}
            {/* reel.art "server" (what-happens-to-a-new-server): a small server behind a brick firewall; packets fly in
                from the right and bounce off the wall, one gets through the open port */}
            {r.art === "server" && (() => {
              const sx = -w / 2 + 60, sy = cardTop + 200, wx = sx + 190;
              return <g>
                <rect x={sx} y={sy} width={150} height={70} rx={8} fill="#2B3038" stroke="#5A626E" strokeWidth={2} />
                {[0, 1, 2, 3].map((k) => <rect key={k} x={sx + 14 + k * 30} y={sy + 40} width={20} height={18} rx={3} fill="#0B0D10" stroke={k === 0 ? "#C6F135" : "#59606B"} strokeWidth={2} />)}
                <circle cx={sx + 132} cy={sy + 16} r={5} fill="#34D399" opacity={0.5 + 0.5 * Math.sin(t2 / 3)} />
                {[...Array(6)].map((_, j) => [...Array(2)].map((__, i) => <rect key={`${i}-${j}`} x={wx + i * 30 + (j % 2) * 15} y={sy - 70 + j * 34} width={30} height={34} fill="#8A3B2E" stroke="#3A1A14" strokeWidth={2} opacity={0.9} />))}
                {[0, 1, 2, 3, 4].map((k) => {
                  const ph = ((t2 * 2.2 + k * 23) % 100) / 100, y = sy - 40 + k * 32;
                  const x = wx + 220 - ph * 160;
                  return <circle key={k} cx={Math.max(wx + 72, x)} cy={y} r={7} fill={x < wx + 80 ? "#F87171" : "#FFB238"} opacity={play} />;
                })}
              </g>;
            })()}
            {/* reel.art "usb" (why-usb-3-ports-are-blue): a blue USB 3.0 port face on; its five front blades light
                one by one, then data dots run in both directions */}
            {r.art === "usb" && (() => {
              const cx = 0, cy = cardTop + 250, pw = w - 140;
              return <g>
                <rect x={cx - pw / 2 - 14} y={cy - 70} width={pw + 28} height={140} rx={12} fill="#A9B0B8" />
                <rect x={cx - pw / 2} y={cy - 56} width={pw} height={112} rx={8} fill="#08090B" stroke="#C6CBD2" strokeWidth={4} />
                <rect x={cx - pw / 2 + 24} y={cy - 40} width={pw - 48} height={40} rx={3} fill="#005EB8" />
                {[0, 1, 2, 3, 4].map((k) => {
                  const on = clamp(play * 6 - k * 0.6);
                  return <g key={k}><rect x={cx - 100 + k * 50 - 9} y={cy} width={18} height={14} fill="#E7C063" />
                    <rect x={cx - 100 + k * 50 - 14} y={cy - 4} width={28} height={22} rx={6} fill="#7CC4FF" opacity={0.7 * on} /></g>;
                })}
                {[0, 1, 2].map((k) => { const u = ((t2 * 1.4 + k * 33) % 100) / 100; return <g key={k} opacity={clamp(play * 3 - 1.5)}>
                  <circle cx={cx - pw / 2 + u * pw} cy={cy + 44} r={7} fill="#FF9F43" /><circle cx={cx + pw / 2 - u * pw} cy={cy + 30} r={7} fill="#B38CFF" /></g>; })}
              </g>;
            })()}
            {/* a tiny chalk chart playing in the reel */}
            {r.art !== "board" && r.art !== "touch" && r.art !== "server" && r.art !== "usb" && <>
            <line x1={x0 + 10} y1={cardTop + 330} x2={x0 + w - 150} y2={cardTop + 330} stroke="#EEF0F2" strokeWidth={3} strokeLinecap="round" opacity={0.85} />
            {/* reel.bars [{label, value, h (px, max ~170), code: "high" | "low"}] (default: the study-reel chart) */}
            {(r.bars || [{ label: "TEST", value: "56%", h: 170, code: "high" }, { label: "REREAD", value: "42%", h: 128, code: "low" }]).map((bb: any, k: number) => {
              const hgt = (bb.h ?? 150) * bar(k), col = bb.code === "low" ? blue : gold;
              return <g key={k}>
                <rect x={x0 + 40 + k * 110} y={cardTop + 330 - hgt} width={70} height={hgt} fill={col} opacity={0.75} />
                <text x={x0 + 75 + k * 110} y={cardTop + 360} textAnchor="middle" fontFamily="'Patrick Hand', cursive" fontSize={20} fill={col}>{bb.label}</text>
                <text x={x0 + 75 + k * 110} y={cardTop + 320 - hgt} textAnchor="middle" fontFamily="'Patrick Hand', cursive" fontSize={22} fill="#EEF0F2" opacity={bar(k)}>{bb.value}</text>
              </g>;
            })}
            </>}
            <text x={x0} y={cardTop + cardH1 - 44} fontFamily="Inter, sans-serif" fontWeight={700} fontSize={22} fill="#FFFFFF" opacity={r.art === "board" || r.art === "touch" || r.art === "server" || r.art === "usb" || play > 0.3 ? 1 : 0}>{r.caption || "Testing beats rereading"}</text>
            {/* the action rail on the right, from about 40% down, caption bottom-left */}
            {[0, 1, 2].map((k) => <circle key={k} cx={w / 2 - 58} cy={cardTop + cardH1 * 0.42 + k * 58} r={17} fill="none" stroke="#D9DEEA" strokeWidth={3} opacity={0.8} />)}
          </g>
        )}
      </g>
      {/* quiz card */}
      {/* the card is opaque as soon as it starts to slide, so no earlier text bleeds through it */}
      <g opacity={Math.min(1, s3 * 3)} transform={`translate(0 ${(1 - s3) * 60})`}>
        <rect x={-w / 2 + 22} y={-h / 2 + 180} width={w - 44} height={h - 230} rx={22} fill="#161B2B" stroke="#2A3350" strokeWidth={2} />
        <text x={x0} y={-h / 2 + 230} fontFamily="Inter, sans-serif" fontWeight={700} fontSize={18} letterSpacing="0.14em" fill={gold}>{(o.quizLabel || "QUIZ · 1 OF 5")}</text>
        {/* segmented progress under the label, the common quiz-app pattern (refs.md: quiz screens) */}
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={x0 + i * ((w - 92) / 5)} y={-h / 2 + 242} width={(w - 92) / 5 - 6} height={5} rx={2.5} fill={i === 0 ? gold : "#2E3754"} />
        ))}
        {(q.lines || [q.q]).map((ln: string, i: number) => (
          <text key={i} x={x0} y={-h / 2 + 284 + i * 32} fontFamily="Inter, sans-serif" fontWeight={700} fontSize={26} fill="#FFFFFF">{ln}</text>
        ))}
        {q.options.map((op: string, i: number) => {
          const y = -h / 2 + 360 + i * 74;
          const pick = i === q.correct ? s4 : 0;
          // once the answer is picked the other options fade back, so the right one reads at a glance
          return <g key={i} opacity={i === q.correct ? 1 : 1 - 0.55 * s4}>
            <rect x={x0 - 8} y={y} width={w - 76} height={58} rx={16} fill={pick ? "rgba(242,181,68,0.18)" : "#0F1320"} stroke={pick ? gold : "#2E3754"} strokeWidth={2.5} />
            <text x={x0 + 14} y={y + 37} fontFamily="Inter, sans-serif" fontWeight={600} fontSize={23} fill="#E6EAF3">{op}</text>
            {pick > 0 && <path d={`M ${w / 2 - 92} ${y + 30} l 9 9 l 17 -19`} fill="none" stroke={gold} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - pick} />}
          </g>;
        })}
        {o.quizWhy && <text x={x0} y={-h / 2 + 620} opacity={s4} fontFamily="Inter, sans-serif" fontWeight={500} fontSize={19} fill="#AEB6CC">{o.quizWhy}</text>}
      </g>
    </g>
  );
};
