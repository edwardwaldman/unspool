import React from "react";
import { SceneProps } from "../types";
import { prog, easeOut, actionAt, actions, color } from "../lib/anim";
import { Icon } from "../lib/Icon";

// Phone mockup with one quiz card. Used for "test yourself" beats and the CTA.
// props: app, question, options[], correct (index), url, cardTitle
// beats: card (slide the card up; default shot start + 6), select:<i> (tap option i; correct turns gold with a check), url (show the url line)
export const Phone: React.FC<SceneProps> = ({ shot, f, beats, style }) => {
  const p = shot.props || {};
  const c = style.colors;
  const W = 470, H = 820, x = (1080 - W) / 2, y = 540;
  const inP = prog(f, 0, 12, easeOut);
  const cardF = actionAt(shot, beats, "card", 6);
  const cp = prog(f, cardF, 12, easeOut);
  const sel = actions(shot, beats, "select").filter((a) => f >= a.frame).pop();
  const urlF = actionAt(shot, beats, "url", 1e9);
  const up = prog(f, urlF, 10, easeOut);
  return (
    <>
      <div style={{ position: "absolute", left: x, top: y, width: W, height: H, borderRadius: 64, border: `10px solid #1E2A47`,
        background: "linear-gradient(180deg,#0E1A3A,#070D20)", boxShadow: `0 40px 120px rgba(0,0,0,0.6), 0 0 0 2px ${c.dim}, 0 0 60px ${c.accentSoft}`,
        opacity: inP, transform: `translateY(${(1 - inP) * 120}px) rotate(${(1 - inP) * -4}deg)`, overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 18, left: W / 2 - 70 - 10, width: 140, height: 34, borderRadius: 17, background: "#000" }} />
        <div style={{ position: "absolute", top: 82, left: 36, right: 36, display: "flex", alignItems: "center", gap: 14, fontFamily: style.fonts.family,
          fontWeight: 800, fontSize: 32, color: c.text }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: c.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="quiz" size={30} color="#fff" stroke={2.2} />
          </div>
          {p.app || "Quiz"}
        </div>
        <div style={{ position: "absolute", top: 170, left: 30, right: 30, borderRadius: 28, background: "#13234D", border: `2px solid ${c.dim}`,
          padding: "30px 26px", opacity: cp, transform: `translateY(${(1 - cp) * 160}px)` }}>
          <div style={{ fontFamily: style.fonts.family, fontWeight: 600, fontSize: 20, letterSpacing: "0.2em", color: c.muted, marginBottom: 14 }}>{p.cardTitle || "QUICK QUIZ"}</div>
          <div style={{ fontFamily: style.fonts.family, fontWeight: 700, fontSize: 34, lineHeight: 1.25, color: c.text, marginBottom: 26 }}>{p.question}</div>
          {(p.options || []).map((o: string, i: number) => {
            const chosen = sel && Number(sel.arg) === i;
            const sp = chosen ? prog(f, sel!.frame, 6, easeOut) : 0;
            const right = i === p.correct;
            const col = chosen ? (right ? c.gold : c.loss) : c.dim;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, padding: "18px 20px", borderRadius: 16,
                border: `3px solid ${col}`, background: chosen ? `${right ? c.goldSoft : "rgba(248,113,113,0.15)"}` : "rgba(255,255,255,0.03)",
                transform: `scale(${chosen ? 1 + 0.04 * Math.sin(sp * Math.PI) : 1})`,
                fontFamily: style.fonts.family, fontWeight: 600, fontSize: 30, color: c.text }}>
                {o}
                {chosen && <Icon name={right ? "check" : "cross"} size={34} color={col} stroke={3} draw={sp} />}
              </div>
            );
          })}
        </div>
      </div>
      {p.url && urlF < 1e8 && (
        <div style={{ position: "absolute", top: y + H + 26, width: 1080, textAlign: "center", opacity: up, transform: `translateY(${(1 - up) * 20}px)`,
          fontFamily: style.fonts.family, fontWeight: 700, fontSize: 40, letterSpacing: "0.06em", color: color(style, "gold") }}>{p.url}</div>
      )}
    </>
  );
};
