# Original tense bed for "The Note · Part 2" (path A, show Coach the notebook), the mix of the-text-part-5/6 re-timed to this take:
# D minor drone, a low heartbeat (quicker as it gets worse, silent for the Unspool beat, fastest from the winner post),
# sub hits + reverse swells on each twist, quick footsteps as you run, a page flip and a thud for the empty notebook, a sob-
# sour chord for Skyler's tears, pops for her video and your squad's comment, a stamp for the D, the shutter on "picture", a reel swipe and a quiz "correct"
# ding, a bright chime for the 94 and a cheer swell, a paper rustle for the torn page, phone buzz + ding for Skyler's text, a held suspense
# chord on the choice and a chime on the sign. Every sound sits on a word of the takes (web/tl.js, from build-vo.py).
# Nothing plays on the word "Unspool" itself. All synthesised here: no outside audio, no trend sound.
# Voice on top, bed ducks under it; -14 LUFS with a 4x-oversampled limiter.
#   brand/ads/tools/.venv/bin/python brand/ads/rage-cheer-tryouts-part-2/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; VL = TL["villain"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(21); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(86) - 0.1, S(87) - 0.05          # "and Unspool": keep effects out of this window
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
# drone (D minor), with a brighter D minor triad lifting in after "Unspool" until the crash
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(S(87), S(100) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(10): return 92
    if t < S(38): return 104
    if t < S(75): return 112
    if t < S(93): return None
    if t < S(100): return 96
    if t < S(137): return 120
    return 126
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
# sub hits + reverse swells on the twists
HITS = [TW[4], S(14), S(23), VL["end"] - 0.1, S(27), S(35), S(46), S(49), S(65), S(108), S(113), S(124), S(127), S(136), S(137)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
# the poll: A ticks
pop(TW[3] - 0.03, 81, 0.05)
# a snatch and quick footsteps as you run
whoosh(S(0) + 0.35, 0.2, 0.06)
for k in range(6): add(sfx, S(5) + k * 0.22, lp(noise(0.05, 70), 6), 0.05)
# the notebook opens: a page flip, then a dull thud on "empty"
whoosh(S(10), 0.25, 0.05); pop(S(14) - 0.05, 60, 0.08)
# Skyler's tears: a sour chord; "AGAIN." tag
for m in [63, 66]: add(sfx, S(23) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.05)
add(sfx, S(27) - 0.05, lp(noise(0.06, 50), 2), 0.12)
# her video pops up, the comments tick up, your squad's comment lands
pop(S(38) - 0.06, 79, 0.06)
for k in range(8): add(sfx, S(46) + k * 0.11, tone(note(88 + (k % 3)), 0.08, 30, (1,)), 0.025)
pop(S(49) - 0.08, 86, 0.07)
# the grade check: a stamp on the D, another on OFF THE TEAM
add(sfx, S(59) - 0.1, lp(noise(0.08, 30), 3), 0.07); add(sfx, S(63) - 0.05, lp(noise(0.12, 25), 6), 0.16); add(sfx, S(66) - 0.08, lp(noise(0.12, 25), 6), 0.14)
# the snap-a-page beat: shutter on "picture", a soft reel swipe, the quiz tap + correct ding
SNAP, REEL_T, QUIZ_T = S(81) + 0.05, S(86) - 0.04, S(90) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(87) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
# the 94: bright chimes; back on varsity: a crowd swell
for k, m in enumerate([76, 81, 84, 88]): add(sfx, S(97) - 0.08 + k * 0.07, tone(note(m), 0.9, 4, (1, .3)), 0.06)
add(sfx, S(98) - 0.05, lp(noise(1.2, 2.5), 30), 0.06)
# the torn page: a paper rustle; each "I quit." a soft scratch
add(sfx, S(106) - 0.1, lp(noise(0.25, 12), 3), 0.07)
for i in (113, 115, 117): add(sfx, S(i) - 0.05, lp(noise(0.15, 20), 2), 0.04)
# the shrug and "my captain now": a sour low chord
for m in [50, 53, 56]: add(sfx, S(126) - 0.05, tone(note(m), 1.2, 2.5, (1, .4)), 0.05)
# her text: buzz + two-tone ding
TX = S(130) - 0.06
for k in range(2):
    tt = np.arange(int(0.16 * SR)) / SR; add(sfx, TX + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
add(sfx, S(134) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(134) + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
# the choice: the cards pop, a held suspense chord, cut on the sign; chime
for i in (139, 146): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(137), tone(note(m), END_T - S(137) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
for k, m in enumerate([76, 79, 84]): add(sfx, END_T + k * 0.08, tone(note(m), 1.5, 3), 0.1)
# keep the word "Unspool" clean: no effects there, the bed dips a little more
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
