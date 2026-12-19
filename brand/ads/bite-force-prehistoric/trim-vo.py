# Silence-only edits to the per-line clips that tools/take.py cut from the one take (README rule 6: trim silence,
# shorten pauses between sentences; no word moved, no gap between words closed inside a sentence):
#  - trailing quiet (breath / room tone under -40 dBFS RMS) after a line's last word is trimmed to 50 ms,
#  - any quiet run (under -36 dBFS) inside a line longer than 0.30 s is shortened to 0.26 s, cut in the middle of the silence.
# Writes vo/<shot>.wav in place and vo-cuts.json (where time was taken out, in seconds of the clip, before tempo).
import glob, json, os, numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); cuts = {}
for f in sorted(glob.glob(f"{H}/vo/*.wav")):
    x, sr = sf.read(f); w = int(0.01 * sr)
    rms = np.array([np.sqrt(np.mean(x[k:k + w] ** 2)) for k in range(0, len(x), w)]); loud = rms > 10 ** (-40 / 20)
    soft = rms > 10 ** (-36 / 20)   # pauses inside a line: room tone / breath under -36 dBFS counts as quiet (this take has a noisier floor)
    idx = np.where(loud)[0]; first, last = idx[0], idx[-1]
    keep = np.ones(len(x), bool); keep[min(len(x), (last + 1) * w + int(0.05 * sr)):] = False
    c, run = [], 0
    for i in range(first, last + 1):
        if not soft[i]: run += 1; continue
        if run * 0.01 > 0.30:
            a, b = (i - run) * w, i * w; mid = (a + b) // 2; cut = (b - a) - int(0.26 * sr)
            keep[mid - cut // 2: mid - cut // 2 + cut] = False; c.append([round((mid - cut // 2) / sr, 3), round(cut / sr, 3)])
        run = 0
    y = x[keep]; fd = int(0.004 * sr); y[-fd:] *= np.linspace(1, 0, fd)
    sf.write(f, y, sr); shot = os.path.basename(f)[:-4]; cuts[shot] = {"first_sound": round(first * w / sr, 3), "cuts": c}
    print(shot, round(len(x) / sr, 2), "->", round(len(y) / sr, 2), c)
json.dump(cuts, open(f"{H}/vo-cuts.json", "w"), indent=1)
