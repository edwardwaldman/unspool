# locked-in voice: the one Teke take (voice-take.mp3, made once by gen-take.py), kept whole and in order.
# brand/ads/README.md rule 6: no word moved or dropped, no gap between words closed, no take regenerated. The take's own
# pause between its two sentences is already short (0.38 s), so none was cut. The only edits: a 0.12 s lead-in of silence and
# the whole take sped up 1.10x with rubberband (pitch and formants kept; the cap is 1.15x), padded with silence to the loop.
# Word times: ElevenLabs scribe_v1 on the raw take (words-scribe-take.json); rubberband stretches evenly, so
# final time = LEAD + take time / TEMPO.
#   brand/ads/tools/.venv/bin/python build-vo.py   (writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, LEAD, LOOP = 1.10, 0.12, 6.4          # LOOP: the video (192 frames at 30 fps, 12 beats at 112.5 bpm)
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
sw = [w for w in json.load(open(os.path.join(HERE, "words-scribe-take.json")))["words"] if w["type"] == "word"]
script = open(os.path.join(HERE, "script.txt")).read().split()
assert [w["text"] for w in sw] == script, "scribe words differ from the script"
f = lambda x: round(LEAD + x / TEMPO, 3)
tl = {"words": [{"text": w["text"], "start": f(w["start"]), "end": f(w["end"])} for w in sw], "voice_end": round(voice_end, 3), "loop": LOOP, "tempo": TEMPO, "lead": LEAD}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"take {len(take)/SR:.2f}s -> voice ends {voice_end:.2f}s, loop {LOOP}s (tempo {TEMPO}, lead {LEAD})")
print(" ".join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(tl["words"])))
