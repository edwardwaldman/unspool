# The Text · Part 4 voice: the narrator's one take with only its long pauses shortened (cut inside silence, 10 ms fades)
# and sped up 1.12x with rubberband (pitch kept), then a gap opened before "Ask Jake" for Jake's one take, played at its
# own speed (brand/ads/README.md rule 6: one take per speaker, never rebuilt word by word, at most 1.15x).
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take*.mp3, words-take*.json; writes vo.wav and web/tl.js)
import json, os, subprocess
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.12, 0.22, 0.08, -33
JAKE_PRE, JAKE_POST = 0.30, 0.38          # silence around Jake's line
def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def rubber(x, tempo):
    sf.write("/tmp/_rb_in.wav", x, SR)
    if tempo == 1: return x
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/_rb_in.wav", "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", "/tmp/_rb_out.wav"], check=True)
    y, _ = sf.read("/tmp/_rb_out.wav"); return y
a = load(os.path.join(HERE, "voice-take.mp3")); words = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
# silent stretches (10 ms frames, SIL dB under the loudest frame); only those between words, longer than MAXP, are shortened
hop = SR // 100
rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); silent = 20 * np.log10(rms / rms.max()) < SIL
runs, i = [], 0
while i < len(silent):
    if silent[i]:
        j = i
        while j < len(silent) and silent[j]: j += 1
        runs.append((i * hop / SR, j * hop / SR)); i = j
    else: i += 1
cuts = [(s, e) for s, e in runs if e - s > MAXP + 0.04 and s > 0.05 and e < len(a) / SR - 0.05]
fade = int(0.01 * SR); parts, removed, t = [], [], 0.0
for s, e in cuts:
    keep_to, resume = s + MAXP / 2, e - MAXP / 2
    seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
seg = a[int(t * SR):].copy(); seg[:fade] *= np.linspace(0, 1, fade) if parts else 1; parts.append(seg)
fast = rubber(np.concatenate(parts), TEMPO)
tf = lambda x: (x - sum(d for at, d in removed if at <= x)) / TEMPO   # take time -> time in `fast`
# the gap for Jake: in the silence just before "Ask"
ask = next(k for k, w in enumerate(words) if w["text"] == "Ask")
split = (tf(words[ask - 1]["end"]) + tf(words[ask]["start"])) / 2; si = int(split * SR)
jk = load(os.path.join(HERE, "voice-take-jake.mp3")); jw = json.load(open(os.path.join(HERE, "words-take-jake.json")))["words"]
jk = jk[:int((jw[-1]["end"] + 0.12) * SR)]; jk[-fade:] *= np.linspace(1, 0, fade)
gap = int((JAKE_PRE + len(jk) / SR + JAKE_POST) * SR)
pre = np.zeros(int(LEAD * SR))
vo = np.concatenate([pre, fast[:si], np.zeros(gap), fast[si:]])
jstart = LEAD + split + JAKE_PRE
vo[int(jstart * SR):int(jstart * SR) + len(jk)] += jk * 0.95
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
fin = lambda x: LEAD + tf(x) + (gap / SR if tf(x) >= split else 0)
tl = {"words": [{"text": w["text"], "start": round(fin(w["start"]), 3), "end": round(fin(w["end"]), 3)} for w in words],
      "jake": {"start": round(jstart, 3), "end": round(jstart + len(jk) / SR, 3), "words": [{"text": w["text"], "start": round(jstart + w["start"], 3)} for w in jw]},
      "voice_end": round(len(vo) / SR, 3)}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"take {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {TEMPO}; Jake {jstart:.2f}-{tl['jake']['end']:.2f}s; voice ends {len(vo)/SR:.2f}s")
print(" ".join(f"{w['text']}@{w['start']}" for w in tl["words"]))
