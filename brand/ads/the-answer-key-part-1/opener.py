# The "You guys chose" opener for The Answer Key · Part 1 (the owner's 2026-12-09 rule: every Instagram story opens with
# "You guys chose: <short direct action>."). This ad has no narrator, so the line is Zoe's: one ElevenLabs take in her
# voice (Jessica, eleven_v4, the same settings as her story take), "You guys chose: follow Chloe.", made once by
# gen-take.py as voice-take-open.mp3. It plays over a short PREVIOUSLY poll card ("WHAT SHOULD ZOE DO?" A: Go home /
# B: Follow Chloe, B ticked on "follow"; no vote counts) over the blurred first frame of the copier room, and then the
# existing cut plays unchanged: Zoe followed Chloe, and the cold open is her finding Chloe and Ethan at the copier.
# The take keeps every word as read (brand/ads/README.md rule 6): only its pause after "chose:" is shortened, inside the
# silence, and it is sped up 1.10x with rubberband, pitch kept, like Zoe's story lines in build-vo.py.
#   brand/ads/tools/.venv/bin/python opener.py            # opener/web/tl.js + opener/open.wav (voice, bed, sounds)
#   node brand/ads/tools/render-fresh.mjs brand/ads/the-answer-key-part-1/opener 6     # opener/frames/
#   brand/ads/tools/.venv/bin/python opener.py assemble   # cut/frames (opener frames, then frames/ as they are) + cut/mix.wav
#   bash brand/ads/tools/encode.sh brand/ads/the-answer-key-part-1/cut the-answer-key-part-1
import json, os, subprocess, sys
import numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__)); SR = 44100; FPS = 30
OD = os.path.join(D, "opener")
TEMPO, MAXP, SIL, LEAD, TAIL = 1.10, 0.30, -33, 0.12, 0.15

def load(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def lufs(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(r.rsplit("I:", 1)[1].split("LUFS")[0]), float(r.rsplit("Peak:", 1)[1].split("dBFS")[0])

def build():
    a = load(os.path.join(D, "voice-take-open.mp3")); meta = json.load(open(os.path.join(D, "words-take-open.json"))); words = meta["words"]
    hop = SR // 100; fade = int(0.01 * SR)
    rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); silent = 20 * np.log10(rms / rms.max()) < SIL
    runs, i = [], 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]: j += 1
            runs.append((i * hop / SR, j * hop / SR)); i = j
        else: i += 1
    # the voice's own end: the end of the last sound above the silence line
    vend = max(e for s, e in [(0, 0)] + [(k * hop / SR, (k + 1) * hop / SR) for k in np.nonzero(~silent)[0]])
    a = a[:int(min(len(a), (vend + 0.08) * SR))].copy(); a[-fade:] *= np.linspace(1, 0, fade)
    parts, removed, t = [], [], 0.0
    for s, e in runs:                                  # shorten inner pauses only (not the lead-in or the tail)
        if e - s > MAXP + 0.04 and s > 0.05 and e < vend - 0.05:
            keep_to, resume = s + MAXP / 2, e - MAXP / 2
            seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
            if parts: seg[:fade] *= np.linspace(0, 1, fade)
            parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
    seg = a[int(t * SR):].copy()
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); x = np.concatenate(parts)
    tmp_in, tmp_out = os.path.join(OD, "_rb_in.wav"), os.path.join(OD, "_rb_out.wav")
    sf.write(tmp_in, x, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp_in, "-af", f"rubberband=tempo={TEMPO}:formant=preserved", "-ar", str(SR), "-ac", "1", tmp_out], check=True)
    x, _ = sf.read(tmp_out); os.remove(tmp_in); os.remove(tmp_out)
    tf = lambda s: LEAD + (s - sum(d for at, d in removed if at <= s)) / TEMPO
    voice_end = LEAD + len(x) / SR
    dur = round((voice_end + TAIL) * FPS) / FPS
    tl = {"words": [{"text": w["text"], "start": round(tf(w["start"]), 3), "end": round(min(tf(w["end"]), voice_end), 3)} for w in words],
          "voice_end": round(voice_end, 3), "dur": dur, "line": meta["text"]}
    open(os.path.join(OD, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")

    # ---- sound under the card, in the ad's own palette (mix.py): the soft D minor felt piano, the copier hum of the
    # cold open, and a quiet "correct" ding when B is ticked. The voice sits at the level it has in mix.wav.
    N = int(dur * SR); tt = np.arange(N) / SR; rng = np.random.default_rng(7)
    vo = np.zeros(N); vo[int(LEAD * SR):int(LEAD * SR) + len(x)] = x[:N - int(LEAD * SR)]
    bed = np.zeros(N); amb = np.zeros(N); sfx = np.zeros(N)
    note = lambda m: 440 * 2 ** ((m - 69) / 12)
    def add(buf, t0, y, g):
        s0 = int(t0 * SR); y = y[:max(0, N - s0)]; buf[s0:s0 + len(y)] += y * g
    def lp(y, n): return np.convolve(y, np.ones(n) / n, "same")
    def hp(y, n): return y - lp(y, n)
    def tone(f, d, dec=6, h=(1, .5, .25), att=0.005):
        t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / att) * np.exp(-t * dec)
        return sum(q * np.sin(2 * np.pi * f * (i + 1) * t) for i, q in enumerate(h)) * env
    def piano(f, d=2.4, vel=1.0):
        t = np.arange(int(SR * d)) / SR; y = np.zeros(len(t))
        for n in range(1, 7):
            fn = f * n * (1 + 0.0004 * n * n); q = vel / n ** 1.4; dec = 1.6 + 0.9 * n
            y += q * (np.sin(2 * np.pi * fn * t) + np.sin(2 * np.pi * fn * 1.0012 * t + 0.4)) * 0.5 * np.exp(-t * dec)
        y *= np.minimum(1, t / 0.006) * np.clip((d - t) / 0.3, 0, 1); return y
    BEAT = 60 / 66
    add(bed, 0.0, piano(note(38), 3.0, 0.9), 0.10)                       # low D pedal
    for k, m in enumerate([62, 65, 69, 65, 62, 65]):                     # a slow D minor arpeggio, as in the cold open
        if k * BEAT / 2 < dur - 0.3: add(bed, k * BEAT / 2, piano(note(m), BEAT * 2.2, 0.55), 0.10 * (0.8 if k % 2 else 1))
    hum = (np.sin(2 * np.pi * 60 * tt) * 0.5 + np.sin(2 * np.pi * 120 * tt) * 0.35 + np.sin(2 * np.pi * 180 * tt) * 0.12) + lp(rng.standard_normal(N), 40) * 0.25
    amb += hum * 0.05 * np.clip(tt / 0.4, 0, 1)
    tick = next(w for w in tl["words"] if w["text"].lower().startswith("follow"))["start"]
    add(sfx, tick - 0.03, hp(rng.standard_normal(int(0.015 * SR)) * np.exp(-np.arange(int(0.015 * SR)) / SR * 250), 2), 0.2)
    add(sfx, tick, tone(note(84), 0.5, 6, (1, .3)), 0.07); add(sfx, tick + 0.08, tone(note(91), 0.6, 6, (1, .3)), 0.07)
    envv = lp(np.abs(vo), 2205); duck = 1 - 0.5 * np.clip(envv / (envv.max() * 0.3), 0, 1)
    m = np.tanh(bed * 1.4) / np.tanh(1.4) * duck * 0.6 + amb * duck * 0.8 + sfx * (0.6 + 0.4 * duck) + vo
    m *= np.minimum(1, tt / 0.01)
    m[-int(0.25 * SR):] = (m[-int(0.25 * SR):] - vo[-int(0.25 * SR):]) * np.linspace(1, 0, int(0.25 * SR)) + vo[-int(0.25 * SR):]   # bed and hum out under the cut, voice untouched
    # the voice's gain in mix.wav (least squares of mix.wav on vo.wav at the best lag; the bed and effects don't correlate with the voice)
    mw, _ = sf.read(os.path.join(D, "mix.wav")); mw = mw if mw.ndim == 1 else mw.mean(1)
    vw, _ = sf.read(os.path.join(D, "vo.wav")); vw = vw if vw.ndim == 1 else vw.mean(1); n = min(len(mw), len(vw))
    L = 1 << int(np.ceil(np.log2(len(mw) + n))); c = np.fft.irfft(np.fft.rfft(mw, L) * np.conj(np.fft.rfft(vw[:n], L)), L)
    lag = int(np.argmax(c[:SR]))                       # the mastering limiter delays mix.wav by about 1 ms
    G = float(c[lag] / np.dot(vw[:n], vw[:n]))
    sf.write(os.path.join(OD, "open.wav"), (m * G).astype(np.float32), SR)
    print(f"opener: voice {LEAD:.2f}-{voice_end:.2f}s, card {dur:.3f}s ({round(dur * FPS)} frames), voice gain in mix.wav {G:.3f}, pauses cut {len(removed)}")
    print(" ".join(f"{w['text']}@{w['start']}" for w in tl["words"]))

def assemble():
    cut = os.path.join(D, "cut"); fr = os.path.join(cut, "frames"); os.makedirs(fr, exist_ok=True)
    for f in os.listdir(fr): os.remove(os.path.join(fr, f))
    of = sorted(f for f in os.listdir(os.path.join(OD, "frames")) if f.endswith(".jpg")); mf = sorted(f for f in os.listdir(os.path.join(D, "frames")) if f.endswith(".jpg"))
    for i, f in enumerate([os.path.join(OD, "frames", f) for f in of] + [os.path.join(D, "frames", f) for f in mf]):
        os.symlink(f, os.path.join(fr, f"f{i:05d}.jpg"))
    op, _ = sf.read(os.path.join(OD, "open.wav")); mw, _ = sf.read(os.path.join(D, "mix.wav")); mw = mw if mw.ndim == 1 else mw.mean(1)
    n0 = int(round(len(of) / FPS * SR)); op = np.concatenate([op, np.zeros(max(0, n0 - len(op)))])[:n0]
    sf.write(os.path.join(cut, "pre.wav"), np.concatenate([op, mw]).astype(np.float32), SR)
    # loudness: the cut's mix.wav is already -14 LUFS behind a -3.3 dBFS limiter; re-run the same gain + limiter on the whole
    g = -14 - lufs(os.path.join(cut, "pre.wav"))[0]
    for _ in range(6):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(cut, "pre.wav"), "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.68:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), os.path.join(cut, "mix.wav")], check=True)
        e = -14 - lufs(os.path.join(cut, "mix.wav"))[0]
        if abs(e) < 0.1: break
        g += e
    os.remove(os.path.join(cut, "pre.wav"))
    print(f"cut: {len(of)} opener + {len(mf)} story frames = {len(of) + len(mf)} ({(len(of) + len(mf)) / FPS:.3f}s); gain {g:+.2f} dB; mix", lufs(os.path.join(cut, "mix.wav")))

if __name__ == "__main__":
    assemble() if sys.argv[1:] == ["assemble"] else build()
