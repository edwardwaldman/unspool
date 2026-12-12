# Voice: the one Teke take (voice-take.mp3, made once by gen-take.py), kept whole and in order (brand/ads/README.md rule 6):
# no word moved or dropped, no gap closed, no take regenerated. Only edits: a lead-in of silence and the whole take sped up
# with rubberband (pitch and formants kept, at most 1.15x), padded with silence to the loop.
# Word times: the ElevenLabs alignment returned with the take (words-take.json); final time = LEAD + take time / TEMPO.
#   brand/ads/tools/.venv/bin/python build-vo.py   (writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
CFG = json.load(open(os.path.join(HERE, "vo-config.json"))); TEMPO, LEAD, LOOP = CFG["tempo"], CFG["lead"], CFG["loop"]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "voice-take.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
take = np.frombuffer(raw, "<f4").copy()
with tempfile.TemporaryDirectory() as td:
    sf.write(f"{td}/in.wav", take, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{td}/in.wav", "-af", f"rubberband=tempo={TEMPO}:formant=preserved", "-ar", str(SR), "-ac", "1", f"{td}/out.wav"], check=True)
    fast, _ = sf.read(f"{td}/out.wav")
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast])
assert len(vo) <= LOOP * SR, f"voice {len(vo)/SR:.2f}s is longer than the loop"
voice_end = len(vo) / SR
vo = np.concatenate([vo, np.zeros(int(LOOP * SR) - len(vo))])
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
ws = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
f = lambda x: round(LEAD + x / TEMPO, 3)
tl = {"words": [{"text": w["text"].strip(".,"), "start": f(w["start"]), "end": f(w["end"])} for w in ws], "voice_end": round(voice_end, 3), "loop": LOOP, "tempo": TEMPO, "lead": LEAD}
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"take {len(take)/SR:.2f}s -> voice ends {voice_end:.2f}s, loop {LOOP}s (tempo {TEMPO}, lead {LEAD})")
print(" ".join(f"{w['text']}@{w['start']}" for w in tl["words"]))
