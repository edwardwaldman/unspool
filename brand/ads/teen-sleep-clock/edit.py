# Cut the one ElevenLabs take (voice-take.mp3, word times in words-take.json) into one clip per line for vo.py's
# "files" engine. Every cut lands in the silence before a line's first word, so each sentence stays exactly as it was
# read (no word-by-word editing: the owner said that made the voice choppy). Trailing silence is trimmed by level.
#   brand/ads/tools/.venv/bin/python brand/ads/teen-sleep-clock/edit.py <ad dir>     -> <ad dir>/vo/<shot>.wav
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; os.makedirs(f"{OUT}/vo", exist_ok=True); SR = 44100
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{HERE}/voice-take.mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, dtype="<f4").copy()
W = json.load(open(f"{HERE}/words-take.json"))["words"]
lines = [l for l in json.load(open(f"{HERE}/lines.json"))["lines"] if l[1]]
norm = lambda s: re.sub(r"[^a-z0-9']", "", s.lower())
starts, k = [], 0
for shot, text, *_ in lines:  # each line's first word, in order
    first = norm(text.split()[0])
    while norm(W[k]["text"]) != first: k += 1
    starts.append(k); k += len(text.split())
peak = np.abs(a).max()
for n, (shot, *_ ) in enumerate(lines):
    s = max(0.0, W[starts[n]]["start"] - 0.04)
    e = W[starts[n + 1]]["start"] - 0.04 if n + 1 < len(lines) else len(a) / SR
    x = a[int(s * SR):int(e * SR)].copy()
    loud = np.where(np.abs(x) > peak * 0.02)[0]  # trim the silence after the last word, keep 60 ms of tail
    if len(loud): x = x[:min(len(x), loud[-1] + int(0.06 * SR))]
    f = int(0.004 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    sf.write(f"{OUT}/vo/{shot}.wav", x.astype(np.float32), SR); print(shot, round(len(x) / SR, 2))
