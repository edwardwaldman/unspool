# Part 3 (path B) re-timing of the original tense bed for "The Essay" (choose-your-path story ad): D minor drone, a ticking clock pulse, a low heartbeat,
# sub hits + reverse swells on each twist, a brighter lift when Unspool appears, a held suspense chord on the choice,
# and a light chime on the end sign. The voice sits on top; the bed ducks under it.
import sys, numpy as np, soundfile as sf, subprocess, json
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
# re-voiced 2026-12-06 (brand/ads/tools/retime.py): times below are in the old voice's timeline; R() moves them to the new one
_A = json.load(open(os.path.join(HERE, "retime.json")))["anchors"]
def R(x):
    if x <= _A[0][1]: return x + _A[0][0] - _A[0][1]
    if x >= _A[-1][1]: return x + _A[-1][0] - _A[-1][1]
    return float(np.interp(x, [o for _, o in _A], [n for n, _ in _A]))
D = sys.argv[1]; SR = 44100; DUR = R(21.5); N = int(SR * DUR); bed = np.zeros(N); rng = np.random.default_rng(7); tt = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g, warp=True):
    a = int((R(t0) if warp else t0) * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .5, .25), att=0.005):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec)
    return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def sub(d=1.2): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (38 + 70 * np.exp(-t * 14)) * t) * np.exp(-t * 2.6)
def swell(d=0.6): t = np.arange(int(SR * d)) / SR; return lp(rng.standard_normal(len(t)), 8) * (t / d) ** 2.5
# drone: D minor (D2 + A2 + F3), slowly beating
for f, g in ((note(38), .16), (note(45), .08), (note(53), .05), (note(38) * 1.003, .1)):
    bed += np.sin(2 * np.pi * f * tt) * g * (0.8 + 0.2 * np.sin(tt * 0.7))
# clock tick on eighths at 120 BPM, heartbeat on beats 1 and 1-and
for i in range(int(DUR / 0.25)):
    t0 = i * 0.25
    if t0 > R(20.35): break
    add(bed, t0, lp(noise(0.03, 120), 1) * (1 if i % 2 == 0 else .6), 0.05, False)
    if i % 4 == 0: add(bed, t0, sub(0.3), 0.22, False); add(bed, t0 + 0.18, sub(0.25), 0.13, False)
# twists: reverse swell into a sub hit + low cluster
# hits: Jake stands / off his phone / A / B / "for copying" / his name / 10,000 likes / the choice
for t in (R(x) for x in (5.253, 7.27, 10.036, 10.803, 11.165, 13.169, 14.103, 18.795)):
    add(bed, t - 0.6, swell(0.6), 0.16, False); add(bed, t, sub(1.4), 0.75, False); add(bed, t, lp(noise(1.2, 3), 4), 0.12, False)
    for m in (38, 39, 45): add(bed, t, tone(note(m + 12), 1.6, 1.4, (1, .4)), 0.05, False)
# Unspool moment: a brighter lift (D major arpeggio, plucked) on "unspool dot cc"
for i, m in enumerate([62, 66, 69, 74, 69, 66, 69, 74, 78, 74, 69, 74]):
    add(bed, R(16.62) + i * 0.12, tone(note(m), 0.4, 7, (1, .5, .2)), 0.07, False)
add(bed, 16.62, tone(note(50), 1.8, 1, (1, .4, .2), 0.2), 0.12)
# the shutter: snapping the page (a short click and a softer second click, like a phone camera)
add(bed, 17.05, lp(noise(0.05, 90), 2), 0.5); add(bed, 17.11, lp(noise(0.04, 120), 3), 0.3)
# the choice: held suspense chord swelling, then cut to silence on the end sign
t = np.arange(int(SR * (R(20.35) - R(18.75)))) / SR; env = (t / t[-1]) ** 1.5
for m in (50, 53, 56, 62): add(bed, 18.75, np.sin(2 * np.pi * note(m) * t) * env, 0.05)
add(bed, 20.35, tone(note(86), 1.1, 3, (1, .3)), 0.12); add(bed, 20.35, tone(note(81), 1.1, 3, (1, .3)), 0.08); add(bed, 20.35, sub(0.8), 0.4)
# voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.45 * np.clip(envv / (envv.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.55 + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
# loudness-normalised to -14 LUFS like The Text mixes (this bed used to sit near -21)
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", str(SR), f"{D}/mix.wav"], check=True); os.remove(f"{D}/pre.wav")
print("ok", len(vw) / SR)
