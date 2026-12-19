# Original music and sound effects for "Speak Now · Part 1". Every sound sits on a word of the takes (web/tl.js, from
# build-vo.py), on the same shot times as the page. All synthesised here; no outside audio, no trend sound, no existing
# wedding march (the organ chords are our own):
# - the cold open is the kiss, seen from the back hallway (owner 2026-12-09: "start with the cheating scene"): the ceremony
#   organ in F major heard through the walls, hallway room tone, a sting on "catch the bride cheating" (the organ stops);
# - hallway room tone, a night room tone for the snap-a-page beat (the shutter on "picture", a "correct" ding on the quiz);
# - the kiss: a low boom and a dissonant organ cluster, then a heartbeat and a low drone under the decision;
# - the confrontation: guest murmur, low hits on "lying" and "Get out of my wedding", a heavy door shut on "Gone.", a cold
#   high sting on "she smiles at you";
# - the security office: monitor hum, a tape-rewind whir, a hit and a play click on "There they are", a record beep;
# - 3:00 PM: a full organ swell (the ceremony), which cuts to silence on "speak now," leaving the heartbeat; a heartbeat
#   sting as the voice ends, a heartbeat under the poll card, a soft unresolved chord on the sign.
# Nothing loud sits under the word "Unspool": the bed ducks and no effect plays.
# Owner 2026-12-09: "Make the sound effect a little lower": every effect (stings, hits, booms, organ clusters, the door, the
# shutter, the monitor clicks, heartbeats, the pulse hits) is SFX_DB lower, ambience AMB_DB and the music bed BED_DB; the
# voice is untouched, so after the -14 LUFS gain the voice sits relatively louder.
# Loudness as in the-answer-key-part-1/mix.py: -14 LUFS, then a 4x-oversampled limiter at -3.7 dBFS (the AAC encode adds
# about 1 dB, so the mp4 peaks near -3 dBFS).
#   brand/ads/tools/.venv/bin/python brand/ads/speak-now-part-1/mix.py   (reads vo.wav, writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
LN = TL["lines"]; LB = lambda b: next(l for l in LN if l["beat"] == b)
def W(b, i): w = LB(b)["words"]; return w[i]["start"]
def WE(b, i): w = LB(b)["words"]; return w[i]["end"]
VEND = TL["voice_end"]; CHOICE_T = VEND + 0.65; SIGN_T = CHOICE_T + 4.8; DUR = SIGN_T + 2.6          # same as the page
SH = {"tease": W("cold", 11) - 0.06, "hall": LB("hall")["start"] - 0.05, "snapA": LB("snap")["start"] - 0.06, "quiz": W("snap", 15) - 0.06,
      "kissPOV": LB("kiss")["start"] - 0.05, "kiss": W("kiss", 3) - 0.06, "decide": LB("decide")["start"] - 0.12, "walkUp": LB("tell")["start"] - 0.12,
      "bride": LB("lie")["start"] - 0.04, "point": W("out", 3) - 0.06, "walkOut": LB("gone")["start"] - 0.12, "doors": W("gone", 4) - 0.06,
      "smile": W("gone", 5) - 0.06, "lost": LB("remember")["start"] - 0.1, "ccam": W("remember", 3) - 0.06, "office": LB("cam")["start"] - 0.1,
      "monitor": W("cam", 3) - 0.06, "film": LB("proof")["start"] - 0.06, "altar": LB("proof")["end"] + 0.08, "offCU": W("speak", 6) - 0.06,
      "final": LB("poll")["start"] - 0.06}
SNAP = W("snap", 5) + 0.05; QUIZ_T = SH["quiz"]; UNSPOOL = (W("snap", 10) - 0.35, WE("snap", 10) + 0.3)
SFX_DB, AMB_DB, BED_DB = -5.0, -2.0, -1.0                                                      # owner 2026-12-09: effects lower
SFXG, AMBG, BEDG = (10 ** (d / 20) for d in (SFX_DB, AMB_DB, BED_DB))
N = int(SR * DUR); bed = np.zeros(N); amb = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(47); tt = np.arange(N) / SR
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
def organ(f, d, full=0.5, att=0.07, rel=0.25):
    """a pipe organ note: drawbar partials (16', 8', 5 1/3', 4', 2 2/3', 2'), a slow attack, a gentle tremulant"""
    t = np.arange(int(SR * d)) / SR; x = np.zeros(len(t))
    for r, a in ((0.5, 0.55), (1, 1.0), (1.5, 0.35 * full), (2, 0.6), (3, 0.3 * full), (4, 0.25 * full)):
        x += a * np.sin(2 * np.pi * f * r * t + r)
    x *= (1 + 0.06 * np.sin(2 * np.pi * 5.8 * t)) * np.minimum(1, t / att) * np.clip((d - t) / rel, 0, 1)
    return x / 3
def chord(buf, t0, ms, d, g, full=0.5):
    for m in ms: add(buf, t0, organ(note(m), d, full), g)

# ---- the ceremony organ (cold open): F major, our own slow progression F - Dm - Bb - C, 64 BPM, two beats a chord
BEAT = 60 / 64
PROG = [(41, 53, 57, 60, 65), (38, 50, 57, 62, 65), (46, 53, 58, 62, 65), (36, 52, 55, 60, 64)]
def organbed(buf, a, z, g, full=0.5, step=2):
    i = 0; t0 = a
    while t0 < z - 0.3:
        chord(buf, t0, PROG[i % 4], min(BEAT * step + 0.3, z - t0), g, full); i += 1; t0 = a + i * BEAT * step
# the cold open is in the back hallway (the kiss): the organ through the walls, lightly muffled, until "cheating"
cold = np.zeros(N); organbed(cold, 0.0, SH["tease"] + 0.05, 0.05, 0.4); bed += lp(cold, 12) * 0.95
# muffled through the walls while you're in the hallway (low-passed, quiet)
muff = np.zeros(N); organbed(muff, SH["hall"], SH["snapA"], 0.05, 0.3); organbed(muff, SH["quiz"], SH["kissPOV"] + 0.1, 0.05, 0.3)
bed += lp(lp(muff, 40), 40) * 0.8

# ---- ambiences
air = lp(rng.standard_normal(N), 14)
mur = lp(hp(rng.standard_normal(N), 60), 6) * (0.75 + 0.25 * np.sin(tt * 2.1) * np.sin(tt * 0.7 + 1))
amb += lp(mur, 20) * 0.02 * gate(0, SH["tease"] + 0.1)                                                           # the guests, through the walls
amb += air * 0.035 * (gate(0, SH["tease"] + 0.1) + gate(SH["hall"], SH["snapA"]) + gate(SH["quiz"], SH["walkUp"]) + gate(SH["lost"], SH["office"]))   # hallway room tone
amb += air * 0.02 * gate(SH["snapA"], SH["quiz"])                                                                # your room, last night
amb += mur * 0.045 * gate(SH["walkUp"], SH["doors"]) + mur * 0.07 * gate(SH["bride"] + 0.4, SH["point"] + 1.2)       # the guests, louder once the bride lies
hum = (np.sin(2 * np.pi * 60 * tt) * 0.5 + np.sin(2 * np.pi * 120 * tt) * 0.3) + lp(rng.standard_normal(N), 30) * 0.3
amb += hum * 0.03 * gate(SH["office"], SH["altar"])                                                              # the monitors' hum

# ---- cold open (the kiss): the sting on "catch the bride cheating" (the organ stops)
r = SH["tease"]
add(sfx, r, sub(1.4, 36), 0.7); add(sfx, r, lp(noise(0.7, 5), 10), 0.12)
chord(sfx, r, (37, 49, 50, 56, 61), 1.6, 0.06, 0.8)

# ---- the snap-a-page beat: the shutter on "picture", a "correct" ding on the quiz
add(sfx, SNAP, hp(noise(0.05, 90), 2), 0.4); add(sfx, SNAP + 0.06, hp(noise(0.04, 120), 3), 0.28)
assert SNAP + 0.2 < UNSPOOL[0], "the shutter must not sit under 'Unspool'"
add(sfx, QUIZ_T + 0.35, hp(noise(0.015, 250), 2), 0.2)
add(sfx, QUIZ_T + 0.4, tone(note(84), 0.5, 6, (1, .3)), 0.07); add(sfx, QUIZ_T + 0.48, tone(note(91), 0.6, 6, (1, .3)), 0.07)

# ---- "Then you look up": a soft riser; the kiss: a low boom and a dissonant organ cluster
t = np.arange(int(1.0 * SR)) / SR; rise = lp(rng.standard_normal(len(t)), 6) * (t / t[-1]) ** 2
add(sfx, SH["kissPOV"] - 1.0, rise, 0.05)
add(sfx, SH["kissPOV"], sub(1.2, 38), 0.45)
k = SH["kiss"]; add(sfx, k, sub(1.6, 32), 0.75); add(sfx, k, lp(noise(0.9, 4), 12), 0.1); chord(sfx, k, (36, 42, 48, 49, 55), 2.4, 0.06, 0.9)

# ---- the decision and the walk up: a heartbeat and a low drone (D minor), until the bride cuts in
def beat(t0, g):
    """a heartbeat: a low thump and a softer second one, with a little body so it carries on phone speakers"""
    add(sfx, t0, sub(0.35, 40), g); add(sfx, t0 + 0.22, sub(0.3, 38), g * 0.7); add(sfx, t0, lp(noise(0.07, 45), 10), g * 0.25); add(sfx, t0 + 0.22, lp(noise(0.06, 50), 10), g * 0.17)
hb = k + 1.2
while hb < SH["bride"] - 0.2: beat(hb, 0.3); hb += 0.9
drone = np.zeros(N); chord(drone, SH["decide"] - 0.3, (38, 45, 50), SH["bride"] - SH["decide"] + 0.6, 1.0, 0.2)
bed += drone * 0.05
# the confrontation: a low pulse, hits on "lying" and "Get out of my wedding"
pulse = 0
while SH["bride"] + pulse * BEAT < SH["walkOut"]: add(bed, SH["bride"] + pulse * BEAT, sub(0.6, 36), 0.12 * SFXG / BEDG); pulse += 1
chord(bed, SH["bride"], (31, 38, 43, 46), SH["walkOut"] - SH["bride"], 0.045, 0.3)
add(sfx, W("lie", 2), sub(1.0, 40), 0.45); add(sfx, W("lie", 2), lp(noise(0.4, 8), 10), 0.06)
add(sfx, W("lie", 10), tone(note(86), 0.4, 9, (1, .2)), 0.03)
g0 = W("out", 3); add(sfx, g0, sub(1.4, 34), 0.75); add(sfx, g0, lp(noise(0.7, 5), 12), 0.1); chord(sfx, g0, (29, 35, 41, 42), 2.0, 0.07, 0.9)
# "Twenty years of friendship": a sad, sparse organ in D minor; the doors shut on "Gone."; a cold sting on her smile
chord(bed, SH["walkOut"], (38, 50, 53, 57), SH["doors"] - SH["walkOut"] + 0.4, 0.05, 0.2)
dn = SH["doors"] + 0.32; add(sfx, dn, sub(0.8, 50), 0.6); add(sfx, dn, lp(noise(0.25, 18), 6), 0.25); add(sfx, dn + 0.05, lp(noise(0.5, 8), 20), 0.08)
for i, m in enumerate((86, 87, 93)): add(sfx, SH["smile"] + 0.05 + i * 0.03, tone(note(m), 1.2, 3, (1, .3)), 0.025)
chord(bed, SH["smile"], (38, 50, 53, 58), SH["lost"] - SH["smile"] + 0.3, 0.035, 0.2)
# "Then you remember": a rising tone; the ceiling camera's LED beeps
lostT = SH["lost"]; d = SH["ccam"] - lostT + 0.8; t = np.arange(int(d * SR)) / SR
add(bed, lostT, np.sin(2 * np.pi * (110 + 110 * (t / d) ** 2) * t) * np.minimum(1, t / 0.4) * np.clip((d - t) / 0.3, 0, 1), 0.035)
for i in range(3): add(sfx, SH["ccam"] + 0.1 + i * 0.66, tone(2000, 0.08, 40, (1,)), 0.03)

# ---- the security office: a tape-rewind whir, then a hit and a play click on "There they are", the record beep
o = SH["office"]; d = SH["monitor"] - o; t = np.arange(int(d * SR)) / SR
whir = hp(rng.standard_normal(len(t)), 3) * 0.4 + np.sin(2 * np.pi * (900 + 500 * np.sin(t * 9)) * t) * 0.15
add(sfx, o + 0.2, lp(whir, 3) * np.minimum(1, t / 0.2) * np.clip((d - 0.2 - t) / 0.1, 0, 1), 0.06)
m0 = SH["monitor"]; add(sfx, m0, hp(noise(0.02, 200), 2), 0.25); add(sfx, m0, sub(1.2, 36), 0.6); chord(sfx, m0, (34, 41, 46, 49), 1.8, 0.05, 0.8)
add(sfx, SH["film"] + 0.15, tone(note(81), 0.12, 20, (1, .2)), 0.06); add(sfx, SH["film"] + 0.3, tone(note(88), 0.16, 18, (1, .2)), 0.06)
p = 0
while SH["film"] + p * 0.5 < SH["altar"] - 0.2: add(bed, SH["film"] + p * 0.5, sub(0.4, 40), 0.1 * SFXG / BEDG); p += 1     # pulse, faster now
add(sfx, W("proof", 7), sub(1.0, 40), 0.4)

# ---- 3:00 PM: the organ swell (full drawbars, rising), cut to silence on "speak now,"; heartbeat from there
a, z = SH["altar"], SH["offCU"] + 0.02
sw = np.zeros(N); organbed(sw, a, z + 0.4, 1.0, 1.0, 1)
env = np.clip((tt - a) / 1.2, 0, 1) * (0.7 + 0.3 * np.clip((tt - a) / 2.5, 0, 1)) * np.clip((z - tt) / 0.06, 0, 1)
bed += sw * 0.085 * env
hb = z + 0.1
while hb < VEND - 0.1: beat(hb, 0.42); hb += 0.75
# the heartbeat sting as the voice ends, then the heartbeat under the poll card (everything else drops out)
beat(VEND + 0.05, 0.7); add(sfx, VEND + 0.05, lp(noise(0.5, 6), 14), 0.1); chord(sfx, VEND + 0.05, (29, 41, 44), 1.8, 0.07, 0.9)
hb = CHOICE_T + 0.25
while hb < SIGN_T - 0.3: beat(hb, 0.5); hb += 0.85
# the sign: a soft, open chord (unresolved: Part 2) and a chime
chord(bed, SIGN_T, (41, 53, 60, 67), 2.6, 0.06, 0.3)
add(sfx, SIGN_T + 0.1, tone(note(86), 1.2, 2.8, (1, .3)), 0.06)

# ---- voice + ducking; nothing loud under "Unspool"
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR, vsr
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.5 * np.clip(envv / (envv.max() * 0.3), 0, 1)
quiet = 1 - 0.75 * gate(*UNSPOOL, 0.1)
m = (np.tanh(bed * 1.4) / np.tanh(1.4) * duck * 0.6 * BEDG + amb * duck * 0.8 * AMBG) * quiet + sfx * (0.6 + 0.4 * duck) * quiet * SFXG + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
def lufs(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(r.rsplit("I:", 1)[1].split("LUFS")[0])
g = -14 - lufs(f"{D}/pre.wav")
for _ in range(6):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.65:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), f"{D}/mix.wav"], check=True)
    e = -14 - lufs(f"{D}/mix.wav")
    if abs(e) < 0.1: break
    g += e
os.remove(f"{D}/pre.wav")
print("ok", round(DUR, 3), "LUFS", round(lufs(f"{D}/mix.wav"), 2))
