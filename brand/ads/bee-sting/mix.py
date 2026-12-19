# Sound for the bee-sting ad, all synthesized here (no outside audio): a buzzing bee under the hook, a low hit on the
# cut to black, a soft 96 bpm pulse with a whoosh on every screen cut, a stamp thud on "WATCH THEM.", an end chord.
# Ducks under the voice (voice.wav from tools/vo.py). -14 LUFS-ish, peak limited. Writes mix.wav.
import json, os
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); SR = 48000; DUR = 23.4
v, vsr = sf.read(f"{H}/voice.wav", always_2d=False)
if v.ndim > 1: v = v.mean(1)
if vsr != SR: v = np.interp(np.arange(int(len(v) * SR / vsr)) / SR, np.arange(len(v)) / vsr, v)
N = int(DUR * SR); t = np.arange(N) / SR; m = np.zeros(N); rng = np.random.default_rng(7)
def put(x, at, g=1.0):
    i = int(at * SR); j = min(N, i + len(x));
    if j > i: m[i:j] += g * x[: j - i]
def env(n, a=0.005, d=0.2):
    k = np.arange(n) / SR; return np.minimum(1, k / a) * np.exp(-k / d)
# bee buzz 0-4.43 s: a 220 Hz sawtooth wobble, band-limited, fading out at the cut
bt = t[t < 4.43]; f = 220 + 9 * np.sin(2 * np.pi * 5.3 * bt); ph = np.cumsum(2 * np.pi * f / SR)
buzz = sum(np.sin(k * ph) / k for k in range(1, 9)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * bt) ** 2)
buzz *= np.minimum(1, bt / 0.3) * np.minimum(1, (4.43 - bt) / 0.15); put(buzz, 0, 0.07)
# low hit on the cut to black
k = np.arange(int(0.9 * SR)) / SR; put(np.sin(2 * np.pi * (55 - 20 * k) * k) * np.exp(-k / 0.35), 4.43, 0.55)
# pulse 96 bpm from 7.72 s to the end card: kick + soft hat
beat = 60 / 96
for b in np.arange(7.72, 18.9, beat):
    kk = np.arange(int(0.3 * SR)) / SR; put(np.sin(2 * np.pi * (90 * np.exp(-kk * 18) + 45) * kk) * np.exp(-kk / 0.12), b, 0.32)
    put(rng.standard_normal(int(0.05 * SR)) * env(int(0.05 * SR), 0.001, 0.015), b + beat / 2, 0.05)
# whoosh on each screen cut
CUTS = [7.72, 8.05, 9.03, 9.57, 10.21, 11.1, 11.82, 12.52, 13.3, 14.23, 15.05, 15.69, 16.47, 17.4]
for c in CUTS:
    n = int(0.22 * SR); w = rng.standard_normal(n); w = np.convolve(w, np.ones(12) / 12, "same")
    put(w * np.sin(np.pi * np.arange(n) / n) ** 2, c - 0.08, 0.09)
# stamp thud on WATCH THEM.
k = np.arange(int(0.6 * SR)) / SR; put(np.sin(2 * np.pi * 70 * k) * np.exp(-k / 0.18) + 0.3 * rng.standard_normal(len(k)) * np.exp(-k / 0.03), 18.56, 0.5)
# end chord (A major, soft) on the end card
k = np.arange(int(4.4 * SR)) / SR
chord = sum(np.sin(2 * np.pi * fr * k) for fr in (220, 277.18, 329.63, 440)) / 4 * np.minimum(1, k / 0.05) * np.exp(-k / 1.8)
put(chord, 18.95, 0.22)
# duck music under the voice
vv = np.zeros(N); vv[: min(N, len(v))] = v[:N]
e = np.convolve(np.abs(vv), np.ones(int(0.08 * SR)) / int(0.08 * SR), "same")
m *= 1 - 0.45 * np.clip(e / (e.max() + 1e-9) * 4, 0, 1)
out = vv * 1.0 + m
# loudness to about -14 LUFS (RMS proxy over speech) and a peak limit of -1 dBFS
rms = np.sqrt(np.mean(out[np.abs(out) > 1e-4] ** 2)); out *= 10 ** (-17 / 20) / (rms + 1e-9)
pk = np.max(np.abs(out)); out = np.tanh(out / 0.89) * 0.89 if pk > 0.89 else out
sf.write(f"{H}/mix.wav", np.stack([out, out], 1).astype(np.float32), SR)
print(f"mix.wav {DUR}s peak {20*np.log10(np.max(np.abs(out))):.1f} dBFS")
