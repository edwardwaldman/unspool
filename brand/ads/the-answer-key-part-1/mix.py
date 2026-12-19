# Original bed and sound effects for "The Answer Key · Part 1". Every sound sits on a word of the takes (web/tl.js, from
# build-vo.py), on the same shot times as the page. All synthesised here; no outside audio, no trend sound:
# - a soft, tense piano bed (D minor, 66 BPM) that thins out in the exam room and drops to a heartbeat at the end;
# - a copier hum (with the scan sweep) in the copier-room scenes, library room tone, a quiet hallway, a night room tone;
# - a sting on the cold-open reveal (Zoe in the doorway), a rewind whoosh on "12 HOURS EARLIER";
# - the shutter on "picture", a soft "correct" ding on the quiz, a paper slide into the locker, low hits on the turns;
# - a ticking clock at 7:55, then a heartbeat sting and a heartbeat under the choice card, a soft chord on the sign.
# Nothing loud sits under the word "Unspool" (an earlier ad's transcript heard "Unschool"): the bed ducks and no effect plays.
# Loudness as in the-group-project/mix.py: -14 LUFS, then a 4x-oversampled limiter at -3.3 dBFS.
#   brand/ads/tools/.venv/bin/python brand/ads/the-answer-key-part-1/mix.py   (reads vo.wav, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
LN = TL["lines"]; LB = lambda b: next(l for l in LN if l["beat"] == b)
def W(b, i): w = LB(b)["words"]; return w[i]["start"]
def WE(b, i): w = LB(b)["words"]; return w[i]["end"]
VEND = TL["voice_end"]; CHOICE_T = VEND + 0.65; SIGN_T = CHOICE_T + 4.8; DUR = SIGN_T + 2.6          # same as the page
TITLE_T = LB("cold2")["end"] + 0.55
SH = {"door": LB("cold2")["start"] - 0.03, "caught": W("cold2", 4) - 0.06, "lib": LB("lib1")["start"] - 0.1, "snapA": LB("snap")["start"] - 0.06,
      "quiz": W("snap", 16) - 0.06, "nerd": LB("nerd")["start"] - 0.65, "hall": LB("hall")["start"] - 0.25, "back": LB("back1")["start"] - 0.12,
      "locker": W("back2", 5) - 0.06, "chloeCU4": W("back2", 11) - 0.06, "exam": LB("exam")["start"] - 1.15}
SNAP = W("snap", 5) + 0.05; QUIZ_T = SH["quiz"]; DONE_T = W("snap", 19); UNSPOOL = (W("snap", 10) - 0.35, WE("snap", 10) + 0.3)
N = int(SR * DUR); bed = np.zeros(N); amb = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(31); tt = np.arange(N) / SR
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
def gate(a, z, ramp=0.15): return np.clip((tt - a) / ramp, 0, 1) * np.clip((z - tt) / ramp, 0, 1)
def piano(f, d=2.4, vel=1.0):
    """a soft felt piano note: two slightly detuned strings, partials that die faster as they go up, a little hammer thump"""
    t = np.arange(int(SR * d)) / SR; x = np.zeros(len(t))
    for n in range(1, 7):
        fn = f * n * (1 + 0.0004 * n * n); a = vel / n ** 1.4; dec = 1.6 + 0.9 * n
        x += a * (np.sin(2 * np.pi * fn * t) + np.sin(2 * np.pi * fn * 1.0012 * t + 0.4)) * 0.5 * np.exp(-t * dec)
    x *= np.minimum(1, t / 0.006) * np.clip((d - t) / 0.3, 0, 1)
    th = lp(rng.standard_normal(int(0.03 * SR)), 30) * np.exp(-np.arange(int(0.03 * SR)) / SR * 120) * 0.3 * vel
    x[:len(th)] += th; return x

# ---- the piano bed: D minor, 66 BPM, a slow arpeggio over a low pedal. Dm - Bb - Gm - A (tense, unresolved)
BEAT = 60 / 66; CH = [(50, 57, 62, 65), (46, 53, 58, 62), (43, 50, 55, 58), (45, 52, 57, 61)]
ARP = [0, 2, 3, 2, 1, 2, 3, 1]
def bedloop(a, z, g, density=1.0, low=True):
    i = 0; t0 = a
    while t0 < z - 0.2:
        bar = int((t0 - a) / (BEAT * 4)) % 4; c = CH[bar]
        if i % 8 == 0 and low: add(bed, t0, piano(note(c[0] - 12), BEAT * 4.2, 0.9), g)
        if (i % 2 == 0) or density > 0.7:
            m = c[ARP[i % 8]] + 12; add(bed, t0, piano(note(m), BEAT * 2.2, 0.55 + 0.1 * (i % 4 == 0)), g * (0.8 if i % 2 else 1))
        i += 1; t0 = a + i * BEAT / 2
bedloop(0.0, SH["door"], 0.10, 0.5)                                # cold open: sparse
bedloop(SH["lib"], SH["snapA"], 0.085, 0.9)                         # library: a little fuller, still soft
bedloop(SH["snapA"], SH["nerd"], 0.06, 0.5, low=False)              # last night: just the high notes, quieter (and ducked under "Unspool")
bedloop(SH["nerd"], SH["hall"], 0.085, 0.9)
bedloop(SH["hall"], SH["back"], 0.1, 1.0)                           # hallway: tense
bedloop(SH["back"], SH["exam"], 0.1, 1.0)                           # the copier room again
bedloop(SH["exam"], VEND, 0.065, 0.4, low=False)                    # exam room: thinning out under the clock
# a low pulse under the confrontation (soft sub on every beat)
k = 0
while SH["back"] + k * BEAT < SH["exam"] - 0.3: add(bed, SH["back"] + k * BEAT, sub(0.6, 38), 0.12); k += 1

# ---- ambiences
hum = (np.sin(2 * np.pi * 60 * tt) * 0.5 + np.sin(2 * np.pi * 120 * tt) * 0.35 + np.sin(2 * np.pi * 180 * tt) * 0.12) + lp(rng.standard_normal(N), 40) * 0.25
scan = (0.5 + 0.5 * np.maximum(0, np.sin(tt / 1.3 * np.pi * 2))) * lp(hp(rng.standard_normal(N), 8), 3) * 0.35       # the scan sweep, same period as the glass on the page
copier_on = gate(0, TITLE_T + 1.2, 0.3) + gate(SH["back"], SH["locker"], 0.12) + gate(SH["chloeCU4"], SH["exam"], 0.12)
amb += (hum * 0.05 + scan * 0.05) * np.clip(copier_on, 0, 1)
air = lp(rng.standard_normal(N), 14)
amb += air * 0.05 * (gate(SH["lib"], SH["snapA"]) + gate(SH["nerd"], SH["hall"]))                                  # library room tone
amb += air * 0.025 * gate(SH["snapA"], SH["nerd"])                                                                # Leo's room at night
mur = lp(hp(rng.standard_normal(N), 60), 6) * (0.75 + 0.25 * np.sin(tt * 2.1) * np.sin(tt * 0.7 + 1))
amb += mur * 0.03 * gate(SH["hall"], SH["back"]) + mur * 0.022 * gate(SH["exam"], VEND + 0.2)                      # hallway, exam room
for k, t0 in enumerate(np.arange(SH["lib"] + 1.2, SH["snapA"] - 0.5, 3.1)): add(amb, t0, lp(noise(0.25, 9), 4), 0.03)  # a page turning now and then

# ---- the cold open: the reveal sting (Zoe in the doorway), then a rewind whoosh on "12 HOURS EARLIER"
r = SH["door"]
add(sfx, r, sub(1.4, 36), 0.7); add(sfx, r, lp(noise(0.7, 5), 10), 0.12)
for m in (38, 50, 51, 62, 63): add(sfx, r, piano(note(m), 2.6, 1.0), 0.16)                                          # a dissonant cluster
add(sfx, SH["caught"], lp(noise(0.25, 14), 5), 0.06)                                                               # the whip round
d = 1.1; t = np.arange(int(d * SR)) / SR; wn = rng.standard_normal(len(t)); env = np.sin(np.pi * t / d) ** 2
wh = np.zeros(len(t));
for j, n in enumerate((3, 6, 12)): wh += lp(wn, n) * (0.5 if j else 1)
wh = hp(wh, 3) * env * (0.6 + 0.4 * np.sin(2 * np.pi * (2 + 9 * t / d) * t))
add(sfx, TITLE_T - 0.3, wh, 0.22)
for i in range(6): add(sfx, TITLE_T + 0.1 + i * 0.13, tone(note(84 - i * 2), 0.12, 30, (1, .3)), 0.03)              # tape-rewind blips

# ---- the snap-a-page beat: the shutter on "picture", a quiet "correct" ding on the quiz, a soft chime on "every single one"
add(sfx, SNAP, hp(noise(0.05, 90), 2), 0.4); add(sfx, SNAP + 0.06, hp(noise(0.04, 120), 3), 0.28)
assert SNAP + 0.2 < UNSPOOL[0], "the shutter must not sit under 'Unspool'"
add(sfx, QUIZ_T + 0.35, hp(noise(0.015, 250), 2), 0.2)
add(sfx, QUIZ_T + 0.4, tone(note(84), 0.5, 6, (1, .3)), 0.07); add(sfx, QUIZ_T + 0.48, tone(note(91), 0.6, 6, (1, .3)), 0.07)
add(sfx, DONE_T + 0.05, tone(note(88), 0.7, 5, (1, .3)), 0.05); add(sfx, DONE_T + 0.13, tone(note(93), 0.8, 5, (1, .3)), 0.05)

# ---- story beats: "Nerd." a tiny pluck; the folder; Chloe's "sidekick"; the locker; "he's done"; "his best friend"
add(sfx, W("nerd", 0) + 0.05, tone(note(79), 0.3, 12, (1, .2)), 0.05)
add(sfx, W("lab", 2), lp(noise(0.3, 10), 3), 0.035)
add(sfx, W("hall", 0) - 0.05, sub(0.8, 42), 0.3)
add(sfx, W("hall", -1), sub(1.0, 40), 0.45)
for m in (50, 56): add(sfx, W("hall", -1), piano(note(m), 1.8, 0.9), 0.1)
lk = SH["locker"]; t = np.arange(int(1.2 * SR)) / SR
add(sfx, lk + 0.1, lp(rng.standard_normal(len(t)), 5) * np.sin(np.pi * t / t[-1]) ** 2, 0.05); add(sfx, lk + 1.35, hp(noise(0.03, 120), 2), 0.18)
add(sfx, W("back2", 16), sub(1.0, 40), 0.45)
add(sfx, W("back3", 10), sub(1.3, 34), 0.55); add(sfx, W("back3", 10), lp(noise(0.6, 6), 12), 0.08)
for m in (38, 45, 51): add(sfx, W("back3", 10), piano(note(m), 2.4, 0.9), 0.12)

# ---- 7:55: a ticking clock (tick-tock every second) from the exam room until the heartbeat
k = 0
while SH["exam"] + 0.3 + k * 0.5 < VEND + 0.05:
    t0 = SH["exam"] + 0.3 + k * 0.5; add(sfx, t0, hp(noise(0.02, 200), 2), 0.16 if k % 2 == 0 else 0.1); add(sfx, t0, tone(2400 if k % 2 == 0 else 2000, 0.03, 120, (1,)), 0.02); k += 1

# ---- the heartbeat: a sting as the voice ends, then a heartbeat under the choice card (the piano has dropped out)
def beat(t0, g):
    add(sfx, t0, sub(0.35, 32), g); add(sfx, t0 + 0.22, sub(0.3, 30), g * 0.7)
beat(VEND + 0.05, 0.9); add(sfx, VEND + 0.05, lp(noise(0.5, 6), 14), 0.1)
for m in (38, 50, 53): add(sfx, VEND + 0.05, piano(note(m), 2.0, 1.0), 0.1)
hb = CHOICE_T + 0.25
while hb < SIGN_T - 0.3: beat(hb, 0.75); hb += 0.85
# ---- the sign: a soft, open chord (still unresolved: Part 2) and a chime
for m in (50, 57, 62, 64): add(bed, SIGN_T, piano(note(m), 2.6, 0.7), 0.1)
add(sfx, SIGN_T + 0.1, tone(note(86), 1.2, 2.8, (1, .3)), 0.06)

# ---- voice + ducking; nothing loud under "Unspool"
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.5 * np.clip(envv / (envv.max() * 0.3), 0, 1)
quiet = 1 - 0.75 * gate(*UNSPOOL, 0.1)
m = (np.tanh(bed * 1.4) / np.tanh(1.4) * duck * 0.6 + amb * duck * 0.8) * quiet + sfx * (0.6 + 0.4 * duck) + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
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
print("ok", round(DUR, 3), "LUFS", round(lufs(f"{D}/mix.wav"), 2))
