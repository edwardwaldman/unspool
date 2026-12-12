# Domino Fall (domino-fall), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Falls! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ice Drop, Ball Hoop and Glass Tip (title, product band on every frame, 8 rounds, a bottom
panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel +
quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Falls!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Ezra (invented: red flannel, short hair, glasses) has set up a row of eight dominoes
  (our own model: black tiles, white pips) running from his hand to his maths textbook (an invented cover, "MATHS 10 · Algebra &
  Proof"); his notebook behind them is on proof by induction (base case P(1), step P(k) → P(k+1), so P(n) for every n ≥ 1; the
  worked example 1 + 2 + … + n = n(n + 1)/2 with its base case and step: all correct). Board: "Maths · ch. 7 / induction quiz
  friday / (dominoes are not homework)".
- **Eight rounds, 36 frames each:** "FALL 1/8" … "FALL 8/8". He flicks the first domino and the chain runs down the row (each
  domino falls for 2 frames until it meets the next, and the ones behind rest on the one in front, worked out from the tiles'
  size and spacing), and the last one meets the textbook's edge on frame 24 of the round; late frames show the hit (a puff of
  dust, the book nudged, the last domino rocking) with a sticker ("CLACK 📚", "the textbook took the hit 😭", "you blinked",
  "chain reaction: complete", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The hit falls between frames** on every round but one (offsets −0.45, 0.35, −0.3, 0.5, −0.4, 0, 0.45, −0.5 frames), so the
  nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the last
  domino just touching the book, and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz**
  ("Proof by induction · base case: true for n = 1 · step: true for k → true for k+1 · → true for every n, like dominoes", QUIZ
  "What does induction need?" one good example / **base case + step ✓** / a calculator, "Correct!", unspool.cc), a lime frame,
  and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩" (a little dust).

**Teen-safe:** invented characters only, no real person, no real brand or textbook, no watermark, no swearing; nothing breaks.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (158 characters, `script.txt`): "Pause it right before the last domino hits the textbook. Or just take a picture of your
  notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.443 s lead-in, sped up 1.12x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.16 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 158.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 chains of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads, a
finger flick and a run of rising clicks down the row, a heavy clack + thud + dust on the book on each late hit, and a chime for
the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14
LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/domino-fall
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D domino-fall
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-domino-fall.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-domino-fall.mp4` (1,196,742 bytes) and `brand/social/full-frame/unspool-ad-domino-fall.mp4`
  (1,335,723): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.3 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the last domino hits the textbook, or just take a
  picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
