
// ================= "The Painting · Part 2" (path B): you dump him =================
// Follows The Painting (Part 1, brand/ads/shorts/rage-stolen-painting): your boyfriend Noah posted your wave painting as his,
// 48,210 likes, an art school (Rhodes Art Institute) messaged him, "Babe, it's basically ours", and he wanted you to paint his
// portfolio. Its poll ("A: Post my time-lapse of painting it · B: Dump him and paint a better one") went B in the Instagram
// comments (3 to 0). Same cast, same looks: you (curly hair, orange shirt), Noah (short hair, navy hoodie), the party room with
// the 🎨 48K LIKES screen. The twist ladder of brand/ads/STORY-RULES.md: you dump him, he laughs, his "jealous ex" post, your art
// teacher likes it, Rhodes shares your wave under his name, your better painting and your comeback with Unspool... and Noah wins
// the scholarship with the sunset from your sketchbook. His taunt, then the poll. Teen audience: no swearing, nothing sexual,
// no violence; the anger is the unfairness.
// words 0-4: the opener "You guys chose: dump him." (its own take); word O + k = word k of the story take = S(k)
const TW = window.TL.words.map((w) => w.start), WE = window.TL.words.map((w) => w.end), VL = window.TL.villain, O = window.TL.open_words;
const S = (k) => TW[O + k], SE = (k) => WE[O + k];
const VEND = window.TL.voice_end, END_T = VEND + 0.9; window.DUR = Math.round((END_T + 2.0) * 30) / 30;
const SH = [["poll", 0], ["walkup", S(0) - 0.06], ["laughs", S(10) - 0.06], ["noahsays", VL.start - 0.12], ["post", S(14) - 0.06], ["rhodes", S(34) - 0.06], ["yours", S(42) - 0.06],
  ["paint", S(49) - 0.06], ["deadline", S(59) - 0.06], ["snap", S(73) - 0.08], ["friday", S(91) - 0.06], ["exam", S(97) - 0.06], ["winner", S(102) - 0.06], ["sketch", S(114) - 0.06],
  ["missing", S(119) - 0.06], ["texts", S(129) - 0.06], ["choice", S(138) - 0.06], ["end", END_T]];
const shot = (n) => SH.find((s) => s[0] === n)[1]; window.SH = SH;
const BLUR = { post: 1, rhodes: 1, snap: 1, winner: 1, texts: 1 };
const LOW = { post: 1, rhodes: 1, snap: 1, winner: 1, texts: 1 };

// ---------- the cast (looks from Part 1's story.json) ----------
const YOU = person({ skin: "f", hair: "#2a1a12", style: "curly", shirt: "#e67e22" });
const NOAH = person({ skin: "b", hair: "#3a2416", style: "short", shirt: "#2c3e50", outfit: "hoodie" });
const ALL = [YOU, NOAH];
const away = (...Ps) => Ps.forEach((P) => P.g.removeFromParent());
const hold = (P, kind, txt) => giveProp(P, txt ? `${kind}:${txt}` : kind);

// ---------- the paintings ----------
const drawWave = (g, w, h) => { const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#f2a65a"); grd.addColorStop(0.44, "#f8d29a"); grd.addColorStop(0.45, "#1e5aa8"); grd.addColorStop(1, "#0b2c62");
  g.fillStyle = grd; g.fillRect(0, 0, w, h); g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(w * 0.72, h * 0.27, w * 0.1, 0, 7); g.fill();
  for (let i = 0; i < 4; i++) { g.strokeStyle = i % 2 ? "#7fc4ff" : "#ffffff"; g.lineWidth = w * 0.022; g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h * (0.56 + i * 0.11) + Math.sin((x / w) * Math.PI * 3 + i) * h * 0.035; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.strokeStyle = "#ffffff"; g.lineWidth = w * 0.045; g.lineCap = "round"; g.beginPath(); g.arc(w * 0.33, h * 0.63, w * 0.17, Math.PI * 0.95, Math.PI * 2.25); g.stroke();
  g.strokeStyle = "#cfe8ff"; g.lineWidth = w * 0.02; g.beginPath(); g.arc(w * 0.33, h * 0.63, w * 0.1, Math.PI * 1.1, Math.PI * 2.1); g.stroke(); };
const drawSunset = (g, w, h, sketch = false) => { g.save(); if (sketch) { g.fillStyle = "#f8f3e4"; g.fillRect(0, 0, w, h); g.globalAlpha = 0.78; }
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#4a2a7a"); grd.addColorStop(0.32, "#e8507a"); grd.addColorStop(0.58, "#ffb04a"); grd.addColorStop(0.59, "#3a2a5a"); grd.addColorStop(1, "#1a1030");
  g.fillStyle = grd; if (sketch) g.fillRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84); else g.fillRect(0, 0, w, h);
  g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(w * 0.5, h * 0.585, w * 0.17, Math.PI, 0); g.fill();
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,200,120,${0.8 - i * 0.11})`; g.fillRect(w * (0.36 + i * 0.012), h * (0.62 + i * 0.045), w * (0.28 - i * 0.024), h * 0.014); }
  g.fillStyle = "#1a1030"; g.beginPath(); g.moveTo(w * (sketch ? 0.08 : 0), h * 0.6); g.lineTo(w * 0.22, h * 0.5); g.lineTo(w * 0.34, h * 0.6); g.fill();
  g.restore(); if (sketch) { g.strokeStyle = "#3a3a3a"; g.lineWidth = 2; g.globalAlpha = 0.5; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(w * 0.1 + i * w * 0.06, h * 0.12); g.lineTo(w * 0.06 + i * w * 0.06, h * 0.3); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = "#3a3a3a"; g.font = `700 ${w * 0.05}px Arc`; g.textAlign = "right"; g.fillText("sunset study · mine ♡", w * 0.9, h * 0.97); g.textAlign = "left"; } };
const drawNew = (g, w, h, k = 1) => { // "bigger, brighter, all yours": a girl with curly hair facing a huge sun over the sea
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, "#19c3b0"); grd.addColorStop(0.5, "#ffd23f"); grd.addColorStop(1, "#ff5a8a"); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff6c8"; g.beginPath(); g.arc(w * 0.62, h * 0.38, w * 0.26, 0, 7); g.fill(); g.fillStyle = "#ff9a3a"; g.beginPath(); g.arc(w * 0.62, h * 0.38, w * 0.2, 0, 7); g.fill();
  for (let i = 0; i < 5; i++) { g.fillStyle = ["#1e5aa8", "#19c3b0", "#ff5a8a", "#1e5aa8", "#7a3ad0"][i]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.62 + i * 0.08) + Math.sin((x / w) * 7 + i * 1.3) * h * 0.03); g.lineTo(w, h); g.fill(); }
  g.fillStyle = "#2a1a12"; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w * 0.22 + Math.cos(i * 0.7) * w * 0.06, h * 0.5 + Math.sin(i * 0.7) * h * 0.05, w * 0.045, 0, 7); g.fill(); }
  g.fillStyle = "#e67e22"; g.beginPath(); g.ellipse(w * 0.22, h * 0.72, w * 0.09, h * 0.12, 0, 0, 7); g.fill();
  if (k < 1) { g.fillStyle = "#f6f2e8"; const bands = 8; for (let b = 0; b < bands; b++) { const kb = clamp(k * bands * 1.25 - b * 1.25); g.fillRect(w * kb, (h / bands) * b, w * (1 - kb) + 1, h / bands + 1); } } };
const waveTex = canvasTex(400, 500, drawWave), sunsetTex = canvasTex(400, 500, (g, w, h) => drawSunset(g, w, h)), sketchTex = canvasTex(400, 500, (g, w, h) => drawSunset(g, w, h, true));
const newTex = canvasTex(400, 500, (g, w, h) => drawNew(g, w, h, 1));
const WAVE_URL = waveTex.userData.c.toDataURL("image/jpeg", 0.9), SKETCH_URL = sketchTex.userData.c.toDataURL("image/jpeg", 0.9);
// a framed canvas (stands on an easel or is held up)
const canvasP = (tex, w = 1.6, h = 2.0) => { const g = new THREE.Group(); box(w + 0.1, h + 0.1, 0.08, M("#e8dcc0"), 0, 0, -0.03, g); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })); p.position.z = 0.02; g.add(p); return g; };
const easel = (s, x, z, ry, tex, w = 1.6, h = 2.0) => { const g = new THREE.Group(); const wood = M("#a0703a");
  for (const sx of [-1, 1]) { const l = box(0.08, 4.2, 0.08, wood, sx * 0.62, 2.0, 0, g); l.rotation.z = -sx * 0.13; } { const b = box(0.08, 3.9, 0.08, wood, 0, 1.9, -0.7, g); b.rotation.x = -0.32; }
  box(1.6, 0.08, 0.22, wood, 0, 1.3, 0.08, g); const c = canvasP(tex, w, h); c.position.set(0, 1.35 + h / 2, 0.12); c.rotation.x = -0.08; g.add(c); g.position.set(x, 0, z); g.rotation.y = ry; s.add(g); return g; };

// ---------- sets ----------
// the party room (Part 1's set): the 🎨 48K LIKES screen, string lights, the couch; a few guests
const PARTY = getSet("party"); const party = PARTY.s;
const guests = [[-4.6, -1.0, 0.7], [-5.6, 0.4, 1.0], [4.6, -0.6, -0.8], [5.6, -2.0, -0.6], [-3.4, -2.8, 0.4], [3.4, -3.0, -0.3]];
const partyOn = (stare = false, board = true) => { drawBoard(board ? ["🎨 48K LIKES"] : [""], "screen"); guests.forEach(([x, z, ry], i) => { const P = extra(i); put(P, party, x, z, ry); if (stare) faceTo(P, 0, 0.4); P.setFace(stare ? (i % 2 ? "shock" : "whisper") : "happy"); }); };
const sketchbook = new THREE.Group(); box(0.62, 0.8, 0.08, M("#2a6a5a"), 0, 0, 0, sketchbook); box(0.56, 0.74, 0.02, M("#f8f3e4"), 0.02, 0, 0.05, sketchbook);
// the art room: easels with canvases, a paint table, your new painting on the front easel
const art = mkScene("#efe8da"); lightsOf(art, true, 1.0); floorWalls(art, "#b9a888", "#f1ebe0", "#e6dfd2");
{ const sp = canvasTex(256, 256, (g) => { g.fillStyle = "#f1ebe0"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 40; i++) { g.fillStyle = ["#ff5a8a", "#19c3b0", "#ffd23f", "#1e5aa8", "#e67e22"][i % 5]; g.globalAlpha = 0.5; g.beginPath(); g.arc(rnd(i) * 256, rnd(i + 3) * 256, 3 + rnd(i + 9) * 9, 0, 7); g.fill(); } });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.6), new THREE.MeshStandardMaterial({ map: sp, roughness: 0.9 })); w.position.set(0, 5.6, -4.08); art.add(w); }
for (const [x, c] of [[-5.6, "#1e5aa8"], [-4.1, "#ff5a8a"], [4.3, "#19c3b0"], [5.8, "#ffd23f"]]) easel(art, x, -2.8, 0, canvasTex(64, 80, (g) => { g.fillStyle = c; g.fillRect(0, 0, 64, 80); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(32, 34, 16, 0, 7); g.fill(); }), 1.2, 1.5);
table(art, -2.6, 1.6, 2.4, 1.2, "#d8cdb8"); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 12), M(["#ff5a8a", "#19c3b0", "#ffd23f", "#1e5aa8", "#e67e22", "#7a3ad0"][i])); c.position.set(-3.4 + i * 0.32, 1.53, 1.6 + (i % 2) * 0.25); art.add(c); }
const newPaint = canvasTex(400, 500, (g, w, h) => drawNew(g, w, h, 0));
const mainEasel = easel(art, 0.9, -0.6, -0.25, newPaint, 1.8, 2.25);
const brush = () => { const g = new THREE.Group(); box(0.05, 0.6, 0.05, M("#a0703a"), 0, 0.25, 0, g); box(0.07, 0.12, 0.07, M("#ff5a8a"), 0, 0.58, 0, g); return g; };
PROPS.brush = brush; PROPS.sketchbook = () => { const g = new THREE.Group(); const s = sketchbook.clone(); s.position.y = 0.3; g.add(s); return g; };
// the exam / hand-in desk at Rhodes: a classroom with the board
const exam = getSet("classroom").s;

// ---------- the snap-a-page beat: your art history notes → reels + quizzes ----------
const drawNotes = (g, w, h) => { const s = w / 256; g.fillStyle = "#fbf8ee"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c9dcf2"; g.lineWidth = 1.5 * s; for (let y = 54; y < 336; y += 22) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  g.strokeStyle = "#f0a0a0"; g.beginPath(); g.moveTo(26 * s, 0); g.lineTo(26 * s, h); g.stroke();
  g.fillStyle = "#1d3f9a"; g.textAlign = "left"; g.font = `800 ${19 * s}px Arc`; g.fillText("Art History", 34 * s, 40 * s);
  g.fillStyle = "#24314f"; g.font = `700 ${13 * s}px Arc`;
  [["Starry Night: van Gogh, 1889", 76], ["Impressionism: Monet,", 108], ["  Impression, Sunrise (1872)", 130], ["Mona Lisa: Leonardo", 164], ["  da Vinci (Renaissance)", 186], ["The Great Wave:", 222], ["  Hokusai, woodblock print", 244], ["warm vs cool colors!", 278]].forEach(([l, y]) => g.fillText(l, 34 * s, y * s));
  g.strokeStyle = "#e6402e"; g.lineWidth = 2.5 * s; g.strokeRect(30 * s, 208 * s, 200 * s, 44 * s);
  g.strokeStyle = "#24314f"; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(196 * s, 312 * s, 40 * s, 15 * s, 0, 0, 7); g.stroke(); g.font = `800 ${12 * s}px Arc`; g.fillText("exam FRI!", 168 * s, 316 * s); };
const notesTex = canvasTex(256, 336, drawNotes); const camNotes = canvasTex(264, 346, drawNotes);
const notesPage = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.13), new THREE.MeshStandardMaterial({ map: notesTex, roughness: 0.9 })); notesPage.rotation.set(-Math.PI / 2, 0, 0.08); notesPage.position.set(0.45, 1.575, 1.25); room.add(notesPage);
const PFOOT = (g) => { g.fillStyle = "rgba(255,255,255,.75)"; g.font = "800 24px Arc"; g.textAlign = "center"; g.fillText("unspool.cc", 180, 712); g.textAlign = "left"; };
const REELS = [["THE STARRY NIGHT", "Vincent van Gogh painted it in 1889: the view from his window."], ["IMPRESSIONISM", "Named after Monet's Impression, Sunrise (1872): light over detail."], ["THE GREAT WAVE", "Hokusai's woodblock print, about 1831. Warm vs cool colors."]];
const drawReels = (k) => { const { g } = phoneTex.userData; g.fillStyle = "#08110e"; g.fillRect(0, 0, 360, 740);
  const n = Math.min(2, Math.floor(k * 3)), f = k * 3 - n, slide = n < 2 && f > 0.82 ? ease((f - 0.82) / 0.18) : 0;
  for (let j = 0; j < 2; j++) { const idx = Math.min(2, n + j), y = (j - slide) * 740; if (y > 740) continue; const [hd, body] = REELS[idx];
    g.save(); g.translate(0, y); g.fillStyle = "#08110e"; g.fillRect(0, 0, 360, 740);
    for (let q = 0; q < 3; q++) { g.fillStyle = q <= idx ? "#b6f24a" : "rgba(255,255,255,.25)"; g.fillRect(16 + q * 112, 22, 104, 6); }
    g.fillStyle = "#b6f24a"; g.font = "800 28px Arc"; g.textAlign = "left"; g.fillText(hd, 26, 120);
    g.fillStyle = "#f4f4ea"; g.font = "800 36px Arc"; const ws = body.split(" "); let line = "", ly = 190; for (const w of ws) { if (g.measureText(line + w).width > 300) { g.fillText(line, 26, ly); line = ""; ly += 48; } line += w + " "; } g.fillText(line, 26, ly);
    g.strokeStyle = "#b6f24a"; g.lineWidth = 6; g.beginPath(); g.moveTo(26, ly + 34); g.lineTo(26 + 260 * clamp(f * 1.4), ly + 34); g.stroke(); g.restore(); }
  PFOOT(g); phoneTex.needsUpdate = true; };
const drawQuiz = (k) => { const { g } = phoneTex.userData; g.fillStyle = "#08110e"; g.fillRect(0, 0, 360, 740); g.textAlign = "left";
  g.fillStyle = "#b6f24a"; g.font = "800 28px Arc"; g.fillText("QUIZ · 1 of 5", 26, 90);
  g.fillStyle = "#f4f4ea"; g.font = "800 34px Arc"; ["Who painted", "The Starry Night?"].forEach((l, i) => g.fillText(l, 26, 156 + i * 46));
  ["Claude Monet", "Vincent van Gogh", "Leonardo da Vinci"].forEach((o, i) => { const right = i === 1 && k > 0.5; g.fillStyle = right ? "#b6f24a" : "rgba(255,255,255,.1)"; g.beginPath(); g.roundRect(22, 270 + i * 100, 316, 80, 16); g.fill();
    g.fillStyle = right ? "#08110e" : "#f4f4ea"; g.font = "800 27px Arc"; g.fillText(o + (right ? "  ✓" : ""), 40, 320 + i * 100); });
  if (k > 0.5) { g.fillStyle = "#b6f24a"; g.font = "800 30px Arc"; g.fillText("Correct!", 26, 600); }
  if (k > 0.35 && k < 0.95) { const r = 20 + (k - 0.35) * 120; g.strokeStyle = `rgba(255,255,255,${1 - (k - 0.35) / 0.6})`; g.lineWidth = 6; g.beginPath(); g.arc(200, 410, r, 0, 7); g.stroke(); }
  PFOOT(g); phoneTex.needsUpdate = true; };
const drawCamera = (flash = 0, press = 0) => { const { g } = phoneTex.userData; g.fillStyle = "#121212"; g.fillRect(0, 0, 360, 740);
  g.save(); g.translate(180, 336); g.rotate(-0.04); g.drawImage(camNotes.userData.c, -132, -173, 264, 346); g.restore();
  g.strokeStyle = "#d3f05a"; g.lineWidth = 6; g.lineCap = "round"; const c = (x, y, dx, dy) => { g.beginPath(); g.moveTo(x, y + dy * 36); g.lineTo(x, y); g.lineTo(x + dx * 36, y); g.stroke(); };
  c(30, 136, 1, 1); c(330, 136, -1, 1); c(30, 536, 1, -1); c(330, 536, -1, -1);
  g.fillStyle = "rgba(255,255,255,.92)"; g.font = "800 26px Arc"; g.textAlign = "center"; g.fillText("Take a picture", 180, 90);
  g.fillStyle = "#fff"; g.beginPath(); g.arc(180, 640, 40, 0, 7); g.fill(); g.fillStyle = "#121212"; g.beginPath(); g.arc(180, 640, 33, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(180, 640, 29 - press * 6, 0, 7); g.fill(); g.textAlign = "left";
  if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, 360, 740); }
  phoneTex.needsUpdate = true; };
const drawUpload = (k) => { const { g } = phoneTex.userData; g.fillStyle = "#08110e"; g.fillRect(0, 0, 360, 740); g.textAlign = "left";
  g.fillStyle = "#b6f24a"; g.font = "800 34px Arc"; g.fillText("unspool.cc", 26, 76); g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.roundRect(22, 120, 316, 150, 18); g.fill();
  g.drawImage(camNotes.userData.c, 44, 146, 60, 80); g.fillStyle = "#f4f4ea"; g.font = "700 26px Arc"; g.fillText("Photo · 1 page", 118, 180); g.fillStyle = "#9aa"; g.font = "700 22px Arc"; g.fillText("art history notes", 118, 214);
  g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(22, 320, 316, 14); g.fillStyle = "#b6f24a"; g.fillRect(22, 320, 316 * clamp(k * 1.25), 14);
  g.fillStyle = "#f4f4ea"; g.font = "800 32px Arc"; if (k > 0.8) { g.fillText("Reels + quizzes", 22, 392); g.fillText("ready ✓", 22, 434); } else { g.fillText("Turning your photo", 22, 392); g.fillText("into reels + quizzes…", 22, 434); }
  PFOOT(g); phoneTex.needsUpdate = true; };
const SNAP = S(79) + 0.05, REEL_T = S(84) - 0.04, QUIZ_T = S(88) - 0.04;   // shutter on "picture", reels on "Unspool", quiz on "reels"
const phoneAt = (t) => { if (t < SNAP + 0.12) drawCamera(t > SNAP ? clamp((t - SNAP) / 0.08) : 0, clamp((t - (SNAP - 0.14)) / 0.14));
  else if (t < SNAP + 0.3) { drawUpload(0); const { g } = phoneTex.userData; g.fillStyle = `rgba(255,255,255,${1 - (t - SNAP - 0.12) / 0.18})`; g.fillRect(0, 0, 360, 740); phoneTex.needsUpdate = true; }
  else if (t < REEL_T) drawUpload(clamp((t - SNAP - 0.3) / (REEL_T - SNAP - 0.45)));
  else if (t < QUIZ_T) drawReels(0.62 * clamp((t - REEL_T) / (QUIZ_T - REEL_T)));
  else drawQuiz(clamp((t - QUIZ_T) / 0.7)); };
// Rhodes' winner post: Noah holding your sunset in the art room (rendered into its own canvas)
const glc = document.getElementById("gl");
let WIN_URL = null; const winCv = document.createElement("canvas"); winCv.width = 300; winCv.height = 300;
const winPhoto = () => { if (WIN_URL) return; put(NOAH, art, -1.2, 0.2, 0.2); NOAH.setFace("grin"); NOAH.pose({ la: [-1.3, 0.25], ra: [-1.3, -0.25] }); const c = canvasP(sunsetTex, 1.5, 1.85); c.position.set(-1.0, 2.0, 1.0); c.rotation.y = 0.2; art.add(c);
  mainEasel.visible = false; cam(v3(-0.6, 3.1, 7.0), v3(-1.0, 2.6, 0.2), 40); renderer.render(art, camera); winCv.getContext("2d").drawImage(glc, 0, 280, 720, 720, 0, 0, 300, 300); away(NOAH); c.removeFromParent(); mainEasel.visible = true; WIN_URL = winCv.toDataURL(); };

const SC = {
  walkup(lt) { // so you walk up to Noah and say: "We're done."
    partyOn(lt > 1.2, false); const t = shot("walkup") + lt, k = clamp(lt / 1.15);
    put(NOAH, party, 0.95, -0.5, -0.55); NOAH.setFace(lt > 1.6 ? "shock" : "smug"); NOAH.pose({ ra: [-1.35, -0.3] }); hold(NOAH, "phone"); uprightProp(NOAH);
    put(YOU, party, mix(-1.45, -0.7, ease(k)), mix(1.2, 0.35, ease(k)), 0.75); if (lt > 0.03 && k < 1) walk(YOU, t, 0.9); else YOU.pose(lt > 1.4 ? { ra: [-1.5, 0.25] } : {}); YOU.setFace(lt > 1.0 ? "angry" : "determined");
    drift(lt / 2.4, v3(-0.25, 3.5, 10.2), v3(0.0, 3.45, 8.4), v3(-0.25, 3.0, 0), v3(0.1, 3.0, 0), 40); return party; },
  laughs(lt) { // but he just laughs
    partyOn(true); const t = shot("laughs") + lt; put(NOAH, party, 1.15, -0.5, -0.55); NOAH.setFace("grin"); NOAH.g.rotation.x = -0.12 * Math.abs(Math.sin(t * 8)); NOAH.pose({ la: [-0.5, 0.3], ra: [-0.6, -0.3] });
    put(YOU, party, -0.75, 0.35, 0.75); YOU.setFace("hurt");
    drift(lt / 1.2, v3(0.4, 3.5, 7.2), v3(0.4, 3.45, 6.7), v3(0.3, 3.0, -0.2), v3(0.35, 3.0, -0.2), 40); return party; },
  noahsays(lt) { // Noah (Will): "Nobody even knows your name."
    partyOn(true); put(NOAH, party, 1.15, -0.5, -0.55); NOAH.setFace(lt > 0.4 ? "smug" : "grin"); NOAH.pose({ la: [-0.4, 0.9], ra: [-0.4, -0.9] }); if (Math.floor(lt * 7) % 2) NOAH.talk();
    put(YOU, party, -0.75, 0.35, 0.75); front(NOAH, 2.2, 0.15, 0, 34); clearView(NOAH); return party; },
  post(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("hurt"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  rhodes(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  yours(lt) { // your wave. With his name on it.
    sit(YOU, true); put(YOU, room, 0.45, -0.25, 0.25); YOU.setFace(lt > 0.5 ? "angry" : "shock"); YOU.pose({ la: [-1.1, 0.3], ra: [-1.25, -0.3] }); hold(YOU, "phone"); uprightProp(YOU);
    glow.intensity = 2.5; glow.position.set(0.5, 2.6, 1.4); front(YOU, 2.0, 0.1, 0.1, 34); return room; },
  paint(lt) { // so you start a better one: bigger, brighter, all yours
    const t = shot("paint") + lt, k = clamp((t - S(51)) / (S(58) + 0.4 - S(51))); const { g, c } = newPaint.userData; drawNew(g, c.width, c.height, k); newPaint.needsUpdate = true;
    put(YOU, art, -0.4, 0.5, 2.3); YOU.setFace(lt > 1.8 ? "happy" : "determined"); YOU.pose({ ra: [-1.7 + Math.sin(t * 9) * 0.25, -0.5 + Math.cos(t * 9) * 0.2] }); hold(YOU, "brush");
    drift(lt / 2.6, v3(-2.6, 3.6, 5.6), v3(-2.2, 3.5, 5.0), v3(0.3, 2.9, -0.4), v3(0.4, 2.9, -0.5), 42); return art; },
  deadline(lt) { // but Rhodes wants it by Friday, and you still have an art history exam
    const { g, c } = newPaint.userData; drawNew(g, c.width, c.height, 1); newPaint.needsUpdate = true;
    put(YOU, art, -0.6, 1.0, 0.4); YOU.setFace(lt > 1.0 ? "worried" : "neutral"); YOU.head.rotation.y = -0.2;
    drift(lt / 2.6, v3(-0.2, 3.6, 6.4), v3(-0.25, 3.5, 5.9), v3(0.0, 2.9, -0.2), v3(0.0, 2.9, -0.2), 42); return art; },
  snap(lt) { sit(YOU, true); put(YOU, room, 0.45, -0.25, 0); YOU.setFace("determined"); YOU.pose({ la: [-1.0, 0.3], ra: [-1.25, -0.3] }); YOU.head.rotation.x = 0.45; phoneAt(shot("snap") + lt);
    glow.intensity = 3; glow.position.set(0.45, 2.6, 1.6); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  friday(lt) { // Friday, you hand in the painting
    put(YOU, art, -0.2, 0.9, 0.2); YOU.setFace("happy"); YOU.pose({ la: [-1.3, 0.3], ra: [-1.3, -0.3] }); mainEasel.visible = false; const c = canvasP(newTex, 1.5, 1.85); c.position.set(-0.05, 2.1, 1.75); c.rotation.y = 0.2; art.add(c); SC._held = c;
    drift(lt / 1.6, v3(0.4, 3.4, 7.4), v3(0.35, 3.35, 6.8), v3(-0.1, 2.8, 0.6), v3(-0.1, 2.8, 0.6), 40); return art; },
  exam(lt) { // and ace the exam. Ninety-six.
    drawBoard([""], "white"); put(YOU, exam, 0, 1.6, 0); YOU.setFace(lt > 0.6 ? "happy" : "determined"); YOU.pose(lt > 0.8 ? { la: [-2.9, -0.3], ra: [-2.9, 0.3] } : {});
    drift(lt / 1.4, v3(0.3, 4.4, 7.4), v3(0.2, 4.3, 6.8), v3(0, 3.0, 0.2), v3(0, 3.0, 0.2), 42); return exam; },
  winner(lt) { winPhoto(); put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  sketch(lt) { // your sunset, from your sketchbook (sepia)
    sit(YOU, true); put(YOU, room, 0.45, -0.25, 0.25); YOU.setFace("cry"); front(YOU, 2.2, 0.1, 0.1, 34); return room; },
  missing(lt) { // the one that went missing the night you dumped him (sepia flashback: Noah slips it into his hoodie)
    partyOn(false, false); const k = clamp(lt / 1.6); put(YOU, party, mix(1.4, 3.0, k), mix(-0.6, -2.4, k), Math.PI - 0.6); walk(YOU, shot("missing") + lt, 0.9); YOU.setFace("angry");
    put(NOAH, party, -0.5, 0.6, 0.15); NOAH.setFace("smug"); NOAH.pose({ ra: [-1.1 + 0.3 * k, -0.2], headTurn: 0.55 }); hold(NOAH, "sketchbook"); uprightProp(NOAH);
    drift(lt / 2.0, v3(-0.9, 3.5, 7.0), v3(-0.8, 3.45, 6.5), v3(0.3, 2.9, -0.4), v3(0.3, 2.9, -0.4), 40); return party; },
  texts(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace(lt > 1.0 ? "angry" : "shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  choice(lt) { // send Rhodes your sketchbook... or call him out at the award show? You, the sketchbook in hand, by your new painting
    const { g, c } = newPaint.userData; drawNew(g, c.width, c.height, 1); newPaint.needsUpdate = true;
    put(YOU, art, -0.5, 0.9, 0.2); YOU.setFace(lt > 1.6 ? "determined" : "angry"); YOU.pose({ ra: [-1.25, 0.1] }); hold(YOU, "sketchbook"); uprightProp(YOU); const k = lt / 3.7;
    cam(v3(-0.1 - k * 0.2, 3.5, 6.0 - k * 0.6), v3(0.0, 3.0, -0.2), 40); return art; },
  end(lt) { put(YOU, party, 0, -0.6, 0); partyOn(false, false); YOU.setFace("happy"); YOU.pose({ la: [-1.45, -0.15], ra: [-1.45, 0.15] });
    party.add(sign); sign.position.set(0, 2.05 + Math.sin(lt * 4) * 0.02 - 0.3 * (1 - outBack(lt / 0.3)), 0.75); sign.rotation.set(0, 0, Math.sin(lt * 3) * 0.02);
    cam(v3(0, 3.0, 8.4 - lt * 0.3), v3(0, 3.2, -0.2), 40); return party; },
};
SC.poll = () => SC.walkup(0);   // the PREVIOUSLY card sits on the reel's actual first frame (opener_bg "first-frame")

// ---------------- overlay ----------------
const ov = document.getElementById("ov");
const R = "#ff5a4a", Y = "#ffd23f", P = "#ff7ac8", B = "#5fb8ff", G = "#3df07a";
const c = (col, s) => `<b style="color:${col}">${s}</b>`;
const CHS = [[-5, "YOU GUYS CHOSE:"], [-2, c(R, "DUMP HIM.")], [0, "SO YOU WALK"], [3, `UP TO ${c(R, "NOAH")}`], [6, "AND SAY:"], [8, c(Y, "“WE'RE DONE.”")], [10, "BUT HE JUST"], [13, c(R, "LAUGHS.")],
  [14, "THAT NIGHT,"], [16, "HE POSTS:"], [18, "“HAD TO CUT OFF"], [22, `A ${c(R, "JEALOUS EX.”")}`], [25, c(R, "FORTY THOUSAND")], [27, "LIKES."], [28, "EVEN YOUR"], [30, c(Y, "ART TEACHER")], [32, "LIKES IT."],
  [34, `THEN ${c(B, "RHODES")}`], [36, c(B, "ART INSTITUTE")], [38, "SHARES HIS"], [40, "WAVE PAINTING."], [42, c(Y, "YOUR WAVE.")], [44, "WITH HIS NAME"], [47, c(R, "ON IT.")],
  [49, "SO YOU START"], [52, "A BETTER ONE:"], [55, c(Y, "BIGGER,")], [56, c(P, "BRIGHTER,")], [57, c(G, "ALL YOURS.")], [59, `BUT ${c(B, "RHODES")}`], [61, "WANTS IT"], [63, c(R, "BY FRIDAY,")],
  [65, "AND YOU STILL HAVE"], [69, c(Y, "AN ART HISTORY EXAM.")], [73, "SO EVERY NIGHT,"], [76, `YOU TAKE A ${c(G, "PICTURE")}`], [80, "OF YOUR NOTES,"], [83, `AND ${c(G, "UNSPOOL")}`], [85, "TURNS THEM INTO"], [88, `${c(G, "REELS")} AND ${c(G, "QUIZZES.")}`],
  [91, "FRIDAY,"], [92, "YOU HAND IN"], [95, "THE PAINTING,"], [97, `AND ${c(G, "ACE")} THE EXAM.`], [101, c(G, "NINETY-SIX.")], [102, "BUT MONDAY,"], [104, `${c(B, "RHODES")} POSTS ITS`], [107, "SCHOLARSHIP WINNER."],
  [109, c(R, "NOAH.")], [110, "WITH A"], [112, "SUNSET PAINTING."], [114, c(Y, "YOUR SUNSET,")], [116, "FROM YOUR"], [118, c(Y, "SKETCHBOOK.")], [119, "THE ONE THAT"], [122, c(R, "WENT MISSING")], [124, "THE NIGHT YOU"], [127, c(R, "DUMPED HIM.")],
  [129, `THEN ${c(R, "NOAH")} TEXTS YOU:`], [133, "“THANKS FOR"], [135, c(R, "THE PORTFOLIO,")], [137, c(R, "BABE.”")], [138, "DO YOU SEND"], [141, `RHODES ${c(G, "YOUR SKETCHBOOK...")}`],
  [144, "OR CALL HIM OUT"], [148, `AT ${c(R, "THE AWARD SHOW?")}`]];
const CH = CHS.map(([k, h]) => [O + k, h]);
const VCH = [[0, "“NOBODY EVEN"], [2, `KNOWS ${c(R, "YOUR NAME.”")}`]];
const capBox = (html, k, low, label = "") => `<div style="position:absolute;left:${low ? 70 : 90}px;right:${low ? 70 : 90}px;top:${low ? 850 : 800}px;text-align:center;transform:scale(${0.75 + 0.25 * outBack(k)})">${label}<span style="color:#fff;font:800 ${low ? 54 : 62}px/1.1 Arc;-webkit-text-stroke:${low ? 11 : 12}px #000;paint-order:stroke fill;text-shadow:0 5px 0 #000">${html}</span></div>`;
const capHtml = (t, name) => { if (t < TW[0] - 0.03 || t > VEND + 0.3) return "";
  if (t >= VL.start - 0.05 && t < shot("post")) { let cv = null; for (const x of VCH) if (t >= VL.words[x[0]].start - 0.03) cv = x; if (!cv) cv = VCH[0];
    return capBox(cv[1], clamp((t - VL.words[cv[0]].start + 0.03) / 0.12), false, `<div style="margin-bottom:8px"><span style="background:#2c3e50;color:#fff;font:800 30px Arc;padding:4px 16px;border-radius:10px">NOAH</span></div>`); }
  let ch = null; for (const x of CH) if (t >= TW[x[0]] - 0.03) ch = x; if (!ch) return "";
  return capBox(ch[1], clamp((t - TW[ch[0]] + 0.03) / 0.12), LOW[name]); };
const card = (letter, text, col, k) => `<div style="display:flex;align-items:center;gap:16px;margin:14px 0;padding:16px 20px;border-radius:20px;background:rgba(255,255,255,.94);color:#111;font:800 34px/1.12 Arc;transform:scale(${0.6 + 0.4 * outBack(k)});opacity:${clamp(k * 3)};box-shadow:0 8px 20px rgba(0,0,0,.35)"><span style="display:inline-flex;align-items:center;justify-content:center;width:62px;height:62px;flex:none;border-radius:50%;background:${col};color:#fff">${letter}</span><span>${text}</span></div>`;
const pick = (letter, text, col, on, k) => `<div style="display:flex;align-items:center;gap:18px;margin:14px 0;padding:18px 22px;border-radius:20px;background:${on ? col : "rgba(255,255,255,.94)"};color:${on ? "#fff" : "#111"};font:800 30px/1.1 Arc;transform:scale(${0.6 + 0.4 * outBack(k)});opacity:${clamp(k * 3)};box-shadow:0 8px 20px rgba(0,0,0,.35)"><span style="display:inline-flex;align-items:center;justify-content:center;width:58px;height:58px;flex:none;border-radius:50%;background:${on ? "rgba(255,255,255,.25)" : col};color:#fff">${letter}</span><span>${text}</span>${on ? '<span style="margin-left:auto;padding-left:10px">✓</span>' : ""}</div>`;
const tag = (txt, lt, bg = "#ffd23f", fg = "#111", top = 170, fs = 34) => `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center"><span style="display:inline-block;background:${bg};color:${fg};font:800 ${fs}px Arc;padding:8px 18px;border-radius:10px;opacity:${clamp(lt * 4)};transform:scale(${0.7 + 0.3 * outBack(clamp(lt / 0.25))})">${txt}</span></div>`;
const PH = { l: 212, t: 215, w: 296, h: 610 };
const phoneFrame = (inner, a = 1, pop = 1) => `<div id="ph" style="position:absolute;left:${PH.l}px;top:${PH.t}px;width:${PH.w}px;height:${PH.h}px;border-radius:38px;background:#000;border:6px solid #1c1c1c;box-shadow:0 20px 50px rgba(0,0,0,.6);overflow:hidden;opacity:${a};transform:scale(${pop});transform-origin:50% 50%">${inner}</div>`;
const bub = (txt, mine, kk = 1) => `<div style="display:flex;justify-content:${mine ? "flex-end" : "flex-start"};margin:8px 0;opacity:${clamp(kk * 4)};transform:scale(${0.6 + 0.4 * outBack(kk)});transform-origin:${mine ? "100%" : "0%"} 50%"><span style="max-width:205px;background:${mine ? "#2f7bf6" : "#e5e5ea"};color:${mine ? "#fff" : "#111"};font:700 22px/1.25 Arc;padding:9px 14px;border-radius:18px">${txt}</span></div>`;
const stamp = (s) => `<div style="text-align:center;font:800 14px Arc;color:#999;margin:10px 0 4px">${s}</div>`;
const chatHead = (letter, col, who) => `<div style="background:#f2f2f6;padding:34px 0 10px;text-align:center;border-bottom:1px solid #ddd"><span style="display:inline-flex;width:46px;height:46px;border-radius:50%;background:${col};color:#fff;font:800 24px/46px Arc;justify-content:center">${letter}</span><div style="font:800 17px Arc;color:#111;margin-top:4px">${who}</div></div>`;
const igHead = (letter, grad, user, check = false) => `<div style="display:flex;align-items:center;gap:10px;padding:38px 14px 10px"><span style="display:inline-flex;width:40px;height:40px;border-radius:50%;background:${grad};color:#fff;font:800 20px/40px Arc;justify-content:center">${letter}</span><span style="font:800 19px Arc;color:#111">${user}${check ? ' <span style="color:#2f7bf6">✓</span>' : ""}</span></div>`;
// Noah's post: "had to cut off a jealous ex", the likes count to 40,000 on "Forty thousand", your art teacher's like on "Even"
const noahPost = (t) => { const kl = clamp((t - S(25) + 0.1) / 0.9), likes = Math.round(40000 * ease(kl)), kt = clamp((t - S(28) + 0.08) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("N", "linear-gradient(45deg,#2c3e50,#5a7a9a)", "noah.creates")}
    <div style="height:284px;background:linear-gradient(160deg,#1a1230,#3a3260);display:flex;align-items:center;justify-content:center;text-align:center;color:#fff;font:800 30px/1.25 Arc;padding:0 22px">had to cut off<br>a jealous ex 💅</div>
    <div style="padding:10px 14px;font:800 20px Arc;color:#111">♥ ${likes.toLocaleString("en-US")} likes</div>
    <div style="margin:6px 12px;padding:10px 12px;background:#fff6d6;border-radius:12px;font:700 18px/1.3 Arc;color:#111;opacity:${clamp(kt * 3)};transform:scale(${0.7 + 0.3 * outBack(kt)});transform-origin:0 50%">liked by <b>ms.reyes.art</b><br><span style="color:#c08a10">your art teacher</span></div></div>`; };
// Rhodes shares the wave, credited to Noah; his name lights up red on "name"
const rhodesPost = (t) => { const kn = t > S(44) - 0.05;
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("R", "#8a1f2e", "rhodesartinstitute", true)}
    <img src="${WAVE_URL}" style="width:100%;height:300px;object-fit:cover;display:block">
    <div style="padding:10px 14px;font:800 18px Arc;color:#111">♥ 12,480 likes</div><div style="padding:0 14px;font:700 19px/1.3 Arc;color:#111"><b>rhodesartinstitute</b> student spotlight 🌊 this wave by <b style="color:${kn ? "#e6402e" : "#111"};background:${kn ? "#ffe0dc" : "transparent"};border-radius:6px;padding:0 4px">@noah.creates</b> 🔥</div></div>`; };
// Rhodes' winner post: blurred until "Noah."
const winnerPost = (t) => { const sharp = t > S(109) - 0.06, kn = clamp((t - S(109) + 0.06) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("R", "#8a1f2e", "rhodesartinstitute", true)}
    <div style="background:#8a1f2e;color:#ffe9b0;text-align:center;font:800 20px Arc;padding:8px">🏆 SCHOLARSHIP WINNER 🏆</div>
    <img src="${WIN_URL}" style="width:100%;display:block;filter:${sharp ? "none" : "blur(14px) brightness(.9)"}">
    <div style="padding:10px 14px;font:700 19px/1.3 Arc;color:#111;opacity:${sharp ? 1 : 0.15}">congrats <b style="color:#e6402e">@noah.creates</b>! his sunset blew us away 🌅</div>
    <div style="margin:4px 14px;font:800 17px Arc;color:#999;transform:scale(${0.8 + 0.2 * outBack(kn)});transform-origin:0 50%;opacity:${kn}">♥ 31,902 · full ride</div></div>`; };
const noahChat = (t) => { const k = clamp((t - S(133) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${chatHead("N", "#2c3e50", "noah")}<div style="padding:6px 12px">${stamp("Monday 9:41 PM")}
    ${bub("👀", false)}${bub("thanks for the portfolio, babe 🎨", false, k)}</div></div>`; };
const paperCard = (inner, k, rot = -3, top = 170, w = 360) => `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center"><div style="display:inline-block;width:${w}px;background:#fffdf6;border-radius:12px;padding:20px 18px;box-shadow:0 16px 36px rgba(0,0,0,.5);transform:rotate(${rot}deg) scale(${0.6 + 0.4 * outBack(k)});opacity:${clamp(k * 3)}">${inner}</div></div>`;

window.renderAt = (t) => {
  let i = 0; for (let j = 0; j < SH.length; j++) if (t >= SH[j][1]) i = j;
  const [name, t0] = SH[i], lt = t - t0;
  ALL.forEach((P) => { P.g.removeFromParent(); if (P.propObj) { P.propObj.removeFromParent(); P.propObj = null; } sit(P, false); P.head.rotation.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.g.position.y = 0; P.pose(); });
  EXTRAS.forEach((P) => P && P.g.removeFromParent());
  [sign, phone].forEach((o) => o.removeFromParent()); if (SC._held) { SC._held.removeFromParent(); SC._held = null; } mainEasel.visible = true;
  lamp.intensity = 9; glow.intensity = 0;
  const FLASH = name === "sketch" || name === "missing";
  const scene = SC[name](lt);
  glc.style.filter = FLASH ? "sepia(.75) saturate(1.2) brightness(1.2) contrast(.95)" : BLUR[name] ? "blur(4px) brightness(.55)" : name === "poll" ? "brightness(.95) contrast(1.08) saturate(1.12)" : "contrast(1.08) saturate(1.12)";
  renderer.render(scene, camera);
  let h = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) ${FLASH ? 40 : 55}%,rgba(0,0,0,${FLASH ? 0.6 : name === "poll" ? 0.3 : 0.4}) 100%)"></div>`;
  if (name === "poll") { const b = t > TW[3] - 0.03;
    h += `<div style="position:absolute;left:0;right:0;top:150px;text-align:center"><span style="background:#111;color:#fff;font:800 34px Arc;letter-spacing:4px;padding:10px 22px;border-radius:10px">PREVIOUSLY</span></div>`;
    h += `<div style="position:absolute;left:64px;right:64px;top:250px"><div style="text-align:center;color:#fff;font:800 38px Arc;-webkit-text-stroke:6px #000;paint-order:stroke fill;margin-bottom:6px">THE PAINTING · PART 1</div>${pick("A", "POST MY TIME-LAPSE OF PAINTING IT", "#2bb673", false, 1)}${pick("B", "DUMP HIM AND PAINT A BETTER ONE", "#e6402e", b, 1)}</div>`; }
  if (name === "walkup") h += tag("THE PARTY", lt, "#5a3a8a", "#fff", 120, 40);
  if (name === "post") h += phoneFrame(noahPost(t), clamp(lt / 0.15), 0.85 + 0.15 * outBack(clamp(lt / 0.3)));
  if (name === "rhodes") h += phoneFrame(rhodesPost(t), clamp(lt / 0.15), 0.85 + 0.15 * outBack(clamp(lt / 0.3)));
  if (name === "yours") { h += tag("YOUR WAVE.", lt, "#e6402e", "#fff", 150, 56); if (t > S(44) - 0.05) h += tag("HIS NAME ON IT.", t - S(44) + 0.05, "#111", "#fff", 240, 40); }
  if (name === "paint") h += tag("ART ROOM", lt, "#19c3b0", "#08110e", 120, 40);
  if (name === "deadline") { const k1 = clamp(lt / 0.25), k2 = clamp((t - S(69) + 0.1) / 0.25);
    h += paperCard(`<div style="background:#8a1f2e;color:#ffe9b0;font:800 26px Arc;padding:8px;border-radius:6px">RHODES SCHOLARSHIP</div><div style="font:800 30px Arc;color:#222;margin-top:14px">portfolio due</div><div style="font:800 64px/1.1 Arc;color:#e6402e">FRIDAY</div><div style="font:800 30px Arc;color:#1d3f9a;margin-top:12px;opacity:${clamp(k2 * 3)};transform:scale(${0.6 + 0.4 * outBack(k2)})">+ ART HISTORY EXAM</div>`, k1, -2, 160, 400); }
  if (name === "friday") h += tag("FRIDAY", lt, "#1b1f3a", "#fff", 120, 40);
  if (name === "exam") { h += tag("ART HISTORY FINAL", lt, "#1b1f3a", "#fff", 120, 36); if (t > S(101) - 0.08) { const k = clamp((t - S(101) + 0.08) / 0.25); h += paperCard(`<div style="font:800 26px Arc;color:#667">ART HISTORY</div><div style="font:800 110px/1.05 Arc;color:#2bb673">96</div><div style="font:800 34px Arc;color:#1d3f9a">A ✓</div>`, k, -3, 200, 300); } }
  if (name === "winner") h += phoneFrame(winnerPost(t), clamp(lt / 0.15), 0.85 + 0.15 * outBack(clamp(lt / 0.3)));
  if (name === "sketch") { const k = clamp(lt / 0.25); h += tag("YOUR SKETCHBOOK", lt, "#f4e6c8", "#5a4020", 110, 36);
    h += `<div style="position:absolute;left:0;right:0;top:190px;text-align:center"><div style="display:inline-block;background:#2a6a5a;padding:14px;border-radius:10px;box-shadow:0 16px 36px rgba(0,0,0,.5);transform:rotate(-3deg) scale(${0.6 + 0.4 * outBack(k)});opacity:${clamp(k * 3)}"><img src="${SKETCH_URL}" style="width:340px;display:block;border-radius:4px"></div></div>`; }
  if (name === "missing") h += tag("THE NIGHT YOU DUMPED HIM", lt, "#f4e6c8", "#5a4020", 120, 34);
  // the Unspool beat: the phone over your notes page, unspool.cc in a lime chip, "take a picture → reels + quizzes"
  if (name === "snap") { const a = clamp(lt / 0.2), pop = 0.85 + 0.15 * outBack(clamp(lt / 0.3)), lg = t >= S(84) - 0.05 && t < SE(84) + 0.2 ? 1 + 0.1 * Math.sin(clamp((t - S(84) + 0.05) / 0.6) * Math.PI) : 1;
    h += `<div style="position:absolute;left:0;right:0;top:92px;text-align:center;opacity:${a}"><span style="display:inline-block;transform:scale(${lg});background:#b6f24a;color:#08110e;font:800 46px Arc;padding:4px 26px;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.45)">unspool.cc</span></div>
      <div style="position:absolute;left:0;right:0;top:166px;text-align:center;opacity:${a};color:#fff;font:800 32px Arc;-webkit-text-stroke:6px #000;paint-order:stroke fill">take a picture → reels + quizzes</div>`;
    h += phoneFrame("", a, pop); }
  if (name === "texts") h += phoneFrame(noahChat(t), clamp(lt / 0.15), 0.85 + 0.15 * outBack(clamp(lt / 0.3)));
  if (name === "choice") {
    h += `<div style="position:absolute;left:66px;right:66px;top:180px">${card("A", "SEND RHODES YOUR SKETCHBOOK", "#2bb673", clamp((t - S(140) + 0.1) / 0.25))}${card("B", "CALL HIM OUT AT THE AWARD SHOW", "#e6402e", clamp((t - S(145) + 0.1) / 0.25))}</div>`;
    if (t > S(151) + 0.2) h += `<div style="position:absolute;left:0;right:0;top:450px;text-align:center;color:#fff;font:800 44px Arc;-webkit-text-stroke:7px #000;paint-order:stroke fill;transform:scale(${0.7 + 0.3 * outBack((t - S(151) - 0.2) / 0.25)})">COMMENT <span style="color:#3df07a">A</span> OR <span style="color:#ff5a4a">B</span> 👇</div>`; }
  h += capHtml(t, name);
  if (name === "end") h += `<div style="position:absolute;left:0;right:0;top:190px;text-align:center;color:#fff;font:800 46px Arc;-webkit-text-stroke:7px #000;paint-order:stroke fill;opacity:${clamp((lt - 0.2) * 4)}">FOLLOW FOR PART 3</div>`;
  ov.innerHTML = h;
  if (name === "snap") { const cv = phoneTex.userData.c; cv.style.cssText = "width:100%;height:100%;display:block"; document.getElementById("ph").appendChild(cv); }
};
window.renderAt(0); setTimeout(() => (window.ready = true), 80);
</script></body></html>
