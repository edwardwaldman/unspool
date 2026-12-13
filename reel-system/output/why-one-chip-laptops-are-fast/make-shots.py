#!/usr/bin/env python3
# Writes shots.json for why-one-chip-laptops-are-fast (studio rebuild, owner 2026-12-13: photoreal products from
# references, a new setup or camera move every 2-3 s, the school metaphor drawn literally, bigger heroes, black).
# Run: python3 output/why-one-chip-laptops-are-fast/make-shots.py   (from reel-system/). Word indices: words.json.
import json, os
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))
old = json.load(open(os.path.join(D, "shots.json")))

def b(i, action, **kw):
    return {"word_index": i, "word": W[i]["word"], "action": action, **kw}

# round 11 (owner: "look how it highlights a component"): one colour per part, the same in the caption box, the
# part's lit cells, its glow, its circuit traces, the hand-off trace and the callout ring (iso.tsx HL)
HL = {"cpu": "#A874FF", "gpu": "#7BDC4E", "ram": "#FFB238", "shared": "#C8F23C"}
MAC = {"kind": "mac", "fx": -430, "fy": 0, "rz": 12, "bx": 265, "label": "16 GB", "finish": 44, "win": True,
       "chip": "Apple M5", "chipSub": "one chip · 16 GB shared", "chipLogo": "apple", "chipColor": HL["shared"]}
PC = {"kind": "pc", "fx": 450, "fy": -40, "rz": 12, "bx": 790, "label": "32 GB", "finish": 123, "win": False,
      "chip": "RTX 5060 Laptop", "chipSub": "graphics card · own 8 GB", "chipLogo": "nvidia", "chipColor": HL["gpu"]}
RACE_SRC = "Not a benchmark"
PKG_SRC = "Apple M5 specs"
# round 9 (owner "look at it again"): real 3D (laptops at 3/4 with thickness, boards and the package at an isometric
# tilt with raised chips), the metaphor built on the real object, a camera move or new angle at least every 2 s, no
# small tag labels, sources only on frames with logos or numbers. Board points: lib/studio/iso.tsx BOARD.
RACE = {"setup": "race3d", "rx": 62, "rz": 0, "spin": 0.03, "cy": 1010, "persp": 2600, "badgeY": 560}
def race(mode, laps, view, **kw):
    return {**RACE, "mode": mode, "laptops": laps, "view": view, **kw}
BD = {"setup": "board3d", "persp": 2000, "cy": 900}
CPU, GPU, RAMP, LANE, WHOLE = [417, 736], [640, 735], [875, 900], [528, 838], [540, 860]

def cam(p, s): return f"cam:{p[0]},{p[1]},{s}"

# ---- round 10 (owner: "look how they zoom in on the graphics and the detail"): ONE continuous camera through ONE world
# (remotion/lib/studio/journey.tsx), 3-4 zoom levels deep, every move eased so it lands on its caption word, a slow
# drift between landings, detail that builds in as the camera arrives, the parts turning into the metaphor in place.
def t(i): return round(W[i]["start"], 3)
MACX, MACY = -560, 900
PKGC = [-560, 780]                      # the M5 package in the Mac (journey M5)
LPDDR = [-609.3, 780]                   # its left LPDDR5X package
DRAM = [850.2, 886.3]                   # the DRAM package on the PC's SO-DIMM the camera lands on
WIDE = dict(fx=-10, fy=800, s=0.47, rx=60, rz=10, drift=0.015, spin=0.4)
def K(at, dur=None, **p):
    k = {"t": round(at, 3), **p}
    if dur: k["dur"] = dur
    return k
keys = [
  K(0, **WIDE),
  K(t(11), 0.9, fx=MACX, fy=880, s=0.95, rx=55, rz=6, spin=0.3),                       # "laptop?": the Mac, opening
  K(t(12), 0.8, fx=PKGC[0], fy=PKGC[1], s=6.0, rx=48, rz=-8),                          # "One": the M5 package
  K(t(14), 0.6, fx=LPDDR[0], fy=LPDDR[1] + 2, s=20, rx=40, rz=-4, spin=0.3),           # "16-gig": one memory chip, macro
  K(t(18), 1.15, hop=4, fx=540, fy=905, s=1.0, rx=50, rz=-14),                         # "PC:": over to the PC, deck off
  K(t(21), 1.0, fx=420, fy=724, s=7.0, rx=50, rz=-24),                                 # "processor": lights up as we push in
  K(t(23), 0.8, fx=422, fy=716, s=7.6, rx=44, rz=-34),                                 # "thinker": still pushing in
  K(t(26), 0.9, fx=640, fy=740, s=6.0, rx=48, rz=-18),                                 # "graphics"
  K(t(32), 0.9, fx=660, fy=720, s=4.4, rx=42, rz=6),                                   # "locker": the lockers rise
  K(t(35), 1.0, fx=875, fy=900, s=4.2, rx=50, rz=-10),                                 # "RAM"
  K(t(38), 0.8, fx=875, fy=896, s=3.8, rx=42, rz=14),                                  # "library": shelves rise
  K(t(42), 0.9, fx=640, fy=800, s=1.9, rx=52, rz=-16),                                 # "data": the three together
  K(t(48), 1.1, fx=470, fy=838, s=5.2, rx=76, rz=-90, reach=230, spin=0.0, drift=0.01),# "hallway": ground level on the lane
  K(t(53), 1.2, fx=600, fy=838, s=5.6, rx=76, rz=-90, reach=230, spin=0.0, drift=0.01),# "tops": along the lane
  K(t(56), 1.0, fx=DRAM[0], fy=DRAM[1], s=21, rx=38, rz=-10, spin=0.3),                # "copy": one DRAM package, macro
  K(t(63), 1.2, hop=6, fx=PKGC[0], fy=PKGC[1], s=6.3, rx=50, rz=12, spin=-0.4),        # "three": over to the M5
  K(t(69), 0.9, fx=PKGC[0], fy=PKGC[1], s=7.2, rx=14, rz=0, spin=0.5),                 # "library": the table from above
  K(t(73), 0.7, fx=PKGC[0], fy=PKGC[1], s=8.4, rx=18, rz=6, spin=0.5),                 # "same"
  K(t(79), 1.0, fx=-10, fy=800, s=0.5, rx=60, rz=10, spin=0.3),                        # "that": all the way back out
  K(t(80) + 0.6, 0.7, fx=70, fy=805, s=0.52, rx=60, rz=13, spin=0.3),                # "graphics": toward the PC
  K(t(84) + 0.05, 0.7, fx=90, fy=815, s=0.535, rx=58, rz=16, spin=0.3),                # "faster"
]
def E(at, name, to, dur=0.5): return {"t": round(at, 3), "name": name, "to": to, "dur": dur}
ev = [
  E(t(10), "macLidOff", 1, 0.6), E(t(10) + 0.15, "macDeck", 1, 0.8),
  E(t(13), "shared", 1, 0.4), E(t(14) - 0.2, "pmacro", 1, 0.6), E(t(15), "pmacro", 0, 0.4), E(t(15), "ring", 0, 0.1),
  E(t(16), "pcLidOff", 1, 0.6), E(t(16) + 0.2, "pcDeck", 1, 0.9),
  # each part: stands up grey before its word, its cells light bottom-to-top on the word (0.45 s) with its glow and
  # circuit traces, then recedes to a dim glow; a trace in the NEXT part's colour leads the camera to it
  E(t(18) + 0.15, "hoCpu", 1, 0.9), E(t(21), "hoCpu", 2, 0.5), E(t(19), "tower", 1, 0.8),
  E(t(21), "cpu", 1, 0.2), E(t(21), "cpuLit", 1, 0.45), E(t(24), "cpu", 0.3, 0.5),
  E(t(24) - 0.45, "hoGpu", 1, 0.9), E(t(26) + 0.1, "hoGpu", 2, 0.5), E(t(24), "gpuRise", 1, 0.7),
  E(t(26), "gpu", 1, 0.2), E(t(26), "gpuLit", 1, 0.45), E(t(31), "lockers", 1, 0.8), E(t(33), "gpu", 0.3, 0.5),
  E(t(33) - 0.5, "hoRam", 1, 0.9), E(t(35) + 0.1, "hoRam", 2, 0.5), E(t(33), "ramRise", 1, 0.6),
  E(t(35), "ram", 1, 0.2), E(t(35), "ramLit", 1, 0.45), E(t(37), "shelves", 1, 0.8),
  E(t(41), "cpu", 0.6, 0.4), E(t(41), "gpu", 0.6, 0.4), E(t(41), "ram", 0.6, 0.4), E(t(44), "copy", 1, 0.3),
  E(t(45), "copy", 0, 0.3), E(t(45), "hall", 1, 0.9), E(t(45), "travel", 1, 3.2), E(t(47), "narrow", 1, 0.4),
  E(t(54), "shelves", 0, 0.7), E(t(54), "ramRise", 0, 0.7), E(t(54), "macro", 1, 0.9), E(t(57), "heat", 1, 0.5),
  E(t(61), "cpu", 0, 0.3), E(t(61), "gpu", 0, 0.3), E(t(61), "ram", 0, 0.3),
  E(t(61), "cpuLit", 0, 0.3), E(t(61), "gpuLit", 0, 0.3), E(t(61), "ramLit", 0, 0.3), E(t(61), "gpuRise", 0, 0.3),
  E(t(62), "die", 1, 0.6), E(t(64), "hiCpu", 1, 0.1), E(t(65), "hiCpu", 0, 0.05), E(t(65), "hiGpu", 1, 0.1), E(t(66), "hiGpu", 0, 0.05), E(t(66), "hiMem", 1, 0.1),
  E(t(67), "hiMem", 0, 0.2), E(t(67), "table", 1, 0.6), E(t(68), "ring", 1, 0.6), E(t(71), "read", 1, 0.4), E(t(75), "gone", 1, 0.6),
  E(t(77), "macDeck", 0, 0.8), E(t(77), "pcDeck", 0, 0.8), E(t(78), "macLidOff", 0, 0.6), E(t(78), "pcLidOff", 0, 0.6),
]
ev.sort(key=lambda e: e["t"])
def LB(a, b, name, model, role, at, tm=None, tr=None, col=None, side=-1):
    d = {"t0": round(a, 3), "t1": round(b, 3), "name": name, "model": model, "role": role, "at": at, "side": side}
    if tm is not None: d["tm"] = round(tm, 3)
    if tr is not None: d["tr"] = round(tr, 3)
    if col: d["col"] = col
    return d
# part callouts (round 11): PART TYPE / real model / metaphor role, each line on the word that says it. Models from
# research.md: Apple M5 (10-core CPU, 10-core GPU, 16 GB unified memory), Core Ultra 7 255HX + RTX 5060 Laptop GPU +
# 32 GB DDR5 (a real RTX 5060 laptop configuration, Notebookcheck's Legion 7 16IAX10 review)
labels = [
  LB(t(12) + 0.1, t(14) - 0.3, "APPLE M5", "10-core CPU \u00b7 10-core GPU", "one shared pool", [PKGC[0] - 74, PKGC[1] - 34, 4], tm=t(12) + 0.35, tr=t(13), col=HL["shared"]),
  LB(t(14) + 0.1, t(18) - 1.25, "LPDDR5X", "16 GB unified memory", "the shared pool", [LPDDR[0] - 18, LPDDR[1] - 24, 6], tm=t(14) + 0.35, tr=t(15), col=HL["shared"]),
  LB(t(21), t(26) - 0.95, "PROCESSOR", "Core Ultra 7 255HX", "the thinker", [400, 724, 60], tm=t(21) + 0.35, tr=t(23), col=HL["cpu"]),
  LB(t(26), t(35) - 1.05, "GRAPHICS CARD", "RTX 5060 Laptop GPU", "its own small locker", [612, 712, 46], tm=t(27), tr=t(32), col=HL["gpu"]),
  LB(t(35), t(42) - 0.95, "RAM", "DDR5 SO-DIMM \u00b7 32 GB", "the main library", [790, 866, 30], tm=t(35) + 0.35, tr=t(38), col=HL["ram"]),
  LB(t(48), t(54) - 0.3, "PCIe 5.0 x16", "64 GB/s each way", "the hallway", [520, 812, 50], tm=t(48) + 0.3, tr=t(48) + 0.55),
  LB(t(56), t(59) - 0.3, "DDR5 DRAM", "16 Gb die \u00b7 BGA balls", "every copy burns energy", [829, 862, 9], tm=t(56) + 0.3, tr=t(57), col=HL["ram"]),
  LB(t(63), t(67) - 0.2, "APPLE M5", "CPU \u00b7 GPU \u00b7 memory", "side by side", [PKGC[0] - 74, PKGC[1] - 34, 4], tm=t(63) + 0.35, tr=t(64), col=HL["shared"]),
]
LAPS = {"go": t(1), "barsAt": t(78),
  "mac": {**MAC, "chipSub": "one chip · 16 GB shared"}, "pc": PC,
  "macBars": {**MAC, "win": False, "value": 153, "max": 400, "screenSub": "Apple M5 · shared memory", "barLabel": "shared pool"},
  "pcBars": {**PC, "win": True, "value": 384, "max": 400, "screenSub": "RTX 5060 Laptop · own memory", "barLabel": "own locker"}}
J = {"keys": keys, "ev": ev, "labels": labels, "laptops": LAPS}
JP = {"setup": "journey", "journey": J, "cy": 900}

shots = [
  {"id": "s1", "type": "studio", "word_index": 0, "key": True, "camera": "punch", "line": W[0]["word"] + " ... one?",
   "source": RACE_SRC, "props": JP, "beats": [b(1, "go"), b(3, "land"), b(5, "win", sfx="pop"), b(7, "land")]},
  {"id": "s2", "type": "studio", "word_index": 9, "camera": "join", "line": "The one-chip laptop? One shared 16-gig pool.",
   "source": PKG_SRC, "props": JP,
   "overlays": [{"type": "spec", "value": "16", "unit": "GB", "sub": "> one shared pool (M5)", "x": 110, "y": 1180, "count": False, "fixed": True}],
   "beats": [b(11, "land"), b(12, "land"), b(14, "show:0", sfx="pop"), b(15, "land")]},
  {"id": "s3", "type": "studio", "word_index": 16, "camera": "join", "sfx": "whoosh", "line": "Inside the PC: one, the processor,", "props": JP, "beats": []},
  {"id": "s4", "type": "studio", "word_index": 22, "camera": "join", "line": "the thinker.", "props": JP, "beats": []},
  {"id": "s5", "type": "studio", "word_index": 24, "camera": "join", "line": "Two, the graphics card, with its own small locker.",
   "source": "NVIDIA specs", "props": JP,
   "overlays": [{"type": "spec", "value": "8", "unit": "GB", "sub": "> its own memory: a locker", "x": 110, "y": 1180, "count": False, "fixed": True}],
   "beats": [b(32, "show:0", sfx="pop")]},
  {"id": "s6", "type": "studio", "word_index": 33, "camera": "join", "line": "Three, the RAM, the main library.", "props": JP, "beats": []},
  {"id": "s7", "type": "studio", "word_index": 39, "camera": "join", "line": "To work together, data gets photocopied", "props": JP, "beats": []},
  {"id": "s8", "type": "studio", "word_index": 45, "camera": "join", "sfx": "whoosh", "line": "down one narrow hallway. 64 gigs a second, tops.",
   "sources": [{"word_index": 49, "source": "PCI-SIG"}], "props": JP,
   "overlays": [{"type": "spec", "value": "64", "unit": "GB/s", "sub": "> PCIe 5.0 x16, each way, at best", "x": 110, "y": 1180, "count": False, "fixed": True}],
   "beats": [b(47, "land"), b(48, "land"), b(49, "show:0", sfx="pop"), b(52, "land"), b(53, "land")]},
  {"id": "s9", "type": "studio", "word_index": 54, "camera": "join", "line": "And every copy burns energy.",
   "source": "Horowitz, 2014", "props": JP,
   "overlays": [{"type": "spec", "value": "640", "unit": "pJ", "sub": "> fetch 32 bits; a multiply: 3.7", "x": 110, "y": 1180, "count": False, "color": "loss", "fixed": True}],
   "beats": [b(57, "show:0")]},
  {"id": "s10", "type": "studio", "word_index": 59, "camera": "join", "sfx": "whoosh", "line": "One chip packs all three side by side.", "props": JP, "beats": []},
  {"id": "s11", "type": "studio", "word_index": 67, "camera": "join", "line": "One shared library. Both read the same page, no copies.", "props": JP,
   "overlays": [{"type": "verdict", "kind": "check", "x": 540, "y": 520, "fixed": True}],
   "beats": [b(75, "show:0", sfx="pop")]},
  {"id": "s12", "type": "studio", "word_index": 77, "key": True, "camera": "join", "sfx": "whoosh", "line": "The catch: that graphics locker is still faster.",
   "source": "NVIDIA, Apple", "props": JP, "beats": [b(78, "land"), b(79, "land"), b(82, "land"), b(84, "land")]},
]
# every element each shot shows -> its "## <element>" section in refs.md (the timing check refuses a missing one)
LAP = ["MacBook Pro 14 (Apple M5 laptop)", "Gaming laptop (RTX 5060 Laptop)", "Laptop screen app UI", "Chip badge tile", "Apple logo", "NVIDIA logo"]
PCX = ["Gaming laptop interior", "Laptop fans and heat pipes", "Processor (bare die on the laptop board)", "Graphics chip and its GDDR memory", "RAM stick (DDR5 SO-DIMM)", "PCIe lanes", "M.2 SSD and battery"]
MACIN = ["MacBook Pro logic board (inside the Mac)", "Apple M-series package", "Isometric 3D product view", "BGA solder balls", "Apple logo"]
MAC_REF = "Macro: DRAM package surface, BGA balls and 0402 parts"
TOWER = "Processor tower (the thinker's study)"
REFS = {
  "s1": LAP, "s12": LAP + MACIN[:2] + PCX[:1], "s14": LAP,
  "s2": LAP[:1] + MACIN + [MAC_REF],
  "s3": LAP[1:2] + PCX + ["Isometric 3D product view"], "s4": PCX[:3] + [TOWER, "Desk lamp"], "s5": PCX + ["Locker", TOWER],
  "s6": PCX + ["Library bookshelves", "Locker", TOWER, "Spool (house mascot)"],
  "s7": PCX + ["Photocopy stack", "Library bookshelves", "Locker", TOWER], "s8": PCX + ["School hallway", "Locker", "Photocopy stack", "Stopwatch", "Library bookshelves", TOWER],
  "s9": ["RAM stick (DDR5 SO-DIMM)", MAC_REF, "Isometric 3D product view", "Library bookshelves"],
  "s10": LAP[:2] + MACIN + PCX[:1] + ["Die (core blocks)", "Library bookshelves", "Locker", TOWER],
  "s11": MACIN + ["Library reading table and banker's lamps", "Photocopy stack"],
  "s13": ["Phone (Unspool CTA)", "Spool (house mascot)"],
}
for s_ in shots: s_["refs"] = REFS[s_["id"]]
cta = [s for s in old["shots"] if s["type"] == "unspool"][0]
cta = {k: v for k, v in cta.items() if k not in ("frame", "time")}
cta["id"] = "s13"
cta["refs"] = REFS["s13"]
# no effect in the brand shot: the answer-tap click read as a beep cutting off "quizzes." (owner 2026-12-13)
cta["beats"] = [{k: v for k, v in x.items() if k not in ("frame", "time", "sfx")} for x in cta["beats"]]
# round 9: no blank phone during "turns your notes into reels": notes on "Unspool", the reel plays from "your"
for x in cta["beats"]:
    if x["action"] == "ui:1": x.update(word_index=85, word=W[85]["word"])
    if x["action"] == "ui:2": x.update(word_index=87, word=W[87]["word"])
# owner 2026-12-13 "There's pause after quizzes": the held pause is gone, so nothing plays in silence; the quiz card
# arrives on "then" and the answer is tapped late in "quizzes." (the two answer beats used to sit in the hold)
cta["beats"] = [x for x in cta["beats"] if x["action"] != "ui:4"]
for x in cta["beats"]:
    if x["action"] == "ui:3": x.update(word_index=91, word=W[91]["word"])
cta["beats"].append({"word_index": 92, "word": W[92]["word"], "action": "ui:4", "at": 0.7})
cta["beats"].sort(key=lambda x: x["word_index"])
cta["props"]["phone"]["reel"].update(art="board", caption="One chip, no copies")
shots.append(cta)
for s_ in shots:
    if s_.get("source", 1) is None: del s_["source"]
shots.append({"id": "s14", "type": "studio", "word_index": 93, "camera": "dolly-out", "sfx": "whoosh", "line": "So, back to that PC...",
              "source": RACE_SRC, "props": race("idle", [MAC, PC], [60, -175, 0.6], spin=-0.03, push=0),
              "refs": LAP, "beats": [b(94, "cam:30,-172,0.58"), b(96, "cam:10,-170,0.56")]})

def m(i, pose, **kw):
    return {"word_index": i, "word": W[i]["word"], "pose": pose, **kw}
# one gesture per line (round 9: "match its pose to each line"), eyes on the object, not the camera
mascot = [m(0, "off"), m(9, "open-palm"), m(13, "arms-wide"), m(16, "point"), m(19, "count-1"), m(21, "point-up"), m(23, "think"),
          m(24, "count-2"), m(26, "point"), m(31, "point-up"), m(33, "count-3"), m(35, "hold", prop="ram"), m(38, "open-palm"),
          m(40, "hands-together"), m(44, "hold", prop="papers"), m(47, "stop"), m(49, "hold", prop="stopwatch"), m(57, "facepalm"),
          m(59, "point-up"), m(62, "count-3"), m(64, "hands-together"), m(67, "arms-wide"), m(70, "point"), m(75, "stop"),
          m(77, "open-palm"), m(80, "lean"), m(85, "wave"), m(93, "point"), m(97, "off")]

out = {"fps": 30, "style": "rules/style-studio-black.json", "hook_payload_index": 3, "caption_keys": old["caption_keys"],
       "caption_colors": {"14": HL["shared"], "21": HL["cpu"], "26": HL["gpu"], "32": HL["gpu"], "35": HL["ram"], "38": HL["ram"],
                          "60": HL["shared"], "68": HL["shared"], "84": HL["gpu"]},
       "shots": shots, "mascot": mascot}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
import subprocess
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot))
