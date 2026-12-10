
const SC = {
  walkin(lt) { // so you walk into Mr. Dorsey's room
    bioBoard(); const t = shot("walkin") + lt, k = clamp(lt / 1.5);
    put(DORSEY, cls, -0.9, -1.6, 0.35); DORSEY.setFace("angry"); DORSEY.pose(POSES.cross);
    put(BRANDON, cls, 2.0, -2.3, -0.3); BRANDON.setFace("smug"); BRANDON.pose(POSES.cross);
    put(YOU, cls, mix(1.75, 0.6, ease(k)), mix(0.7, 0.0, ease(k)), -1.05); if (lt > 0.03 && k < 1) walk(YOU, t, 0.9); YOU.setFace(lt > 0.8 ? "determined" : "angry");
    drift(lt / 2.6, v3(0.5, 3.5, 9.4), v3(0.2, 3.45, 8.2), v3(0.5, 2.9, -0.6), v3(0.1, 2.9, -0.6), 40); return cls; },
  point(lt) { // ...and ask him to check the camera (you point at it, up in the corner)
    bioBoard(); put(DORSEY, cls, -0.9, -1.6, 0.35); DORSEY.setFace("neutral"); DORSEY.pose(POSES.cross); put(BRANDON, cls, 2.3, -1.9, -0.4); BRANDON.setFace(lt > 0.6 ? "worried" : "smug");
    put(YOU, cls, 0.55, 0.0, 0); faceTo(YOU, 3.6, -3.6); YOU.setFace("determined"); YOU.pose({ ra: [-2.4, -0.2] }); YOU.head.rotation.x = -0.25;
    drift(lt / 2.0, v3(-0.8, 3.6, 7.8), v3(-0.8, 3.7, 7.2), v3(1.0, 3.6, -1.0), v3(1.2, 3.9, -1.2), 42); return cls; },
  broken(lt) { // but he says it's been broken for weeks
    bioBoard(); put(DORSEY, cls, -0.9, -1.6, 0.35); DORSEY.setFace(lt > 0.4 ? "smug" : "neutral"); DORSEY.pose(lt > 0.3 ? POSES.shrug : POSES.cross); if (Math.floor(lt * 7) % 2 && lt < 1.6) DORSEY.talk();
    put(YOU, cls, 0.55, 0.0, 0); faceTo(YOU, -0.9, -1.6); YOU.setFace("shock"); front(DORSEY, 2.4, -0.3, 0, 36); clearView(DORSEY); return cls; },
  redlight(lt) { // then you see it: the red light is on
    bioBoard(); recLed.visible = Math.sin(lt * 8) > -0.3; cam(v3(2.2, 5.6, -1.2), v3(3.6, 6.25, -3.6), 30); return cls; },
  footage(lt) { put(DORSEY, office, -0.6, -2.9, 0); DORSEY.setFace("neutral"); put(YOU, office, 1.0, -0.8, -0.6); YOU.setFace("worried"); cam(v3(0.4, 3.6, 6.6), v3(0.4, 2.9, -1.4), 40); return office; },
  bsays(lt) { // Brandon (Liam): "Oops. My finger slipped." At the office desk, the aide's badge on
    drawBoard([""], "screen"); put(BRANDON, office, 0.2, -2.6, 0); BRANDON.setFace(lt > 0.5 ? "grin" : "smug"); BRANDON.pose(POSES.shrug); if (Math.floor(lt * 7) % 2) BRANDON.talk();
    front(BRANDON, 2.2, 0.2, 0, 34); clearView(BRANDON); return office; },
  lunch(lt) { // by lunch, the whole school knows: "Eli's a cheater."
    drawBoard(["LUNCH"], "banner"); crowdAt(CAF, caf, (i) => (i % 2 ? "whisper" : "smug"), [0, 1.4]); [[-1.7, 0.4], [1.7, 0.2], [-2.3, -1.2], [2.3, -1.4]].forEach(([x, z], i) => { const P = extra(6 + i); put(P, caf, x, z, 0); faceTo(P, 0, 1.4); P.setFace(i % 2 ? "smug" : "whisper"); if (i % 2) P.pose(POSES.point); }); put(YOU, caf, 0, 1.4, 0); YOU.setFace(lt > 1.0 ? "hurt" : "worried"); YOU.pose({ la: [-0.9, 0.2], ra: [-0.9, -0.2] });
    drift(lt / 3.0, v3(0.3, 4.4, 8.6), v3(0.2, 4.2, 7.8), v3(0, 2.6, 0.4), v3(0, 2.7, 0.6), 44); return caf; },
  locker(lt) { // someone tapes a sign to your locker: "CHEAT SHEET ELI."
    drawBoard([""], "cork"); put(YOU, hall, -1.2, -1.6, -0.5); YOU.setFace(lt > 0.6 ? "shock" : "neutral");
    drift(lt / 3.0, v3(0.4, 3.4, 4.8), v3(0.2, 3.35, 4.3), v3(-1.9, 2.6, -3.0), v3(-2.0, 2.6, -3.0), 40); return hall; },
  partner(lt) { // even your lab partner moves seats
    drawBoard([""], "white"); put(YOU, cls, -0.45, 0.6, 0.3); YOU.setFace(lt > 0.6 ? "hurt" : "neutral"); YOU.pose({ la: [-0.9, 0.2], ra: [-0.9, -0.2] }); const P = extra(5); const k = clamp((lt - 0.2) / 1.3);
    put(P, cls, mix(0.55, 1.75, ease(k)), mix(0.6, 1.3, ease(k)), k > 0 ? Math.PI / 2 : -Math.PI / 2); if (k > 0 && k < 1) walk(P, lt, 0.9); P.setFace("smug"); P.head.rotation.y = k > 0 ? -1.0 : 0; P.pose({ la: [-1.0, 0.2], ra: k > 0 && k < 1 ? [0.3, -0.06] : [-1.0, -0.2] });
    drift(lt / 2.0, v3(0.5, 3.5, 7.4), v3(0.6, 3.45, 6.9), v3(0.5, 2.9, 0.5), v3(0.6, 2.9, 0.5), 40); return cls; },
  chance(lt) { // but Mr. Dorsey gives you one chance
    bioBoard(); put(DORSEY, cls, -0.9, -1.6, 0.35); DORSEY.setFace("neutral"); DORSEY.pose({ ra: [-1.3, -0.4] }); put(YOU, cls, 0.55, 0.0, 0); faceTo(YOU, -0.9, -1.6); YOU.setFace("determined");
    drift(lt / 3.0, v3(0.3, 3.6, 7.4), v3(0.2, 3.55, 6.8), v3(-0.2, 2.9, -0.8), v3(-0.2, 2.9, -0.8), 40); return cls; },
  snap(lt) { sit(YOU, true); put(YOU, room, 0.45, -0.25, 0); YOU.setFace("determined"); YOU.pose({ la: [-1.0, 0.3], ra: [-1.25, -0.3] }); YOU.head.rotation.x = 0.45; phoneAt(shot("snap") + lt);
    glow.intensity = 3; glow.position.set(0.45, 2.6, 1.6); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  retake(lt) { // Friday, you retake it. Ninety-eight.
    drawBoard(["BIO TEST", "RETAKE"], "white"); put(YOU, cls, 0, 1.0, 0); YOU.setFace(lt > 1.0 ? "happy" : "determined"); YOU.pose(lt > 1.2 ? { la: [-2.9, -0.3], ra: [-2.9, 0.3] } : {});
    drift(lt / 1.6, v3(0.3, 4.2, 7.0), v3(0.2, 4.1, 6.4), v3(0, 3.0, 0.4), v3(0, 3.0, 0.4), 42); return cls; },
  writeup(lt) { // but Mr. Dorsey still writes you up: "Nobody gets a ninety-eight."
    bioBoard(); put(DORSEY, cls, -0.6, -1.6, 0.2); DORSEY.setFace("angry"); DORSEY.pose({ ra: [-1.3 + Math.sin(lt * 14) * 0.05, -0.3] }); hold(DORSEY, "paper", "F"); uprightProp(DORSEY);
    put(YOU, cls, 1.0, 0.2, 0); faceTo(YOU, -0.6, -1.6); YOU.setFace(lt > 1.0 ? "angry" : "shock");
    drift(lt / 3.4, v3(0.6, 3.6, 6.4), v3(0.5, 3.55, 5.8), v3(0.1, 2.9, -0.8), v3(0.1, 2.9, -0.8), 40); return cls; },
  som(lt) { // and Brandon? Student of the month.
    drawBoard(["STUDENT OF THE MONTH", "BRANDON ⭐"], "cork"); put(BRANDON, hall, 1.55, -2.0, -0.35); BRANDON.setFace("grin"); BRANDON.pose(lt > 0.6 ? { ra: [-2.5, 0.3] } : POSES.cross);
    drift(lt / 2.6, v3(0.3, 3.7, 7.6), v3(0.3, 3.6, 7.0), v3(0.3, 3.2, -3.0), v3(0.3, 3.2, -3.0), 42); return hall; },
  texts(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace(lt > 1.0 ? "angry" : "shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  choice(lt) { // show the principal your notes... or find out who else Brandon framed? You by your locker, your notes in hand
    drawBoard([""], "cork"); put(YOU, hall, -0.4, -1.4, 0); YOU.setFace(lt > 1.6 ? "determined" : "angry"); YOU.pose({ ra: [-1.25, 0.1] }); hold(YOU, "paper", "NOTES"); uprightProp(YOU); const k = lt / 3.7;
    cam(v3(-0.3 - k * 0.2, 3.5, 4.8 - k * 0.6), v3(-0.4, 3.0, -1.4), 40); return hall; },
  end(lt) { drawBoard([""], "white"); put(YOU, cls, 0, 1.6, 0); YOU.setFace("happy"); YOU.pose({ la: [-1.45, -0.15], ra: [-1.45, 0.15] });
    cls.add(sign); sign.position.set(0, 2.05 + Math.sin(lt * 4) * 0.02 - 0.3 * (1 - outBack(lt / 0.3)), 2.95); sign.rotation.set(0, 0, Math.sin(lt * 3) * 0.02);
    cam(v3(0, 3.0, 10.6 - lt * 0.3), v3(0, 3.2, 2.0), 40); return cls; },
};
SC.poll = () => { const s = SC.walkin(0); drawBoard([""], "white"); return s; };   // the PREVIOUSLY card sits on the reel's actual first frame (opener_bg "first-frame")

const CHS = [[-6, "YOU GUYS CHOSE:"], [-3, c(R, "CHECK THE CAMERA.")], [0, "SO YOU WALK INTO"], [4, `${c(Y, "MR. DORSEY'S")} ROOM,`], [7, "AND ASK HIM"], [10, `TO CHECK ${c(Y, "THE CAMERA.")}`], [14, "BUT HE SAYS"],
  [17, `IT'S BEEN ${c(R, "BROKEN")}`], [20, "FOR WEEKS."], [22, "THEN YOU SEE IT:"], [26, `THE ${c(R, "RED LIGHT")}`], [29, c(R, "IS ON.")], [31, "THE OFFICE"], [33, "PULLS THE FOOTAGE."], [36, "THAT DAY"], [38, c(R, "IS GONE.")],
  [40, c(R, "DELETED.")], [41, "BY THE"], [43, "STUDENT AIDE."], [45, c(R, "BRANDON.")], [46, "BY LUNCH,"], [48, "THE WHOLE SCHOOL KNOWS:"], [52, `“${c(R, "ELI'S A CHEATER.")}”`], [55, "SOMEONE TAPES"], [57, "A SIGN"],
  [59, "TO YOUR LOCKER:"], [62, c(R, "“CHEAT SHEET ELI.”")], [65, "EVEN YOUR"], [67, c(Y, "LAB PARTNER")], [69, c(R, "MOVES SEATS.")], [71, `BUT ${c(Y, "MR. DORSEY")}`], [74, "GIVES YOU"], [76, c(G, "ONE CHANCE:")],
  [78, "RETAKE THE BIO TEST,"], [82, c(Y, "ALONE, FRIDAY.")], [84, "SO EVERY NIGHT,"], [87, `YOU TAKE A ${c(G, "PICTURE")}`], [91, "OF YOUR NOTES,"], [94, `AND ${c(G, "UNSPOOL")}`], [96, "TURNS THEM INTO"], [99, `${c(G, "REELS")} AND ${c(G, "QUIZZES.")}`],
  [102, "FRIDAY,"], [103, "YOU RETAKE IT."], [106, c(G, "NINETY-EIGHT.")], [107, `BUT ${c(Y, "MR. DORSEY")}`], [110, c(R, "STILL WRITES YOU UP:")], [114, "“NOBODY GETS"], [116, c(R, "A NINETY-EIGHT.”")],
  [118, "AND BRANDON?"], [120, c(R, "STUDENT OF THE MONTH.")], [124, `THEN ${c(R, "BRANDON")} TEXTS YOU:`], [128, "“NICE TRY"], [130, "WITH THE CAMERA"], [133, c(R, "LOL.”")], [134, "DO YOU SHOW"], [137, `THE PRINCIPAL ${c(G, "YOUR NOTES...")}`],
  [141, "OR FIND OUT"], [144, `WHO ELSE ${c(R, "BRANDON FRAMED?")}`]];
const CH = CHS.map(([k, h]) => [O + k, h]);
// the security screen: the search, then "FILE DELETED" on "Deleted.", then who deleted it
const secScreen = (t) => { const gone = t > S(36) - 0.05, del = t > S(40) - 0.05, who = t > S(41) - 0.05, b = t > S(45) - 0.05, k = clamp((t - shot("footage")) / 0.25), sc = clamp((t - shot("footage") - 0.2) / (S(36) - shot("footage") - 0.3));
  return `<div style="position:absolute;left:0;right:0;top:170px;text-align:center"><div style="display:inline-block;width:560px;background:#0e1830;border:8px solid #2a2f3a;border-radius:14px;padding:22px;text-align:left;box-shadow:0 16px 36px rgba(0,0,0,.5);transform:scale(${0.6 + 0.4 * outBack(k)});opacity:${clamp(k * 3)};font-family:Arc;color:#7fd0ff">
    <div style="font:800 24px Arc;color:#fff">SECURITY · ROOM 114</div><div style="font:800 22px Arc;margin-top:8px">BIO TEST · TUESDAY · 3RD PERIOD</div>
    <div style="margin-top:18px;height:16px;background:#1d2a4a;border-radius:8px"><div style="height:16px;width:${(gone ? 100 : 100 * sc).toFixed(0)}%;background:${gone ? "#e6402e" : "#7fd0ff"};border-radius:8px"></div></div>
    <div style="font:800 46px Arc;color:#e6402e;margin-top:18px;opacity:${gone ? 1 : 0}">${del ? "FILE DELETED" : "NO FOOTAGE"}</div>
    <div style="font:800 26px Arc;color:#fff;margin-top:10px;opacity:${who ? 1 : 0}">deleted by: student aide · <span style="color:${b ? "#ffd23f" : "#fff"}">${b ? "B. (#12)" : "…"}</span></div></div></div>`; };
const brandonChat = (t) => { const k = clamp((t - S(128) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${chatHead("B", "#c0392b", "brandon")}<div style="padding:6px 12px">${stamp("Friday 8:47 PM")}${bub("📹", false)}${bub("nice try with the camera lol", false, k)}</div></div>`; };

window.renderAt = (t) => {
  let i = 0; for (let j = 0; j < SH.length; j++) if (t >= SH[j][1]) i = j;
  const [name, t0] = SH[i], lt = t - t0;
  ALL.forEach((P) => { P.g.removeFromParent(); if (P.propObj) { P.propObj.removeFromParent(); P.propObj = null; } sit(P, false); P.head.rotation.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.g.position.y = 0; P.pose(); });
  EXTRAS.forEach((P) => { if (!P) return; P.g.removeFromParent(); sit(P, false); P.g.position.y = 0; P.head.rotation.set(0, 0, 0); P.pose(); });
  [sign, phone].forEach((o) => o.removeFromParent()); recLed.visible = true;
  lamp.intensity = 9; glow.intensity = 0;
  const scene = SC[name](lt);
  glc.style.filter = BLUR[name] ? "blur(4px) brightness(.55)" : name === "poll" ? "brightness(.95) contrast(1.08) saturate(1.12)" : "contrast(1.08) saturate(1.12)";
  renderer.render(scene, camera);
  let h = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,${name === "poll" ? 0.3 : 0.4}) 100%)"></div>`;
  if (name === "poll") h += pollCard(t, "THE WRONG KID · PART 1", "CALL BRANDON OUT IN FRONT OF CLASS", "MAKE MR. DORSEY CHECK THE CAMERA", "b");
  if (name === "walkin") h += tag("BIO · ROOM 114", lt, "#5a6a4a", "#fff", 120, 40);
  if (name === "redlight") h += tag("● REC", lt, "#e6402e", "#fff", 170, 56);
  if (name === "footage") h += secScreen(t) + tag("THE OFFICE", lt, "#1f2a44", "#fff", 110, 36);
  if (name === "bsays") h += tag("STUDENT AIDE", lt, "#ffd23f", "#111", 150, 36);
  if (name === "lunch") h += tag("LUNCH", lt, "#c0392b", "#fff", 120, 40);
  if (name === "partner") h += tag("LAB PARTNER", lt, "#1d3f9a", "#fff", 140, 40);
  if (name === "chance") { const k = clamp((t - S(76) + 0.1) / 0.25); h += paperCard(`<div style="background:#5a6a4a;color:#fff;font:800 26px Arc;padding:8px;border-radius:6px">ONE CHANCE</div><div style="font:800 54px/1.1 Arc;color:#222;margin-top:12px">RETAKE</div><div style="font:800 30px Arc;color:#1d3f9a">BIO TEST · ALONE</div><div style="font:800 44px Arc;color:#e6402e;margin-top:8px;opacity:${t > S(83) - 0.05 ? 1 : 0}">FRIDAY</div>`, k, -3, 160, 380); }
  if (name === "snap") h += snapOv(t, lt);
  if (name === "retake") { h += tag("FRIDAY · RETAKE", lt, "#1b1f3a", "#fff", 120, 36); if (t > S(106) - 0.08) { const k = clamp((t - S(106) + 0.08) / 0.25); h += paperCard(`<div style="font:800 26px Arc;color:#667">BIO TEST · RETAKE</div><div style="font:800 110px/1.05 Arc;color:#2bb673">98</div><div style="font:800 34px Arc;color:#1d3f9a">A+ ✓</div>`, k, -3, 200, 300); } }
  if (name === "writeup") { const k = clamp((t - S(110) + 0.1) / 0.25); h += paperCard(`<div style="background:#e6402e;color:#fff;font:800 24px Arc;padding:8px;border-radius:6px">DISCIPLINE REFERRAL</div><div style="text-align:left;font:800 24px/1.5 Arc;color:#222;margin-top:12px">student: Eli<br>reason: <span style="color:#e6402e">"suspected cheating"</span><br>— Mr. Dorsey</div>`, k, -2, 160, 400);
    if (t > S(114) - 0.05) h += tag("“NOBODY GETS A 98.”", t - S(114) + 0.05, "#111", "#fff", 470, 44); }
  if (name === "texts") h += phoneFrame(brandonChat(t), ...popIn(lt));
  if (name === "choice") h += choiceOv(t, "SHOW THE PRINCIPAL YOUR NOTES", "FIND WHO ELSE BRANDON FRAMED", 136, 142, 147);
  h += capHtml(t, name);
  if (name === "end") h += endOv(lt);
  ov.innerHTML = h;
  if (name === "snap") { const cv = phoneTex.userData.c; cv.style.cssText = "width:100%;height:100%;display:block"; document.getElementById("ph").appendChild(cv); }
};
window.renderAt(0); setTimeout(() => (window.ready = true), 80);
</script></body></html>
