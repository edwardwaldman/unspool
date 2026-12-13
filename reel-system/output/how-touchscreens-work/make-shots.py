#!/usr/bin/env python3
# Writes shots.json for how-touchscreens-work (owner reference #6, "Recreate this too": the reference sets the quality bar,
# shot types and pacing only; this plan is our own). One world, one continuous camera (remotion/lib/studio/touch.tsx),
# 3-4 zoom levels (phone -> sensor grid -> one crossing -> the glove's knit), every move landing on its caption word,
# a slow drift between landings, detail that builds in on arrival, and the "Highlighting a part" rule (rules/visuals.md):
# one colour per part (touch.tsx HL), the caption box in that colour, the part lights on its word, comes alive, a
# three-line callout, and a glowing hand-off to the next part.
# Run: python3 output/how-touchscreens-work/make-shots.py   (from reel-system/). Word indices: words.json.
import json, os, subprocess
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))
def t(i): return round(W[i]["start"], 3)
def b(i, action, **kw): return {"word_index": i, "word": W[i]["word"], "action": action, **kw}

HL = {"glass": "#8FD3FF", "grid": "#3FE0C8", "charge": "#FFB238", "skin": "#FF7A59", "dip": "#A874FF", "thread": "#DCE6F2", "water": "#4C8DFF"}
G = 36
def node(i, j): return [320 + 22 + i * G, 440 + 28 + j * G]
C0 = node(5, 12)                      # the crossing the camera lands on: (522, 900)
F = [535, 902]                        # the fingertip's contact point (between crossings: the centre is interpolated)
A, B = [450, 815], [640, 1000]        # hook: finger and pen land here
GL1 = [560, 640]                      # hook: the wool glove
P2, GL2 = [470, 820], [622, 1000]     # "plastic and wool": a pen and the glove on the grid
DR1, DR2, DR3 = [470, 800], [610, 1040], [400, 960]
ZG = 30                               # grid height when the stack is assembled (touch.tsx: Tb + 2 + 1)

def K(at, dur=None, **p):
    k = {"t": round(at, 3), **p}
    if dur: k["dur"] = dur
    return k
WIDE = dict(fx=540, fy=850, s=1.38, rx=50, rz=-8, drift=0.012, spin=0.5)
keys = [
  K(0, **WIDE),
  K(t(7) + 0.1, 1.0, fx=555, fy=800, s=1.5, rx=52, rz=-4, drift=0.015, spin=0.4),                 # "Even": toward the glove
  K(t(14), 0.9, fx=540, fy=860, s=1.45, rx=72, rz=-22, drift=0.01, spin=0.6),                       # "glass:": low, the stack lifts
  K(t(17), 0.9, fx=540, fy=860, s=2.3, rx=58, rz=-12, drift=0.012, spin=0.5),                     # "grid": the grid fills
  K(t(22), 1.0, fx=C0[0], fy=C0[1], s=4.4, rx=50, rz=-16, spin=0.6),                               # "crossing,": level 2
  K(t(28), 0.9, fx=C0[0], fy=C0[1] + 4, s=11.5, rx=64, rz=-26, spin=0.8, drift=0.01),             # "charge": level 3, the arcs
  K(t(34), 0.8, fx=C0[0], fy=C0[1] + 10, s=5.6, rx=54, rz=-12, spin=0.5),                          # "hundred": the scan
  K(t(39), 0.9, fx=F[0] + 8, fy=F[1] + 40, s=3.4, rx=60, rz=-14, spin=0.5),                        # "skin": the finger comes down
  K(t(43), 0.8, fx=F[0], fy=F[1] + 6, s=7.0, rx=66, rz=-30, spin=0.7),                             # "crossing,": the finger on the arcs
  K(t(50), 0.9, fx=F[0], fy=F[1], s=5.2, rx=30, rz=-8, spin=0.4),                                  # "reading": from above, the dip
  K(t(54), 0.8, fx=F[0], fy=F[1], s=9.0, rx=36, rz=-4, spin=0.5),                                  # "one": macro on the dip
  K(t(58), 0.9, fx=F[0], fy=F[1] + 4, s=4.2, rx=20, rz=0, spin=0.3),                               # "finds": the heat map
  K(t(66), 1.0, fx=540, fy=905, s=2.4, rx=40, rz=-6, spin=0.4),                                   # "crossing": every reading
  K(t(76), 0.8, fx=540, fy=905, s=2.7, rx=36, rz=-4, spin=0.4),                                    # "pinch."
  K(t(77), 0.7, fx=548, fy=912, s=2.9, rx=50, rz=-10, spin=0.4),                                  # "Plastic"
  K(t(85), 1.0, fx=GL2[0], fy=GL2[1] + 6, s=8.5, rx=30, rz=-4, spin=0.4, drift=0.01),              # "gloves": level 3, the knit
  K(t(88), 0.7, fx=GL2[0], fy=GL2[1] + 2, s=13.0, rx=26, rz=-2, spin=0.4, drift=0.01),             # "thread": level 4
  K(t(93), 1.0, fx=500, fy=880, s=2.7, rx=50, rz=-12, spin=0.5),                                   # "water"
  K(t(100), 0.7, fx=DR1[0] + 10, fy=DR1[1] + 20, s=3.2, rx=46, rz=-8, spin=0.4),                  # "tap.": the ghost tap
  K(t(101) + 0.2, 0.6, **WIDE),
  K(t(112), 0.1, **WIDE),                                                                          # "So,": frame 0 again                                                                    # (off screen during the CTA) back to frame 0
]
def E(at, name, to, dur=0.5): return {"t": round(at, 3), "name": name, "to": to, "dur": dur}
ev = [
  E(t(12), "lift", 1, 1.0), E(t(14), "glassLit", 1, 0.4), E(t(14) + 0.2, "gridSeen", 1, 0.7), E(t(16), "dim", 1, 0.6),
  E(t(16), "glassOff", 0.88, 0.7), E(t(17), "gridLit", 1, 0.45),
  E(t(21), "lift", 0, 1.0), E(t(27), "arcs", 1, 0.5), E(t(30), "nums", 1, 0.3), E(t(33), "scan", 1, 0.4), E(t(38), "scan", 0, 0.4),
  E(t(45), "steal", 1, 0.6), E(t(48), "dip", 1, 0.6), E(t(49), "heat", 1, 0.5),
  E(t(61), "centre", 1, 0.35), E(t(65), "centre", 0, 0.3), E(t(65), "arcs", 0, 0.4), E(t(65), "nums", 0, 0.3), E(t(65), "numsWide", 1, 0.5),
  E(t(77) - 0.3, "dip", 0, 0.3),
  E(t(84), "numsWide", 0, 0.4), E(t(87), "metal", 1, 0.5), E(t(91), "gdip", 1, 0.5), E(t(92), "gdip", 0, 0.4), E(t(92), "metal", 0, 0.6),
  E(t(93), "numsWide", 0.9, 0.4), E(t(98), "wdip", 1, 0.4),
  E(t(101) + 0.2, "numsWide", 0, 0.05), E(t(101) + 0.2, "heat", 0, 0.05), E(t(101) + 0.2, "wdip", 0, 0.05), E(t(101) + 0.2, "steal", 0, 0.05),
  E(t(101) + 0.2, "gridSeen", 0, 0.05), E(t(101) + 0.2, "gridLit", 0, 0.05), E(t(101) + 0.2, "dim", 0, 0.05), E(t(101) + 0.2, "glassOff", 0, 0.05), E(t(101) + 0.2, "glassLit", 0, 0.05),
]
ev.sort(key=lambda e: e["t"])
def pt(tt, x, y, z, a=0, op=1): return {"t": round(tt, 3), "x": x, "y": y, "z": z, "a": a, "op": op}
objs = {
  # the hook contest: the finger registers on "does", the pen lands on "beat" and nothing happens
  "f0": {"kind": "finger", "path": [pt(-0.3, A[0], A[1], 150), pt(0.3, *A, 0), pt(t(9), *A, 0), pt(t(11), A[0] - 40, A[1] + 80, 320, 0, 0)]},
  "pen0": {"kind": "pen", "path": [pt(-0.3, B[0], B[1], 260, -8), pt(t(4), *B, 0, -8), pt(t(9), *B, 0, -8), pt(t(11), B[0] + 40, B[1] + 80, 320, -8, 0)]},
  "g0": {"kind": "glove", "path": [pt(t(7) - 0.1, GL1[0], GL1[1] + 60, 300, 4, 0), pt(t(8), GL1[0], GL1[1] + 20, 160, 4, 1), pt(t(10), *GL1, 0, 4),
                                   pt(t(12), *GL1, 0, 4), pt(t(14), GL1[0], GL1[1] + 80, 320, 4, 0)]},
  # the explanation's finger
  "f1": {"kind": "finger", "path": [pt(t(38) - 0.2, F[0] + 30, F[1] + 120, 420, 6, 0), pt(t(39), F[0] + 10, F[1] + 50, 220, 3, 1), pt(t(41), *F, 0, 0),
                                    pt(t(45) - 0.1, *F, 0, 0, 1), pt(t(45) + 0.3, *F, 0, 0, 0.6), pt(t(51) - 0.1, *F, 0, 0, 0.6), pt(t(52), *F, 0, 0, 0.3), pt(t(64), *F, 0, 0, 0.3), pt(t(66), F[0] + 20, F[1] + 120, 360, 0, 0)]},
  # the pinch: index from the lower right, thumb from the lower left; on "pinch" they slide together
  "f2": {"kind": "finger", "path": [pt(t(66), 610, 700, 380, 160, 0), pt(t(68), 596, 760, 60, 160), pt(t(71), 592, 768, 0, 160), pt(t(76) - 0.25, 592, 768, 0, 160),
                                    pt(t(76) + 0.45, 556, 860, 0, 160), pt(t(77), 556, 860, 0, 160), pt(t(78), 620, 680, 360, 160, 0)]},
  "f3": {"kind": "finger", "tone": "#E0A083", "path": [pt(t(67), 460, 1120, 380, 24, 0), pt(t(70), 470, 1060, 60, 24), pt(t(72), 472, 1050, 0, 24), pt(t(76) - 0.25, 472, 1050, 0, 24),
                                    pt(t(76) + 0.45, 512, 950, 0, 24), pt(t(77), 512, 950, 0, 24), pt(t(78), 460, 1100, 360, 24, 0)]},
  # plastic and wool: nothing dips
  "pen1": {"kind": "pen", "path": [pt(t(76) + 0.35, P2[0] - 20, P2[1] - 40, 320, -12, 0), pt(t(77) - 0.25, *P2, 30, -12), pt(t(77) + 0.12, *P2, 0, -12), pt(t(84), *P2, 0, -12), pt(t(85), P2[0] - 60, P2[1], 360, -12, 0)]},
  "g1": {"kind": "glove", "path": [pt(t(77), GL2[0] + 30, GL2[1] + 40, 320, 6, 0), pt(t(79) - 0.2, *GL2, 30, 6), pt(t(79) + 0.1, *GL2, 0, 6), pt(t(92), *GL2, 0, 6), pt(t(93) + 0.4, GL2[0] + 60, GL2[1] + 100, 360, 6, 0)]},
  # water: three drops; the first one fakes a tap
  "d1": {"kind": "drop", "path": [pt(t(93) - 0.4, DR1[0], DR1[1], 500, 0, 0), pt(t(93) - 0.3, DR1[0], DR1[1], 480), pt(t(93) + 0.1, *DR1, 0), pt(t(101) + 0.1, *DR1, 0), pt(t(101) + 0.2, *DR1, 0, 0, 0)]},
  "d2": {"kind": "drop", "path": [pt(t(96) - 0.45, DR2[0], DR2[1], 500, 0, 0), pt(t(96) - 0.35, DR2[0], DR2[1], 480), pt(t(96), *DR2, 0), pt(t(101) + 0.1, *DR2, 0), pt(t(101) + 0.2, *DR2, 0, 0, 0)]},
  "d3": {"kind": "drop", "path": [pt(t(96) - 0.2, DR3[0], DR3[1], 500, 0, 0), pt(t(96) - 0.1, DR3[0], DR3[1], 480), pt(t(96) + 0.3, *DR3, 0), pt(t(101) + 0.1, *DR3, 0), pt(t(101) + 0.2, *DR3, 0, 0, 0)]},
  # the loop: the pen and the finger hover again, as on frame 0
  "f9": {"kind": "finger", "path": [pt(t(112) - 0.1, A[0], A[1], 260, 0, 0), pt(t(112) + 0.3, A[0], A[1], 220), pt(t(116) + 0.9, A[0], A[1], 150)]},
  "pen9": {"kind": "pen", "path": [pt(t(112) - 0.1, B[0], B[1], 400, -8, 0), pt(t(112) + 0.3, B[0], B[1], 360, -8), pt(t(116) + 0.9, B[0], B[1], 262, -8)]},
}
# readings fall only where a conductor touches, each gated by its own event (illustrative values)
touches = [{"obj": "f1", "ev": "dip", "d": 38, "dy": 12}, {"obj": "f2", "ev": "dip", "d": 36, "dy": 12}, {"obj": "f3", "ev": "dip", "d": 36, "dy": 12},
           {"obj": "g1", "ev": "gdip", "d": 34, "dy": 12}, {"obj": "d1", "ev": "wdip", "d": 30, "dy": 0}]
taps = [{"t": 0.3, "x": A[0], "y": A[1] + 10, "col": "#C8F23C"}, {"t": t(64), "x": F[0], "y": F[1] + 12, "col": HL["dip"]},
        {"t": t(98), "x": DR1[0], "y": DR1[1], "col": HL["water"]}]
marks = [{"t0": t(3), "t1": t(12) - 0.2, "kind": "check", "at": [A[0], A[1] - 40, 120]},
         {"t0": t(6), "t1": t(12) - 0.2, "kind": "cross", "at": [B[0], B[1] - 40, 120]},
         {"t0": t(11), "t1": t(12) + 0.3, "kind": "cross", "at": [GL1[0], GL1[1] - 40, 120]},
         {"t0": t(80), "t1": t(84) - 0.2, "kind": "cross", "at": [P2[0] - 50, P2[1] - 30, 30], "size": 84},
         {"t0": t(82), "t1": t(84) - 0.2, "kind": "cross", "at": [GL2[0] + 60, GL2[1] - 50, 30], "size": 84}]
def LB(a, b_, name, model, role, at, tm=None, tr=None, col=None, side=-1):
    d = {"t0": round(a, 3), "t1": round(b_, 3), "name": name, "model": model, "role": role, "at": at, "side": side}
    if tm is not None: d["tm"] = round(tm, 3)
    if tr is not None: d["tr"] = round(tr, 3)
    if col: d["col"] = col
    return d
labels = [
  LB(t(14), t(16) + 0.2, "COVER GLASS", "an insulator", "the window you touch", [700, 520, 182], tm=t(14) + 0.3, tr=t(15), col=HL["glass"], side=1),
  LB(t(17), t(20) - 0.3, "SENSOR GRID", "indium tin oxide", "see-through wires", [node(9, 3)[0], node(9, 3)[1], 100], tm=t(18), tr=t(19), col=HL["grid"], side=1),
  LB(t(22), t(27) - 0.3, "CROSSING", "row meets column", "one tiny sensor", [C0[0], C0[1], ZG], tm=t(23), tr=t(24) + 0.1, col=HL["grid"]),
  LB(t(28), t(33) - 0.2, "TINY CHARGE", "pulsed on the row", "read on the column", [C0[0], C0[1], ZG + 6], tm=t(28) + 0.3, tr=t(30), col=HL["charge"]),
  LB(t(39), t(44) - 0.2, "FINGERTIP", "skin: a conductor", "a path to ground", [F[0], F[1] + 70, 60], tm=t(40), tr=t(41), col=HL["skin"]),
  LB(t(61), t(65) - 0.2, "TOUCH POINT", "centre of the dip", "finer than the grid", [F[0], F[1] + 12, ZG + 2], tm=t(61) + 0.3, tr=t(62), col=HL["dip"]),
  LB(t(88), t(92) + 0.3, "CONDUCTIVE THREAD", "metal-coated yarn", "works like skin", [GL2[0] + 6, GL2[1] + 30, 34], tm=t(88) + 0.3, tr=t(91), col=HL["thread"]),
  LB(t(94), t(100) + 0.4, "WATER DROP", "tap water conducts", "a fake tap", [DR1[0], DR1[1], ZG + 12], tm=t(94) + 0.3, tr=t(98), col=HL["water"]),
]
J = {"keys": keys, "ev": ev, "objs": objs, "touches": touches, "taps": taps, "marks": marks, "labels": labels,
     "macro": {"i0": 1, "j0": 8, "n": 10}, "centre": {"x": F[0], "y": F[1] + 12}}
JP = {"setup": "touch", "touch": J, "cy": 900}

def S(id_, wi, line, camera="join", **kw):
    s = {"id": id_, "type": "studio", "word_index": wi, "camera": camera, "line": line, "props": JP, "beats": []}
    s.update(kw)
    return s
spec = lambda value, unit, sub, **kw: {"type": "spec", "value": value, "unit": unit, "sub": sub, "x": 110, "y": 1180, "count": False, "fixed": True, **kw}
shots = [
  S("s1", 0, "Why does a finger beat a pen?", camera="punch", key=True, beats=[b(1, "tap"), b(3, "check", sfx="pop"), b(4, "land"), b(6, "cross")]),
  S("s2", 7, "Even a wool glove loses.", beats=[b(10, "land"), b(11, "cross")]),
  S("s3", 12, "Under the glass: a see-through grid of wires.", sfx="whoosh", beats=[b(14, "lift"), b(16, "land"), b(17, "lit"), b(19, "land")]),
  S("s4", 20, "At every crossing, the phone sends a tiny charge", beats=[b(22, "land"), b(24, "land"), b(28, "arcs", sfx="pop")]),
  S("s5", 29, "and checks it, about a hundred times a second.", source="Microchip", overlays=[spec("~100", "/ s", "> every crossing, re-read (typical)")],
    beats=[b(30, "nums"), b(34, "show:0", sfx="pop"), b(36, "land")]),
  S("s6", 38, "Your skin conducts.", beats=[b(39, "land"), b(40, "land")]),
  S("s7", 41, "Near a crossing, it steals some charge, and the reading dips.", source="Values illustrative", beats=[b(43, "land"), b(45, "steal"), b(48, "land"), b(51, "dip", sfx="pop")]),
  S("s8", 52, "Less than one picofarad.", key=True, source="TI CapTIvate", overlays=[spec("<1", "pF", "> change from one touch (TI)")], beats=[b(54, "show:0", sfx="pop")]),
  S("s9", 56, "The phone finds the dip's centre: that's your tap.", source="Values illustrative", beats=[b(58, "land"), b(61, "centre"), b(64, "tap")]),
  S("s10", 65, "Each crossing is read on its own, so two fingers can pinch.", source="Values illustrative", beats=[b(66, "land"), b(68, "land"), b(71, "land"), b(73, "land"), b(76, "pinch")]),
  S("s11", 77, "Plastic and wool don't conduct. Nothing dips.", beats=[b(79, "land"), b(80, "cross"), b(82, "cross")]),
  S("s12", 84, "Touchscreen gloves hide metal thread in the fingertips.", sfx="whoosh", beats=[b(85, "land"), b(87, "metal"), b(88, "land"), b(91, "land")]),
  S("s13", 92, "And water conducts, so raindrops can fake a tap.", key=True, beats=[b(93, "drop", sfx="pop"), b(94, "land"), b(96, "drops"), b(98, "fake"), b(100, "land")]),
]
# every element each shot shows -> its "## <element>" section in refs.md (the timing check refuses a missing one)
PHONE = ["Smartphone (generic, lying flat)", "Phone home screen UI (generic)"]
STACK = ["Touchscreen layer stack (cover glass, sensor, display)", "ITO diamond electrode grid", "Display pixels (RGB subpixels)"]
REFS = {
  "s1": PHONE + ["Fingertip", "Ballpoint pen"], "s2": PHONE + ["Fingertip", "Ballpoint pen", "Knitted wool glove"],
  "s3": PHONE + STACK + ["Knitted wool glove", "Spool (house mascot)"], "s4": STACK + ["Electric field lines (charge arcs)"], "s5": STACK + ["Electric field lines (charge arcs)"],
  "s6": STACK + ["Fingertip", "Electric field lines (charge arcs)"], "s7": STACK + ["Fingertip", "Electric field lines (charge arcs)", "Heat map of readings"],
  "s8": STACK + ["Fingertip", "Heat map of readings"], "s9": STACK + ["Fingertip", "Heat map of readings"],
  "s10": STACK + ["Pinch gesture (two fingers)", "Fingertip", "Heat map of readings"], "s11": STACK + ["Ballpoint pen", "Knitted wool glove"],
  "s12": STACK + ["Knitted wool glove", "Touchscreen glove (conductive thread)"], "s13": PHONE + STACK + ["Water drop on glass", "Heat map of readings"],
  "s14": ["Phone (Unspool CTA)", "Notes page (CTA photo)", "Spool (house mascot)"], "s15": PHONE + ["Fingertip", "Ballpoint pen"],
}
cta = {"id": "s14", "type": "unspool", "word_index": 101, "camera": "slide-up", "line": "Snap your notes, and Unspool turns them into reels and quizzes.", "mascot_ok": True,
  "props": {"x": 540, "y": 1010, "scale": 1.2, "phone": {"w": 400, "h": 820, "app": "Unspool", "subtitle": "Physics · Ch. 7", "snap": True,
    "notes": ["Touchscreen = grid of", "crossings; a finger", "makes the reading dip"],
    "reel": {"label": "REEL · 0:42", "caption": "Why a finger beats a pen", "art": "touch"},
    "quizLabel": "QUIZ · 1 OF 5", "quiz": {"lines": ["Why does a wool glove", "not work on a phone?"], "options": ["Too thick to press", "Wool doesn't conduct", "The screen is too cold"], "correct": 1}}},
  "beats": [b(101, "ui:1"), b(105, "ui:2"), b(110, "ui:3"), {**b(111, "ui:4"), "at": 0.7}]}
shots.append(cta)
shots.append(S("s15", 112, "So, back to that pen...", camera="punch", beats=[b(113, "land"), b(116, "land")]))
for s_ in shots: s_["refs"] = REFS[s_["id"]]

def m(i, pose, **kw): return {"word_index": i, "word": W[i]["word"], "pose": pose, **kw}
mascot = [m(0, "off"), m(12, "point"), m(17, "open-palm"), m(22, "point"), m(28, "lean"), m(34, "hold", prop="stopwatch"), m(39, "point-up"),
          m(45, "hands-together"), m(51, "point"), m(54, "count-1"), m(58, "think"), m(64, "thumbs-up"), m(66, "point"), m(73, "count-2"),
          m(77, "stop"), m(82, "shrug"), m(85, "point"), m(88, "thumbs-up"), m(93, "point-up"), m(98, "facepalm"), m(101, "point"),
          m(105, "wave"), m(112, "point")]

keys_ = [3, 10, 14, 17, 22, 28, 34, 39, 51, 55, 61, 64, 76, 77, 88, 93, 96, 105, 109, 111]
out = {"fps": 30, "style": "rules/style-studio-black.json", "hook_payload_index": 3, "caption_keys": keys_,
       "caption_colors": {"3": HL["skin"], "14": HL["glass"], "17": HL["grid"], "22": HL["grid"], "28": HL["charge"], "39": HL["skin"], "51": HL["dip"],
                          "61": HL["dip"], "88": HL["thread"], "93": HL["water"], "96": HL["water"]},
       "shots": shots, "mascot": mascot}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot))
