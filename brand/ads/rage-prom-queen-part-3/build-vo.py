# Prom Queen · Part 3 voice (both). Three ElevenLabs takes, each made once by gen-take.py (rule 6):
#   voice-take-open.mp3  the narrator (Teke), "You guys chose: do both."  (the owner's 2026-12-09 opener rule)
#   voice-take.mp3       the narrator (Teke), the whole story, one take
#   voice-take-brielle.mp3   Brielle (Laura), "She photoshopped it. She's been jealous of me since fifth grade."
# The opener goes first (level-matched to the story take), then the story take as read. Only the long pauses are shortened
# (cut inside silence, 10 ms fades), everything is sped up TEMPO x with rubberband (pitch kept, at most 1.15x), and a gap is
# opened after "...stands up and smiles." for Brielle's take, played at its own speed. No word is moved or rebuilt.
# web/tl.js: words 0-4 are the opener, word 5 + k is word k of the story take (the page's S(k)).
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take*.mp3 + words-take*.json; writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.15, 0.20, 0.10, -33
JAKE_PRE, JAKE_POST = 0.22, 0.26          # silence around Brielle's line
BEAT = {"You post": 0.26, "Two hundred": 0.14, "But by": 0.18, "Reported as": 0.22, "So you": 0.28, "And the": 0.26, "She doesn't": 0.24, "The principal": 0.24, "Then Brielle": 0.30, "So the": 0.26, "And Brielle": 0.26,
        "In detention,": 0.40, "The top": 0.24, "So you": 0.36, "Friday, you": 0.34, "The top": 0.22, "But Brielle's": 0.36, "And names": 0.26, "Then Brielle": 0.34, "Do you": 0.40}   # pause kept before these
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
op = load(os.path.join(HERE, "voice-take-open.mp3")); ow = json.load(open(os.path.join(HERE, "words-take-open.json")))["words"]
st = load(os.path.join(HERE, "voice-take.mp3")); sw = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
# cut between sentences: the take's first sentence "So you do both." repeats the opener, so the story starts at "You post"
CUT0 = sw[4]["start"] - 0.06; st = st[int(CUT0 * SR):].copy(); st[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))
sw = [dict(w, start=w["start"] - CUT0, end=w["end"] - CUT0) for w in sw[4:]]
OPEN_GAIN_DB = 20 * np.log10(vrms(st) / vrms(op)); op = op * 10 ** (OPEN_GAIN_DB / 20)
op = op[:int((ow[-1]["end"] + 0.15) * SR)].copy()
fade0 = int(0.01 * SR); op[-fade0:] *= np.linspace(1, 0, fade0)
JOIN = 0.30                               # silence at the join; the pause rule below trims it to the "So you" beat
a = np.concatenate([op, np.zeros(int(JOIN * SR)), st])
off = len(op) / SR + JOIN
words = [dict(w) for w in ow] + [dict(w, start=w["start"] + off, end=w["end"] + off) for w in sw]
NO = len(ow)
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
# the gap for Brielle: in the silence after "mic."
k_it = NO + 55; assert words[k_it]["text"] == "smiles." and words[k_it + 1]["text"] == "So", words[k_it]
split = (tf(words[k_it]["end"]) + tf(words[k_it + 1]["start"])) / 2; si = int(split * SR)
jk = load(os.path.join(HERE, "voice-take-brielle.mp3")); jw = json.load(open(os.path.join(HERE, "words-take-brielle.json")))["words"]
jk = jk[:int((jw[-1]["end"] + 0.12) * SR)].copy(); jk[-fade:] *= np.linspace(1, 0, fade)
JAKE_GAIN = vrms(st) / vrms(jk) * 0.95
gap = int((JAKE_PRE + len(jk) / SR + JAKE_POST) * SR)
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast[:si], np.zeros(gap), fast[si:]])
jstart = LEAD + split + JAKE_PRE
vo[int(jstart * SR):int(jstart * SR) + len(jk)] += jk * JAKE_GAIN
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
fin = lambda x: LEAD + tf(x) + (gap / SR if tf(x) >= split else 0)
tw = [{"text": w["text"], "start": round(fin(w["start"]), 3), "end": round(fin(w["end"]), 3)} for w in words]
tl = {"words": tw, "open_words": NO, "open_line": " ".join(w["text"] for w in ow),
      "villain": {"start": round(jstart, 3), "end": round(jstart + len(jk) / SR, 3), "words": [{"text": w["text"], "start": round(jstart + w["start"], 3), "end": round(jstart + w["end"], 3)} for w in jw]},
      "voice_end": round(len(vo) / SR, 3)}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"opener {len(op)/SR:.2f}s ({OPEN_GAIN_DB:+.1f} dB) + story take {len(st)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {TEMPO}; villain {jstart:.2f}s (x{JAKE_GAIN:.2f}); voice ends {len(vo)/SR:.2f}s")
print(" ".join(f"{k - NO}:{w['text']}@{w['start']}" for k, w in enumerate(tl["words"])))
