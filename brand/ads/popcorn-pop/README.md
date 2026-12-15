# Popcorn Pop (popcorn-pop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `juice-squirt`): "Pause Before The Popcorn Pops! Can you actually stop at 0 ms?". Same
structure as Splat Drop, Locker Slam, Chair Tip and Juice Squirt (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause Before The Popcorn Pops!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a dorm study corner (wood floor, a shelf of books, a string of little lights, a desk lamp, a mug of pens); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk and leans in over ONE big cartoon kernel in a little pan on a plug-in hot plate (no flame). Her chemistry notes on the desk: "Why popcorn pops: a kernel holds a little water / heat → the water turns to steam / the hard hull traps the steam / pressure builds and builds… / ~180 °C (355 °F): hull bursts / starch puffs out = popcorn!" and "phase change: liquid → gas = vaporization / water boils at 100 °C (1 atm) / more pressure → higher boiling point / steam takes up way more space than water" (all correct). Poster: "Chemistry · unit 3 / phase changes: quiz Friday / (no popcorn in the lab)".
- **Eight rounds, 36 frames each:** "POP 1/8" … "POP 8/8". The kernel heats for 16 frames: it glows, steams, swells and wobbles; it pops on frame 24 of the round. Late frames: a comic "POP!" burst, the big puff flies up past her and lands on her notes, smaller pieces scatter over the pan, she jumps back with her hands up, and a sticker ("POP! 🍿", "right on the notes 😭", "kernel: 1, Imani: 0", "steam pressure wins", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the kernel swollen as far as it goes, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why popcorn pops · the water inside turns to steam · the hull traps it: pressure builds · → bursts at ~180 °C (355 °F)", QUIZ "Popcorn pops because its water turns to…" oil / **steam ✓** / sugar, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; an electric hot plate (no open flame); the popcorn only lands on her notes; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.04 s.
- **Line** (141 characters, `script.txt`): "Pause it right before the popcorn pops. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.08 s cut at 2.42–2.50 s of the take, checked silent below −40 dBFS), a 0.723 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.26 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.30 s.
- **ElevenLabs characters spent: 141.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a sizzle with crackles and little steam squeaks that builds as the kernel heats, a pop + popping bits + a soft landing on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/popcorn-pop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D popcorn-pop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-popcorn-pop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-popcorn-pop.mp4` (1,515,756 bytes) and `brand/social/full-frame/unspool-ad-popcorn-pop.mp4` (1,789,990):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.9 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the popcorn pops, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
