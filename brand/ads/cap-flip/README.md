# Cap Flip (cap-flip), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Right As It Lands! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ball Hoop, Phone Drop and Domino Fall (title, product band on every frame, 8 rounds, a
bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool
reel + quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Right As It Lands!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Maya (invented: yellow cardigan over a white tee, hair in a bun) has her water bottle
  (our own model, a made-up "drink water :)" label) with its blue cap off beside her hand; her notebook behind is on water (H₂O:
  2 H + 1 O with covalent bonds, freezes at 0 °C, boils at 100 °C at sea level, ice is less dense so it floats, the 104.5° bond
  angle, density ≈ 1 g/cm³: all correct). Board: "Chemistry · ch. 4 / water quiz monday / (no cap flips in the lab)".
- **Eight rounds, 36 frames each:** "FLIP 1/8" … "FLIP 8/8". She reaches in and flicks the cap; it flies 14 frames on an arc,
  flipping twice, and touches down upright on frame 24 of the round. Late frames show it settling with a little wobble and a ring
  on the desk, with a sticker ("UPRIGHT 🧢", "it stuck the landing 😭", "you blinked", "cap flip: 10/10", …). Round 8 cuts
  straight into round 1, so the loop is seamless.
- **The touchdown falls between frames** on every round but one (offsets 0.4, −0.45, 0.3, −0.5, 0.45, 0, −0.35, 0.5 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the cap just
  touching down upright (a lime glow on it), and a phone held up in front of the view shows the same notes as an **Unspool reel +
  quiz** ("Water, H₂O · 2 hydrogen + 1 oxygen · freezes at 0 °C · boils at 100 °C · → ice is less dense, so it floats", QUIZ "Why
  does ice float?" it's colder / **it's less dense ✓** / it has air in it, "Correct!", unspool.cc), a lime frame, and "your notes
  → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms" (the cap a hair above the desk), frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the only thing flipped is a
bottle cap.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (149 characters, `script.txt`): "Pause it right as the bottle cap lands upright. Or just take a picture of your notes, or
  upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.504 s lead-in, sped up 1.08x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.17 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 149.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 flips of 2 beats), kick + snap, plucked D → B minor → G → A bass and pads, a
thumb flick and a rising whirr while the cap spins, a plastic tok + tiny rattle on each late landing, and a chime for the 0 ms
round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS,
limiter at −3.3 dBFS.

## Build

```
D=brand/ads/cap-flip
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D cap-flip
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-cap-flip.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-cap-flip.mp4` (1,114,097 bytes) and `brand/social/full-frame/unspool-ad-cap-flip.mp4`
  (1,212,661): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.4 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right as the bottle cap lands upright. Or just take a picture of
  your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
