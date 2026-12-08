# "Two a.m." short cut: exactly the length of the reference reel's song (14.37 s), no voiceover.
# Owner, 2026-12-08: "Have it only last the duration of the audio, have the unspool thing be shorter but more concise,
# and just have it as 'things don't have to be the same' throughout the grey parts."
#   SONG=/path/to/the-owner's-reference-reel.mp4 brand/ads/tools/.venv/bin/python brand/ads/two-am/build-short.py
# The song is read from the owner's reel and never copied into the repo. Every cut sits on the song's beat grid
# (0.4805 s, 124.9 BPM); the drop (6.93 s) is the switch from grey to colour, on the phone's flash.
import os, subprocess
SONG = os.environ["SONG"]
D = os.path.dirname(os.path.abspath(__file__)); W = f"{D}/work/short"; os.makedirs(W, exist_ok=True)
ROOT = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, cwd=D).stdout.strip()
SNAP = f"{ROOT}/brand/social/unspool-ad-snap-a-page.mp4"
OUT = f"{ROOT}/brand/social/unspool-ad-two-am-short.mp4"
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
def run(*a): subprocess.run(a, check=True)

P, DROP, END = 0.4805, 6.93, 14.37          # beat, drop, where the song stops in the reel (then only Instagram's outro)
b = lambda n: DROP + n * P                  # n beats after the drop (negative = before)
GREY = "things don't have to|be the same."
SHOTS = [  # (source, in-point s, start, end, grade, caption "line1|line2", caption y)
    ("G1.mp4", 3.0, 0.0,   b(-9), "before", GREY, 1080),
    ("G2.mp4", 2.0, b(-9), b(-4), "before", GREY, 1080),
    ("G3.mp4", 3.4, b(-4), b(0),  "before", GREY, 1080),
    ("G4.mp4", 4.85, b(0), b(2),  "turn",   "snap your notes.|", 1080),
    # the picture: snap-a-page's phone frames the page, shutter, photo (its 0.9-2.9 s, played about 2x)
    ("SNAP",   0.9, b(2),  b(4),  "none",   "|", 0, 2.0),
    # the scrolling reels: snap-a-page's "Just watch." phone swiping through the reels (its 6.3-9.0 s, about 1.9x)
    ("SNAP",   6.3, b(4),  b(7),  "none",   "Unspool turns it into|reels + quizzes.", 1540, 2.7),
    # back to the montage, cut on the beat
    ("G5.mp4", 3.6, b(7),  b(9),  "after",  "|", 0),
    ("G6.mp4", 3.6, b(9),  b(10), "after",  "|", 0),
    ("G8.mp4", 2.0, b(10), b(11), "after",  "|", 0),
    ("S9.mp4", 1.0, b(11), b(12), "after",  "|", 0),
    ("G7.mp4", 4.6, b(12), END,   "after",  "unspool.cc|", 1080),
]
GRADE = {"before": "eq=saturation=0.22:contrast=1.08:brightness=-0.03,colorbalance=bs=0.10:bm=0.05",
         "turn": "eq=saturation=1.05", "after": "eq=saturation=1.18:contrast=1.04", "none": "null"}
V = "scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,fps=30,setsar=1"
def cap(text, cid, y):
    f = []
    for n, line in enumerate(text.split("|")):
        if not line: continue
        p = f"{W}/cap-{cid}-{n}.txt"; open(p, "w").write(line)
        f.append(f"drawtext=fontfile={FONT}:textfile={p}:fontsize=68:fontcolor=white:borderw=8:bordercolor=black:"
                 f"x=(w-tw)/2:y={y + n * 86}")
    return ",".join(f) or "null"
# Lengths are rounded to whole frames from the absolute times, so the cuts never drift off the beat.
fr = lambda t: round(t * 30)
for k, (src, inp, a, z, grade, text, y, *span) in enumerate(SHOTS):
    n = fr(z) - fr(a); path = SNAP if src == "SNAP" else f"{D}/clips/{src}"
    speed = f"setpts=PTS*{(z - a) / span[0]:.4f}," if span else ""     # span: seconds of source squeezed into the slot
    vf = f"{speed}{V},{GRADE[grade]},{cap(text, k, y)},format=yuv420p"
    run("ffmpeg", "-v", "error", "-y", "-ss", f"{inp}", "-i", path, "-frames:v", str(n), "-vf", vf, "-an",
        "-c:v", "libx264", "-crf", "21", "-preset", "medium", "-r", "30", f"{W}/v{k:02d}.mp4")
open(f"{W}/list.txt", "w").write("".join(f"file 'v{i:02d}.mp4'\n" for i in range(len(SHOTS))))
run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{W}/list.txt", "-c", "copy", f"{W}/video.mp4")
TOT = fr(END) / 30
# The song from its first frame, as in the reel, stopped where the reel stops it; no voice, full level.
run("ffmpeg", "-v", "error", "-y", "-i", SONG, "-af",
    f"aresample=44100,atrim=0:{TOT},afade=t=out:st={TOT - 0.04}:d=0.04,loudnorm=I=-10:TP=-1:LRA=11",
    "-ac", "2", "-ar", "44100", f"{W}/mix.wav")
run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/video.mp4", "-i", f"{W}/mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
    "-c:a", "aac", "-b:a", "192k", "-t", f"{TOT}", "-movflags", "+faststart", OUT)
print("cuts: " + " ".join(f"{s[2]:.2f}" for s in SHOTS) + f"; total {TOT:.2f}s -> {OUT}")
