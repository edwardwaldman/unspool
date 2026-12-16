# Door Close (door-close), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `ruler-twang` / `popcorn-pop`): "Pause When The Door Slams! Can you actually stop at 0 ms?". Same
structure as Popcorn Pop and Ruler Twang (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Door Slams!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom after class, built from the same kit as popcorn-pop / ruler-twang (wood floor, a shelf of books, the same desk, chair and mug of pens, a green wall); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk; behind her on the right the classroom door (room "214", a little window, a dark hallway behind) stands open. Whiteboard: "Physics · momentum / p = m × v (mass × velocity) / the faster it moves, the more p / quiz Friday! / (close the door GENTLY please)". Her notes on the desk: "Why a door slams: a draft pushes on the door / it speeds up as it swings / → it gains momentum / momentum p = mass × velocity / the frame stops it all at once / = a big force, fast: SLAM" and "impulse: force × time = change in momentum / stop it slower (smaller force, longer time) → softer / sound in air: about 343 m/s" (all correct).
- **Eight rounds, 36 frames each:** "SLAM 1/8" … "SLAM 8/8". The door swings shut for 16 frames, faster and faster, while she glances over at it; on frame 24 of the round it shuts. Late frames: the door bounces in its frame, the room jolts (the camera shakes, the whiteboard rattles), impact lines, a puff of dust and a comic "SLAM!" burst, she jumps with her hands up, and a sticker ("SLAM! 🚪", "the whole hall heard that 😭", "door: 1, Imani: 0", "who opened the window", "slammed. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the door exactly shut, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why a door slams · a draft pushes it: it speeds up · → momentum p = mass × velocity · stopped all at once = a big force: SLAM", QUIZ "Momentum equals…" mass + speed / **mass × velocity ✓** / force ÷ time, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a door shutting in an empty classroom; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.88 s.
- **Line** (137 characters, `script.txt`): "Pause it right when the door slams. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.33 s cut at 1.97–2.30 s of the take, checked silent below −40 dBFS), a 1.324 s lead-in, sped up 1.05x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.39 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.32 s.
- **ElevenLabs characters spent: 137.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a hinge creak and a rising whoosh of air as the door swings shut, a slam (a deep thud, a wooden knock and the door's window rattling) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/door-close
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D door-close
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-door-close.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-door-close.mp4` (1,569,439 bytes) and `brand/social/full-frame/unspool-ad-door-close.mp4` (1,821,782):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.7 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "[upbeat music] Pause it right when the door slams, or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "[upbeat music]" is scribe's own sound-event tag, not a spoken word; "Unspool" at 6.84 s. The video was re-rendered once afterwards to fix a wording slip in the desk notes; the audio stream is bit-identical, MD5 checked, so the transcript stands.)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
