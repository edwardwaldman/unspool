
// ================= "The Wrong Kid · Part 2" (path B): you make Mr. Dorsey check the camera =================
// Follows The Wrong Kid (Part 1, brand/ads/shorts/rage-wrong-kid): Brandon planted his cheat sheet in Eli's desk, Mr. Dorsey tore
// up Eli's bio test, Brandon got the A and Eli got suspended. Its poll ("A: Call Brandon out in front of class · B: Make Mr.
// Dorsey check the camera") went B in the Instagram comments (2 to 0). Here "you" are Eli. Same cast, same looks: you (Eli: curly
// hair, yellow hoodie), Brandon (spiky hair, red #12 jersey), Mr. Dorsey (grey hair, glasses, green cardigan), the bio classroom
// with its BIO TEST board. The twist ladder of brand/ads/STORY-RULES.md: the camera is "broken" but its light is on, the footage
// was deleted by the student aide, Brandon; the whole school calls you a cheater, the sign on your locker, your lab partner moves;
// your comeback with Unspool (the retake, 98)... and Dorsey writes you up anyway while Brandon is student of the month. His taunt,
// then the poll. Teen audience: no swearing, nothing sexual, no violence; the anger is the unfairness.
// words 0-5: the opener "You guys chose: check the camera." (its own take); word O + k = word k of the story take = S(k)
const TW = window.TL.words.map((w) => w.start), WE = window.TL.words.map((w) => w.end), VL = window.TL.villain, O = window.TL.open_words;
const S = (k) => TW[O + k], SE = (k) => WE[O + k];
const VEND = window.TL.voice_end, END_T = VEND + 0.9; window.DUR = Math.round((END_T + 2.0) * 30) / 30;
const SH = [["poll", 0], ["walkin", S(0) - 0.06], ["point", S(8) - 0.06], ["broken", S(14) - 0.06], ["redlight", S(22) - 0.06], ["footage", S(31) - 0.06], ["bsays", VL.start - 0.12],
  ["lunch", S(46) - 0.06], ["locker", S(55) - 0.06], ["partner", S(65) - 0.06], ["chance", S(71) - 0.06], ["snap", S(84) - 0.08], ["retake", S(102) - 0.06], ["writeup", S(107) - 0.06],
  ["som", S(118) - 0.06], ["texts", S(124) - 0.06], ["choice", S(134) - 0.06], ["end", END_T]];
const shot = (n) => SH.find((s) => s[0] === n)[1]; window.SH = SH;
const BLUR = { footage: 1, snap: 1, texts: 1 };
const LOW = { footage: 1, snap: 1, texts: 1 };
function c0(col, s) { return `<b style="color:${col}">${s}</b>`; }
const VCH = [[0, "“OOPS."], [1, `MY FINGER ${c0("#ff5a4a", "SLIPPED.”")}`]], VLABEL = "BRANDON", VCOL = "#c0392b", V_UNTIL = "lunch";

// ---------- the cast (looks from Part 1's story.json) ----------
const YOU = person({ skin: "g", hair: "#151515", style: "curly", shirt: "#f0b429", outfit: "hoodie" });
const BRANDON = person({ skin: "c", hair: "#6a4628", style: "spiky", shirt: "#c0392b", outfit: "jersey", num: "12" });
const DORSEY = person({ skin: "b", hair: "#9a9a9a", style: "short", shirt: "#7a8a6a", outfit: "cardigan", glasses: true, pants: "#3a3a44" });
const ALL = [YOU, BRANDON, DORSEY];
const hold = (P, kind, txt) => giveProp(P, txt ? `${kind}:${txt}` : kind);

// ---------- sets: the bio classroom (Part 1's), the wall camera; the office, the cafeteria, the lockers ----------
const CLASS = getSet("classroom"); const cls = CLASS.s;
const bioBoard = () => drawBoard(["BIO TEST", "NO PHONES · NO NOTES"], "white");
const wallCam = new THREE.Group(); { box(0.7, 0.4, 0.4, M("#e8e8e8"), 0, 0, 0, wallCam); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 16), M("#222")); l.rotation.x = Math.PI / 2; l.position.set(0, 0, 0.28); wallCam.add(l);
  box(0.1, 0.5, 0.1, M("#bbb"), 0, 0.4, -0.1, wallCam); }
const recLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: "#ff2020" })); recLed.position.set(0.24, 0.1, 0.21); wallCam.add(recLed);
wallCam.position.set(3.6, 6.3, -3.6); wallCam.rotation.set(0.35, -0.6, 0); cls.add(wallCam);
const OFF = getSet("office"); const office = OFF.s;
const CAF = getSet("cafeteria"); const caf = CAF.s;
const HALL = getSet("hallway"); const hall = HALL.s;
const signTex2 = canvasTex(256, 200, (g) => { g.fillStyle = "#fffdf0"; g.fillRect(0, 0, 256, 200); g.fillStyle = "#d0212a"; g.font = "800 46px Arc"; g.textAlign = "center"; g.fillText("CHEAT", 128, 62); g.fillText("SHEET", 128, 112); g.fillText("ELI", 128, 162); });
const lockerSign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), new THREE.MeshStandardMaterial({ map: signTex2 })); lockerSign.position.set(-2.48, 2.3, -3.62); lockerSign.rotation.z = 0.06; hall.add(lockerSign);
const crowdAt = (setObj, scene, face, look) => setObj.extras.forEach((e, i) => { const P = extra(i); put(P, scene, e[0], e[1], e[2]); if (e[3]) sit(P, true); P.g.position.y += e[4] || 0; if (look) faceTo(P, look[0], look[1]); P.setFace(typeof face === "function" ? face(i) : face); });

// ---------- the snap-a-page beat: your bio notes (Part 1's subject) ----------
const NOTES_DRAW = (g, w, h) => { const s = w / 256; g.fillStyle = "#fbf8ee"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c9dcf2"; g.lineWidth = 1.5 * s; for (let y = 54; y < 336; y += 22) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  g.strokeStyle = "#f0a0a0"; g.beginPath(); g.moveTo(26 * s, 0); g.lineTo(26 * s, h); g.stroke();
  g.fillStyle = "#1d3f9a"; g.textAlign = "left"; g.font = `800 ${19 * s}px Arc`; g.fillText("Bio · Cells + Energy", 34 * s, 40 * s);
  g.fillStyle = "#24314f"; g.font = `700 ${13 * s}px Arc`;
  [["photosynthesis (chloroplasts):", 76], ["  6CO₂ + 6H₂O + light →", 98], ["  C₆H₁₂O₆ + 6O₂", 120], ["cellular respiration", 154], ["  (mitochondria) → ATP", 176], ["DNA → RNA → protein", 210], ["nucleus = holds the DNA", 242], ["retake FRI", 276]].forEach(([l, y]) => g.fillText(l, 34 * s, y * s));
  g.strokeStyle = "#e6402e"; g.lineWidth = 2.5 * s; g.strokeRect(30 * s, 140 * s, 204 * s, 44 * s);
  g.strokeStyle = "#24314f"; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(196 * s, 312 * s, 40 * s, 15 * s, 0, 0, 7); g.stroke(); g.font = `800 ${12 * s}px Arc`; g.fillText("I got this", 170 * s, 316 * s); };
const REELS = [["PHOTOSYNTHESIS", "In the chloroplasts: carbon dioxide + water + light → glucose + oxygen."], ["MITOCHONDRIA", "Cellular respiration turns glucose into ATP, the cell's energy."], ["DNA → RNA → PROTEIN", "The nucleus holds the DNA; ribosomes build the protein."]];
const QUIZ = { q: ["Cellular respiration", "makes the cell's…"], opts: ["ATP", "DNA", "Chlorophyll"], right: 0 };
const UPLOAD_LABEL = "your bio notes", SNAP_K = [90, 95, 99];   // shutter on "picture", reels on "Unspool", quiz on "reels"
