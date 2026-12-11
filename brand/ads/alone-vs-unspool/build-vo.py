# alone-vs-unspool voice: the one Teke take (voice-take.mp3, made once by gen-take.py), kept whole, in order, at its own speed.
# brand/ads/README.md rule 6: no word moved or dropped, no gap between words closed, no take regenerated, no tempo change.
# The only edits: 0.5 s of silence before the take, and 0.5 s more silence added inside the take's own pause between
# sentence 2 ("...by line three.") and sentence 3 ("Studying with Unspool?"), where the ad cuts from "alone" to "with Unspool".
# Then silence to the video's length. Word times are ElevenLabs' own alignment (words-take.json), shifted the same way.
#   brand/ads/tools/.venv/bin/python build-vo.py   (writes vo.wav and web/tl.js)
import json, os, subprocess
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
LEAD, CUT, GAP, DUR = 0.5, 4.28, 0.5, 25.0    # CUT: inside the silence between "three." (ends 4.08) and "Studying" (4.48)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "voice-take.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
take = np.frombuffer(raw, "<f4").copy(); c = int(CUT * SR)
seg = take[c - 441:c + 441]; assert np.abs(seg).max() < 0.02, f"not silent at the cut: {np.abs(seg).max():.3f}"
vo = np.concatenate([np.zeros(int(LEAD * SR)), take[:c], np.zeros(int(GAP * SR)), take[c:]])
voice_end = len(vo) / SR; assert voice_end < DUR - 3
vo = np.concatenate([vo, np.zeros(int(DUR * SR) - len(vo))])
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
ws = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
f = lambda x: round(LEAD + x + (GAP if x >= CUT else 0), 3)
tl = {"words": [{"text": w["text"], "start": f(w["start"]), "end": f(w["end"])} for w in ws], "voice_end": round(voice_end, 3), "dur": DUR}
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"take {len(take)/SR:.2f}s -> voice ends {voice_end:.2f}s, video {DUR}s")
print(" ".join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(tl["words"])))
