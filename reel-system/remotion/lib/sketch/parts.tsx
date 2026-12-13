import React from "react";
import { random } from "remotion";
import { Pt } from "../art/paint";
import { Ink, Line, Box, Arrow, Label, Hatch, Stroke, wob, ring, dp, dpo } from "./ink";

// The building blocks of the sketch scene's growing diagram (remotion/scenes/Sketch.tsx). Each part draws itself in
// its own local coordinates, centred on (0, 0), from the beats addressed to it (verb:<part index>[:arg]); the scene
// places it (main area or a header slot). Colours come from the style's colour code (style.code: high / mid / low),
// so one colour means one thing for the whole video.

export type Ev = { frame: number; arg: string };
export type PartProps = {
  f: number; P: any; ink: Ink; style: any; id: string;
  at: (verb: string) => number; // frame of the first beat with this verb for this part (1e9 if none)
  all: (verb: string) => Ev[]; // every beat with this verb for this part
};
export const code = (style: any, k?: string) => (k && (style.code?.[k] || style.colors?.[k])) || k || style.sketch?.ink || "#EEF0F2";
const FR: Record<string, number> = { low: 1 / 3, mid: 2 / 3, high: 1 };

// ---------- ratings: a list of techniques, each with a rated bar (LOW / MOD / HIGH) ----------
// props: rows [{label, rating: "high"|"mid"|"low"}], title, w, rowH, barX, barW, stagger
// verbs: draw (title, then rows stroke on one after another, each bar filling to its rating), pick (rows that are not
//        "high" dim; the high ones glow), ring:<row> (pen ring round a row's label)
export const Ratings: React.FC<PartProps> = ({ f, P, ink, style, id, at, all }) => {
  const rows: { label: string; rating: string }[] = P.rows || [];
  const W = P.w ?? 860, rowH = P.rowH ?? 52, barX = P.barX ?? 60, barW = P.barW ?? 330, st = P.stagger ?? 3;
  const x0 = -W / 2, top = -(rows.length * rowH) / 2 + 40;
  const t0 = at("draw"), tp = at("pick");
  const pick = dp(f, tp, 10);
  const lbl = P.labelSize ?? 29;
  return (
    <g>
      <Label id={`${id}-title`} x={x0} y={top - 50} text={P.title || "Rated"} p={dp(f, t0, 12)} ink={ink} size={P.titleSize ?? 36} anchor="start" color={ink.dim} />
      {["LOW", "MOD", "HIGH"].map((t, k) => (
        <Label key={t} id={`${id}-h${k}`} x={barX + barW * (k + 0.5) / 3} y={top - 50} text={t} p={dp(f, t0 + 4 + k * 2, 8)} ink={ink} size={P.scaleSize ?? 28} color={ink.dim} />
      ))}
      {rows.map((r, i) => {
        const ti = t0 + 6 + i * st;
        const y = top + i * rowH;
        const c = code(style, r.rating);
        const hi = r.rating === "high";
        const dim = hi ? 1 : 1 - 0.62 * pick;
        return (
          <g key={i} opacity={dim}>
            <Label id={`${id}-r${i}`} x={x0} y={y + 10} text={r.label} p={dp(f, ti, 10)} ink={ink} size={lbl} anchor="start" color={hi && pick > 0 ? c : ink.ink} />
            <Box x={barX} y={y - 16} w={barW} h={30} p={dp(f, ti + 3, 10)} seed={`${id}b${i}`} ink={ink} color={ink.dim} sw={2.4} />
            <Hatch id={`${id}-f${i}`} x={barX + 3} y={y - 13} w={(barW - 6) * (FR[r.rating] ?? 0.5)} h={24} p={dp(f, ti + 8, 10)} color={c} from="left" gap={11} wash={hi ? 0.35 + 0.25 * pick : 0.28} />
          </g>
        );
      })}
      {all("ring").map((e, k) => {
        const i = Number(e.arg), y = top + i * rowH;
        const w = (rows[i]?.label.length ?? 10) * lbl * 0.5 + 40;
        return <Stroke key={k} d={ring(x0 + w / 2 - 14, y, w / 2 + 6, 30, `${id}ring${i}`, 2.2)} p={dp(f, e.frame, 12)} color={code(style, rows[i]?.rating)} w={3.6} />;
      })}
    </g>
  );
};

// ---------- recall: an open book that closes, and a head recalling it ----------
// verbs: draw (open book + head outline), close (the right page swings shut; "CLOSE THE BOOK"), recall (a thought
//        bubble fills with lines from memory; "RECALL"; arrow from the head to the bubble)
export const Recall: React.FC<PartProps> = ({ f, P, ink, style, id, at }) => {
  const t0 = at("draw"), tc = at("close"), tr = at("recall");
  const bx = P.bookX ?? -230, hx = P.headX ?? 200;
  const pd = dp(f, t0, 14), pc = dp(f, tc, 12), pr = dp(f, tr, 16);
  const page = (side: 1 | -1, k: string, op = 1) => {
    const pts: Pt[] = [[bx, -110], [bx + side * 165, -96], [bx + side * 170, 96], [bx, 110]];
    return (
      <g opacity={op}>
        <Line pts={pts} p={pd} seed={`${id}${k}p`} ink={ink} />
        {[0, 1, 2, 3, 4].map((j) => (
          <Line key={j} pts={[[bx + side * 26, -62 + j * 30], [bx + side * (j === 4 ? 90 : 140), -60 + j * 30]]} p={dp(f, t0 + 6 + j * 2, 8)} seed={`${id}${k}t${j}`} ink={ink} color={ink.dim} w={2.6} j={3.2} />
        ))}
      </g>
    );
  };
  // the right page swings over the spine (an x-scale from 1 to -1), then the closed cover
  const sx = 1 - 2 * pc;
  const head: Pt[] = [[hx + 75, 160], [hx + 72, 95], [hx + 102, 22], [hx + 92, -62], [hx + 30, -112], [hx - 32, -88], [hx - 52, -36], [hx - 74, -4], [hx - 54, 10], [hx - 58, 38], [hx - 42, 64], [hx + 2, 82], [hx + 8, 160]];
  const bub = [hx + 40, -250];
  return (
    <g>
      {page(-1, "L")}
      <g transform={`translate(${bx} 0) scale(${sx} 1) translate(${-bx} 0)`}>{page(1, "R", sx > 0 ? 1 : 0.9)}</g>
      <Line pts={[[bx, -110], [bx, 110]]} p={pd} seed={`${id}spine`} ink={ink} />
      {pc > 0.98 && <Box x={bx - 172} y={-112} w={172} h={224} p={dp(f, tc + 12, 10)} seed={`${id}cover`} ink={ink} sw={4.5} />}
      <Label id={`${id}-l1`} x={bx - 40} y={175} text="close the book" p={dp(f, tc + 4, 14)} ink={ink} size={30} />
      <Line pts={head} p={dp(f, t0 + 4, 18)} seed={`${id}head`} ink={ink} />
      <Arrow from={[hx + 18, -120]} to={[bub[0] - 30, bub[1] + 74]} p={pr} seed={`${id}arr`} ink={ink} color={ink.dim} w={3} head={14} />
      <Stroke d={ring(bub[0], bub[1], 150, 72, `${id}bub`, 2.5)} p={dp(f, tr + 4, 14)} color={ink.ink} w={ink.line} />
      {[0, 1, 2].map((j) => (
        <Line key={j} pts={[[bub[0] - 95, bub[1] - 28 + j * 28], [bub[0] + (j === 2 ? 30 : 90), bub[1] - 28 + j * 28]]} p={dp(f, tr + 14 + j * 5, 9)} seed={`${id}bl${j}`} ink={ink} color={code(style, "high")} w={3.4} j={3.4} />
      ))}
      <Label id={`${id}-l2`} x={hx + 10} y={210} text="recall" p={dp(f, tr + 10, 12)} ink={ink} size={34} color={code(style, "high")} />
    </g>
  );
};

// ---------- compare: side-by-side columns with matching colour stripes ----------
// props: bars [{label, value, code}], max (100), H (bar area height), colW, gapX, caption
// verbs: draw (baseline + caption), col:<i> (column frame + label written on), bar:<i> (hatched bar grows, value counts
//        up), values:<v0,v1>|<caption> (bars move to new values, the caption is rewritten), note:<i>|<text> (a small
//        hand note with an arrow above column i), win:<i> (pen ring round column i's value), strike:<i> (chalk cross)
export const Compare: React.FC<PartProps> = ({ f, P, ink, style, id, at, all }) => {
  const bars: { label: string; value: number; code: string }[] = P.bars || [];
  const H = P.H ?? 380, colW = P.colW ?? 170, gapX = P.gapX ?? 175, base = P.base ?? 200, max = P.max ?? 100;
  const t0 = at("draw");
  const vals = all("values");
  // current values and caption: each `values` event morphs from the previous set over 14 frames
  let cur = bars.map((b) => b.value), caption = P.caption || "", capAt = t0;
  for (const e of vals) {
    if (f < e.frame) break;
    const [nums, cap] = e.arg.split("|");
    const next = nums.split(",").map(Number);
    const p = dp(f, e.frame, 14);
    cur = cur.map((v, i) => v + ((next[i] ?? v) - v) * p);
    if (cap !== undefined) { caption = cap; capAt = e.frame; }
  }
  const capP = dp(f, capAt, 12);
  // marks made on one set of values (rings, notes) leave when the next set arrives
  const until = (fr: number) => 1 - dp(f, (vals.find((e) => e.frame > fr)?.frame ?? 1e9) - 2, 6);
  const cx = (i: number) => (i - (bars.length - 1) / 2) * 2 * gapX;
  return (
    <g>
      <Label id={`${id}-cap${capAt}`} x={0} y={-H + base - 70} text={caption} p={capP} ink={ink} size={38} />
      <Line pts={[[-gapX * bars.length - 20, base], [gapX * bars.length + 20, base]]} p={dp(f, t0, 12)} seed={`${id}base`} ink={ink} />
      {bars.map((b, i) => {
        const tcol = all("col").find((e) => Number(e.arg) === i)?.frame ?? 1e9;
        const tbar = all("bar").find((e) => Number(e.arg) === i)?.frame ?? 1e9;
        const c = code(style, b.code);
        const g = dpo(f, tbar, 16);
        const v = cur[i] * g;
        const h = (H * v) / max;
        const x = cx(i) - colW / 2;
        const win = all("win").filter((e) => Number(e.arg) === i && e.frame <= f).pop();
        const strike = all("strike").find((e) => Number(e.arg) === i);
        const note = all("note").filter((e) => Number(e.arg.split("|")[0]) === i);
        return (
          <g key={i}>
            <Box x={x} y={base - H} w={colW} h={H} p={dp(f, tcol, 12)} seed={`${id}col${i}`} ink={ink} color={ink.dim} sw={2} opacity={0.45} />
            <Label id={`${id}-lab${i}`} x={cx(i)} y={base + 52} text={b.label} p={dp(f, tcol + 3, 12)} ink={ink} size={36} color={c} />
            {g > 0 && (
              <g>
                <Hatch id={`${id}-bar${i}`} x={x + 4} y={base - h} w={colW - 8} h={Math.max(0.1, h)} p={1} color={c} wash={0.32} />
                <Line pts={[[x + 4, base - h], [x + colW - 4, base - h]]} p={1} seed={`${id}top${i}`} ink={ink} color={c} w={4} j={1.4} />
                <Label id={`${id}-v${i}`} x={cx(i)} y={base - h - 22} text={`${Math.round(v)}%`} p={1} ink={ink} size={58} color={c} />
              </g>
            )}
            {win && <Stroke d={ring(cx(i), base - h - 42, 82, 46, `${id}win${i}${win.frame}`, 2.4)} p={dp(f, win.frame, 12)} color={c} w={4} opacity={until(win.frame)} />}
            {strike && (
              <g>
                <Line pts={[[x - 10, base - h - 10], [x + colW + 10, base - 10]]} p={dp(f, strike.frame, 8)} seed={`${id}s1${i}`} ink={ink} color={style.colors.loss} w={6} />
                <Line pts={[[x + colW + 10, base - h - 10], [x - 10, base - 10]]} p={dp(f, strike.frame + 5, 8)} seed={`${id}s2${i}`} ink={ink} color={style.colors.loss} w={6} />
              </g>
            )}
            {note.map((e, k) => {
              const text = e.arg.split("|")[1] || "";
              const side = i === 0 ? -1 : 1;
              const nx = cx(i) + side * 150, ny = base - h - 150;
              return (
                <g key={k} opacity={until(e.frame)}>
                  <Label id={`${id}-n${i}${e.frame}`} x={nx} y={ny} text={text} p={dp(f, e.frame, 14)} ink={ink} size={30} />
                  <Arrow from={[nx - side * 10, ny + 14]} to={[cx(i) + side * 30, base - h - 80]} p={dp(f, e.frame + 8, 10)} seed={`${id}na${i}${k}`} ink={ink} w={3} head={13} />
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
};

// ---------- spacing: the same hours crammed vs spread over days, and the memory curve above them ----------
// props: days (10), reviews ([1,2,4,7]), test (day of the final test), deltaValue (64: the "+N%" at the test, from
//        the source; the curves are illustrative and drawn so their ratio at the test matches it)
// verbs: draw (day axis, rows CRAM / SPACED, the cram blocks on day 1), split (the same blocks slide out to the review
//        days), gap (bracket + "GAP" between two reviews), cram (blue-grey memory curve: one study, steady fade),
//        spaced (gold curve that jumps back up at every review and fades slower each time), delta (bracket at the test
//        with the difference, counting up)
export const Spacing: React.FC<PartProps> = ({ f, P, ink, style, id, at }) => {
  const days = P.days ?? 10, reviews: number[] = P.reviews ?? [1, 2, 4, 7], test = P.test ?? 10;
  const X0 = P.x0 ?? -250, DX = P.dx ?? 68;
  const dayX = (d: number) => X0 + (d - 1) * DX;
  const rowC = 150, rowS = 236, axisY = 300, memTop = -250, memBase = 50;
  const t0 = at("draw"), tsp = at("split"), tg = at("gap"), tcr = at("cram"), tsd = at("spaced"), tdl = at("delta");
  const low = code(style, "low"), high = code(style, "high");
  const B = 30;
  const cramPos: Pt[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [dayX(1) + a * (B / 2 + 3), rowC + b * (B / 2 + 3)]);
  const sp = reviews.map((d) => [dayX(d), rowS] as Pt);
  // memory curves (illustrative shapes; the end values carry the sourced ratio)
  const mY = (m: number) => memBase - m * (memBase - memTop);
  const cramM = (d: number) => 0.3 + 0.65 * Math.exp(-(d - 1) / 3.07);
  const ks = P.ks ?? [1.2, 2, 3.5, 5.68];
  const spacedM = (d: number) => {
    let k = 0;
    for (let i = 0; i < reviews.length; i++) if (d >= reviews[i]) k = i;
    return 0.95 * Math.exp(-(d - reviews[k]) / ks[k]);
  };
  const curve = (fn: (d: number) => number, from: number, jumps: number[]) => {
    const pts: Pt[] = [];
    const step = 0.1;
    for (let d = from; d <= test + 1e-6; d += step) {
      const dd = Math.round(d * 10) / 10;
      if (jumps.includes(dd) && dd > from) pts.push([dayX(dd), mY(fn(dd - 0.001))]);
      pts.push([dayX(dd), mY(fn(dd))]);
    }
    return pts;
  };
  const cramPts = curve(cramM, 1, []);
  const spacedPts = curve(spacedM, 1, reviews);
  const poly = (pts: Pt[]) => "M " + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ");
  const endC = cramM(test), endS = spacedM(test);
  const dl = dpo(f, tdl, 18);
  const deltaN = Math.round((P.deltaValue ?? 64) * dl);
  return (
    <g>
      {/* day axis */}
      <Line pts={[[X0 - 40, axisY], [dayX(days) + 50, axisY]]} p={dp(f, t0, 12)} seed={`${id}ax`} ink={ink} />
      {Array.from({ length: days }).map((_, k) => (
        <g key={k}>
          <Line pts={[[dayX(k + 1), axisY - 10], [dayX(k + 1), axisY + 8]]} p={dp(f, t0 + 4 + k, 5)} seed={`${id}tk${k}`} ink={ink} w={2.4} j={0.5} />
          <Label id={`${id}-d${k}`} x={dayX(k + 1)} y={axisY + 40} text={`${k + 1}`} p={dp(f, t0 + 5 + k, 6)} ink={ink} size={24} color={ink.dim} />
        </g>
      ))}
      <Label id={`${id}-days`} x={dayX(days) + 50} y={axisY + 78} text="days" p={dp(f, t0 + 12, 10)} ink={ink} size={26} anchor="end" color={ink.dim} />
      <Label id={`${id}-cram`} x={X0 - 160} y={rowC + 10} text="cram" p={dp(f, t0 + 4, 10)} ink={ink} size={30} anchor="start" color={low} />
      <Label id={`${id}-spc`} x={X0 - 160} y={rowS + 10} text="spaced" p={dp(f, tsp, 10)} ink={ink} size={30} anchor="start" color={high} />
      {cramPos.map(([x, y], k) => (
        <g key={k}>
          <Box x={x - B / 2} y={y - B / 2} w={B} h={B} p={dp(f, t0 + 8 + k * 2, 8)} seed={`${id}cb${k}`} ink={ink} color={low} sw={2.6} />
          <Hatch id={`${id}-cbh${k}`} x={x - B / 2 + 2} y={y - B / 2 + 2} w={B - 4} h={B - 4} p={dp(f, t0 + 12 + k * 2, 6)} color={low} gap={8} />
        </g>
      ))}
      <Label id={`${id}-same`} x={dayX(1) + 40} y={rowC - 30} text="same hours" p={dp(f, t0 + 16, 12)} ink={ink} size={24} anchor="start" color={ink.dim} />
      {sp.map(([x, y], k) => {
        const p = dp(f, tsp + k * 3, 14);
        if (p <= 0) return null;
        const [sx, sy] = cramPos[k];
        const px = sx + (x - sx) * p, py = sy + (y - sy) * p;
        return (
          <g key={k}>
            <Box x={px - B / 2} y={py - B / 2} w={B} h={B} p={1} seed={`${id}sb${k}`} ink={ink} color={high} sw={2.6} />
            <Hatch id={`${id}-sbh${k}`} x={px - B / 2 + 2} y={py - B / 2 + 2} w={B - 4} h={B - 4} p={1} color={high} gap={8} />
          </g>
        );
      })}
      {/* gap bracket between the 2nd and 3rd review */}
      {tg < 1e8 && (() => {
        const a = sp[1][0] + B / 2 + 4, b = sp[2][0] - B / 2 - 4, y = rowS + 34;
        return (
          <g>
            <Line pts={[[a, y - 8], [a, y], [b, y], [b, y - 8]]} p={dp(f, tg, 10)} seed={`${id}gap`} ink={ink} w={3} j={0.8} />
            <Label id={`${id}-gapl`} x={(a + b) / 2} y={y + 36} text="gap" p={dp(f, tg + 5, 8)} ink={ink} size={26} />
          </g>
        );
      })()}
      {/* memory axis + curves */}
      <Line pts={[[X0 - 30, memTop - 10], [X0 - 30, memBase]]} p={dp(f, tcr, 10)} seed={`${id}may`} ink={ink} />
      <Line pts={[[X0 - 30, memBase], [dayX(days) + 50, memBase]]} p={dp(f, tcr + 2, 12)} seed={`${id}max`} ink={ink} color={ink.dim} w={2.4} />
      <Label id={`${id}-mem`} x={X0 - 30} y={memTop - 34} text="memory" p={dp(f, tcr + 3, 10)} ink={ink} size={28} anchor="start" />
      <Line pts={[[dayX(test), memTop + 10], [dayX(test), memBase]]} p={dp(f, tcr + 6, 10)} seed={`${id}tst`} ink={ink} color={ink.dim} w={2} j={1.2} />
      <Label id={`${id}-tstl`} x={dayX(test)} y={memTop - 4} text="test" p={dp(f, tcr + 8, 8)} ink={ink} size={26} color={ink.dim} />
      <Stroke d={poly(cramPts)} p={dp(f, tcr + 4, 22)} color={low} w={4.5} />
      <Stroke d={poly(spacedPts)} p={dp(f, tsd, 26)} color={high} w={4.5} />
      {tdl < 1e8 && (
        <g>
          <Line pts={[[dayX(test) + 22, mY(endS)], [dayX(test) + 34, mY(endS)], [dayX(test) + 34, mY(endC)], [dayX(test) + 22, mY(endC)]]} p={dp(f, tdl, 10)} seed={`${id}dl`} ink={ink} color={high} w={3.4} j={0.6} />
          <Label id={`${id}-dlv`} x={dayX(test) + 26} y={mY(endS) - 34} text={`+${deltaN}%`} p={dl > 0 ? 1 : 0} ink={ink} size={52} color={high} anchor="end" />
          <Label id={`${id}-dlr`} x={dayX(test) - 120} y={mY((endS + endC) / 2) + 10} text="recall" p={dp(f, tdl + 6, 10)} ink={ink} size={26} color={high} />
        </g>
      )}
    </g>
  );
};

// ---------- grids: two 10 x 10 grids that count up by filling cells ----------
// props: grids [{label, value, code}], caption, cell (30)
// verbs: draw (frames, then the cell lines row by row), fill:<i> (grid i fills cell by cell to its value, the number
//        counts up with it), caption (the caption writes on now; default: with draw), ring:<i> (chalk ring round
//        grid i's number)
export const Grids: React.FC<PartProps> = ({ f, P, ink, style, id, at, all }) => {
  const grids: { label: string; value: number; code: string }[] = P.grids || [];
  const cell = P.cell ?? 30, N = 10, S = cell * N, gx = P.gapX ?? 215;
  const t0 = at("draw");
  return (
    <g>
      {grids.map((g, i) => {
        const cx = (i - (grids.length - 1) / 2) * 2 * gx, x = cx - S / 2, y = -S / 2 - 10;
        const c = code(style, g.code);
        const tf = all("fill").find((e) => Number(e.arg) === i)?.frame ?? 1e9;
        const fp = dpo(f, tf, P.fillFrames ?? 24);
        const n = Math.round(g.value * fp);
        return (
          <g key={i}>
            <Label id={`${id}-gl${i}`} x={cx} y={y - 26} text={g.label} p={dp(f, t0 + 4, 12)} ink={ink} size={34} color={c} />
            {Array.from({ length: n }).map((_, k) => {
              const r = Math.floor(k / N), q = k % N;
              return <rect key={k} x={x + q * cell + 3} y={y + r * cell + 3} width={cell - 6} height={cell - 6} fill={c} opacity={0.62 + 0.2 * random(`${id}c${i}${k}`)} rx={2} />;
            })}
            <Box x={x} y={y} w={S} h={S} p={dp(f, t0, 12)} seed={`${id}g${i}`} ink={ink} />
            {Array.from({ length: N - 1 }).map((_, k) => (
              <g key={k}>
                <Line pts={[[x, y + (k + 1) * cell], [x + S, y + (k + 1) * cell]]} p={dp(f, t0 + 6 + k, 6)} seed={`${id}h${i}${k}`} ink={ink} color={ink.dim} w={1.6} j={0.9} />
                <Line pts={[[x + (k + 1) * cell, y], [x + (k + 1) * cell, y + S]]} p={dp(f, t0 + 8 + k, 6)} seed={`${id}v${i}${k}`} ink={ink} color={ink.dim} w={1.6} j={0.9} />
              </g>
            ))}
            <Label id={`${id}-gv${i}`} x={cx} y={y + S + 72} text={`${n}%`} p={fp > 0 ? 1 : 0} ink={ink} size={64} color={c} />
            {all("ring").filter((e) => Number(e.arg) === i).map((e, k) => (
              <Stroke key={k} d={ring(cx, y + S + 50, 92, 50, `${id}gr${i}${k}`, 2.4)} p={dp(f, e.frame, 12)} color={c} w={4} />
            ))}
          </g>
        );
      })}
      {P.caption && <Label id={`${id}-gcap`} x={0} y={S / 2 + 138} text={P.caption} p={dp(f, at("caption") < 1e8 ? at("caption") : t0 + 14, 14)} ink={ink} size={30} />}
    </g>
  );
};

export const PARTS: Record<string, React.FC<PartProps>> = { ratings: Ratings, recall: Recall, compare: Compare, spacing: Spacing, grids: Grids };
// local size of each part kind (for layout checks and header thumbnails): [w, h] around (0, 0)
export const PART_SIZE: Record<string, [number, number]> = { ratings: [880, 620], recall: [860, 560], compare: [760, 640], spacing: [880, 640], grids: [880, 620] };
