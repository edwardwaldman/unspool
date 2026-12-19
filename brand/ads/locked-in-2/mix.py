# Original music for locked-in-2 (the locked-in bed, re-cut for an 8.0 s loop = 15 beats at 112.5 bpm, a fifth chord added), all made here (no outside audio, no song, nothing modelled on any track).
# An 8.0 s loop = 15 beats at 112.5 bpm, so it repeats seamlessly with the video: every sound is added circularly
# (anything ringing past the end wraps to the start). A light kick + clap groove, a plucked bass and a ticking clock hat for
# tension, a soft tick each time the meter's pointer jumps (pitched by where it lands), a low thud on the frames where you
# get caught, and a bright chime on the one locked-in frame. Voice on top, the bed ducks under it, nothing plays on "Unspool".
# -14 LUFS with a 4x-oversampled limiter at -3.3 dBFS.
#   brand/ads/tools/.venv/bin/python brand/ads/locked-in-2/mix.py   (reads vo.wav, web/tl.js, plan.json; writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";")); PL = json.load(open(f"{D}/plan.json"))
DUR = TL["loop"]; N = int(round(SR * DUR)); T = np.arange(N) / SR; rng = np.random.default_rng(7)
BEAT = 60 / 112.5; assert abs(DUR / BEAT - round(DUR / BEAT)) < 1e-6
note = lambda m: 440 * 2 ** ((m - 69) / 12)
bed, sfx = np.zeros(N), np.zeros(N)
def add(buf, t0, x, g):   # circular: wraps past the loop point
    idx = (int(round(t0 * SR)) + np.arange(len(x))) % N; np.add.at(buf, idx, x * g)
def tone(f, d, dec=6, h=(1, .4), att=0.003): t = np.arange(int(SR * d)) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * np.minimum(1, t / att) * np.exp(-t * dec)
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def hp(x, n): return x - np.convolve(x, np.ones(n) / n, "same")
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def kick(d=0.22): k = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (48 + 100 * np.exp(-k * 32)) * k) * np.exp(-k * 13)
# groove: kick on 1 and 3 (+ a pickup), clap on 2 and 4, a ticking 16th hat (accent on the off-beats)
for b in range(15):
    t0 = b * BEAT
    if b % 2 == 0: add(bed, t0, kick(), 0.5)
    if b % 4 == 3: add(bed, t0 + BEAT * 0.75, kick(), 0.3)
    if b % 2 == 1: add(bed, t0, hp(noise(0.16, 26), 3), 0.16); add(bed, t0 + 0.012, hp(noise(0.12, 30), 3), 0.08)
    for s in range(4): add(bed, t0 + s * BEAT / 4, hp(noise(0.03, 140), 2), 0.05 if s == 2 else 0.025)
# plucked bass: A minor -> F -> C -> G -> E, one chord per 3 beats
for i, root in enumerate([45, 41, 48, 43, 40]):
    for s in range(6): add(bed, (i * 3 + s * 0.5) * BEAT, tone(note(root + (12 if s % 3 == 2 else 0)), 0.3, 11, (1, .55, .2)), 0.13)
    for m in [root + 24, root + 27 + (1 if i in (1, 2) else 0), root + 31]: add(bed, i * 3 * BEAT, tone(note(m), 1.4, 2.4, (1, .2), 0.06), 0.022)
# the meter: the pointer slides, so a soft tick each time it turns round at an end and each time it crosses into a new
# colour (higher the further right); a low thud on each caught stretch
fr = PL["frames"]; FPS = PL["fps"]; WIN = PL["win"]
for f, x in enumerate(fr):
    prev = fr[f - 1]
    if f == WIN: continue
    nxt = fr[(f + 1) % len(fr)]
    turned = (x["p"] - prev["p"]) * (nxt["p"] - x["p"]) < 0
    if turned or x["st"] != prev["st"]: add(sfx, f / FPS, tone(900 + 900 * x["p"], 0.035, 90, (1,)), 0.05)
    if x["st"] == "caught" and prev["st"] != "caught": add(sfx, f / FPS, tone(note(38), 0.12, 30, (1, .5)), 0.18)
# the one frame: a bright chime (and the lime frame's own tick)
for j, m in enumerate([81, 85, 88, 93]): add(sfx, WIN / FPS + j * 0.035, tone(note(m), 0.9, 4.5, (1, .25)), 0.075)
# keep "Unspool" clean: no ticks or chimes on it, the bed dips
w = next(w for w in TL["words"] if w["text"].startswith("Unspool")); U0, U1 = w["start"] - 0.08, w["end"]
gate = np.clip(np.minimum(T - U0, U1 - T) / 0.03, 0, 1); sfx *= 1 - gate; bed *= 1 - 0.3 * gate
# voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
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
