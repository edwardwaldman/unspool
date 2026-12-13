#!/usr/bin/env python3
# Writes shots.json for notes-to-lesson-in-minutes (owner reference #8: the uploaded ad's cut times, camera moves and
# intensity, rebuilt for Unspool). The picture runs on the reel clock in remotion/lib/studio/lesson.tsx at the
# reference's beat times (r8/beats.md, copied into notes.md); this file only names those beats for the timing check,
# QA stills and sound effects. Each shot starts exactly on its reference time: "at" puts it inside the word being
# spoken then, "after" in the gap after a word (pipeline/lib/timeline.mjs wordFrame).
# Run: python3 output/notes-to-lesson-in-minutes/make-shots.py   (from reel-system/)
import json, os
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))

def anchor(t):
    """word_index + at/after so that the frame lands on round(t * 30)."""
    for i, w in enumerate(W):
        if w["start"] <= t < w["end"]:
            if t - w["start"] < 1 / 60: return {"word_index": i, "word": W[i]["word"]}
            return {"word_index": i, "word": W[i]["word"], "at": round((t - w["start"]) / (w["end"] - w["start"]), 4)}
    prev = max(i for i, w in enumerate(W) if w["end"] <= t)
    return {"word_index": prev, "word": W[prev]["word"], "after": round(t - W[prev]["end"], 4)}

def shot(sid, t, line, sfx=None, beats=(), source=None):
    s = {"id": sid, "type": "studio", "camera": "join" if sid != "s0" else "none", **anchor(t), "line": line, "props": {"setup": "lesson"}}
    if sid == "s0":
        s.update({"word_index": 0, "word": W[0]["word"]})
        s.pop("at", None); s.pop("after", None)
    if sfx: s["sfx"] = sfx
    if source: s["source"] = source
    s["beats"] = [{**anchor(bt), "action": a, **({"sfx": bs} if bs else {})} for bt, a, bs in beats]
    return s

SRC = "Instagram views via Ayrshare, 13 Dec 2026"
shots = [
    shot("s0", 0.0, "burst: the Unspool mark", beats=[(0.17, "burst lands, app rises", None)]),
    shot("s1", 0.43, "the app, a reel playing", beats=[(1.3, "Maya pops", None), (1.9, "graph draws", None)]),
    shot("s2", 2.40, "whip to the desk", sfx="whoosh"),
    shot("s3", 2.93, "the test close-up, red pen, 100 -> 38", beats=[(3.4, "X marks", None), (3.86, "circle", None)]),
    shot("s4", 4.10, "whip up to the insights header", sfx="whoosh", source=SRC,
         beats=[(4.67, "counter slams in", None), (5.70, "61,653 locks, ring flash", "pop"), (6.0, "counter shrinks", None)]),
    shot("s5", 6.53, "whip back down to the test"),
    shot("s6", 6.93, "notes page slides up", sfx="whoosh", beats=[(7.45, "highlighter sweep", None)]),
    shot("s7", 8.07, "viewfinder, shutter, the photo into the composer", beats=[(8.20, "shutter flash", "pop"), (9.0, "cursor clicks", None)]),
    shot("s7b", 9.24, "Unspooling: clock + checklist", beats=[(10.0, "reels list builds", None)]),
    shot("s8", 10.45, "reels peel into a 3D arc", sfx="whoosh", beats=[(10.95, "push into reel 1", None)]),
    shot("s9", 11.47, "reel 1 playing", beats=[(12.0, "slide to the caption", None)]),
    shot("s10", 12.43, "zoom-whip into the equation", sfx="whoosh", beats=[(12.62, "terms box one by one", None)]),
    shot("s11", 13.30, "the graph draws itself", beats=[(14.05, "levels off label", None)]),
    shot("s12", 14.43, "nudge: Know someone studying this?", sfx="pop", beats=[(15.27, "tap Share", None)]),
    shot("s13", 15.37, "share sheet", beats=[(15.97, "Copied link", None)]),
    shot("s14", 16.57, "whip out, flash", sfx="whoosh"),
    shot("s15", 16.77, "the app: the quick check", beats=[(17.25, "quiz card in", None), (18.0, "tap Water", None), (18.3, "Correct, confetti", "pop")]),
    shot("s16", 18.63, "tilt, the why types", beats=[(19.4, "why typing", None), (20.2, "Up next", None)]),
    shot("s17", 20.90, "comments sheet (real comments, anonymised)", sfx="whoosh", beats=[(21.9, "pinned unspool.cc glows", None)]),
    shot("s18", 22.60, "end card unspool.cc", sfx="pop"),
]

out = {
    "fps": 30,
    "style": "rules/style-product-ad.json",
    "hold_to_s": 23.12,
    "mascot": False,
    "hook_payload_index": 1,
    "caption_keys": [1, 9, 16, 19, 23, 29, 32, 33, 40, 44, 51, 54, 56],
    "shots": shots,
}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
print("shots.json:", len(shots), "shots")

# fill frame/time/duration exactly as the shots stage does (pipeline/lib/timeline.mjs resolveShots)
import subprocess
subprocess.run(["node", "-e", """
const fs=require('fs');import('./pipeline/lib/timeline.mjs').then(({resolveShots})=>{
const d='output/notes-to-lesson-in-minutes/';const w=JSON.parse(fs.readFileSync(d+'words.json'));const f=JSON.parse(fs.readFileSync(d+'shots.json'));
const {shots,problems}=resolveShots(f,w);if(problems.length)console.log(problems);fs.writeFileSync(d+'shots.json',JSON.stringify(shots,null,1)+'\\n');console.log('resolved',shots.duration_frames,'frames');});
"""], cwd=os.path.dirname(os.path.dirname(D)), check=True)
