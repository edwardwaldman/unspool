# The Ticket · Part 2 voice (path A, post her texts). Three ElevenLabs takes, each made once by gen-take.py (rule 6):
#   voice-take-open.mp3  the narrator (Teke), "You guys chose: post her texts."  (the owner's 2026-12-09 opener rule)
#   voice-take.mp3       the narrator (Teke), the whole story, one take
#   voice-take-lexi.mp3  Lexi (Jessica), "Faking screenshots now? That's so sad."
# The opener goes first (level-matched to the story take), then the story take as read. Only the long pauses are shortened
# (cut inside silence, 10 ms fades), everything is sped up TEMPO x with rubberband (pitch kept, at most 1.15x), and a gap is
# opened after "She unsent every one." for Lexi's take, played at its own speed. No word is moved or rebuilt.
# web/tl.js: words 0-4 are the opener, word 5 + k is word k of the story take (the page's S(k)).
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take*.mp3 + words-take*.json; writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TEMPO, MAXP, LEAD, SIL = 1.15, 0.20, 0.10, -33
JAKE_PRE, JAKE_POST = 0.22, 0.26          # silence around Max's line
VILLAIN, V_AFTER, V_WORD = "lexi", 27, "one."     # the villain's take goes after story word V_AFTER
BEAT = {"So you": 0.16, "But Lexi": 0.16, "Her texts": 0.24, "She unsent": 0.2, "And everyone": 0.26, "Even Bree.": 0.22, "Then Lexi": 0.32, "Seven years": 0.26, "Gone. Bree": 0.22, "Bree posts:": 0.3,
        "Three hundred": 0.22, "By Monday,": 0.32, "Then Señora": 0.34, "And Lexi": 0.26, "So every": 0.36, "Friday, you": 0.34, "Ninety-seven. But": 0.26, "But Lexi tells": 0.3, "And Señora": 0.24,
        "Ninety-seven, for": 0.24, "Even Bree": 0.28, "Do you": 0.40}   # pause kept before these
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
OPEN_GAIN_DB = 20 * np.log10(vrms(st) / vrms(op)); op = op * 10 ** (OPEN_GAIN_DB / 20)
op = op[:int((ow[-1]["end"] + 0.15) * SR)].copy()
fade0 = int(0.01 * SR); op[-fade0:] *= np.linspace(1, 0, fade0)
JOIN = 0.40                               # silence at the join; the pause rule below trims it to the "So you" beat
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
    if nxt <= NO + 9: return 0.1 * TEMPO          # tight up to the first "But", so the first twist lands as early as the take allows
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
# the gap for the villain: in the silence after story word V_AFTER
k_it = NO + V_AFTER; assert words[k_it]["text"] == V_WORD, words[k_it]
split = (tf(words[k_it]["end"]) + tf(words[k_it + 1]["start"])) / 2; si = int(split * SR)
jk = load(os.path.join(HERE, f"voice-take-{VILLAIN}.mp3")); jw = json.load(open(os.path.join(HERE, f"words-take-{VILLAIN}.json")))["words"]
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
