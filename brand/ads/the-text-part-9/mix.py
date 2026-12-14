# Original tense bed for "The Text · Part 9" (path "both": expose Mia + make Jake pay back your $140), the Part 8 mix
# re-timed to this take: D minor drone, a low heartbeat (quicker as the class turns to Jake, slower while he pays you back,
# silent for the Unspool beat, fastest from "but that night"), a tick for each option on the PREVIOUSLY card, a projector
# click, a buzz per forwarded photo, sub hits + reverse swells on each twist, a paper rip as the test comes off the wall,
# coin ticks as the $140 comes back, the shutter on "picture", a reel swipe and a quiz "correct" ding, a brighter lift after
# "Unspool", a ding for your hundred and a sour tone for Jake's forty, a laugh-ish burst of pops, message buzzes for Mia's and
# Jake's texts, a held suspense chord on the choice and a chime on the sign. Every sound sits on a word of the takes (web/tl.js, from build-vo.py). Nothing plays
# on the word "Unspool" itself. All synthesised here: no outside audio, no trend sound. Voice on top, bed ducks under it;
# -14 LUFS with a 4x-oversampled limiter at -3.3 dBFS, so the true peak stays about -3 dB after the AAC encode.
#   brand/ads/tools/.venv/bin/python brand/ads/the-text-part-9/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; JK = TL["jake"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(17); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(82) - 0.1, S(83) - 0.05            # "Unspool": keep effects out of this window
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
# drone (D minor), with a brighter D minor triad lifting in after "Unspool" until "but so does Jake"
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(S(83), S(117) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(21): return 88
    if t < S(41): return 104
    if t < S(71): return 92
    if t < S(89): return None
    if t < S(117): return 96
    if t < S(142): return 120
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
def kaching(t0, g=0.06): add(sfx, t0, lp(noise(0.05, 70), 2), g * 1.2); add(sfx, t0 + 0.05, tone(note(91), 0.5, 6, (1, .5, .2)), g); add(sfx, t0 + 0.12, tone(note(96), 0.7, 5, (1, .4, .2)), g)
def rustle(t0, d=0.25, g=0.06):
    for k in range(int(d / 0.05)): add(sfx, t0 + k * 0.05, np.diff(lp(noise(0.06, 40), 3), prepend=0) * 3, g * (0.6 + 0.4 * rng.random()))
def buzz(t0, n=2, g=0.05):
    for k in range(n):
        tt = np.arange(int(0.16 * SR)) / SR; add(sfx, t0 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), g)
# sub hits + reverse swells on the twists
HITS = [TW[O - 1], S(15), S(20), S(26), S(38), S(46), JK["end"] - 0.1, S(106), S(125), S(139), S(142)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
# the poll: A ticks on "do", B on "both"
pop(TW[3] - 0.03, 79, 0.06); pop(TW[4] - 0.03, 83, 0.06)
# the chat goes up on the projector: a click + hum; a buzz per forwarded photo
add(sfx, S(9) - 0.02, lp(noise(0.03, 120), 2), 0.12); add(sfx, S(9), tone(note(45), 0.9, 2.5, (1, .5)), 0.03)
for k in (11, 14, 16): buzz(S(k) - 0.05, 1, 0.04)
# Mr. Hale sees it: a bright two-note; the test comes off the wall: a paper rip
for k, m in enumerate([74, 79]): add(sfx, S(32) - 0.05 + k * 0.1, tone(note(m), 0.5, 5, (1, .3)), 0.04)
rustle(S(38), 0.35, 0.07)
# Jake counts it out: a coin tick per few fives as the $140 comes back, a kaching on "fives"
K0, K1 = S(48), S(60)
for i in range(10): add(sfx, K0 + i * (K1 - K0) / 10, tone(note(93), 0.12, 30, (1,)), 0.03)
kaching(S(61) - 0.02, 0.06)
# retest Monday: a soft bell
for k, m in enumerate([67, 71]): add(sfx, S(66) - 0.05 + k * 0.1, tone(note(m), 0.4, 6, (1, .3)), 0.04)
# the snap-a-page beat: shutter on "picture" (page: SNAP = S(77) + 0.05), a soft reel swipe, the quiz tap + correct ding
SNAP, REEL_T, QUIZ_T = S(77) + 0.05, S(83) - 0.04, S(88) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(82) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
# sent to no one: Mia's two messages buzz, a lock click on "no one"
for k in (89, 92): buzz(S(k) - 0.05, 1, 0.035)
add(sfx, S(96) - 0.03, lp(noise(0.02, 140), 2), 0.12)
# Monday: a bright ding for your hundred, a sour tone for Jake's forty; the class laughs: a burst of little pops
add(sfx, S(101) - 0.05, tone(note(88), 0.5, 7, (1, .3)), 0.06)
for m in [74, 78, 81]: add(sfx, S(101) - 0.05, tone(note(m), 1.0, 3, (1, .3)), 0.03)
for m in [55, 58]: add(sfx, S(105) - 0.05, tone(note(m), 0.8, 3, (1, .4)), 0.05)
for i in range(9): pop(S(116) - 0.1 + i * 0.09 + rng.random() * 0.03, 76 + int(rng.random() * 10), 0.035)
# Mia's texts and Jake's text: buzz + ding
buzz(S(120) - 0.05, 2, 0.05)
for k in (123, 126): add(sfx, S(k) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.05)
TX = S(131) - 0.06
buzz(TX + 0.05, 2, 0.05)
add(sfx, S(135) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(135) + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
# the choice: the cards pop, a held suspense chord, cut on the sign; chime
for i in (144, 150): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(142), tone(note(m), END_T - S(142) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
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
