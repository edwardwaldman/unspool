
// ================= "The Note · Part 2" (path A): you show Coach the notebook =================
// Follows The Note (Part 1, brand/ads/shorts/rage-cheer-tryouts): Mila made varsity, a fake "I QUIT" note appeared on her locker,
// Coach Dana believed it and gave her spot to Skyler, then Mila saw Skyler's notebook: the same handwriting. Its poll ("A: Show
// Coach the notebook · B: Try out again and beat her") was a tie in the Instagram comments (1 to 1); the only comment that argued
// for its pick argued for A, so this is path A. Here "you" are Mila. Same cast, same looks: you (Mila: ponytail, red dress,
// white bow), Skyler (blonde ponytail, red dress, yellow bow), Coach Dana (short brown hair, navy top, whistle), the gym and the
// lockers. The twist ladder of brand/ads/STORY-RULES.md: the notebook is empty, Skyler cries "bullying" and Coach believes her,
// her video and your own squad's "we stand with Sky", your D in Spanish, your comeback with Unspool (94, back on the team)...
// then the page in the trash, and Coach makes Skyler captain anyway. Her taunt, then the poll. Teen audience: no swearing,
// nothing sexual, no violence; the anger is the unfairness.
// words 0-4: the opener "You guys chose: the notebook." (its own take); word O + k = word k of the story take = S(k)
const TW = window.TL.words.map((w) => w.start), WE = window.TL.words.map((w) => w.end), VL = window.TL.villain, O = window.TL.open_words;
const S = (k) => TW[O + k], SE = (k) => WE[O + k];
const VEND = window.TL.voice_end, END_T = VEND + 0.9; window.DUR = Math.round((END_T + 2.0) * 30) / 30;
const SH = [["poll", 0], ["grab", S(0) - 0.06], ["office", S(8) - 0.06], ["empty", S(10) - 0.06], ["crying", S(19) - 0.06], ["skysays", VL.start - 0.12], ["believes", S(24) - 0.06],
  ["cold", S(28) - 0.06], ["video", S(38) - 0.06], ["grades", S(57) - 0.06], ["snap", S(75) - 0.08], ["final", S(93) - 0.06], ["back", S(98) - 0.06], ["trash", S(100) - 0.06],
  ["showcoach", S(119) - 0.06], ["texts", S(130) - 0.06], ["choice", S(137) - 0.06], ["end", END_T]];
const shot = (n) => SH.find((s) => s[0] === n)[1]; window.SH = SH;
const BLUR = { video: 1, snap: 1, texts: 1 };
const LOW = { video: 1, snap: 1, texts: 1 };
const VCH = [[0, "“SHE'S BEEN"], [2, `${c0("#ff5a4a", "BULLYING ME,")}`], [4, "COACH.”"]], VLABEL = "SKYLER", VCOL = "#8a1f2e", V_UNTIL = "believes";
function c0(col, s) { return `<b style="color:${col}">${s}</b>`; }

// ---------- the cast (looks from Part 1's story.json) ----------
const YOU = person({ skin: "d", hair: "#2a1a12", style: "ponytail", shirt: "#c0392b", outfit: "dress", acc: "bow", capcol: "#ffffff" });
const SKY = person({ skin: "a", hair: "#f0d080", style: "ponytail", shirt: "#c0392b", outfit: "dress", acc: "bow", capcol: "#ffd23f" });
const COACH = person({ skin: "b", hair: "#6a4628", style: "short", shirt: "#1f2a44", whistle: "true" });
const ALL = [YOU, SKY, COACH];
const hold = (P, kind, txt) => giveProp(P, txt ? `${kind}:${txt}` : kind);
PROPS.notebook = () => { const g = new THREE.Group(); box(0.5, 0.66, 0.08, M("#e84a7a"), 0, 0.32, 0, g); box(0.44, 0.6, 0.02, M("#fdfcf6"), 0, 0.32, 0.05, g); return g; };
PROPS.clipboard = () => { const g = new THREE.Group(); box(0.5, 0.68, 0.04, M("#a0703a"), 0, 0.32, 0, g); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshStandardMaterial({ map: paperTex("D") })); p.position.set(0, 0.3, 0.03); g.add(p); return g; };
PROPS.page = () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), new THREE.MeshStandardMaterial({ map: paperTex("I quit", "#24314f"), side: THREE.DoubleSide })); p.position.y = 0.3; p.rotation.z = 0.08; g.add(p); return g; };

// ---------- sets ----------
const GYM = getSet("gym"); const gym = GYM.s;
const crowd = (face = "happy", clapT = null) => GYM.extras.forEach((e, i) => { const P = extra(i); put(P, gym, e[0], e[1], e[2]); if (e[3]) sit(P, true); P.g.position.y += e[4] || 0; P.setFace(typeof face === "function" ? face(i) : face);
  if (clapT !== null) P.pose({ la: [-1.2, -0.5 + Math.sin(clapT * 14 + i) * 0.3], ra: [-1.2, 0.5 - Math.sin(clapT * 14 + i) * 0.3] }); });
const OFF = getSet("office"); const office = OFF.s;
const HALL = getSet("hallway"); const hall = HALL.s;
const trashCan = new THREE.Group(); { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 1.2, 18), M("#5a6a7a", { metalness: 0.3 })); c.position.y = 0.6; c.castShadow = true; trashCan.add(c);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), M("#f4f1e6")); p.position.set(Math.cos(i * 1.7) * 0.18, 1.22, Math.sin(i * 1.7) * 0.18); trashCan.add(p); } }
trashCan.position.set(1.8, 0, -2.9); hall.add(trashCan);
const exam = getSet("classroom").s;

// ---------- the snap-a-page beat: your Spanish notes (Part 1's subject) ----------
const NOTES_DRAW = (g, w, h) => { const s = w / 256; g.fillStyle = "#fbf8ee"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c9dcf2"; g.lineWidth = 1.5 * s; for (let y = 54; y < 336; y += 22) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  g.strokeStyle = "#f0a0a0"; g.beginPath(); g.moveTo(26 * s, 0); g.lineTo(26 * s, h); g.stroke();
  g.fillStyle = "#1d3f9a"; g.textAlign = "left"; g.font = `800 ${19 * s}px Arc`; g.fillText("Español · Unidad 4", 34 * s, 40 * s);
  g.fillStyle = "#24314f"; g.font = `700 ${13 * s}px Arc`;
  [["ser = what you are", 76], ["  soy alta = I'm tall", 98], ["estar = how / where you are", 130], ["  estoy cansada = I'm tired", 152], ["preterite -ar (hablar):", 186], ["  hablé, hablaste, habló", 208], ["tener: tengo, tienes, tiene", 242], ["  tengo hambre = I'm hungry", 264]].forEach(([l, y]) => g.fillText(l, 34 * s, y * s));
  g.strokeStyle = "#e6402e"; g.lineWidth = 2.5 * s; g.strokeRect(30 * s, 116 * s, 204 * s, 44 * s);
  g.strokeStyle = "#24314f"; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(196 * s, 312 * s, 40 * s, 15 * s, 0, 0, 7); g.stroke(); g.font = `800 ${12 * s}px Arc`; g.fillText("final FRI!", 170 * s, 316 * s); };
const REELS = [["SER VS ESTAR", "Ser for what you are: soy alta. Estar for how you are: estoy cansada."], ["PRETERITE -AR", "Hablar: hablé, hablaste, habló. For finished actions."], ["TENER", "Tengo, tienes, tiene. Tengo hambre means I'm hungry."]];
const QUIZ = { q: ["“I'm tired.”", "In Spanish:"], opts: ["Soy cansada", "Estoy cansada", "Tengo cansada"], right: 1 };
const UPLOAD_LABEL = "your Spanish notes", SNAP_K = [81, 86, 90];   // shutter on "picture", reels on "Unspool", quiz on "reels"
