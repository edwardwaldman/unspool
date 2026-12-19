# Cut the one ElevenLabs take (voice-take.mp3, word times in words-take.json) into one clip per line for vo.py's
# "files" engine, and shorten the two long pauses inside lines ("testing won. | Fifty-six", "Try it free, | at").
#   brand/ads/tools/.venv/bin/python brand/ads/future-girl-recall/edit.py <build dir>     -> <build dir>/vo/<shot>.wav
import os, sys, subprocess, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; os.makedirs(f"{OUT}/vo", exist_ok=True)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{HERE}/voice-take.mp3", "-ac", "1", "-ar", "44100", "-f", "f32le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, dtype="<f4").copy(); SR = 44100
# (shot, start, end, [(pause start, pause end, keep seconds), ...]) in take seconds, cut inside the silences
LINES = [("hook", 0.00, 2.30, []), ("setup", 2.72, 8.25, []), ("five", 8.58, 10.86, []),
         ("week", 11.16, 15.87, [(13.39, 13.77, 0.16), (14.82, 15.04, 0.12)]), ("so", 16.18, 18.37, []),
         ("learned", 18.65, 20.87, []), ("reels", 21.14, 25.00, []), ("cta", 25.31, 27.80, [(26.00, 26.18, 0.10)])]
S = lambda t: int(round(t * SR))
for shot, s, e, cuts in LINES:
    parts, t = [], s
    for ps, pe, keep in cuts:
        parts.append(a[S(t):S(ps + keep / 2)]); t = pe - keep / 2
    parts.append(a[S(t):S(e)])
    x = np.concatenate(parts); f = 0.004 * SR; ramp = np.minimum(1, np.minimum(np.arange(len(x)), np.arange(len(x))[::-1]) / f)
    sf.write(f"{OUT}/vo/{shot}.wav", (x * ramp).astype(np.float32), SR); print(shot, round(len(x) / SR, 2))
