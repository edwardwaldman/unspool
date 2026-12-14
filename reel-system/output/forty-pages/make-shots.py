#!/usr/bin/env python3
# Writes shots.json for forty-pages (the Spool explainer ad). The picture is drawn on the reel clock by
# remotion/lib/studio/spoolad.tsx from the cue times, caption groups and scene list computed here from words.json,
# so a new voice take only needs this script re-run. Usage: python3 make-shots.py
import json, os, re
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(f"{D}/words.json"))
clean = lambda w: re.sub(r"[^\w']", "", w).lower()
def idx(ref):                                   # "forty#2" -> index of the 2nd "forty"
    w, _, n = ref.partition("#"); n = int(n or 1)
    for i, x in enumerate(W):
        if clean(x["word"]) == w.lower():
            n -= 1
            if n == 0: return i
    raise SystemExit(f"no word {ref}")
t = lambda ref: W[idx(ref)]["start"]

# lines (first word of each) and the scene look for each line: d3 = dark real-3D desk, white, green = brand forest
LINES = [("forty", "hook", "d3"), ("be", "honest", "white"), ("here's", "fix", "white"), ("snap", "snap", "green"),
         ("this", "fan", "d3"), ("each", "player", "green"), ("and#5", "quiz", "green"), ("not", "office", "white"),
         ("you#3", "night", "d3"), ("forty#2", "callback", "d3"), ("try", "cta", "green")]
CUES = {name: t(ref) for ref, name, _ in LINES}
for ref in ["tomorrow", "one", "skim", "highlight", "forget", "notes", "unspool", "reels", "quizzes", "chapter", "ten",
            "narrated", "captioned", "swipe", "quick", "know", "got", "student", "same", "report", "boss", "scroll",
            "tonight", "ten#2", "done", "bed", "first", "free", "unspool#2"]:
    CUES[ref.replace("#", "")] = t(ref)
END = round(W[-1]["end"] + 0.25, 2)
SCENES = [{"t0": 0 if i == 0 else t(ref), "kind": kind, "name": name} for i, (ref, name, kind) in enumerate(LINES)]

KEYS = {idx(r) for r in ["forty", "tomorrow", "one", "honest", "skim", "highlight", "forget", "fix", "snap", "unspool",
        "reels", "quizzes", "ten", "narrated", "captioned", "swipe", "quiz", "got", "student", "report", "scroll", "ten#2",
        "done", "free", "unspool#2"]}
# "unspool dot c c." is shown as one item, unspool.cc
show = {i: w["word"] for i, w in enumerate(W)}
u2 = idx("unspool#2"); show[u2] = "unspool.cc"
for k in range(u2 + 1, len(W)): show[k] = ""

# caption groups: 1-4 words, broken after punctuation, at 3 words, or when the group passes ~16 characters
caps, g = [], []
def flush():
    if g: caps.append(g.copy()); g.clear()
for i, w in enumerate(W):
    if not show[i]: continue
    if g and (len(g) >= 3 or sum(len(show[j]) + 1 for j in g) + len(show[i]) > 16): flush()
    g.append(i)
    if re.search(r"[.,?!]$", w["word"]) or show[i] == "unspool.cc": flush()
flush()
groups = []
for n, grp in enumerate(caps):
    keys = [j for j in grp if j in KEYS][:1]
    t1 = W[caps[n + 1][0]]["start"] if n + 1 < len(caps) else END
    groups.append({"t0": W[grp[0]]["start"], "t1": t1,
                   "words": [{"s": show[j].rstrip(",") if show[j] != "unspool.cc" else show[j], "t": W[j]["start"], "key": j in keys} for j in grp]})

POSES = [("be", "shrug"), ("skim", "point"), ("highlight", "count-2"), ("forget", "facepalm"), ("fix", "point-up"),
         ("snap", "point"), ("unspool", "wave"), ("ten", "arms-wide"), ("narrated", "point"), ("swipe", "point-up"),
         ("quiz", "count-1"), ("got", "thumbs-up"), ("student", "shrug"), ("report", "point"), ("scroll", "think"),
         ("ten#2", "count-5"), ("done", "thumbs-up"), ("try", "wave")]
mascot = [{"word_index": idx(r), "word": W[idx(r)]["word"], "pose": p} for r, p in POSES]
mascot.insert(0, {"word_index": 0, "word": W[0]["word"], "pose": "off"})

ad = {"cues": CUES, "scenes": SCENES, "caps": groups, "end": END}
shots = []
for i, (ref, name, kind) in enumerate(LINES):
    wi = 0 if i == 0 else idx(ref)
    shots.append({"id": f"s{i}", "type": "studio", "camera": "none", "word_index": wi, "word": W[wi]["word"], "line": name,
                  "frame": round(W[wi]["start"] * 30), "props": {"setup": "spoolad", "ad": ad}, "beats": []})
out = {"fps": 30, "style": "rules/style-spool-ad.json", "hook_payload_index": 0, "caption_keys": sorted(KEYS),
       "duration_frames": round(END * 30), "mascot": mascot, "shots": shots}
json.dump(out, open(f"{D}/shots.json", "w"), indent=1)
print(f"{len(groups)} caption groups, {len(mascot)} poses, {END} s, {round(END*30)} frames")

# ------------------------------------------------------------------ the real-3D desk world (remotion/lib/3d/scenes/spool-desk.js)
c = CUES
cut = lambda t, **k: {"t": t, "dur": 0.02, "fov": 30, "ap": 0, **k}
world = {
    "scene": "spool-desk", "size": [1080, 1920], "dur": END, "fps": 30, "stage": {"exposure": 1.05, "envIntensity": 0.35},
    "phone": {"pos": [178, 0, 70], "rotY": -0.35},
    "screen": "s1/0012.jpg", "screenRot": 0,
    "cards": ["s1/0000.jpg", "s1/0012.jpg", "s1/0028.jpg", "s2/0000.jpg", "s1/0040.jpg", "s2/0020.jpg", "s3/0000.jpg", "s1/0084.jpg", "s3/0020.jpg", "s1/0120.jpg"],
    "fan": {"centre": [178, 72, 10], "centre2": [10, 95, -10], "spread": 150, "yaw": 0.0},
    "cam": [
        {"t": 0, "tgt": [0, 6, 10], "az": 16, "el": 42, "dist": 560, "fov": 30, "orbit": -1.6, "dolly": 0.04, "ap": 0, "fill": 0.25},
        cut(c["fan"], tgt=[178, 92, 30], az=8, el=14, dist=560, orbit=2.0, dolly=0.04, fill=0.3),
        cut(c["night"], tgt=[178, 8, 70], az=-20, el=48, dist=420, orbit=1.0, dolly=0.05, fill=0.15),
        cut(c["callback"], tgt=[50, 80, 0], az=10, el=22, dist=760, orbit=1.5, dolly=0.03, fill=0.3),
    ],
    "ev": sorted([
        {"t": c["ten"], "name": "fan", "to": 1, "dur": 0.8},
        {"t": c["night"], "name": "fan", "to": 0, "dur": 0.01},
        {"t": c["night"], "name": "lampOff", "to": 1, "dur": 0.01},
        {"t": c["night"], "name": "glow", "to": 1, "dur": 0.3},
        {"t": c["callback"], "name": "lampOff", "to": 0, "dur": 0.01},
        {"t": c["callback"], "name": "glow", "to": 0, "dur": 0.01},
        {"t": c["ten2"], "name": "fan2", "to": 1, "dur": 0.8},
    ], key=lambda e: e["t"]),
}
json.dump(world, open(f"{D}/world3d.json", "w"), indent=1)
d3 = [(s["t0"], (SCENES[i + 1]["t0"] if i + 1 < len(SCENES) else END)) for i, s in enumerate(SCENES) if s["kind"] == "d3"]
print("3D ranges:", [(round(a, 2), round(b, 2)) for a, b in d3])
