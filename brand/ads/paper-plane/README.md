# Paper Plane (paper-plane), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Right As It Hits! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ball Hoop, Phone Drop and Domino Fall (title, product band on every frame, 8 rounds, a
bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool
reel + quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Right As It Hits!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** an empty classroom; our student Nia (invented: purple sweater, long hair) stands at her desk at the side of the
  room; at the front is the teacher's desk (nobody at it) with a stack of marking, an apple and a mug of tea (our own model, a
  made-up "tea first" print). Her notebook is on the four forces of flight (lift up from the wings, weight down from gravity,
  thrust forwards, drag backwards from the air; in steady level flight lift = weight and thrust = drag, with a labelled
  diagram: all correct). Board: "Physics · ch. 6 / forces of flight / (no planes in class)".
- **Eight rounds, 36 frames each:** "THROW 1/8" … "THROW 8/8". She holds the paper plane (our own folded model) by her ear,
  winds up and throws; it glides 15 frames on a rising-then-sinking path and its nose meets the mug on frame 24 of the round.
  Late frames show the bonk (the mug rocks, a little splash of tea, the plane drops onto the desk) with a sticker ("BONK ☕",
  "right in the tea 😭", "you blinked", "teacher's gonna notice", …). Round 8 cuts straight into round 1, so the loop is
  seamless.
- **The hit falls between frames** on every round but one (offsets −0.5, 0.4, −0.35, 0.45, −0.45, 0, 0.3, −0.4 frames), so the
  nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the plane's
  nose just touching the mug (a lime glow on it), and a phone held up in front of the view shows the same notes as an **Unspool
  reel + quiz** ("Four forces of flight · lift ↑ up · weight ↓ down · thrust → forwards · drag ← back · → steady flight: they
  balance", QUIZ "Which force pulls it down?" lift / **weight ✓** / thrust, "Correct!", unspool.cc), a lime frame, and "your notes
  → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the only thing thrown is a
paper plane, at a mug, in an empty room.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (159 characters, `script.txt`): "Pause it right as the paper plane hits the teacher's mug. Or just take a picture of
  your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.514 s lead-in, sped up 1.12x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.16 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 159.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 throws of 2 beats), kick + snap, plucked G → E minor → C → D bass and pads, a
paper flick on the throw and a soft airy glide while it flies, a ceramic clink + little tea splash on each late hit, and a chime
for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14
LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/paper-plane
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D paper-plane
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-paper-plane.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-paper-plane.mp4` (1,186,482 bytes) and `brand/social/full-frame/unspool-ad-paper-plane.mp4`
  (1,261,318): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.1 LUFS, peak −2.7 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right as the paper plane hits the teacher's mug. Or just take a
  picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
