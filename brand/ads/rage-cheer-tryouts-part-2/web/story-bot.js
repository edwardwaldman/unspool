
// Skyler's video: her crying face (rendered from the office into its own canvas)
let VID_URL = null;
const vidShot = () => { if (VID_URL) return; put(SKY, office, 0, 0.4, 0); SKY.setFace("cry"); VID_URL = snapshot(office, v3(0, 3.3, 3.2), v3(0, 3.15, 0.4), 36, 200); SKY.g.removeFromParent(); };

const SC = {
  grab(lt) { // so you grab Skyler's notebook, and run to Coach Dana
    drawBoard([""], "score"); crowd((i) => (lt > 0.6 ? (i % 2 ? "shock" : "whisper") : "neutral")); const t = shot("grab") + lt, got = lt > 0.45, k = clamp((lt - 0.9) / 1.6);
    put(SKY, gym, 0.95, -0.2, -0.5); SKY.setFace(got ? "shock" : "smug"); SKY.pose(got ? { la: [-0.5, 0.4], ra: [-0.6, -0.4] } : { ra: [-1.0, -0.1] }); if (!got) { hold(SKY, "notebook"); uprightProp(SKY); }
    put(YOU, gym, mix(-0.95, -3.4, ease(k)), mix(0.7, 2.6, ease(k)), lt > 0.9 ? -0.9 : 0.6); YOU.setFace(got ? "determined" : "angry"); if (lt > 0.9 && k < 1) walk(YOU, t * 1.4, 1.1); else YOU.pose(got ? { ra: [-1.0, -0.1] } : { ra: [-1.3, 0.3] });
    if (got) { if (YOU.propObj == null) hold(YOU, "notebook"); YOU.arms[1].rotation.x = -1.0; uprightProp(YOU); }
    drift(lt / 2.8, v3(-0.3, 3.5, 10.0), v3(-0.6, 3.45, 9.0), v3(-0.3, 3.0, 0), v3(-0.6, 3.0, 0.3), 40); return gym; },
  office(lt) { // ...to Coach Dana: you burst into her office
    drawBoard([""], "screen"); put(COACH, office, 0, -2.9, 0); COACH.setFace("neutral"); const k = clamp(lt / 0.6);
    put(YOU, office, mix(2.6, 1.3, ease(k)), mix(1.0, -0.6, ease(k)), -0.8); YOU.setFace("determined"); if (k < 1) walk(YOU, lt * 1.4, 1.1); hold(YOU, "notebook"); YOU.arms[1].rotation.x = -1.0; uprightProp(YOU);
    cam(v3(0.4, 3.6, 6.6), v3(0.4, 2.9, -1.4), 40); return office; },
  empty(lt) { // but the notebook is empty. Every page, torn out.
    drawBoard([""], "screen"); put(COACH, office, 0, -2.9, 0); COACH.setFace("neutral"); put(YOU, office, 1.3, -0.6, -0.8); YOU.setFace(lt > 0.3 ? "shock" : "determined"); YOU.pose({ la: [-1.2, 0.3], ra: [-1.2, -0.3] });
    cam(v3(0.4, 3.6, 6.6), v3(0.4, 2.9, -1.4), 40); return office; },
  crying(lt) { // and Skyler's already there, crying
    drawBoard([""], "screen"); put(COACH, office, -0.4, -2.9, 0.3); COACH.setFace("worried"); COACH.pose({ ra: [-1.0, 0.6] });
    put(SKY, office, 0.55, -2.5, -0.2); SKY.setFace("cry"); SKY.pose({ la: [-2.2, 0.5], ra: [-2.2, -0.5] }); SKY.head.rotation.x = 0.2; put(YOU, office, 2.0, 0.4, -0.9); YOU.setFace("shock");
    drift(lt / 1.6, v3(0.8, 3.6, 5.2), v3(0.7, 3.55, 4.7), v3(0.3, 2.9, -2.4), v3(0.3, 2.9, -2.4), 40); return office; },
  skysays(lt) { // Skyler (Jessica): "She's been bullying me, Coach."
    drawBoard([""], "screen"); put(COACH, office, -0.4, -2.9, 0.3); COACH.setFace("worried"); put(SKY, office, 0.55, -2.5, -0.2); SKY.setFace("cry"); if (Math.floor(lt * 7) % 2) SKY.talk(); SKY.pose({ ra: [-1.5, 0.25] });
    front(SKY, 2.1, 0.2, 0, 34); clearView(SKY); return office; },
  believes(lt) { // Coach believes her. Again.
    drawBoard([""], "screen"); put(COACH, office, -0.4, -2.6, 0.5); COACH.setFace("angry"); COACH.pose(POSES.cross); put(SKY, office, 0.7, -2.9, 0); SKY.setFace(lt > 0.8 ? "smug" : "cry");
    put(YOU, office, 1.6, -0.4, -0.9); YOU.setFace("hurt"); drift(lt / 1.8, v3(1.8, 3.6, 5.6), v3(1.7, 3.55, 5.1), v3(0.2, 2.9, -2.2), v3(0.2, 2.9, -2.2), 40); return office; },
  cold(lt) { // she looks at you like she doesn't even know you
    drawBoard([""], "screen"); put(COACH, office, -0.4, -2.6, 0.5); COACH.setFace("angry"); COACH.pose(POSES.cross); front(COACH, 2.0, 0.05, 0, 34); clearView(COACH); return office; },
  video(lt) { vidShot(); put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace("hurt"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  grades(lt) { // then Coach checks grades. Your Spanish is a D.
    drawBoard([""], "score"); put(COACH, gym, 0.6, -0.2, -0.4); COACH.setFace(lt > 1.0 ? "angry" : "neutral"); COACH.pose({ ra: [-1.1, -0.1] }); hold(COACH, "clipboard"); uprightProp(COACH);
    put(YOU, gym, -1.0, 0.6, 0.6); YOU.setFace(lt > 1.4 ? "cry" : "worried");
    drift(lt / 4.0, v3(-0.2, 3.5, 7.2), v3(-0.2, 3.45, 6.4), v3(-0.2, 2.9, 0), v3(-0.2, 2.9, 0), 40); return gym; },
  snap(lt) { sit(YOU, true); put(YOU, room, 0.45, -0.25, 0); YOU.setFace("determined"); YOU.pose({ la: [-1.0, 0.3], ra: [-1.25, -0.3] }); YOU.head.rotation.x = 0.45; phoneAt(shot("snap") + lt);
    glow.intensity = 3; glow.position.set(0.45, 2.6, 1.6); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  final(lt) { // Friday, you get a ninety-four
    drawBoard([""], "white"); put(YOU, exam, 0, 1.6, 0); YOU.setFace(lt > 0.6 ? "happy" : "determined"); YOU.pose(lt > 0.8 ? { la: [-2.9, -0.3], ra: [-2.9, 0.3] } : {});
    drift(lt / 1.4, v3(0.3, 4.4, 7.4), v3(0.2, 4.3, 6.8), v3(0, 3.0, 0.2), v3(0, 3.0, 0.2), 42); return exam; },
  back(lt) { // you're back
    drawBoard(["VARSITY CHEER", "MILA ✓"], "score"); const t = shot("back") + lt; crowd("happy", t); put(YOU, gym, 0, 0.8, 0); YOU.setFace("grin"); YOU.pose({ la: [-2.9, -0.3], ra: [-2.9, 0.3] }); YOU.g.position.y = 0.25 * Math.abs(Math.sin(t * 6));
    drift(lt / 1.4, v3(0, 3.6, 8.4), v3(0, 3.6, 7.6), v3(0, 3.4, 0), v3(0, 3.5, 0), 42); return gym; },
  trash(lt) { // then, in the trash, you find a torn page
    drawBoard(["GO EAGLES!"], "cork"); put(YOU, hall, 1.0, -2.2, 0.5); YOU.setFace(lt > 1.2 ? "shock" : "neutral"); YOU.pose(lt > 0.8 ? { ra: [-1.3, 0.2] } : { ra: [-0.6, 0.3] }); if (lt > 0.8) { hold(YOU, "page"); uprightProp(YOU); } else YOU.head.rotation.x = 0.35;
    drift(lt / 3, v3(-0.4, 3.6, 5.2), v3(-0.3, 3.5, 4.6), v3(1.2, 2.5, -2.4), v3(1.1, 2.7, -2.4), 42); return hall; },
  showcoach(lt) { // you show Coach. And Coach just shrugs: "Skyler's my captain now."
    drawBoard([""], "score"); crowd("neutral"); const sh = lt > S(124) - shot("showcoach") - 0.1;
    put(COACH, gym, 0.5, -0.4, -0.5); COACH.setFace(sh ? "smug" : "neutral"); COACH.pose(sh ? POSES.shrug : {}); put(SKY, gym, 1.9, -1.4, -0.4); SKY.setFace("smug"); SKY.pose({ la: [0, 0.06], ra: [-0.4, -0.9] });
    put(YOU, gym, -0.9, 0.6, 0.65); YOU.setFace(sh ? "angry" : "determined"); YOU.pose({ ra: [-1.5, 0.2] }); hold(YOU, "page"); uprightProp(YOU);
    drift(lt / 3.6, v3(-0.1, 3.6, 7.6), v3(0.0, 3.55, 7.0), v3(0.2, 2.9, -0.3), v3(0.3, 2.9, -0.3), 40); return gym; },
  texts(lt) { put(YOU, room, 0.45, -0.25, 0); sit(YOU, true); YOU.setFace(lt > 1.0 ? "angry" : "shock"); cam(v3(1.6, 3.4, 4.4), v3(0.4, 2.2, 0.9), 44); return room; },
  choice(lt) { // take the page to the principal... or show the whole team? You by the lockers, the page in your hand
    drawBoard([""], "cork"); put(YOU, hall, 0.2, -1.6, 0); YOU.setFace(lt > 1.6 ? "determined" : "angry"); YOU.pose({ ra: [-1.25, 0.1] }); hold(YOU, "page"); uprightProp(YOU); const k = lt / 3.7;
    cam(v3(0.1 - k * 0.2, 3.5, 4.6 - k * 0.6), v3(0.2, 3.0, -1.6), 40); return hall; },
  end(lt) { drawBoard([""], "score"); put(YOU, gym, 0, -0.6, 0); YOU.setFace("happy"); YOU.pose({ la: [-1.45, -0.15], ra: [-1.45, 0.15] });
    gym.add(sign); sign.position.set(0, 2.05 + Math.sin(lt * 4) * 0.02 - 0.3 * (1 - outBack(lt / 0.3)), 0.75); sign.rotation.set(0, 0, Math.sin(lt * 3) * 0.02);
    cam(v3(0, 3.0, 8.4 - lt * 0.3), v3(0, 3.2, -0.2), 40); return gym; },
};
SC.poll = () => SC.grab(0);   // the PREVIOUSLY card sits on the reel's actual first frame (opener_bg "first-frame")

const CHS = [[-5, "YOU GUYS CHOSE:"], [-2, c(R, "THE NOTEBOOK.")], [0, "SO YOU GRAB"], [3, `${c(Y, "SKYLER'S")} NOTEBOOK,`], [5, "AND RUN TO"], [8, c(B, "COACH DANA.")], [10, "BUT THE NOTEBOOK"], [13, `IS ${c(R, "EMPTY.")}`],
  [15, "EVERY PAGE,"], [17, c(R, "TORN OUT.")], [19, `AND ${c(Y, "SKYLER'S")}`], [21, "ALREADY THERE,"], [23, c(B, "CRYING.")], [24, "COACH BELIEVES HER."], [27, c(R, "AGAIN.")], [28, "SHE LOOKS AT YOU"],
  [32, "LIKE SHE DOESN'T"], [35, c(R, "EVEN KNOW YOU.")], [38, `THEN ${c(Y, "SKYLER")}`], [40, "POSTS A VIDEO:"], [43, "“STAY STRONG,"], [45, "GIRLS.”"], [46, c(R, "TWO THOUSAND")], [48, "COMMENTS."],
  [49, `EVEN ${c(R, "YOUR OWN SQUAD:")}`], [53, "“WE STAND"], [55, `WITH ${c(Y, "SKY.”")}`], [57, "THEN COACH"], [59, "CHECKS GRADES."], [61, "YOUR SPANISH"], [63, `IS ${c(R, "A D.")}`], [66, c(R, "YOU'RE OFF THE TEAM,")],
  [70, "UNLESS YOU PASS"], [73, c(Y, "THE FINAL.")], [75, "SO EVERY NIGHT,"], [78, `YOU TAKE A ${c(G, "PICTURE")}`], [82, "OF YOUR NOTES,"], [85, `AND ${c(G, "UNSPOOL")}`], [87, "TURNS THEM INTO"], [90, `${c(G, "REELS")} AND ${c(G, "QUIZZES.")}`],
  [93, "FRIDAY,"], [94, "YOU GET A"], [97, c(G, "NINETY-FOUR.")], [98, c(G, "YOU'RE BACK.")], [100, "THEN, IN THE TRASH,"], [104, "YOU FIND A"], [106, c(Y, "TORN PAGE:")], [109, `${c(Y, "SKYLER,")}`], [110, "PRACTICING"],
  [111, c(R, "YOUR HANDWRITING.")], [113, c(R, "“I QUIT.")], [115, c(R, "I QUIT.")], [117, c(R, "I QUIT.”")], [119, "YOU SHOW COACH."], [122, "AND COACH"], [124, c(R, "JUST SHRUGS:")], [126, `“${c(Y, "SKYLER'S")}`],
  [127, c(R, "MY CAPTAIN NOW.”")], [130, `THEN ${c(Y, "SKYLER")} TEXTS YOU:`], [134, "“CUTE"], [135, c(R, "HANDWRITING")], [136, c(R, "BTW.”")], [137, "DO YOU TAKE THE PAGE"], [142, `TO ${c(G, "THE PRINCIPAL...")}`],
  [145, "OR SHOW"], [147, c(R, "THE WHOLE TEAM?")]];
const CH = CHS.map(([k, h]) => [O + k, h]);
// Skyler's video post: the comments count to 2,000 on "Two thousand"; your squad's comment on "Even"
const skyVideo = (t) => { const kc = clamp((t - S(46) + 0.1) / 0.9), n = Math.round(2000 * ease(kc)), kq = clamp((t - S(49) + 0.08) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff;font-family:Arc">${igHead("S", "linear-gradient(45deg,#f9d423,#e8507a)", "skyler.cheers")}
    <div style="position:relative"><img src="${VID_URL}" style="width:100%;display:block"><div style="position:absolute;left:0;right:0;bottom:14px;text-align:center;color:#fff;font:800 24px Arc;-webkit-text-stroke:5px #000;paint-order:stroke fill">stay strong, girls 💔</div><div style="position:absolute;right:10px;top:10px;background:rgba(0,0,0,.6);color:#fff;font:800 15px Arc;padding:3px 8px;border-radius:8px">▶ 0:14</div></div>
    <div style="padding:10px 14px;font:800 19px Arc;color:#111">💬 ${n.toLocaleString("en-US")} comments</div>
    <div style="margin:4px 12px;padding:10px 12px;background:#fdf0f4;border-radius:12px;font:700 18px/1.3 Arc;color:#111;opacity:${clamp(kq * 3)};transform:scale(${0.7 + 0.3 * outBack(kq)});transform-origin:0 50%"><b style="color:#c0392b">varsity.cheer</b> we stand with Sky 💕<br><span style="color:#999;font-size:15px">your squad</span></div></div>`; };
const skyChat = (t) => { const k = clamp((t - S(134) + 0.1) / 0.2);
  return `<div style="position:absolute;inset:0;background:#fff">${chatHead("S", "#8a1f2e", "skyler")}<div style="padding:6px 12px">${stamp("Friday 10:12 PM")}${bub("👀", false)}${bub("cute handwriting btw 💅", false, k)}</div></div>`; };
// the empty notebook: torn stubs down the spine
const emptyBook = (k) => `<div style="position:absolute;left:0;right:0;top:170px;text-align:center"><div style="display:inline-flex;transform:rotate(-2deg) scale(${0.6 + 0.4 * outBack(k)});opacity:${clamp(k * 3)};box-shadow:0 16px 36px rgba(0,0,0,.5);border:10px solid #e84a7a;border-radius:10px;background:#e84a7a">
  ${[0, 1].map((s) => `<div style="width:230px;height:300px;background:repeating-linear-gradient(#fdfcf6 0 26px,#c9d6ea 26px 28px);position:relative">${Array.from({ length: 11 }, (_, i) => `<div style="position:absolute;${s ? "left" : "right"}:0;top:${i * 27}px;width:${12 + (i * 37) % 18}px;height:26px;background:#fdfcf6;clip-path:polygon(0 0,100% 20%,60% 50%,100% 80%,0 100%);border-bottom:1px solid #ddd"></div>`).join("")}</div>`).join('<div style="width:6px;background:#b83a62"></div>')}</div>
  <div style="margin-top:22px"><span style="background:#e6402e;color:#fff;font:800 40px Arc;padding:6px 18px;border-radius:10px;opacity:${clamp((k - 0.3) * 3)}">EMPTY</span></div></div>`;
// the torn page from the trash: Skyler's name at the top, your handwriting practised over and over
const tornPage = (t, k) => { const hand = (on, txt, rot) => `<div style="font:italic 700 38px/1.3 'Brush Script MT',cursive,Arc;color:#24314f;opacity:${on};transform:rotate(${rot}deg)">${txt}</div>`;
  return paperCard(`<div style="text-align:left;font:800 20px Arc;color:#999;border-bottom:2px solid #c9d6ea;padding-bottom:6px">Skyler · Spanish</div>
    ${hand(t > S(108) - 0.1 ? 0.45 : 0, "<s>I quit.</s>", -2)}${hand(t > S(113) - 0.05 ? 1 : 0, "I quit.", 1)}${hand(t > S(115) - 0.05 ? 1 : 0, "I quit.", -1)}${hand(t > S(117) - 0.05 ? 1 : 0, "I quit. ✓", 2)}
    <div style="text-align:right;font:800 18px Arc;color:#e6402e;opacity:${t > S(111) - 0.05 ? 1 : 0}">← your handwriting</div>`, k, 2, 170, 380); };

window.renderAt = (t) => {
  let i = 0; for (let j = 0; j < SH.length; j++) if (t >= SH[j][1]) i = j;
  const [name, t0] = SH[i], lt = t - t0;
  ALL.forEach((P) => { P.g.removeFromParent(); if (P.propObj) { P.propObj.removeFromParent(); P.propObj = null; } sit(P, false); P.head.rotation.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.g.position.y = 0; P.pose(); });
  EXTRAS.forEach((P) => { if (!P) return; P.g.removeFromParent(); sit(P, false); P.g.position.y = 0; P.pose(); });
  [sign, phone].forEach((o) => o.removeFromParent());
  lamp.intensity = 9; glow.intensity = 0;
  const scene = SC[name](lt);
  glc.style.filter = BLUR[name] ? "blur(4px) brightness(.55)" : name === "poll" ? "brightness(.95) contrast(1.08) saturate(1.12)" : "contrast(1.08) saturate(1.12)";
  renderer.render(scene, camera);
  let h = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,${name === "poll" ? 0.3 : 0.4}) 100%)"></div>`;
  if (name === "poll") h += pollCard(t, "THE NOTE · PART 1", "SHOW COACH THE NOTEBOOK", "TRY OUT AGAIN AND BEAT HER", "a");
  if (name === "grab") h += tag("VARSITY CHEER · GYM", lt, "#c0392b", "#fff", 120, 36);
  if (name === "office") h += tag("COACH DANA'S OFFICE", lt, "#1f2a44", "#fff", 120, 36);
  if (name === "empty") h += emptyBook(clamp(lt / 0.25));
  if (name === "believes" && t > S(27) - 0.05) h += tag("AGAIN.", t - S(27) + 0.05, "#e6402e", "#fff", 170, 60);
  if (name === "video") h += phoneFrame(skyVideo(t), ...popIn(lt));
  if (name === "grades") { const k1 = clamp((t - S(59) + 0.1) / 0.25), k2 = clamp((t - S(66) + 0.1) / 0.25);
    h += paperCard(`<div style="background:#1f2a44;color:#fff;font:800 24px Arc;padding:8px;border-radius:6px">GRADE CHECK · VARSITY</div><div style="display:flex;justify-content:space-between;align-items:center;font:800 34px Arc;color:#222;margin-top:14px;padding:0 10px"><span>SPANISH</span><span style="font-size:80px;color:#e6402e">D</span></div><div style="font:800 34px Arc;color:#fff;background:#e6402e;border-radius:8px;padding:6px;margin-top:8px;opacity:${clamp(k2 * 3)};transform:scale(${0.6 + 0.4 * outBack(k2)})">OFF THE TEAM</div><div style="font:800 24px Arc;color:#1d3f9a;margin-top:8px;opacity:${t > S(70) - 0.05 ? 1 : 0}">unless you pass the final</div>`, k1, -2, 160, 400); }
  if (name === "snap") h += snapOv(t, lt);
  if (name === "final") { h += tag("FRIDAY · SPANISH FINAL", lt, "#1b1f3a", "#fff", 120, 36); if (t > S(97) - 0.08) { const k = clamp((t - S(97) + 0.08) / 0.25); h += paperCard(`<div style="font:800 26px Arc;color:#667">SPANISH FINAL</div><div style="font:800 110px/1.05 Arc;color:#2bb673">94</div><div style="font:800 34px Arc;color:#1d3f9a">A ✓</div>`, k, -3, 200, 300); } }
  if (name === "back") h += tag("BACK ON VARSITY ✓", lt, "#2bb673", "#fff", 140, 44);
  if (name === "trash") { h += tag("HALLWAY", lt, "#2f5fa8", "#fff", 120, 36); if (t > S(106) - 0.1) h += tornPage(t, clamp((t - S(106) + 0.1) / 0.25)); }
  if (name === "showcoach") { if (t > S(126) - 0.05) h += tag("“SKYLER'S MY CAPTAIN NOW.”", t - S(126) + 0.05, "#e6402e", "#fff", 170, 40); }
  if (name === "texts") h += phoneFrame(skyChat(t), ...popIn(lt));
  if (name === "choice") h += choiceOv(t, "TAKE THE PAGE TO THE PRINCIPAL", "SHOW THE WHOLE TEAM", 139, 146, 149);
  h += capHtml(t, name);
  if (name === "end") h += endOv(lt);
  ov.innerHTML = h;
  if (name === "snap") { const cv = phoneTex.userData.c; cv.style.cssText = "width:100%;height:100%;display:block"; document.getElementById("ph").appendChild(cv); }
};
window.renderAt(0); setTimeout(() => (window.ready = true), 80);
</script></body></html>
