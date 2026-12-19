# Ice Drop (ice-drop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Splashes! Can you actually stop at
0 ms?". Same structure as Splat Drop (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms
readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz). Everything is ours, made in code
with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Splashes!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Nia (invented: teal hoodie, hair in a bun) holds an ice cube over a glass of lemonade
  next to her chemistry notes on density (ρ = m / V; water 1.00 g/cm³, ice 0.92 g/cm³ → ice floats; water expands ~9% when it
  freezes, hydrogen bonds hold ice in an open lattice: all correct). Board: "Chem · ch. 2 / density quiz thursday / (no drinks near
  the notes)".
- **Eight rounds, 36 frames each:** "DROP 1/8" … "DROP 8/8". She holds the cube (a small aiming sway), lets go, 13 frames of free
  fall, and the cube meets the drink on frame 30 of the round; late frames splash (drops, a ripple, lemonade spots on the notes)
  with a sticker ("SPLASH 💦", "lemonade on the notes 😭", "density test: cooked", "you blinked", …). Round 8 cuts straight into
  round 1, so the loop is seamless.
- **The touch falls between frames** on every round but one (offsets 0.5, −0.45, 0.35, −0.3, 0, 0.55, −0.5, 0.4 frames), so the
  nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 174 of 288 (5.800 s), round 5, on the word "Unspool"** (5.804 s). "0 ms ✓ PERFECT" in lime, the cube
  sits exactly on the surface with no splash, and the notes have become a phone with an **Unspool reel + quiz** of the same notes
  ("Why ice floats · ice 0.92 g/cm³ < water 1.00 · water expands ~9% frozen · less dense → it floats", QUIZ "Why does ice float?"
  it's colder / **less dense ✓** / it's hollow, "Correct!", unspool.cc), a lime frame, "your notes → an Unspool reel + quiz", and
  Nia's other hand up.
- **Near misses:** frame 173 "SO CLOSE · −33 ms", frame 175 "SO CLOSE · +33 ms 😩" (a small splash).

**Teen-safe:** invented characters only, no real person, no watermark, no swearing; the only mess is lemonade on paper.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (147 characters, `script.txt`): "Pause it right before the ice hits the drink. Or just take a picture of your notes, or
  upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.1 s lead-in, sped up 1.15x with rubberband (pitch/formants kept), padded to
  9.6 s; voice ends 8.10 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 5.804 s = the win frame.
- **ElevenLabs characters spent: 147.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked A minor → F → C → G bass and pads, a
small falling glide as each cube is let go, an ice plunk + splash + droplets + fizz on each late touch, and a chime for the 0 ms
round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS, limiter
at −3.3 dBFS.

## Build

```
D=brand/ads/ice-drop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 173 174 175                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 4 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D ice-drop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-ice-drop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-ice-drop.mp4` (842,577 bytes) and `brand/social/full-frame/unspool-ad-ice-drop.mp4` (900,551):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.6 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 174.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-174.png`, `check/near-and-seam.jpg` (0, 173, 175, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the ice hits the drink, or just take a picture of your
  notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
