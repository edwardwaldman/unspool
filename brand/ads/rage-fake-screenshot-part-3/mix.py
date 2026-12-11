# Original tense bed for "The Fake Screenshot · Part 3" (path B), the mix of the-text-part-5/6 re-timed to this take:
# D minor drone, a low heartbeat (quicker as everyone sides with Kayla, silent for the Unspool beat, fastest from "and Kayla"),
# a send whoosh and a delete blip for your post, a door, a sob under "Crying.", a stamp for the detention slip, a camera click for
# Kayla's selfie and like-pops climbing to 300, a buzz for Mom's text, a bell for the Spanish final, sub hits + reverse swells on
# each twist, the shutter on "picture", a reel swipe and a quiz "correct" ding, a brighter lift after "Unspool", dings for your
# 100, a sour chord for Kayla's 61 turning into her trip, phone buzz + ding for her text, a held suspense chord on the choice and a
# chime on the sign. Every sound sits on a word of the takes (web/tl.js, from build-vo.py). Nothing plays on the word "Unspool".
# All synthesised here: no outside audio, no trend sound. Voice on top, bed ducks under it; -14 LUFS, 4x-oversampled limiter.
#   brand/ads/tools/.venv/bin/python brand/ads/rage-fake-screenshot-part-3/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; VL = TL["villain"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(23); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = S(93) - 0.1, S(95) - 0.05        # "and Unspool": keep effects out of this window
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
# drone (D minor), with a brighter D minor triad lifting in after "Unspool" until "both"
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(S(95), S(115) - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def bpm_at(t):
    if t < S(8): return 92
    if t < S(35): return 104
    if t < S(69): return 116
    if t < S(101): return None if t >= S(83) - 0.1 else 104
    if t < S(115): return 96
    if t < S(135): return 122
    return 128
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
def crowd(t0, d, g, rate=3.0):   # a murmuring crowd: band-limited noise, swelling
    L = int(d * SR); x = lp(rng.standard_normal(L), 18) - lp(rng.standard_normal(L), 60); tt = np.arange(L) / SR
    env = np.minimum(1, tt / 0.25) * np.minimum(1, (d - tt) / 0.4) * (0.7 + 0.3 * np.sin(2 * np.pi * rate * tt)); add(sfx, t0, x * env, g)
# sub hits + reverse swells on the twists
HITS = [TW[3], S(8), S(15), S(22), VL["end"] - 0.1, S(41), S(50), S(59), S(65), S(69), S(115), S(120), S(123), S(130), S(135)]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
pop(TW[3] - 0.03, 84, 0.05)                      # the poll: B ticks on "tell"
pop(S(0) - 0.05, 79, 0.05)                       # the real chat on your phone
for k in range(5): add(sfx, S(8) + 0.3 + k * 0.3, lp(noise(0.06, 60), 8), 0.05)   # Bri's footsteps
pop(S(22) - 0.05, 83, 0.05); pop(S(26), 86, 0.04) # Bri's message
for m in [61, 64]: add(sfx, VL["end"] - 0.1, tone(note(m), 0.9, 3, (1, .4)), 0.05)   # the betrayal: a sour chord
add(sfx, S(41) - 0.08, lp(noise(0.08, 40), 3), 0.1); add(sfx, S(41) - 0.08, tone(note(40), 0.4, 10, (1, .5)), 0.08)   # off the trip: a stamp
for m in [63, 66]: add(sfx, S(50) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.06)      # your seat goes to Bri
add(sfx, S(51), lp(noise(0.04, 90), 3), 0.12); pop(S(53), 79, 0.06)                  # Kayla's post
for k in range(8): pop(S(59) - 0.1 + k * 0.12, 84 + (k % 3), 0.035)                  # likes climb to 500
def buzz(t0):
    for k in range(2):
        tt = np.arange(int(0.16 * SR)) / SR; add(sfx, t0 + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
buzz(S(62) - 0.06); add(sfx, S(65) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.06)
pop(S(75) - 0.1, 76, 0.05)                       # the appeal card
SNAP, REEL_T, QUIZ_T = S(89) + 0.05, S(93) - 0.04, S(98) - 0.04
shutter(SNAP)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
    if t0 < UNS1: continue
    whoosh(t0, 0.22, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(94) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
for k, m in enumerate([84, 88, 91]): add(sfx, S(104) - 0.05 + k * 0.09, tone(note(m), 0.6, 6, (1, .3)), 0.05)   # 5/5
add(sfx, S(110) - 0.05, tone(note(88), 0.5, 7, (1, .3)), 0.06)                     # back on
for m in [63, 66]: add(sfx, S(121) - 0.05, tone(note(m), 0.9, 3, (1, .4)), 0.06)    # roommates
for m in [61, 64]: add(sfx, S(124) - 0.05, tone(note(m), 0.8, 3, (1, .4)), 0.05)    # captain
buzz(S(126) - 0.06); add(sfx, S(130) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(130) + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
for i in (137, 143): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, S(135), tone(note(m), END_T - S(135) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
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
