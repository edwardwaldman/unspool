# The Chip Crunch voice (v2 take, with the Unspool line in the story, owner rule 0): the narrator's one take with only its long pauses shortened (cut inside silence, 10 ms fades)
# and the whole take sped up with rubberband (pitch kept). Two pauses keep a longer beat for the jokes: before
# "crunching" and before "And the kid". brand/ads/README.md rule 6: one take, never rebuilt word by word, at most 1.15x.
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take-v2.mp3, words-take-v2.json; writes vo.wav and web/tl.js)
import json, os, subprocess
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.15, 0.18, 0.06, -33
KEEP = {"crunching.": 0.42, "And": 0.55}       # word -> pause kept before it (s, in take time)
def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def rubber(x, tempo):
    sf.write("/tmp/_cc_in.wav", x, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/_cc_in.wav", "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", "/tmp/_cc_out.wav"], check=True)
    y, _ = sf.read("/tmp/_cc_out.wav"); return y
a = load(os.path.join(HERE, "voice-take-v2.mp3")); words = json.load(open(os.path.join(HERE, "words-take-v2.json")))["words"]
hop = SR // 100
rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); silent = 20 * np.log10(rms / rms.max()) < SIL
runs, i = [], 0
while i < len(silent):
    if silent[i]:
        j = i
        while j < len(silent) and silent[j]: j += 1
        runs.append((i * hop / SR, j * hop / SR)); i = j
    else: i += 1
def keep_for(s, e):
    for w in words:
        if s - 0.05 <= w["start"] <= e + 0.12 and w["text"] in KEEP: return KEEP[w["text"]]
    return MAXP
cuts = []
for s, e in runs:
    k = keep_for(s, e)
    if e - s > k + 0.04 and s > 0.05 and e < len(a) / SR - 0.05: cuts.append((s, e, k))
fade = int(0.01 * SR); parts, removed, t = [], [], 0.0
for s, e, k in cuts:
    keep_to, resume = s + k / 2, e - k / 2
    seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
seg = a[int(t * SR):].copy()
if parts: seg[:fade] *= np.linspace(0, 1, fade)
parts.append(seg)
fast = rubber(np.concatenate(parts), TEMPO)
tf = lambda x: (x - sum(d for at, d in removed if at <= x)) / TEMPO
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast])
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
fin = lambda x: LEAD + tf(x)
tl = {"words": [{"text": w["text"], "start": round(fin(w["start"]), 3), "end": round(fin(w["end"]), 3)} for w in words], "voice_end": round(len(vo) / SR, 3)}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"take {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {TEMPO}; voice ends {len(vo)/SR:.2f}s")
print(" ".join(f"{i}:{w['text']}@{w['start']}" for i, w in enumerate(tl["words"])))
