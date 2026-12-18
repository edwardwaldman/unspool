# Original music + sound for useless-sleep, all made here (no outside audio, no song, nothing modelled on any track): a light
# plucked "curious" loop at 110 bpm under the question, a soft lullaby (music box) under "Day one, you go to sleep", a sad
# slide-down horn on "fail" with a thud for the RIP, then a bright groove for the turn (a camera shutter on "picture", a whoosh
# for the PDF, a rising chime after "Unspool"). The voice on top, the bed ducks under it and dips on "Unspool". -14 LUFS with a
# 4x-oversampled limiter at -3.3 dBFS.   brand/ads/tools/.venv/bin/python mix.py   (reads vo.wav, web/tl.js; writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";")); W = TL["words"]
DUR = TL["loop"]; N = int(round(SR * DUR)); T = np.arange(N) / SR; rng = np.random.default_rng(7)
at = lambda s: next(w for w in W if w["text"].lower().strip(",.?!") == s)
tD, tF, tO, tP, tPDF, tU = at("day")["start"], at("fail")["start"], at("or")["start"], at("picture")["start"], at("pdf")["start"], at("unspool")
note = lambda m: 440 * 2 ** ((m - 69) / 12)
bed, sfx = np.zeros(N), np.zeros(N)
def add(buf, t0, x, g):
    i0 = int(round(t0 * SR)); x = x[:max(0, N - i0)]; buf[i0:i0 + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .4), att=0.003): t = np.arange(int(SR * d)) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * np.minimum(1, t / att) * np.exp(-t * dec)
def hp(x, n=2): return x - np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def kick(): k = np.arange(int(SR * .2)) / SR; return np.sin(2 * np.pi * (50 + 100 * np.exp(-k * 30)) * k) * np.exp(-k * 12)
B = 60 / 110
# 1) the question: a curious plucked line (staccato, a little sneaky)
line = [60, 63, 67, 66, 65, 63, 62, 63]
k = 0; t = 0.0
while t < tD - 0.05: add(bed, t, tone(note(line[k % 8]), .2, 14, (1, .5, .2)), .16); add(bed, t, tone(note(36 + (0 if k % 4 < 2 else 3)), .3, 8), .14 if k % 2 == 0 else 0); t += B / 2; k += 1
# 2) day one -> sleep: a music-box lullaby
box = [76, 72, 74, 71, 72, 69, 71, 67]; t = tD; k = 0
while t < tF - 0.1: add(bed, t, tone(note(box[k % 8]), 1.0, 4, (1, .1, .3)), .09); t += B * 0.75; k += 1
# 3) fail: a sad slide-down horn and a thud
d = 0.9; tt = np.arange(int(SR * d)) / SR; fr = note(58) * 2 ** (-(tt / d) * 7 / 12) * (1 + 0.01 * np.sin(2 * np.pi * 6 * tt))
horn = sum(a * np.sin(2 * np.pi * np.cumsum(fr * (i + 1)) / SR) for i, a in enumerate([1, .6, .4, .25])) * np.minimum(1, tt / 0.03) * np.minimum(1, (d - tt) / 0.15)
add(sfx, tF + 0.05, horn, .16); add(sfx, tF + 0.02, kick(), .5)
# 4) the turn: a bright groove
t = tO; k = 0
while t < DUR - 0.02:
    add(bed, t, kick(), .45 if k % 2 == 0 else .28)
    if k % 2: add(bed, t, hp(noise(.1, 35)), .14)
    add(bed, t + B / 2, hp(noise(.03, 120)), .05)
    root = [48, 45, 41, 43][(k // 4) % 4]; add(bed, t, tone(note(root), .3, 10, (1, .5, .2)), .12)
    if k % 4 == 0:
        for m in (root + 24, root + 28 if root != 45 else root + 27, root + 31): add(bed, t, tone(note(m), 2.0, 1.8, (1, .2), .06), .02)
    t += B; k += 1
sh = np.zeros(int(SR * .12)); sh[:300] = hp(rng.standard_normal(300)); sh[2600:2900] = hp(rng.standard_normal(300)) * .7
add(sfx, tP, sh, .35)
n = int(SR * .3); tt = np.arange(n) / SR; add(sfx, tPDF - 0.08, hp(rng.standard_normal(n), 3) * np.sin(np.pi * tt / .3) ** 2, .2)
for j, m in enumerate([79, 83, 86, 91]): add(sfx, tU["end"] + j * .05, tone(note(m), .9, 4.5, (1, .25)), .07)
U0, U1 = tU["start"] - .08, tU["end"]
gate = np.clip(np.minimum(T - U0, U1 - T) / .03, 0, 1); sfx *= 1 - gate; bed *= 1 - .3 * gate
fade = np.clip((DUR - T) / 0.4, 0, 1); bed *= fade
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
env = np.convolve(np.abs(v), np.ones(2205) / 2205, "same"); duck = 1 - .5 * np.clip(env / (env.max() * .3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * .55 + sfx * (.6 + .4 * duck) + v
m /= np.abs(m).max() / .9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
def lufs(p): r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; return float(r.rsplit("I:", 1)[1].split("LUFS")[0])
g = -14 - lufs(f"{D}/pre.wav")
for _ in range(6):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.68:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), f"{D}/mix.wav"], check=True)
    e = -14 - lufs(f"{D}/mix.wav")
    if abs(e) < .1: break
    g += e
os.remove(f"{D}/pre.wav"); x, _ = sf.read(f"{D}/mix.wav"); print("ok", round(len(x) / SR, 3), "s, peak", round(20 * np.log10(np.abs(x).max()), 2), "dBFS")
