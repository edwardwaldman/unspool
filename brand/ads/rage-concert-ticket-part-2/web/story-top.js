// ================= "The Ticket · Part 2" (path A): you post her texts to the group chat =================
// Follows The Ticket (Part 1, brand/ads/shorts/rage-concert-ticket): your best friend Lexi sold your concert ticket (you paid
// eighty dollars) to her new friend Bree because "she paid more lol", posted a picture from your seat, and told everyone you're
// jealous of Bree. Its poll ("A: Post her texts to the group chat · B: Make her pay back the eighty") had no votes in the
// Instagram comments, so this takes the more dramatic option, A. Same cast, same looks: you (curly hair, blue hoodie), Lexi
// (dark ponytail, pink top), the party room with the TONIGHT · SOLD OUT screen; new: Bree (red hair, purple top) and Señora Ruiz.
// The twist ladder of brand/ads/STORY-RULES.md: you post the texts, Lexi unsent hers so yours look fake, everyone believes her,
// she removes you from the chat, Bree's "jealous" post, the school calls you "the faker", Lexi does nothing on your Spanish
// project, your comeback with Unspool (97)... and Lexi claims half of it and gets the 97 too, even Bree cheers. Her taunt, then
// the poll. Teen audience: no swearing, nothing sexual, no violence; the anger is the unfairness.
// words 0-5: the opener "You guys chose: post her texts." (its own take); word O + k = word k of the story take = S(k)
const TW = window.TL.words.map((w) => w.start), WE = window.TL.words.map((w) => w.end), VL = window.TL.villain, O = window.TL.open_words;
const S = (k) => TW[O + k], SE = (k) => WE[O + k];
const VEND = window.TL.voice_end, END_T = VEND + 0.9; window.DUR = Math.round((END_T + 2.0) * 30) / 30;
const SH = [["poll", 0], ["post", S(0) - 0.06], ["laughs", S(9) - 0.06], ["herside", S(13) - 0.06], ["lsays", VL.start - 0.12], ["believe", S(28) - 0.06], ["removed", S(34) - 0.06],
  ["seven", S(42) - 0.06], ["breepost", S(47) - 0.06], ["faker", S(57) - 0.06], ["pairs", S(66) - 0.06], ["noslide", S(78) - 0.06], ["snap", S(85) - 0.08], ["present", S(103) - 0.06],
  ["claims", S(109) - 0.06], ["both", S(122) - 0.06], ["breecomment", S(127) - 0.06], ["texts", S(133) - 0.06], ["choice", S(144) - 0.06], ["end", END_T]];
const shot = (n) => SH.find((s) => s[0] === n)[1]; window.SH = SH;
const BLUR = { post: 1, herside: 1, removed: 1, breepost: 1, noslide: 1, snap: 1, breecomment: 1, texts: 1 };
const LOW = { post: 1, herside: 1, removed: 1, breepost: 1, noslide: 1, snap: 1, breecomment: 1, texts: 1 };
function c0(col, s) { return `<b style="color:${col}">${s}</b>`; }
const VCH = [[0, "“FAKING SCREENSHOTS NOW?"], [3, `THAT'S ${c0("#ff5a4a", "SO SAD.”")}`]], VLABEL = "LEXI", VCOL = "#e84a7a", V_UNTIL = "believe";

// ---------- the cast (looks from Part 1's story.json; Bree and Señora Ruiz are new) ----------
const YOU = person({ skin: "d", hair: "#6a3a1a", style: "curly", shirt: "#3a68c8", outfit: "hoodie" });
const LEXI = person({ skin: "b", hair: "#2a1a12", style: "ponytail", shirt: "#e84a7a" });
const BREE = person({ skin: "a", hair: "#c0502a", style: "long", shirt: "#8a4ad0" });
const RUIZ = person({ skin: "e", hair: "#2a1a12", style: "bun", shirt: "#1f8a7a", glasses: true, pants: "#2a2a34" });
const ALL = [YOU, LEXI, BREE, RUIZ];
const hold = (P, kind, txt) => giveProp(P, txt ? `${kind}:${txt}` : kind);

// ---------- sets: Part 1's party room, the school hallway, the Spanish classroom ----------
const PARTY = getSet("party"); const party = PARTY.s;
const HALL = getSet("hallway"); const hall = HALL.s;
const CLASS = getSet("classroom"); const cls = CLASS.s;
const crowdAt = (setObj, scene, face, look, from = 0) => setObj.extras.forEach((e, i) => { const P = extra(from + i); put(P, scene, e[0], e[1], e[2]); if (e[3]) sit(P, true); P.g.position.y += e[4] || 0; if (look) faceTo(P, look[0], look[1]); P.setFace(typeof face === "function" ? face(i) : face); });

// ---------- the snap-a-page beat: your Spanish notes (Part 1's subject) ----------
const NOTES_DRAW = (g, w, h) => { const s = w / 256; g.fillStyle = "#fbf8ee"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c9dcf2"; g.lineWidth = 1.5 * s; for (let y = 54; y < 336; y += 22) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  g.strokeStyle = "#f0a0a0"; g.beginPath(); g.moveTo(26 * s, 0); g.lineTo(26 * s, h); g.stroke();
  g.fillStyle = "#1d3f9a"; g.textAlign = "left"; g.font = `800 ${19 * s}px Arc`; g.fillText("Español · Proyecto final", 34 * s, 40 * s);
  g.fillStyle = "#24314f"; g.font = `700 ${13 * s}px Arc`;
  [["ir (preterite):", 76], ["  fui, fuiste, fue, fuimos", 98], ["  fuimos = we went", 120], ["ser = what you are", 154], ["estar = how / where you are", 176], ["gustar: me gusta la música", 210], ["  me gustan los conciertos", 232], ["present FRI!", 276]].forEach(([l, y]) => g.fillText(l, 34 * s, y * s));
  g.strokeStyle = "#e6402e"; g.lineWidth = 2.5 * s; g.strokeRect(30 * s, 62 * s, 210 * s, 66 * s);
  g.strokeStyle = "#24314f"; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(196 * s, 312 * s, 44 * s, 15 * s, 0, 0, 7); g.stroke(); g.font = `800 ${12 * s}px Arc`; g.fillText("12 slides", 170 * s, 316 * s); };
const REELS = [["PRETERITE: IR", "Fui, fuiste, fue, fuimos. Fuimos al concierto: we went to the concert."], ["SER VS ESTAR", "Ser for what you are: soy alta. Estar for how you are: estoy cansada."], ["GUSTAR", "Me gusta la música. Me gustan los conciertos."]];
const QUIZ = { q: ["“We went.”", "In Spanish:"], opts: ["Fuimos", "Íbamos", "Vamos"], right: 0 };
const UPLOAD_LABEL = "your Spanish notes", SNAP_K = [91, 96, 100];   // shutter on "picture", reels on "Unspool", quiz on "reels"
