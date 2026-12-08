# Original light comedy bed for "The Chip Crunch": a dry pizzicato pattern in C major over a plucked walking bass
# (100 BPM), chip crunches synced to every hand-to-mouth of the eating loop on the page (eat(): phase = t*1.6*speed),
# a ticking clock that whirrs while the hands spin, key taps and an email whoosh on "them" / "again", a burst of
# whooshes on "forty", a doorbell "ding dong" on the doorstep, a shutter and pops on the Unspool beat, and sub hits on
# "crunching" and "Social anxiety".
# The music drops out on "And the kid next to you?" so only the crunching is left. Every sound sits on a word of
# the take (web/tl.js, from build-vo.py). The voice sits on top; the bed ducks under it; -14 LUFS. No outside audio.
#   brand/ads/tools/.venv/bin/python brand/ads/the-chip-crunch/mix.py   (reads vo.wav, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]
VEND = TL["voice_end"]; CARD = VEND + 0.55; DUR = CARD + 1.6          # same as the page
S = lambda i: TW[i] - 0.05                                            # shot starts, same as the page's SH
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(7); tt = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .5, .25), att=0.004):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec)
    return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def hp(x, n): return x - lp(x, n)
def sub(d=1.0): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (40 + 80 * np.exp(-t * 16)) * t) * np.exp(-t * 3)
def whoosh(d=0.35, up=True):
    t = np.arange(int(SR * d)) / SR; x = rng.standard_normal(len(t)); env = np.sin(np.pi * t / d) ** 2
    return lp(hp(x, 6), 3) * env
def crunch(big=1.0):
    # a chip crunch: a cluster of short, bright crackles (high-passed noise grains) over ~120 ms
    out = np.zeros(int(0.16 * SR))
    for _ in range(int(9 + 6 * big)):
        a = int(rng.uniform(0, 0.11) * SR); g = noise(rng.uniform(0.004, 0.012), rng.uniform(250, 500)); g = lp(hp(g, 4), 2)
        out[a:a + len(g)] += g[:len(out) - a] * rng.uniform(0.3, 1.0)
    return out
# ---- music: C major pizzicato, 100 BPM, out from "And the kid next to you?" until the card
BEAT = 0.6; STOP = S(85)
prog = [(48, (60, 64, 67)), (53, (60, 65, 69)), (55, (59, 62, 67)), (48, (60, 64, 67))]   # C F G C
for i in range(int(STOP / BEAT)):
    t0 = i * BEAT; root, ch = prog[(i // 4) % 4]
    add(bed, t0, tone(note(root - 12 + (0, 7, 12, 7)[i % 4]), 0.5, 7, (1, .35, .1)), 0.22)               # walking bass
    if i % 2 == 1: [add(bed, t0 + k * 0.012, tone(note(m), 0.25, 16, (1, .45, .2)), 0.07) for k, m in enumerate(ch)]
    if i % 4 == 3: add(bed, t0 + 0.3, tone(note(ch[-1] + 12), 0.2, 18, (1, .3)), 0.05)
fade = np.clip((STOP - tt) / 0.06, 0, 1); bed *= fade
# ---- the crunches: one per hand-to-mouth (phase 0.38) plus two chews, for every shot the page shows eating
UA, UZ = TW[67], TL["words"][67]["end"]                            # "Unspool": no crunch under the brand name
EAT = [(0, S(4), 0, 1, 1.0), (S(4), S(11), 0.2, 1.25, 1.2), (S(11), S(15), 0, 1, 0.8), (S(15), S(20), 0, 1, 0.9),
       (S(20), S(27), 0, 1.6, 0.8), (S(27), S(36), 0, 1, 0.9), (S(36), S(42), 0, 1, 0.45),             # him
       (TW[63] - 0.05, S(64), 0, 1.2, 1.3), (S(64), S(82), 0, 1.2, 0.7), (S(82), S(85), 0, 1.4, 1.1), (S(85), S(91), 0, 1.2, 1.2), (S(91), CARD, 0, 1.1, 1.3)]  # you
for a, z, off, sp, g in EAT:
    k0 = int(np.floor((a + off) * 1.6 * sp)) - 1
    for k in range(k0, k0 + 40):
        for ph, gg in ((0.38, 1.0), (0.5, 0.45), (0.62, 0.35)):
            t = (k + ph) / (1.6 * sp) - off
            if a <= t < z - 0.02 and not (UA - 0.2 < t < UZ + 0.05): add(sfx, t, crunch(gg), 0.4 * g * gg)   # keep "Unspool" clear
# ---- clock: ticks every half second under "three hours", whirring faster as the hands spin; again on "all day"
for a, z in ((S(20), S(27)), (S(82), S(85))):
    t = a; step = 0.25
    while t < z: add(sfx, t, hp(noise(0.02, 160), 3), 0.2); t += step; step = max(0.05, step * 0.86)
# ---- the emails: key taps, a whoosh on "them" and on "again", then a burst for "forty"
for k in range(14): add(sfx, S(36) + 0.05 + k * 0.07, hp(noise(0.015, 260), 3), 0.18 + 0.06 * (k % 2))
for t in (TW[39] + 0.05, TW[41] + 0.15): add(sfx, t - 0.1, whoosh(0.4), 0.35)
for k in range(6): add(sfx, S(42) + k * 0.16, whoosh(0.22), 0.28)
for k in range(16): add(sfx, S(42) + k * 0.05, hp(noise(0.012, 300), 3), 0.16)
# ---- "longer than your history essay": a small sting on "essay"
for m in (60, 63, 67): add(bed, TW[48], tone(note(m), 0.9, 4, (1, .5, .3)), 0.06)
# ---- the doorbell: ding dong (bell partials) on the doorstep, then a hit when the door opens on the boxes
for t, m in ((S(49) + 0.02, 76), (S(49) + 0.42, 72)):
    add(sfx, t, tone(note(m), 1.2, 2.6, (1, 0, .5, 0, .25)) + 0.4 * tone(note(m) * 2.76, 1.2, 6, (1,)), 0.16)
add(sfx, S(49) + 0.55, sub(0.9), 0.45); add(sfx, S(49) + 0.3, whoosh(0.4), 0.2)   # door swings open
# ---- hits: "crunching" (you join in) and "Social anxiety" (the punchline), chime on the card
add(sfx, TW[63], sub(1.0), 0.6)
add(sfx, TW[91], sub(1.3), 0.75); add(sfx, TW[91], lp(noise(0.8, 4), 6), 0.08)
# ---- the Unspool beat: a small lift on "Unspool", the camera shutter on "picture", a pop for the reels and the quiz
SNAP = TW[71] + 0.05; REEL = TW[76] - 0.05; QUIZ = TW[81] - 0.05
for i, m in enumerate([72, 76, 79, 84]): add(bed, UZ + 0.02 + i * 0.09, tone(note(m), 0.4, 7, (1, .5, .2)), 0.06)
add(sfx, SNAP, lp(noise(0.05, 90), 2), 0.5); add(sfx, SNAP + 0.06, lp(noise(0.04, 120), 3), 0.3)
add(sfx, REEL, tone(note(88), 0.3, 12, (1, .3)), 0.07); add(sfx, QUIZ + 0.25, tone(note(91), 0.35, 10, (1, .3)), 0.08)
add(bed, CARD, tone(note(84), 1.0, 3, (1, .3)), 0.1); add(bed, CARD + 0.12, tone(note(91), 1.0, 3, (1, .3)), 0.08)
# ---- voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); act = np.clip(envv / (envv.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * (1 - 0.5 * act) * 0.5 + sfx * (1 - 0.3 * act) * 0.6 + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
# loudness: measure, gain to -14 LUFS, then a 4x-oversampled brickwall limiter at -2.5 dBFS so the true peak stays under -1 dB
def lufs(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(r.rsplit("I:", 1)[1].split("LUFS")[0])
g = -14 - lufs(f"{D}/pre.wav")
for _ in range(4):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.75:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), f"{D}/mix.wav"], check=True)
    e = -14 - lufs(f"{D}/mix.wav")
    if abs(e) < 0.15: break
    g += e
os.remove(f"{D}/pre.wav")
print("ok", round(DUR, 3))
