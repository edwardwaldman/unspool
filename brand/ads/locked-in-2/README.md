# Locked In 2: Pop Quiz (locked-in-2), 8.0 s loop

**What it is.** A second pause-it-on-the-frame loop in the `locked-in` format (sliding meter left-right-and-back, a status pill
that changes with it, one winning frame), with a new scene and teacher gag, and the product on screen the whole time (owner
feedback 2026-12-11: `locked-in` got 50K views on Instagram, but make the product much more prominent). Same low-poly kit and
pipeline as `locked-in` (page copied from `locked-in/web` and rewritten); our own words, cast, reels and music.

## The loop

- **Top line:** "pause it when you're actually / ready for the **pop quiz**" ("pop quiz" in lime).
- **Meter:** yellow "zoned out" → narrow lime 🔒 zone (0.6125–0.6475) → red "caught". The pointer slides left to right and
  back at constant speed, **6 round trips** in the loop (0.67 s per sweep, ~0.047 of the bar per frame), in the zone on exactly
  **one** frame (the page refuses to build otherwise; any other frame that would land there is nudged to the nearer edge).
- **Classroom:** a new teacher (invented: dark bun, glasses, red cardigan, a stack of quizzes) hands out a **POP QUIZ** (board:
  "POP QUIZ / ch. 4 · the cell / phones away 📵", a cell poster). The further right the pointer, the further she has walked down
  the aisle toward you: yellow = handing out quizzes at the front, orange = coming down your row, red = at your desk (red
  vignette, her speech bubble, the class turns round, the quiz lands on your desk).
- **Product band, every frame** (between the classroom and the phone): "snap your notes or upload a PDF / → reels + quizzes at
  **unspool.cc**" (lime chip).
- **Under the desk:** your phone, a different made-up reel on every frame (the same 12 invented reels as `locked-in`).
- **The one frame: frame 41 of 240 (1.367 s), on "ready".** Pill **LOCKED IN ✓ quiz-ready**; your hand is up with
  **"mitochondria!"**; the board shows **ATP = mitochondria ✓**; the teacher grins; the phone shows an **Unspool reel + quiz** of
  the chapter ("ch. 4 · the cell · mitochondria → makes energy (ATP) for the cell · from your notes, p. 4", QUIZ "Which makes
  ATP?" nucleus / **mitochondria ✓** / ribosome, "Correct!", unspool.cc); lime frames round both panels.
- **Near misses:** frame 40 "1 frame early 😩", frame 42 "1 frame late 💀" (teacher: "pencils down.").

**Status pills** (ours; several name the product): yellow "she's handing out a pop quiz…", "row 1 got theirs 😬", "she's still at
the front row", "papers going round…", "unspool would've quizzed you first"; orange "she's coming down your row", "wait… what
chapter??", "2 desks away 😬", "you never snapped your notes…"; red (her bubble) "quiz on your desk 💀" ("phone. away."), "should've
made a quiz on unspool" ("page 4 is on it."), "blank on question 1" ("pencils down in 10."), "the whole class turned around"
("something funny?"), "she saw the reel 💀" ("is that chapter 4?"), "no notes. no reels. no clue." ("good luck.").
Science on screen is correct (mitochondria make ATP).

**Teen-safe:** invented characters only, no real person or creator, no watermark, no swearing.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`).
  Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (146 characters, `script.txt`): "Pause it when you're actually ready for the pop quiz. Take a picture of your notes or
  upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.12 s lead-in, sped up 1.15x with rubberband (pitch kept), padded to 8.0 s;
  voice ends 7.56 s. Word times from the take's own alignment; "ready" at 1.37 s → frame 41.
- **ElevenLabs characters spent: 146.** No other takes.

## Music and sound

`mix.py` (the `locked-in` bed re-cut): 15 beats at 112.5 bpm = 8.0 s, kick + clap, ticking hat, plucked A minor → F → C → G → E
bass and pads, a tick when the pointer turns or changes colour, a thud on each caught stretch, a chime on the one frame, nothing on
"Unspool"; circular so it loops; −14 LUFS, limiter −3.3 dBFS.

## Build

```
D=brand/ads/locked-in-2
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs
brand/ads/tools/.venv/bin/python $D/mix.py
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 240 frames
bash brand/ads/tools/encode.sh $D locked-in-2
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-locked-in-2.mp4
```

## Checks (final files)

- `brand/social/unspool-ad-locked-in-2.mp4` (2,020,596 bytes) and `brand/social/full-frame/unspool-ad-locked-in-2.mp4`
  (2,196,028): 8.000 s, 720x1280, 30 fps, 240 frames, H.264 + AAC.
- −14.2 LUFS, true peak −2.9 dBFS, sample peak −3.0 dBFS, flat factor 0: nothing clips. mix.wav seam step 0.024.
- **Exactly one winning frame:** every frame of the full-frame mp4 scanned for the lime frame: only frame 41; plan.json has one
  frame in the zone.
- Looked at: `check/sheet-loop.jpg` (every 5th frame), `check/win-frame-41.png`, `check/near-and-seam.jpg` (0, 40, 42, 239).
- **scribe_v1 on the mp4's audio** (`scribe-final.json`): "Pause it when you're actually ready for the pop quiz. Take a picture
  of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
