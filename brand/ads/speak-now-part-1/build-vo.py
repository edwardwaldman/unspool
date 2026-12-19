# Speak Now · Part 1 voice: four ElevenLabs takes, one per voice (you / the narrator: Teke; Sienna the bride: Jessica;
# Nate the groom: Liam; the security guard and the officiant: Bill), each read once (gen-take.py). Every take keeps every sentence as it was read (brand/ads/README.md rule 6): only the long pauses
# are shortened (cut inside silence, 10 ms fades), the take is sped up with rubberband (pitch kept, at most 1.15x), and
# it is cut into its lines in the silence between them. The lines are then laid out in story order with short gaps.
#   brand/ads/tools/.venv/bin/python build-vo.py   (reads voice-take-*.mp3, words-take-*.json; writes vo.wav and web/tl.js)
import json, os, subprocess
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 44100
MAXP, SIL = 0.22, -33
TEMPO = {"you": 1.12, "bride": 1.08, "groom": 1.05, "guard": 1.05}
# story order: (speaker, line index in that speaker's take, gap before it in seconds, beat name)
ORDER = [("you", 0, 0.45, "cold"), ("you", 1, 0.30, "hall"), ("you", 2, 0.30, "snap"), ("you", 3, 0.32, "lookup"),
         ("you", 4, 0.28, "kiss"), ("you", 5, 0.40, "decide"), ("you", 6, 0.45, "tell"),
         ("bride", 0, 0.12, "lie"), ("groom", 0, 0.30, "out"),
         ("you", 7, 0.55, "gone"), ("you", 8, 0.45, "remember"), ("guard", 0, 0.30, "cam"), ("you", 9, 0.30, "proof"),
         ("guard", 1, 0.85, "speak"), ("you", 10, 0.45, "poll")]
TAIL = 0.0
def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()
def rubber(x, tempo, tag):
    if tempo == 1: return x
    a, b = f"/tmp/_sn_rb_in_{tag}.wav", f"/tmp/_sn_rb_out_{tag}.wav"
    sf.write(a, x, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a, "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", b], check=True)
    y, _ = sf.read(b); return y
fade = int(0.01 * SR); hop = SR // 100
def process(name):
    """shorten the take's long pauses (inside silence), speed it up, return (audio, words with times in it, line word ranges)"""
    a = load(os.path.join(HERE, f"voice-take-{name}.mp3")); meta = json.load(open(os.path.join(HERE, f"words-take-{name}.json"))); words = meta["words"]
    lines, k = [], 0                                   # the take's text has one line per paragraph
    for para in [p for p in meta["text"].split("\n\n") if p.strip()]:
        n = len(para.split()); lines.append((k, k + n)); k += n
    assert k == len(words), (name, k, len(words))
    rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); silent = 20 * np.log10(rms / rms.max()) < SIL
    runs, i = [], 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]: j += 1
            runs.append((i * hop / SR, j * hop / SR)); i = j
        else: i += 1
    cuts = [(s, e) for s, e in runs if e - s > MAXP + 0.04 and s > 0.05 and e < len(a) / SR - 0.05]
    parts, removed, t = [], [], 0.0
    for s, e in cuts:
        keep_to, resume = s + MAXP / 2, e - MAXP / 2
        seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
        if parts: seg[:fade] *= np.linspace(0, 1, fade)
        parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
    seg = a[int(t * SR):].copy()
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg)
    tempo = TEMPO[name]; fast = rubber(np.concatenate(parts), tempo, name)
    tf = lambda x: (x - sum(d for at, d in removed if at <= x)) / tempo
    ws = [{"text": w["text"], "start": tf(w["start"]), "end": tf(w["end"])} for w in words]
    # cut points between lines: the quietest 10 ms in the gap between the last word of one line and the first of the next
    env = np.sqrt(np.array([np.mean(fast[i:i + hop] ** 2) for i in range(0, len(fast) - hop, hop)]) + 1e-12)
    bounds = [0.0]
    for (a0, a1), (b0, b1) in zip(lines, lines[1:]):
        lo, hi = int(ws[a1 - 1]["end"] * 100), max(int(ws[b0]["start"] * 100), int(ws[a1 - 1]["end"] * 100) + 1)
        f = lo + int(np.argmin(env[lo:hi])); bounds.append(f / 100)
    bounds.append(len(fast) / SR)
    print(f"{name}: take {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {tempo}, now {len(fast)/SR:.2f}s; cut levels (dB under peak):",
          [round(20 * np.log10(env[int(b * 100)] / env.max()), 1) for b in bounds[1:-1]])
    return fast, ws, lines, bounds, meta
TK = {n: process(n) for n in TEMPO}
out, tl_lines, t = [], [], 0.0
for spk, li, gap, beat in ORDER:
    fast, ws, lines, bounds, meta = TK[spk]
    s, e = bounds[li], bounds[li + 1]
    a0, a1 = lines[li]
    # trim the segment's silent ends to 0.06 s around its words, so the gaps in ORDER are the real gaps
    s = max(s, ws[a0]["start"] - 0.06); e = min(e, ws[a1 - 1]["end"] + 0.10)
    seg = fast[int(s * SR):int(e * SR)].copy(); seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    t += gap; start = t
    out.append((start, seg))
    tl_lines.append({"speaker": spk, "line": li, "beat": beat, "start": round(start, 3), "end": round(start + len(seg) / SR, 3),
                     "words": [{"text": w["text"], "start": round(start + w["start"] - s, 3), "end": round(start + w["end"] - s, 3)} for w in ws[a0:a1]]})
    t = start + len(seg) / SR
vo = np.zeros(int((t + TAIL) * SR) + 1)
for start, seg in out: vo[int(start * SR):int(start * SR) + len(seg)] += seg * 0.95
sf.write(os.path.join(HERE, "vo.wav"), vo.astype(np.float32), SR)
tl = {"lines": tl_lines, "voice_end": round(t, 3), "voices": {n: {"voice_id": TK[n][4]["voice_id"], "voice_name": TK[n][4]["voice_name"], "characters": TK[n][4]["characters"]} for n in TK}}
os.makedirs(os.path.join(HERE, "web"), exist_ok=True)
open(os.path.join(HERE, "web", "tl.js"), "w").write("window.TL = " + json.dumps(tl) + ";\n")
print(f"voice ends {t:.2f}s")
for L in tl_lines: print(f"{L['start']:6.2f}-{L['end']:6.2f} {L['speaker']:5} {L['beat']:8} " + " ".join(f"{w['text']}@{w['start']:.2f}" for w in L["words"]))
