# Locker Slam (locker-slam), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Slams! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ball Hoop, Phone Drop and Domino Fall (title, product band on every frame, 8 rounds, a
bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool
reel + quiz). Everything is ours, made in code with our three.js kit: words, voice, the hallway, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Slams!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a school hallway with a row of blue lockers (our own model: vents, number plates 215–219); our student Ava (invented:
  pink jacket, long hair) stands by her open locker, 217, notebook in hand, with her English notes taped inside the door (parts
  of speech: noun = person, place or thing; verb = an action; adjective describes a noun; adverb describes a verb, often ending
  in -ly; "the door slammed loudly" = noun · verb · adverb: all correct). Corkboard above: "English · unit 3 / parts of speech
  quiz / (please don't slam lockers)".
- **Eight rounds, 36 frames each:** "SLAM 1/8" … "SLAM 8/8". She reads, then gives the door a push; it swings shut over 11
  frames, faster and faster, and meets the frame on frame 24 of the round. Late frames show the slam (the door bounces in its
  frame, the neighbours rattle, a puff of dust off the top) with a sticker ("SLAM 🚪", "the whole hallway heard that 😭", "you
  blinked", "locker: 1, you: 0", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The slam falls between frames** on every round but one (offsets −0.45, 0.5, −0.35, 0.4, −0.5, 0, 0.35, −0.4 frames), so the
  nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the door
  just meeting the frame (a lime glow on it), and a phone held up in front of the view shows the same notes as an **Unspool reel +
  quiz** ("Parts of speech · noun: a thing · verb: an action · adjective: describes a noun · → adverb: describes a verb (-ly)",
  QUIZ "\"quickly\" is a…" noun / verb / **adverb ✓**, "Correct!", unspool.cc), a lime frame, and "your notes → an Unspool reel +
  quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the only thing hit is a locker
door against its own frame.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (146 characters, `script.txt`): "Pause it right before the locker door slams. Or just take a picture of your notes,
  or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.657 s lead-in, sped up 1.12x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.16 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 146.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 slams of 2 beats), kick + snap, plucked C minor → A flat → E flat → B flat bass
and pads, a palm tap on the door and a rising hinge squeak while it swings, a metal slam (thud + ring + rattle) on each late
slam, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there).
Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/locker-slam
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D locker-slam
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-locker-slam.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-locker-slam.mp4` (1,160,968 bytes) and `brand/social/full-frame/unspool-ad-locker-slam.mp4`
  (1,342,065): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.7 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the locker door slams, or just take a picture of your
  notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
