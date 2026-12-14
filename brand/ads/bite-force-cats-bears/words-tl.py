# Word times on the final timeline (web/words.json) from the take's ElevenLabs alignment and web/tl.json:
# each line's clip starts in the silence before its first word (tools/take.py), vo.py trims it to the first sound,
# then speeds it up by files_tempo; so a word lands at line.s + (word.start - first word start) / tempo (+ ~20 ms).
# Pauses trim-vo.py shortened (vo-cuts.json) are taken out; take.py's own sentence-pause cuts are not (a few ms).
import json, os
H = os.path.dirname(os.path.abspath(__file__))
cfg = json.load(open(f"{H}/lines.json")); tl = json.load(open(f"{H}/web/tl.json"))
ws = json.load(open(f"{H}/words-take.json"))["words"]; tempo = cfg.get("files_tempo", 1.12)
CUTS = json.load(open(f"{H}/vo-cuts.json")) if os.path.exists(f"{H}/vo-cuts.json") else {}
out, k = {}, 0
for L, row in zip([l for l in tl["lines"] if l["text"]], [r for r in cfg["lines"] if r[1]]):
    n = len(row[1].split()); mine = ws[k:k + n]; k += n; w0 = mine[0]["start"]
    c = CUTS.get(L["shot"], {"first_sound": 0, "cuts": []})   # silence taken out by trim-vo.py, before the tempo change
    rel = lambda w: (w["start"] - w0) - sum(d for at, d in c["cuts"] if at - c["first_sound"] < w["start"] - w0)
    out[L["shot"]] = [{"w": w["text"], "t": round(L["s"] + 0.02 + rel(w) / tempo, 3)} for w in mine]
json.dump(out, open(f"{H}/web/words.json", "w"), indent=0)
for s, v in out.items(): print(s, " ".join(f"{x['w']}@{x['t']}" for x in v))
