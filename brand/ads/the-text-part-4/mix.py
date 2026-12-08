# Original tense bed for "The Text · Part 4" (the Part 3 bed: D minor drone, ticking clock pulse, low heartbeat), with
# sub hits on "read", "nothing", "Jake reads it", "hoodie" and the choice, two phone buzzes for Mia's texts, a quiet
# library hush, the camera shutter, a bright lift on "unspool dot c c", key taps when Jake types it in, a held suspense
# chord on the choice and a chime on the sign. Every sound sits on a word of the take (web/tl.js, from build-vo.py).
# The voice sits on top; the bed ducks under it; -14 LUFS. No outside audio.
#   brand/ads/tools/.venv/bin/python brand/ads/the-text-part-4/mix.py   (reads vo.wav, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; JW = [w["start"] for w in TL["jake"]["words"]]
VEND = TW[-1] + 0.35; END = VEND + 0.95; CARD = END + 1.75; DUR = CARD + 1.3     # same as the page
BUZZ = [TW[5] + 0.02, TW[6] + 0.4]; SNAP = TW[17] + 0.05
N = int(SR * DUR); bed = np.zeros(N); rng = np.random.default_rng(11); tt = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .5, .25), att=0.005):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec)
    return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def sub(d=1.2): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (38 + 70 * np.exp(-t * 14)) * t) * np.exp(-t * 2.6)
def swell(d=0.6): t = np.arange(int(SR * d)) / SR; return lp(rng.standard_normal(len(t)), 8) * (t / d) ** 2.5
# drone: D minor, slowly beating; out under the sign
fade = np.clip((END - tt) / 0.15, 0, 1)
for f, g in ((note(38), .16), (note(45), .08), (note(53), .05), (note(38) * 1.003, .1)): bed += np.sin(2 * np.pi * f * tt) * g * (0.8 + 0.2 * np.sin(tt * 0.7)) * fade
# clock tick on eighths at 120 BPM, heartbeat on 1 and 1-and; softer in the library while the reels play
for i in range(int(DUR / 0.25)):
    t0 = i * 0.25
    if t0 >= END: break
    calm = 0.5 if TW[21] < t0 < TW[25] else 1
    add(bed, t0, lp(noise(0.03, 120), 1) * (1 if i % 2 == 0 else .6), 0.05 * calm)
    if i % 4 == 0: add(bed, t0, sub(0.3), 0.22 * calm); add(bed, t0 + 0.18, sub(0.25), 0.13 * calm)
# library hush: a soft, filtered room tone from "next morning" to the choice
a, z = TW[9], TW[45]; h = lp(lp(rng.standard_normal(int((z - a) * SR)), 40), 40); h *= np.minimum(1, np.arange(len(h)) / (0.3 * SR)) * np.minimum(1, (len(h) - np.arange(len(h))) / (0.3 * SR))
add(bed, a, h / (np.abs(h).max() + 1e-9), 0.05)
# hits: "read" / "nothing" / "Jake reads it" / "hoodie" / the choice
for t in (TW[4], TW[8], TW[25], TW[44], TW[45]):
    add(bed, t - 0.6, swell(0.6), 0.16); add(bed, t, sub(1.4), 0.75); add(bed, t, lp(noise(1.2, 3), 4), 0.12)
    for m in (38, 39, 45): add(bed, t, tone(note(m + 12), 1.6, 1.4, (1, .4)), 0.05)
# Mia's texts: two phone buzzes on the desk (a rattling square wave through a low-pass)
for t in BUZZ:
    for k in range(2):
        d = np.arange(int(0.13 * SR)) / SR; add(bed, t + k * 0.17, lp(np.sign(np.sin(2 * np.pi * 150 * d)), 30) * np.minimum(1, d / 0.01), 0.09)
# the shutter on "page"
add(bed, SNAP, lp(noise(0.05, 90), 2), 0.5); add(bed, SNAP + 0.06, lp(noise(0.04, 120), 3), 0.3)
# Unspool moment: a brighter lift (D major arpeggio) on "unspool dot c c"
for i, m in enumerate([62, 66, 69, 74, 69, 66, 69, 74, 78, 74, 69, 74]): add(bed, TW[31] + i * 0.13, tone(note(m), 0.4, 7, (1, .5, .2)), 0.07)
add(bed, TW[31], tone(note(50), 2.2, 1, (1, .4, .2), 0.2), 0.12)
# also a small lift when the reels appear
add(bed, TW[21], tone(note(74), 0.6, 5, (1, .4)), 0.06); add(bed, TW[21] + 0.1, tone(note(78), 0.6, 5, (1, .4)), 0.05)
# Jake types it in: ten soft key taps
for k in range(10): add(bed, TW[35] + k * 0.06, lp(noise(0.02, 200), 2), 0.12 + 0.04 * (k % 2))
# the choice: held suspense chord swelling, then cut on the sign
t = np.arange(int(SR * (END - TW[45]))) / SR; env = (t / t[-1]) ** 1.5
for m in (50, 53, 56, 62): add(bed, TW[45], np.sin(2 * np.pi * note(m) * t) * env, 0.05)
add(bed, END, tone(note(86), 1.1, 3, (1, .3)), 0.12); add(bed, END, tone(note(81), 1.1, 3, (1, .3)), 0.08); add(bed, END, sub(0.8), 0.4)
add(bed, CARD, tone(note(74), 1.0, 3, (1, .3)), 0.08); add(bed, CARD + 0.1, tone(note(81), 1.0, 3, (1, .3)), 0.07)
# voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.45 * np.clip(envv / (envv.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.55 + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", str(SR), f"{D}/mix.wav"], check=True); os.remove(f"{D}/pre.wav")
print("ok", round(DUR, 3))
