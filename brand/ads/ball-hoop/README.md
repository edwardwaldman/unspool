# Ball Hoop (ball-hoop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Goes In! Can you actually stop at
0 ms?". Same structure as Splat Drop (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms
readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz). Everything is ours, made in code
with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Goes In!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom; our student Theo (invented: green sweater, curly hair, glasses) stands behind his desk with his physics
  notes on projectile motion (x = v₀cosθ · t, y = v₀sinθ · t − ½gt², g = 9.8 m/s², horizontal speed stays the same, the path is a
  parabola, max range at 45° on flat ground with no air: all correct) and lobs a crumpled paper ball (our own lumpy low-poly
  model) across the room into a wire wastepaper bin. Board: "Physics · ch. 3 / projectiles test monday / (the bin is not a hoop)".
- **Eight rounds, 36 frames each:** "SHOT 1/8" … "SHOT 8/8". He holds the ball, swings, and it flies 17 frames on a parabola
  that crosses the bin's rim on frame 24 of the round, then drops in. Late frames get a sticker ("swish… but late 💀", "it's
  already in 😭", "you blinked", "the bin wins again", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The rim crossing falls between frames** on every round but one (offsets 0.45, −0.5, 0.3, −0.35, 0.55, 0, −0.4, 0.5 frames),
  so the nearest frames read ±10–18 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the ball
  sits right in the mouth of the bin (a lime glow on it), and his notes have become a phone with an **Unspool reel + quiz** of the
  same notes ("Projectile motion · x: same speed all the way · y: gravity, 9.8 m/s² down · → the path is a parabola", QUIZ "What
  shape is the path?" a circle / **a parabola ✓** / a straight line, "Correct!", unspool.cc), a lime frame and "your notes → an
  Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no watermark, no swearing; the only thing thrown is a paper ball into a bin.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (151 characters, `script.txt`): "Pause it right as the paper ball goes in the bin. Or just take a picture of your notes,
  or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.578 s lead-in, sped up 1.08x with rubberband (pitch/formants kept), padded to
  9.6 s; voice ends 9.17 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 151.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 shots of 2 beats), kick + snap, plucked D → B minor → G → A bass and pads, a paper
crumple at the start of each shot, a soft whoosh while the ball flies, a papery thunk in the bin on each late shot, and a chime for
the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS,
limiter at −3.3 dBFS.

## Build

```
D=brand/ads/ball-hoop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 4 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D ball-hoop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-ball-hoop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-ball-hoop.mp4` (986,872 bytes) and `brand/social/full-frame/unspool-ad-ball-hoop.mp4` (1,047,078):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.3 LUFS, peak −2.6 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right as the paper ball goes in the bin, or just take a picture of
  your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
