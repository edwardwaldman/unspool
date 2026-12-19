# The Text · Part 8 voice (path "both": show the class Jake's sales list AND switch lab partners, to Mia).
# ONE ElevenLabs take per voice, each made once by gen-take.py (brand/ads/README.md rule 6):
#   voice-take.mp3       the narrator (Teke): the opener "You guys chose: do both." and the whole story, in the same one take
#   voice-take-jake.mp3  Jake (Liam), "Yeah, I sold them. For him. He kept the money."
# Only the long pauses are shortened (cut inside silence, 10 ms fades), the narrator is sped up TEMPO x with rubberband
# (pitch kept, at most 1.15x), and a gap is opened after "The whole class turns to him." for Jake's take, played at its own
# speed. No word is moved or rebuilt; nothing is regenerated.
# web/tl.js: words 0-4 are the opener; word 5 + k is word k of the story (the page's S(k)).
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take*.mp3 + words-take*.json; writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.15, 0.20, 0.05, -33
NO = 5                                    # "You guys chose: do both."
JAKE_PRE, JAKE_POST = 0.24, 0.28          # silence around Jake's line
BEAT = {"So you": 0.06, "But Jake": 0.10, "So now": 0.24, "Mr. Hale": 0.24, "You pay": 0.30, "Only Mia": 0.28, "So every": 0.34,
        "Friday's test:": 0.30, "But so": 0.30, "Because Mia's": 0.20, "And Mr.": 0.30, "Then Jake": 0.30, "Do you": 0.40}   # pause kept before these
def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def rubber(x, tempo):
    with tempfile.TemporaryDirectory() as td:
        sf.write(f"{td}/in.wav", x, SR)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{td}/in.wav", "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", f"{td}/out.wav"], check=True)
        y, _ = sf.read(f"{td}/out.wav"); return y
hop = SR // 100
def vrms(x):  # RMS of the voiced 10 ms frames
    r = np.sqrt(np.array([np.mean(x[i:i + hop] ** 2) for i in range(0, len(x) - hop, hop)]) + 1e-12); return np.sqrt(np.mean(r[r > r.max() * 0.1] ** 2))
a = load(os.path.join(HERE, "voice-take.mp3")); words = [dict(w) for w in json.load(open(os.path.join(HERE, "words-take.json")))["words"]]
assert " ".join(w["text"] for w in words[:NO]) == "You guys chose: do both.", words[:NO]
rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); silent = 20 * np.log10(rms / rms.max()) < SIL
runs, i = [], 0
while i < len(silent):
    if silent[i]:
        j = i
        while j < len(silent) and silent[j]: j += 1
        runs.append((i * hop / SR, j * hop / SR)); i = j
    else: i += 1
def keep_for(e):  # the pause to keep before the word that starts after this silence
    nxt = next((k for k, w in enumerate(words) if w["start"] >= e - 0.12), None)
    if nxt is None: return MAXP
    two = " ".join(w["text"] for w in words[nxt:nxt + 2])
    return next((v * TEMPO for p, v in BEAT.items() if two.startswith(p)), MAXP)
cuts = []
for s, e in runs:
    kp = keep_for(e)
    if e - s > kp + 0.04 and s > 0.05 and e < len(a) / SR - 0.05: cuts.append((s, e, kp))
fade = int(0.01 * SR); parts, removed, t = [], [], 0.0
for s, e, kp in cuts:
    keep_to, resume = s + kp / 2, e - kp / 2
    seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
seg = a[int(t * SR):].copy()
if parts: seg[:fade] *= np.linspace(0, 1, fade)
parts.append(seg)
fast = rubber(np.concatenate(parts), TEMPO)
tf = lambda x: (x - sum(d for at, d in removed if at <= x)) / TEMPO   # take time -> time in `fast`
# the gap for Jake: in the silence between "The whole class turns to him." and "And the notes are in your handwriting."
k_him = NO + 31; assert words[k_him]["text"] == "him." and words[k_him + 1]["text"] == "And", words[k_him]
split = (tf(words[k_him]["end"]) + tf(words[k_him + 1]["start"])) / 2; si = int(split * SR)
jk = load(os.path.join(HERE, "voice-take-jake.mp3")); jw = json.load(open(os.path.join(HERE, "words-take-jake.json")))["words"]
jk = jk[:int((jw[-1]["end"] + 0.12) * SR)].copy(); jk[-fade:] *= np.linspace(1, 0, fade)
JAKE_GAIN = vrms(a) / vrms(jk) * 0.95
gap = int((JAKE_PRE + len(jk) / SR + JAKE_POST) * SR)
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast[:si], np.zeros(gap), fast[si:]])
jstart = LEAD + split + JAKE_PRE
vo[int(jstart * SR):int(jstart * SR) + len(jk)] += jk * JAKE_GAIN
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
fin = lambda x: LEAD + tf(x) + (gap / SR if tf(x) >= split else 0)
tw = [{"text": w["text"], "start": round(fin(w["start"]), 3), "end": round(fin(w["end"]), 3)} for w in words]
tl = {"words": tw, "open_words": NO, "open_line": " ".join(w["text"] for w in words[:NO]),
      "jake": {"start": round(jstart, 3), "end": round(jstart + len(jk) / SR, 3), "words": [{"text": w["text"], "start": round(jstart + w["start"], 3), "end": round(jstart + w["end"], 3)} for w in jw]},
      "voice_end": round(len(vo) / SR, 3)}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"one narrator take {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {TEMPO}; Jake {jstart:.2f}-{tl['jake']['end']:.2f}s (x{JAKE_GAIN:.2f}); voice ends {len(vo)/SR:.2f}s")
print(" ".join(f"{k - NO}:{w['text']}@{w['start']}" for k, w in enumerate(tl["words"])))
