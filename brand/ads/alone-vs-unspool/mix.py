# Original music and sound for alone-vs-unspool, all made here (no outside audio, no song, nothing modelled on any track).
# 0 s to the "with Unspool" turn: a dull, slow, detuned two-note drone with a ticking clock (studying alone).
# From "Studying with Unspool?": a bright 100 bpm groove (kick, clap, hats, plucked bass in C major -> A minor -> F -> G, pads).
# Sounds: a shutter click on "picture", soft whooshes on each beat change, a pop for each quiz answer and the stamps,
# ticks while the view counts climb, a chime on the end card. The bed ducks under the voice and dips on "Unspool".
# -14 LUFS with a 4x-oversampled limiter.   brand/ads/tools/.venv/bin/python mix.py   (reads vo.wav, web/tl.js; writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";")); Wd = TL["words"]; W = lambda i: Wd[i]["start"]
DUR = TL["dur"]; N = int(SR * DUR); T = np.arange(N) / SR; rng = np.random.default_rng(11)
T_B, T_C, T_D, T_E = W(12) - 0.3, W(29) - 0.12, W(37) - 0.2, W(47) - 0.25          # the same beats as web/index.html
T_SNAP, T_QUIZ, T_SKIM, T_STICK = W(17), W(28), W(33), W(36)
note = lambda m: 440 * 2 ** ((m - 69) / 12)
bed, sfx = np.zeros(N), np.zeros(N)
def add(buf, t0, x, g):
    i0 = int(round(t0 * SR)); x = x[:max(0, N - i0)]; buf[i0:i0 + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .4), att=0.003): t = np.arange(int(SR * d)) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * np.minimum(1, t / att) * np.exp(-t * dec)
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def hp(x, n): return x - np.convolve(x, np.ones(n) / n, "same")
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def kick(d=0.25): k = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (46 + 110 * np.exp(-k * 30)) * k) * np.exp(-k * 12)
# part 1: alone. a low detuned drone and a slow clock tick
d1 = int(T_B * SR); t1 = T[:d1]
drone = (np.sin(2 * np.pi * note(40) * t1) + 0.7 * np.sin(2 * np.pi * note(40) * 1.006 * t1) + 0.35 * np.sin(2 * np.pi * note(47) * t1)) * np.minimum(1, t1 / 0.4) * np.minimum(1, (T_B - t1) / 0.25)
bed[:d1] += 0.11 * drone
for k in range(int(T_B / 0.75)): add(bed, 0.2 + k * 0.75, hp(noise(0.03, 160), 2), 0.07 if k % 2 else 0.045)
# part 2: with Unspool. 100 bpm groove until the end card, then a held chord
BEAT = 0.6; prog = [48, 45, 41, 43]
nb = int((DUR - T_B) / BEAT)
for b in range(nb):
    t0 = T_B + b * BEAT
    if t0 >= DUR - 0.2: break
    end = t0 >= T_E + 1.2
    if not end:
        if b % 2 == 0: add(bed, t0, kick(), 0.5)
        if b % 2 == 1: add(bed, t0, hp(noise(0.16, 26), 3), 0.15)
        for s in range(2): add(bed, t0 + s * BEAT / 2, hp(noise(0.03, 140), 2), 0.05 if s else 0.03)
    root = prog[(b // 4) % 4]
    if b % 4 == 0:
        for m in [root + 24, root + 28 - (1 if root in (45,) else 0), root + 31]: add(bed, t0, tone(note(m), 2.6, 1.2, (1, .2), 0.08), 0.03)
    if not end:
        for s in range(2): add(bed, t0 + s * BEAT / 2, tone(note(root + (12 if s else 0)), 0.28, 10, (1, .5, .2)), 0.12)
# sounds
whoosh = lambda d=0.45: hp(noise(d, 0), 6) * np.sin(np.linspace(0, np.pi, int(SR * d))) ** 2
for t0 in (T_B, T_C, T_D, T_E): add(sfx, t0 - 0.2, whoosh(), 0.12)
add(sfx, T_SNAP, hp(noise(0.05, 90), 2), 0.35); add(sfx, T_SNAP + 0.06, hp(noise(0.04, 120), 2), 0.25)   # shutter
for j in range(3): add(sfx, T_QUIZ + j * 0.08, tone(note(76 + j * 2), 0.1, 40, (1,)), 0.06)
add(sfx, T_QUIZ + 0.7, tone(note(84), 0.5, 7, (1, .3)), 0.08); add(sfx, T_QUIZ + 0.76, tone(note(88), 0.5, 7, (1, .3)), 0.08)  # correct
add(sfx, T_SKIM, tone(note(43), 0.2, 18, (1, .6)), 0.2); add(sfx, T_STICK, tone(note(79), 0.4, 8, (1, .3)), 0.1); add(sfx, T_STICK + 0.05, tone(note(86), 0.4, 8, (1, .3)), 0.08)
for k in range(28): add(sfx, T_D + 0.8 + k * 0.057, tone(1400 + 25 * k, 0.025, 120, (1,)), 0.04)               # counting up
for j, m in enumerate([72, 76, 79, 84]): add(sfx, T_E + j * 0.05, tone(note(m), 1.6, 2.5, (1, .25)), 0.06)   # end card
# keep "Unspool" clean (each time it is said)
for w in Wd:
    if w["text"].lower().startswith("unspool"):
        U0, U1 = w["start"] - 0.08, w["end"]; gate = np.clip(np.minimum(T - U0, U1 - T) / 0.03, 0, 1); sfx *= 1 - gate; bed *= 1 - 0.3 * gate
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
env = lp(np.abs(v), 2205); duck = 1 - 0.5 * np.clip(env / (env.max() * 0.3), 0, 1)
fade = np.minimum(1, (DUR - T) / 0.6)
m = (np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.55 + sfx * (0.6 + 0.4 * duck)) * fade + v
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
