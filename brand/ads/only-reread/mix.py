# Original sound for only-reread, all synthesised here (no outside audio, no song, nothing modelled on any track):
#   hook (0 → "It's"): a dark low A drone with slow-breathing filtered air, a faint lamp hum, the felt-tip squeak of the
#     highlighter while it crosses the line, a paper whoosh and flap when the page turns back, and a reverse swell into the cut;
#   middle ("It's" → "So"): the hard cut drops the room to silence; a deep thump on every big word (heavier on "reread",
#     "remembers" and "quizzed") with a short tick, over a very low held note;
#   payoff ("So" → end): a bright F major pad and a plucked arpeggio, the shutter on "picture", a soft swipe as the reels
#     slide, the quiz tap and a "correct" ding, and a chime at the end.
# Every sound sits on a word of the take (web/tl.js, from build-vo.py). Nothing plays on the word "Unspool".
# Voice on top, bed ducks under it; -14 LUFS with a 4x-oversampled limiter at -3.3 dBFS (as in the-text-part-5).
#   brand/ads/tools/.venv/bin/python brand/ads/only-reread/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]
VEND = TL["voice_end"]; DUR = round((VEND + 1.55) * 30) / 30                      # same as the page
CUT1, CUT2 = TW[14] - 0.06, TW[26] - 0.06
SNAP, REEL_T, QUIZ_T = TW[29] + 0.05, TW[35] - 0.04, TW[40] - 0.04
N = int(SR * DUR); hook = np.zeros(N); mid = np.zeros(N); pay = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(7); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g):
    a = int(round(t0 * SR)); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def hp(x, n): return x - lp(x, n)
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def gate(a, z, r=0.01): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
def kick(d=0.5, f0=48, f1=70, dec=7):
    t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * (f0 * t + f1 / 30 * (1 - np.exp(-t * 30)))) * np.exp(-t * dec)

# ---- hook: dark room ----
for m, g in [(33, .07), (40, .04), (45, .025)]: hook += np.sin(2 * np.pi * note(m) * T + m) * g * (0.75 + 0.25 * np.sin(T * 1.3 + m))
air = lp(rng.standard_normal(N), 60); hook += air / np.abs(air).max() * 0.05 * (0.6 + 0.4 * np.sin(T * 0.9))
hook += np.sin(2 * np.pi * 120 * T) * 0.006
# the highlighter crossing the line (0.12 → 1.74 s): felt on paper, with two little squeaks
L = int(1.62 * SR); fn = hp(rng.standard_normal(L), 8); fn = lp(fn, 3); env = np.sin(np.linspace(0, np.pi, L)) ** 0.5 * (0.7 + 0.3 * np.sin(np.linspace(0, 40, L)))
add(sfx, 0.12, fn * env, 0.05)
for t0, d in [(0.34, 0.16), (1.18, 0.22)]:
    t = np.arange(int(d * SR)) / SR; f = 2300 + 180 * np.sin(2 * np.pi * 9 * t); add(sfx, t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2, 0.018)
# the page turning back (2.02 → 2.80 s): an airy whoosh, then the flap as it lands
L = int(0.8 * SR); w = lp(rng.standard_normal(L), 10) * np.sin(np.linspace(0, np.pi, L)) ** 2; add(sfx, 2.02, w, 0.16)
add(sfx, 2.78, hp(noise(0.12, 30), 4), 0.1); add(sfx, 2.78, kick(0.2, 90, 60, 25), 0.08)
# a reverse swell into the cut, from "read"
L = int((CUT1 - TW[12]) * SR); sw = lp(rng.standard_normal(L), 25) * np.linspace(0, 1, L) ** 3; add(hook, TW[12], sw / np.abs(sw).max(), 0.12)
hook *= gate(-1, CUT1, 0.004)                    # hard cut: the room is gone on "It's"
sfx_hook_end = gate(-1, CUT1, 0.004); sfx *= sfx_hook_end
# ---- middle: black, one word at a time ----
mid += np.sin(2 * np.pi * note(26) * T) * 0.05 * gate(CUT1, CUT2, 0.05)
STRONG = {14: .55, 18: .6, 21: .5, 24: .6}
for i in range(14, 26):
    t0 = CUT1 if i == 14 else TW[i] - 0.03; g = STRONG.get(i, .22)
    add(mid, t0, kick(0.6 if g > .3 else 0.3), g)
    add(mid, t0, hp(noise(0.03, 120), 3), 0.06 if g > .3 else 0.035)
mid *= gate(-1, CUT2, 0.004)
# ---- payoff: bright ----
pad = np.zeros(N)
for m in [53, 57, 60, 65, 69]: pad += np.sin(2 * np.pi * note(m) * T) * (0.03 if m < 65 else 0.018)
pay += pad * np.clip((T - CUT2) / 0.06, 0, 1) * np.clip((DUR - T) / 0.8, 0, 1)
ARP = [65, 69, 72, 77, 72, 69]; step = 60 / 112 / 2; k = 0; t = CUT2
while t < DUR - 0.3:
    add(pay, t, tone(note(ARP[k % len(ARP)]), 0.35, 9, (1, .5, .2), 0.004), 0.05); k += 1; t += step
add(pay, CUT2, kick(0.5, 55, 60, 6), 0.35)                        # the cut lands
# the shutter on "picture", a swipe as the reels slide, the quiz tap + "correct" ding, a chime at the end
add(sfx, SNAP - 0.01, hp(noise(0.05, 80), 2), 0.22); add(sfx, SNAP + 0.06, hp(noise(0.04, 90), 2), 0.14); add(sfx, SNAP, kick(0.1, 200, 80, 40), 0.06)
L = int(0.3 * SR); sw = hp(lp(rng.standard_normal(L), 4), 30) * np.sin(np.linspace(0, np.pi, L)) ** 2; add(sfx, REEL_T + 0.44 * (QUIZ_T - REEL_T) - 0.05, sw, 0.05)   # the first reel slides up at 44-54% of the reels beat
add(sfx, QUIZ_T + 0.245, hp(noise(0.02, 150), 2), 0.12)
for j, m in enumerate([84, 88, 91]): add(sfx, QUIZ_T + 0.35 + j * 0.07, tone(note(m), 0.7, 5, (1, .25)), 0.07)
for j, m in enumerate([77, 81, 84, 89]): add(sfx, VEND + 0.35 + j * 0.09, tone(note(m), 1.2, 3, (1, .3)), 0.06)
# keep "Unspool" clean
U0, U1 = TW[34] - 0.1, TW[35] - 0.02
sfx *= 1 - gate(U0, U1, 0.04); pay *= 1 - 0.35 * gate(U0, U1, 0.06)
# ---- voice + ducking ----
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
env = lp(np.abs(v), 2205); duck = 1 - 0.45 * np.clip(env / (env.max() * 0.3), 0, 1)
bed = hook + pay
m = np.tanh(bed * 1.4) / np.tanh(1.4) * duck * 0.6 + mid * (0.7 + 0.3 * duck) + sfx * (0.6 + 0.4 * duck) + v
m *= np.minimum(1, (DUR - T) / 0.25); m /= np.abs(m).max() / 0.9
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
print("ok", round(DUR, 3), "cuts", round(CUT1, 3), round(CUT2, 3))
