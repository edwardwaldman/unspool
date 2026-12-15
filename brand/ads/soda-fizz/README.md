# Soda Fizz (soda-fizz), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `popcorn-pop`): "Pause When The Soda Tab Pops! Can you actually stop at 0 ms?". Same
structure as Popcorn Pop, Splat Drop and Juice Squirt (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit (the page, font and three.js copied from popcorn-pop): words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Soda Tab Pops!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop; our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk with a can of orange soda (an invented can, "FIZZ · orange soda", no real brand). Each round she shakes it hard (frames 0–8), then holds it still in front of her with a thumb on the tab for 16 frames: the can bulges, wobbles, creaks and hisses as the tab lifts; the tab pops on frame 24 of the round. Late frames: a comic "PSSHT!" burst, a foam crown bursts out of the can, a stream of foam arcs up and lands on her notes (a puddle of foam on the page), orange droplets fly, she leans back, and a sticker ("PSSHT! 🥤", "right on the notes 😭", "soda: 1, Imani: 0", "the CO2 wins", …). Her chemistry notes: "Why shaken soda sprays: CO2 is dissolved under pressure / shaking makes tiny bubbles / open it → the pressure drops / CO2 rushes out of the liquid / it grows on the tiny bubbles / → foam sprays out!" and "Henry's law: more pressure → more gas dissolves in a liquid / colder liquid → holds more gas too / warm + shaken = the biggest spray" (all correct). Poster: "Chemistry · unit 4 / gases + solutions: quiz Friday / (no soda in the lab)". A glass waits on a coaster.
- **Eight rounds, 36 frames each:** "FIZZ 1/8" … "FIZZ 8/8". Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the tab just lifting, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why shaken soda sprays · CO2 is dissolved under pressure · shaking makes tiny bubbles · → open it: CO2 rushes out as foam", QUIZ "Opening the can lowers the…" temperature / **pressure ✓** / sugar, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the soda only sprays onto her notes; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.04 s.
- **Line** (140 characters, `script.txt`): "Pause it right when the soda tab pops. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.20 s cut at 2.30–2.50 s of the take, checked silent below −40 dBFS), a 0.915 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.41 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.34 s.
- **ElevenLabs characters spent: 140.** No other takes.

## Music and sound

`mix.py` (popcorn-pop's, with the effects changed), all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
the slosh and rattle of the shake, a hiss that builds as the tab lifts (with little can creaks), a crack + psssht + fizz + a soft splat on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/soda-fizz
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D soda-fizz
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-soda-fizz.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-soda-fizz.mp4` (posted) and `brand/social/full-frame/unspool-ad-soda-fizz.mp4`:
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS on the posted mp4 (mix peak -2.95 dBFS).
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the sort of tab pops, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`). Scribe hears the narrator's "soda" as "sort of"; scribe on the voice track alone (vo.wav) hears "Sorta", so it is how the one take says it, not the mix (the round-2 psssht under "soda tab" was shortened and the effects duck further under the voice anyway). Not regenerated (one take).
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
