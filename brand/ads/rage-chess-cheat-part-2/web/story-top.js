
// ================= "The Chess Final · Part 2" (path B): you challenge him to a rematch =================
// Follows The Chess Final (Part 1, brand/ads/shorts/rage-chess-cheat): Viktor moved your bishop when you looked away, the
// referee said you were making excuses, Viktor won and goes to state. Its poll ("A: Demand they check the camera · B: Challenge
// him to a rematch") got no votes in the Instagram comments, so this follows the more dramatic option, B. Same cast, same looks:
// you (glasses, white shirt under a navy blazer), Viktor (spiky hair, dark suit, red tie), the referee (white hair, grey suit,
// badge), the chess club room with the CHESS CLUB FINAL board; plus Viktor's cousin (invented). The twist ladder of
// brand/ads/STORY-RULES.md: you challenge him, he grins ("Loser quits the club"), the club's "Viktor versus the excuse kid" post,
// even the referee laughs, your comeback with Unspool (up a whole rook)... then his phone under the table, his cousin feeding him
// moves, the referee says "Quit stalling", checkmate, you're out. His taunt, then the poll. Teen audience: no swearing, nothing
// sexual, no violence; the anger is the unfairness.
// words 0-4: the opener "You guys chose: a rematch." (its own take); word O + k = word k of the story take = S(k)
const TW = window.TL.words.map((w) => w.start), WE = window.TL.words.map((w) => w.end), VL = window.TL.villain, O = window.TL.open_words;
const S = (k) => TW[O + k], SE = (k) => WE[O + k];
const VEND = window.TL.voice_end, END_T = VEND + 0.9; window.DUR = Math.round((END_T + 2.0) * 30) / 30;
const SH = [["poll", 0], ["walkup", S(0) - 0.06], ["grins", S(14) - 0.06], ["viksays", VL.start - 0.12], ["saturday", S(22) - 0.06], ["post", S(24) - 0.06], ["snap", S(50) - 0.08],
  ["live", S(68) - 0.06], ["winning", S(74) - 0.06], ["quiet", S(81) - 0.06], ["phone", S(85) - 0.06], ["cousin", S(96) - 0.06], ["tellref", S(106) - 0.06], ["mate", S(115) - 0.06],
  ["lose", S(119) - 0.06], ["texts", S(127) - 0.06], ["choice", S(135) - 0.06], ["end", END_T]];
const shot = (n) => SH.find((s) => s[0] === n)[1]; window.SH = SH;
const BLUR = { post: 1, snap: 1, phone: 1, texts: 1 };
const LOW = { post: 1, snap: 1, phone: 1, texts: 1 };
function c0(col, s) { return `<b style="color:${col}">${s}</b>`; }
const VCH = [[0, "“FINE."], [1, `${c0("#ff5a4a", "LOSER")} QUITS`], [3, "THE CLUB.”"]], VLABEL = "VIKTOR", VCOL = "#7a1f2e", V_UNTIL = "saturday";

// ---------- the cast (looks from Part 1's story.json) + Viktor's cousin ----------
const YOU = person({ skin: "f", hair: "#151515", style: "short", shirt: "#ffffff", outfit: "blazer", inner: "#2a3a5a", glasses: true });
const VIK = person({ skin: "a", hair: "#2a1a12", style: "spiky", shirt: "#2c2c34", outfit: "suit", tie: "#7a1f2e" });
const REF = person({ skin: "d", hair: "#bdbdbd", style: "white", shirt: "#3a3f48", outfit: "suit", badge: true });
const COUSIN = person({ skin: "a", hair: "#2a1a12", style: "spiky", shirt: "#596a7e", outfit: "hoodie" });
const ALL = [YOU, VIK, REF, COUSIN];
const hold = (P, kind, txt) => giveProp(P, txt ? `${kind}:${txt}` : kind);
PROPS.litphone = () => { const g = new THREE.Group(); box(0.3, 0.6, 0.04, M("#111", { roughness: 0.3 }), 0, 0.25, 0, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.54), new THREE.MeshBasicMaterial({ color: "#bfe6ff" })); s.position.set(0, 0.25, 0.025); g.add(s); return g; };

// ---------- sets: the chess club room (Part 1's classroom and board), the match table ----------
const CLUB = getSet("classroom"); const club = CLUB.s;
const boardTop = canvasTex(256, 256, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? "#7a5232" : "#efd9b0"; g.fillRect(i * 32, j * 32, 32, 32); } });
const chessT = new THREE.Group(); { box(1.9, 0.1, 1.3, M("#5a3a22"), 0, 1.15, 0, chessT); for (const dx of [-0.8, 0.8]) for (const dz of [-0.5, 0.5]) box(0.08, 1.15, 0.08, M("#3a2416"), dx, 0.57, dz, chessT);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: boardTop })); b.rotation.x = -Math.PI / 2; b.position.y = 1.21; chessT.add(b);
  const pc = (x, z, col, tall) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, tall, 10), M(col, { roughness: 0.4 })); m.position.set(x, 1.21 + tall / 2, z); chessT.add(m); const h = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M(col, { roughness: 0.4 })); h.position.set(x, 1.21 + tall + 0.02, z); chessT.add(h); };
  [[-0.3, 0.38, 0.16], [0.06, 0.31, 0.12], [0.31, 0.44, 0.22], [-0.06, 0.19, 0.12], [0.44, 0.31, 0.16]].forEach(([x, z, h]) => pc(x, z, "#f4f1e6", h));
  [[-0.19, -0.38, 0.16], [0.19, -0.31, 0.12], [-0.44, -0.44, 0.22], [0.06, -0.19, 0.12]].forEach(([x, z, h]) => pc(x, z, "#222", h)); }
chessT.position.set(0, 0, 0.6); club.add(chessT);
const trophy = PROPS.trophy(); trophy.position.set(0.75, 1.2, 0.55); club.add(trophy);
const camLight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: "#ff2020" }));
const clubBoard = (live = false) => drawBoard(live ? ["CHESS CLUB", "● LIVE · REMATCH"] : ["CHESS CLUB FINAL", "WINNER → STATE"], "white");
const front3 = [[-2.6, -1.0, 0], [-1.3, -1.9, 0], [1.3, -1.9, 0], [2.6, -1.0, 0], [-3.4, 0.6, 0], [3.4, 0.6, 0]];   // the club watches from behind Viktor's seat and the sides
const crowd = (face = "neutral", phones = false, n = 6) => front3.slice(0, n).forEach(([x, z, ry], i) => { const P = extra(i + 1); put(P, club, x, z, ry); faceTo(P, 0, 0.6); P.setFace(typeof face === "function" ? face(i) : face); if (phones && i % 2 === 0) { P.pose({ ra: [-1.4, -0.2] }); } });
const seat = (P, side) => { sit(P, true); put(P, club, 0, side > 0 ? 1.55 : -0.35, side > 0 ? Math.PI : 0); };   // side > 0: the near seat (back to camera)

// ---------- the snap-a-page beat: your chess notes ----------
const NOTES_DRAW = (g, w, h) => { const s = w / 256; g.fillStyle = "#fbf8ee"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c9dcf2"; g.lineWidth = 1.5 * s; for (let y = 54; y < 336; y += 22) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  g.strokeStyle = "#f0a0a0"; g.beginPath(); g.moveTo(26 * s, 0); g.lineTo(26 * s, h); g.stroke();
  g.fillStyle = "#1d3f9a"; g.textAlign = "left"; g.font = `800 ${19 * s}px Arc`; g.fillText("Chess: openings + tactics", 34 * s, 40 * s);
  g.fillStyle = "#24314f"; g.font = `700 ${13 * s}px Arc`;
  [["Italian Game:", 76], ["  1.e4 e5 2.Nf3 Nc6 3.Bc4", 98], ["fork = one piece attacks two", 132], ["pin = it can't move without", 164], ["  exposing a bigger piece", 186], ["values: pawn 1, knight 3,", 220], ["  bishop 3, rook 5, queen 9", 242], ["castle early!", 276]].forEach(([l, y]) => g.fillText(l, 34 * s, y * s));
  g.strokeStyle = "#e6402e"; g.lineWidth = 2.5 * s; g.strokeRect(30 * s, 206 * s, 206 * s, 44 * s);
  g.strokeStyle = "#24314f"; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(196 * s, 312 * s, 40 * s, 15 * s, 0, 0, 7); g.stroke(); g.font = `800 ${12 * s}px Arc`; g.fillText("rematch SAT", 165 * s, 316 * s); };
const REELS = [["THE ITALIAN GAME", "1.e4 e5 2.Nf3 Nc6 3.Bc4: the bishop aims straight at f7."], ["THE FORK", "One piece attacks two at once. Your opponent can only save one."], ["PIECE VALUES", "Pawn 1, knight 3, bishop 3, rook 5, queen 9."]];
const QUIZ = { q: ["A rook is worth", "about how many pawns?"], opts: ["3", "5", "9"], right: 1 };
const UPLOAD_LABEL = "your chess notes", SNAP_K = [56, 61, 65];   // shutter on "picture", reels on "Unspool", quiz on "reels"
