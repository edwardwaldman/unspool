# Word times in the final voice (voice.wav) for the page's 2-5 word captions: each line's words from the one take
# (words-take*.json), with the long pauses inside a line shortened the way tools/take.py cuts them, sped up by files_tempo,
# placed at the line's start in web/tl.json (written by tools/vo.py).
#   python3 words.py <ad dir> <build dir>   -> <build dir>/web/words.json
import json, os, re, sys
AD, B = sys.argv[1], sys.argv[2]
cfg = json.load(open(os.path.join(AD, "lines.json"))); tl = json.load(open(os.path.join(B, "web", "tl.json")))
tempo, maxp = cfg.get("files_tempo", 1), 0.3
main = cfg.get("voice", "main")
spk = lambda r: r[4] if len(r) > 4 and r[4] and r[4] != main else "main"
takes = {}
for r in cfg["lines"]:
    if not r[1]: continue
    k = spk(r)
    if k not in takes: takes[k] = {"words": json.load(open(os.path.join(AD, "words-take" + ("" if k == "main" else "-" + k) + ".json")))["words"], "i": 0}
starts = {l["shot"]: l["s"] for l in tl["lines"]}
out = []
for r in cfg["lines"]:
    if not r[1]: continue
    T = takes[spk(r)]; n = len(r[1].split()); ws = T["words"][T["i"]:T["i"] + n]; T["i"] += n
    t0, shift = ws[0]["start"], 0.0
    for j, w in enumerate(ws):
        if j and re.search(r"[.!?:;]$", ws[j - 1]["text"]):
            gap = w["start"] - ws[j - 1]["end"]
            if gap > maxp + 0.08: shift += gap - maxp
        out.append({"line": r[0], "w": w["text"], "t": round(starts[r[0]] + 0.02 + (w["start"] - t0 - shift) / tempo, 3), "e": round(starts[r[0]] + 0.02 + (w["end"] - t0 - shift) / tempo, 3)})
json.dump({"dur": tl["dur"], "words": out}, open(os.path.join(B, "web", "words.json"), "w"))
print(len(out), "words; last", out[-1])
