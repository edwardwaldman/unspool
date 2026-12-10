# Original tense bed for "The Text · Part 7" (path B, fake notes), the same mix as the-text-part-6 re-timed to this take:
# D minor drone, a low heartbeat (quicker as Jake sells the notes and the class fails, silent for the Unspool beat, fastest
# from the extra credit), a tick for the winning option, a paper slide on "slip", a cash-register ka-ching on "sells", a pop
# for every name on Jake's sales list, pencil scratches as the class writes your fake answers, a thud per zero, a falling
# tone on "lowest", a paper rustle as Mr. Hale holds up the page, sub hits + reverse swells on each twist, a sour chord on
# "won't look at you", the shutter on "picture", a reel swipe and a quiz "correct" ding, a brighter lift after "Unspool",
# four check dings for the phases, a bright chord on "everyone passes", a slap as the extra credit goes to Jake, a ka-ching
# on the $140, phone buzz + ding for his text, a held suspense chord on the choice and a chime on the sign. Every sound sits
# on a word of the takes (web/tl.js, from build-vo.py). Nothing plays on the word "Unspool" itself. All synthesised here: no
# outside audio, no trend sound. Voice on top, bed ducks under it; -14 LUFS with a 4x-oversampled limiter at -3.3 dBFS, so
# the true peak stays about -3 dB after the AAC encode.
#   brand/ads/tools/.venv/bin/python brand/ads/the-text-part-7/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; JK = TL["jake"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(17); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(92) - 0.1, S(93) - 0.05            # "Unspool": keep effects out of this window
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
# drone (D minor), with a brighter D minor triad lifting in after "Unspool" until the extra credit goes to Jake
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(S(93), S(115) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(14): return 88
    if t < S(37): return 100
    if t < S(81): return 112
    if t < S(99): return None
    if t < S(115): return 96
    if t < S(146): return 120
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
# sub hits + reverse swells on the twists
HITS = [TW[O - 1], S(8), S(14), S(21), S(37), S(53), JK["end"] - 0.1, S(55), S(61), S(77), S(115), S(123), S(129), S(146)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
# the poll: B ticks on "give"
pop(TW[3] - 0.03, 81, 0.06)
# you slip the page in; he sells: ka-ching; the sales list, a pop per name, then "28 SOLD"; Mia's five
whoosh(S(2), 0.35, 0.05); rustle(S(6), 0.2, 0.04)
kaching(S(15) - 0.05)
L0, L1 = S(17) - 0.06, S(21) - 0.05
for i in range(8): pop(L0 + i * (L1 - L0) / 8 + 0.02, 84 + (i % 2) * 2, 0.045)
add(sfx, L1, tone(note(76), 0.6, 4, (1, .4)), 0.07)
kaching(S(25) - 0.05, 0.05)
# Friday's quiz: the board; pencil scratches as everyone writes your fake answers
for k, m in enumerate([67, 71]): add(sfx, S(29) - 0.05 + k * 0.1, tone(note(m), 0.4, 6, (1, .3)), 0.04)
tw0 = S(30)
while tw0 < S(37) - 0.2:
    add(sfx, tw0, np.diff(lp(noise(0.06, 50), 2), prepend=0) * 2, 0.03 * (0.6 + 0.4 * rng.random())); tw0 += 0.11 + 0.05 * rng.random()
for k in (33, 34, 35): pop(S(k) - 0.05, 72, 0.03)
# 28 zeros: a thud per card, then the x 28; lowest: a falling tone
Z0 = S(37) - 0.06
for i in range(5): add(sfx, Z0 + i * 0.12 + 0.05, tone(note(43), 0.35, 10, (1, .5)), 0.09)
add(sfx, Z0 + 0.72, tone(note(64), 0.5, 6, (1, .3)), 0.06)
tt = np.arange(int(0.9 * SR)) / SR; add(sfx, S(40) - 0.05, np.sin(2 * np.pi * (520 * np.exp(-tt * 1.6)) * tt) * np.exp(-tt * 2.5), 0.05)
# Mr. Hale holds up the page
rustle(S(49) - 0.05, 0.3, 0.06)
# even Mia won't look at you: a sour chord; "Monday": the board
for m in [63, 66]: add(sfx, S(63) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.05)
for k, m in enumerate([67, 71]): add(sfx, S(71) - 0.05 + k * 0.1, tone(note(m), 0.4, 6, (1, .3)), 0.04)
# the snap-a-page beat: shutter on "picture" (page: SNAP = S(87) + 0.05), a soft reel swipe, the quiz tap + correct ding
SNAP, REEL_T, QUIZ_T = S(87) + 0.05, S(93) - 0.04, S(98) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(92) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
# Monday: a check ding per phase; the retest: a bright chord; Mia smiles: a soft chime
for k in (101, 103, 104, 105): add(sfx, S(k) - 0.05, tone(note(88), 0.5, 7, (1, .3)), 0.06)
for m in [74, 78, 81]: add(sfx, S(108) - 0.05, tone(note(m), 1.0, 3, (1, .3)), 0.04)
for k, m in enumerate([86, 90]): add(sfx, S(112) - 0.05 + k * 0.12, tone(note(m), 0.7, 4, (1, .2)), 0.035)
# the extra credit: the card pops, a slap as it goes to Jake; the $140: coin ticks while it counts, a ka-ching
pop(S(119) - 0.1, 76, 0.05)
add(sfx, S(123) - 0.05, lp(noise(0.06, 50), 2), 0.16); whoosh(S(123), 0.3, 0.05)
K0 = S(129) - 0.06 + 0.15
for i in range(7): add(sfx, K0 + i * (S(136) - K0) / 7, tone(note(93), 0.12, 30, (1,)), 0.03)
kaching(S(136) - 0.02, 0.06)
# his text: buzz + two-tone ding
TX = S(137) - 0.06
for k in range(2):
    tt = np.arange(int(0.16 * SR)) / SR; add(sfx, TX + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
add(sfx, S(141) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(141) + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
# the choice: the cards pop, a held suspense chord, cut on the sign; chime
for i in (148, 155): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(146), tone(note(m), END_T - S(146) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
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
