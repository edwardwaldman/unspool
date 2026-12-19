# The Text · Part 5 voice. Opens with the owner's 2026-12-09 rule: the narrator's first words are "You guys chose: take the
# hoodie." That line is its own one take (voice-take-open.mp3, the same Teke voice, model and settings, made once by
# gen-take.py). The story take (voice-take.mp3) loses only its first sentence ("Most of you said: take the hoodie and go."),
# cut between sentences at the quietest 10 ms of the silence before "So you grab it"; the opener goes first (level-matched
# to the story take), then the rest of the story take as read. Then, as before: only the long pauses shortened (cut inside
# silence, 10 ms fades), everything sped up 1.12x with rubberband (pitch kept), and a gap opened after "Jake, these are
# incredible." for Jake's one take (voice-take-jake.mp3, Liam), played at its own speed.
# brand/ads/README.md rule 6: one take per voice, never rebuilt word by word, at most 1.15x. A slightly longer beat is
# kept before the turns of the story.
# web/tl.js keeps the story take's word numbers: words 0-5 are the opener, 6-8 are empty placeholders (the cut sentence
# had nine words), and word 9 is still "So", so every TW[n] in web/index.html and mix.py from 9 on is unchanged.
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take*.mp3 + words-take*.json; writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.12, 0.24, 0.10, -33
JAKE_PRE, JAKE_POST = 0.30, 0.34          # silence around Jake's line
BEAT = {"So you": 0.30, "But something": 0.36, "A note": 0.30, "You never": 0.28, "Then Mr.": 0.38, "You open": 0.28, "Your notebook's": 0.26,
        "You left": 0.26, "Thursday,": 0.40, "Your name,": 0.28, "Jake's name": 0.26, "Even Mia.": 0.26, "But here's": 0.44, "So on": 0.38,
        "Jake gets": 0.30, "Top of": 0.28, "Then Mia": 0.36, "And Jake": 0.30, "Do you": 0.46}   # pause kept before these
def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def rubber(x, tempo):
    with tempfile.TemporaryDirectory() as td:
        sf.write(f"{td}/in.wav", x, SR)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{td}/in.wav", "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", f"{td}/out.wav"], check=True)
        y, _ = sf.read(f"{td}/out.wav"); return y
hop = SR // 100
OPEN_GAIN_DB = -0.9                       # the opener take reads 0.9 dB hotter (voiced RMS) than the story take
KEEP_FROM = 9                             # story take word 9 = "So" ("So you grab it, and walk out.")
op = load(os.path.join(HERE, "voice-take-open.mp3")) * 10 ** (OPEN_GAIN_DB / 20); ow = json.load(open(os.path.join(HERE, "words-take-open.json")))["words"]
st = load(os.path.join(HERE, "voice-take.mp3")); sw = json.load(open(os.path.join(HERE, "words-take.json")))["words"]
# cut the story take between sentences: the quietest 10 ms between "go." and "So"
g0, g1 = int(sw[KEEP_FROM - 1]["end"] * SR), int(sw[KEEP_FROM]["start"] * SR)
cut = g0 + hop * int(np.argmin([np.mean(st[i:i + hop] ** 2) for i in range(g0, g1 - hop, hop)]))
fade0 = int(0.01 * SR); op = op.copy(); op[-fade0:] *= np.linspace(1, 0, fade0); rest = st[cut:].copy(); rest[:fade0] *= np.linspace(0, 1, fade0)
JOIN = 0.40                               # silence at the join; the pause rule below trims it to the "So you" beat
a = np.concatenate([op, np.zeros(int(JOIN * SR)), rest])
off = len(op) / SR + JOIN - cut / SR
words = [dict(w) for w in ow] + [dict(w, start=w["start"] + off, end=w["end"] + off) for w in sw[KEEP_FROM:]]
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
# the gap for Jake: in the silence between "incredible." and "The whole class claps."
k_inc = next(k for k, w in enumerate(words) if w["text"].startswith("incredible"))
split = (tf(words[k_inc]["end"]) + tf(words[k_inc + 1]["start"])) / 2; si = int(split * SR)
jk = load(os.path.join(HERE, "voice-take-jake.mp3")); jw = json.load(open(os.path.join(HERE, "words-take-jake.json")))["words"]
jk = jk[:int((jw[-1]["end"] + 0.12) * SR)].copy(); jk[-fade:] *= np.linspace(1, 0, fade)
gap = int((JAKE_PRE + len(jk) / SR + JAKE_POST) * SR)
vo = np.concatenate([np.zeros(int(LEAD * SR)), fast[:si], np.zeros(gap), fast[si:]])
jstart = LEAD + split + JAKE_PRE
vo[int(jstart * SR):int(jstart * SR) + len(jk)] += jk * 0.95
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
fin = lambda x: LEAD + tf(x) + (gap / SR if tf(x) >= split else 0)
tw = [{"text": w["text"], "start": round(fin(w["start"]), 3), "end": round(fin(w["end"]), 3)} for w in words]
pad = [{"text": "", "start": tw[NO - 1]["end"], "end": tw[NO - 1]["end"], "pad": True} for _ in range(KEEP_FROM - NO)]
tl = {"words": tw[:NO] + pad + tw[NO:], "open_words": NO, "open_line": " ".join(w["text"] for w in ow),
      "jake": {"start": round(jstart, 3), "end": round(jstart + len(jk) / SR, 3), "words": [{"text": w["text"], "start": round(jstart + w["start"], 3), "end": round(jstart + w["end"], 3)} for w in jw]},
      "voice_end": round(len(vo) / SR, 3)}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"opener {len(op)/SR:.2f}s + story take from {cut/SR:.3f}s = {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {TEMPO}; Jake {jstart:.2f}-{tl['jake']['end']:.2f}s; voice ends {len(vo)/SR:.2f}s")
print(" ".join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(tl["words"])))
