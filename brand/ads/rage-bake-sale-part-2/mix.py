# Original tense bed for "The Bake Sale · Part 2" (path "both"), the mix of the-text-part-5/6 re-timed to this take:
# D minor drone, a low heartbeat (quicker as Harper turns it around, silent for the Unspool beat, fastest from the award),
# a zip for the bag, a hollow "empty" tone, a phone pop and a ticking counter for your video, a dismissive sour chord, a locker
# clank as the door swings open on the cash box, a sepia shimmer for the flashback, a crowd murmur, pops for the post and its
# likes, sub hits + reverse swells on each twist, the shutter on "picture", a reel swipe and a quiz "correct" ding, a brighter
# lift after "Unspool", chimes for the 100, a bus engine hum, a fanfare turned sour for the award, claps, phone buzz + ding for
# her text, a held suspense chord on the choice and a chime on the sign. Every sound sits on a word of the takes (web/tl.js,
# from build-vo.py). Nothing plays on the word "Unspool" itself. All synthesised here: no outside audio, no trend sound.
# Voice on top, bed ducks under it; -14 LUFS with a 4x-oversampled limiter at -3.3 dBFS.
#   brand/ads/tools/.venv/bin/python brand/ads/rage-bake-sale-part-2/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; VL = TL["villain"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(21); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(87) - 0.1, S(89) - 0.05          # "and Unspool": keep effects out of this window
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(S(89), S(105) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(9): return 88
    if t < S(31): return 100
    if t < S(77): return 112
    if t < S(95): return None
    if t < S(105): return 96
    if t < S(141): return 120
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
HITS = [TW[4], S(11), S(30), S(43), S(46), VL["end"] - 0.1, S(48), S(54), S(59), S(70), S(118), S(123), S(129), S(140), S(141)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
# the poll: both options tick
pop(TW[3] - 0.03, 76, 0.05); pop(TW[4] - 0.03, 81, 0.05)
# the bag's zip, then a hollow "empty" tone
L = int(0.35 * SR); add(sfx, S(6), lp(rng.standard_normal(L), 2) * (0.5 + 0.5 * np.sign(np.sin(np.arange(L) / SR * 2 * np.pi * 60))) * np.sin(np.linspace(0, np.pi, L)), 0.04)
add(sfx, S(11) - 0.05, tone(note(57), 0.9, 3, (1, .2)), 0.05)
# your video: a pop, the counter ticking up to 200
pop(S(12) - 0.06, 79, 0.06)
for k in range(10): add(sfx, S(21) - 0.05 + k * 0.08, tone(2400, 0.02, 120, (1,)), 0.025)
# "anyone can film cupcakes": a sour chord
for m in [63, 66]: add(sfx, S(29) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.05)
# the locker door clanks open on the cash box
add(sfx, S(37) + 0.05, lp(noise(0.2, 18), 4), 0.12); add(sfx, S(37) + 0.05, tone(180, 0.5, 6, (1, .6, .3)), 0.05)
# sepia flashback shimmer
for k, m in enumerate([81, 84, 88]): add(sfx, S(47) - 0.06 + k * 0.05, tone(note(m), 0.9, 3, (1, .2)), 0.03)
# the cafeteria murmurs
L = int(1.4 * SR); add(sfx, S(50), lp(rng.standard_normal(L), 40) * np.sin(np.linspace(0, np.pi, L)), 0.12)
# Harper's post pops up; the likes tick
pop(S(55) - 0.06, 79, 0.06)
for k in range(8): pop(S(60) - 0.05 + k * 0.09, 84 + (k % 3), 0.025)
# "off the trip": a low thud already in HITS; "unless": a small lift
for k, m in enumerate([74, 79]): add(sfx, S(71) - 0.05 + k * 0.1, tone(note(m), 0.5, 5, (1, .3)), 0.04)
# the snap-a-page beat: shutter on "picture" (page: SNAP = S(83) + 0.05), a soft reel swipe, the quiz tap + correct ding
SNAP, REEL_T, QUIZ_T = S(83) + 0.05, S(87) - 0.04, S(91) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(88) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
# the 100: bright chimes
for k, m in enumerate([76, 81, 84, 88]): add(sfx, S(99) - 0.08 + k * 0.07, tone(note(m), 0.9, 4, (1, .3)), 0.06)
# the bus: an engine hum under the whole bus section
bus_env = ramp(S(105) - 0.1, S(141), 0.4); bed += np.sin(2 * np.pi * 48 * T) * 0.03 * bus_env * (0.8 + 0.2 * np.sin(T * 11))
# the award: a little fanfare that turns sour, then claps
for k, m in enumerate([72, 76, 79, 84]): add(sfx, S(115) - 0.08 + k * 0.08, tone(note(m), 0.6, 5, (1, .3)), 0.04)
for m in [63, 66]: add(sfx, S(121) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.05)
for k in range(14): add(sfx, S(124) + k * 0.13 + 0.03 * rng.random(), lp(noise(0.03, 120), 2), 0.05)
# her text: buzz + two-tone ding
TX = S(130) - 0.06
for k in range(2):
    tt = np.arange(int(0.16 * SR)) / SR; add(sfx, TX + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
add(sfx, S(134) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(138) - 0.1, tone(note(83), 0.5, 7, (1, .2)), 0.06)
# the choice: the cards pop, a held suspense chord, cut on the sign; chime
for i in (144, 149): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(141), tone(note(m), END_T - S(141) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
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
