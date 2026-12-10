
const vikSeat = (face = "smug") => { sit(VIK, true); put(VIK, club, 0, -0.35, 0); VIK.setFace(face); VIK.pose({ la: [-0.9, 0.2], ra: [-0.9, -0.2] }); };
const SC = {
  walkup(lt) { // so you walk up to Viktor, in front of the whole club, and challenge him to a rematch
    clubBoard(); crowd((i) => (lt > 1.6 ? (i % 2 ? "shock" : "whisper") : "neutral")); const t = shot("walkup") + lt, k = clamp(lt / 1.3);
    vikSeat(lt > 2.2 ? "smug" : "happy"); put(REF, club, -1.5, -1.0, 0.3); REF.setFace("neutral");
    put(YOU, club, mix(-1.4, -1.1, ease(k)), mix(1.55, 1.0, ease(k)), 0.75); if (lt > 0.03 && k < 1) walk(YOU, t, 0.9); else YOU.pose(lt > 1.8 ? { ra: [-1.55, -0.25] } : {}); YOU.setFace(lt > 1.2 ? "angry" : "determined"); if (k >= 1) YOU.g.rotation.y = 1.0;
    drift(lt / 3.0, v3(0.3, 3.5, 9.6), v3(0.9, 3.45, 7.8), v3(-0.55, 2.8, 0.3), v3(-0.3, 2.8, 0.4), 40); return club; },
  grins(lt) { // ...but he just grins
    clubBoard(); crowd((i) => (i % 2 ? "shock" : "whisper"), true); vikSeat("grin"); VIK.head.rotation.y = 0.25; put(YOU, club, -1.15, 1.0, 1.0); YOU.setFace("angry");
    drift(lt / 1.6, v3(0.6, 3.1, 4.4), v3(-0.6, 3.05, 4.0), v3(0, 2.75, -0.4), v3(0, 2.75, -0.4), 36); clearView(VIK); return club; },
  viksays(lt) { // Viktor (Liam): "Fine. Loser quits the club." He stands.
    clubBoard(); crowd("shock", true); put(VIK, club, 0, -0.5, 0.15); VIK.setFace(lt > 0.3 ? "smug" : "grin"); VIK.pose(lt > 0.8 ? POSES.point : {}); if (Math.floor(lt * 7) % 2) VIK.talk();
    front(VIK, 2.2, -0.15, 0, 34); clearView(VIK); return club; },
  saturday(lt) { drawBoard([""], "white"); crowd("whisper"); vikSeat("smug"); put(YOU, club, -1.15, 1.0, 1.0); YOU.setFace("determined");
    cam(v3(0.2, 3.6, 7.0), v3(0.2, 2.8, 0), 40); return club; },
  post(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("hurt"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  snap(lt) { sit(YOU, true); put(YOU, room, 0.45, -0.25, 0); YOU.setFace("determined"); YOU.pose({ la: [-1.0, 0.3], ra: [-1.25, -0.3] }); YOU.head.rotation.x = 0.45; phoneAt(shot("snap") + lt);
    glow.intensity = 3; glow.position.set(0.45, 2.6, 1.6); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  live(lt) { // Saturday, the club streams it live: the match, the whole club watching
    clubBoard(true); crowd("neutral", true); vikSeat("smug"); seat(YOU, 1); YOU.setFace("determined"); put(REF, club, -1.6, 0.6, Math.PI / 2); REF.setFace("neutral");
    trophy.visible = false; drift(lt / 1.8, v3(2.6, 4.4, 5.4), v3(2.3, 4.3, 4.9), v3(0, 2.2, 0.4), v3(0, 2.2, 0.4), 42); return club; },
  winning(lt) { // and you're winning. Up a whole rook. (your face across the board)
    clubBoard(true); crowd("whisper"); seat(YOU, 1); YOU.setFace(lt > 0.6 ? "smug" : "determined"); vikSeat("worried"); trophy.visible = false;
    const p = headPos(YOU); cam(v3(p.x - 0.6, p.y + 0.4, p.z - 4.6), v3(p.x, p.y - 0.15, p.z), 36); clearView(YOU); return club; },
  quiet(lt) { // the room goes quiet
    clubBoard(true); crowd("shock"); vikSeat("worried"); seat(YOU, 1); trophy.visible = false;
    drift(lt / 1.2, v3(0, 3.6, 6.4), v3(0, 3.5, 5.9), v3(0, 2.7, -0.6), v3(0, 2.7, -0.6), 44); return club; },
  phone(lt) { clubBoard(true); vikSeat("smug"); trophy.visible = false; hold(VIK, "litphone"); VIK.pose({ la: [-0.9, 0.2], ra: [-0.5, -0.1] }); uprightProp(VIK);
    cam(v3(0.4, 2.0, 2.6), v3(0, 1.2, -0.2), 40); return club; },
  cousin(lt) { // his cousin, in the front row, typing. Feeding him moves.
    clubBoard(true); crowd("neutral", false, 4); put(COUSIN, club, -2.2, -0.2, 0.5); COUSIN.setFace(lt > 1.0 ? "smug" : "neutral"); COUSIN.pose({ la: [-1.3, 0.3], ra: [-1.3 + Math.sin(lt * 30) * 0.04, -0.3] }); COUSIN.head.rotation.x = 0.3;
    hold(COUSIN, "litphone"); uprightProp(COUSIN); trophy.visible = false; front(COUSIN, 2.4, 0.35, 0, 36); clearView(COUSIN); return club; },
  tellref(lt) { // you tell the referee. And he says: "Quit stalling."
    clubBoard(true); crowd((i) => (i % 2 ? "grin" : "neutral")); vikSeat("smug"); trophy.visible = false; put(YOU, club, 1.2, 1.4, 0); faceTo(YOU, -1.2, 0.6); YOU.setFace("angry"); YOU.pose(POSES.point);
    put(REF, club, -1.2, 0.6, 0); faceTo(REF, 1.2, 1.4); const said = shot("tellref") + lt > S(112) - 0.1; REF.setFace(said ? "angry" : "neutral"); REF.pose(said ? POSES.point : {});
    drift(lt / 2.6, v3(0.2, 3.6, 7.6), v3(0.1, 3.5, 7.0), v3(0, 2.9, 0.6), v3(0, 2.9, 0.6), 40); return club; },
  mate(lt) { // ten moves later: checkmate
    clubBoard(true); const t = shot("mate") + lt; crowd((i) => (i % 2 ? "shock" : "grin")); trophy.visible = false; put(VIK, club, 0, -0.5, 0); VIK.setFace("grin"); VIK.pose(lt > 0.5 ? POSES.cheer : {}); seat(YOU, 1); YOU.setFace("shock");
    drift(lt / 1.6, v3(2.4, 3.6, 6.4), v3(2.2, 3.55, 5.9), v3(0, 3.0, -0.3), v3(0, 3.0, -0.3), 40); return club; },
  lose(lt) { // you lose. And you're out of the club.
    clubBoard(true); crowd((i) => (i % 2 ? "grin" : "whisper")); trophy.visible = false; put(YOU, club, 0.9, 1.8, 0.3); YOU.setFace(lt > 0.8 ? "cry" : "hurt"); YOU.head.rotation.x = 0.2;
    front(YOU, 2.3, 0.2, 0.1, 36); clearView(YOU); return club; },
  texts(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace(lt > 1.0 ? "angry" : "shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  choice(lt) { // send the stream to the state chess board... or play him again, with no phones? You by the board, your phone in hand
    drawBoard([""], "white"); trophy.visible = false; put(YOU, club, 0.4, 1.9, 0); YOU.setFace(lt > 1.6 ? "determined" : "angry"); YOU.pose({ ra: [-1.25, 0.1] }); hold(YOU, "phone"); uprightProp(YOU); const k = lt / 3.7;
    cam(v3(0.4 - k * 0.2, 3.5, 7.2 - k * 0.6), v3(0.4, 3.0, 1.9), 40); return club; },
  end(lt) { drawBoard([""], "white"); trophy.visible = false; put(YOU, club, 0, 1.6, 0); YOU.setFace("happy"); YOU.pose({ la: [-1.45, -0.15], ra: [-1.45, 0.15] });
    club.add(sign); sign.position.set(0, 2.05 + Math.sin(lt * 4) * 0.02 - 0.3 * (1 - outBack(lt / 0.3)), 2.95); sign.rotation.set(0, 0, Math.sin(lt * 3) * 0.02);
    cam(v3(0, 3.0, 10.6 - lt * 0.3), v3(0, 3.2, 2.0), 40); return club; },
};
SC.poll = () => { const s = SC.walkup(0); drawBoard([""], "white"); return s; };   // the PREVIOUSLY card sits on the reel's actual first frame (opener_bg "first-frame")

const CHS = [[-5, "YOU GUYS CHOSE:"], [-2, c(R, "A REMATCH.")], [0, "SO YOU WALK"], [3, `UP TO ${c(R, "VIKTOR,")}`], [6, "IN FRONT OF"], [9, "THE WHOLE CLUB,"], [12, "AND CHALLENGE HIM"], [15, `TO ${c(Y, "A REMATCH.")}`],
  [18, "BUT HE JUST"], [21, c(R, "GRINS.")], [22, c(Y, "SATURDAY, NOON.")], [24, "THEN THE CLUB"], [27, "POSTS IT:"], [29, `“${c(R, "VIKTOR")} VERSUS`], [31, c(R, "THE EXCUSE KID.”")], [34, c(R, "TWO HUNDRED")], [36, "PEOPLE SIGN UP"],
  [38, "TO WATCH."], [41, `EVEN ${c(Y, "THE REFEREE")}`], [44, "SHARES IT,"], [46, `WITH A ${c(R, "LAUGHING FACE.")}`], [50, "SO EVERY NIGHT,"], [53, `YOU TAKE A ${c(G, "PICTURE")}`], [57, "OF YOUR NOTES,"],
  [60, `AND ${c(G, "UNSPOOL")}`], [62, "TURNS THEM INTO"], [65, `${c(G, "REELS")} AND ${c(G, "QUIZZES.")}`], [68, "SATURDAY,"], [69, "THE CLUB"], [71, `STREAMS IT ${c(R, "LIVE.")}`], [74, "AND YOU'RE"], [76, c(G, "WINNING.")],
  [77, `UP A ${c(G, "WHOLE ROOK.")}`], [81, "THE ROOM"], [83, "GOES QUIET."], [85, "BUT THEN YOU SEE"], [89, `${c(R, "HIS PHONE,")}`], [91, "LIT UP"], [93, "UNDER THE TABLE."], [96, `${c(R, "HIS COUSIN,")}`], [98, "IN THE FRONT ROW,"],
  [102, c(R, "TYPING.")], [103, c(R, "FEEDING HIM MOVES.")], [106, "YOU TELL"], [108, "THE REFEREE."], [110, "AND HE SAYS:"], [113, c(R, "“QUIT STALLING.”")], [115, "TEN MOVES LATER:"], [118, c(R, "CHECKMATE.")], [119, c(R, "YOU LOSE.")],
  [121, "AND YOU'RE"], [123, c(R, "OUT OF THE CLUB.")], [127, `THEN ${c(R, "VIKTOR")} TEXTS YOU:`], [131, "“GOOD GAME,"], [133, c(R, "EXCUSE KID.”")], [135, "DO YOU SEND"], [138, `THE STREAM TO`], [141, c(G, "THE STATE CHESS BOARD...")],
  [145, "OR PLAY HIM AGAIN,"], [149, `WITH ${c(R, "NO PHONES?")}`]];
const CH = CHS.map(([k, h]) => [O + k, h]);
// the club's post: sign-ups count to 200 on "Two hundred"; the referee's share on "Even"
const clubPost = (t) => { const kc = clamp((t - S(34) + 0.1) / 0.9), n = Math.round(200 * ease(kc)), kr = clamp((t - S(41) + 0.08) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("♞", "#2a3a5a", "chessclub.official")}
    <div style="height:270px;background:linear-gradient(160deg,#2a3a5a,#7a1f2e);color:#fff;text-align:center;padding-top:44px"><div style="font:800 22px Arc;opacity:.8">SATURDAY · NOON · LIVE</div><div style="font:800 40px/1.15 Arc;margin-top:14px">VIKTOR<br>vs.<br><span style="color:#ffd23f">THE EXCUSE KID</span> 🍿</div></div>
    <div style="padding:10px 14px;font:800 19px Arc;color:#111">👥 ${n} going</div>
    <div style="margin:4px 12px;padding:10px 12px;background:#fff6d6;border-radius:12px;font:700 18px/1.3 Arc;color:#111;opacity:${clamp(kr * 3)};transform:scale(${0.7 + 0.3 * outBack(kr)});transform-origin:0 50%"><b>ref.hansen</b> shared this 😂😂<br><span style="color:#c08a10">the referee</span></div></div>`; };
// the cousin's texts on Viktor's phone under the table
const cuzChat = (t) => { const k1 = clamp((t - shot("phone") - 0.5) / 0.2), k2 = clamp((t - S(90) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${chatHead("C", "#596a7e", "cuz")}<div style="padding:6px 12px">${stamp("Saturday 12:41 PM")}${bub("knight to f6", false, k1)}${bub("then queen h4. trust 👀", false, k2)}</div></div>`; };
const vikChat = (t) => { const k = clamp((t - S(131) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${chatHead("V", "#7a1f2e", "viktor")}<div style="padding:6px 12px">${stamp("Saturday 2:05 PM")}${bub("♟️", false)}${bub("good game, excuse kid", false, k)}</div></div>`; };

window.renderAt = (t) => {
  let i = 0; for (let j = 0; j < SH.length; j++) if (t >= SH[j][1]) i = j;
  const [name, t0] = SH[i], lt = t - t0;
  ALL.forEach((P) => { P.g.removeFromParent(); if (P.propObj) { P.propObj.removeFromParent(); P.propObj = null; } sit(P, false); P.head.rotation.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.g.position.y = 0; P.pose(); });
  EXTRAS.forEach((P) => { if (!P) return; P.g.removeFromParent(); sit(P, false); P.g.position.y = 0; P.pose(); });
  [sign, phone].forEach((o) => o.removeFromParent()); trophy.visible = true;
  lamp.intensity = 9; glow.intensity = 0;
  const scene = SC[name](lt);
  glc.style.filter = BLUR[name] ? "blur(4px) brightness(.55)" : name === "poll" ? "brightness(.95) contrast(1.08) saturate(1.12)" : name === "phone" ? "brightness(.7) contrast(1.1)" : "contrast(1.08) saturate(1.12)";
  renderer.render(scene, camera);
  let h = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,${name === "poll" ? 0.3 : 0.4}) 100%)"></div>`;
  if (name === "poll") h += pollCard(t, "THE CHESS FINAL · PART 1", "DEMAND THEY CHECK THE CAMERA", "CHALLENGE HIM TO A REMATCH", "b");
  if (name === "walkup") h += tag("CHESS CLUB", lt, "#2a3a5a", "#fff", 120, 40);
  if (name === "saturday") { const k = clamp(lt / 0.22); h += paperCard(`<div style="background:#2a3a5a;color:#fff;font:800 26px Arc;padding:8px;border-radius:6px">♞ REMATCH</div><div style="font:800 60px/1.1 Arc;color:#222;margin-top:12px">SATURDAY</div><div style="font:800 44px Arc;color:#1d3f9a">12:00</div><div style="font:800 26px Arc;color:#fff;background:#e6402e;border-radius:8px;padding:6px;margin-top:10px">LOSER QUITS THE CLUB</div>`, k, -3, 160, 380); }
  if (name === "post") h += phoneFrame(clubPost(t), ...popIn(lt));
  if (name === "snap") h += snapOv(t, lt);
  if (name === "live" || name === "winning" || name === "quiet") h += `<div style="position:absolute;left:24px;top:110px"><span style="display:inline-flex;align-items:center;gap:10px;background:#e6402e;color:#fff;font:800 30px Arc;padding:6px 16px;border-radius:10px">● LIVE</span><span style="margin-left:10px;background:rgba(0,0,0,.6);color:#fff;font:800 26px Arc;padding:6px 14px;border-radius:10px">👁 214</span></div>`;
  if (name === "live") h += tag("SATURDAY · NOON", lt, "#1b1f3a", "#fff", 190, 36);
  if (name === "winning" && t > S(77) - 0.08) { const k = clamp((t - S(77) + 0.08) / 0.25); h += paperCard(`<div style="font:800 26px Arc;color:#667">MATERIAL</div><div style="font:800 80px/1.1 Arc;color:#2bb673">+5 ♜</div><div style="font:800 30px Arc;color:#1d3f9a">UP A WHOLE ROOK</div>`, k, -3, 170, 320); }
  if (name === "phone") h += phoneFrame(cuzChat(t), ...popIn(lt)) + tag("UNDER THE TABLE", lt, "#e6402e", "#fff", 140, 36);
  if (name === "cousin") h += tag("HIS COUSIN · FRONT ROW", lt, "#e6402e", "#fff", 150, 38);
  if (name === "tellref" && t > S(113) - 0.05) h += tag("“QUIT STALLING.”", t - S(113) + 0.05, "#e6402e", "#fff", 170, 50);
  if (name === "mate" && t > S(118) - 0.08) h += tag("CHECKMATE ♚", t - S(118) + 0.08, "#111", "#fff", 170, 56);
  if (name === "lose" && t > S(123) - 0.08) h += tag("OUT OF THE CLUB", t - S(123) + 0.08, "#e6402e", "#fff", 170, 50);
  if (name === "texts") h += phoneFrame(vikChat(t), ...popIn(lt));
  if (name === "choice") h += choiceOv(t, "SEND THE STREAM TO THE STATE CHESS BOARD", "PLAY HIM AGAIN, NO PHONES", 137, 146, 151);
  h += capHtml(t, name);
  if (name === "end") h += endOv(lt);
  ov.innerHTML = h;
  if (name === "snap") { const cv = phoneTex.userData.c; cv.style.cssText = "width:100%;height:100%;display:block"; document.getElementById("ph").appendChild(cv); }
};
window.renderAt(0); setTimeout(() => (window.ready = true), 80);
</script></body></html>
