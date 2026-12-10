# only-reread voice: the one Teke take (voice-take.mp3, made once by gen-take.py), kept whole and in order.
# brand/ads/README.md rule 6: no word moved or dropped, no gap between words closed, no take regenerated. The take's own
# pauses between sentences are already short (0.33-0.41 s), so the only edits are a 0.25 s lead-in of silence and the whole
# take sped up 1.12x with rubberband (pitch and formants kept; the cap is 1.15x).
# Word times: ElevenLabs scribe_v1 on the raw take (words-scribe-take.json), which match the audio more closely at sentence
# ends than the TTS alignment in words-take.json. rubberband stretches evenly, so final time = LEAD + take time / TEMPO.
#   brand/ads/tools/.venv/bin/python build-vo.py   (writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, LEAD = 1.12, 0.25
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "voice-take.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
take = np.frombuffer(raw, "<f4").copy()
with tempfile.TemporaryDirectory() as td:
    sf.write(f"{td}/in.wav", take, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{td}/in.wav", "-af", f"rubberband=tempo={TEMPO}:formant=preserved", "-ar", str(SR), "-ac", "1", f"{td}/out.wav"], check=True)
    fast, _ = sf.read(f"{td}/out.wav")
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast])
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
sw = [w for w in json.load(open(os.path.join(HERE, "words-scribe-take.json")))["words"] if w["type"] == "word"]
script = open(os.path.join(HERE, "script.txt")).read().split()
assert [w["text"] for w in sw] == script, "scribe words differ from the script"
f = lambda x: round(LEAD + x / TEMPO, 3)
tl = {"words": [{"text": w["text"], "start": f(w["start"]), "end": f(w["end"])} for w in sw], "voice_end": round(len(vo) / SR, 3), "tempo": TEMPO, "lead": LEAD}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"take {len(take)/SR:.2f}s -> voice ends {len(vo)/SR:.2f}s (tempo {TEMPO}, lead {LEAD})")
print(" ".join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(tl["words"])))
