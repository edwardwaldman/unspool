# Juice Squirt (juice-squirt), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Squirts! Can you actually stop at 0 ms?". Same
structure as Splat Drop, Locker Slam and Chair Tip (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Squirts!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the cafeteria; our student Noah (invented: orange top, spiky hair) sits at a table with his tray (an apple, a sandwich) and his Spanish notes (la comida = food: el jugo = juice, la leche = milk, la manzana = apple, el pan = bread, el agua = water, el queso = cheese, tengo sed = I'm thirsty; beber = to drink, comer = to eat: all correct) and squeezes his juice box (our own plain green box with a drawn apple, "jugo de manzana", no brand). Poster: "Español · unidad 2 / vocab quiz: la comida / (no squeezing the juice boxes)".
- **Eight rounds, 36 frames each:** "SQUEEZE 1/8" … "SQUEEZE 8/8". He squeezes for 16 frames, harder and harder (the box pinches in); the juice shoots out of the straw on frame 24 of the round. Late frames show the stream hitting him in the face, splashes and a puddle, with a sticker. Round 8 cuts
  straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.35, 0.5, −0.45, 0.3, 0, −0.5, 0.4 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, Noah squeezing the box as hard as it goes, eyes shut and smiling (a lime glow on him), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("La comida · food · la leche = milk · el pan = bread · tengo sed = I'm thirsty · → el jugo = juice", QUIZ "\"el jugo\" means…" milk / **juice ✓** / bread, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; only juice on his own face; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (146 characters, `script.txt`): "Pause it right before the juice box squirts. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.10 s cut at 2.62–2.72 s of the take, checked silent below −40 dBFS), a 0.700 s lead-in, sped up 1.059x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.44 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. No held pause longer than about 0.35 s.
- **ElevenLabs characters spent: 146.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
crinkles that speed up as the box crumples, a squirt hiss + splat + drips on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/juice-squirt
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D juice-squirt
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-juice-squirt.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-juice-squirt.mp4` (1,079,644 bytes) and `brand/social/full-frame/unspool-ad-juice-squirt.mp4` (1,223,271):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.5 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the juice box squirts, or just take a picture of your notes or upload a PDF and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; added to `social/ads.json` (same entry as `ads-entry.json`); `social/log.json` untouched.
