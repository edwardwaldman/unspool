# Original bed for "hiding-it": a tense late-night bed (C minor drone, ticking clock, low heartbeat) under the hook,
# sub hits on "hiding", the door creak on "mom" and a red stamp on "fifty-four", then a lighter pulse for the three
# tips: a whoosh and a hit on every number, key taps on the email, the camera shutter on "picture", small lifts as the reel and the quiz appear, and a bright lift on
# "High". On Jake's line everything stops dead (a tape-stop sweep), so the punchline lands in silence; the bed comes
# back on "Save" and a chime plays on the end card. Every sound sits on a word of the take (web/tl.js, from build-vo.py).
# The voice sits on top; the bed ducks under it; -14 LUFS, true peak -1 dB. No outside audio.
#   brand/ads/tools/.venv/bin/python brand/ads/hiding-it/mix.py   (reads vo.wav, writes mix.wav)
import json, os, re, subprocess, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100
TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
WORDS = TL["words"]; J0, J1 = TL["jake"]["start"], TL["jake"]["end"]
def T(txt, n=0):  # same lookup as the page
    c = 0
    for w in WORDS:
        if re.sub(r"[^a-z0-9'-]", "", w["text"].lower()) == txt:
            if c == n: return w["start"]
            c += 1
    raise KeyError(txt)
VEND = WORDS[-1]["end"] + 0.45; CARD = VEND; DUR = CARD + 1.6           # same as the page
SNAP = T("picture") + 0.12; TIPS = T("here's"); SAVE = T("save")
N = int(SR * DUR); bed = np.zeros(N); rng = np.random.default_rng(23); tt = np.arange(N) / SR
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(buf, t0, x, g):
    a = int(t0 * SR); x = x[:max(0, N - a)]
    if a >= 0: buf[a:a + len(x)] += x * g
def tone(f, d, dec=6, h=(1, .5, .25), att=0.005):
    t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec)
    return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
def sub(d=1.2): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (38 + 70 * np.exp(-t * 14)) * t) * np.exp(-t * 2.6)
def swell(d=0.5): t = np.arange(int(SR * d)) / SR; return lp(rng.standard_normal(len(t)), 8) * (t / d) ** 2.5
def whoosh(d=0.35):
    t = np.arange(int(SR * d)) / SR; x = rng.standard_normal(len(t)); env = np.sin(np.pi * t / d) ** 2
    return lp(x, 6) * env
# the gate: the bed is on except under Jake's line (a hard stop at J0 - 0.12, back on "Save")
STOP = J0 - 0.12
gate = np.ones(N); gate[(tt >= STOP) & (tt < SAVE - 0.05)] = 0
gate = lp(gate, 120)
# drone: C minor under the hook, then a brighter C major pad under the tips; out under the card
hook = np.clip((TIPS - tt) / 0.3, 0, 1); tips = 1 - hook; fade = np.clip((CARD - tt) / 0.2, 0, 1)
for f, g in ((note(36), .16), (note(43), .08), (note(51), .05), (note(36) * 1.003, .1)): bed += np.sin(2 * np.pi * f * tt) * g * (0.8 + 0.2 * np.sin(tt * 0.7)) * hook
for f, g in ((note(48), .08), (note(55), .06), (note(64), .04), (note(60) * 1.002, .05)): bed += np.sin(2 * np.pi * f * tt) * g * (0.85 + 0.15 * np.sin(tt * 1.3)) * tips * fade
# clock tick on eighths at 120 BPM and a heartbeat under the hook; a light kick/hat pulse under the tips
for i in range(int(DUR / 0.25)):
    t0 = i * 0.25
    if t0 >= CARD: break
    if t0 < TIPS:
        add(bed, t0, lp(noise(0.03, 120), 1) * (1 if i % 2 == 0 else .6), 0.05)
        if i % 4 == 0: add(bed, t0, sub(0.3), 0.22); add(bed, t0 + 0.18, sub(0.25), 0.13)
    else:
        add(bed, t0, lp(noise(0.02, 160), 1), 0.035 if i % 2 else 0.05)
        if i % 4 == 0: add(bed, t0, sub(0.25), 0.2)
# hits: "hiding" / door creak on "mom" / the stamp on "fifty-four"
for t in (T("hiding"), T("fifty-four")):
    add(bed, t - 0.5, swell(0.5), 0.14); add(bed, t, sub(1.4), 0.75); add(bed, t, lp(noise(1.0, 3), 4), 0.1)
    for m in (36, 39, 43): add(bed, t, tone(note(m + 12), 1.5, 1.5, (1, .4)), 0.05)
add(bed, T("fifty-four"), lp(noise(0.08, 40), 3), 0.5)                      # the stamp itself
c0 = T("your", 1) - 0.05; d = np.arange(int(0.7 * SR)) / SR                  # a creaking hinge: a wobbling, rough saw
f = 180 + 60 * np.sin(2 * np.pi * 7 * d) + 40 * d; ph = np.cumsum(f) / SR
add(bed, c0, lp(((ph % 1) * 2 - 1) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 31 * d))), 6) * np.sin(np.pi * d / d[-1]), 0.07)
# the three tips: whoosh into each number, a hit on it
for t in (T("one"), T("two"), T("three", 2)):
    add(bed, t - 0.35, whoosh(0.35), 0.12); add(bed, t, sub(0.9), 0.55); add(bed, t, tone(note(72), 0.5, 6, (1, .4)), 0.06)
add(bed, TIPS, tone(note(60), 0.8, 3, (1, .4)), 0.06); add(bed, TIPS + 0.12, tone(note(67), 0.8, 3, (1, .4)), 0.05)
# the email: soft key taps as it types
k0 = T("ask")
for k in range(12): add(bed, k0 + k * 0.075 + rng.uniform(0, 0.02), lp(noise(0.02, 200), 2), 0.1 + 0.04 * (k % 2))
# the snap: shutter on "picture", then small lifts when the reel and the quiz appear
add(bed, SNAP, lp(noise(0.05, 90), 2), 0.5); add(bed, SNAP + 0.06, lp(noise(0.04, 120), 3), 0.3)
add(bed, T("turns"), tone(note(72), 0.6, 5, (1, .4)), 0.05); add(bed, T("turns") + 0.1, tone(note(76), 0.6, 5, (1, .4)), 0.045)
add(bed, T("quizzes"), tone(note(79), 0.6, 5, (1, .4)), 0.05); add(bed, T("quizzes") + 0.1, tone(note(84), 0.6, 5, (1, .4)), 0.045)
# "low" a dull thud, "High" a bright lift
add(bed, T("low"), tone(note(43), 0.6, 5, (1, .3)), 0.12)
for i, m in enumerate([72, 76, 79, 84]): add(bed, T("high") + i * 0.07, tone(note(m), 0.5, 6, (1, .4, .2)), 0.07)
bed *= gate
# the tape stop: the pad bends down to nothing just before Jake speaks (only this sound plays through the gate)
d = np.arange(int(0.45 * SR)) / SR; f = note(48) * (1 - d / d[-1]) ** 2; ph = 2 * np.pi * np.cumsum(f) / SR
add(bed, STOP - 0.4, (np.sin(ph) + 0.4 * np.sin(2 * ph)) * (1 - d / d[-1]), 0.12)
# the card: a chime
add(bed, CARD, tone(note(84), 1.2, 3, (1, .3)), 0.12); add(bed, CARD + 0.1, tone(note(91), 1.0, 3, (1, .3)), 0.07); add(bed, CARD, sub(0.8), 0.3)
# voice + ducking
vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
envv = lp(np.abs(vo), 2205); duck = 1 - 0.45 * np.clip(envv / (envv.max() * 0.3), 0, 1)
m = np.tanh(bed * 1.3) / np.tanh(1.3) * duck * 0.55 + vo * 1.0
m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
# a limiter, then two-pass linear loudnorm aimed at -13.2 with a -2.5 dB true-peak ceiling (AAC adds about 1 dB of peak):
# the encoded mp4 measures about -14 LUFS with its true peak under -1 dB
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{D}/pre.wav", "-af", "alimiter=limit=0.25:attack=1:release=60:level=false,loudnorm=I=-13.2:TP=-2.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
ms = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
ln = "alimiter=limit=0.25:attack=1:release=60:level=false," + f"loudnorm=I=-13.2:TP=-2.5:LRA=11:measured_I={ms['input_i']}:measured_TP={ms['input_tp']}:measured_LRA={ms['input_lra']}:measured_thresh={ms['input_thresh']}:offset={ms['target_offset']}:linear=true"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", ln, "-ar", str(SR), f"{D}/mix.wav"], check=True); os.remove(f"{D}/pre.wav")
print("ok", round(DUR, 3))
