# Original music + sound for phone-buzz, all made here (no outside audio, no song, nothing modelled on any track).
# The 9.6 s loop = 16 beats at 100 bpm = 8 rounds of 2 beats, so it repeats seamlessly with the video: every sound is added
# circularly (anything ringing past the end wraps to the start). A light kick + snap groove, a plucked C major -> A minor -> F -> G bass and pads,
# the phone's vibration motor buzzing in three pulses, stronger and stronger, as it rattles on its stand, a soft two-note
# DING as the screen lights up on every late round, and a bright chime for the one 0 ms frame (started at the end of
# "Unspool", so nothing plays over the name; no ding on that round). The voice on top, the bed ducks under it (the effects duck further, so no word is masked) and dips on "Unspool". -14 LUFS with a
# 4x-oversampled limiter at -3.3 dBFS.
#   brand/ads/tools/.venv/bin/python brand/ads/phone-buzz/mix.py   (reads vo.wav, web/tl.js, plan.json; writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";")); PL = json.load(open(f"{D}/plan.json"))
DUR = TL["loop"]; N = int(round(SR * DUR)); T = np.arange(N) / SR; rng = np.random.default_rng(21)
BEAT = 60 / 100; NB = round(DUR / BEAT); assert abs(DUR / BEAT - NB) < 1e-6
note = lambda m: 440 * 2 ** ((m - 69) / 12)
bed, sfx = np.zeros(N), np.zeros(N)
def add(buf, t0, x, g):
    idx = (int(round(t0 * SR)) + np.arange(len(x))) % N; np.add.at(buf, idx, x * g)
def tone(f, d, dec=6, h=(1, .4), att=0.003): t = np.arange(int(SR * d)) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * np.minimum(1, t / att) * np.exp(-t * dec)
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def hp(x, n): return x - np.convolve(x, np.ones(n) / n, "same")
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def kick(d=0.22): k = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (50 + 105 * np.exp(-k * 30)) * k) * np.exp(-k * 12)
def glide(f0, f1, d, p=1.0): t = np.arange(int(SR * d)) / SR; fr = f0 + (f1 - f0) * (t / d) ** p; return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.minimum(1, t / 0.01)
for b in range(NB):
    t0 = b * BEAT
    add(bed, t0, kick(), 0.48 if b % 2 == 0 else 0.3)
    if b % 2 == 1: add(bed, t0, hp(noise(0.12, 30), 3), 0.17)
    add(bed, t0 + 0.5 * BEAT, hp(noise(0.035, 120), 2), 0.05)
for i, (root, third) in enumerate([(48, 4), (45, 3), (41, 4), (43, 4)]):   # C -> A minor -> F -> G, 4 beats each
    for s in range(8): add(bed, (i * 4 + s * 0.5) * BEAT, tone(note(root + (12 if s % 4 == 3 else 0)), 0.28, 12, (1, .5, .2)), 0.13)
    for m in [root + 24, root + 24 + third, root + 31]: add(bed, i * 4 * BEAT, tone(note(m), 2.2, 1.8, (1, .2), 0.08), 0.02)
def buzz(d, gain):   # the vibration motor: a rough low hum, rattling the phone on its stand
    t = np.arange(int(SR * d)) / SR; ph = 2 * np.pi * 165 * t
    x = np.sign(np.sin(ph)) * 0.5 + 0.5 * np.sin(2 * ph) + 0.3 * hp(rng.standard_normal(len(t)), 2) * (np.sin(2 * np.pi * 41 * t) > 0)
    return lp(x, 3) * gain * np.minimum(1, t / 0.008) * np.minimum(1, (d - t) / 0.01)
def ding():   # the message arriving: two soft bell notes
    return tone(note(88), 0.12, 14, (1, .3)), tone(note(95), 0.5, 7, (1, .3))
for e in PL["events"]:
    ft = e["t"] - e["release"]
    for k in range(3):   # three pulses, stronger and stronger (as drawn: on for 70% of each third)
        t0 = e["release"] + k * ft / 3; add(sfx, t0, buzz(0.7 * ft / 3, 0.45 + 0.55 * (k + 0.35) / 3), 0.11)
    if e["win"]: continue
    d1, d2 = ding(); add(sfx, e["t"], d1, 0.13); add(sfx, e["t"] + 0.09, d2, 0.13)                                            # DING: the screen lights up
u = next(w for w in TL["words"] if w["text"].startswith("Unspool"))
for j, m in enumerate([81, 85, 88, 93]): add(sfx, u["end"] + j * 0.04, tone(note(m), 0.9, 4.5, (1, .25)), 0.075)
U0, U1 = u["start"] - 0.08, u["end"]
gate = np.clip(np.minimum(T - U0, U1 - T) / 0.03, 0, 1); sfx *= 1 - gate; bed *= 1 - 0.3 * gate
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
env = lp(np.abs(v), 2205); duck = 1 - 0.5 * np.clip(env / (env.max() * 0.3), 0, 1)
sduck = 1 - 0.92 * np.clip(env / (env.max() * 0.3), 0, 1)   # the buzz and the ding step well back under the words, so every word stays clear
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.5 + sfx * (0.1 + 0.9 * sduck) + v
m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
def lufs(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(r.rsplit("I:", 1)[1].split("LUFS")[0])
g = -14 - lufs(f"{D}/pre.wav")
for _ in range(6):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.68:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), f"{D}/mix.wav"], check=True)
    e = -14 - lufs(f"{D}/mix.wav")
    if abs(e) < 0.1: break
    g += e
os.remove(f"{D}/pre.wav")
x, _ = sf.read(f"{D}/mix.wav"); print("ok", round(len(x) / SR, 3), "s, peak", round(20 * np.log10(np.abs(x).max()), 2), "dBFS")
