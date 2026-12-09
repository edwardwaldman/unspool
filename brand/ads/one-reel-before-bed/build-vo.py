# One Reel Before Bed voice: two ElevenLabs takes, one per voice (brand/ads/README.md rule 6), the same two-voice approach
# as the-text-part-4/build-vo.py. Each take keeps every sentence as it was read: only the long pauses between sentences
# are shortened (cut inside silence, 10 ms fades), and each take is sped up with rubberband, pitch kept (ME 1.12x,
# MIA 1.05x; the cap is 1.15x). A slightly longer beat is kept before some lines (the story's turns). Then ME's take is
# opened in the silence after the five lines Mia answers, and her five lines (cut from her take in the silence between
# her lines) are laid in those gaps at their own speed.
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take-{me,mia}.mp3, words-take-{me,mia}.json, script.json;
#                                                    writes vo.wav and web/tl.js)
import json, os, subprocess, tempfile
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
LEAD, SIL = 0.10, -33
ME = {"tempo": 1.12, "maxp": 0.26, "beats": {"Last month": 0.42, "So Mia": 0.34, "And every": 0.36, "Then tonight,": 0.62, "Every night, she'd": 0.36,
                                          "For me.": 0.34, "So for": 0.55, "At the": 0.55, "That night,": 0.72, "The chemistry": 0.62}}
MIA = {"tempo": 1.05, "maxp": 0.30, "beats": {"One reel": 0.40}}
# Mia's lines go in after these ME lines: (index of the last ME word before the gap, silence before her line, after it)
GAPS = [(None, 0.24, 0.30), (None, 0.30, 0.45), (None, 0.34, 0.30), (None, 0.22, 0.28), (None, 0.55, 0.0)]
FADE = int(0.01 * SR)
S = json.load(open(os.path.join(HERE, "script.json")))["lines"]

def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def rubber(x, tempo):
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/in.wav", x, SR)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/in.wav", "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", f"{d}/out.wav"], check=True)
        y, _ = sf.read(f"{d}/out.wav"); return y
def frames_db(a, hop):
    rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); return 20 * np.log10(rms / rms.max())
def shorten(name, cfg):
    """the take with its long pauses shortened and sped up; returns (audio, words, take time -> output time)"""
    a = load(os.path.join(HERE, f"voice-take-{name}.mp3")); words = json.load(open(os.path.join(HERE, f"words-take-{name}.json")))["words"]
    hop = SR // 100; silent = frames_db(a, hop) < SIL; runs, i = [], 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]: j += 1
            runs.append((i * hop / SR, j * hop / SR)); i = j
        else: i += 1
    def keep_for(e):
        nxt = next((k for k, w in enumerate(words) if w["start"] >= e - 0.12), None)
        if nxt is None: return cfg["maxp"]
        two = " ".join(w["text"] for w in words[nxt:nxt + 3])
        return next((v * cfg["tempo"] for p, v in cfg["beats"].items() if two.startswith(p)), cfg["maxp"])
    cuts = [(s, e, keep_for(e)) for s, e in runs if s > 0.05 and e < len(a) / SR - 0.05]
    cuts = [(s, e, kp) for s, e, kp in cuts if e - s > kp + 0.04]
    parts, removed, t = [], [], 0.0
    for s, e, kp in cuts:
        keep_to, resume = s + kp / 2, e - kp / 2
        seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-FADE:] *= np.linspace(1, 0, FADE)
        if parts: seg[:FADE] *= np.linspace(0, 1, FADE)
        parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
    seg = a[int(t * SR):].copy()
    if parts: seg[:FADE] *= np.linspace(0, 1, FADE)
    parts.append(seg)
    fast = rubber(np.concatenate(parts), cfg["tempo"])
    tf = lambda x: (x - sum(d for at, d in removed if at <= x)) / cfg["tempo"]
    print(f"{name}: take {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {cfg['tempo']} -> {len(fast)/SR:.2f}s")
    return fast, words, tf
def quietest(a, t0, t1):
    """the quietest 20 ms point between t0 and t1 (a cut inside the silence between two words)"""
    i0, i1, w = int(t0 * SR), int(t1 * SR), int(0.02 * SR)
    if i1 - i0 <= w: return (i0 + i1) // 2
    e = np.convolve(a[i0:i1] ** 2, np.ones(w), "valid"); return i0 + int(np.argmin(e)) + w // 2

me, mw, mtf = shorten("me", ME); mia, aw, atf = shorten("mia", MIA)
# which take word starts each script line
starts, ki = {"me": 0, "mia": 0}, []
for who, text in S:
    n = len(text.split()); ki.append((who, starts[who], starts[who] + n - 1)); starts[who] += n
assert starts["me"] == len(mw) and starts["mia"] == len(aw), (starts, len(mw), len(aw))
mia_lines = [(a0, a1) for who, a0, a1 in ki if who == "mia"]
gap_after = [ki[i - 1][2] for i, (who, _, _) in enumerate(ki) if who == "mia"]          # the ME word before each Mia line
assert len(mia_lines) == len(GAPS) == len(gap_after)
# Mia's lines, cut from her (shortened, sped-up) take in the silence between her lines and trimmed to the voice
bounds = [0] + [quietest(mia, atf(aw[a1]["end"]) - 0.03, atf(aw[a1 + 1]["start"]) + 0.03) for _, a1 in mia_lines[:-1]] + [len(mia)]
hop = SR // 200; segs = []
for k, (a0, a1) in enumerate(mia_lines):
    seg = mia[bounds[k]:bounds[k + 1]].copy(); db = frames_db(seg, hop) if len(seg) > hop else np.zeros(1)
    loud = np.where(db > -42)[0]; s0 = max(0, loud[0] * hop - int(0.05 * SR)); s1 = min(len(seg), (loud[-1] + 1) * hop + int(0.08 * SR))
    seg = seg[s0:s1]; seg[:FADE] *= np.linspace(0, 1, FADE); seg[-FADE:] *= np.linspace(1, 0, FADE)
    segs.append((seg, (bounds[k] + s0) / SR))
# ME's take, opened in the silence after each line Mia answers
cuts = [quietest(me, mtf(mw[w]["end"]) - 0.03, mtf(mw[w + 1]["start"]) + 0.03) if w + 1 < len(mw) else len(me) for w in gap_after]
out, t_ins, prev = [np.zeros(int(LEAD * SR))], [], 0
cur = LEAD
for k, c in enumerate(cuts):
    piece = me[prev:c]; out.append(piece); cur += len(piece) / SR
    pre, post = GAPS[k][1], GAPS[k][2]; seg, off = segs[k]
    out.append(np.zeros(int(pre * SR))); cur += pre; t_ins.append((c / SR, cur, off, len(seg) / SR, pre + len(seg) / SR + post))
    out.append(seg * 0.95); cur += len(seg) / SR; out.append(np.zeros(int(post * SR))); cur += post; prev = c
out.append(me[prev:]); vo = np.concatenate(out)
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
fin_me = lambda x: LEAD + mtf(x) + sum(d for at, _, _, _, d in t_ins if mtf(x) >= at)
words = []
for li, (who, a0, a1) in enumerate(ki):
    for j in range(a0, a1 + 1):
        if who == "me": s, e = fin_me(mw[j]["start"]), fin_me(mw[j]["end"]); txt = mw[j]["text"]
        else:
            k = next(n for n, (b0, b1) in enumerate(mia_lines) if b0 <= j <= b1); _, at0, off, _, _ = t_ins[k]
            s, e = at0 + atf(aw[j]["start"]) - off, at0 + atf(aw[j]["end"]) - off; txt = aw[j]["text"]
        words.append({"text": txt, "start": round(s, 3), "end": round(e, 3), "who": who, "line": li})
lines = [{"who": who, "start": next(w["start"] for w in words if w["line"] == li), "end": [w["end"] for w in words if w["line"] == li][-1]} for li, (who, _, _) in enumerate(ki)]
tl = {"words": words, "lines": lines, "voice_end": round(len(vo) / SR, 3)}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"voice ends {len(vo)/SR:.2f}s; Mia's lines at " + ", ".join(f"{t[1]:.2f}" for t in t_ins))
print(" ".join(f"{k}:{w['text']}@{w['start']}" + ("*" if w["who"] == "mia" else "") for k, w in enumerate(words)))
