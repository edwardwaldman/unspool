# Original tense bed for "The Text · Part 3" (re-timed from The Essay · Part 3b): D minor drone, a ticking clock pulse,
# a low heartbeat, a locker slam, sub hits + reverse swells on each twist, a paper swish when the tests land, the camera
# shutter and a brighter lift when Unspool appears, a bright chime on your A, a phone buzz for her text, a held suspense
# chord on the choice and a light chime on the end sign. The voice sits on top; the bed ducks under it; -14 LUFS.
#   cd brand/ads/the-text-part-3 && ../tools/.venv/bin/python mix.py   (reads vo.wav, writes mix.wav)
import os, subprocess, sys, numpy as np, soundfile as sf
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
# re-voiced 2026-12-06 (brand/ads/tools/retime.py): times below are in the old voice's timeline; R() moves them to the new one
_A = json.load(open(os.path.join(HERE, "retime.json")))["anchors"]
def R(x):
    if x <= _A[0][1]: return x + _A[0][0] - _A[0][1]
    if x >= _A[-1][1]: return x + _A[-1][0] - _A[-1][1]
    return float(np.interp(x, [o for _, o in _A], [n for n, _ in _A]))
D = sys.argv[1] if len(sys.argv) > 1 else "."; SR = 44100; DUR = R(23.5); N = int(SR * DUR); bed = np.zeros(N); rng = np.random.default_rng(7); tt = np.arange(N) / SR
END_OLD = 22.25; END = R(END_OLD)  # the sign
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
# drone: D minor (D2 + A2 + F3), slowly beating; it drops out under the end sign
fade = np.clip((END - tt) / 0.15, 0, 1)
for f, g in ((note(38), .16), (note(45), .08), (note(53), .05), (note(38) * 1.003, .1)):
    bed += np.sin(2 * np.pi * f * tt) * g * (0.8 + 0.2 * np.sin(tt * 0.7)) * fade
# clock tick on eighths at 120 BPM, heartbeat on beats 1 and 1-and (quieter on the bus, back for the grades)
for i in range(int(DUR / 0.25)):
    t0 = i * 0.25
    if t0 >= END: break
    calm = 0.5 if R(12.3) < t0 < R(14.5) else 1
    add(bed, t0, lp(noise(0.03, 120), 1) * (1 if i % 2 == 0 else .6), 0.05 * calm, False)
    if i % 4 == 0: add(bed, t0, sub(0.3), 0.22 * calm, False); add(bed, t0 + 0.18, sub(0.25), 0.13 * calm, False)
# the locker slams shut (a metal clank: a noise burst + two inharmonic rings)
add(bed, 1.95, lp(noise(0.25, 30), 3), 0.55); add(bed, 1.95, sub(0.5), 0.45)
for f in (312, 487, 755): add(bed, 1.95, tone(f, 0.6, 9, (1, .3)), 0.07)
# twists: reverse swell into a sub hit + low cluster
# hits: "no notes" / "the chem final" / "blank page" / "Jake gets a D" / "can we talk?" / the choice
for t in (R(x) for x in (3.892, 6.654, 8.448, 17.038, 18.334, 20.136)):
    add(bed, t - 0.6, swell(0.6), 0.16, False); add(bed, t, sub(1.4), 0.75, False); add(bed, t, lp(noise(1.2, 3), 4), 0.12, False)
    for m in (38, 39, 45): add(bed, t, tone(note(m + 12), 1.6, 1.4, (1, .4)), 0.05, False)
# the test papers land: a soft paper swish
add(bed, 6.62, lp(noise(0.35, 9), 6) * np.sin(np.linspace(0, np.pi, int(0.35 * SR))), 0.22)
# the shutter: snapping page 212 (a short click and a softer second click, like a phone camera)
add(bed, 11.3, lp(noise(0.05, 90), 2), 0.5); add(bed, 11.36, lp(noise(0.04, 120), 3), 0.3)
# Unspool moment: a brighter lift (D major arpeggio, plucked) on "unspool dot c c", carried over the bus
for i, m in enumerate([62, 66, 69, 74, 69, 66, 69, 74, 78, 74, 69, 74, 66, 69, 74, 78]):
    add(bed, R(12.44) + i * 0.13, tone(note(m), 0.4, 7, (1, .5, .2)), 0.07, False)
add(bed, 12.44, tone(note(50), 2.2, 1, (1, .4, .2), 0.2), 0.12)
# your A: a bright two-note chime
add(bed, 16.02, tone(note(81), 0.9, 4, (1, .3)), 0.1); add(bed, 16.12, tone(note(86), 1.0, 4, (1, .3)), 0.1)
# her text: two short phone buzzes
for t in (17.95, 18.12):
    d = np.arange(int(0.11 * SR)) / SR; add(bed, t, np.sign(np.sin(2 * np.pi * 150 * d)) * lp(np.ones(len(d)), 200), 0.06)
# the choice: held suspense chord swelling, then cut to silence on the end sign
t = np.arange(int(SR * (END - R(20.136)))) / SR; env = (t / t[-1]) ** 1.5
for m in (50, 53, 56, 62): add(bed, 20.136, np.sin(2 * np.pi * note(m) * t) * env, 0.05)
add(bed, END_OLD, tone(note(86), 1.1, 3, (1, .3)), 0.12); add(bed, END_OLD, tone(note(81), 1.1, 3, (1, .3)), 0.08); add(bed, END_OLD, sub(0.8), 0.4)
# voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.45 * np.clip(envv / (envv.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.55 + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
# loudness-normalised to -14 LUFS like the Part 2 mix (the Essay template sat near -21)
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", str(SR), f"{D}/mix.wav"], check=True); os.remove(f"{D}/pre.wav")
print("ok", round(len(vw) / SR, 2))
