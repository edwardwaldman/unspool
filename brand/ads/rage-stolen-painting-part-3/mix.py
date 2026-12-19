# Original tense bed for "The Painting · Part 3" (do both), the mix of rage-stolen-painting-part-2 re-timed to this take:
# D minor drone, a heartbeat that quickens as it gets worse (silent for the Unspool beat, fastest from the judge), sub hits +
# reverse swells on each twist, a crowd boo, a stamp for "grounded", the shutter on "picture", a reel swipe and quiz ding,
# chimes for the 10/10 and the ovation, a buzz + ding for Noah's text, a held suspense chord on the choice, a chime on the sign.
# Nothing plays on the word "Unspool". All synthesised here. Voice on top, bed ducks under it; -14 LUFS, 4x-oversampled limiter.
#   brand/ads/tools/.venv/bin/python brand/ads/rage-stolen-painting-part-3/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; VL = TL["villain"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(31); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(91) - 0.1, S(92) - 0.05
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(S(92), S(117) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(27): return 92
    if t < S(63): return 108
    if t < S(80): return 112
    if t < S(98): return None
    if t < S(117): return 96
    return 124
t = 0.3
while t < VEND + 0.6:
    b = bpm_at(t)
    if b is None: t += 0.1; continue
    for o, g in [(0, .5), (0.16, .3)]:
        tt = np.arange(int(0.25 * SR)) / SR; add(bed, t + o, np.sin(2 * np.pi * (55 + 30 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18), g * 0.5)
    t += 60 / b
def pop(t0, m=79, g=0.07): add(sfx, t0, tone(note(m), 0.3, 12, (1, .3)), g)
def shutter(t0, g=0.22): add(sfx, t0, lp(noise(0.05, 80), 3), g); add(sfx, t0 + 0.06, lp(noise(0.07, 60), 4), g * 0.72)
def whoosh(t0, d=0.3, g=0.06): L = int(d * SR); w = lp(rng.standard_normal(L), 10) * np.sin(np.linspace(0, np.pi, L)) ** 2; add(sfx, t0, w, g)
HITS = [TW[4], S(9), S(16), S(39), S(42), VL["end"] - 0.1, S(58), S(117), S(124), S(132), S(137), S(144)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
pop(TW[3] - 0.03, 81, 0.05); pop(S(2) - 0.05, 84, 0.05); pop(S(9) - 0.06, 76, 0.05)
for k in range(4): add(sfx, S(27) + 0.1 + k * 0.3, lp(noise(0.05, 70), 6), 0.05)
# the boo: a low crowd murmur swelling
L = int(2.2 * SR); cr = lp(rng.standard_normal(L), 60) * np.sin(np.linspace(0, np.pi, L)) * (1 + 0.4 * np.sin(np.arange(L) / SR * 2 * np.pi * 3)); add(sfx, S(45), cr, 0.5)
add(sfx, S(58) - 0.05, lp(noise(0.1, 30), 2), 0.14)
for k in range(2): add(sfx, S(65) - 0.1 + k * 0.5, lp(noise(0.08, 30), 3), 0.06)
SNAP, REEL_T, QUIZ_T = S(86) + 0.05, S(91) - 0.04, S(95) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([76, 81, 84, 88]): add(sfx, S(103) - 0.08 + k * 0.07, tone(note(m), 0.9, 4, (1, .3)), 0.06)
for k in range(10): add(sfx, S(115) + k * 0.09, lp(noise(0.04, 90), 2), 0.05)
TX = S(133) - 0.06
for k in range(2):
    tt = np.arange(int(0.16 * SR)) / SR; add(sfx, TX + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
add(sfx, S(137) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(137) + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
for i in (146, 153): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(144), tone(note(m), END_T - S(144) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
for k, m in enumerate([76, 79, 84]): add(sfx, END_T + k * 0.08, tone(note(m), 1.5, 3), 0.1)
sfx *= 1 - ramp(UNS0, UNS1, 0.05)
bed *= 1 - 0.35 * ramp(UNS0, UNS1, 0.08)
# voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
env = lp(np.abs(v), 2205); duck = 1 - 0.5 * np.clip(env / (env.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.5 + sfx * (0.6 + 0.4 * duck) + v
m *= np.minimum(1, T / 0.01) * np.minimum(1, (DUR - T) / 0.4); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
# loudness: measure, gain to -14 LUFS, then a 4x-oversampled brickwall limiter at -3.3 dBFS (headroom for the AAC encode)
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
print("ok", round(DUR, 3))
