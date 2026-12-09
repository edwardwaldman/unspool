# Original bed and sound effects for "One Reel Before Bed". Everything is synthesised here: no outside audio, no trend sound.
# Every sound sits on a word of the takes (web/tl.js, from build-vo.py), at the same times as the page.
#   - a soft, sad solo piano (C major, I-V-vi-IV: C-G-Am-F, 70 BPM): bass on the bar, a slow arpeggio and a simple
#     melody in the warm parts; it thins out to a few notes for the mystery, the confrontation and the airport, comes back
#     for the twist, the seven days and the ending, and lands on a rolled C chord with a soft swell under "Told you";
#   - a phone buzz and a glow shimmer each time a phone lights up (her room at 2 a.m., her phone on his desk, his phone at
#     2 a.m.), a message pop for her "go to sleep" text, a quiet clock while he lies awake;
#   - the snap-a-page beat: the shutter on "picture", the quiz tap and a "correct" ding (nothing under "Unspool", so the word
#     stays clear; an earlier ad's transcript heard "Unschool" when upload ticks sat under it);
#   - a soft low hit on "7 DAYS", a paper thud on the F, a tick as the day counter turns over, a gentle airport ambience
#     (murmur, air hum, a distant two-tone PA chime), a notification chime for each NEW REEL, a bright ding on the A, the
#     photo's shutter and send, and a chime on the end card.
# The bed ducks under the voices. Loudness as in the-group-project/mix.py: measure, gain to -14 LUFS, 4x-oversampled limiter at -3.3 dBFS.
#   brand/ads/tools/.venv/bin/python brand/ads/one-reel-before-bed/mix.py   (reads vo.wav and web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
from scipy.signal import fftconvolve
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]
VEND = WE[-1] + 0.35; CARD = VEND + 0.75; DUR = CARD + 2.2                 # same as the page
N = int(SR * DUR); piano = np.zeros(N); pad = np.zeros(N); amb = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(9); tt = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
shot = lambda w: TW[w] - 0.06
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def env(n, att=0.005, dec=6): t = np.arange(n) / SR; return np.minimum(1, t / att) * np.exp(-t * dec)
def tone(f, d, dec=6, h=(1, .5, .25), att=0.005):
    t = np.arange(int(SR * d)) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env(len(t), att, dec)
def noise(d, dec=6): n = int(SR * d); return rng.standard_normal(n) * env(n, 0.001, dec)
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def hp(x, n): return x - lp(x, n)
def gate(a, z, ramp=0.3): return np.clip((tt - a) / ramp, 0, 1) * np.clip((z - tt) / ramp, 0, 1)

# ---- the piano: two slightly detuned strings per note, inharmonic partials that die away faster the higher they are, a felt hammer
def key(m, vel=1.0, d=3.2):
    f0 = note(m); t = np.arange(int(SR * d)) / SR; x = np.zeros(len(t)); dec = 0.9 + (m - 48) * 0.035
    for n, a in enumerate((1, .42, .22, .12, .07, .04), start=1):
        fn = n * f0 * np.sqrt(1 + 0.0004 * n * n)
        for det in (-0.7, 0.7): x += a * np.sin(2 * np.pi * fn * (1 + det / 1731) * t + n) * np.exp(-t * (dec + 0.55 * n)) * 0.5
    x *= np.minimum(1, t / 0.004); hn = lp(noise(0.03, 120), 4)[:len(x)]; x[:len(hn)] += hn * 0.04
    x *= np.clip((d - t) / 0.25, 0, 1)
    return x * vel * (0.85 if m > 72 else 1.0)
BEAT = 60 / 70; BAR = 4 * BEAT
CH = [(48, 64, 67, 72, 76), (43, 62, 67, 71, 74), (45, 64, 69, 72, 76), (41, 65, 69, 72, 77)]     # C, G, Am, F: bass, then right-hand tones
MEL = [[(0, 76, 2), (2, 79, 1), (3, 76, 1)], [(0, 74, 3), (3, 71, 1)], [(0, 72, 2), (2, 76, 2)], [(0, 69, 2), (2, 72, 1.5), (3.5, 74, .5)]]
FULL = [(0, TW[53] - 0.2), (TW[97] - 0.2, TW[117] - 0.2), (TW[149] - 0.2, TW[164] - 0.2), (TW[183] - 0.2, TW[216])]   # warm parts; the rest is sparse
MELODY = [(0, TW[19]), (TW[97] - 0.2, TW[117] - 0.2), (TW[183] - 0.2, TW[216])]
END = TW[216]                                                   # the grid stops; the final chord lands on "Told you"
inside = lambda t, spans: any(a <= t < z for a, z in spans)
b = 0
while b * BAR < END:
    t0 = b * BAR; c = CH[b % 4]
    full = inside(t0 + 0.01, FULL)
    add(piano, t0, key(c[0] - 12, 0.55, BAR + 0.6), 1); add(piano, t0, key(c[0], 0.38, BAR + 0.4), 1)
    if full:
        add(piano, t0 + 2 * BEAT, key(c[0] + 7, 0.3, 2.4), 1)
        arp = [c[1], c[2], c[3], c[2], c[4], c[2], c[3], c[2]]
        for i, m in enumerate(arp):
            ts = t0 + i * BEAT / 2
            if ts < END: add(piano, ts, key(m - 12 if m > 74 else m, 0.22 if i % 2 else 0.28, 2.2), 1)
    else:
        add(piano, t0 + 0.02, key(c[2], 0.2, 3.0), 1); add(piano, t0 + 2 * BEAT, key(c[3], 0.17, 2.6), 1)
    if inside(t0 + 0.01, MELODY):
        for (bt, m, ln) in MEL[b % 4]:
            ts = t0 + bt * BEAT
            if ts < END: add(piano, ts, key(m, 0.34, ln * BEAT + 1.2), 1)
    b += 1
# "Told you": a rolled C major chord with a soft pad swell rising into it, then the end card
TOLD = TW[-2]
for i, m in enumerate((36, 48, 55, 64, 67, 72, 76, 79)): add(piano, TOLD - 0.06 + i * 0.045, key(m, 0.42 if m < 60 else 0.3, 4.5), 1)
sw_a, sw_z = TOLD - 1.1, DUR; t = np.arange(int((sw_z - sw_a) * SR)) / SR
sw_env = np.clip(t / 1.1, 0, 1) ** 2 * np.exp(-np.clip(t - 1.1, 0, None) * 0.55)
sw = sum(np.sin(2 * np.pi * note(m) * t + i) * (0.5 if m < 60 else 0.3) for i, m in enumerate((48, 55, 60, 64, 67, 72)))
sw = lp(sw * (1 + 0.15 * np.sin(2 * np.pi * 4.5 * t)), 8) * sw_env
add(pad, sw_a, sw, 0.05)
# a soft, low pad under the mystery (2 a.m. to the gallery) so the sparse piano doesn't feel empty
t = np.arange(int((TW[97] - TW[53]) * SR)) / SR
dr = (np.sin(2 * np.pi * note(45) * t) + 0.6 * np.sin(2 * np.pi * note(52) * t + 1) + 0.4 * np.sin(2 * np.pi * note(57) * t + 2)) * np.clip(t / 1.5, 0, 1) * np.clip((t[-1] - t) / 0.6, 0, 1)
add(pad, TW[53], lp(dr, 10), 0.03)
# reverb: a short room (exponentially decaying noise), mostly on the piano
ir = rng.standard_normal(int(1.9 * SR)) * np.exp(-np.arange(int(1.9 * SR)) / SR / 0.42); ir = lp(ir, 3); ir /= np.sqrt(np.sum(ir ** 2))
wet = fftconvolve(piano + pad * 0.5, ir)[:N]
bed = piano * 0.8 + wet * 0.32 + pad

# ---- sound effects
def buzz(d=0.42):                                  # a phone vibrating on a surface: two short pulses of a buzzy 150 Hz
    t = np.arange(int(SR * d)) / SR; x = np.tanh(np.sin(2 * np.pi * 150 * t) * 3) * 0.6 + np.sin(2 * np.pi * 300 * t) * 0.2
    pulses = ((t % 0.21) < 0.14).astype(float); return lp(x * lp(pulses, 220), 6)
def shimmer(d=1.2):                                 # the screen glow: a soft rising sparkle
    t = np.arange(int(SR * d)) / SR; f = 1800 + 900 * t / d; x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR) * 0.25
    return x * np.clip(t / 0.15, 0, 1) * np.exp(-t * 2.6)
def chime(t0, g=0.1, ms=(84, 91)):
    for i, m in enumerate(ms): add(sfx, t0 + i * 0.09, tone(note(m), 1.0, 3.2, (1, .3, .08)), g)
def pop(t0, g=0.1):
    tp = np.arange(int(0.09 * SR)) / SR; add(sfx, t0, np.sin(2 * np.pi * (700 + 600 * tp / tp[-1]) * tp) * np.exp(-tp * 32), g)
def shutter(t0, g=0.4): add(sfx, t0, hp(noise(0.05, 90), 2), g); add(sfx, t0 + 0.06, hp(noise(0.04, 120), 3), g * 0.65)
def sub(d=1.0, f0=42): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (f0 + 50 * np.exp(-t * 14)) * t) * np.exp(-t * 3.0)

add(sfx, TW[11] - 0.1, sub(1.2, 40), 0.35); add(sfx, TW[11] - 0.1, lp(noise(0.6, 6), 30), 0.05)            # "7 DAYS"
add(sfx, TW[23], sub(0.5, 55), 0.25); add(sfx, TW[23], lp(noise(0.12, 30), 10), 0.12)                        # the F lands on the test
add(sfx, shot(37) + 0.15, lp(hp(noise(0.16, 18), 3), 3), 0.08)                                               # the flashcard out of the pocket
add(sfx, TW[61] - 0.05, buzz(), 0.07); add(sfx, TW[61] - 0.02, shimmer(1.4), 0.05)                           # 2 a.m.: her phone lights up her room
pop(TW[66] - 0.32, 0.08)                                                                                     # her "go to sleep" text
for i in range(4): add(sfx, shot(69) + 0.2 + i * 0.5, hp(noise(0.02, 200), 2), 0.07)                          # a quiet clock while he lies awake
add(sfx, TW[81] - 0.05, buzz(), 0.08); add(sfx, TW[81] - 0.02, shimmer(1.0), 0.04)                           # tonight: her phone on his desk
tw = np.arange(int(0.5 * SR)) / SR; add(sfx, TW[91] - 0.05, lp(rng.standard_normal(len(tw)), 12) * np.sin(np.pi * tw / tw[-1]) ** 2, 0.03)   # the gallery scrolls
SNAP = TW[103] + 0.05; QUIZ_T = TW[114] - 0.06                                                                # same as the page
shutter(SNAP, 0.42)
add(sfx, QUIZ_T + 0.245, hp(noise(0.015, 250), 2), 0.18); chime(QUIZ_T + 0.35, 0.07)
for d in range(1, 6):                                                                                        # the day counter turns over (6 -> 1)
    t0 = TW[149] - 0.1 + d / 5.999 * (TW[163] - TW[149]); add(sfx, t0, tone(note(88), 0.25, 14, (1, .2)), 0.035)
chime(TW[162] + 0.1, 0.06)                                                                                   # every quiz right
# the airport: murmur, a low air hum and a distant two-tone PA chime, faded in and out with the scene
A0, A1 = shot(164), shot(183)
mur = lp(hp(rng.standard_normal(N), 50), 7) * (0.75 + 0.25 * np.sin(tt * 1.7) * np.sin(tt * 0.6 + 2))
amb += mur * 0.03 * gate(A0, A1, 0.35) + (np.sin(2 * np.pi * 90 * tt) * 0.4 + np.sin(2 * np.pi * 180 * tt) * 0.15) * 0.008 * gate(A0, A1, 0.35)
for i, m in enumerate((76, 72)): add(amb, A0 + 0.25 + i * 0.42, tone(note(m), 1.4, 2.2, (1, .25)), 0.035)
# 2 a.m., his phone: buzz, glow and the NEW REEL chime; then a chime for each night's new reel
add(sfx, TW[190] - 0.05, buzz(), 0.07); add(sfx, TW[190] - 0.02, shimmer(1.2), 0.04); chime(TW[190] + 0.12, 0.09, (84, 88, 91))
chime(TW[195] - 0.1, 0.045, (86, 91)); chime(TW[197], 0.045, (88, 93))
add(sfx, TW[210], tone(note(88), 1.2, 3.0, (1, .35, .1)), 0.12); add(sfx, TW[210] + 0.06, tone(note(95), 1.0, 3.5, (1, .2)), 0.06)   # the A
S2 = TW[215] + 0.05; shutter(S2, 0.35)                                                                        # his photo of the final
tp = np.arange(int(0.25 * SR)) / SR; add(sfx, S2 + 0.18, np.sin(2 * np.pi * (500 + 1500 * tp / tp[-1]) * tp) * np.exp(-tp * 9) * np.minimum(1, tp / 0.01), 0.05)   # sent
chime(CARD + 0.05, 0.08, (84, 91, 96)); add(sfx, CARD, tone(note(48), 2.0, 1.4, (1, .4, .2), 0.05), 0.05)

# ---- voices + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.55 * np.clip(envv / (envv.max() * 0.3), 0, 1)
# the bed's level is set from the voice's: its RMS sits BED_DB under the voice's before ducking (about 15 dB under it while
# someone speaks, louder in the gaps and on the end card), with a gentle soft clip on the piano's attacks
BED_DB = -8.0
rms = lambda x: np.sqrt(np.mean(x ** 2)) + 1e-12
v_rms = rms(vo[vo != 0][np.abs(lp(vo, 441)[vo != 0]) > 0] if np.any(vo) else vo); v_rms = rms(vo[:int(VEND * SR)][lp(np.abs(vo[:int(VEND * SR)]), 2205) > 0.02 * np.abs(vo).max()])
bed *= 10 ** (BED_DB / 20) * v_rms / rms(bed[:int(VEND * SR)]); bed = np.tanh(bed * 3) / 3
m = bed * duck + amb * duck + sfx * (0.6 + 0.4 * duck) + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.4); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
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
print("ok", round(DUR, 3), f"{lufs(f'{D}/mix.wav'):.2f} LUFS")
