# Original music + sound for bus-doors, all made here (no outside audio, no song, nothing modelled on any track).
# The 9.6 s loop = 16 beats at 100 bpm = 8 rounds of 2 beats, so it repeats seamlessly with the video: every sound is added
# circularly (anything ringing past the end wraps to the start). A light kick + snap groove, a plucked C major -> A minor -> F -> G bass and pads,
# the bus's engine rumbling in and slowing, a short brake squeal and the warning lights ticking while it waits, a PSSHH of air
# and a clack as the doors swing open on every late round, and a bright chime for the one 0 ms frame (started at the end of
# "Unspool", so nothing plays over the name; no PSSHH on that round). The voice on top, the bed ducks under it and dips on "Unspool". -14 LUFS with a
# 4x-oversampled limiter at -3.3 dBFS.
#   brand/ads/tools/.venv/bin/python brand/ads/bus-doors/mix.py   (reads vo.wav, web/tl.js, plan.json; writes mix.wav)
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
def engine(d):   # a diesel idle/rumble that slows down with the bus: low pulses whose rate falls as it brakes
    t = np.arange(int(SR * d)) / SR; rate = 38 - 16 * (t / d); ph = 2 * np.pi * np.cumsum(rate) / SR
    x = lp(rng.standard_normal(len(t)), 30) * (0.55 + 0.45 * np.sin(ph)) + 0.4 * np.sin(2 * np.pi * 55 * t) * (0.6 + 0.4 * np.sin(ph))
    return x * np.minimum(1, t / 0.15) * np.minimum(1, (d - t) / 0.05)
def squeal(d=0.45):   # the brakes squeal a little as it stops
    t = np.arange(int(SR * d)) / SR; f = 1900 - 250 * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t)) * np.minimum(1, t / 0.04) * np.exp(-t * 4)
def hiss(d=0.6):   # the doors: a burst of air let out (PSSHH), a clack as the leaves hit their stops
    t = np.arange(int(SR * d)) / SR
    air = hp(hp(rng.standard_normal(len(t)), 2), 3) * np.minimum(1, t / 0.01) * np.exp(-t * 5.5)
    clack = lp(rng.standard_normal(len(t)), 3) * np.exp(-np.maximum(0, t - 0.07) * 60) * (t > 0.07) + 0.5 * np.sin(2 * np.pi * 240 * t) * np.exp(-np.maximum(0, t - 0.07) * 35) * (t > 0.07)
    return 0.9 * air + 0.7 * clack
for e in PL["events"]:
    d = e["stop"] - e["release"]
    add(sfx, e["release"], engine(d + 0.05), 0.16)                                                                             # the bus rolls in
    add(sfx, e["stop"] - 0.3, squeal(), 0.035)                                                                                 # brakes
    for k in range(int((e["t"] - e["stop"] + 0.13) / 0.2)): add(sfx, e["stop"] - 0.13 + k * 0.2, tone(1400, 0.04, 60, (1,)), 0.03)   # the blinking lights tick
    if e["win"]: continue
    add(sfx, e["t"], hiss(), 0.42)                                                                                             # PSSHH
u = next(w for w in TL["words"] if w["text"].startswith("Unspool"))
for j, m in enumerate([81, 85, 88, 93]): add(sfx, u["end"] + j * 0.04, tone(note(m), 0.9, 4.5, (1, .25)), 0.075)
U0, U1 = u["start"] - 0.08, u["end"]
gate = np.clip(np.minimum(T - U0, U1 - T) / 0.03, 0, 1); sfx *= 1 - gate; bed *= 1 - 0.3 * gate
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
env = lp(np.abs(v), 2205); duck = 1 - 0.5 * np.clip(env / (env.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.55 + sfx * (0.6 + 0.4 * duck) + v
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
