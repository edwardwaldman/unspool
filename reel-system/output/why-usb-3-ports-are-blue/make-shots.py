#!/usr/bin/env python3
# Writes shots.json AND world3d.json for why-usb-3-ports-are-blue, REMADE IN REAL 3D (owner, 2026-12-13: "Why are some of our
# elements 2d while there's are 3d like in real ... Look at every frame and learn from it" / "Make it again").
# Same script, same single ElevenLabs take and words.json timing, same facts, captions, callouts, Spool and CTA; every
# physical object is now a real mesh (remotion/lib/3d/parts.js) rendered with PBR materials, real lights, shadows, depth
# of field and motion blur by pipeline/render3d.mjs (three.js in headless Chromium), then composited under the captions,
# callouts and Spool by Remotion (remotion/lib/3d/Layer3D.tsx). The reference reel set the quality bar only.
# One world, one continuous camera (camera keys below, in mm and degrees): the laptop's side panel at desk level -> face on
# into the blue port (the five SuperSpeed contacts light) -> x-ray down onto J1 (the four USB 2.0 springs, VBUS, GND,
# D-/D+) -> back to the controller U7 (half-duplex packets, 480 Mb/s) -> the SuperSpeed row -> TX and RX pairs, both at once
# -> pin 7 -> whip to the cut end of a cable sample (drain wires in their foils) -> 5 Gb/s vs 480 -> the sectioned
# receptacle with an old USB 2.0 plug (never touches the front row) -> the port, the Pantone 300 C card, the USB-IF page ->
# whip to the yellow and red ports, a phone charging, the sleep LED -> CTA -> back to frame 0.
# Run from reel-system/: python3 output/why-usb-3-ports-are-blue/make-shots.py
import json, os, subprocess, math
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))
W = W.get("words", W) if isinstance(W, dict) else W
def t(i): return round(W[i]["start"], 3)
def te(i): return round(W[i]["end"], 3)
def b(i, action, **kw): return {"word_index": i, "word": W[i]["word"], "action": action, **kw}

HL = {"usb2": "#FFE2A6", "ss": "#7CC4FF", "vbus": "#FF5B5B", "gnd": "#D9DEE6", "data": "#22D3EE", "tx": "#FF9F43", "rx": "#B38CFF",
      "drain": "#E8ECF2", "blue": "#3D8EF0", "yellow": "#F2C230", "red": "#FF5B5B"}

# ------------------------------------------------------------------------------------------------ geometry (mirrors lib/3d/spec.js)
PORT_Y = 8.6
PORTS = {"hdmi": -86, "usb2": -60, "usb3": -38, "usbc": -18, "jack": -3, "yellow": 52, "red": 72, "led": 90}
J1 = (PORTS["usb3"], PORT_Y, -0.25)
USB2X = {1: -3.5, 2: -1.0, 3: 1.0, 4: 3.5}
SSX = {9: -4.0, 8: -2.0, 7: 0.0, 6: 2.0, 5: 4.0}
YB = 1.0 - 1.84 / 2
def pin(p):          # the visible face of contact p of J1, world mm (lib/3d/parts.js pinPoint)
    x = USB2X[p] if p <= 4 else SSX[p]
    y = YB - 0.6 if p <= 4 else YB - 0.1
    z = -5.0 - 0.7 if p <= 4 else (-4.4 - 1.4) / 2
    return [round(J1[0] + x, 2), round(J1[1] + y, 2), round(J1[2] + z, 2)]
TOP = 5.4                                    # board top surface
Z2, ZS = -15.45, -17.35                     # tail rows of J1 (USB 2.0, SuperSpeed)
X = lambda p: J1[0] + (USB2X[p] if p <= 4 else SSX[p])
traces = {
  "dm":  [[X(2), Z2], [X(2), -44], [-38.45, -48], [-38.45, -58.4]],
  "dp":  [[X(3), Z2], [X(3), -44], [-37.55, -48], [-37.55, -58.4]],
  "txp": [[X(9), ZS], [X(9), -22.5], [-47, -27.5], [-47, -40], [-41.0, -50], [-41.0, -58.4]],
  "txn": [[X(8), ZS], [X(8), -23.2], [-45.4, -28.6], [-45.4, -39.4], [-40.2, -48.6], [-40.2, -58.4]],
  "rxp": [[X(6), ZS], [X(6), -23.2], [-30.6, -28.6], [-30.6, -39.4], [-35.8, -48.6], [-35.8, -58.4]],
  "rxn": [[X(5), ZS], [X(5), -22.5], [-29, -27.5], [-29, -40], [-35.0, -50], [-35.0, -58.4]],
  "vbus": [[X(1), Z2], [-56, Z2], [-58.4, Z2], [-61.6, Z2], [-66, Z2], [-74, Z2], [-80, -21]],
  "gnd": [[X(4), Z2], [-30, Z2], [-27.5, -18.5]],
  "drain": [[X(7), ZS], [X(7), -20.5]],
}
traceCol = {"dm": "data", "dp": "data", "txp": "tx", "txn": "tx", "rxp": "rx", "rxn": "rx", "vbus": "vbus", "gnd": "gnd", "drain": "drain"}
def rr(i): return (math.sin(i * 91.7 + 13.1) * 43758.5453) % 1
vias = [[-80, -21, 0.45], [-81.3, -22.3, 0.45], [-78.7, -22.3, 0.45], [-27.5, -18.5, 0.4], [-26.2, -19.6, 0.4], [X(7), -20.5, 0.32]]
for k in range(48): vias.append([round(-108 + k * 3.1, 2), -3.2, 0.3])                    # stitching row along the front edge
for k in range(36): vias.append([-109.5, round(-6 - k * 3.1, 2), 0.3])                     # and the left edge
for k in range(60):                                                                       # a field in the pours
    x, z = (-104 + rr(k) * 44, -34 - rr(k + 50) * 70) if k % 2 else (-18 + rr(k + 7) * 52, -28 - rr(k + 90) * 80)
    vias.append([round(x, 2), round(z, 2), 0.28])
for (x, z) in [(-20, -40), (-16.5, -40), (-13, -40)]: vias.append([x, z, 0.85])            # test pads TP1-TP3
deco = []
for k in range(7): deco.append([[-34.4, -59.2 - k * 0.9], [-24 + k * 0.4, -59.2 - k * 0.9], [-18 + k * 0.4, -53 - k * 0.9], [38, -53 - k * 0.9]])
for k in range(6): deco.append([[-40.8 + k * 1.1, -65.6], [-40.8 + k * 1.1, -80], [-60 + k * 1.1, -99], [-60 + k * 1.1, -117]])
deco += [[[-26, -66], [-30.5, -66], [-34.4, -63.5]], [[-26, -70], [-26, -76], [-14, -88], [30, -88]], [[-20, -40], [-20, -46], [-34.4, -58.8]], [[-16.5, -40], [-16.5, -47], [-34.4, -60.2]]]
# a populated board: rows of 0402 decoupling caps and resistors in the empty areas (away from the hero traces)
EXTRA_C, EXTRA_R = [], []
for k in range(70):
    x, z = (-104 + rr(k + 300) * 46, -30 - rr(k + 400) * 75) if k % 2 else (-16 + rr(k + 500) * 50, -26 - rr(k + 600) * 84)
    x, z = round(x / 2.2) * 2.2, round(z / 1.6) * 1.6
    (EXTRA_C if k % 3 else EXTRA_R).append([x, z, math.pi / 2 if rr(k + 700) > 0.5 else 0])
board = {
  "top": TOP, "rect": [-112, 40, -118, -1],
  "pours": [[-110, -30, -56, -112], [-20, -24, 38, -112]],
  "deco": deco, "vias": vias,
  "u7": [-38, -62], "y1": [-26, -66], "d5": [-55, -30], "f1": [-60, Z2], "fb1": [-70, Z2], "hole": [-98, -104],
  "caps": [[-47, -33, math.pi / 2], [-45.4, -33, math.pi / 2], [-43.2, -61, math.pi / 2], [-43.2, -63.6, math.pi / 2], [-32.8, -60.4, math.pi / 2],
           [-32.8, -63.4, math.pi / 2], [-39.2, -67.8, 0], [-36.4, -67.8, 0], [-28.2, -70, 0], [-23.8, -70, 0], [-75, -24, 0], [-84, -26, math.pi / 2]] + EXTRA_C,
  "res": [[-30, -56, 0], [-48, -52, math.pi / 2], [-50, -46, 0]] + EXTRA_R,
  "silk": [{"t": "J1", "x": -51, "z": -20.5, "size": 2.0, "bold": True}, {"t": "1", "x": -44.2, "z": -14.6, "size": 1.3}, {"t": "USB3.0", "x": -24.5, "z": -22.5, "size": 1.4},
           {"t": "U7", "x": -46.6, "z": -66.6, "size": 1.9, "bold": True}, {"t": "Y1", "x": -26, "z": -62.8, "size": 1.4}, {"t": "C21", "x": -50.2, "z": -33, "size": 1.1, "rot": -math.pi / 2},
           {"t": "C22", "x": -42.6, "z": -33, "size": 1.1, "rot": -math.pi / 2}, {"t": "F1", "x": -60, "z": -18.4, "size": 1.4}, {"t": "FB1", "x": -70, "z": -18.2, "size": 1.3},
           {"t": "D5", "x": -55, "z": -27.3, "size": 1.4}, {"t": "R9", "x": -30, "z": -54.2, "size": 1.2}, {"t": "C31", "x": -45.6, "z": -60, "size": 1.0, "rot": -math.pi / 2},
           {"t": "C32", "x": -30.6, "z": -62, "size": 1.0, "rot": -math.pi / 2}, {"t": "C33", "x": -37.8, "z": -69.8, "size": 1.0}, {"t": "TP1", "x": -20, "z": -37.6, "size": 1.0},
           {"t": "TP2", "x": -16.5, "z": -37.6, "size": 1.0}, {"t": "TP3", "x": -13, "z": -37.6, "size": 1.0}, {"t": "H1", "x": -98, "z": -98.6, "size": 1.6},
           {"t": "IO-BRD  REV B", "x": 4, "z": -108, "size": 2.0, "bold": True}, {"t": "94V-0", "x": 26, "z": -112, "size": 1.3}, {"t": "C14", "x": -75, "z": -26.6, "size": 1.0}],
  "courtyards": [[-45.4, -1.5, -30.6, -19.2], [-42.6, -57.4, -33.4, -66.6]],
  "pin1": [[-43.6, -16.6], [-42.1, -57.9]],
}
# objects on the desk
plug_rot = 2.3
PLUG = [-92, 4.2, 58]
tail = [PLUG[0] + 33 * math.sin(plug_rot), 2.3, PLUG[2] + 33 * math.cos(plug_rot)]
layout = {
  "board": board,
  "plug": {"pos": PLUG, "rotY": plug_rot,
           "cable": [tail, [tail[0] + 22, 2.3, tail[2] - 6], [tail[0] + 60, 2.3, tail[2] + 10], [tail[0] + 130, 2.3, tail[2] + 60], [tail[0] + 300, 2.3, tail[2] + 120]]},
  "xsec": {"pos": [0, 0, 0], "tube": [[140, 2.3, 28], [90, 2.3, 42], [52, 2.6, 60], [40, 6, 72], [38, 9.6, 76.5]], "end": [37.8, 10.6, 77.6], "dir": [-0.05, 0.38, 0.92]},
  "cut": {"pos": [-200, 0, 95], "rotY": 0, "cutX": -1.5, "zOut": 26, "zIn": -11.2},
  "swatch": {"pos": [-4, 46, 26], "rotY": -0.25},
  "page": {"pos": [-92, 100, 70], "rotY": 0.12},
  "phone": {"pos": [168, 0, 150], "rotY": -0.5,
            "cable": [[52, PORT_Y, 33], [52, PORT_Y, 52], [56, 2.0, 80], [90, 2.0, 140], [130, 2.0, 210], [150, 2.0, 235], [168 - 73.5 * math.sin(-0.5) * 1.0, 4, 150 + 73.5 * math.cos(-0.5)]]},
}
XS_END = layout["xsec"]["end"]
CUTP = layout["cut"]["pos"]

# ------------------------------------------------------------------------------------------------ the camera (mm, degrees)
def K(at, dur=None, **p):
    k = {"t": round(at, 3), **p}
    if dur: k["dur"] = dur
    return k
HOOK = dict(tgt=[-30, 10.0, 14], az=-24, el=9, dist=200, fov=27, orbit=-1.2, dolly=0.03, ap=4, focus=150, fill=0.5)
cam = [
  K(0, **{**HOOK, "dist": 235, "az": -28}),
  K(0.85, 0.85, **HOOK),
  K(t(6), 0.75, tgt=[-38, 8.6, -3.5], az=0, el=-17, dist=21, fov=34, orbit=0.5, dolly=0.02, ap=3, focus=21, fill=0.8),              # "Blue": into the port
  K(t(11) + 0.05, 0.8, tgt=[-38, 6.0, -11], az=0, el=62, dist=58, fov=30, orbit=1.0, dolly=0.01),                       # "Every": x-ray onto J1
  K(t(16), 0.5, tgt=[-39.4, 6.0, -10], az=-6, el=60, dist=46, fov=30, orbit=1.2, dolly=0.01),                           # "power"
  K(t(22), 0.9, tgt=[-38, 5.4, -40], az=14, el=52, dist=120, fov=30, orbit=1.5, dolly=0.01),                             # "That": the controller
  K(t(33) - 0.1, 0.6, tgt=[-38, 5.4, -52], az=10, el=56, dist=88, fov=30, orbit=1.0, dolly=0.01),                        # "480"
  K(t(37), 0.85, tgt=[-38, 7.0, -4.5], az=0, el=60, dist=34, fov=30, orbit=-1.0, dolly=0.01),                            # "USB 3.0": the blades
  K(t(46), 0.8, tgt=[-38, 5.4, -36], az=-12, el=50, dist=112, fov=30, orbit=1.6, dolly=0.01),                            # "Two": both pairs
  K(t(58), 0.7, tgt=[-38, 7.0, -3.8], az=0, el=52, dist=28, fov=30, orbit=0.6, dolly=0.01),                              # "The fifth": pin 7
  K(t(63), 0.95, tgt=[XS_END[0], XS_END[1] - 0.6, XS_END[2] + 1.2], az=-6, el=21, dist=19, fov=30, orbit=2.0, dolly=0.01, ap=2.5, focus=19),   # "drain": whip to the cut end
  K(t(68), 0.7, tgt=[XS_END[0], XS_END[1] + 1.5, XS_END[2] + 1.0], az=-4, el=21, dist=36, fov=30, orbit=1.0, dolly=0.005, ap=3, focus=40),      # "That's": room for the readouts
  K(t(77), 0.9, tgt=[CUTP[0] + 4, PORT_Y + 1.5, CUTP[2] - 2], az=-90, el=12, dist=46, fov=30, orbit=1.0, dolly=0.01, ap=2, focus=46),            # "Old plugs": the cutaway
  K(t(89), 0.8, tgt=[-34, 9, 4], az=16, el=6, dist=78, fov=28, orbit=-0.8, dolly=0.01, ap=5, focus=78),                  # "And the blue?": the port again
  K(t(92), 0.6, tgt=[-20, 30, 18], az=14, el=8, dist=168, fov=28, orbit=-0.6, dolly=0.01, ap=5, focus=160),              # "Pantone": the card
  K(t(96), 0.7, tgt=[-92, 96, 70], az=6, el=4, dist=650, fov=28, orbit=-0.3, dolly=0.01, ap=1.2, focus=640),               # "USB-IF": the page
  K(t(101), 0.75, tgt=[62, 8.6, 2], az=14, el=5, dist=112, fov=28, orbit=-1.0, dolly=0.02, ap=6, focus=112),            # "Yellow": whip-pan to the charging ports
  K(t(110) - 0.2, 0.8, tgt=[138, 6, 118], az=30, el=36, dist=400, fov=28, orbit=-1.2, dolly=0.01, ap=3, focus=400),       # "charging": the phone on the desk
  K(t(113) + 0.3, 0.3, **HOOK),                                                                                           # (under the CTA) back to frame 0
  K(t(130) + 0.6, 0.1, **HOOK),
]

def E(at, name, to, dur=0.4): return {"t": round(at, 3), "name": name, "to": to, "dur": dur}
R = t(113) + 0.35
ev = [
  E(0.15, "glow", 0.7, 0.3), E(0.75, "glow", 0, 0.4), E(t(5) - 0.15, "glow", 1, 0.35), E(t(6) + 0.6, "glow", 0.25, 0.4),
  # "five extra pins": the SuperSpeed contacts light one by one, left to right as seen (pins 9 8 7 6 5)
  E(t(8), "l9", 1, 0.2), E(t(8) + 0.14, "l8", 1, 0.2), E(t(8) + 0.28, "l7", 1, 0.2), E(t(8) + 0.42, "l6", 1, 0.2), E(t(8) + 0.56, "l5", 1, 0.2),
  # "Every": the x-ray (deck and panel to glass, J1's shell to glass, its tongue to tinted glass)
  E(t(11) - 0.35, "xray", 1, 0.7), E(t(11) - 0.3, "jglass", 1, 0.6), E(t(11) - 0.3, "glow", 0, 0.4),
  *[E(t(11) - 0.35, f"l{p}", 0, 0.2) for p in (5, 6, 7, 8, 9)],
  E(t(15), "l1", 1, 0.2), E(t(15) + 0.1, "l2", 1, 0.2), E(t(15) + 0.2, "l3", 1, 0.2), E(t(15) + 0.3, "l4", 1, 0.2),
  E(t(16) - 0.05, "l2", 0.2, 0.2), E(t(16) - 0.05, "l3", 0.2, 0.2), E(t(16) - 0.05, "l4", 0.2, 0.2), E(t(16), "c1", 1, 0.05), E(t(16), "tr_vbus", 1, 0.4),
  E(t(17), "c4", 1, 0.05), E(t(17), "l4", 1, 0.2), E(t(17), "tr_gnd", 1, 0.4),
  E(t(20), "c2", 1, 0.05), E(t(20), "c3", 1, 0.05), E(t(20), "l2", 1, 0.2), E(t(20), "l3", 1, 0.2), E(t(20), "tr_dm", 1, 0.4), E(t(20), "tr_dp", 1, 0.4),
  E(t(22), "tr_vbus", 0.15, 0.5), E(t(22), "tr_gnd", 0.15, 0.5), E(t(22), "l1", 0.2, 0.5), E(t(22), "l4", 0.2, 0.5),
  # "USB 3.0 adds a second row": the springs dim, the SuperSpeed row lights as one (ice blue)
  *[E(t(37), f"l{p}", 0.15, 0.4) for p in (1, 2, 3, 4)], *[E(t(37), f"tr_{n}", 0, 0.4) for n in ("dm", "dp", "vbus", "gnd")],
  E(t(41), "l10", 1, 0.3), E(t(45), "l10", 0.3, 0.4),
  # "sends" (TX, orange) / "receives" (RX, violet)
  E(t(51) - 0.1, "c9", 1, 0.05), E(t(51) - 0.1, "c8", 1, 0.05), E(t(51) - 0.1, "l9", 1, 0.2), E(t(51) - 0.1, "l8", 1, 0.2), E(t(51) - 0.1, "tr_txp", 1, 0.3), E(t(51) - 0.1, "tr_txn", 1, 0.3),
  E(t(54) - 0.1, "c6", 1, 0.05), E(t(54) - 0.1, "c5", 1, 0.05), E(t(54) - 0.1, "l6", 1, 0.2), E(t(54) - 0.1, "l5", 1, 0.2), E(t(54) - 0.1, "tr_rxp", 1, 0.3), E(t(54) - 0.1, "tr_rxn", 1, 0.3),
  E(t(58), "l10", 0, 0.3), E(t(58), "c7", 1, 0.05), E(t(59), "l7", 1, 0.25), E(t(59), "tr_drain", 1, 0.3),
  # "drain": out of the laptop (the x-ray closes) to the cable's cut end
  E(t(63) - 0.55, "xray", 0, 0.6), E(t(63) - 0.55, "jglass", 0, 0.5), *[E(t(63) - 0.5, f"tr_{n}", 0, 0.3) for n in ("txp", "txn", "rxp", "rxn", "drain")],
  E(t(63), "drain", 1, 0.3), E(t(66), "foil", 1, 0.35),
  E(t(69), "drain", 0.35, 0.4), E(t(69), "foil", 0.3, 0.4), E(t(69), "xtx", 1, 0.3), E(t(69), "xrx", 1, 0.3), E(t(73), "xutp", 0.7, 0.3),
  # "Old plugs never touch that row": the sectioned receptacle and an old USB 2.0 plug
  E(t(77) + 0.1, "cutIn", 1, t(80) - t(77) - 0.1), E(t(80), "touch", 1, 0.15), E(t(80) + 0.35, "touchOff", 0.7, 0.5), E(t(81), "noc", 1, 0.3),
  # the port, the swatch, the page
  E(t(89) - 0.2, "noc", 0, 0.3), E(t(91) - 0.2, "glow", 1, 0.4), E(t(92) - 0.1, "swatch", 1, 0.5),
  E(t(96) - 0.35, "page", 1, 0.6), E(t(97), "hiRec", 1, 0.45), E(t(98), "hiInfo", 1, 0.35),
  # "Yellow or red ports?": the charging ports, the phone, the sleep LED
  E(t(101) - 0.4, "glow", 0, 0.4), E(t(101), "yellow", 1, 0.4), E(t(110), "screen", 1, 0.3), E(t(110), "pct", 78, 1.4), E(t(112), "led", 1, 0.5),
]
# reset under the CTA for the loop
for n in ["yellow", "screen", "led", "touch", "touchOff", "cutIn", "hiRec", "hiInfo", "xtx", "xrx", "xutp", "drain", "foil", "page", "swatch",
          *[f"l{p}" for p in range(1, 10)], *[f"c{p}" for p in range(1, 10)]]:
    ev.append(E(R, n, 0, 0.05))
ev.append(E(R, "pct", 41, 0.05))
# the hand with the blue plug (owner 2026-12-13: generic made-up 3D hands allowed): it brings the plug up to the blue port in the
# hook, pulls away as the camera dives in, and comes back for the closing question
ev += [E(0, "handOut", 0, 0.01), E(0.1, "hold", 1, 2.0), E(t(6) - 0.45, "handOut", 1, 0.55),
       E(t(124) - 0.8, "hold", 0, 0.05), E(t(124) - 0.6, "handOut", 0, 0.7), E(t(124) - 0.2, "hold", 1, 1.6)]
ev.sort(key=lambda e: e["t"])
pinCol = {1: "vbus", 2: "data", 3: "data", 4: "gnd", 9: "tx", 8: "tx", 7: "drain", 6: "rx", 5: "rx"}

flows = [
  {"t0": t(22), "t1": t(37) - 0.3, "path": "dp", "flip": 0.62, "col": HL["data"], "n": 3, "speed": 1.5},
  {"t0": t(22), "t1": t(37) - 0.3, "path": "dm", "flip": 0.62, "col": HL["data"], "n": 3, "speed": 1.5},
  {"t0": t(51), "t1": t(58), "path": "txp", "dir": -1, "col": HL["tx"], "n": 4, "speed": 1.2},
  {"t0": t(51), "t1": t(58), "path": "txn", "dir": -1, "col": HL["tx"], "n": 4, "speed": 1.2},
  {"t0": t(54), "t1": t(58), "path": "rxp", "dir": 1, "col": HL["rx"], "n": 4, "speed": 1.2},
  {"t0": t(54), "t1": t(58), "path": "rxn", "dir": 1, "col": HL["rx"], "n": 4, "speed": 1.2},
]
# flow direction: +1 runs from the port to the controller (the trace's own order)
# full-height macro beats (owner 2026-12-13): the 3D frame is 1080 x 1920; the keys are composed for its top 1500 px, and inside
# these windows the picture uses the whole height (the principal point moves to the middle, Spool is hidden)
FULL = [[t(6), t(22)], [t(37), t(46)], [t(58), t(68)], [t(77), t(89)]]
FRAME = {"base": 1500, "full": [[round(a, 3), round(b_, 3)] for a, b_ in FULL]}
world3d = {"scene": "usb-ports", "size": [1080, 1920], "frame": FRAME, "fps": 30, "dur": round(W[-1]["end"] + 0.2, 3), "shutter": 0.4, "maxBlurSamples": 14, "blurK": 170,
           "cam": cam, "ev": ev, "layout": layout, "traces": traces, "traceCol": traceCol, "flows": flows, "hl": HL, "pinCol": {str(k): v for k, v in pinCol.items()}}

# ------------------------------------------------------------------------------------------------ overlays (Remotion, projected on the 3D)
def LB(a, b_, name, model, role, at, tm=None, tr=None, col=None, side=-1, ly=None):
    d = {"t0": round(a, 3), "t1": round(b_, 3), "name": name, "model": model, "role": role, "at": at, "side": side}
    if ly is not None: d["ly"] = ly
    if tm is not None: d["tm"] = round(tm, 3)
    if tr is not None: d["tr"] = round(tr, 3)
    if col: d["col"] = col
    return d
cutPin = lambda p, z: [CUTP[0] + (USB2X[p] if p <= 4 else SSX[p]), PORT_Y + (YB - 0.6 if p <= 4 else YB - 0.1), CUTP[2] + z]
labels = [
  LB(t(8), t(11) - 0.35, "SUPERSPEED ROW", "5 contacts · pins 5-9", "near the opening", pin(7), tm=t(9), tr=t(10), col=HL["ss"], side=1, ly=500),
  LB(t(15) + 0.2, t(22) - 0.2, "USB 2.0 ROW", "4 springs · pins 1-4", "further in, at the back", pin(4), tm=t(16), tr=t(19), col=HL["usb2"], side=1, ly=500),
  LB(t(23), t(31) + 0.3, "D+ / D- PAIR", "USB 2.0 · half duplex", "one direction at a time", [-37.5, TOP + 0.3, -44], tm=t(25), tr=t(26), col=HL["data"], side=-1, ly=500),
  LB(t(48), t(57) + 0.2, "SUPERSPEED PAIRS", "SSTX · sends only", "SSRX · receives only", [-47, TOP + 0.3, -36], tm=t(51), tr=t(54), col=HL["tx"], side=-1, ly=500),
  LB(t(63) + 0.1, t(68) - 0.2, "DRAIN WIRE", "bare, inside the foil", "grounded by pin 7", [XS_END[0] - 0.75, XS_END[1] + 0.6, XS_END[2] - 0.3], tm=t(64), tr=t(66), col=HL["drain"], side=1, ly=500),
  LB(t(80), t(88) + 0.2, "OLD USB 2.0 PLUG", "4 contacts reach the springs", "front row: no contact", [CUTP[0] + 1.0, PORT_Y - 0.5, CUTP[2] - 3.0], tm=t(81), tr=t(85), col=HL["red"], side=1, ly=500),
]
pins = [
  {"t0": t(16), "t1": t(22) - 0.1, "pin": 1, "col": HL["vbus"], "dx": -90, "dy": -110},
  {"t0": t(17), "t1": t(22) - 0.1, "pin": 4, "col": HL["gnd"], "dx": 90, "dy": -110},
  {"t0": t(20), "t1": t(22) - 0.1, "pin": 2, "col": HL["data"], "dx": -60, "dy": 150},
  {"t0": t(20) + 0.1, "t1": t(22) - 0.1, "pin": 3, "col": HL["data"], "dx": 60, "dy": 150},
  {"t0": t(41), "t1": t(46) - 0.1, "pin": 9, "col": HL["ss"], "dx": -150, "dy": 150, "name": "SSTX+"},
  {"t0": t(41) + 0.08, "t1": t(46) - 0.1, "pin": 8, "col": HL["ss"], "dx": -80, "dy": 230, "name": "SSTX-"},
  {"t0": t(41) + 0.16, "t1": t(46) - 0.1, "pin": 7, "col": HL["drain"], "dx": 0, "dy": 310},
  {"t0": t(41) + 0.24, "t1": t(46) - 0.1, "pin": 6, "col": HL["ss"], "dx": 80, "dy": 230, "name": "SSRX+"},
  {"t0": t(41) + 0.32, "t1": t(46) - 0.1, "pin": 5, "col": HL["ss"], "dx": 150, "dy": 150, "name": "SSRX-"},
  {"t0": t(59), "t1": t(63) - 0.5, "pin": 7, "col": HL["drain"], "dx": 0, "dy": 200},
  {"t0": t(80) + 0.2, "t1": t(88), "at": cutPin(4, -5.7), "name": "pins 1-4", "num": "", "col": HL["usb2"], "dx": 140, "dy": 120},
  {"t0": t(81), "t1": t(88), "at": cutPin(5, -2.9), "name": "pins 5-9", "num": "", "col": HL["red"], "dx": 150, "dy": -150},
]
for p in pins:
    if "pin" in p: p["at"] = pin(p["pin"])
readouts = [
  {"t0": t(33), "t1": t(37) - 0.3, "x": 110, "y": 1080, "w": 600, "label": "USB 2.0 · TOP SPEED", "to": 480, "unit": "Mb/s", "sub": "one data pair, half duplex", "run": 0.7, "col": "#FFFFFF", "bar": 0.096},
  {"t0": t(68) + 0.1, "t1": t(77) - 0.4, "x": 110, "y": 1080, "w": 420, "label": "USB 2.0", "to": 480, "unit": "Mb/s", "run": 0.4, "col": HL["usb2"], "size": 84, "bar": 0.096},
  {"t0": t(69), "t1": t(77) - 0.4, "x": 560, "y": 1080, "w": 420, "label": "USB 3.0", "to": 5.0, "dec": 1, "final": "5", "unit": "Gb/s", "run": 0.9, "col": HL["ss"], "size": 84, "bar": 1.0, "sub": "10.4x the signalling rate"},
]
tags = [
  {"t0": t(6), "t1": t(11) - 0.3, "text": "3D model · not to scale"},
  {"t0": t(11), "t1": t(22) - 0.1, "text": "X-ray view · case and shell shown as glass"},
  {"t0": t(22), "t1": t(58), "text": "Data shown as dots · not real speed"},
  {"t0": t(63), "t1": t(77) - 0.4, "text": "Cut cable · spec colours"},
  {"t0": t(77), "t1": t(89) - 0.5, "text": "Cutaway · not to scale"},
  {"t0": t(96), "t1": t(101) - 0.4, "text": "Typeset from compliance.usb.org"},
  {"t0": t(105), "t1": t(113), "text": "A maker convention, not a USB rule"},
]
over = {"labels": labels, "pins": pins, "readouts": readouts, "tags": tags}
JP = {"setup": "usb3d", "world": "usb"}

def S(id_, wi, line, camera="join", **kw):
    s = {"id": id_, "type": "studio", "word_index": wi, "camera": camera, "line": line, "props": dict(JP), "beats": []}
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
  "s1": REFSET + ["Walnut desk", "USB 3.0 plug"], "s2": REFSET + ["USB 3.0 receptacle (contacts)"],
  "s3": REFSET + BOARDR, "s4": BOARDR + ["USB host controller (QFN)"], "s5": BOARDR + ["USB host controller (QFN)"],
  "s6": BOARDR, "s7": BOARDR + ["USB host controller (QFN)"], "s8": BOARDR + ["USB 3.0 cable cross-section", "USB 3.0 plug"],
  "s9": ["USB 3.0 cable cross-section", "Walnut desk"], "s10": ["Cutaway: USB 2.0 plug in a USB 3.0 receptacle", "USB 2.0 plug"],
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
# macro beats use the full frame height, so Spool steps out (owner 2026-12-13, "3 yes all good")
for s_ in shots:
    if s_["id"] in ("s2", "s3", "s6", "s8", "s10"): s_["mascot"] = False; s_["photo"] = True
REFS_HAND = "Hand (generic 3D model)"
for s_ in shots:
    if s_["id"] in ("s1", "s14"): s_["refs"] = s_["refs"] + [REFS_HAND]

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
       "worlds": {"usb": {"layer": {"dir": "3d", "size": [1080, 1920], "fade": [1290, 1500], "frame": FRAME}, "cam": cam, "over": over}},
       "shots": shots, "mascot": mascot}
json.dump(world3d, open(os.path.join(D, "world3d.json"), "w"), indent=1)
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
for (const s of shots.shots) if (s.props && s.props.worldDef) delete s.props.worldDef;
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot), "camera keys:", len(cam), "events:", len(ev))
