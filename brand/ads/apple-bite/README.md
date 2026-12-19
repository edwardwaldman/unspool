# Apple Bite (apple-bite), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When She Bites The Apple! Can you actually stop at 0 ms?". Same
structure as Door Close (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an
Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When She Bites The Apple!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the school cafeteria at lunch (pale tiled wall with a teal band, a checked floor, a long white table and a metal bench, a green lunch tray with a plain milk carton and a sandwich, no labels); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) at the table, seen closer than the other timing ads and from a three-quarter view on her left, so the apple meeting her teeth is in profile. Poster on the wall: "Biology · digestion / it starts in your mouth: / teeth cut + grind (mechanical) / saliva: amylase → starch (chemical) / quiz Friday! / (chew your food lol)". Her notes on the table: "Digestion starts here: your teeth cut + grind food / → mechanical digestion / saliva has amylase (an enzyme) / it breaks down starch / → chemical digestion" and "teeth: incisors (front): cut / molars (back): grind / enamel = the hardest stuff in your body / adults: 32 teeth (with wisdom teeth)" (all correct).
- **Eight rounds, 36 frames each:** "BITE 1/8" … "BITE 8/8". The apple rests in her hand by the table, then comes up to her mouth over 16 frames, faster and faster, her mouth opening (both rows of teeth showing); on frame 24 of the round her teeth hit it. Late frames: a comic "CRUNCH!" burst, bite lines and drops of juice, her head gives a little nod, the apple comes back down with a pale bitten patch turned toward us, she chews, and a sticker ("CRUNCH! 🍎", "she already bit it 😭", "she's chewing now", "that crunch tho", "bitten. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–18 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the apple just touching her open mouth (a lime glow on her), and a phone held up on the right of the view (clear of her face and the apple) shows the same notes as an **Unspool reel + quiz** ("Digestion starts in your mouth · teeth cut + grind: mechanical · saliva's amylase breaks down starch · → chemical digestion begins", QUIZ "Saliva's enzyme amylase breaks down…" fat / **starch ✓** / protein, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand or label, no watermark, no swearing; a student eating an apple at lunch.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.99 s.
- **Line** (142 characters, `script.txt`): "Pause it right when she bites the apple. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.30 s cut at 2.02–2.32 s of the take, checked silent below −40 dBFS), a 1.067 s lead-in, sped up 1.05x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.31 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.28 s.
- **ElevenLabs characters spent: 142.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a soft whoosh as the apple comes up, a CRUNCH (a crackle of crisp clicks over a short crisp noise) and two little chewing crunches on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/apple-bite
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D apple-bite
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-apple-bite.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-apple-bite.mp4` (1,813,081 bytes) and `brand/social/full-frame/unspool-ad-apple-bite.mp4` (2,112,705):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.8 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when she bites the apple, or just take a picture of your notes or upload a PDF and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.84 s.)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
