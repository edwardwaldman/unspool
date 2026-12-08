# Original bed and sound effects for "The group project". Every sound sits on a word of the take (web/tl.js, from build-vo.py):
# a light, bouncy plucked-marimba loop (C major, 112 BPM) under the setup that goes flat and quiet for the two silent weeks,
# classroom murmur on the hook, a message "send" and crickets in the dead group chat, a soft tick per day as the counter runs,
# keyboard taps and a click per slide, a clock tick at 2 a.m., projector hum on presentation day, a "hmm?" pluck on the
# question, a bright ding on Jake's A, a low thud on your B, a descending "deflate" sting on the teacher's note, three message
# pops when the chat wakes up and a chime on the end card. The voice sits on top; the bed ducks under it; -14 LUFS.
# No outside audio, no trend sound.
#   brand/ads/tools/.venv/bin/python brand/ads/the-group-project/mix.py   (reads vo.wav, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]
VEND = WE[-1] + 0.55; CHAT2 = VEND + 0.25; CARD = CHAT2 + 1.75; DUR = CARD + 1.6      # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(23); tt = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .5, .25), att=0.005):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec)
    return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def hp(x, n): return x - lp(x, n)
def sub(d=1.0, f0=45): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (f0 + 60 * np.exp(-t * 16)) * t) * np.exp(-t * 3.2)
def gate(a, z, ramp=0.12): return np.clip((tt - a) / ramp, 0, 1) * np.clip((z - tt) / ramp, 0, 1)
def marimba(f, d=0.35): return tone(f, d, 11, (1, .0, .18, .0, .06), 0.002)

# ---- music: plucked marimba loop, C - Am - F - G, 112 BPM (eighths), with a soft bass
BEAT = 60 / 112 / 2; CH = [(60, 64, 67, 72), (57, 60, 64, 69), (53, 57, 60, 65), (55, 59, 62, 67)]
PAT = [0, 2, 1, 3, 2, 1, 3, 2]
def loop(a, z, g, flat=0.0):
    i = 0; t0 = a
    while t0 < z:
        bar = int((t0 - a) / (BEAT * 8)) % 4; c = CH[bar]; m = c[PAT[i % 8]]
        add(bed, t0, marimba(note(m + 12) * (1 - flat)), g * (1 if i % 2 == 0 else .7))
        if i % 4 == 0: add(bed, t0, tone(note(c[0] - 24) * (1 - flat), BEAT * 3.5, 3, (1, .3)), g * 0.9)
        i += 1; t0 = a + i * BEAT
# setup: hook and the first line
loop(0, TW[7], 0.11)
# the silent two weeks: the loop drops out, crickets
# slides: the loop comes back with a determined push (a little busier, ticks on top)
loop(TW[12], TW[18] - 0.05, 0.1)
# presentation day to the answer: loop again, quieter under the classroom
loop(TW[21], TW[34], 0.075)
# the answer to the grades: a small "of course" lift, then everything stops for the A / B
loop(TW[34], TW[38] + 0.4, 0.08)

# ---- classroom murmur on the hook and presentation day (band-limited noise, lightly modulated)
mur = lp(hp(rng.standard_normal(N), 60), 6) * (0.75 + 0.25 * np.sin(tt * 2.3) * np.sin(tt * 0.9 + 1))
bed += mur * 0.04 * (gate(0, TW[4] - 0.05) + gate(TW[21], TW[29] - 0.05) * 0.7 + gate(TW[29], TW[38], 0.2) * 0.35)
# projector hum on presentation day
bed += (np.sin(2 * np.pi * 120 * tt) * 0.5 + np.sin(2 * np.pi * 240 * tt) * 0.2) * 0.012 * gate(TW[21], TW[38])

# ---- dead group chat: your message whooshes out, then crickets and a soft tick per day
t = np.arange(int(0.22 * SR)) / SR; add(sfx, TW[4] - 0.04, np.sin(2 * np.pi * (500 + 1600 * t / t[-1]) * t) * np.exp(-t * 9) * np.minimum(1, t / 0.01), 0.07)
for k in range(9):                                            # crickets: chirp trains at ~4.5 kHz
    c0 = TW[7] + 0.15 + k * 0.52
    if c0 > TW[12] - 0.25: break
    for j in range(3):
        d = np.arange(int(0.035 * SR)) / SR; add(bed, c0 + j * 0.06, np.sin(2 * np.pi * 4500 * d) * np.sin(np.pi * d / d[-1]), 0.025)
for d in range(1, 14):                                        # the DAY counter ticks over (same formula as the page)
    t0 = TW[7] + d / 13.99 * (TW[12] - 0.3 - TW[7])
    add(sfx, t0, tone(note(84), 0.08, 40, (1,)), 0.03)

# ---- slides: keyboard taps, and a click every time the slide count goes up
a, z = TW[12], TW[18] - 0.15
k = 0; t0 = a
while t0 < z:
    add(sfx, t0, hp(noise(0.018, 220), 3), 0.07 + 0.03 * rng.random()); k += 1; t0 = a + k * 0.075 + 0.02 * rng.random()
for s in range(2, 13):
    t0 = a + (s - 1) / 11.99 * (z - a)
    add(sfx, t0, hp(noise(0.012, 300), 2), 0.25); add(sfx, t0 + 0.02, tone(1800, 0.03, 120, (1,)), 0.05)

# ---- 2 a.m.: three clock ticks and a low tired swell
for i in range(3): add(sfx, TW[18] - 0.02 + i * 0.4, hp(noise(0.02, 180), 2), 0.2); add(sfx, TW[18] + 0.2 + i * 0.4, hp(noise(0.02, 220), 2), 0.12)
add(bed, TW[18], tone(note(41), 1.4, 1.6, (1, .5, .2), 0.15), 0.12)

# ---- Jake has never seen the slides: a questioning two-note pluck; the teacher's question: one quiet "hmm?" pluck
add(sfx, TW[25], marimba(note(67), 0.5), 0.12); add(sfx, TW[25] + 0.18, marimba(note(70), 0.5), 0.12)
add(sfx, TW[32], marimba(note(74), 0.5), 0.1); add(sfx, TW[32] + 0.15, marimba(note(76), 0.5), 0.1)
# Jake answers perfectly: a smug little sparkle on "perfectly"
for i, m in enumerate((84, 88, 91, 96)): add(sfx, TW[37] + i * 0.05, tone(note(m), 0.35, 9, (1, .2)), 0.05)

# ---- grades: a bright ding on "A", a low thud on "B"
add(sfx, TW[44], tone(note(88), 1.0, 3.5, (1, .35, .1)), 0.16); add(sfx, TW[44], tone(note(95), 0.8, 4, (1, .2)), 0.08)
add(sfx, TW[48], sub(0.9, 40), 0.6); add(sfx, TW[48], lp(noise(0.35, 10), 12), 0.12)
for m in (36, 43): add(sfx, TW[48], tone(note(m), 0.8, 3, (1, .5)), 0.08)

# ---- the teacher's note: a descending "deflate" sting (a sliding square-ish tone, drooping down a fifth)
d = VEND - 0.25 - TW[49]; t = np.arange(int(d * SR)) / SR
f = note(64) * 2 ** (-(7 / 12) * (t / t[-1]) ** 0.8); ph = 2 * np.pi * np.cumsum(f) / SR
st = lp(np.tanh(np.sin(ph) * 2.2), 6) * np.minimum(1, t / 0.03) * np.clip((t[-1] - t) / 0.2, 0, 1)
add(sfx, TW[49], st, 0.07)
add(sfx, TW[49], tone(note(48), 2.2, 1.0, (1, .4), 0.05), 0.08)

# ---- the chat wakes up: three message pops (the page shows them at CHAT2 + 0.15 + i * 0.42)
for i in range(3):
    t0 = CHAT2 + 0.15 + i * 0.42; tp = np.arange(int(0.09 * SR)) / SR
    add(sfx, t0, np.sin(2 * np.pi * (900 + 700 * tp / tp[-1]) * tp) * np.exp(-tp * 30), 0.13)
# a little cheeky loop under the chat, then the end-card chime
loop(CHAT2, CARD - 0.05, 0.08)
add(sfx, CARD, tone(note(84), 1.2, 2.8, (1, .3)), 0.11); add(sfx, CARD + 0.12, tone(note(91), 1.2, 2.8, (1, .3)), 0.09)
add(bed, CARD, tone(note(48), 1.5, 1.5, (1, .4, .2), 0.05), 0.1)

# ---- voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.5 * np.clip(envv / (envv.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.4) / np.tanh(1.4) * duck * 0.6 + sfx * (0.6 + 0.4 * duck) + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
# loudness: measure, gain to -14 LUFS, then a 4x-oversampled brickwall limiter at -3.3 dBFS (headroom for the AAC encode) so the true peak stays under -1 dB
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
