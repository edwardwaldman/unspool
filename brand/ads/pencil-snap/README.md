# Pencil Snap (pencil-snap), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Snaps! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ice Drop, Ball Hoop and Glass Tip (title, product band on every frame, 8 rounds, a bottom
panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel +
quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Snaps!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Kai (invented: blue sweater, spiky hair), stressed over his chemistry notes on graphite
  (pencil "lead" is graphite + clay, pure carbon, no lead; each carbon bonded to 3 others in flat layers with weak forces between
  them, so the layers slide and it is soft; free electrons, so it conducts; a sketch of two hexagon layers: all correct), bends
  a pencil (our own model: yellow hex body, sharpened tip, pink eraser) with both thumbs. Board: "Chemistry · ch. 4 / bonding
  quiz monday / (bring a pencil. a whole one.)".
- **Eight rounds, 36 frames each:** "SNAP 1/8" … "SNAP 8/8". He grips it, bends it harder and harder for 18 frames (shaking
  near the end) and it snaps on frame 24 of the round; late frames show the break (a flash ring, splinters and graphite bits, the
  two halves flying onto the desk, his hands flung apart) with a sticker ("SNAP 💥", "it's two pencils now 😭", "you blinked",
  "RIP pencil ✏️", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The snap falls between frames** on every round but one (offsets −0.35, 0.45, −0.5, 0.3, −0.45, 0, 0.5, −0.4 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the pencil
  bent as far as it goes but still in one piece, and a phone held up in front of the view shows the same notes as an **Unspool
  reel + quiz** ("Why pencils write · graphite: layers of carbon, each C bonded to 3 others · weak forces → layers slide", QUIZ
  "Why does graphite write?" it melts on paper / **its layers slide ✓** / it's made of lead, "Correct!", unspool.cc), a lime
  frame, "your notes → an Unspool reel + quiz", and Kai grinning.
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩" (the crack, fewer splinters).

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the only thing broken is a
pencil.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (141 characters, `script.txt`): "Pause it right before the pencil snaps. Or just take a picture of your notes, or upload a
  PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.781 s lead-in, sped up 1.05x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.31 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 141.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 bends of 2 beats), kick + snap, plucked B minor → G → D → A bass and pads, a
woody creak that gets faster and louder while the pencil bends, a sharp crack + splinter ticks + a clatter on the desk on each
late snap, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there).
Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/pencil-snap
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D pencil-snap
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-pencil-snap.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-pencil-snap.mp4` (1,175,801 bytes) and `brand/social/full-frame/unspool-ad-pencil-snap.mp4`
  (1,360,377): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.8 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the pencil snaps, or just take a picture of your notes
  or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
