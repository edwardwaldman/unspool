#!/usr/bin/env python3
# Writes shots.json for how-touchscreens-work (owner reference #6: the reference sets the quality bar, shot types and
# pacing only; this plan, script and art are our own). Round 2 (owner: "compare why theirs is much better in detail"):
# - the main explaining shot is a side-on screen cross-section (touchx.tsx XSecWorld): bevelled glass, electrode pads,
#   RGB pixel row, backplate, gold charge filaments that bend into a conductor, and a large readings row that dips;
# - the top-down grid world (touch.tsx) stays only for the hook, "grid of wires", "read on its own", the pinch and the loop;
# - one accent: grid in graphite/silver, charge in gold, red only for a dip;
# - three real-world shots drawn in code (touchx.tsx HandScene): wool glove fails to answer a call, touchscreen glove
#   answers it, a raindrop makes a ghost tap;
# - Spool steps out on macro and cross-section shots and returns for context shots and the CTA.
# Script, voice take and words.json timing are unchanged from round 1.
# Run: python3 output/how-touchscreens-work/make-shots.py   (from reel-system/). Word indices: words.json.
import json, os, subprocess
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))
def t(i): return round(W[i]["start"], 3)
def b(i, action, **kw): return {"word_index": i, "word": W[i]["word"], "action": action, **kw}

HL = {"glass": "#BFD4E6", "grid": "#B8C0CA", "charge": "#FFC23D", "skin": "#E8B79A", "dip": "#FF4D4D", "thread": "#DCE3EC", "water": "#9CC4E8"}
G = 36
def node(i, j): return [320 + 22 + i * G, 440 + 28 + j * G]
C0 = node(5, 12)                      # the crossing the top-down camera lands on: (522, 900)
A, B = [450, 815], [640, 1000]        # hook: finger and pen land here
ZG = 30                               # grid height when the stack is assembled (touch.tsx: Tb + 2 + 1)

def K(at, dur=None, **p):
    k = {"t": round(at, 3), **p}
    if dur: k["dur"] = dur
    return k
def E(at, name, to, dur=0.5): return {"t": round(at, 3), "name": name, "to": to, "dur": dur}

# ============================================================== world 1: the phone from above (touch.tsx), round-2 colours
WIDE = dict(fx=540, fy=850, s=1.38, rx=50, rz=-8, drift=0.012, spin=0.5)
keys = [
  K(0, **WIDE),
  K(t(14), 0.9, fx=540, fy=860, s=1.45, rx=72, rz=-22, drift=0.01, spin=0.6),                       # "glass:": low, the stack lifts
  K(t(17), 0.9, fx=540, fy=860, s=2.3, rx=58, rz=-12, drift=0.012, spin=0.5),                     # "grid": the grid fills
  K(t(22), 1.0, fx=C0[0], fy=C0[1], s=4.4, rx=50, rz=-16, spin=0.6),                               # "crossing,": one crossing
  K(t(28), 0.9, fx=C0[0], fy=C0[1] + 4, s=11.5, rx=64, rz=-26, spin=0.8, drift=0.01),             # "charge": macro, the filaments
  K(t(65) - 0.05, 0.05, fx=540, fy=905, s=2.2, rx=40, rz=-6, spin=0.4),                           # (cut back in) every crossing
  K(t(66), 0.9, fx=540, fy=905, s=2.5, rx=36, rz=-4, spin=0.4),
  K(t(76), 0.8, fx=540, fy=905, s=2.8, rx=34, rz=-4, spin=0.4),                                    # "pinch."
  K(t(112) - 0.05, 0.05, **WIDE),                                                                 # "So,": frame 0 again
]
ev = [
  E(t(12), "lift", 1, 1.0), E(t(14), "glassLit", 1, 0.4), E(t(14) + 0.2, "gridSeen", 1, 0.7), E(t(16), "dim", 1, 0.6),
  E(t(16), "glassOff", 0.88, 0.7), E(t(17), "gridLit", 1, 0.45),
  E(t(21), "lift", 0, 1.0), E(t(27), "arcs", 1, 0.5),
  E(t(65), "arcs", 0, 0.05), E(t(65), "dim", 1.1, 0.05), E(t(66), "dip", 1, 0.5), E(t(66), "heat", 1, 0.5),
  E(t(112) - 0.05, "heat", 0, 0.05), E(t(112) - 0.05, "dip", 0, 0.05), E(t(112) - 0.05, "gridSeen", 0, 0.05), E(t(112) - 0.05, "gridLit", 0, 0.05),
  E(t(112) - 0.05, "dim", 0, 0.05), E(t(112) - 0.05, "glassOff", 0, 0.05), E(t(112) - 0.05, "glassLit", 0, 0.05),
]
ev.sort(key=lambda e: e["t"])
def pt(tt, x, y, z, a=0, op=1): return {"t": round(tt, 3), "x": x, "y": y, "z": z, "a": a, "op": op}
objs = {
  "f0": {"kind": "finger", "path": [pt(-0.3, A[0], A[1], 150), pt(0.3, *A, 0), pt(t(9), *A, 0), pt(t(11), A[0] - 40, A[1] + 80, 320, 0, 0)]},
  "pen0": {"kind": "pen", "path": [pt(-0.3, B[0], B[1], 260, -8), pt(t(4), *B, 0, -8), pt(t(9), *B, 0, -8), pt(t(11), B[0] + 40, B[1] + 80, 320, -8, 0)]},
  # the pinch: index from above, thumb from below; on "pinch" they slide together
  "f2": {"kind": "finger", "path": [pt(t(65), 610, 700, 380, 160, 0), pt(t(66) + 0.2, 596, 760, 60, 160), pt(t(68), 592, 768, 0, 160), pt(t(76) - 0.25, 592, 768, 0, 160),
                                    pt(t(76) + 0.45, 556, 860, 0, 160), pt(t(77), 556, 860, 0, 160)]},
  "f3": {"kind": "finger", "tone": "#E0A083", "path": [pt(t(65) + 0.2, 460, 1120, 380, 24, 0), pt(t(67), 470, 1060, 60, 24), pt(t(69), 472, 1050, 0, 24), pt(t(76) - 0.25, 472, 1050, 0, 24),
                                    pt(t(76) + 0.45, 512, 950, 0, 24), pt(t(77), 512, 950, 0, 24)]},
  "f9": {"kind": "finger", "path": [pt(t(112) - 0.1, A[0], A[1], 260, 0, 0), pt(t(112) + 0.3, A[0], A[1], 220), pt(t(116) + 0.9, A[0], A[1], 150)]},
  "pen9": {"kind": "pen", "path": [pt(t(112) - 0.1, B[0], B[1], 400, -8, 0), pt(t(112) + 0.3, B[0], B[1], 360, -8), pt(t(116) + 0.9, B[0], B[1], 262, -8)]},
}
touches = [{"obj": "f2", "ev": "dip", "d": 36, "dy": 12}, {"obj": "f3", "ev": "dip", "d": 36, "dy": 12}]
taps = [{"t": 0.3, "x": A[0], "y": A[1] + 10, "col": "#C8F23C"}]
marks = [{"t0": t(3), "t1": t(7) - 0.05, "kind": "check", "at": [A[0], A[1] - 40, 120]},
         {"t0": t(6), "t1": t(7) - 0.05, "kind": "cross", "at": [B[0], B[1] - 40, 120]}]
def LB(a, b_, name, model, role, at, tm=None, tr=None, col=None, side=-1, ly=None):
    d = {"t0": round(a, 3), "t1": round(b_, 3), "name": name, "model": model, "role": role, "at": at, "side": side}
    if tm is not None: d["tm"] = round(tm, 3)
    if tr is not None: d["tr"] = round(tr, 3)
    if col: d["col"] = col
    if ly is not None: d["ly"] = ly
    return d
labels = [
  LB(t(14), t(16) + 0.2, "COVER GLASS", "an insulator", "the window you touch", [700, 520, 182], tm=t(14) + 0.3, tr=t(15), col=HL["glass"], side=1),
  LB(t(17), t(20) - 0.3, "SENSOR GRID", "indium tin oxide", "see-through wires", [node(9, 3)[0], node(9, 3)[1], 100], tm=t(18), tr=t(19), col=HL["grid"], side=1),
  LB(t(22), t(27) - 0.3, "CROSSING", "row meets column", "one tiny sensor", [C0[0], C0[1], ZG], tm=t(23), tr=t(24) + 0.1, col=HL["grid"]),
  LB(t(28), t(29) - 0.1, "TINY CHARGE", "pulsed on the row", "read on the column", [C0[0], C0[1], ZG + 6], tm=t(28) + 0.15, tr=t(28) + 0.3, col=HL["charge"]),
]
J = {"keys": keys, "ev": ev, "objs": objs, "touches": touches, "taps": taps, "marks": marks, "labels": labels, "macro": {"i0": 1, "j0": 8, "n": 10}}
JP = {"setup": "touch", "touch": J, "cy": 900}

# ============================================================== world 2: the screen cut through, from the side (touchx.tsx)
FC = 7; FX = FC * 120                 # the crossing under the finger: x 840
FY = 968                              # camera height that puts the glass at screen y ~760 at s 1.35
XK = [
  K(t(29), fx=90, fy=FY - 20, s=1.2, drift=0.01),                                   # in through the glass edge (the bevel)
  K(t(34), 1.1, fx=FX, fy=FY, s=1.35, drift=0.01),                                  # "hundred": along the stack
  K(t(39), 0.9, fx=FX, fy=FY - 120, s=1.15, drift=0.008),                           # "skin": the fingertip comes down
  K(t(43), 0.8, fx=FX + 10, fy=FY - 40, s=1.6, drift=0.01),                         # "crossing,": the finger over a crossing
  K(t(45), 0.7, fx=FX + 10, fy=FY - 60, s=1.9, drift=0.01),                         # "steals": the filaments bend up
  K(t(50), 0.8, fx=FX, fy=FY, s=1.35, drift=0.006),                                 # "reading": the stack and the readings
  K(t(54), 0.8, fx=FX + 36, fy=878, s=4.4, drift=0.01),                             # "one": macro, one filament into the skin
  K(t(58), 0.9, fx=FX, fy=FY, s=1.35, drift=0.006),                                 # "finds": back out
  K(t(77) - 0.05, 0.05, fx=FX, fy=FY, s=1.3, drift=0.008),                          # (cut back in) plastic and wool
  K(t(79), 0.8, fx=FX - 40, fy=FY - 20, s=1.35, drift=0.008),
  K(t(87) - 0.05, 0.05, fx=FX + 30, fy=690, s=2.6, drift=0.01),                     # "metal": the glove's knit up close
  K(t(91), 0.8, fx=FX, fy=FY - 30, s=1.4, drift=0.008),                             # "fingertips": on the glass
  K(t(92) - 0.05, 0.05, fx=FX, fy=FY - 10, s=1.5, drift=0.008),                     # "And water": a drop
]
XE = [
  E(t(29), "arcs", 1, 0.3), E(t(30), "read", 1, 0.4),
  E(t(45), "fsteal", 1, 0.7), E(t(45), "glow", 1, 0.6), E(t(51), "fdip", 1, 0.45),
  E(t(52), "solo", 1, 0.5), E(t(52), "readSolo", 1, 0.5), E(t(56), "solo", 0, 0.5), E(t(56), "readSolo", 0, 0.5),
  E(t(61), "centre", 1, 0.5), E(t(64), "tapMark", 1, 0.5),
  E(t(77) - 0.05, "centre", 0, 0.05), E(t(77) - 0.05, "tapMark", 0, 0.05), E(t(77) - 0.05, "fsteal", 0, 0.05), E(t(77) - 0.05, "fdip", 0, 0.05),
  E(t(87) - 0.05, "read", 0, 0.05), E(t(91), "read", 1, 0.3), E(t(88), "metal", 1, 0.5), E(t(91), "gsteal", 1, 0.6), E(t(91) + 0.2, "gdip", 1, 0.4),
  E(t(92) - 0.05, "gsteal", 0, 0.05), E(t(92) - 0.05, "gdip", 0, 0.05), E(t(92) - 0.05, "metal", 0, 0.05),
  E(t(93) + 0.1, "wsteal", 1, 0.5), E(t(94), "wdip", 1, 0.4),
]
XE.sort(key=lambda e: e["t"])
def xp(tt, x, y, a=0, op=1): return {"t": round(tt, 3), "x": x, "y": y, "a": a, "op": op}
XO = {
  # the fingertip: comes down on "skin", hovers, lands on "crossing", stays through the tap
  "fin": {"kind": "finger", "path": [xp(t(38), FX - 60, 900, 28, 0), xp(t(39), FX - 60, 220, 28), xp(t(40) + 0.3, FX - 60, 90, 28), xp(t(43), FX - 60, -15, 28),
                                     xp(t(64) + 0.3, FX - 60, -15, 28), xp(t(65), FX - 60, 120, 28), xp(t(65) + 0.1, FX - 60, 120, 28, 0)]},
  # plastic: a clear-barrel pen lands on "Plastic" left of centre; wool: a knitted fingertip lands on "wool" right of centre
  "pen": {"kind": "pen", "path": [xp(t(77) - 0.05, FX - 250, 420, -22, 0), xp(t(77), FX - 250, 300, -22), xp(t(77) + 0.35, FX - 250, 0, -22), xp(t(84), FX - 250, 0, -22), xp(t(84) + 0.1, FX - 250, 0, -22, 0)]},
  "wool": {"kind": "wool", "path": [xp(t(77) - 0.05, FX + 110, 900, 24, 0), xp(t(78), FX + 110, 500, 24), xp(t(79) + 0.2, FX + 110, -18, 24), xp(t(84), FX + 110, -18, 24), xp(t(84) + 0.1, FX + 110, -18, 24, 0)]},
  # a touchscreen glove: seen up close on "metal", lands on "fingertips"
  "glove": {"kind": "glove", "path": [xp(t(87) - 0.1, FX - 60, 260, 26, 0), xp(t(87) - 0.05, FX - 60, 260, 26), xp(t(90), FX - 60, 200, 26), xp(t(91), FX - 60, -18, 26), xp(t(92) - 0.05, FX - 60, -18, 26), xp(t(92), FX - 60, -18, 26, 0)]},
  # a drop of water falls onto the glass on "water"
  "drop": {"kind": "drop", "path": [xp(t(92) - 0.05, FX, 700, 0, 0), xp(t(93) - 0.25, FX, 600), xp(t(93) + 0.1, FX, 0), xp(t(101), FX, 0)]},
}
XT = [{"obj": "fin", "ev": "fsteal", "rev": "fdip", "d": 38, "dx": 60, "reach": 60, "w": 110},
      {"obj": "glove", "ev": "gsteal", "rev": "gdip", "d": 34, "dx": 70, "reach": 60, "w": 120},
      {"obj": "drop", "ev": "wsteal", "rev": "wdip", "d": 24, "dx": 0, "ty": 30, "reach": 40, "w": 150}]
def XL(a, b_, name, model, role, at, tm=None, tr=None, col=None, side=-1, ly=470):
    return LB(a, b_, name, model, role, at, tm, tr, col, side, ly)
XLAB = [
  XL(t(30), t(34) - 0.15, "ELECTRODES", "see-through pads", "pulse and listen", [360 + 22 + 22, 913], tm=t(31), tr=t(32), col=HL["grid"]),
  XL(t(39), t(41) + 0.3, "FINGERTIP", "skin: salty water", "a conductor", [FX + 10, 640], tm=t(39) + 0.3, tr=t(40), col=HL["skin"], side=1),
  XL(t(61), t(64) + 0.4, "TOUCH POINT", "centre of the dip", "finer than the grid", [FX + 26, 820], tm=t(61) + 0.3, tr=t(62), col=HL["dip"], side=-1),
  XL(t(77) + 0.2, t(79) - 0.15, "PLASTIC", "an insulator", "no path for charge", [FX - 250, 790], tm=t(77) + 0.45, tr=t(78), col="#C9D3DE", side=-1),
  XL(t(79) + 0.2, t(83) + 0.3, "WOOL", "an insulator too", "the field ignores it", [FX + 110, 700], tm=t(80), tr=t(81), col="#C9D3DE", side=1),
  XL(t(88), t(91) - 0.1, "CONDUCTIVE THREAD", "metal-coated yarn", "works like skin", [FX - 20, 610], tm=t(88) + 0.3, tr=t(89), col=HL["thread"], side=1),
  XL(t(93) + 0.2, t(95) + 0.1, "WATER DROP", "tap water conducts", "pulls charge too", [FX, 790], tm=t(94), tr=t(94) + 0.3, col=HL["water"], side=1),
]
XS_ = {"keys": XK, "ev": XE, "objs": XO, "touches": XT, "labels": XLAB, "focusC": FC, "readC": FC, "centreX": FX + 6, "tapAt": t(64), "tapX": FX + 6}
XP = {"setup": "xsec", "xs": XS_}

# ============================================================== world 3: real-world hand shots (touchx.tsx HandScene)
def HP(kind, ev_, **kw): return {"setup": "hand", "hand": {"kind": kind, "ev": sorted(ev_, key=lambda e: e["t"]), **kw}}
H_WOOL = HP("snow", [E(t(8) - 0.2, "reach", 1, 0.55), E(t(10), "press", 1, 0.15), E(t(10) + 0.2, "press", 0, 0.2), E(t(11) - 0.1, "press", 1, 0.12), E(t(11) + 0.1, "press", 0, 0.2)],
            t0=t(7), caller="Maya", failAt=t(11), failHide=t(12) + 0.2)
H_TOUCH = HP("snow", [E(t(84) - 0.3, "reach", 1, 0.5), E(t(85) - 0.1, "press", 1, 0.12), E(t(85), "answered", 1, 0.5), E(t(85) + 0.15, "press", 0, 0.2)],
             t0=t(84), caller="Maya", conductive=True)
H_RAIN = HP("rain", [E(t(97) - 0.45, "bigdrop", 1, 0.5), E(t(98), "ghost", 1, 0.7), E(t(100) - 0.1, "open", 1, 0.45)], t0=t(96) - 0.3, ghostAt=t(98))

def S(id_, wi, line, camera="join", props=None, **kw):
    s = {"id": id_, "type": "studio", "word_index": wi, "camera": camera, "line": line, "props": props or JP, "beats": []}
    s.update(kw)
    return s
spec = lambda value, unit, sub, **kw: {"type": "spec", "value": value, "unit": unit, "sub": sub, "x": 600, "y": 470, "count": False, "fixed": True, **kw}
shots = [
  S("s1", 0, "Why does a finger beat a pen?", camera="punch", key=True, beats=[b(1, "tap"), b(3, "check", sfx="pop"), b(4, "land"), b(6, "cross")]),
  S("s2", 7, "Even a wool glove loses.", camera="punch", props=H_WOOL, beats=[b(10, "press"), b(11, "cross")]),
  S("s3", 12, "Under the glass: a see-through grid of wires.", camera="dolly-in", sfx="whoosh", beats=[b(14, "lift"), b(16, "land"), b(17, "lit"), b(19, "land")]),
  S("s4", 20, "At every crossing, the phone sends a tiny charge", beats=[b(22, "land"), b(25, "land"), b(28, "arcs", sfx="pop")]),
  S("s5", 29, "and checks it, about a hundred times a second.", camera="dolly-in", props=XP, source="Microchip", overlays=[spec("~100", "/ s", "> every crossing, re-read (typical)")],
    beats=[b(30, "read"), b(34, "show:0", sfx="pop"), b(36, "land")]),
  S("s6", 38, "Your skin conducts.", props=XP, beats=[b(39, "land"), b(40, "land")]),
  S("s7", 41, "Near a crossing, it steals some charge, and the reading dips.", props=XP, source="Values illustrative", beats=[b(43, "land"), b(45, "steal"), b(48, "land"), b(51, "dip", sfx="pop")]),
  S("s8", 52, "Less than one picofarad.", key=True, props=XP, source="TI CapTIvate", overlays=[spec("<1", "pF", "> change from one touch (TI)", x=110)], beats=[b(54, "show:0", sfx="pop")]),
  S("s9", 56, "The phone finds the dip's centre: that's your tap.", props=XP, source="Values illustrative", beats=[b(58, "land"), b(61, "centre"), b(64, "tap")]),
  S("s10", 65, "Each crossing is read on its own, so two fingers can pinch.", camera="dolly-out", source="Values illustrative", beats=[b(66, "land"), b(68, "land"), b(71, "land"), b(73, "land"), b(76, "pinch")]),
  S("s11", 77, "Plastic and wool don't conduct. Nothing dips.", camera="dolly-in", props=XP, source="Values illustrative", beats=[b(77, "pen"), b(79, "wool"), b(80, "land"), b(82, "flat")]),
  S("s12", 84, "Touchscreen gloves hide", camera="punch", props=H_TOUCH, sfx="whoosh", beats=[b(85, "answer")]),
  S("s13", 87, "metal thread in the fingertips.", camera="dolly-in", props=XP, source="Values illustrative", beats=[b(88, "metal"), b(91, "land")]),
  S("s14", 92, "And water conducts,", props=XP, source="Values illustrative", key=True, beats=[b(93, "drop", sfx="pop"), b(94, "dip")]),
  S("s15", 96, "so raindrops can fake a tap.", camera="punch", props=H_RAIN, beats=[b(98, "fake"), b(100, "open")]),
]
# every element each shot shows -> its "## <element>" section in refs.md (the timing check refuses a missing one)
PHONE = ["Smartphone (generic, lying flat)", "Phone home screen UI (generic)"]
STACK = ["Touchscreen layer stack (cover glass, sensor, display)", "ITO diamond electrode grid", "Display pixels (RGB subpixels)"]
XSEC = ["Screen cross-section (glass, electrodes, pixels, backplate)", "Electric field lines (charge filaments)", "Readings row (large numbers)"]
SNOW = ["Gloved hand holding a phone in snow", "Incoming call screen (generic)", "Knitted wool glove"]
REFS = {
  "s1": PHONE + ["Fingertip", "Ballpoint pen"], "s2": SNOW,
  "s3": PHONE + STACK + ["Spool (house mascot)"], "s4": STACK + ["Electric field lines (charge filaments)"],
  "s5": XSEC, "s6": XSEC + ["Fingertip (side view, macro)"], "s7": XSEC + ["Fingertip (side view, macro)"],
  "s8": XSEC + ["Fingertip (side view, macro)"], "s9": XSEC + ["Fingertip (side view, macro)"],
  "s10": STACK + ["Pinch gesture (two fingers)", "Fingertip", "Heat map of readings"],
  "s11": XSEC + ["Ballpoint pen (clear barrel)", "Knitted wool glove (macro)"],
  "s12": SNOW + ["Touchscreen glove (conductive thread)", "Spool (house mascot)"],
  "s13": XSEC + ["Touchscreen glove (conductive thread)", "Knitted wool glove (macro)"],
  "s14": XSEC + ["Water drop on glass"], "s15": ["Phone in the rain (drops on the screen)", "Phone home screen UI (generic)", "Water drop on glass"],
  "s16": ["Phone (Unspool CTA)", "Notes page (CTA photo)", "Spool (house mascot)"], "s17": PHONE + ["Fingertip", "Ballpoint pen"],
}
cta = {"id": "s16", "type": "unspool", "word_index": 101, "camera": "slide-up", "line": "Snap your notes, and Unspool turns them into reels and quizzes.", "mascot_ok": True,
  "props": {"x": 540, "y": 1010, "scale": 1.2, "phone": {"w": 400, "h": 820, "app": "Unspool", "subtitle": "Physics · Ch. 7", "snap": True,
    "notes": ["Touchscreen = grid of", "crossings; a finger", "makes the reading dip"],
    "reel": {"label": "REEL · 0:42", "caption": "Why a finger beats a pen", "art": "touch"},
    "quizLabel": "QUIZ · 1 OF 5", "quiz": {"lines": ["Why does a wool glove", "not work on a phone?"], "options": ["Too thick to press", "Wool doesn't conduct", "The screen is too cold"], "correct": 1}}},
  "beats": [b(101, "ui:1"), b(105, "ui:2"), b(110, "ui:3"), {**b(111, "ui:4"), "at": 0.7}]}
shots.append(cta)
shots.append(S("s17", 112, "So, back to that pen...", camera="punch", beats=[b(113, "land"), b(116, "land")]))
for s_ in shots: s_["refs"] = REFS[s_["id"]]

def m(i, pose, **kw): return {"word_index": i, "word": W[i]["word"], "pose": pose, **kw}
mascot = [m(0, "off"), m(10, "point"), m(11, "facepalm"), m(12, "point"), m(17, "open-palm"), m(22, "off"),
          m(66, "point"), m(73, "count-2"), m(77, "off"), m(84, "point"), m(85, "thumbs-up"), m(87, "off"),
          m(96, "point"), m(98, "facepalm"), m(101, "point"), m(105, "wave"), m(112, "point")]

keys_ = [3, 10, 14, 17, 22, 28, 34, 39, 51, 55, 61, 64, 76, 77, 88, 93, 96, 105, 109, 111]
out = {"fps": 30, "style": "rules/style-studio-black.json", "hook_payload_index": 3, "caption_keys": keys_,
       "caption_colors": {"3": HL["skin"], "14": HL["glass"], "17": HL["grid"], "22": HL["grid"], "28": HL["charge"], "39": HL["skin"], "51": HL["dip"],
                          "55": HL["charge"], "61": HL["dip"], "64": HL["dip"], "88": HL["thread"], "93": HL["water"], "96": HL["water"]},
       "shots": shots, "mascot": mascot}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot))
