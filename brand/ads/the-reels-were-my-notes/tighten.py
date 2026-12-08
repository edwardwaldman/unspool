# One ElevenLabs take -> vo.wav, keeping every sentence as read (brand/ads/README.md rule 6): only silences longer than
# MAXP are shortened to MAXP (cuts inside silence, 10 ms fades), then the whole take is sped up with rubberband
# (TEMPO, at most 1.15). Same steps as brand/ads/tools/retime.py, but this ad was written for this take, so instead of
# a map to an old timeline it writes the take's word times in vo.wav's timeline (words.json) for the page and mix.py.
#   brand/ads/tools/.venv/bin/python tighten.py   (in this folder)
import json, os, subprocess
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.15, 0.2, 0.06, -33
assert TEMPO <= 1.15
words = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "voice-take.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, "<f4").copy()
hop = SR // 100
rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12)
silent = 20 * np.log10(rms / rms.max()) < SIL
runs, i = [], 0
while i < len(silent):
    if silent[i]:
        j = i
        while j < len(silent) and silent[j]: j += 1
        runs.append((i * hop / SR, j * hop / SR)); i = j
    else: i += 1
cuts = [(s, e) for s, e in runs if e - s > MAXP + 0.04 and s > 0.05 and e < len(a) / SR - 0.05]
parts, removed, t, fade = [], [], 0.0, int(0.01 * SR)
for s, e in cuts:
    keep_to, resume = s + MAXP / 2, e - MAXP / 2
    seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
seg = a[int(t * SR):].copy()
if parts: seg[:fade] *= np.linspace(0, 1, fade)
parts.append(seg)
sf.write(os.path.join(HERE, "vo-tight.wav"), np.concatenate(parts), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(HERE, "vo-tight.wav"), "-af", f"rubberband=tempo={TEMPO}:formant=preserved,adelay={int(LEAD * 1000)}",
                "-ar", str(SR), "-ac", "1", os.path.join(HERE, "vo.wav")], check=True)
os.remove(os.path.join(HERE, "vo-tight.wav"))
def fin(x):
    return LEAD + (x - sum(d for at, d in removed if at <= x)) / TEMPO
out = [{"text": w["text"], "start": round(fin(w["start"]), 3), "end": round(fin(w["end"]), 3)} for w in words]
dur = len(sf.read(os.path.join(HERE, "vo.wav"))[0]) / SR
json.dump({"tempo": TEMPO, "max_pause": MAXP, "lead": LEAD, "cuts": len(cuts), "vo_dur": round(dur, 3), "words": out}, open(os.path.join(HERE, "words.json"), "w"), indent=1)
print("vo.wav", round(dur, 2), "s;", len(cuts), "silences shortened")
