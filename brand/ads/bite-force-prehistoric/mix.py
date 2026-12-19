# Original music + sound for bite-force-prehistoric (copied from bite-force/mix.py, scaled to 8 cards), all synthesized here (no outside audio, no song, nothing modelled on any track).
# A driving 112 bpm groove in A minor that adds a layer every few cards as the bites get bigger (kick + clap, then hats, then
# a pulsing bass an octave up), a whoosh on every card change, a soft drop as the object lands in the mouth, a CRUNCH on
# every bite (low thump + noise crack + crumble) that gets heavier down the ranking, a fast tick run while the number
# counts up, a pop for each sticker, a camera shutter + chime on the snap beat and a bright chord on the end card.
# The bed ducks under the voice; nothing plays over "Unspool". -14 LUFS, limiter at -3.3 dBFS (like rubber-band).
#   brand/ads/tools/.venv/bin/python brand/ads/bite-force-prehistoric/mix.py   (reads voice.wav, events.json, web/words.json; writes mix.wav)
import json, os, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
EV = json.load(open(f"{D}/events.json")); W = json.load(open(f"{D}/web/words.json"))
DUR = EV["dur"]; N = int(round(SR * DUR)); T = np.arange(N) / SR; rng = np.random.default_rng(7)
note = lambda m: 440 * 2 ** ((m - 69) / 12)
bed, sfx = np.zeros(N), np.zeros(N)
def add(buf, t0, x, g):
    i0 = int(round(t0 * SR)); x = x[: max(0, N - i0)]
    if i0 >= 0 and len(x): buf[i0:i0 + len(x)] += x * g
def env(d, dec, att=0.003): t = np.arange(int(SR * d)) / SR; return t, np.minimum(1, t / att) * np.exp(-t * dec)
def tone(f, d, dec=6, h=(1, .4), att=0.003): t, e = env(d, dec, att); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * e
def noise(d, dec=6): t, e = env(d, dec, 0.001); return rng.standard_normal(len(t)) * e
def hp(x, n): return x - np.convolve(x, np.ones(n) / n, "same")
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def kick(d=0.25): k = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (48 + 110 * np.exp(-k * 28)) * k) * np.exp(-k * 11)
def glide(f0, f1, d, p=1.0): t = np.arange(int(SR * d)) / SR; fr = f0 + (f1 - f0) * (t / d) ** p; return np.sin(2 * np.pi * np.cumsum(fr) / SR)

cards = EV["cards"]; END = EV["cta0"]
# --- the bed: 112 bpm, A minor - F - C - G, layers join as the ranking climbs
BEAT = 60 / 112
level = lambda t: sum(1 for c in cards if c["t0"] <= t)        # how many cards in
prog = [(45, [57, 60, 64]), (41, [57, 60, 65]), (48, [55, 60, 64]), (43, [55, 59, 62])]
b = 0
while b * BEAT < END + 0.2:
    t0 = b * BEAT; lv = level(t0); bar = (b // 4) % 4; root, chord = prog[bar]
    add(bed, t0, kick(), 0.5 if b % 2 == 0 else 0.34)
    if b % 2 == 1: add(bed, t0, hp(noise(0.13, 28), 3), 0.16)                                  # clap
    if lv >= 2: add(bed, t0 + BEAT / 2, hp(noise(0.04, 110), 2), 0.06)                          # off-beat hat
    if lv >= 4: add(bed, t0 + BEAT / 4, hp(noise(0.03, 140), 2), 0.035); add(bed, t0 + 3 * BEAT / 4, hp(noise(0.03, 140), 2), 0.035)
    for s in range(2): add(bed, t0 + s * BEAT / 2, tone(note(root + (12 if (lv >= 6 and s) else 0)), 0.24, 11, (1, .5, .25)), 0.15)   # bass
    if b % 4 == 0: [add(bed, t0, tone(note(m), BEAT * 4, 1.4, (1, .25), 0.06), 0.022) for m in chord]                            # pad
    b += 1
# the snap beat: the groove drops to the pad + bass only for a moment, so the product line is clear
S0, S1 = EV["snap0"], EV["resume0"]
gate_snap = np.clip(np.minimum(T - S0, S1 - T) / 0.15, 0, 1)
bed *= 1 - 0.45 * gate_snap
# --- effects
for k, c in enumerate(cards):
    t, e = env(0.32, 9, 0.12); add(sfx, c["t0"] - 0.05, lp(rng.standard_normal(len(t)), 6) * e * np.sin(np.pi * np.minimum(1, t / 0.32)), 0.12)   # whoosh
    add(sfx, c["t0"] + 0.48, tone(170, 0.12, 30, (1, .3)), 0.18)                                                                                    # object lands
    heavy = 0.6 + 0.4 * k / (len(cards) - 1)
    add(sfx, c["tb"], kick(0.35) * heavy, 0.55)                                                     # thump
    add(sfx, c["tb"], hp(noise(0.09, 45), 2), 0.33 * heavy)                                          # crack
    for j in range(6): add(sfx, c["tb"] + 0.02 + j * 0.025 + rng.random() * 0.01, hp(noise(0.03, 120), 2), 0.12 * heavy)   # crumble
    if k >= len(cards) - 3: add(sfx, c["tb"] + 0.01, glide(160, 40, 0.5, 0.6) * np.exp(-np.arange(int(SR * 0.5)) / SR * 6), 0.25)        # big bites: sub drop
    n = int(c["count"] / 0.045)
    for j in range(n): add(sfx, c["tb"] + 0.05 + j * 0.045, tone(1400 + 40 * j, 0.03, 90, (1,)), 0.05)                       # count-up ticks
    add(sfx, c["sticker"], glide(500, 1300, 0.09, 0.5) * np.exp(-np.arange(int(SR * 0.09)) / SR * 20), 0.12)                 # sticker pop
add(sfx, EV["shutter"], hp(noise(0.03, 100), 2) + tone(3000, 0.03, 160, (1,)), 0.35)                  # shutter click
add(sfx, EV["shutter"] + 0.07, hp(noise(0.04, 90), 2), 0.25)
for j, m in enumerate([76, 81, 84]): add(sfx, EV["reels0"] + 0.7 + j * 0.06, tone(note(m), 0.7, 5, (1, .25)), 0.05)        # reels appear
for j, m in enumerate([69, 73, 76, 81, 85]): add(sfx, END + 0.1 + j * 0.03, tone(note(m), 1.6, 2.2, (1, .3)), 0.05)        # end card chord
# nothing over "Unspool" (both times it is said)
for sh in ("snap", "cta"):
    for i, w in enumerate(W[sh]):
        if w["w"].startswith("Unspool"):
            u0, u1 = w["t"] - 0.06, W[sh][i + 1]["t"] if i + 1 < len(W[sh]) else w["t"] + 0.5
            g = np.clip(np.minimum(T - u0, u1 - T) / 0.03, 0, 1); sfx *= 1 - g; bed *= 1 - 0.35 * g
# fade the bed out over the end card
bed *= np.clip((DUR - T) / 1.2, 0, 1)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{D}/voice.wav", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
vw = np.frombuffer(raw, "<f4"); v = np.zeros(N); v[:min(N, len(vw))] = vw[:N]
ev = lp(np.abs(v), 2205); duck = 1 - 0.55 * np.clip(ev / (ev.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.5 + sfx * (0.55 + 0.45 * duck) + v
m /= np.abs(m).max() / 0.9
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
x, _ = sf.read(f"{D}/mix.wav"); print("ok", round(len(x) / SR, 3), "s, peak", round(20 * np.log10(np.abs(x).max()), 2), "dBFS, LUFS", round(lufs(f"{D}/mix.wav"), 1))
