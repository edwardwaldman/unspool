# Bus Doors (bus-doors), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When The Bus Doors Open! Can you actually stop at 0 ms?". Same
structure (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Bus Doors Open!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a sidewalk outside school in the morning (concrete slabs, a curb, the road, grass, a brick school behind, two little trees, a green "BUS STOP · school bus · 7:40 AM" sign); our student Imani (invented: teal sweatshirt, glasses, hair in a bun, the same cast as door-close) waits behind a bench with her red backpack and her notes open on it. A plain yellow school bus (ours: "SCHOOL BUS" and a "12" on the side, no name, no logo) rolls in from the left. Her notes: "Why bus doors go PSSHH: many bus doors run on air / the driver flips a switch / → compressed air pushes a piston / → the piston swings the doors / air let out fast: PSSHH!" and "pressure = force ÷ area / squeeze a gas into less space → more pressure / Boyle: P × V stays the same (same temperature) / air at sea level: about 101 kPa" (all correct).
- **Eight rounds, 36 frames each:** "DOORS 1/8" … "DOORS 8/8". The bus rolls in, slowing down, and stops 8 frames before the moment (its nose dips as it brakes) while its amber lights blink and she follows it with her eyes; on frame 24 of the round its two glass front doors swing open outward, showing the lit doorway and steps. Late frames: the doors open wide, the red lights blink, the view jolts, a comic "PSSHH!" burst with air lines and puffs at the doors, she jumps with her hands up, and a sticker ("PSSHH! 🚌", "she wasn't ready 😭", "bus: 1, Imani: 0", "the driver did not wait", "missed it. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the doors just parting, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why bus doors go PSSHH · compressed air pushes a piston · → the piston swings the doors open · air let out fast = PSSHH", QUIZ "Pressure equals…" force × area / **force ÷ area ✓** / mass × speed, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a school bus at a bus stop; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.99 s.
- **Line** (141 characters, `script.txt`): "Pause it right when the bus doors open. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.23 s cut at 2.10–2.33 s of the take), the comma pause after "PDF" trimmed from 0.39 s to 0.25 s (0.14 s cut at 5.78–5.92 s, `trims`; at the allowed speed-up alone it still held about 0.40 s), both checked silent below −40 dBFS, a 1.291 s lead-in, sped up 1.08x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.25 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.30 s.
- **ElevenLabs characters spent: 141.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
the bus's engine rumbling in and slowing, a short brake squeal and the warning lights ticking while it waits, a PSSHH of air and a clack as the doors swing open on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/bus-doors
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D bus-doors
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-bus-doors.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-bus-doors.mp4` (1,557,976 bytes) and `brand/social/full-frame/unspool-ad-bus-doors.mp4` (1,837,238):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -1.6 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the bus doors open, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.84 s.)
- Not posted or scheduled (for 2026-12-17, YouTube and Instagram); `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
