// The "PREVIOUSLY" poll card every rage short opens on (the owner, 2026-12-09: every story opens with the narrator
// saying "You guys chose: <action>."). Styled like the end poll; the option the story follows is ticked. No vote counts.
//   window.prevCard(t, end, P)  P = { q: [line1, line2], a, b, pick: "a" | "b" }  ->  overlay HTML for time t (card leaves at `end`)
(function () {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const outBack = (x) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const STROKE = "-webkit-text-stroke:12px #000;paint-order:stroke fill;text-shadow:0 5px 0 #000";
  const row = (L, txt, col, picked, pulse) => `<div style="position:relative;display:flex;align-items:center;gap:22px;margin:0 0 26px;background:#fff;border-radius:22px;padding:18px 22px;box-shadow:0 10px 26px rgba(0,0,0,.45);${picked ? `outline:8px solid #b6f24a;transform:scale(${1 + 0.05 * pulse})` : "opacity:.42;filter:grayscale(.7)"}">` +
    `<span style="flex:none;width:84px;height:84px;border-radius:18px;background:${col};color:#fff;font:800 56px/84px Arc;text-align:center">${L}</span><span style="font:800 40px/1.12 Arc;color:#111;padding-right:${picked ? 70 : 0}px">${txt}</span>` +
    (picked ? `<span style="position:absolute;right:-18px;top:-22px;width:78px;height:78px;border-radius:50%;background:#b6f24a;border:5px solid #08110e;color:#08110e;font:800 50px/70px Arc;text-align:center">✓</span>` : "") + `</div>`;
  window.prevCard = (t, end, P) => {
    const out = clamp((t - (end - 0.16)) / 0.16), pulse = Math.sin(Math.PI * clamp((t - 0.45) / 0.35)), lab = clamp((t - 0.35) / 0.2);
    const q = P.q || ["WHAT WOULD", "YOU DO?"], pick = (P.pick || "a").toLowerCase(), both = pick === "both";   // pick "both": A and B both ticked (a "do both" vote)
    let h = `<div style="position:absolute;inset:0;background:rgba(8,10,16,.18)"></div>`;
    h += `<div style="position:absolute;inset:0;opacity:${1 - out};transform:scale(${1 + 0.08 * out})">`;
    h += `<div style="position:absolute;left:0;right:0;top:96px;text-align:center"><span style="display:inline-block;background:#1b1f3a;color:#fff;font:800 38px/1.2 Arc;padding:8px 22px;border-radius:12px;border:3px solid #fff;letter-spacing:2px">⏪ PREVIOUSLY</span></div>`;
    if (P.title) h += `<div style="position:absolute;left:0;right:0;top:160px;text-align:center;color:#fff;font:800 40px Arc;${STROKE.replace("12px", "7px")}">${P.title}</div>`;   // series · part, e.g. THE SCIENCE FAIR · PART 3
    const qy = P.title ? 214 : 178, ry = P.title ? 400 : 370, ly = P.title ? 706 : 676;
    h += `<div style="position:absolute;left:50px;right:50px;top:${qy}px;text-align:center"><div style="color:#fff;font:800 64px/1.06 Arc;${STROKE}">${q[0]}</div><div style="color:#ffd23f;font:800 72px/1.1 Arc;${STROKE}">${q[1]}</div></div>`;
    h += `<div style="position:absolute;left:60px;right:60px;top:${ry}px">${row("A", P.a, "#e6402e", both || pick === "a", pulse)}${row("B", P.b, "#2f6fd6", both || pick === "b", pulse)}</div>`;
    h += `<div style="position:absolute;left:0;right:0;top:${ly}px;text-align:center;color:#fff;font:800 58px Arc;${STROKE};opacity:${lab};transform:scale(${0.7 + 0.3 * outBack(lab)})">YOU GUYS CHOSE <span style="color:#b6f24a">${both ? "BOTH" : pick.toUpperCase()}</span></div>`;
    return h + `</div>`;
  };
})();
