# Ruler Twang (ruler-twang), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `popcorn-pop`): "Pause When The Ruler Twangs! Can you actually stop at 0 ms?". Same
structure as Popcorn Pop, Splat Drop, Locker Slam, Chair Tip and Juice Squirt (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Ruler Twangs!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop (wood floor, a shelf of books, a string of little lights, a desk lamp, a mug of pens); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk with a wooden 30 cm ruler held over the desk's right edge, its other end pinned under a stack of three textbooks. Her physics notes on the desk: "Why a ruler twangs: press the free end down: it bends / let go → it springs back / it overshoots, then swings back / → vibrates up and down, fast / the ruler shakes the air / = a sound wave: TWANG" and "pitch: frequency = vibrations per second (Hz) / shorter overhang → faster → higher pitch / bigger swing = louder (amplitude)" (all correct). Poster: "Physics · unit 4 / waves + sound: quiz Friday / (a ruler is not an instrument)".
- **Eight rounds, 36 frames each:** "TWANG 1/8" … "TWANG 8/8". Her finger presses the free end down for 16 frames (the ruler bends further and further, as a clamped beam); she lets go on frame 24 of the round. Late frames: the ruler springs back and buzzes up and down (drawn with two see-through copies at the edges of its swing, the swing dying away), a comic "TWANG!" burst with buzz lines at its tip, she jumps back with her hands up, and a sticker ("TWANG! 📏", "boing boing boing 😭", "ruler: 1, Imani: 0", "physics wins", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the ruler bent as far as it goes, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why a ruler twangs · let go: it springs back and overshoots · → vibrates fast and shakes the air · shorter overhang = higher pitch", QUIZ "A shorter overhang makes the twang…" lower / **higher ✓** / silent, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a ruler on a desk; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.04 s.
- **Line** (139 characters, `script.txt`): "Pause it right when the ruler twangs. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.18 s cut at 2.26–2.44 s of the take, checked silent below −40 dBFS), a 0.896 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.34 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.32 s.
- **ElevenLabs characters spent: 139.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a wooden creak that builds as she presses the ruler down, a snap + a buzzing twang (a decaying buzz with a slap on each swing) + a thump on the desk on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/ruler-twang
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D ruler-twang
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-ruler-twang.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-ruler-twang.mp4` (1,449,123 bytes) and `brand/social/full-frame/unspool-ad-ruler-twang.mp4` (1,674,946):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.9 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the ruler twangs, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
