#!/usr/bin/env python3
# Writes shots.json for why-usb-3-ports-are-blue (owner reference #8, "Use this to practice your detail look at every
# frame": the reference sets the detail bar, shot types and pacing only; this plan, the world and the script are ours).
# One world, one continuous camera (remotion/lib/studio/usb.tsx): the laptop's side panel at eye level -> face on into
# the blue port (the five front blades light) -> x-ray down onto the receptacle (the four USB 2.0 springs, then VBUS,
# GND, D-/D+) -> back to the controller (half-duplex packets, 480 Mb/s) -> the SuperSpeed row -> TX and RX pairs, both
# at once -> pin 7 -> the cable's cross-section (drain wires in their foil) -> 5 Gb/s vs 480 -> the cutaway (an old
# plug never reaches the front row) -> the port, the Pantone 300 C swatch, the USB-IF page -> the yellow and red ports,
# a phone charging, the sleep LED -> CTA -> back to frame 0. Every move lands on its caption word, and the
# "Highlighting a part" rule (rules/visuals.md): one colour per part (usb.tsx HL), the caption box in that colour.
# Run: python3 output/why-usb-3-ports-are-blue/make-shots.py   (from reel-system/). Word indices: words.json.
import json, os, subprocess
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))
W = W.get("words", W) if isinstance(W, dict) else W
def t(i): return round(W[i]["start"], 3)
def b(i, action, **kw): return {"word_index": i, "word": W[i]["word"], "action": action, **kw}

HL = {"usb2": "#FFE2A6", "ss": "#7CC4FF", "vbus": "#FF5B5B", "gnd": "#D9DEE6", "data": "#22D3EE", "tx": "#FF9F43", "rx": "#B38CFF",
      "drain": "#E8ECF2", "blue": "#3D8EF0", "yellow": "#F2C230", "red": "#FF5B5B"}
SIDE_Y, BZ, PORT_Z = 1000, 16, 34
U3, YEL = 520, 1080
PIN_X = {1: U3 - 21, 2: U3 - 7, 3: U3 + 7, 4: U3 + 21, 9: U3 - 24, 8: U3 - 12, 7: U3, 6: U3 + 12, 5: U3 + 24}
def pin(p): return [PIN_X[p], 926 if p <= 4 else 978, BZ + 22]
XS = {"x": 520, "y": 1660, "zc": 205}
CUT = {"x": 520, "y": 1180, "zc": 330}

def K(at, dur=None, **p):
    k = {"t": round(at, 3), **p}
    if dur: k["dur"] = dur
    return k
HOOK = dict(fx=440, fy=SIDE_Y, fz=PORT_Z, s=2.0, rx=77, rz=-12, drift=0.02, spin=0.35)
MOUTH = dict(fx=U3, fy=SIDE_Y, fz=PORT_Z + 4, s=8.4, rx=88, rz=0, drift=0.012, spin=0.05)
TOPJ1 = dict(fx=U3, fy=948, fz=BZ + 6, s=6.6, rx=18, rz=0, drift=0.015, spin=0.2)
BOARD = dict(fx=590, fy=760, fz=BZ, s=1.62, rx=30, rz=-6, drift=0.012, spin=0.25)
keys = [
  K(0, **{**HOOK, "s": 1.72, "fx": 470, "rz": -16}),
  K(0.85, 0.85, **HOOK),
  K(t(6), 0.75, **MOUTH),                                                                         # "Blue": face on into the blue port
  K(t(11) + 0.05, 0.8, **TOPJ1),                                                                  # "Every": x-ray, top down onto the receptacle
  K(t(16), 0.5, fx=U3 - 12, fy=935, fz=BZ + 6, s=7.4, rx=20, rz=-3, drift=0.01, spin=0.15),       # "power"
  K(t(22), 0.9, **BOARD),                                                                         # "That": back to the controller
  K(t(33) - 0.1, 0.6, fx=620, fy=720, fz=BZ, s=1.9, rx=32, rz=-4, drift=0.012, spin=0.2),         # "480"
  K(t(37), 0.85, fx=U3, fy=962, fz=BZ + 6, s=6.4, rx=22, rz=4, drift=0.012, spin=-0.2),           # "USB 3.0": the blades
  K(t(46), 0.8, fx=575, fy=780, fz=BZ, s=1.75, rx=34, rz=4, drift=0.012, spin=0.25),              # "Two": both pairs to the controller
  K(t(58), 0.7, fx=U3, fy=968, fz=BZ + 6, s=7.0, rx=20, rz=0, drift=0.01, spin=0.15),             # "The fifth": pin 7
  K(t(63), 1.0, fx=XS["x"], fy=XS["y"], fz=XS["zc"], s=2.55, rx=88, rz=0, drift=0.015, spin=0.06),   # "drain": the cable's cut end
  K(t(68), 0.7, fx=XS["x"], fy=XS["y"], fz=XS["zc"] + 110, s=1.55, rx=88, rz=0, drift=0.01, spin=0.05),  # "That's": room for the readouts
  K(t(77), 0.9, fx=CUT["x"], fy=CUT["y"], fz=CUT["zc"], s=1.3, rx=88, rz=0, drift=0.012, spin=0.05),    # "Old plugs": the cutaway
  K(t(89), 0.8, fx=U3 + 40, fy=SIDE_Y, fz=PORT_Z + 30, s=3.0, rx=82, rz=6, drift=0.015, spin=0.15),     # "And the blue?": the port again
  K(t(92), 0.6, fx=U3 + 90, fy=SIDE_Y + 60, fz=110, s=2.2, rx=84, rz=4, drift=0.012, spin=0.1),         # "Pantone": the swatch
  K(t(96), 0.7, fx=U3 - 100, fy=SIDE_Y + 150, fz=170, s=1.55, rx=86, rz=0, drift=0.01, spin=0.05),        # "USB-IF": the page
  K(t(101), 0.8, fx=1150, fy=SIDE_Y, fz=PORT_Z, s=2.4, rx=80, rz=-8, drift=0.015, spin=0.2),            # "Yellow": the charging ports
  K(t(110) - 0.2, 0.8, fx=1200, fy=1190, fz=0, s=1.05, rx=56, rz=-10, drift=0.012, spin=0.25),          # "charging": the phone on the desk
  K(t(113) + 0.3, 0.3, **HOOK),                                                                           # (under the CTA) back to frame 0
  K(t(130) + 0.6, 0.1, **HOOK),
]
def E(at, name, to, dur=0.4): return {"t": round(at, 3), "name": name, "to": to, "dur": dur}
R = t(113) + 0.35   # under the CTA: reset the world for the loop
ev = [
  E(0.15, "glow", 0.7, 0.3), E(0.75, "glow", 0, 0.4),
  E(t(5) - 0.15, "glow", 1, 0.35),                                                       # "blue?": the blue insert glows
  E(t(6) - 0.3, "mouth", 1, 0.4), E(t(6) + 0.6, "glow", 0, 0.4),
  # "five extra pins": the front row lights blade by blade, left to right (pins 9 8 7 6 5)
  E(t(8), "l9", 1, 0.2), E(t(8) + 0.14, "l8", 1, 0.2), E(t(8) + 0.28, "l7", 1, 0.2), E(t(8) + 0.42, "l6", 1, 0.2), E(t(8) + 0.56, "l5", 1, 0.2),
  # "Every": the x-ray (deck and panel fade, the board and the receptacle appear)
  E(t(11) - 0.35, "mouth", 0, 0.3), E(t(11) - 0.3, "deck", 0, 0.6), E(t(11) - 0.3, "panel", 0.1, 0.6), E(t(11) - 0.4, "board", 1, 0.5), E(t(11) - 0.3, "j1", 1, 0.5),
  *[E(t(11) - 0.35, f"l{p}", 0, 0.2) for p in (5, 6, 7, 8, 9)],
  E(t(15), "l1", 1, 0.2), E(t(15) + 0.1, "l2", 1, 0.2), E(t(15) + 0.2, "l3", 1, 0.2), E(t(15) + 0.3, "l4", 1, 0.2),
  E(t(16) - 0.05, "l2", 0.25, 0.2), E(t(16) - 0.05, "l3", 0.25, 0.2), E(t(16) - 0.05, "l4", 0.25, 0.2), E(t(16), "tr_vbus", 1, 0.4),
  E(t(17), "l4", 1, 0.2), E(t(17), "tr_gnd", 1, 0.4),
  E(t(20), "l2", 1, 0.2), E(t(20), "l3", 1, 0.2), E(t(20), "tr_dm", 1, 0.4), E(t(20), "tr_dp", 1, 0.4),
  E(t(22), "tr_vbus", 0.25, 0.5), E(t(22), "tr_gnd", 0.25, 0.5),
  # "USB 3.0 adds a second row": the springs dim, the front row lights as one (ice blue)
  E(t(37), "l1", 0.2, 0.4), E(t(37), "l2", 0.2, 0.4), E(t(37), "l3", 0.2, 0.4), E(t(37), "l4", 0.2, 0.4), E(t(37), "tr_dm", 0, 0.4), E(t(37), "tr_dp", 0, 0.4),
  E(t(37), "tr_vbus", 0, 0.4), E(t(37), "tr_gnd", 0, 0.4),
  E(t(41), "l10", 1, 0.3), E(t(45), "l10", 0.35, 0.4),
  # "sends" (TX, orange) / "receives" (RX, violet)
  E(t(51) - 0.1, "l9", 1, 0.2), E(t(51) - 0.1, "l8", 1, 0.2), E(t(51) - 0.1, "tr_txp", 1, 0.3), E(t(51) - 0.1, "tr_txn", 1, 0.3),
  E(t(54) - 0.1, "l6", 1, 0.2), E(t(54) - 0.1, "l5", 1, 0.2), E(t(54) - 0.1, "tr_rxp", 1, 0.3), E(t(54) - 0.1, "tr_rxn", 1, 0.3),
  E(t(58), "l10", 0, 0.3), E(t(59), "l7", 1, 0.25),
  # "drain": out of the laptop to the cable's cut end
  E(t(63) - 0.9, "xsec", 1, 0.5), E(t(63) - 0.5, "deck", 1, 0.6), E(t(63) - 0.5, "panel", 1, 0.6), E(t(63) - 0.3, "j1", 0, 0.4), E(t(63) - 0.3, "board", 0, 0.5),
  E(t(63), "drain", 1, 0.3), E(t(66), "foil", 1, 0.35),
  E(t(69), "drain", 0.3, 0.4), E(t(69), "foil", 0.3, 0.4), E(t(69), "xtx", 1, 0.3), E(t(69), "xrx", 1, 0.3), E(t(73), "xutp", 0.6, 0.3),
  # "Old plugs never touch that row": the cutaway
  E(t(77) - 0.6, "xsec", 0, 0.4), E(t(77) - 0.3, "cut", 1, 0.4), E(t(77) + 0.1, "cutIn", 1, t(80) - t(77) - 0.1), E(t(80), "touch", 1, 0.3),
  # the port, the swatch, the page
  E(t(89) - 0.5, "cut", 0, 0.4), E(t(91) - 0.2, "glow", 1, 0.4), E(t(92) - 0.1, "swatch", 1, 0.5),
  E(t(96) - 0.3, "page", 1, 0.55), E(t(97), "hiRec", 1, 0.45), E(t(98), "hiInfo", 1, 0.35),
  # "Yellow or red ports?": the charging ports, a phone, the sleep LED
  E(t(101) - 0.4, "page", 0, 0.4), E(t(101) - 0.4, "swatch", 0, 0.4), E(t(101) - 0.4, "glow", 0, 0.4),
  E(t(101), "yellow", 1, 0.4), E(t(108), "phone", 1, 0.45), E(t(110), "screen", 1, 0.3), E(t(110), "pct", 78, 1.4), E(t(112), "led", 1, 0.5),
]
for n in ["yellow", "phone", "screen", "led", "touch", "cutIn", "hiRec", "hiInfo", "xtx", "xrx", "xutp", "drain", "foil", "l7", "l5", "l6", "l8", "l9",
          "l1", "l2", "l3", "l4", "tr_txp", "tr_txn", "tr_rxp", "tr_rxn"]:
    ev.append(E(R, n, 0, 0.05))
ev.append(E(R, "pct", 41, 0.05))
ev.sort(key=lambda e: e["t"])

def LB(a, b_, name, model, role, at, tm=None, tr=None, col=None, side=-1, ly=None):
    d = {"t0": round(a, 3), "t1": round(b_, 3), "name": name, "model": model, "role": role, "at": at, "side": side}
    if ly is not None: d["ly"] = ly
    if tm is not None: d["tm"] = round(tm, 3)
    if tr is not None: d["tr"] = round(tr, 3)
    if col: d["col"] = col
    return d
MOUTH_ROW = [U3, SIDE_Y + 2, 39]
labels = [
  LB(t(8), t(11) - 0.35, "SUPERSPEED ROW", "5 blades · pins 5-9", "near the opening", MOUTH_ROW, tm=t(9), tr=t(10), col=HL["ss"], side=1, ly=520),
  LB(t(15) + 0.2, t(22) - 0.2, "USB 2.0 ROW", "4 springs · pins 1-4", "further in, at the back", [U3 + 21, 926, BZ + 22], tm=t(16), tr=t(19), col=HL["usb2"], side=1, ly=520),
  LB(t(23), t(31) + 0.3, "D+ / D- PAIR", "USB 2.0 · half duplex", "one direction at a time", [610, 704, BZ + 2], tm=t(25), tr=t(26), col=HL["data"], side=-1, ly=520),
  LB(t(48), t(57) + 0.2, "SUPERSPEED PAIRS", "SSTX · sends only", "SSRX · receives only", [460, 700, BZ + 2], tm=t(51), tr=t(54), col=HL["tx"], side=-1, ly=520),
  LB(t(63) + 0.1, t(68) - 0.2, "DRAIN WIRE", "bare, under the foil", "grounded by pin 7", [468, XS["y"] + 1, 217], tm=t(64), tr=t(66), col=HL["drain"], side=1, ly=520),
]
pins = [
  {"t0": t(16), "t1": t(22) - 0.1, "pin": 1, "col": HL["vbus"], "dx": -60, "dy": -80},
  {"t0": t(17), "t1": t(22) - 0.1, "pin": 4, "col": HL["gnd"], "dx": 60, "dy": -80},
  {"t0": t(20), "t1": t(22) - 0.1, "pin": 2, "col": HL["data"], "dx": -40, "dy": -150},
  {"t0": t(20) + 0.1, "t1": t(22) - 0.1, "pin": 3, "col": HL["data"], "dx": 40, "dy": -150},
  {"t0": t(41), "t1": t(46) - 0.1, "pin": 9, "col": HL["ss"], "dx": -120, "dy": 110, "name": "SSTX+"},
  {"t0": t(41) + 0.08, "t1": t(46) - 0.1, "pin": 8, "col": HL["ss"], "dx": -60, "dy": 170, "name": "SSTX-"},
  {"t0": t(41) + 0.16, "t1": t(46) - 0.1, "pin": 7, "col": HL["drain"], "dx": 0, "dy": 230},
  {"t0": t(41) + 0.24, "t1": t(46) - 0.1, "pin": 6, "col": HL["ss"], "dx": 60, "dy": 170, "name": "SSRX+"},
  {"t0": t(41) + 0.32, "t1": t(46) - 0.1, "pin": 5, "col": HL["ss"], "dx": 120, "dy": 110, "name": "SSRX-"},
  {"t0": t(59), "t1": t(63) - 0.5, "pin": 7, "col": HL["drain"], "dx": 0, "dy": 170},
]
flows = [
  {"t0": t(22), "t1": t(37) - 0.3, "path": "dp", "flip": 0.62, "col": HL["data"], "n": 3, "speed": 1.5},
  {"t0": t(22), "t1": t(37) - 0.3, "path": "dm", "flip": 0.62, "col": HL["data"], "n": 3, "speed": 1.5},
  {"t0": t(51), "t1": t(58), "path": "txp", "dir": -1, "col": HL["tx"], "n": 4, "speed": 1.2},
  {"t0": t(51), "t1": t(58), "path": "txn", "dir": -1, "col": HL["tx"], "n": 4, "speed": 1.2},
  {"t0": t(54), "t1": t(58), "path": "rxp", "dir": 1, "col": HL["rx"], "n": 4, "speed": 1.2},
  {"t0": t(54), "t1": t(58), "path": "rxn", "dir": 1, "col": HL["rx"], "n": 4, "speed": 1.2},
]
readouts = [
  {"t0": t(33), "t1": t(37) - 0.3, "x": 110, "y": 560, "w": 600, "label": "USB 2.0 · TOP SPEED", "to": 480, "unit": "Mb/s", "sub": "one data pair, half duplex", "run": 0.7, "col": "#FFFFFF", "bar": 0.096},
  {"t0": t(68) + 0.1, "t1": t(77) - 0.4, "x": 110, "y": 560, "w": 420, "label": "USB 2.0", "to": 480, "unit": "Mb/s", "run": 0.4, "col": HL["usb2"], "size": 84, "bar": 0.096},
  {"t0": t(69), "t1": t(77) - 0.4, "x": 560, "y": 560, "w": 420, "label": "USB 3.0", "to": 5.0, "dec": 1, "final": "5", "unit": "Gb/s", "run": 0.9, "col": HL["ss"], "size": 84, "bar": 1.0, "sub": "10.4x the signalling rate"},
]
tags = [
  {"t0": t(6), "t1": t(11) - 0.3, "text": "Illustration · not to scale"},
  {"t0": t(11), "t1": t(22) - 0.1, "text": "X-ray view · shell shown as glass"},
  {"t0": t(22), "t1": t(58), "text": "Data shown as dots · not real speed"},
  {"t0": t(68) + 0.2, "t1": t(77) - 0.4, "text": "Cross-section · spec colours", "x": 110, "y": 860},
  {"t0": t(77), "t1": t(89) - 0.5, "text": "Cutaway · not to scale"},
  {"t0": t(96), "t1": t(101) - 0.4, "text": "Typeset from compliance.usb.org"},
  {"t0": t(105), "t1": t(113), "text": "A maker convention, not a USB rule"},
]
J = {"keys": keys, "ev": ev, "labels": labels, "pins": pins, "flows": flows, "readouts": readouts, "tags": tags}
JP = {"setup": "usb", "usb": J, "cy": 1000}

def S(id_, wi, line, camera="join", **kw):
    s = {"id": id_, "type": "studio", "word_index": wi, "camera": camera, "line": line, "props": JP, "beats": []}
    s.update(kw)
    return s
SPEC = "USB 3.0 spec"
shots = [
  S("s1", 0, "Why are some USB ports blue?", camera="punch", key=True, beats=[b(1, "push"), b(3, "land"), b(5, "glow", sfx="pop")]),
  S("s2", 6, "Blue marks five extra pins.", source=SPEC, sfx="whoosh", beats=[b(6, "dive"), b(8, "pins"), b(10, "land")]),
  S("s3", 11, "Every USB-A port has four: power, ground, and one data pair.", source=SPEC, sfx="whoosh",
    beats=[b(11, "xray"), b(13, "port"), b(15, "springs", sfx="pop"), b(16, "vbus"), b(17, "gnd"), b(20, "data")]),
  S("s4", 22, "That pair takes turns, one direction at a time.", source=SPEC, beats=[b(22, "back"), b(25, "turns"), b(27, "land")]),
  S("s5", 31, "Top speed: 480 megabits a second.", source=SPEC, beats=[b(33, "count", sfx="pop"), b(36, "land")]),
  S("s6", 37, "USB 3.0 adds a second row near the opening.", source=SPEC, sfx="whoosh", key=True, beats=[b(37, "blades"), b(39, "adds"), b(41, "row", sfx="pop"), b(45, "land")]),
  S("s7", 46, "Two new pairs: one only sends, one only receives, both at once.", source=SPEC,
    beats=[b(46, "back"), b(48, "pairs"), b(51, "tx"), b(54, "rx"), b(55, "both")]),
  S("s8", 58, "The fifth pin grounds the drain wires in their shields.", source=SPEC, sfx="whoosh",
    beats=[b(60, "pin7", sfx="pop"), b(63, "cable"), b(66, "foil")]),
  S("s9", 68, "That's 5 gigabits a second, about ten times faster.", source=SPEC, beats=[b(68, "count", sfx="pop"), b(70, "gb"), b(72, "second"), b(74, "ten")]),
  S("s10", 77, "Old plugs never touch that row, so you get the old speed.", source=SPEC, sfx="whoosh", beats=[b(77, "cut"), b(80, "touch", sfx="pop"), b(87, "land")]),
  S("s11", 89, "And the blue? Pantone 300 C, a USB-IF recommendation, not a rule.", source="USB-IF, 2011", sfx="whoosh", key=True,
    beats=[b(89, "port"), b(92, "swatch", sfx="pop"), b(94, "c"), b(96, "page"), b(97, "hi"), b(98, "info")]),
  S("s12", 101, "Yellow or red ports? Usually the maker's sign for charging while asleep.", source="Extron, 2017", sfx="whoosh",
    beats=[b(101, "yellow"), b(103, "red"), b(105, "land"), b(110, "phone", sfx="pop"), b(112, "led")]),
]
REFSET = ["Laptop side panel and ports", "USB 3.0 receptacle (blue insert)"]
BOARDR = ["PCB with silkscreen and SMD parts", "USB 3.0 receptacle (contacts)"]
REFS = {
  "s1": REFSET + ["Walnut desk"], "s2": REFSET + ["USB 3.0 receptacle (contacts)"],
  "s3": REFSET + BOARDR, "s4": BOARDR + ["USB host controller (QFN)"], "s5": BOARDR + ["USB host controller (QFN)"],
  "s6": BOARDR, "s7": BOARDR + ["USB host controller (QFN)"], "s8": BOARDR + ["USB 3.0 cable cross-section", "USB 3.0 plug"],
  "s9": ["USB 3.0 cable cross-section", "USB 3.0 plug", "Walnut desk"], "s10": ["Cutaway: USB 2.0 plug in a USB 3.0 receptacle", "USB 2.0 plug"],
  "s11": REFSET + ["Pantone 300 C swatch card", "USB-IF compliance update page (typeset)"],
  "s12": REFSET + ["Charging ports (yellow / red inserts)", "Phone lying on a desk", "Sleep LED"],
  "s13": ["Phone (Unspool CTA)", "Notes page (CTA photo)", "Spool (house mascot)"], "s14": REFSET + ["Walnut desk"],
}
cta = {"id": "s13", "type": "unspool", "word_index": 113, "camera": "slide-up", "line": "Snap your notes, and Unspool turns them into reels and quizzes.", "mascot_ok": True,
  "props": {"x": 540, "y": 1010, "scale": 1.2, "phone": {"w": 400, "h": 820, "app": "Unspool", "subtitle": "Computing · Ch. 2", "snap": True, "sketch": "usb",
    "notes": ["USB 3.0 = blue:", "5 extra pins,", "2 pairs, 5 Gb/s"],
    "reel": {"label": "REEL · 0:47", "caption": "Why are USB ports blue?", "art": "usb"},
    "quizLabel": "QUIZ · 1 OF 5", "quiz": {"lines": ["Why does a USB 2.0 plug", "run slow in a blue port?"], "options": ["The blue port is broken", "It never touches the front row", "Blue ports only charge"], "correct": 1}}},
  "beats": [b(113, "ui:1"), b(117, "ui:2"), b(121, "ui:3"), {**b(123, "ui:4"), "at": 0.7}]}
shots.append(cta)
shots.append(S("s14", 124, "Now, which of your ports is blue?", camera="punch", beats=[b(125, "land"), b(130, "land")]))
for s_ in shots: s_["refs"] = REFS[s_["id"]]

def m(i, pose, **kw): return {"word_index": i, "word": W[i]["word"], "pose": pose, **kw}
mascot = [m(0, "off"), m(3, "think"), m(6, "point"), m(8, "open-palm"), m(11, "point"), m(15, "point-up"), m(17, "point"), m(20, "open-palm"),
          m(22, "think"), m(25, "shrug"), m(31, "point-up"), m(33, "open-palm"), m(37, "point"), m(41, "point-up"), m(46, "open-palm"), m(51, "point"),
          m(54, "point"), m(55, "thumbs-up"), m(58, "point-up"), m(63, "point"), m(68, "open-palm"), m(74, "thumbs-up"), m(77, "stop"), m(80, "point"),
          m(85, "shrug"), m(89, "think"), m(92, "point"), m(96, "point-up"), m(98, "stop"), m(101, "point"), m(105, "shrug"), m(110, "point"),
          m(112, "thumbs-up"), m(113, "point"), m(117, "wave"), m(124, "point")]

keys_ = [5, 8, 15, 16, 17, 21, 25, 33, 42, 51, 54, 63, 69, 74, 80, 93, 97, 101, 103, 110]
out = {"fps": 30, "style": "rules/style-studio-black.json", "hook_payload_index": 3, "caption_keys": keys_,
       "caption_colors": {"5": HL["blue"], "8": HL["ss"], "15": HL["usb2"], "16": HL["vbus"], "17": HL["gnd"], "21": HL["data"], "25": HL["data"],
                          "42": HL["ss"], "51": HL["tx"], "54": HL["rx"], "63": HL["drain"], "69": HL["ss"], "80": HL["red"], "93": HL["blue"],
                          "97": HL["blue"], "101": HL["yellow"], "103": HL["red"], "110": HL["yellow"]},
       "shots": shots, "mascot": mascot}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot))
