# Original tense bed for "The MVP · Part 2" (path "both": the tape, then the transfer), the mix of the-text-part-5/6 and
# rage-college-fund-part-2 re-timed to this take: D minor drone, a low heartbeat (quicker as it goes wrong, silent for the
# Unspool beat, fastest on the choice), sub hits + reverse swells on each twist, a tape stop and a scissor snip, notification pops,
# a door, a crowd jeer for "traitor", the shutter on "picture", a reel swipe and a quiz "correct" ding, chimes for the 96 and the
# team, ball bounces, two rings for the call, a buzz + ding for Derek's text, a held suspense chord on the choice and a chime on the
# sign. Every sound sits on a word of the takes (web/tl.js). Nothing plays on the word "Unspool" itself. All synthesised here.
#   brand/ads/tools/.venv/bin/python brand/ads/rage-mvp-part-2/mix.py   (reads vo.wav + web/tl.js, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
TW = [w["start"] for w in TL["words"]]; WE = [w["end"] for w in TL["words"]]; VL = TL["villain"]; O = TL["open_words"]
S = lambda k: TW[O + k]; SE = lambda k: WE[O + k]
VEND = TL["voice_end"]; END_T = VEND + 0.9; DUR = round((END_T + 2.0) * 30) / 30          # same as the page
N = int(SR * DUR); bed = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(21); T = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=1.5, h=(1, .3, .1), att=0.02):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def ramp(a, z, r=0.5): return np.clip((T - a) / r, 0, 1) * np.clip((z - T) / r, 0, 1)
def pop(t0, m=79, g=0.07): add(sfx, t0, tone(note(m), 0.3, 12, (1, .3)), g)
def shutter(t0, g=0.22): add(sfx, t0, lp(noise(0.05, 80), 3), g); add(sfx, t0 + 0.06, lp(noise(0.07, 60), 4), g * 0.72)
def whoosh(t0, d=0.3, g=0.06): L = int(d * SR); w = lp(rng.standard_normal(L), 10) * np.sin(np.linspace(0, np.pi, L)) ** 2; add(sfx, t0, w, g)
def heartbeat(bpm_at):
    t = 0.3
    while t < VEND + 0.6:
        b = bpm_at(t)
        if b is None: t += 0.1; continue
        for o, g in [(0, .5), (0.16, .3)]:
            tt = np.arange(int(0.25 * SR)) / SR; add(bed, t + o, np.sin(2 * np.pi * (55 + 30 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18), g * 0.5)
        t += 60 / b
def hits(times):
    for th in times:
        L = int(0.6 * SR); sw = rng.standard_normal(L); sw = np.convolve(sw, np.ones(40) / 40, "same") * np.linspace(0, 1, L) ** 2; add(sfx, th - 0.6, sw, 0.1)
        tt = np.arange(int(1.0 * SR)) / SR; add(sfx, th, np.sin(2 * np.pi * (40 + 50 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 4), 0.4)
def drone(lift_from, lift_to):
    for m, g in [(38, .05), (45, .035), (50, .025)]: bed[:] += np.sin(2 * np.pi * note(m) * T) * g * (0.6 + 0.4 * np.sin(T * 0.7))
    lift = ramp(lift_from, lift_to, 0.6)
    for m in [62, 65, 69]: bed[:] += np.sin(2 * np.pi * note(m) * T) * 0.03 * lift
def snapbeat(snap_k, uns_k, quiz_k):
    SNAP, REEL_T, QUIZ_T = S(snap_k) + 0.05, S(uns_k) - 0.04, S(quiz_k) - 0.04; UNS1 = S(uns_k + 2) - 0.05
    shutter(SNAP)
    for t0 in (REEL_T + 0.05, REEL_T + (0.82 / 3 / 0.62) * (QUIZ_T - REEL_T)):
        if t0 < UNS1: continue
        whoosh(t0, 0.22, 0.05)
    tap = QUIZ_T + 0.35; add(sfx, tap, tone(1400, 0.05, 60, (1,)), 0.08)
    add(sfx, tap + 0.02, tone(note(84), 0.6, 5, (1, .3)), 0.09); add(sfx, tap + 0.1, tone(note(91), 0.7, 5, (1, .3)), 0.08)
    for k, m in enumerate([74, 77, 81, 86]): add(sfx, max(UNS1, SE(uns_k + 1) + 0.05) + k * 0.11, tone(note(m), 0.8, 4, (1, .4)), 0.04)
def textbuzz(k_start, k_last):
    TX = S(k_start) - 0.06
    for k in range(2):
        tt = np.arange(int(0.16 * SR)) / SR; add(sfx, TX + 0.05 + k * 0.24, np.sign(np.sin(2 * np.pi * 150 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * tt)) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.16 - tt) / 0.02), 0.05)
    add(sfx, S(k_last) - 0.1, tone(note(88), 0.4, 8, (1, .2)), 0.07); add(sfx, S(k_last) + 0.02, tone(note(83), 0.5, 7, (1, .2)), 0.06)
def choice(k0, ka, kb):
    for i in (ka, kb): add(sfx, S(i) - 0.1, tone(note(76), 0.25, 14, (1, .3)), 0.05)
    for m in [50, 53, 56, 60]: add(bed, S(k0), tone(note(m), END_T - S(k0) + 0.4, 0.4, (1, .5, .25), 0.4), 0.05)
    for k, m in enumerate([76, 79, 84]): add(sfx, END_T + k * 0.08, tone(note(m), 1.5, 3), 0.1)
def chime(t0, ms=(76, 81, 84, 88), g=0.06): [add(sfx, t0 + k * 0.07, tone(note(m), 0.9, 4, (1, .3)), g) for k, m in enumerate(ms)]
def sour(t0, ms=(63, 66), g=0.06): [add(sfx, t0, tone(note(m), 0.9, 3, (1, .4)), g) for m in ms]
def crowdlaugh(t0, d=1.8, g=0.05):   # a murmuring crowd: band-limited noise bursts
    for k in range(int(d / 0.12)): add(sfx, t0 + k * 0.12 + rng.uniform(0, 0.05), lp(noise(0.14, 18), 6) * (0.6 + 0.4 * np.sin(k)), g)
UNS0, UNS1 = S(93) - 0.1, S(95) - 0.05          # "and Unspool": keep effects out of this window
drone(S(95), S(111) - 0.1)
heartbeat(lambda t: 90 if t < S(8) else 104 if t < S(31) else 112 if t < S(83) else None if t < S(101) else 96 if t < S(111) else 120 if t < S(141) else 126)
hits([TW[3], S(8), S(17), S(25), S(31), S(43), S(51), S(65), S(72), S(111), S(117), S(120), S(127), S(130), S(141)])
pop(TW[3] - 0.03, 81, 0.05); pop(TW[4] - 0.03, 84, 0.05)            # A ticks, then B
for k in range(4): add(sfx, S(0) + 0.1 + k * 0.3, lp(noise(0.05, 70), 6), 0.05)   # sneakers on the court
tt = np.arange(int(0.5 * SR)) / SR; add(sfx, S(10), np.sin(2 * np.pi * (300 * np.exp(-tt * 4)) * tt) * np.exp(-tt * 4), 0.05)   # the tape stops
for k in range(2): add(sfx, S(18) + k * 0.12, lp(noise(0.03, 100), 2), 0.12)   # snip snip
pop(S(31) - 0.06, 79, 0.06)
for k in range(5): pop(S(41) + k * 0.12, 84 + (k % 3), 0.035)          # likes
pop(S(43) - 0.08, 88, 0.06); pop(S(51) - 0.06, 81, 0.06)
add(sfx, S(59) - 0.05, lp(noise(0.2, 12), 10), 0.06)                  # paper
chime(S(61) - 0.05, (72, 76, 79), 0.04)
crowdlaugh(S(70) - 0.1, 1.2, 0.05)
add(sfx, S(76) - 0.05, lp(noise(0.06, 50), 2), 0.08)
snapbeat(89, 94, 100)
chime(S(104) - 0.08); chime(S(109) - 0.05, (79, 84, 88), 0.05)
for k in range(5): add(sfx, S(105) + 0.1 + k * 0.33, tone(110, 0.12, 30, (1, .4)), 0.08)   # ball bounces
pop(S(111) - 0.06, 79, 0.05)
for k in range(2):
    for f in (440, 480): add(sfx, S(122) + k * 0.5, tone(f, 0.35, 5, (1,)), 0.025)
sour(S(127) - 0.05, (50, 53, 56), 0.06)
textbuzz(130, 134)
choice(141, 143, 149)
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
