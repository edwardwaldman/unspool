# Locked In (locked-in), 6.4 s loop

**What it is.** A short looping ad in a common pause-it-on-the-frame challenge format. The owner sent a reference video and said
"Make this an ad too". We used only the **mechanic** (a challenge line, a jumping meter, a status that changes every frame, and one
single frame that "wins"). Everything here is our own: the words, the voice, the 3D classroom and cast, the reels on the phone, the
music and the sound. No art, words, music, characters or shots came from the reference, and the reference file is not in the repo.
It is built from our earlier `pause-challenge` loop (one winning frame, near misses on the frames around it) and our low-poly
three.js cast from `the-text-part-5`.

## The loop

- **Top line:** "pause it when you're / actually **locked in**" ("locked in" in lime).
- **Meter** under it: yellow "zoned out" → a narrow lime 🔒 zone (0.6125–0.6475 of the bar) → orange/red "caught". **The pointer
  slides left to right and back** (owner's ask, 2026-12-10): a constant-speed bounce, 5 round trips in the loop (0.64 s per
  sweep), so the last frame runs straight into the first. It moves ~0.049 of the bar per frame, wider than the zone, so each pass
  puts at most one frame in the zone; the one frame that would land there on the other 9 passes is nudged to the nearer edge.
  It is in the lime zone on exactly **one** frame. The state (and the teacher and caption) follows the pointer: yellow = his back
  is turned, orange = he's turning, red = caught; a new caption each time the colour changes.
- **Status pill** under the meter (one per frame, coloured by how close the teacher is to catching you).
- **Classroom** (three.js, over your shoulder): You in the blue hoodie at your desk, three classmates, and the teacher (the same
  low-poly teacher model as Mr. Hale in `the-text-part-5`: grey hair, glasses, purple tie) at the board with **3x + 5 = 20 /
  x = ?**. He writes with his back to you, turns, or spins round and points at you (red vignette, his speech bubble, the class turns
  round, your head snaps round in shock).
- **"meanwhile, under the desk ↓"**, then your view of your own lap: your hands (blue sleeves) holding the phone, which shows a
  **different made-up reel on every frame** (box cat, slime, runner game, burger stack, skate fail, fish tank, dance, dog in
  shades, a goal, space, kinetic sand, rainy window; all drawn in code, with invented handles). The screen tints the light on your
  face in the classroom.
- **The one frame: frame 45 of 192 (t = 1.500 s), on the word "locked".**
  - The pointer sits in the middle of the lime zone; the pill says **LOCKED IN ✓**.
  - Your hand is up with a lime bubble **"x = 5!"**; the board shows **x = 5 ✓** in lime chalk; the teacher is grinning, arms out.
  - The phone shows an **Unspool reel + quiz of the same equation**: "Solve for x · 3x + 5 = 20 · 3x = 15 (−5) · x = 5 (÷3)", then
    "QUIZ · 3x + 5 = 20. x = ?" with 3 / **5 ✓** / 15 and "Correct!". Your left hand is gone from the phone (it is in the air).
  - **"unspool.cc"** in the lime chip, with **"take a picture of your notes → reels + quizzes"** under it, and lime frames round
    both panels.
- **Near misses:** frame 44 "1 frame early 😩" (pointer one step left of the zone, sliding right), frame 46 "1 frame late 💀" (one step right of it,
  teacher: "too late.").
- No fade or freeze anywhere, so the end runs straight back into the start; people replay it to catch the frame.

**Maths on screen** (all correct): 3x + 5 = 20 → 3x = 15 → x = 5; the poster's a² + b² = c² with a 3-4-5 triangle.

**Status captions** (our own words):
- Yellow (his back is turned): "he's writing a whole essay…", "back turned. one more reel", "chalk noises = you're safe",
  "still explaining step one…", "he's mid-sentence…"
- Orange (he's turning): "wait… the chalk stopped", "he heard your audio 😬", "he's turning around…", "slowly looking up…"
- Red (caught; his bubble in brackets): "cold-called 💀" ("so… what's x?"), "your phone lives in his drawer now" ("desk. now."),
  "front row. forever." ("move up here."), "the whole class turned around" ("something funny?"), "you said “wait what” out loud"
  ("x equals…?"), "email home: loading…" ("see me after class.")
- Near misses: "1 frame early 😩", "1 frame late 💀" ("too late.")
- The one frame: "LOCKED IN ✓"

**Teen-safe:** invented characters only, no real person, no watermark, nothing sexualised, no swearing.

## Voice

- **ElevenLabs `eleven_v4`, one take, made once by `gen-take.py`** (it refuses to make a take twice; it sends
  `xi-api-key: placeholder` and the proxy adds the real key, so no key is stored). Voice "Teke - Documentary Narrator"
  (`QlCjkPJUp6HlitA0KpSD`), stability 0.5, similarity 0.8, style 0.3: the same settings as `the-text-part-5`.
- **Line** (120 characters, `script.txt`):
  > Pause it on the one frame you're locked in. Take a picture of your notes, and Unspool turns them into reels and quizzes.
- **ElevenLabs characters spent: 120.** No other takes. The two scribe_v1 transcripts are speech-to-text, not TTS.
- **`build-vo.py` keeps the take whole:** a 0.12 s lead-in, the whole take sped up 1.10x with rubberband (pitch and formants kept),
  silence after it to the loop length. The pause between the two sentences was already short, so nothing was cut; no word moved.
  The voice ends at 6.23 s, so there is a short breath before it starts again on the loop.
- **Word times** from ElevenLabs scribe_v1 on the raw take (`words-scribe-take.json`), mapped to `web/tl.js`. The winning frame
  is placed on "locked" (1.48 s → frame 45).

## Music and sound

`mix.py` makes everything in code (no outside audio, no song, nothing modelled on any track). The loop is exactly 12 beats at
112.5 bpm, and every sound is added circularly (tails wrap to the start), so the audio loops seamlessly with the picture.
- a light kick + clap groove, a ticking 16th hat and a plucked A minor → F → C → G bass with soft pads;
- a tiny tick each time the sliding pointer turns round at an end or crosses into a new colour, pitched by where it is; a low
  thud on each caught stretch;
- a bright chime on the one locked-in frame;
- nothing on "Unspool" (the bed dips there), the bed ducks under the voice;
- −14 LUFS with a 4x-oversampled limiter at −3.3 dBFS.

## Build

```
D=brand/ads/locked-in
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py      # vo.wav + web/tl.js
node $D/dump-plan.mjs                                # plan.json: the page's per-frame plan (and a check: one frame in the zone)
brand/ads/tools/.venv/bin/python $D/mix.py           # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl      # frames/ (192; empty frames/ first)
bash brand/ads/tools/encode.sh $D locked-in          # brand/social/unspool-ad-locked-in.mp4 (86% safe zone) + full-frame copy
```

## Checks (on the final files)

- **Files:** `brand/social/unspool-ad-locked-in.mp4` and `brand/social/full-frame/unspool-ad-locked-in.mp4`: 6.400 s, 720x1280,
  30 fps, 192 frames, H.264 High + AAC LC (44.1 kHz, mono); 1,999,587 and 2,111,658 bytes.
- **Loudness:** −14.1 LUFS integrated, true peak −3.1 dBFS, sample peak −3.19 dBFS, flat factor 0 (ffmpeg ebur128 + astats on the
  mp4). Nothing clips. Loop seam in `mix.wav`: last → first sample step 0.012.
- **Exactly one winning frame:** every frame of the full-frame mp4 was pulled and scanned for the lime pill and the lime chip: only
  frame 45 (0-based, 1.500 s) has them. The page also refuses to build if the pointer is in the zone on any other frame.
- **Frames looked at** (`check/`): `sheet-loop.jpg` (every frame of the loop from the posted mp4), `win-frame-45.png` (the winning
  frame full size from the posted mp4: readable, centred, nothing clipped), `near-and-seam.jpg` (frames 0, 44, 46, 191: the near
  misses and both sides of the loop point; the layout is identical across the seam, so it loops cleanly).
- **Fixed after looking:** the board z-fought with its frame (moved off it); the teacher was hidden behind you (moved left of the
  board, camera re-aimed); the backs of heads showed bare skin (back hair added); the "x = 5!" bubble covered the board answer
  (it now sits beside your hand); the teacher's bubbles covered the equation (they now open to the left); the knees in the
  under-desk view covered the phone (removed) and the hands were redone; "÷3" read as "+3" (bigger, in brackets).
- **Transcript of the final audio** (ElevenLabs scribe_v1 on the mp4's audio, `scribe-final.json`): "Pause it on the one frame
  you're locked in. Take a picture of your notes, and Unspool turns them into reels and quizzes." Every word is there, in order:
  "locked" 1.50 s, "picture" 2.54 s, "Unspool" 3.84 s, "reels" 5.12 s, "quizzes" 5.68 s. It names Unspool and says "take a picture
  of your notes" (`says_snap_line: true`).
- **Not done here:** nothing posted or scheduled; `social/ads.json` and `social/log.json` untouched (the entry to add is
  `ads-entry.json`).
