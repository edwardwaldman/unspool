# Cup Stack (cup-stack), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `ruler-twang` / `popcorn-pop`): "Pause When The Last Cup Lands On Top! Can you actually stop at 0 ms?". Same
structure as Coin Flip, Light Switch, Ruler Twang, Popcorn Pop, Splat Drop, Locker Slam, Chair Tip and Juice Squirt (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Last Cup Lands On Top!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop and ruler-twang (wood floor, a shelf of books, a string of little lights, a desk lamp, a mug of pens; the desk is a little wider); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk next to a pyramid of five plain plastic cups (no logos) stacked upside down (3 + 2) and holds the last, pink cup above the top. Her math notes on the desk: "Cup pyramid math: 3 rows: 1 + 2 + 3 = 6 cups / 4 rows: 1 + 2 + 3 + 4 = 10 / n rows: n(n + 1) / 2 cups / 10 rows: 10 × 11 / 2 = 55 / = triangular numbers / 1, 3, 6, 10, 15, 21, …" and "why it stays up: each cup rests on 2 below / center of mass over the base → it stays up / wider base = more stable / lean it past the base → it tips over" (all correct). Poster: "Math · unit 2 / sequences: quiz Friday / (stacking cups counts as practice)".
- **Eight rounds, 36 frames each:** "STACK 1/8" … "STACK 8/8". She holds the last cup above the top; she lets go on frame 8 of the round and it falls faster and faster (with a little tilt) onto the top of the pyramid on frame 24. Late frames: the pyramid wobbles (the top cup bounces a little), a comic "CLACK!" burst with wobble lines, she jumps back with her hands up, and a sticker ("CLACK! 🥤", "wobble wobble 😭", "cups: 1, Imani: 0", "gravity wins", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the last cup just landing on top, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Cup pyramid math · rows of 1 + 2 + 3 … = triangular numbers · n rows: n(n + 1) / 2 cups · 3 rows: 3 × 4 / 2 = 6 cups", QUIZ "A 5-row cup pyramid needs…" 10 cups / **15 cups ✓** / 20 cups, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand (plain cups, no logos), no watermark, no swearing; cups stacked on a desk; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.96 s.
- **Line** (141 characters, `script.txt`): "Pause it right when the last cup lands. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.26 s cut at 2.22–2.48 s of the take, checked silent below −40 dBFS), the pause after "PDF," trimmed (0.14 s at 5.90–6.04 s of the take, silent below −40 dBFS, `vo-config.json` "trim"; untrimmed it held 0.38 s), a 1.108 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.26 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.24 s.
- **ElevenLabs characters spent: 141.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
her fingers letting go and a whoosh as the last cup falls, a hollow plastic CLACK + the pyramid rattling as it wobbles on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/cup-stack
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D cup-stack
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-cup-stack.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-cup-stack.mp4` (1,366,026 bytes) and `brand/social/full-frame/unspool-ad-cup-stack.mp4` (1,589,441):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.7 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "[instrumental music] Pause it right when the last cup lands, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (the bracket is scribe's sound-event tag for the music bed) (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
