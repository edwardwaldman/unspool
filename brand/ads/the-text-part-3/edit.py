# Build the voiceover from the take, word by word: keep the phrases below, close up the gaps inside a phrase,
# short pauses between phrases (a longer one before each gut punch), then speed up without changing pitch.
# Writes vo.wav (44.1 kHz), voice-tight.mp3 (the same, kept in git) and wt.json (word timings in the final audio, which the captions use).
#   cd brand/ads/the-text-part-3 && ../tools/.venv/bin/python edit.py 1.2
import json, subprocess, sys, numpy as np, soundfile as sf
SR = 44100; TEMPO = float(sys.argv[1]) if len(sys.argv) > 1 else 1.15
W = [w for w in json.load(open("words-take.json"))["words"] if w.get("type") == "word"]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "voice-take.mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, "<f4").copy()
env = np.convolve(np.abs(a), np.ones(441) / 441, "same"); THR = 0.025 * env.max()  # 10 ms loudness envelope, "silent" below 2.5% of the peak
# phrases as word-index ranges [first, last] (inclusive) into the take, and the pause after each
idx = {i: w["text"] for i, w in enumerate(W)}
def find(seq, start=0):
    toks = seq.split()
    for i in range(start, len(W)):
        if all(W[i + k]["text"].strip('",.?:!').rstrip('.').lower() == t.lower() for k, t in enumerate(toks)): return i, i + len(toks) - 1
    raise SystemExit(f"not found: {seq}")
PLAN = [  # (words as spoken, pause after)
    ("Most of you said", 0.06), ("Walk away", 0.22),
    ("So you shut your locker", 0.06), ("and walk right past him", 0.2),
    ("No notes", 0.1), ("Not one page", 0.24),
    ("The next morning", 0.08), ("the chem final", 0.2),
    ("Jake's staring at a blank page", 0.12), ("So is she", 0.24),
    ("But at midnight", 0.06), ("you'd turned your textbook", 0.04), ("into reels", 0.04), ("on unspool dot c c", 0.16),
    ("You watched them on the bus", 0.22),
    ("Grades go up at lunch", 0.14), ("You get an A", 0.16), ("Jake gets a D", 0.24),
    ("Then she texts you", 0.1), ("Can we talk", 0.12), ("I made a mistake", 0.24),
    ("Do you hear her out", 0.22), ("or leave her on read", 0.0),
]
out = [np.zeros(int(0.1 * SR))]; t = 0.1; words = []; pos = 0
for text, pause in PLAN:
    i0, i1 = find(text, pos); pos = i1 + 1
    for k in range(i0, i1 + 1):
        w = W[k]; s = max(0, int((w["start"] - 0.025) * SR)); e = int((w["end"] + 0.03) * SR)
        if k < i1:  # inside a phrase: keep at most 60 ms of the gap to the next word
            e = min(e, int((min(W[k + 1]["start"], w["end"] + 0.06)) * SR))
        else:  # end of a phrase: the take's word timings run on into the pause, so cut 100 ms after the voice fades
            on = np.nonzero(env[s:e] > THR)[0]
            if len(on): e = min(e, s + on[-1] + int(0.1 * SR))
        seg = a[s:e].copy(); f = int(0.006 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
        words.append({"w": w["text"], "s": round(t / TEMPO, 3), "e": round((t + min(w["end"] - w["start"], len(seg) / SR)) / TEMPO, 3)})
        out.append(seg); t += len(seg) / SR
    out.append(np.zeros(int(pause * SR))); t += pause
y = np.concatenate(out); sf.write("vo-raw.wav", y, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "vo-raw.wav", "-filter:a", f"atempo={TEMPO}", "-ar", str(SR), "-ac", "1", "vo.wav"], check=True)
json.dump({"tempo": TEMPO, "words": words}, open("wt.json", "w"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "vo.wav", "-b:a", "160k", "voice-tight.mp3"], check=True)  # the edited voice, kept in git (vo.wav is not)
print("dur", round(len(y) / SR / TEMPO, 2))
