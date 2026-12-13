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

MAC = {"kind": "mac", "x": 280, "y": 1120, "scale": 0.44, "label": "16 GB", "finish": 44, "win": True,
       "chip": "Apple M5", "chipSub": "one chip · 16 GB shared", "chipLogo": "apple", "chipColor": "#F5B942"}
PC = {"kind": "pc", "x": 795, "y": 1110, "scale": 0.44, "label": "32 GB", "finish": 123, "win": False,
      "chip": "RTX 5060 Laptop", "chipSub": "graphics card · own 8 GB", "chipLogo": "nvidia", "chipColor": "#A78BFA"}
RACE_SRC = "Not a benchmark · MacBook photo: Oops4321, CC BY-SA 4.0"
PC_SRC = "Photo: PantheraLeo1359531, CC BY 4.0"
PKG_SRC = "Apple M5 specs · Photo: Apple M1 Pro package, Henriok, CC0"

# world points (lib/studio/world.tsx): PC photo parts, package die blocks, the shared table
CPU, RAMP, GPU = [535, 755], [808, 833], [548, 1196]
DIE_CPU, DIE_GPU, MEM_R = [467, 755], [540, 921], [848, 840]

shots = [
  {"id": "s1", "type": "studio", "word_index": 0, "key": True, "camera": "punch", "line": W[0]["word"] + " ... one?",
   "source": RACE_SRC, "props": {"setup": "race", "mode": "race", "laptops": [MAC, PC]},
   "beats": [b(1, "go"), b(5, "win", sfx="pop"), b(7, "cam:540,930,1.04")]},
  {"id": "s2", "type": "studio", "word_index": 9, "camera": "dolly-in", "sfx": "whoosh", "line": "The one-chip laptop? One shared 16-gig pool.",
   "source": PKG_SRC, "props": {"setup": "pkg", "intro": True, "params": {"inside": 0}},
   "overlays": [
     {"type": "pill", "text": "One chip + its memory", "x": 540, "y": 560, "anchor": [540, 760], "fixed": True},
     {"type": "spec", "value": "16", "unit": "GB", "sub": "> one shared pool (M5)", "x": 110, "y": 1150, "count": False, "fixed": True}],
   "beats": [b(10, "set:inside:1:22"), b(12, "show:0"), b(13, "set:shared:1:10"), b(14, "show:1", sfx="pop"), b(15, "cam:540,860,1.12")]},
  {"id": "s3", "type": "studio", "word_index": 16, "camera": "pan-left", "sfx": "whoosh", "line": "Inside the PC: one, the processor,",
   "source": PC_SRC, "props": {"setup": "pc"},
   "overlays": [{"type": "pill", "text": "Processor", "index": 1, "x": 300, "y": 600, "anchor": CPU, "fixed": True}],
   "beats": [b(18, "cam:540,900,1.08"), b(19, "cam:520,800,1.4"), b(19, "set:cpu:1:8"), b(21, "show:0")]},
  {"id": "s4", "type": "studio", "word_index": 23, "camera": "dolly-in", "sfx": "whoosh", "line": "the thinker.",
   "source": "Drawn from reference photos (refs.md)", "props": {"setup": "desk", "view": [540, 980, 1.0]},
   "overlays": [{"type": "pill", "text": "The thinker", "x": 540, "y": 600, "anchor": [560, 980], "fixed": True}],
   "beats": [b(23, "cam:560,1010,1.12")]},
  {"id": "s5", "type": "studio", "word_index": 24, "camera": "dolly-out", "sfx": "whoosh", "line": "Two, the graphics card, with its own small locker.",
   "source": PC_SRC, "props": {"setup": "pc"},
   "overlays": [
     {"type": "pill", "text": "Graphics card", "index": 2, "x": 600, "y": 1420, "anchor": GPU, "fixed": True},
     {"type": "spec", "value": "8", "unit": "GB", "sub": "> its own memory: a locker", "x": 110, "y": 560, "count": False, "fixed": True}],
   "beats": [b(24, "cam:560,1000,1.2"), b(27, "set:gpu:1:8"), b(27, "show:0"), b(32, "set:vram:1:24", sfx="pop"), b(32, "show:1")]},
  {"id": "s6", "type": "studio", "word_index": 33, "camera": "pan-right", "sfx": "whoosh", "line": "Three, the RAM,",
   "source": PC_SRC, "props": {"setup": "pc", "view": [700, 900, 1.15]},
   "overlays": [{"type": "pill", "text": "RAM", "index": 3, "x": 560, "y": 1400, "anchor": RAMP, "fixed": True}],
   "beats": [b(33, "cam:800,850,1.45"), b(35, "set:ram:1:8"), b(35, "show:0")]},
  {"id": "s7", "type": "studio", "word_index": 38, "camera": "dolly-in", "sfx": "whoosh", "line": "the main library.",
   "source": "Drawn from reference photos (refs.md)", "props": {"setup": "library", "view": [540, 960, 1.0]},
   "overlays": [{"type": "pill", "text": "The main library", "x": 540, "y": 1420, "anchor": None, "fixed": True}],
   "beats": [b(38, "cam:540,960,1.08")]},
  {"id": "s8", "type": "studio", "word_index": 39, "camera": "dolly-in", "sfx": "whoosh", "line": "To work together ... 64 gigs a second, tops.",
   "sources": [{"word_index": 39, "source": "NVIDIA CUDA guide"}, {"word_index": 49, "source": "PCI-SIG"}],
   "props": {"setup": "hallway", "params": {"copy": 0, "travel": 0}},
   "overlays": [
     {"type": "pill", "text": "The hallway · PCIe", "x": 540, "y": 1400, "anchor": None, "fixed": True},
     {"type": "spec", "value": "64", "unit": "GB/s", "sub": "> PCIe 5.0 x16, each way, at best", "x": 110, "y": 560, "count": False, "fixed": True}],
   "beats": [b(41, "set:travel:1:30"), b(44, "set:copy:1:10"), b(46, "set:travel:3:40"), b(47, "set:narrow:1:14"), b(47, "show:0"),
             b(49, "show:1", sfx="pop"), b(49, "hide:0"), b(52, "set:travel:6:45"), b(53, "cam:540,920,1.15")]},
  {"id": "s9", "type": "studio", "word_index": 54, "camera": "dolly-in", "sfx": "whoosh", "line": "And every copy burns energy.",
   "source": "Horowitz, 2014 · Photo: ITEagle Europe, CC BY-SA 4.0", "props": {"setup": "macro", "view": [540, 1000, 1.0]},
   "overlays": [{"type": "spec", "value": "640", "unit": "pJ", "sub": "> fetch 32 bits; a multiply: 3.7", "x": 110, "y": 560, "count": False, "color": "loss", "fixed": True}],
   "beats": [b(56, "set:heat:1:14"), b(57, "show:0"), b(58, "cam:400,1050,1.3")]},
  {"id": "s10", "type": "studio", "word_index": 59, "camera": "dolly-out", "sfx": "whoosh", "line": "One chip packs all three side by side.",
   "source": "Apple M1 · Arm · Photo: Apple M1 Pro, Henriok, CC0", "props": {"setup": "pkg", "thumbs": True, "params": {"merge": 0, "die": 0}},
   "overlays": [
     {"type": "pill", "text": "Processor", "x": 320, "y": 600, "anchor": DIE_CPU, "fixed": True},
     {"type": "pill", "text": "Graphics", "x": 560, "y": 1380, "anchor": DIE_GPU, "fixed": True},
     {"type": "pill", "text": "Memory", "x": 800, "y": 600, "anchor": MEM_R, "fixed": True}],
   "beats": [b(61, "set:merge:1:26", sfx="whoosh"), b(63, "set:die:1:18"), b(63, "cam:540,840,1.15"),
             b(64, "set:hiCpu:1:6"), b(64, "show:0"), b(65, "set:hiGpu:1:6"), b(65, "show:1"), b(66, "set:hiMem:1:6"), b(66, "show:2")]},
  {"id": "s11", "type": "studio", "word_index": 67, "camera": "dolly-in", "sfx": "whoosh", "line": "One shared library. Both read the same page, no copies.",
   "source": "Apple M1 release", "props": {"setup": "table", "params": {"read": 0, "gone": 0}},
   "overlays": [
     {"type": "pill", "text": "One shared memory", "x": 540, "y": 640, "anchor": [540, 1150], "fixed": True},
     {"type": "pill", "text": "Processor", "x": 250, "y": 760, "anchor": [270, 1010], "fixed": True},
     {"type": "pill", "text": "Graphics", "x": 830, "y": 760, "anchor": [810, 1010], "fixed": True},
     {"type": "verdict", "kind": "check", "x": 540, "y": 960, "fixed": True}],
   "beats": [b(68, "show:0"), b(70, "hide:0"), b(70, "set:read:1:12"), b(70, "show:1"), b(70, "show:2"), b(73, "show:3", sfx="pop"),
             b(75, "set:gone:1:16"), b(76, "cam:540,1080,1.12")]},
  {"id": "s12", "type": "studio", "word_index": 77, "key": True, "camera": "punch", "sfx": "whoosh", "line": "The catch: that graphics locker is still faster.",
   "source": "NVIDIA RTX 5060 Laptop specs · Apple M5 specs",
   "props": {"setup": "race", "mode": "bars", "laptops": [
     {**MAC, "win": False, "value": 153, "max": 400, "screenSub": "Apple M5 · shared memory", "barLabel": "shared pool"},
     {**PC, "win": True, "value": 384, "max": 400, "screenSub": "RTX 5060 Laptop · own memory", "barLabel": "own locker"}]},
   "beats": [b(80, "cam:540,940,1.06"), b(83, "cam:560,960,1.0")]},
]
# every element each shot shows -> its "## <element>" section in refs.md (the timing check refuses a missing one)
LAP = ["MacBook Pro 14 (Apple M5 laptop)", "Gaming laptop (RTX 5060 Laptop)", "Laptop screen app UI", "Chip badge tile", "Apple logo", "NVIDIA logo"]
PCX = ["PC interior and motherboard", "Processor (CPU and cooler)", "Graphics card", "RAM stick (DDR5 module)", "PCIe slot"]
REFS = {
  "s1": LAP, "s12": LAP, "s14": LAP,
  "s2": ["MacBook Pro 14 (Apple M5 laptop)", "Apple M-series package", "Apple logo"],
  "s3": PCX, "s5": PCX + ["Locker", "Graphics memory chips (GDDR)"], "s6": PCX + ["Spool (house mascot)"],
  "s4": ["Classroom desk and chalkboard", "Desk lamp", "Processor chip on the desk"],
  "s7": ["Library bookshelves", "RAM stick (DDR5 module)"],
  "s8": ["School hallway", "Locker", "Photocopy stack", "Stopwatch"],
  "s9": ["RAM stick (DDR5 module)"],
  "s10": ["Apple M-series package", "Die (core blocks)", "BGA solder balls", "PC interior and motherboard", "Processor chip on the desk"],
  "s11": ["Library reading table and banker's lamps", "Library bookshelves", "Open book", "Photocopy stack"],
  "s13": ["Phone (Unspool CTA)", "Spool (house mascot)"],
}
for s_ in shots: s_["refs"] = REFS[s_["id"]]
cta = [s for s in old["shots"] if s["type"] == "unspool"][0]
cta = {k: v for k, v in cta.items() if k not in ("frame", "time")}
cta["id"] = "s13"
cta["refs"] = REFS["s13"]
cta["beats"] = [{k: v for k, v in x.items() if k not in ("frame", "time")} for x in cta["beats"]]
shots.append(cta)
shots.append({"id": "s14", "type": "studio", "word_index": 93, "camera": "dolly-out", "sfx": "whoosh", "line": "So, back to that PC...",
              "source": RACE_SRC, "props": {"setup": "race", "mode": "idle", "laptops": [MAC, PC]},
              "refs": LAP, "beats": [b(94, "cam:600,930,1.06"), b(97, "cam:540,960,1.0")]})

def m(i, pose, **kw):
    return {"word_index": i, "word": W[i]["word"], "pose": pose, **kw}
mascot = [m(0, "off"), m(9, "point-right"), m(13, "thumbs-up"), m(16, "point"), m(19, "count-1"), m(23, "think"),
          m(24, "count-2"), m(32, "point-up"), m(33, "count-3"), m(35, "hold", prop="ram"), m(39, "point"),
          m(44, "hold", prop="papers"), m(47, "stop"), m(52, "hold", prop="stopwatch"), m(58, "facepalm"),
          m(61, "hands-together"), m(64, "hold", prop="chip"), m(68, "thumbs-up"), m(70, "point"), m(75, "stop"),
          m(78, "shrug"), m(85, "wave"), m(93, "point"), m(97, "off")]

out = {"fps": 30, "style": "rules/style-studio-black.json", "hook_payload_index": 3, "caption_keys": old["caption_keys"],
       "shots": shots, "mascot": mascot}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
import subprocess
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot))
