# Original tense bed for "The Ticket · Part 2" (path A, post her texts), the mix of the-text-part-5/6 re-timed to this take:
# D minor drone, a low heartbeat (quicker as it gets worse, silent for the Unspool beat, fastest from Lexi's claim),
# sub hits + reverse swells on each twist, a send swoosh for your post, a sour chord when Lexi laughs, three soft ticks for her
# unsent texts, a thud when she removes you, a sepia shimmer for seven years, pops and like-ticks for Bree's post, whispers in
# the hallway, a paper pop for the project, a thud for "0 slides", the shutter on "picture", a reel swipe and a quiz "correct"
# ding, a bright chime for the 97, a sour chord when Señora believes her, a pop for Bree's comment, phone buzz + dings for
# Lexi's text, a held suspense chord on the choice and a chime on the sign. Every sound sits on a word of the takes (web/tl.js).
# Nothing plays on the word "Unspool" itself. All synthesised here: no outside audio, no trend sound.
# Voice on top, bed ducks under it; -14 LUFS with a 4x-oversampled limiter.
#   brand/ads/tools/.venv/bin/python brand/ads/rage-concert-ticket-part-2/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; VL = TL["villain"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(21); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(95) - 0.1, S(96) - 0.05          # "and Unspool": keep effects out of this window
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
lift = ramp(S(97), S(109) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(9): return 92
    if t < S(47): return 104
    if t < S(85): return 112
    if t < S(103): return None
    if t < S(109): return 96
    if t < S(144): return 120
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
HITS = [TW[3], S(9), S(20), VL["end"] - 0.1, S(28), S(36), S(46), S(64), S(71), S(80), S(109), S(122), S(133), S(144)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
# the poll: A ticks
pop(TW[3] - 0.03, 81, 0.05)
# your post: a send swoosh on "post"
whoosh(S(2) - 0.05, 0.25, 0.06); pop(S(5), 84, 0.05)
# Lexi laughs: a sour chord; her side of the chat pops in
for m in [63, 66]: add(sfx, S(11) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.05)
pop(S(14) - 0.06, 79, 0.06)
# "She unsent every one": three soft ticks
for k in range(3): add(sfx, S(24) + k * 0.16, tone(note(76 - 3 * k), 0.12, 25, (1,)), 0.04)
# she removes you: a dull thud
add(sfx, S(36) - 0.05, lp(noise(0.12, 25), 6), 0.14)
# seven years: a soft sepia shimmer
for k, m in enumerate([69, 72, 76]): add(sfx, S(42) - 0.1 + k * 0.12, tone(note(m), 1.2, 2.5, (1, .2)), 0.025)
# Bree's post: a pop, the likes tick up
pop(S(47) - 0.08, 79, 0.06)
for k in range(8): add(sfx, S(54) + k * 0.1, tone(note(88 + (k % 3)), 0.08, 30, (1,)), 0.025)
# the hallway: whispers
add(sfx, S(58), lp(noise(1.6, 1.6), 60), 0.05)
# the project: a paper pop; "a single slide": a thud
pop(S(73) - 0.08, 77, 0.06); add(sfx, S(82) - 0.05, lp(noise(0.12, 25), 6), 0.12)
# the snap-a-page beat: shutter on "picture", a soft reel swipe, the quiz tap + correct ding
SNAP, REEL_T, QUIZ_T = S(91) + 0.05, S(96) - 0.04, S(100) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(97) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
# the 97: bright chimes
for k, m in enumerate([76, 81, 84, 88]): add(sfx, S(108) - 0.08 + k * 0.07, tone(note(m), 0.9, 4, (1, .3)), 0.06)
# Señora believes her: a sour low chord; "for both of you": a pop
for m in [50, 53, 56]: add(sfx, S(120) - 0.05, tone(note(m), 1.2, 2.5, (1, .4)), 0.05)
pop(S(124) - 0.06, 74, 0.06)
# Bree's comment: a pop
pop(S(130) - 0.08, 86, 0.06)
# Lexi's text: buzz + a ding per line
TX = S(133) - 0.06
for k in range(2):
    tt = np.arange(int(0.16 * SR)) / SR; add(sfx, TX + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
add(sfx, S(137) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(141) - 0.1, tone(note(83), 0.5, 7, (1, .2)), 0.06)
# the choice: the cards pop, a held suspense chord, cut on the sign; chime
for i in (146, 152): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(144), tone(note(m), END_T - S(144) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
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
