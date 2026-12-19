# Backpack Zip (backpack-zip), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Bursts! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ball Hoop, Phone Drop and Domino Fall (title, product band on every frame, 8 rounds, a
bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool
reel + quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Bursts!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Sam (invented: blue hoodie, spiky hair) is closing his overstuffed backpack (our own
  model: a rounded green bag, navy front pocket, a zip round the front of the lid with an orange pull); his notebook on the right
  is on cells (nucleus holds the DNA, mitochondria carry out respiration and release energy as ATP, ribosomes make proteins, the
  membrane controls what goes in and out, plant cells also have a wall and chloroplasts: all correct). Board: "Biology · ch. 2 /
  cells test thursday / (pack lighter)".
- **Eight rounds, 36 frames each:** "ZIP 1/8" … "ZIP 8/8". He holds the bag down and drags the pull round the lid for 20 frames
  while the bag swells and shivers; the zip bursts on frame 24 of the round. Late frames show the lid flying open and two books,
  four sheets and three pencils thrown out onto the desk (plus a few zip teeth), with a sticker ("BURST 🎒", "the zip gave up 😭",
  "you blinked", "RIP backpack", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The burst falls between frames** on every round but one (offsets −0.4, 0.45, −0.5, 0.35, −0.3, 0, 0.5, −0.45 frames), so the
  nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the bag at
  full stretch with the zip still holding (a lime glow on it), and a phone held up in front of the view shows the same notes as an
  **Unspool reel + quiz** ("Cell organelles · nucleus: holds the DNA · ribosomes: make proteins · → mitochondria release energy
  (ATP)", QUIZ "Which one makes ATP?" the nucleus / **mitochondria ✓** / a ribosome, "Correct!", unspool.cc), a lime frame, and
  "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩" (the lid just popping).

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the only thing that breaks is
a zip.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (153 characters, `script.txt`): "Pause it right before the backpack zip bursts open. Or just take a picture of your
  notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.281 s lead-in, sped up 1.08x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.17 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 153.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 zips of 2 beats), kick + snap, plucked E minor → C → G → D bass and pads, a
zip that rasps round the bag and rises as it strains, a pop + rip + paper flutter + book thuds on each late burst, and a chime
for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS,
limiter at −3.3 dBFS.

## Build

```
D=brand/ads/backpack-zip
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D backpack-zip
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-backpack-zip.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-backpack-zip.mp4` (1,446,236 bytes) and `brand/social/full-frame/unspool-ad-backpack-zip.mp4`
  (1,985,085): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −1.6 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the backpack zip bursts open, or just take a picture
  of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
