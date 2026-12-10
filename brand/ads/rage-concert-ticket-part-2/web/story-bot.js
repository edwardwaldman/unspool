const partyOn = (stare = false) => { drawBoard([""], "screen"); PARTY.extras.forEach((e, i) => { const P = extra(i); put(P, party, e[0], e[1], e[2]); if (stare) faceTo(P, 0, 0.4); P.setFace(stare ? (i % 2 ? "shock" : "whisper") : "happy"); }); };
const SC = {
  post(lt) { // so you post her texts in the group chat (you at the party, thumbs on your phone; the chat on screen)
    partyOn(false); put(LEXI, party, 1.4, -1.6, -0.4); LEXI.setFace("smug"); put(BREE, party, 2.3, -1.9, -0.5); BREE.setFace("happy");
    put(YOU, party, -0.5, 0.6, 0.3); YOU.setFace("angry"); YOU.pose(POSES.phone); hold(YOU, "phone"); uprightProp(YOU);
    cam(v3(0.2, 3.5, 7.6), v3(0.3, 2.9, -0.4), 40); return party; },
  laughs(lt) { // but Lexi just laughs
    partyOn(true); const t = shot("laughs") + lt; put(LEXI, party, 0.9, -0.6, -0.5); LEXI.setFace("grin"); LEXI.g.rotation.x = -0.1 * Math.abs(Math.sin(t * 8)); LEXI.pose({ la: [-0.5, 0.3], ra: [-0.5, -0.3] });
    put(BREE, party, 1.9, -1.2, -0.6); BREE.setFace("smug"); put(YOU, party, -0.8, 0.5, 0.7); YOU.setFace("shock");
    drift(lt / 1.4, v3(0.3, 3.5, 7.4), v3(0.3, 3.45, 6.8), v3(0.2, 3.0, -0.3), v3(0.3, 3.0, -0.3), 40); return party; },
  herside(lt) { put(YOU, party, -0.5, 0.6, 0.3); YOU.setFace("shock"); partyOn(false); cam(v3(0.2, 3.5, 7.6), v3(0.3, 2.9, -0.4), 40); return party; },
  lsays(lt) { // Lexi (Jessica): "Faking screenshots now? That's so sad."
    partyOn(true); put(LEXI, party, 0.9, -0.6, -0.5); LEXI.setFace(lt > 1.8 ? "smug" : "grin"); LEXI.pose(lt > 1.8 ? POSES.shrug : POSES.cross);
    if (Math.floor(lt * 7) % 2) LEXI.talk(); put(YOU, party, -0.8, 0.5, 0.7); front(LEXI, 2.2, 0.15, 0, 34); clearView(LEXI); return party; },
  believe(lt) { // and everyone believes her. Even Bree.
    partyOn(true); put(LEXI, party, 0.9, -0.6, -0.5); LEXI.setFace("smug"); LEXI.pose(POSES.cross); const even = shot("believe") + lt > S(32) - 0.06;
    put(BREE, party, 1.9, -1.2, -0.6); faceTo(BREE, -0.8, 0.5); BREE.setFace(even ? "smug" : "neutral"); BREE.pose(even ? POSES.cross : {});
    put(YOU, party, -0.8, 0.5, 0.7); YOU.setFace("hurt");
    drift(lt / 2.6, v3(0.8, 4.4, 9.4), v3(0.6, 4.2, 8.6), v3(0.3, 2.8, -0.4), v3(0.3, 2.8, -0.4), 44); return party; },
  removed(lt) { put(YOU, party, -0.5, 0.6, 0.3); YOU.setFace("hurt"); partyOn(false); cam(v3(0.2, 3.5, 7.6), v3(0.3, 2.9, -0.4), 40); return party; },
  seven(lt) { // seven years of friendship (sepia: you and Lexi, best friends, arms up). Gone.
    partyOn(false); put(YOU, party, -0.55, 0.2, 0.25); YOU.setFace("happy"); YOU.pose({ la: [-2.6, -0.3], ra: [-0.3, -0.1] }); put(LEXI, party, 0.55, 0.2, -0.25); LEXI.setFace("happy"); LEXI.pose({ la: [-0.3, 0.1], ra: [-2.6, 0.3] });
    drift(lt / 2.2, v3(0, 3.5, 9.8), v3(0, 3.5, 9.0), v3(0, 3.0, 0), v3(0, 3.0, 0), 40); return party; },
  breepost(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("hurt"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  faker(lt) { // by Monday, the whole school calls you "the faker."
    drawBoard([""], "cork"); crowdAt(HALL, hall, (i) => (i % 2 ? "smug" : "whisper"), [-0.6, -0.4]); [[1.6, 0.6], [2.4, -0.6], [-2.0, 0.8]].forEach(([x, z], i) => { const P = extra(6 + i); put(P, hall, x, z, 0); faceTo(P, -0.6, -0.4); P.setFace(i % 2 ? "whisper" : "smug"); if (i !== 1) P.pose(POSES.point); });
    put(YOU, hall, -0.6, -0.4, 0.2); YOU.setFace(lt > 1.0 ? "hurt" : "worried"); YOU.pose({ la: [-0.9, 0.2], ra: [-0.9, -0.2] });
    drift(lt / 3.0, v3(0.2, 4.0, 8.4), v3(0.1, 3.9, 7.6), v3(0, 2.8, -0.8), v3(0, 2.8, -0.6), 42); return hall; },
  pairs(lt) { // then Señora Ruiz pairs you with Lexi for the Spanish final project
    drawBoard([""], "white"); put(RUIZ, cls, -1.4, -1.8, 0.4); RUIZ.setFace("neutral"); RUIZ.pose(lt > 0.8 ? POSES.present : {}); const k = shot("pairs") + lt > S(72) - 0.06;
    put(YOU, cls, 0.2, 0.2, -0.2); YOU.setFace(k ? "shock" : "neutral"); put(LEXI, cls, 1.5, -0.2, -0.5); LEXI.setFace(k ? "smug" : "neutral"); if (k) { LEXI.pose({ ra: [-2.7, -0.5] }); }
    drift(lt / 3.4, v3(0.2, 3.7, 8.2), v3(0.1, 3.6, 7.4), v3(0, 2.9, -0.8), v3(0, 2.9, -0.8), 40); return cls; },
  noslide(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("angry"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  snap(lt) { sit(YOU, true); put(YOU, room, 0.45, -0.25, 0); YOU.setFace("determined"); YOU.pose({ la: [-1.0, 0.3], ra: [-1.25, -0.3] }); YOU.head.rotation.x = 0.45; phoneAt(shot("snap") + lt);
    glow.intensity = 3; glow.position.set(0.45, 2.6, 1.6); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  present(lt) { // Friday, you present it alone. Ninety-seven.
    drawBoard([""], "white"); crowdAt(CLASS, cls, "neutral", [0, -1.6]); put(YOU, cls, 0, -1.6, 0); YOU.setFace(lt > 1.4 ? "happy" : "determined"); YOU.pose(lt > 1.6 ? { la: [-2.9, -0.3], ra: [-2.9, 0.3] } : POSES.present);
    put(RUIZ, cls, -2.4, -1.4, 0.7); RUIZ.setFace(lt > 1.4 ? "happy" : "neutral");
    drift(lt / 2.0, v3(0.3, 3.8, 6.8), v3(0.2, 3.7, 6.2), v3(-0.3, 2.9, -1.6), v3(-0.3, 2.9, -1.6), 42); return cls; },
  claims(lt) { // but Lexi tells Señora she wrote half of it. And Señora believes her.
    drawBoard([""], "white"); const t = shot("claims") + lt, bel = t > S(118) - 0.06;
    put(RUIZ, cls, 1.1, -0.9, 0); faceTo(RUIZ, -0.4, -0.7); RUIZ.g.rotation.y += 0.8; RUIZ.setFace(bel ? "happy" : "neutral"); RUIZ.pose(bel ? { la: [-1.3, 0.3] } : {});
    put(LEXI, cls, -0.4, -0.7, 0); faceTo(LEXI, 1.1, -0.9); LEXI.g.rotation.y -= 1.0; LEXI.setFace(bel ? "smug" : "happy"); LEXI.pose({ la: [-1.1, 0.4], ra: [-1.1, -0.4] }); if (!bel && Math.floor(lt * 7) % 2) LEXI.talk();
    put(YOU, cls, -2.0, 0.5, 0.5); YOU.setFace(bel ? "angry" : "shock");
    drift(lt / 3.4, v3(-0.2, 3.6, 7.6), v3(-0.3, 3.55, 7.0), v3(-0.3, 2.9, -0.6), v3(-0.3, 2.9, -0.6), 42); return cls; },
  both(lt) { // ninety-seven, for both of you (close on you)
    drawBoard([""], "white"); put(YOU, cls, 0.2, 0.4, 0); YOU.setFace("angry"); put(LEXI, cls, 1.6, -0.4, -0.4); LEXI.setFace("grin"); front(YOU, 2.4, -0.25, 0, 36); clearView(YOU); return cls; },
  breecomment(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("angry"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  texts(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace(lt > 1.0 ? "angry" : "shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  choice(lt) { // show Señora Ruiz your notes... or make Lexi present it, in Spanish? You in the hallway, your notes in hand
    drawBoard([""], "cork"); put(YOU, hall, -0.4, -1.4, 0); YOU.setFace(lt > 1.6 ? "determined" : "angry"); YOU.pose({ ra: [-1.25, 0.1] }); hold(YOU, "paper", "NOTES"); uprightProp(YOU); const k = lt / 4.3;
    cam(v3(-0.3 - k * 0.2, 3.5, 4.8 - k * 0.6), v3(-0.4, 3.0, -1.4), 40); return hall; },
  end(lt) { partyOn(false); put(YOU, party, 0, 1.6, 0); YOU.setFace("happy"); YOU.pose({ la: [-1.45, -0.15], ra: [-1.45, 0.15] });
    party.add(sign); sign.position.set(0, 2.05 + Math.sin(lt * 4) * 0.02 - 0.3 * (1 - outBack(lt / 0.3)), 2.95); sign.rotation.set(0, 0, Math.sin(lt * 3) * 0.02);
    cam(v3(0, 3.0, 10.6 - lt * 0.3), v3(0, 3.2, 2.0), 40); return party; },
};
// frame 0: you and Lexi at the party (Part 1's room), faces readable, the screen blank; the PREVIOUSLY card on top
SC.poll = () => { partyOn(false); put(LEXI, party, 0.95, -0.4, -0.45); LEXI.setFace("smug"); LEXI.pose({ ra: [-1.3, -0.3] }); hold(LEXI, "phone"); uprightProp(LEXI);
  put(BREE, party, 2.0, -1.3, -0.5); BREE.setFace("happy"); put(YOU, party, -0.95, 0.4, 0.6); YOU.setFace("angry");
  cam(v3(0.1, 3.9, 9.8), v3(0.1, 3.35, -0.2), 40); return party; };

const CHS = [[-6, "YOU GUYS CHOSE:"], [-3, c(R, "POST HER TEXTS.")], [0, "SO YOU POST"], [3, c(Y, "HER TEXTS")], [5, "IN THE GROUP CHAT."], [9, `BUT ${c(R, "LEXI")}`], [11, c(R, "JUST LAUGHS,")],
  [13, "AND POSTS"], [15, "HER SIDE OF THE CHAT."], [20, "HER TEXTS"], [22, c(R, "AREN'T THERE.")], [24, "SHE UNSENT"], [26, c(R, "EVERY ONE.")], [28, "AND EVERYONE"], [30, c(R, "BELIEVES HER.")], [32, c(R, "EVEN BREE.")],
  [34, `THEN ${c(R, "LEXI")}`], [36, c(R, "REMOVES YOU")], [38, "FROM THE GROUP CHAT."], [42, c(Y, "SEVEN YEARS")], [44, "OF FRIENDSHIP."], [46, c(R, "GONE.")], [47, `${c(R, "BREE")} POSTS:`], [49, "“SOME PEOPLE"],
  [51, c(R, "ARE JUST JEALOUS.”")], [54, "THREE HUNDRED LIKES."], [57, "BY MONDAY,"], [59, "THE WHOLE SCHOOL"], [62, "CALLS YOU"], [64, c(R, "“THE FAKER.”")], [66, `THEN ${c(Y, "SEÑORA RUIZ")}`], [69, "PAIRS YOU"],
  [71, `WITH ${c(R, "LEXI")}`], [73, `FOR THE ${c(Y, "SPANISH FINAL")}`], [77, "PROJECT."], [78, `AND ${c(R, "LEXI")}`], [80, "DOESN'T WRITE"], [82, c(R, "A SINGLE SLIDE.")], [85, "SO EVERY NIGHT,"],
  [88, `YOU TAKE A ${c(G, "PICTURE")}`], [92, "OF YOUR NOTES,"], [95, `AND ${c(G, "UNSPOOL")}`], [97, "TURNS THEM INTO"], [100, `${c(G, "REELS")} AND ${c(G, "QUIZZES.")}`], [103, "FRIDAY,"], [104, "YOU PRESENT IT"],
  [107, c(Y, "ALONE.")], [108, c(G, "NINETY-SEVEN.")], [109, `BUT ${c(R, "LEXI")}`], [111, "TELLS SEÑORA"], [113, c(R, "SHE WROTE HALF OF IT.")], [118, "AND SEÑORA"], [120, c(R, "BELIEVES HER.")],
  [122, c(G, "NINETY-SEVEN,")], [123, c(R, "FOR BOTH OF YOU.")], [127, `EVEN ${c(R, "BREE")}`], [129, "COMMENTS:"], [130, c(R, "“MY SMART BESTIE.”")], [133, `THEN ${c(R, "LEXI")} TEXTS YOU:`],
  [137, "“THANKS FOR THE A."], [141, c(R, "AND THE TICKET.”")], [144, "DO YOU SHOW"], [147, `${c(Y, "SEÑORA RUIZ")} ${c(G, "YOUR NOTES...")}`], [151, `OR MAKE ${c(R, "LEXI")}`], [154, c(R, "PRESENT IT,")],
  [156, c(Y, "IN SPANISH,")], [158, "IN FRONT OF THE CLASS?"]];
const CH = CHS.map(([k, h]) => [O + k, h]);

// ---------- phone screens ----------
const grpHead = (sub) => `<div style="background:#f2f2f6;padding:34px 0 10px;text-align:center;border-bottom:1px solid #ddd"><span style="display:inline-flex;width:46px;height:46px;border-radius:50%;background:linear-gradient(45deg,#ff7ab0,#8a4ad0);color:#fff;font:800 22px/46px Arc;justify-content:center">💗</span><div style="font:800 18px Arc;color:#111;margin-top:4px">besties 💗</div><div style="font:700 13px Arc;color:#999">${sub}</div></div>`;
const who = (n, col) => `<div style="font:800 13px Arc;color:${col};margin:8px 0 -4px 6px">${n}</div>`;
const sysMsg = (s, k = 1) => `<div style="text-align:center;font:800 15px Arc;color:#888;margin:10px 0;opacity:${clamp(k * 4)}">${s}</div>`;
// a screenshot (a small chat inside the chat): Lexi's real texts from Part 1, or her side with them unsent
const shotCard = (lexiTexts, k, label) => `<div style="margin:8px 0 8px 40px;width:230px;background:#fff;border:3px solid #ddd;border-radius:14px;padding:8px;transform:scale(${0.6 + 0.4 * outBack(k)});transform-origin:100% 50%;opacity:${clamp(k * 4)}">
  <div style="font:800 12px Arc;color:#999;text-align:center">${label}</div>
  ${lexiTexts ? `${bubS("hey so", 0)}${bubS("i sold ur ticket to Bree 😬", 0)}${bubS("she paid more lol", 0)}` : `${unsentS()}${unsentS()}${unsentS()}`}${bubS("WHAT", 1)}</div>`;
const bubS = (txt, mine) => `<div style="display:flex;justify-content:${mine ? "flex-end" : "flex-start"};margin:4px 0"><span style="background:${mine ? "#2f7bf6" : "#e9e9ee"};color:${mine ? "#fff" : "#111"};font:700 16px/1.25 Arc;padding:6px 10px;border-radius:12px;max-width:180px">${txt}</span></div>`;
const unsentS = () => `<div style="margin:4px 0"><span style="display:inline-block;border:2px dashed #ccc;color:#aaa;font:italic 700 13px Arc;padding:5px 9px;border-radius:12px">Lexi unsent a message</span></div>`;
// you post the screenshots: the image lands on "post"
const chatPost = (t) => { const k = clamp((t - S(2) + 0.1) / 0.25), kt = clamp((t - S(5) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${grpHead("Lexi, Bree, Maya, Jordan, +8")}<div style="padding:6px 10px;display:flex;flex-direction:column;align-items:flex-end">${stamp("Today 4:12 PM")}${shotCard(true, k, "screenshot · Lexi 💗")}${bub("she sold my ticket. read it.", true, kt)}</div></div>`; };
// her side: the same chat, her texts unsent; then "she's faking screenshots now 💀"
const chatHerSide = (t) => { const k = clamp((t - S(14) + 0.1) / 0.25), ku = t > S(24) - 0.06, kl = clamp((t - S(20) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${grpHead("Lexi, Bree, Maya, Jordan, +8")}<div style="padding:6px 10px">${stamp("Today 4:14 PM")}${who("Lexi", "#e84a7a")}
    <div style="margin:6px 0;width:230px;background:#fff;border:3px solid ${ku ? "#e6402e" : "#ddd"};border-radius:14px;padding:8px;transform:scale(${0.6 + 0.4 * outBack(k)});transform-origin:0 50%;opacity:${clamp(k * 4)}"><div style="font:800 12px Arc;color:#999;text-align:center">my side 🤷‍♀️</div>
    ${ku ? `${unsentS()}${unsentS()}${unsentS()}` : `<div style="height:96px"></div>`}${bubS("WHAT", 1)}</div>${bub("i never said that. she's making stuff up 💀", false, kl)}</div></div>`; };
// she removes you from the group
const chatRemoved = (t) => { const k = clamp((t - S(36) + 0.1) / 0.2), k2 = clamp((t - S(40) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${grpHead("Lexi, Bree, Maya, Jordan, +8")}<div style="padding:6px 10px">${stamp("Today 4:20 PM")}${who("Bree", "#8a4ad0")}${bub("yikes 😬", false)}${who("Maya", "#2bb673")}${bub("not cool", false)}
    ${sysMsg("<span style='color:#e84a7a'>Lexi</span> removed you from the group", k)}<div style="margin-top:40px;text-align:center;font:800 15px Arc;color:#e6402e;opacity:${clamp(k2 * 4)}">You can't send messages to this group</div></div></div>`; };
// Bree's post: "some people are just jealous 🙄", the likes count to 300 on "Three hundred"
const breePost = (t) => { const kl = clamp((t - S(54) + 0.1) / 0.8), likes = Math.round(300 * ease(kl));
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("B", "linear-gradient(45deg,#c0502a,#8a4ad0)", "bree.xo")}
    <div style="height:300px;background:linear-gradient(160deg,#8a4ad0,#ff7ab0);display:flex;align-items:center;justify-content:center;text-align:center;color:#fff;font:800 32px/1.25 Arc;padding:0 22px">some people are<br>just jealous 🙄</div>
    <div style="padding:10px 14px;font:800 20px Arc;color:#111">♥ ${likes.toLocaleString("en-US")} likes</div><div style="padding:0 14px;font:700 17px Arc;color:#555"><b style="color:#111">lexi.xo</b> 💗💗 my girl</div></div>`; };
// the shared slides: twelve slides, all yours; Lexi's edits: 0
const slidesDoc = (t) => { const k = clamp((t - S(82) + 0.1) / 0.25);
  return `<div style="position:absolute;inset:0;background:#f4f5f8;font-family:Arc"><div style="padding:38px 16px 10px;background:#f4b400;color:#111;font:800 20px Arc">📊 Proyecto Final · Español</div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;padding:12px">${Array.from({ length: 12 }, (_, i) => `<div style="height:62px;background:#fff;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.2);font:800 11px Arc;color:#1d3f9a;padding:4px">${i + 1}</div>`).join("")}</div>
    <div style="margin:6px 14px;font:800 17px Arc;color:#111">edits:</div><div style="margin:4px 14px;font:800 20px Arc;color:#2f7bf6">you · 12 slides</div>
    <div style="margin:4px 14px;font:800 20px Arc;color:#e6402e;transform:scale(${0.7 + 0.3 * outBack(k)});transform-origin:0 50%;opacity:${clamp(k * 4)}">Lexi · 0 slides</div></div>`; };
// Lexi's post of the grade, Bree's comment on "comments"
const lexiPost = (t) => { const k = clamp((t - S(129) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("L", "linear-gradient(45deg,#e84a7a,#ffb0d0)", "lexi.xo")}
    <div style="height:270px;background:#fffdf6;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font:800 22px Arc;color:#667">PROYECTO FINAL</div><div style="font:800 110px/1 Arc;color:#2bb673">97</div><div style="font:800 22px Arc;color:#e84a7a">all-nighter paid off 🤓</div></div>
    <div style="padding:10px 14px;font:800 18px Arc;color:#111">♥ 214 likes</div>
    <div style="margin:6px 12px;padding:10px 12px;background:#f3eaff;border-radius:12px;font:700 19px/1.3 Arc;color:#111;opacity:${clamp(k * 3)};transform:scale(${0.7 + 0.3 * outBack(k)});transform-origin:0 50%"><b>bree.xo</b> my smart bestie 💗</div></div>`; };
const lexiChat = (t) => { const k = clamp((t - S(137) + 0.1) / 0.2), k2 = clamp((t - S(141) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${chatHead("L", "#e84a7a", "Lexi 💗")}<div style="padding:6px 12px">${stamp("Friday 9:03 PM")}${bub("hey so", false)}${bub("thanks for the A 🤓", false, k)}${bub("and the ticket 🎤", false, k2)}</div></div>`; };

window.renderAt = (t) => {
  let i = 0; for (let j = 0; j < SH.length; j++) if (t >= SH[j][1]) i = j;
  const [name, t0] = SH[i], lt = t - t0;
  ALL.forEach((P) => { P.g.removeFromParent(); if (P.propObj) { P.propObj.removeFromParent(); P.propObj = null; } sit(P, false); P.head.rotation.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.g.position.y = 0; P.pose(); });
  EXTRAS.forEach((P) => { if (!P) return; P.g.removeFromParent(); sit(P, false); P.g.position.y = 0; P.head.rotation.set(0, 0, 0); P.pose(); });
  [sign, phone].forEach((o) => o.removeFromParent());
  lamp.intensity = 9; glow.intensity = 0;
  const FLASH = name === "seven";
  const scene = SC[name](lt);
  glc.style.filter = FLASH ? "sepia(.75) saturate(1.2) brightness(1.2) contrast(.95)" : BLUR[name] ? "blur(4px) brightness(.55)" : name === "poll" ? "brightness(.95) contrast(1.08) saturate(1.12)" : "contrast(1.08) saturate(1.12)";
  renderer.render(scene, camera);
  let h = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) ${FLASH ? 40 : 55}%,rgba(0,0,0,${FLASH ? 0.6 : name === "poll" ? 0.3 : 0.4}) 100%)"></div>`;
  if (name === "poll") h += pollCard(t, "THE TICKET · PART 1", "POST HER TEXTS TO THE GROUP CHAT", "MAKE HER PAY BACK THE EIGHTY", "a");
  if (name === "post") h += phoneFrame(chatPost(t), ...popIn(lt));
  if (name === "herside") h += phoneFrame(chatHerSide(t), ...popIn(lt));
  if (name === "removed") h += phoneFrame(chatRemoved(t), ...popIn(lt));
  if (name === "seven") { h += tag("SEVEN YEARS", lt, "#f4e6c8", "#5a4020", 120, 40); if (t > S(46) - 0.06) h += tag("GONE.", t - S(46) + 0.06, "#e6402e", "#fff", 210, 56); }
  if (name === "breepost") h += phoneFrame(breePost(t), ...popIn(lt));
  if (name === "faker") { h += tag("MONDAY", lt, "#1b1f3a", "#fff", 120, 40); if (t > S(64) - 0.06) h += tag("“THE FAKER”", t - S(64) + 0.06, "#e6402e", "#fff", 210, 50); }
  if (name === "pairs") { h += tag("SPANISH · SEÑORA RUIZ", lt, "#1f8a7a", "#fff", 120, 36); if (t > S(73) - 0.08) { const k = clamp((t - S(73) + 0.08) / 0.25);
    h += paperCard(`<div style="background:#1f8a7a;color:#fff;font:800 24px Arc;padding:8px;border-radius:6px">PROYECTO FINAL</div><div style="font:800 30px/1.35 Arc;color:#222;margin-top:12px">partners:</div><div style="font:800 40px/1.2 Arc;color:#2f7bf6">you + <span style="color:#e6402e">Lexi</span></div><div style="font:800 24px Arc;color:#667;margin-top:8px">due Friday</div>`, k, -2, 210, 380); } }
  if (name === "noslide") h += phoneFrame(slidesDoc(t), ...popIn(lt));
  if (name === "snap") h += snapOv(t, lt);
  if (name === "present") { h += tag("FRIDAY", lt, "#1b1f3a", "#fff", 120, 40); if (t > S(108) - 0.08) { const k = clamp((t - S(108) + 0.08) / 0.25); h += paperCard(`<div style="font:800 26px Arc;color:#667">PROYECTO FINAL</div><div style="font:800 110px/1.05 Arc;color:#2bb673">97</div><div style="font:800 34px Arc;color:#1d3f9a">A ✓</div>`, k, -3, 200, 300); } }
  if (name === "both") { const k = clamp(lt / 0.25); h += paperCard(`<div style="font:800 24px Arc;color:#667">PROYECTO FINAL</div><div style="font:800 40px/1.3 Arc;color:#2f7bf6;margin-top:8px">you · 97</div><div style="font:800 40px/1.3 Arc;color:#e6402e;opacity:${t > S(124) - 0.06 ? 1 : 0}">Lexi · 97</div>`, k, -2, 170, 340); }
  if (name === "breecomment") h += phoneFrame(lexiPost(t), ...popIn(lt));
  if (name === "texts") h += phoneFrame(lexiChat(t), ...popIn(lt));
  if (name === "choice") h += choiceOv(t, "SHOW SEÑORA RUIZ YOUR NOTES", "MAKE LEXI PRESENT IT IN SPANISH", 146, 152, 162);
  h += capHtml(t, name);
  if (name === "end") h += endOv(lt);
  ov.innerHTML = h;
  if (name === "snap") { const cv = phoneTex.userData.c; cv.style.cssText = "width:100%;height:100%;display:block"; document.getElementById("ph").appendChild(cv); }
};
window.renderAt(0); setTimeout(() => (window.ready = true), 80);
</script></body></html>
