# Original tense bed for "The Text · Part 5" (path B, you took the hoodie and went), adapted from the-text-part-2-walk's mix:
# D minor drone, a low heartbeat (quicker as Jake's lies pile up, silent for the Unspool beat, fastest from "Jake gets"),
# footsteps as you walk out of the library, a paper rustle for the note, sub hits + reverse swells on each twist, a sepia
# shimmer on the flashback, the class clapping, the shutter on "picture", a reel swipe and a quiz "correct" ding, a brighter
# lift after "Unspool", grade-card pops, phone pops and a buzz, a held suspense chord on the choice and a chime on the sign.
# Every sound sits on a word of the takes (web/tl.js, from build-vo.py). Nothing plays on the word "Unspool" itself.
# All synthesised here: no outside audio, no trend sound. Voice on top, bed ducks under it; -14 LUFS with a 4x-oversampled
# limiter at -3.3 dBFS (as in the-group-project), so the true peak stays about -3 dB after the AAC encode.
#   brand/ads/tools/.venv/bin/python brand/ads/the-text-part-5/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; JK = TL["jake"]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.3) * 30) / 30          # same as the page
SHOT = {"grab": TW[9] - 0.06, "pocket": TW[18] - 0.06, "read": TW[39] - 0.06, "left": TW[69] - 0.06, "jakesays": JK["start"] - 0.12, "claps": TW[96] - 0.06,
        "know": TW[102] - 0.06, "miapost": TW[145] - 0.06, "texts": TW[152] - 0.06}
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(15); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
UNS0, UNS1 = TW[117] - 0.1, TW[119] - 0.05          # "and Unspool": keep effects out of this window
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
# drone (D minor), with a brighter D minor triad lifting in after "Unspool" until "Jake gets"
for m, g in [(38, .05), (45, .035), (50, .025)]: bed += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
lift = ramp(TW[119], TW[134] - 0.1, 0.6)
for m in [62, 65, 69]: bed += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
# heartbeat: calm under the poll, quicker from the note, quicker again from the announcement, silent for the Unspool beat
def bpm_at(t):
    if t < TW[18]: return 84
    if t < TW[43]: return 100
    if t < TW[108]: return 112
    if t < TW[125]: return None
    if t < TW[134]: return 96
    if t < TW[161]: return 120
    return 126
t = 0.3
while t < VEND + 0.6:
    b = bpm_at(t)
    if b is None: t += 0.1; continue
    for o, g in [(0, .5), (0.16, .3)]:
        tt = np.arange(int(0.25 * SR)) / SR; add(bed, t + o, np.sin(2 * np.pi * (55 + 30 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18), g * 0.5)
    t += 60 / b
# footsteps as you walk out of the library (the page swings the legs with sin(t * 9): a step every pi / 9 s)
st = SHOT["grab"] + 0.3
while st < TW[16] - 0.1:
    tt = np.arange(int(0.12 * SR)) / SR; add(sfx, st, np.sin(2 * np.pi * (90 + 60 * np.exp(-tt * 40)) * tt) * np.exp(-tt * 35) * 0.6 + np.pad(lp(noise(0.06, 60), 6), (0, len(tt) - int(0.06 * SR))) * 0.25, 0.06)
    st += np.pi / 9
# the note crinkles out of the pocket: a short paper rustle
for k in range(6): add(sfx, SHOT["pocket"] + 0.5 + k * 0.12 + rng.random() * 0.04, np.diff(lp(noise(0.09, 30), 3), prepend=0) * 3, 0.05)
# sub hits + reverse swells on the twists
HITS = [TW[4], TW[20], TW[31], TW[42], TW[58], TW[68], TW[86], TW[88], JK["end"] - 0.1, TW[100], TW[136], TW[137], TW[141], TW[148], TW[156], TW[161]]
for th in HITS:
    L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
    tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
# flashback (right after you left): a soft shimmer
for k, m in enumerate([81, 84, 88]): add(sfx, SHOT["left"] + k * 0.05, tone(note(m), 0.9, 3, (1, .2)), 0.03)
# the class claps (dense at first, thinning out under "But here's what Jake doesn't know")
tc = SHOT["claps"] + 0.05
while tc < SHOT["know"] + 1.0:
    dens = 1.0 if tc < SHOT["know"] else max(0.0, 1 - (tc - SHOT["know"]) / 1.0)
    if rng.random() < dens: add(sfx, tc, lp(noise(0.05, 70), 2), 0.05 * (0.6 + 0.4 * rng.random()))
    tc += 0.035
# the phone: her chat pops up (read), Mia's story opens, the sticker lands, Jake's buzz + message
def pop(t0, m=79, g=0.07): add(sfx, t0, tone(note(m), 0.3, 12, (1, .3)), g)
pop(SHOT["read"] + 0.02); add(sfx, SHOT["read"] + 0.3, tone(note(62), 0.5, 6, (1, .4)), 0.05)
pop(SHOT["miapost"] + 0.02); pop(TW[148] - 0.08, 86, 0.06)
for k in range(2):
    tt = np.arange(int(0.16 * SR)) / SR; add(sfx, SHOT["texts"] + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
add(sfx, TW[156] - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, TW[156] + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
# the snap-a-page beat: shutter on "picture" (page: SNAP = TW[113] + 0.05), a soft reel swipe, the quiz tap + correct ding
SNAP, REEL_T, QUIZ_T = TW[113] + 0.05, TW[119] - 0.04, TW[124] - 0.04
add(sfx, SNAP, lp(noise(0.05, 80), 3), 0.22); add(sfx, SNAP + 0.06, lp(noise(0.07, 60), 4), 0.16)
for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):   # the reel appearing, then the swipe to reel 2 (page: drawReels(0.62 * k))
    if t0 < UNS1: continue
    L = int(0.22 * SR); w = lp(rng.standard_normal(L), 10) * np.sin(np.linspace(0, np.pi, L)) ** 2; add(sfx, t0, w, 0.05)
tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
# a bright little lift once "Unspool" has been said (never on the word)
for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, WE[118] + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
# grade cards: your 94 (bright), Jake's 86 (dull), the +10 sticker slap, the 96 (sour), the leaderboard
for k, m in enumerate([76, 81, 84]): add(sfx, TW[133] - 0.1 + k * 0.06, tone(note(m), 0.8, 4, (1, .3)), 0.06)
pop(TW[136] - 0.1, 64, 0.07)
add(sfx, TW[137] - 0.08, lp(noise(0.06, 50), 2), 0.18)
for m in [63, 66]: add(sfx, TW[140] - 0.05, tone(note(m), 0.7, 4, (1, .4)), 0.06)
# the choice: the cards pop, a held suspense chord, cut on the sign; chime
for i in (163, 170): add(sfx, TW[i] - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
for m in [50, 53, 56, 60]: add(bed, TW[161], tone(note(m), END_T - TW[161] + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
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
