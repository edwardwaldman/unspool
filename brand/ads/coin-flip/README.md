# Coin Flip (coin-flip), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `ruler-twang` / `popcorn-pop`): "Pause When The Coin Lands Flat! Can you actually stop at 0 ms?". Same
structure as Ruler Twang, Popcorn Pop, Splat Drop, Locker Slam, Chair Tip and Juice Squirt (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Coin Lands Flat!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop and ruler-twang (wood floor, a shelf of books, a string of little lights, a desk lamp, a mug of pens; the desk is a little wider); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk with a big made-up coin on her right thumb (a star on one side, a "1" on the other: no real money) and a little blue coaster on the desk where it lands. Her math notes on the desk: "Coin flip odds: fair coin: heads or tails / P(heads) = 1/2 = 50% / each flip is independent / → the coin has no memory / P(2 heads) = 1/2 × 1/2 / = 1/4 (25%)" and "gambler's fallacy: 3 heads in a row? tails is NOT "due" / next flip: still 1/2 / 10 flips: about 5 heads / (not always exactly 5)" (all correct). Poster: "Math · unit 5 / probability: quiz Friday / (no coin flips on the quiz)".
- **Eight rounds, 36 frames each:** "FLIP 1/8" … "FLIP 8/8". She flicks the coin off her thumb on frame 8 of the round; it spins 3 times up in an arc (with a see-through trail) and lands flat on the coaster on frame 24. Late frames: the coin settles with a little wobble, a comic "CLINK!" burst with sparkle lines, she jumps back with her hands up, and a sticker ("CLINK! 🪙", "heads. and late 😭", "coin: 1, Imani: 0", "50/50 and still late", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the coin just landing flat, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Coin flip odds · fair coin: P(heads) = 1/2 · each flip is independent: no memory · 2 heads in a row = 1/2 × 1/2 = 1/4", QUIZ "Two heads in a row: the chance is…" 1/2 / **1/4 ✓** / 1/3, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand or real money, no watermark, no swearing, no betting; a coin flip at a desk; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.12 s.
- **Line** (142 characters, `script.txt`): "Pause it right when the coin lands flat. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.28 s cut at 2.28–2.56 s of the take, checked silent below −40 dBFS), a 0.992 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.42 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.34 s.
- **ElevenLabs characters spent: 142.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a flick, a spinning shimmer and a little whoosh as the coin flies, a metal CLINK (a few bright inharmonic partials) + a settling rattle that speeds up and fades on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/coin-flip
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D coin-flip
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-coin-flip.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-coin-flip.mp4` (1,486,131 bytes) and `brand/social/full-frame/unspool-ad-coin-flip.mp4` (1,706,519):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.1 LUFS, peak -3.0 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the coin lands flat, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
