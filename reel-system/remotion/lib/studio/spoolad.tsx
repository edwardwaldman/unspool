import React from "react";
import { Img, continueRender, delayRender, staticFile } from "remotion";

// The Spool explainer ad (output/forty-pages, 2026-12-14): one full-frame stage on the reel clock. It alternates bright
// white explainer scenes, the brand's forest green with the real Unspool app on a phone (frames captured from the real
// player, output/<slug>/assets/ui), and dark real-3D desk beats (frames from pipeline/render3d.mjs in 3d/). It draws
// its own kinetic captions: 1-4 words at a time at the top, each word popping in on its spoken frame, the group's key
// word in a lime box with forest ink. Spool is drawn by the shared Mascot (style mascot.thread = lime).
// Data: shots[*].props.ad from make-shots.py: cues {name: s}, scenes [{t0, kind, name}], caps [{t0, t1, words}], end.

const FOREST = "#0f1d18", SURFACE = "#152820", LINE = "#24402f", INK = "#e9f0e4", MUTED = "#8ea595", LIME = "#d3f05a";
const PAPER = "#fbfaf6", DARKINK = "#10201a";
const HEAD = "Unb, Inter, sans-serif", UI = "Ins, Inter, sans-serif";

// fonts (brand: Unbounded 700 headlines, Instrument Sans UI), loaded once before the first frame
let fontsReady = false;
if (typeof window !== "undefined" && typeof FontFace !== "undefined") {
  const h = delayRender("spoolad fonts");
  Promise.all([
    new FontFace("Unb", `url(${staticFile("Unbounded-700.ttf")})`, { weight: "700" }).load(),
    new FontFace("Ins", `url(${staticFile("InstrumentSans-600.ttf")})`, { weight: "600" }).load(),
  ]).then((fs) => { fs.forEach((f) => (document as any).fonts.add(f)); fontsReady = true; continueRender(h); })
    .catch(() => continueRender(h));
}

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const out3 = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x: number) => { x = clamp(x); const k = 1.56; return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); };
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
const P = (T: number, t0: number, d: number) => clamp((T - t0) / d);
const abs = (x: number, y: number, w: number, h: number, s: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", left: x, top: y, width: w, height: h, ...s });

type Ad = { cues: Record<string, number>; scenes: { t0: number; kind: string; name: string }[]; caps: { t0: number; t1: number; words: { s: string; t: number; key: boolean }[] }[]; end: number };

// ------------------------------------------------------------------ the real app, captured (4 fps, cross-faded)
const seq = (dir: string, i: number, n: number) => staticFile(`ui/${dir}/${String(clamp(Math.floor(i), 0, n - 1)).padStart(4, "0")}.jpg`);
const Rec: React.FC<{ dir: string; at: number; n?: number }> = ({ dir, at, n = 140 }) => {
  const i = Math.max(0, at), f = i - Math.floor(i);
  return (<>
    <div style={abs(0, 0, 600, 1298, { background: "#0b0f0d" })} />
    <Img src={seq(dir, i, n)} style={abs(0, 84, 600, 1298) } />
    {f > 0.02 && <Img src={seq(dir, i + 1, n)} style={abs(0, 84, 600, 1298, { opacity: f })} />}
    <StatusBar />
  </>);
};

const StatusBar: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div style={abs(0, 0, 600, 84, { color: dark ? "#111" : "#fff", fontFamily: UI, fontSize: 26 })}>
    <div style={abs(62, 34, 120, 30)}>9:41</div>
    <div style={abs(452, 38, 120, 24, { display: "flex", gap: 8, alignItems: "flex-end" })}>
      {[8, 12, 16, 20].map((h) => <span key={h} style={{ width: 5, height: h, borderRadius: 2, background: "currentColor" }} />)}
      <span style={{ width: 40, height: 20, borderRadius: 6, border: "2px solid currentColor", marginLeft: 8, position: "relative", boxSizing: "border-box" }}><span style={{ position: "absolute", left: 2, top: 2, width: 26, height: 12, borderRadius: 3, background: "currentColor" }} /></span>
    </div>
  </div>
);

// ------------------------------------------------------------------ a realistic phone (screen is 600 x 1298 inside, scaled)
const Phone: React.FC<{ x: number; y: number; w: number; rot?: number; light?: boolean; children: React.ReactNode }> = ({ x, y, w, rot = 0, light, children }) => {
  const s = w / 640, H = 1360;
  return (
    <div style={abs(x - w / 2, y, 640, H, { transform: `scale(${s}) rotate(${rot}deg)`, transformOrigin: "0 0" })}>
      {/* contact + cast shadow */}
      <div style={abs(40, 70, 560, H - 40, { borderRadius: 96, background: "rgba(0,0,0,0.55)", filter: `blur(${light ? 46 : 60}px)`, transform: "translate(18px, 34px)", opacity: light ? 0.45 : 0.9 })} />
      {/* titanium frame with a polished edge */}
      <div style={abs(0, 0, 640, H, { borderRadius: 100, background: "linear-gradient(135deg,#8b9096 0%,#3c4046 18%,#6c7178 40%,#2a2d31 62%,#8e939a 84%,#4a4e54 100%)" })} />
      <div style={abs(5, 5, 630, H - 10, { borderRadius: 96, background: "#08090a", boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.10)" })} />
      {/* side buttons */}
      <div style={abs(-6, 250, 8, 70, { borderRadius: 4, background: "#5d6168" })} />
      <div style={abs(-6, 350, 8, 120, { borderRadius: 4, background: "#5d6168" })} />
      <div style={abs(638, 330, 8, 170, { borderRadius: 4, background: "#5d6168" })} />
      {/* screen */}
      <div style={abs(20, 31, 600, 1298, { borderRadius: 82, overflow: "hidden", background: "#000" })}>
        {children}
        {/* glass: a soft diagonal sheen */}
        <div style={abs(0, 0, 600, 1298, { background: "linear-gradient(115deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.0) 34%, rgba(255,255,255,0.0) 70%, rgba(255,255,255,0.05) 100%)" })} />
      </div>
      {/* dynamic island */}
      <div style={abs(250, 52, 140, 40, { borderRadius: 20, background: "#000" })}><div style={abs(100, 12, 16, 16, { borderRadius: 8, background: "#0d1420", boxShadow: "inset 0 0 4px #2a3a5a" })} /></div>
    </div>
  );
};

// a fingertip (made-up, generic) that taps or swipes on the screen; x, y in screen px
const Finger: React.FC<{ x: number; y: number; press: number; ring?: number }> = ({ x, y, press, ring = 0 }) => (<>
  {ring > 0 && ring < 1 && <div style={abs(x - 40 - 60 * ring, y - 40 - 60 * ring, 80 + 120 * ring, 80 + 120 * ring, { borderRadius: "50%", border: `5px solid ${LIME}`, opacity: 1 - ring })} />}
  <div style={abs(x - 56, y - 30, 130, 330, { borderRadius: "65px 65px 40px 40px", background: "linear-gradient(90deg,#c98d6c,#e7b394 40%,#d79e7e 75%,#b97c5c)", transform: `rotate(-14deg) scale(${1 - 0.05 * press})`, transformOrigin: "50% 0", boxShadow: "0 30px 40px rgba(0,0,0,0.35)", opacity: 0.97 })}>
    <div style={abs(30, 16, 70, 80, { borderRadius: "34px 34px 26px 26px", background: "linear-gradient(180deg,#f6d8c8,#e9bba3)", opacity: 0.9 })} />
  </div>
</>);

// ------------------------------------------------------------------ screens drawn for moments the capture can't show
const HomeShot: React.FC = () => (<>
  <div style={abs(0, 0, 600, 1298, { background: "#101b17" })} />
  <Img src={staticFile("ui/home.png")} style={abs(0, 84, 600, 1298)} /><StatusBar />
</>);
const Viewfinder: React.FC<{ T: number; t0: number }> = ({ T, t0 }) => {
  const k = out3(P(T, t0, 0.5));
  return (
    <div style={abs(0, 0, 600, 1298, { background: "#111" })}>
      {/* the printed page under the camera, slightly tilted, with desk wood round it */}
      <div style={abs(0, 0, 600, 1298, { background: "radial-gradient(ellipse at 50% 40%, #6b4a32 0%, #3b281b 70%, #24180f 100%)" })} />
      <div style={abs(70, 230, 460, 610, { background: PAPER, transform: `rotate(${mix(-6, -3, k)}deg) scale(${mix(1.15, 1, k)})`, boxShadow: "0 20px 40px rgba(0,0,0,0.5)", padding: 34, boxSizing: "border-box", fontFamily: UI })}>
        <div style={{ fontSize: 14, letterSpacing: "0.14em", color: "#6a7a72" }}>STATISTICS · CHAPTER 5</div>
        <div style={{ fontFamily: HEAD, fontSize: 30, color: DARKINK, margin: "10px 0 16px" }}>Sampling</div>
        {[96, 88, 93, 70, 95, 84, 91, 60, 94, 86, 90, 74, 92, 81, 67].map((w, i) => <div key={i} style={{ height: 9, margin: "13px 0", borderRadius: 4, background: "#c9cec7", width: `${w}%` }} />)}
      </div>
      {/* viewfinder corners */}
      {[[60, 210, 0], [540, 210, 90], [540, 870, 180], [60, 870, 270]].map(([x, y, r], i) => (
        <div key={i} style={abs(x - 2, y - 2, 64, 64, { borderTop: `6px solid ${LIME}`, borderLeft: `6px solid ${LIME}`, transform: `rotate(${r}deg)`, transformOrigin: "2px 2px" })} />
      ))}
      <div style={abs(0, 120, 600, 40, { textAlign: "center", color: "#fff", fontFamily: UI, fontSize: 24, letterSpacing: "0.12em" })}>SNAP A PAGE</div>
      {/* shutter */}
      <div style={abs(0, 1040, 600, 220, { background: "rgba(0,0,0,0.65)" })} />
      <div style={abs(250, 1080, 100, 100, { borderRadius: 50, border: "6px solid #fff", boxSizing: "border-box" })}><div style={abs(8, 8, 72, 72, { borderRadius: 36, background: "#fff" })} /></div>
    </div>
  );
};

// ------------------------------------------------------------------ white scene: the 40-page document
const DOC_LINES = [
  "A population is every person or thing", "you want to learn about. A sample is", "the part you actually measure. Because",
  "measuring everyone is rarely possible,", "we use a sample to estimate a value", "for the whole population. A number", "that describes a sample is a statistic;",
  "the matching number for the population", "is a parameter. Random sampling gives", "every member the same chance of being", "chosen, which keeps the estimate fair.",
  "Bias enters when some members are more", "likely to be picked than others, as in", "convenience or voluntary-response", "samples. Stratified sampling splits",
  "the population into groups first, then", "samples within each group. Cluster",
];
const DocScene: React.FC<{ T: number; c: Record<string, number> }> = ({ T, c }) => {
  const enter = back(P(T, c.honest - 0.05, 0.45));
  const skim = P(T, c.skim - 0.05, Math.max(0.4, c.highlight - c.skim));
  const scroll = ease(skim) * 1;
  const page = Math.round(mix(1, 38, ease(skim)));
  const hl = P(T, c.highlight, 0.9);
  const forget = ease(P(T, c.forget, 0.8));
  const y0 = 540;
  return (
    <div style={abs(0, 0, 1080, 1920, { background: "#ffffff" })}>
      {/* faint dot grid so the white has depth */}
      <div style={abs(0, 0, 1080, 1920, { backgroundImage: "radial-gradient(#dfe6dd 2px, transparent 2px)", backgroundSize: "44px 44px", opacity: 0.8 })} />
      <div style={abs(170, y0, 740, 900, { transform: `translateY(${(1 - enter) * 260}px) rotate(${mix(4, -2, enter)}deg)`, opacity: clamp(enter * 2) })}>
        {/* stacked pages behind: it is a long read */}
        {[4, 3, 2, 1].map((k) => <div key={k} style={abs(k * 7, k * 7, 740, 900, { background: "#f1efe8", border: "1px solid #e1ded4", borderRadius: 8 })} />)}
        <div style={abs(0, 0, 740, 900, { background: PAPER, borderRadius: 8, boxShadow: "0 30px 70px rgba(15,29,24,0.18), 0 2px 6px rgba(15,29,24,0.08)", overflow: "hidden", fontFamily: UI })}>
          <div style={abs(44, 40, 500, 24, { fontSize: 17, letterSpacing: "0.14em", color: "#6a7a72" })}>STATISTICS · CHAPTER 5</div>
          <div style={abs(44, 74, 600, 60, { fontFamily: HEAD, fontSize: 44, color: DARKINK })}>Sampling</div>
          {/* page counter: flies through on "skim" */}
          <div style={abs(520, 36, 180, 48, { borderRadius: 24, background: skim > 0 && skim < 1 ? DARKINK : "#eef1ea", color: skim > 0 && skim < 1 ? LIME : "#4c5d55", fontSize: 22, display: "flex", alignItems: "center", justifyContent: "center", fontVariantNumeric: "tabular-nums" })}>page {page} / 40</div>
          <div style={abs(44, 160, 652, 720, { overflow: "hidden" })}>
            <div style={{ transform: `translateY(${-scroll * 1400}px)`, filter: skim > 0.05 && skim < 0.95 ? `blur(${3 * Math.sin(skim * Math.PI)}px)` : "none" }}>
              {[0, 1, 2, 3].flatMap((rep) => DOC_LINES.map((l, i) => {
                const n = rep * DOC_LINES.length + i;
                // highlighter: line by line on "highlight", most of the page goes yellow
                const lineHl = clamp((hl * 14 - (n - 34 * scroll)) / 1.2);
                const gone = forget * clamp(0.4 + ((n * 37) % 11) / 11);
                return (
                  <div key={n} style={{ position: "relative", fontSize: 25, lineHeight: "41px", color: "#26322d", whiteSpace: "nowrap", opacity: 1 - gone, transform: `translate(${gone * (((n * 53) % 7) - 3) * 14}px, ${-gone * 40}px)`, filter: gone > 0.05 ? `blur(${gone * 6}px)` : "none" }}>
                    {n >= 34 && n < 34 + 15 && lineHl > 0 && <span style={{ position: "absolute", left: -6, top: 6, height: 31, width: `${lineHl * 102}%`, background: "rgba(246,231,62,0.75)", borderRadius: 4, mixBlendMode: "multiply" }} />}
                    <span style={{ position: "relative" }}>{l}</span>
                  </div>
                );
              }))}
            </div>
          </div>
        </div>
        {/* the highlighter itself, riding the current line */}
        {hl > 0 && hl < 1 && (
          <div style={abs(60 + ((hl * 14) % 1) * 560, 160 + Math.floor(hl * 14) * 41 + 10 - 30, 70, 230, { transform: "rotate(32deg)", transformOrigin: "50% 0" })}>
            <div style={abs(10, 0, 50, 46, { background: "#f2e43a", clipPath: "polygon(30% 0,70% 0,100% 100%,0 100%)" })} />
            <div style={abs(0, 44, 70, 180, { borderRadius: 14, background: "linear-gradient(90deg,#d8c81f,#fff25a 45%,#cdbd18)", boxShadow: "0 14px 24px rgba(0,0,0,0.18)" })} />
          </div>
        )}
      </div>
      {/* forget: a big question mark where the words were */}
      {forget > 0.3 && <div style={abs(0, 800, 1080, 300, { textAlign: "center", fontFamily: HEAD, fontSize: 240, color: "#cfd6cc", opacity: P(T, c.forget + 0.3, 0.4), transform: `scale(${back(P(T, c.forget + 0.3, 0.4))})` })}>?</div>}
    </div>
  );
};

// ------------------------------------------------------------------ white scene: "Here's the fix" (forest wipe)
const fixK = (T: number, c: Record<string, number>) => out3(P(T, c.fix, 0.5));
const FixScene: React.FC<{ T: number; c: Record<string, number> }> = ({ T, c }) => {
  const k = fixK(T, c);
  return (
    <div style={abs(0, 0, 1080, 1920, { background: "#ffffff" })}>
      <div style={abs(0, 0, 1080, 1920, { backgroundImage: "radial-gradient(#dfe6dd 2px, transparent 2px)", backgroundSize: "44px 44px", opacity: 0.8 })} />
      {/* the lime disc grows out of Spool's raised hand and floods the frame into the brand green */}
      <div style={abs(250 - 2500 * k, 1480 - 2500 * k, 5000 * k, 5000 * k, { borderRadius: "50%", background: LIME })} />
      <div style={abs(250 - 2440 * k, 1480 - 2440 * k, 4880 * k, 4880 * k, { borderRadius: "50%", background: FOREST })} />
    </div>
  );
};

// ------------------------------------------------------------------ green scenes: the app on the phone
const greenBg = (T: number) => (
  <div style={abs(0, 0, 1080, 1920, { background: `radial-gradient(ellipse 80% 55% at 50% ${44 + 2 * Math.sin(T / 2)}%, #1c3428 0%, ${FOREST} 62%, #0a1511 100%)` })}>
    <div style={abs(0, 0, 1080, 1920, { backgroundImage: `linear-gradient(${LINE}55 1px, transparent 1px), linear-gradient(90deg, ${LINE}55 1px, transparent 1px)`, backgroundSize: "90px 90px", opacity: 0.35, transform: `translateY(${(T * 12) % 90}px)` })} />
  </div>
);
const Pill: React.FC<{ x: number; y: number; p: number; children: React.ReactNode; dark?: boolean }> = ({ x, y, p, children, dark }) => (
  p <= 0 ? null : <div style={abs(x, y, 0, 0, { overflow: "visible" })}>
    <div style={{ position: "absolute", left: 0, top: 0, whiteSpace: "nowrap", transform: `scale(${mix(0.8, 1, back(p))})`, transformOrigin: "0 50%", opacity: clamp(p * 3),
      background: dark ? "rgba(15,29,24,0.92)" : LIME, color: dark ? INK : FOREST, border: dark ? `2px solid ${LIME}` : "none", borderRadius: 40, padding: "14px 26px",
      fontFamily: UI, fontSize: 34, display: "flex", alignItems: "center", gap: 12, boxShadow: "0 16px 40px rgba(0,0,0,0.35)" }}>{children}</div>
  </div>
);
const Wave: React.FC<{ T: number }> = ({ T }) => (
  <span style={{ display: "inline-flex", gap: 5, alignItems: "center", height: 34 }}>
    {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} style={{ width: 6, borderRadius: 3, background: FOREST, height: 8 + 22 * Math.abs(Math.sin(T * 9 + i * 1.3)) }} />)}
  </span>
);

const SnapScene: React.FC<{ T: number; c: Record<string, number> }> = ({ T, c }) => {
  const enter = back(P(T, c.snap - 0.1, 0.5));
  const tap = P(T, c.snap + 0.25, 0.45);
  const vf = T >= c.notes;
  const flash = T >= c.unspool ? Math.max(0, 1 - (T - c.unspool) / 0.35) : 0;
  const reels = T >= c.reels - 0.05;
  // the home screen's camera button sits at (0.853, 0.635) of the screen
  return (<>
    {greenBg(T)}
    <Phone x={585} y={mix(1900, 470, enter)} w={500}>
      {!vf ? <HomeShot /> : !reels ? <Viewfinder T={T} t0={c.notes} /> : <Rec dir="s1" at={(T - c.reels) * 4 + 2} />}
      {!vf && tap > 0 && <Finger x={512} y={862} press={Math.sin(tap * Math.PI)} ring={P(T, c.snap + 0.45, 0.5)} />}
      {vf && !reels && T > c.unspool - 0.3 && T < c.unspool + 0.2 && <div style={abs(250, 1080, 100, 100, { borderRadius: 50, background: LIME, opacity: 0.8 })} />}
      {flash > 0 && <div style={abs(0, 0, 600, 1298, { background: "#fff", opacity: flash })} />}
    </Phone>
    <Pill x={250} y={600} p={P(T, c.quizzes, 0.3)}>⚡ Quick check</Pill>
  </>);
};

const PlayerScene: React.FC<{ T: number; c: Record<string, number> }> = ({ T, c }) => {
  const enter = out3(P(T, c.player - 0.05, 0.4));
  const sw = ease(P(T, c.swipe + 0.1, 0.45)), sw2 = ease(P(T, c.swipe + 0.75, 0.4));
  const at = (T - c.player) * 4 + 8;
  return (<>
    {greenBg(T)}
    <Phone x={mix(560, 585, enter)} y={mix(540, 470, enter)} w={mix(460, 510, enter)}>
      <div style={abs(0, -1298 * (sw + sw2), 600, 1298 * 3)}>
        <div style={abs(0, 0, 600, 1298)}><Rec dir="s1" at={at} /></div>
        <div style={abs(0, 1298, 600, 1298)}><Rec dir="s2" at={(T - c.swipe) * 4} n={48} /></div>
        <div style={abs(0, 2596, 600, 1298)}><Rec dir="s3" at={(T - c.swipe - 0.7) * 4} n={48} /></div>
      </div>
      {T > c.swipe - 0.1 && T < c.swipe + 1.3 && <Finger x={330} y={mix(1000, 450, ease(((T - c.swipe + 0.1) % 0.65) / 0.55))} press={0.5} />}
    </Phone>
    <Pill x={70} y={640} p={P(T, c.narrated, 0.3)}><Wave T={T} /> Voiceover</Pill>
    <Pill x={600} y={900} p={P(T, c.captioned, 0.3)} dark>Captions</Pill>
    <Pill x={600} y={1140} p={P(T, c.swipe, 0.3)} dark>↑ Swipe</Pill>
  </>);
};

const QuizScene: React.FC<{ T: number; c: Record<string, number> }> = ({ T, c }) => {
  // capture: quiz with options at frame ~58, "Sample" correct from ~113
  const answered = T >= c.got - 0.15;
  const at = answered ? 113 + (T - c.got) * 4 : T >= c.know + 0.25 ? 84 : 78;
  const tap = P(T, c.know, Math.max(0.3, c.got - c.know));
  return (<>
    {greenBg(T)}
    <Phone x={585} y={470} w={510}>
      <Rec dir="s1" at={Math.min(at, 139)} />
      {!answered && tap > 0 && <Finger x={230} y={862} press={Math.sin(tap * Math.PI)} ring={P(T, c.got - 0.2, 0.5)} />}
    </Phone>
    <Pill x={620} y={620} p={P(T, c.quick, 0.3)}>⚡ Every reel</Pill>
    {answered && <Pill x={640} y={1120} p={P(T, c.got, 0.3)} dark>✓ Got it</Pill>}
  </>);
};

// ------------------------------------------------------------------ white scene: the work chat
const Msg: React.FC<{ p: number; who: string; role?: string; col: string; children: React.ReactNode; me?: boolean }> = ({ p, who, role, col, children, me }) => (
  p <= 0 ? null : <div style={{ display: "flex", gap: 18, alignItems: "flex-start", margin: "0 0 26px", opacity: clamp(p * 3), transform: `translateY(${(1 - out3(p)) * 30}px)` }}>
    <div style={{ width: 64, height: 64, borderRadius: 16, background: col, color: "#fff", fontFamily: HEAD, fontSize: 26, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{who[0]}</div>
    <div style={{ flex: 1 }}>
      <div style={{ fontFamily: UI, fontSize: 26, color: "#17221d" }}>{who} <span style={{ color: "#8a968f", fontSize: 21 }}>{role}</span></div>
      <div style={{ fontFamily: UI, fontSize: 30, color: "#2a3530", lineHeight: 1.35, marginTop: 6 }}>{children}</div>
    </div>
  </div>
);
const ChatScene: React.FC<{ T: number; c: Record<string, number> }> = ({ T, c }) => {
  const enter = back(P(T, c.office - 0.05, 0.45));
  const att = P(T, c.report, 0.35);
  return (
    <div style={abs(0, 0, 1080, 1920, { background: "#ffffff" })}>
      <div style={abs(0, 0, 1080, 1920, { backgroundImage: "radial-gradient(#dfe6dd 2px, transparent 2px)", backgroundSize: "44px 44px", opacity: 0.8 })} />
      <div style={abs(110, 540, 820, 860, { transform: `translateY(${(1 - enter) * 200}px) scale(${mix(0.9, 1, enter)})`, opacity: clamp(enter * 2), background: "#fff", borderRadius: 28, boxShadow: "0 40px 90px rgba(15,29,24,0.20), 0 2px 8px rgba(15,29,24,0.08)", overflow: "hidden" })}>
        <div style={abs(0, 0, 820, 96, { background: "#f3f5f2", borderBottom: "1px solid #e3e7e1", display: "flex", alignItems: "center", padding: "0 36px", boxSizing: "border-box", fontFamily: UI, fontSize: 30, color: "#17221d", gap: 14 })}>
          <span style={{ display: "flex", gap: 9 }}>{["#ff5f57", "#febc2e", "#28c840"].map((k) => <span key={k} style={{ width: 16, height: 16, borderRadius: 8, background: k }} />)}</span>
          <span style={{ marginLeft: 16 }}># q4-planning</span><span style={{ marginLeft: "auto", color: "#8a968f", fontSize: 22 }}>3 members</span>
        </div>
        <div style={abs(40, 136, 740, 700)}>
          <Msg p={P(T, c.office, 0.3)} who="Jordan" role="Manager · 8:02" col="#5b6cff">Read the report before the 10:00, please.</Msg>
          {att > 0 && <div style={{ margin: "-6px 0 30px 82px", width: 470, padding: "18px 22px", borderRadius: 16, border: `2px solid ${att > 0.5 ? "#c6d6a0" : "#e3e7e1"}`, display: "flex", gap: 18, alignItems: "center", fontFamily: UI, opacity: clamp(att * 3), transform: `scale(${mix(0.85, 1, back(att))})`, transformOrigin: "0 50%", background: "#fafbf9" }}>
            <div style={{ width: 54, height: 66, borderRadius: 6, background: "#e5483b", color: "#fff", fontSize: 16, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 8, boxSizing: "border-box" }}>PDF</div>
            <div><div style={{ fontSize: 27, color: "#17221d" }}>Q4-report.pdf</div><div style={{ fontSize: 22, color: "#8a968f" }}>38 pages</div></div>
          </div>}
          <Msg p={P(T, c.boss, 0.3)} who="You" role="8:41" col={FOREST}>Done. Watched it as reels on the train ✅</Msg>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ the CTA on brand green
const CtaScene: React.FC<{ T: number; c: Record<string, number>; end: number }> = ({ T, c, end }) => {
  const enter = back(P(T, c.cta - 0.05, 0.5));
  const url = back(P(T, c.unspool2, 0.35));
  return (<>
    {greenBg(T)}
    <Img src={staticFile("lockup-horizontal.svg")} style={abs(240, 500, 600, 73, { opacity: clamp(enter * 2), transform: `translateY(${(1 - enter) * 40}px)` })} />
    <Phone x={540} y={mix(1700, 640, enter)} w={380}>
      <HomeShot />
      <div style={abs(0, 0, 600, 140, { background: FOREST })} />
      <div style={abs(120, 62, 360, 64, { borderRadius: 32, background: LIME, color: FOREST, fontFamily: UI, fontSize: 34, display: "flex", alignItems: "center", justifyContent: "center" })}>🔒 unspool.cc</div>
    </Phone>
    <Pill x={600} y={980} p={P(T, c.first, 0.3)}>1st reel free</Pill>
    {url > 0 && <div style={abs(170, 1340, 740, 130, { borderRadius: 22, background: LIME, color: FOREST, fontFamily: HEAD, fontSize: 76, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${mix(0.7, 1, url)}) rotate(${mix(-6, -1.5, url)}deg)`, boxShadow: "0 24px 60px rgba(0,0,0,0.45)" })}>unspool.cc</div>}
  </>);
};

// ------------------------------------------------------------------ dark real-3D beats (frames from render3d.mjs)
const Dark3D: React.FC<{ T: number; c: Record<string, number>; name: string }> = ({ T, c, name }) => {
  const f = Math.round(T * 30);
  return (<>
    <div style={abs(0, 0, 1080, 1920, { background: "#050506" })} />
    <Img src={staticFile(`3d/f${String(f).padStart(5, "0")}.jpg`)} style={abs(0, 0, 1080, 1920)} />
    {/* readouts that sit beside what they count */}
    {name === "hook" && <Readout x={600} y={1180} p={P(T, c.one, 0.3)} big="1" small="/ 40 read" />}
    {name === "fan" && <Readout x={560} y={1220} p={P(T, c.ten, 0.3)} big={String(Math.round(mix(1, 10, out3(P(T, c.ten, 0.5)))))} small="reels" lime />}
    {name === "callback" && <Readout x={560} y={1220} p={P(T, c.done, 0.3)} big="✓" small="done" lime />}
    {/* vignette */}
    <div style={abs(0, 0, 1080, 1920, { background: "radial-gradient(ellipse 75% 60% at 50% 48%, transparent 55%, rgba(0,0,0,0.55) 100%)" })} />
  </>);
};
const Readout: React.FC<{ x: number; y: number; p: number; big: string; small: string; lime?: boolean }> = ({ x, y, p, big, small, lime }) => (
  p <= 0 ? null : <div style={abs(x, y, 380, 150, { opacity: clamp(p * 3), transform: `scale(${mix(0.8, 1, back(p))})`, transformOrigin: "0 50%", display: "flex", alignItems: "baseline", gap: 14,
    background: "rgba(8,12,10,0.72)", border: `2px solid ${lime ? LIME : "rgba(255,255,255,0.25)"}`, borderRadius: 26, padding: "16px 30px", boxSizing: "border-box", width: "auto" })}>
    <span style={{ fontFamily: HEAD, fontSize: 92, color: lime ? LIME : "#fff", lineHeight: 1 }}>{big}</span>
    <span style={{ fontFamily: UI, fontSize: 34, color: MUTED }}>{small}</span>
  </div>
);

// ------------------------------------------------------------------ kinetic captions
const Captions: React.FC<{ T: number; ad: Ad; light: boolean }> = ({ T, ad, light }) => {
  const g = ad.caps.find((x) => T >= x.t0 - 0.03 && T < x.t1);
  if (!g) return null;
  const words = g.words.filter((w) => T >= w.t - 0.03);
  return (
    <div style={abs(80, 290, 920, 260, { display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "flex-start", gap: "8px 20px" })}>
      {words.map((w, i) => {
        const p = P(T, w.t - 0.03, 0.18);
        return (
          <span key={i} style={{ display: "inline-block", fontFamily: HEAD, fontSize: 74, lineHeight: 1.12, letterSpacing: "-0.02em", textTransform: "none",
            transform: `scale(${mix(0.8, 1, back(p))}) ${w.key ? "rotate(-2deg)" : ""}`, opacity: clamp(p * 3),
            ...(w.key ? { background: LIME, color: FOREST, padding: "2px 20px 8px", borderRadius: 12, boxShadow: light ? "0 10px 24px rgba(15,29,24,0.18)" : "0 10px 30px rgba(0,0,0,0.45)" }
              : { color: light ? FOREST : "#ffffff", textShadow: light ? "none" : "0 4px 18px rgba(0,0,0,0.7)" }) }}>{w.s}</span>
        );
      })}
    </div>
  );
};

export const SpoolAd: React.FC<{ T: number; ad: Ad }> = ({ T, ad }) => {
  const c = ad.cues;
  let si = 0; ad.scenes.forEach((s, i) => { if (T >= s.t0 - 0.001) si = i; });
  const sc = ad.scenes[si];
  // every scene change lands with a small punch-in (1.05 -> 1 over 6 frames)
  const punch = 1 + 0.05 * (1 - out3(P(T, sc.t0, 0.2)));
  let body: React.ReactNode = null;
  if (sc.kind === "d3") body = <Dark3D T={T} c={c} name={sc.name} />;
  else if (sc.name === "honest") body = <DocScene T={T} c={c} />;
  else if (sc.name === "fix") body = <FixScene T={T} c={c} />;
  else if (sc.name === "snap") body = <SnapScene T={T} c={c} />;
  else if (sc.name === "player") body = <PlayerScene T={T} c={c} />;
  else if (sc.name === "quiz") body = <QuizScene T={T} c={c} />;
  else if (sc.name === "office") body = <ChatScene T={T} c={c} />;
  else if (sc.name === "cta") body = <CtaScene T={T} c={c} end={ad.end} />;
  const light = sc.kind === "white" && !(sc.name === "fix" && fixK(T, c) > 0.55);
  return (
    <div style={abs(0, 0, 1080, 1920, { overflow: "hidden", fontFamily: UI })}>
      <div style={abs(0, 0, 1080, 1920, { transform: `scale(${punch})` })}>{body}</div>
      <Captions T={T} ad={ad} light={light} />
    </div>
  );
};
