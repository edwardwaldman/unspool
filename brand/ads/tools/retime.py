# Re-voice an animated ad with one clean ElevenLabs take, without rebuilding the voice word by word.
#
# The owner (2026-12-06) said the story ads' voice was choppy: their voice had been cut into single words and glued back
# together with the gaps closed. This tool keeps every sentence exactly as ElevenLabs read it. It only shortens long
# silences between sentences (the cuts land inside silence, with short fades) and speeds the whole take up a little
# with rubberband, which keeps the pitch. The page and the music were timed to the old voice, so it writes a time map
# from the new voice's timeline to the old one:
#   - web/retime.js (window.RETIME): the page shows, at time t, the frame the old timeline had at W(t);
#   - retime.json "anchors": mix.py moves every sound effect to its new time.
# Anchors sit on the first word of each phrase, so captions, cuts, the shutter and every hit land on their word.
#
#   brand/ads/tools/.venv/bin/python brand/ads/tools/retime.py <ad dir> <build dir>
# Reads <ad dir>/voice-take.mp3, <ad dir>/words-take.json (the take's word times) and <ad dir>/retime.json
# ({"tempo", "max_pause", "silence_db", "lead", "dur_old", "phrases": [[first words as spoken, start in the old timeline], ...],
#   "last_end_old"}). Writes <build dir>/vo.wav and <build dir>/web/retime.js, and the anchors back into retime.json.
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf

AD, OUT = sys.argv[1], sys.argv[2]
SR = 44100
cfg = json.load(open(os.path.join(AD, "retime.json")))
TEMPO, MAXP, LEAD, SIL = cfg["tempo"], cfg.get("max_pause", 0.22), cfg.get("lead", 0.08), cfg.get("silence_db", -33)
words = [w for w in json.load(open(os.path.join(AD, "words-take.json")))["words"] if w.get("type", "word") == "word"]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(AD, "voice-take.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, "<f4").copy()

# 1. silent stretches from the audio itself (10 ms frames, silence_db under the loudest frame)
hop = SR // 100
rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12)
db = 20 * np.log10(rms / rms.max())
silent = db < SIL
runs, i = [], 0
while i < len(silent):
    if silent[i]:
        j = i
        while j < len(silent) and silent[j]: j += 1
        runs.append((i * hop / SR, j * hop / SR)); i = j
    else: i += 1
# only silences between words (never inside one), longer than max_pause, get shortened to max_pause
cuts = [(s, e) for s, e in runs if e - s > MAXP + 0.04 and s > 0.05 and e < len(a) / SR - 0.05]
parts, removed, t = [], [], 0.0
fade = int(0.01 * SR)
for s, e in cuts:
    keep_to, resume = s + MAXP / 2, e - MAXP / 2
    seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
seg = a[int(t * SR):].copy()
if parts: seg[:fade] *= np.linspace(0, 1, fade)
parts.append(seg)
tight = np.concatenate(parts)
def take_to_final(x):  # a time in the take -> the same moment in vo.wav
    gone = sum(d for at, d in removed if at <= x)
    return LEAD + (x - gone) / TEMPO

os.makedirs(os.path.join(OUT, "web"), exist_ok=True)
sf.write(os.path.join(OUT, "vo-tight.wav"), tight, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(OUT, "vo-tight.wav"), "-af", f"rubberband=tempo={TEMPO}:formant=preserved,adelay={int(LEAD * 1000)}",
                "-ar", str(SR), "-ac", "1", os.path.join(OUT, "vo.wav")], check=True)
os.remove(os.path.join(OUT, "vo-tight.wav"))
vo_len = sf.info(os.path.join(OUT, "vo.wav")).duration

# 2. anchors: each phrase's first word in the new voice <-> its start in the old timeline
NUM = {"12": "twelve", "10,000": "ten thousand", "unspool.cc": "unspool dot c c"}
norm = lambda s: [x for x in re.sub(r"[^a-z0-9' ]", " ", " ".join(NUM.get(w, w) for w in s.lower().split())).split() if x]
toks = []
for k, w in enumerate(words):
    for x in norm(w["text"]): toks.append((x, k))
anchors, pos = [], 0
for phrase, old in cfg["phrases"]:
    p = norm(phrase)
    for i in range(pos, len(toks) - len(p) + 1):
        if [x for x, _ in toks[i:i + len(p)]] == p: break
    else: raise SystemExit(f"phrase not found in the take: {phrase}")
    anchors.append([round(take_to_final(words[toks[i][1]]["start"]), 3), old]); pos = i + len(p)
anchors.append([round(take_to_final(words[-1]["end"]), 3), cfg["last_end_old"]])
anchors.sort()
assert all(anchors[k][1] < anchors[k + 1][1] for k in range(len(anchors) - 1)), "anchors out of order"
old_to_new = lambda x: float(np.interp(x, [o for _, o in anchors], [n for n, _ in anchors])) if anchors[0][1] <= x <= anchors[-1][1] else (x + anchors[0][0] - anchors[0][1] if x < anchors[0][1] else x + anchors[-1][0] - anchors[-1][1])
dur_new = round(old_to_new(cfg["dur_old"]), 3)
cfg.update({"anchors": anchors, "dur_new": dur_new, "voice_seconds": round(vo_len, 3)})
json.dump(cfg, open(os.path.join(AD, "retime.json"), "w"), indent=1)
open(os.path.join(OUT, "web", "retime.js"), "w").write(f"window.RETIME = {json.dumps({'anchors': anchors, 'dur': dur_new})};\n")
print(f"take {len(a) / SR:.2f}s -> voice {vo_len:.2f}s (tempo {TEMPO}, {len(cuts)} pauses shortened), ad {cfg['dur_old']}s -> {dur_new}s")
