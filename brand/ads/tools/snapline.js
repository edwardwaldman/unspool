// Rule 0 on screen (brand/ads/README.md): while the voice says the snap line (lines.json "snap_shot"), draw the same
// words over the page. Loaded first in <head> by tools/build.py; it wraps whatever window.renderAt the page defines.
(() => {
  const o = window.SNAPLINE; if (!o) return;
  let L = null;
  try { const x = new XMLHttpRequest(); x.open("GET", "tl.json", false); x.send(); L = JSON.parse(x.responseText).lines.find((l) => l.shot === o.shot); } catch (e) { L = null; }
  if (!L) { console.error("snapline: no line " + o.shot + " in tl.json"); return; }
  const words = o.text.split(" ");
  const box = () => {
    let d = document.getElementById("snapline");
    if (!d) {
      d = document.createElement("div"); d.id = "snapline";
      d.style.cssText = `position:fixed;left:0;right:0;top:${o.y}px;z-index:2147483647;text-align:center;pointer-events:none;`;
      document.body.appendChild(d);
    }
    return d;
  };
  const draw = (t) => {
    const d = box(), a = Math.min(1, Math.max(0, (t - L.s + 0.1) / 0.2)) * Math.min(1, Math.max(0, (L.e + 0.45 - t) / 0.2));
    if (a <= 0) { d.innerHTML = ""; return; }
    const u = Math.min(1, Math.max(0, (t - L.s) / Math.max(0.3, L.e - L.s))) * words.length;
    const ws = words.map((w, i) => `<span style="color:${i < u ? "#fff" : "rgba(255,255,255,.5)"}">${w.replace(/^Unspool/, '<b style="color:#d3f05a">Unspool</b>')}</span>`).join(" ");
    d.innerHTML = `<div style="display:inline-block;max-width:620px;opacity:${a};background:rgba(10,14,12,.9);border:3px solid #d3f05a;border-radius:18px;padding:14px 20px;font:700 30px/1.3 Ins,Inter,Arial,sans-serif;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.5)">${ws}<div style="margin-top:6px;font:700 24px Ins,Inter,Arial,sans-serif;color:#d3f05a">unspool.cc</div></div>`;
  };
  let inner = null;
  Object.defineProperty(window, "renderAt", {
    configurable: true,
    get: () => (inner ? (t) => { const r = inner(t); draw(t); return r; } : undefined),
    set: (f) => { inner = f; },
  });
})();
