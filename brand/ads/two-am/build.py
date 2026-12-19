# Build "Two a.m." (stressed, mid-looking student -> Unspool -> the looksmax guy from the highlight ad, valedictorian).
# Realistic AI video (ElevenLabs flow JdI7n8KXplRLjjgM1Vy9, Veo 3.1 Fast 1080p), one ElevenLabs voice take (Teke),
# original ElevenLabs music (sad piano half, then a happy half that starts on the switch).
#   brand/ads/tools/.venv/bin/python brand/ads/two-am/build.py
# Song version (the owner, 2026-12-08: "use trending music ... copy the music from the video I sent and sync it"):
#   SONG=/path/to/the-owner's-reference-reel.mp4 brand/ads/tools/.venv/bin/python brand/ads/two-am/build.py
# reads the song from the owner's reel (never copied into the repo) and writes brand/social/unspool-ad-two-am-song.mp4.
# Add NOVO=1 for no voiceover, the song alone at full level -> brand/social/unspool-ad-two-am-music-only.mp4.
# Inputs: clips/*.mp4, audio/voice-take.mp3 + words-take.json, audio/music-a.mp3 (its piano intro), audio/music-happy.mp3,
# and the snap-a-page ad (product insert + end card). Output: brand/social/unspool-ad-two-am.mp4
import json, os, subprocess
SONG = os.environ.get("SONG")
NOVO = bool(SONG and os.environ.get("NOVO"))   # owner 2026-12-08: "No voice over louder music way louder"
D = os.path.dirname(os.path.abspath(__file__)); W = f"{D}/work" + ("/song" if SONG else ""); os.makedirs(W, exist_ok=True)
ROOT = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, cwd=D).stdout.strip()
SNAP = f"{ROOT}/brand/social/unspool-ad-snap-a-page.mp4"
OUT = f"{ROOT}/brand/social/unspool-ad-two-am{'-music-only' if NOVO else '-song' if SONG else ''}.mp4"
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
def run(*a): subprocess.run(a, check=True)
def dur(f): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout)

# 1. Voice: the one take, with a little extra silence added inside the pauses after these words (no word is cut or moved
#    against its neighbours; the take itself is untouched, no speed-up).
words = json.load(open(f"{D}/audio/words-take.json"))["words"]
GAPS = {11: 0.45, 27: 0.25, 31: 0.2, 33: 0.25, 34: 0.3, 38: 0.3}     # after "tomorrow." "quizzes." "day." "plus." "Valedictorian." "tears."
if SONG: del GAPS[11]       # the song's drop lands on "So" (the cut to the snap) with no extra pause before it
cuts = sorted(GAPS); pieces, t0, T, shift = [], 0.0, [], 0.0
for i, w in enumerate(words):
    T.append(w["start"] + shift)
    if i in GAPS:
        mid = (w["end"] + words[i + 1]["start"]) / 2; pieces.append((t0, mid, GAPS[i])); t0 = mid; shift += GAPS[i]
pieces.append((t0, None, 0))
VO_END = words[-1]["end"] + shift
fc, labels = [], []
for k, (a, b, g) in enumerate(pieces):
    trim = f"atrim={a}" + (f":{b}" if b else "")
    fc.append(f"[0]aresample=44100,{trim},asetpts=PTS-STARTPTS,apad=pad_dur={g}[p{k}]"); labels.append(f"[p{k}]")
fc.append(f"{''.join(labels)}concat=n={len(labels)}:v=0:a=1[vo]")
run("ffmpeg", "-v", "error", "-y", "-i", f"{D}/audio/voice-take.mp3", "-filter_complex", ";".join(fc), "-map", "[vo]", "-ac", "1", f"{W}/vo.wav")

# 2. Picture: one shot per beat, cut on the word that starts the next beat.
END_CARD = 2.6
BEATS = [  # (clip, in-point s, ends at word index or "vo", grade, caption "line1|line2")
    ("G1.mp4", 3.0, 6, "before", "you. 2 a.m.|3 chapters behind."),
    ("G2.mp4", 2.0, 10, "before", "same page,|sixth time."),
    ("G3.mp4", 3.4, 12, "before", "test's|tomorrow."),
    ("G4.mp4", 4.3, 21, "turn", "so you take a picture|of your notes,"),
    ("SNAP", 6.2, 28, "none", "and Unspool turns them|into reels and quizzes."),
    ("G5.mp4", 3.6, 32, "after", "10 minutes|a day."),
    ("G6.mp4", 3.6, 34, "after", "|"),
    ("G8.mp4", 2.0, 35, "after", "valedictorian.|"),
    ("S9.mp4", 1.0, 39, "after", "mom's crying.|good tears."),
    ("G7.mp4", 4.6, "vo", "after", "and you haven't seen|2 a.m. since."),
]
for k, v in json.loads(os.environ.get("INPOINTS", "{}")).items(): BEATS[int(k)] = (BEATS[int(k)][0], float(v), *BEATS[int(k)][2:])
GRADE = {"before": "eq=saturation=0.22:contrast=1.08:brightness=-0.03,colorbalance=bs=0.10:bm=0.05",
         "turn": "eq=saturation=1.05", "after": "eq=saturation=1.18:contrast=1.04", "none": "null"}
V = "scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,fps=30,setsar=1"
def cap(text, cid, a, b):
    l1, l2 = (text.split("|") + [""])[:2]; f = []
    for n, line in enumerate([l1, l2]):
        if not line: continue
        p = f"{W}/cap-{cid}-{n}.txt"; open(p, "w").write(line)
        size = 110 if line in ("A+",) else 64
        f.append(f"drawtext=fontfile={FONT}:textfile={p}:fontsize={size}:fontcolor=white:borderw=8:bordercolor=black:"
                 f"x=(w-tw)/2:y={1080 + n * 82}:enable='between(t,{a:.3f},{b:.3f})'")
    return ",".join(f) or "null"
starts, t = [], 0.0
for k, (clip, inp, endw, grade, text) in enumerate(BEATS):
    end = VO_END + 0.55 if endw == "vo" else T[endw]
    L = end - t; src = SNAP if clip == "SNAP" else f"{D}/clips/{clip}"
    vf = f"{V},{GRADE[grade]},{cap(text, k, 0.0, L)},format=yuv420p"
    run("ffmpeg", "-v", "error", "-y", "-ss", f"{inp}", "-i", src, "-t", f"{L:.3f}", "-vf", vf, "-an",
        "-c:v", "libx264", "-crf", "23", "-preset", "medium", "-r", "30", f"{W}/v{k:02d}.mp4")
    starts.append(t); t += dur(f"{W}/v{k:02d}.mp4")
k = len(BEATS)
run("ffmpeg", "-v", "error", "-y", "-ss", "9.25", "-i", SNAP, "-t", f"{END_CARD}", "-vf", f"{V},fade=t=out:st={END_CARD - 0.25}:d=0.25,format=yuv420p",
    "-an", "-c:v", "libx264", "-crf", "23", "-preset", "medium", "-r", "30", f"{W}/v{k:02d}.mp4")
TOT = t + dur(f"{W}/v{k:02d}.mp4")
open(f"{W}/list.txt", "w").write("".join(f"file 'v{i:02d}.mp4'\n" for i in range(k + 1)))
run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{W}/list.txt", "-c", "copy", f"{W}/video.mp4")
SWITCH = T[16]              # "picture": the phone flash (G4 at 4.3 s + 0.7 s); sad piano out, happy track in

# 3. Mix.
ms = lambda s: int(round(s * 1000))
DIP = f"volume=0.35:enable='between(t,{T[20] - 0.1:.2f},{T[23] + 0.05:.2f})'"   # "and Unspool turns them" must read clearly
DUCK = (f"[0]aresample=44100,apad=whole_dur={TOT},asplit=2[v1][v2];"
        f"[mus][v1]sidechaincompress=threshold=0.02:ratio=10:attack=10:release=300[duck];"
        f"[duck][v2]amix=inputs=2:normalize=0:weights='1 1.6',atrim=0:{TOT},loudnorm=I=-14:TP=-1.5:LRA=11[out]")
if SONG:
    # The reel's song, beat-synced: its drop (6.93 s in the song) lands on "So", the cut to the snap. Its beat grid is
    # 0.4805 s (124.9 BPM); the "So get away" pickup sits on the beat at 6.449 s and 14.137 s is exactly 4 bars later, so
    # at 14.137 s it loops back to the pickup (the reel cuts the song at 14.3 s). The second drop lands on "valedictorian",
    # the third on the end card.
    PICK, DROP, LOOP_END = 6.449, 6.93, 14.137
    O = T[12] - DROP; L2 = LOOP_END - PICK; t2 = O + LOOP_END; t3 = t2 + L2; L3 = TOT - t3
    mus = (f"[1]aresample=44100,asplit=3[s1][s2][s3];"
           f"[s1]atrim=0:{LOOP_END},asetpts=PTS-STARTPTS,afade=t=out:st={LOOP_END - 0.012}:d=0.012,adelay={ms(O)}|{ms(O)}[m1];"
           f"[s2]atrim={PICK}:{LOOP_END},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={L2 - 0.012}:d=0.012,adelay={ms(t2)}|{ms(t2)}[m2];"
           f"[s3]atrim={PICK}:{PICK + L3},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={L3 - 0.7}:d=0.7,adelay={ms(t3)}|{ms(t3)}[m3];"
           f"[m1][m2][m3]amix=inputs=3:normalize=0:duration=longest" + ("" if NOVO else f",volume=0.5,{DIP}") + "[mus];")
    if NOVO:   # no voiceover: the song alone at full level (captions still carry the story and the snap line)
        run("ffmpeg", "-v", "error", "-y", "-i", SONG, "-filter_complex",
            mus.replace("[1]", "[0]") + f"[mus]atrim=0:{TOT},loudnorm=I=-10:TP=-1:LRA=11[out]",
            "-map", "[out]", "-ac", "2", "-ar", "44100", f"{W}/mix.wav")
    else:
        run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/vo.wav", "-i", SONG, "-filter_complex", mus + DUCK,
            "-map", "[out]", "-ac", "2", "-ar", "44100", f"{W}/mix.wav")
    SWITCH = T[12]
else:
    # sad piano (music-a's intro) up to the switch, the happy track from the switch to the end; music ducks under the voice
    run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/vo.wav", "-i", f"{D}/audio/music-a.mp3", "-i", f"{D}/audio/music-happy.mp3",
        "-filter_complex",
        f"[1]aresample=44100,atrim=0:{SWITCH + 0.05},afade=t=out:st={SWITCH - 0.25}:d=0.3,volume=0.9[sad];"
        f"[2]aresample=44100,atrim=0:{TOT - SWITCH},afade=t=in:d=0.04,afade=t=out:st={TOT - SWITCH - 0.6}:d=0.6,adelay={ms(SWITCH)}|{ms(SWITCH)},volume=0.42[hap];"
        f"[sad][hap]amix=inputs=2:normalize=0:duration=longest,{DIP}[mus];" + DUCK,
        "-map", "[out]", "-ac", "2", "-ar", "44100", f"{W}/mix.wav")
run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/video.mp4", "-i", f"{W}/mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", OUT)
print(f"voice ends {VO_END:.2f}s; switch at {SWITCH:.2f}s; cuts: " + " ".join(f"{s:.2f}" for s in starts) + f"; total {TOT:.2f}s -> {OUT}")
