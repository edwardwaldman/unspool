# Light Switch (light-switch), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `ruler-twang` / `popcorn-pop`): "Pause When The Light Snaps On! Can you actually stop at 0 ms?". Same
structure as Coin Flip, Ruler Twang, Popcorn Pop, Splat Drop, Locker Slam, Chair Tip and Juice Squirt (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Light Snaps On!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop and ruler-twang (wood floor, a shelf of books, a string of little lights, a mug of pens; the desk is a little wider), at night: the room is dim. Our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk; on its right stands a teal desk lamp with a big red toggle switch on its base. Her physics notes on the desk: "How a light switch works: off: the circuit is open / → no path, no current / flip it on: the circuit closes / → current flows through the bulb / the bulb gives off light / open = off, closed = on" and "circuits: current needs a closed loop / Ohm's law: V = I × R / more resistance (same V) → less current / homes use parallel circuits (one bulb out, rest stay on)" (all correct). Poster: "Physics · unit 6 / circuits: quiz Friday / (study with the lights on)".
- **Eight rounds, 36 frames each:** "CLICK 1/8" … "CLICK 8/8". Her right finger creeps down onto the lever for 16 frames (pushing it a little); it snaps over on frame 24 of the round and the lamp and the room light up. Late frames: the lamp is on (a bright flash that settles), light rays around the bulb, a comic "CLICK!" burst at the switch, she jumps back with her hands up, squinting, and a sticker ("CLICK! 💡", "my eyes 😭", "switch: 1, Imani: 0", "circuit closed. too late", …). Round 8 cuts straight into round 1 (dark again), so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the lamp just snapping on, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("How a light switch works · off: open circuit, no current · on: the circuit closes → current flows · closed loop → current → light", QUIZ "A light turns on when the circuit is…" open / **closed ✓** / empty, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a desk lamp switch (no wiring or outlets shown); nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.88 s.
- **Line** (141 characters, `script.txt`): "Pause it right when the light snaps on. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.26 s cut at 2.06–2.32 s of the take, checked silent below −40 dBFS), a 1.038 s lead-in, sped up 1.01x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.49 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.30 s.
- **ElevenLabs characters spent: 141.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a soft rustle and a low rising hum as her finger creeps onto the switch, a CLICK (two sharp plastic ticks) + the lamp's warm buzz and a bright shimmer on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/light-switch
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D light-switch
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-light-switch.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-light-switch.mp4` (1,519,283 bytes) and `brand/social/full-frame/unspool-ad-light-switch.mp4` (1,729,231):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.1 dBFS (the click transients overshoot a little in AAC) on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the light snaps on, or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
