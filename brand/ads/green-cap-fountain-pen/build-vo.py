# Voice: the one Teke take (voice-take.mp3, made once by gen-take.py), kept in order (brand/ads/README.md rule 6): no word
# moved or dropped, no gap between words closed, no take regenerated. Only edits: an optional shortening of the silence
# between the two sentences (vo-config "cut": [start, end] in take seconds, inside that silence), a lead-in of silence and the
# whole take sped up with rubberband (pitch and formants kept, at most 1.15x), padded with silence to the loop.
# Word times: the ElevenLabs alignment returned with the take (words-take.json), shifted by the cut; final = LEAD + t / TEMPO.
# "Unspool" is placed on the 0 ms frame: LEAD = WIN / 30 - t(Unspool) / TEMPO.
#   brand/ads/tools/.venv/bin/python build-vo.py   (writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
CFG = json.load(open(os.path.join(HERE, "vo-config.json"))); TEMPO, LEAD, LOOP, CUT = CFG["tempo"], CFG["lead"], CFG["loop"], CFG.get("cut")
assert TEMPO <= 1.15
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "voice-take.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
take = np.frombuffer(raw, "<f4").copy()
ws = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
shift = lambda x: x
CUTS = CFG.get("cuts") or ([CUT] if CUT else [])   # each cut sits inside the silence between two sentences
rms = lambda seg: np.sqrt(np.mean(seg[:len(seg) // 441 * 441].reshape(-1, 441) ** 2, axis=1)).max()
for a, b in CUTS: assert rms(take[int(a * SR):int(b * SR)]) < 10 ** (-40 / 20) and any(w["text"].endswith((".", "!", "?")) and w["start"] < a and b < ws[k + 1]["end"] for k, w in enumerate(ws[:-1])), "cut must sit inside the silence between the sentences"
for a, b in sorted(CUTS, reverse=True): take = np.concatenate([take[:int(a * SR)], take[int(b * SR):]])
def shift(x):
    y = x
    for a, b in CUTS: y -= 0 if x <= a else (x - a) if x < b else (b - a)
    return y
with tempfile.TemporaryDirectory() as td:
    sf.write(f"{td}/in.wav", take, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{td}/in.wav", "-af", f"rubberband=tempo={TEMPO}:formant=preserved", "-ar", str(SR), "-ac", "1", f"{td}/out.wav"], check=True)
    fast, _ = sf.read(f"{td}/out.wav")
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast])
assert len(vo) <= LOOP * SR, f"voice {len(vo)/SR:.2f}s is longer than the loop"
voice_end = len(vo) / SR
vo = np.concatenate([vo, np.zeros(int(LOOP * SR) - len(vo))])
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
f = lambda x: round(LEAD + shift(x) / TEMPO, 3)
tl = {"words": [{"text": w["text"].strip(".,"), "start": f(w["start"]), "end": f(w["end"]), **({"punct": w["text"][-1]} if w["text"][-1] in ".,?!" else {})} for w in ws], "voice_end": round(voice_end, 3), "loop": LOOP, "tempo": TEMPO, "lead": LEAD, "cut": CUT}
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
# longest silence inside the speech (20 ms windows under -40 dBFS between the first and last word)
w20 = int(0.02 * SR); s0, s1 = int(tl["words"][0]["start"] * SR), int(tl["words"][-1]["end"] * SR)
rms = np.array([np.sqrt(np.mean(vo[k:k + w20] ** 2)) for k in range(s0, s1, w20)]); quiet = rms < 10 ** (-40 / 20)
run = best = 0
for q in quiet: run = run + 1 if q else 0; best = max(best, run)
print(f"take {len(take)/SR:.2f}s -> voice ends {voice_end:.2f}s, loop {LOOP}s (tempo {TEMPO}, lead {LEAD}, cuts {CUTS}); longest pause in speech {best * 0.02:.2f}s")
print(" ".join(f"{w['text']}@{w['start']}" for w in tl["words"]))
