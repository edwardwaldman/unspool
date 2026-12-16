# Jump Rope (jump-rope), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When The Rope Hits The Ground! Can you actually stop at 0 ms?". Same
structure as Door Close, Popcorn Pop and Ruler Twang (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Rope Hits The Ground!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the school gym, built from the same kit (maple floor with a red court line, a pale block wall with a blue stripe and wall padding, a wooden bench with her water bottle and notebook), seen three-quarter on so the rope's swing reads; our student Imani (invented: teal sweatshirt, glasses, hair in a bun) stands skipping with a pink jump rope with yellow handles. Whiteboard: "PE + physics · jump rope / the rope swings in a circle / a pull to the center keeps it there / F = m × v² ÷ r / 2× as fast → 4× the pull / quiz Friday!". Her notes on the bench: "Why the rope slaps: the handles turn in small circles / the rope swings in a big one / its middle moves the fastest / it comes down and hits the floor / = a fast slap: SLAP" and "centripetal force / F = m × v² ÷ r (m = mass, v = speed, r = radius) / 2× the speed → 4× the force / the pull points to the center of the circle" (all correct).
- **Eight rounds, 36 frames each:** "JUMP 1/8" … "JUMP 8/8". The rope turns once a round, her hands turning the handles in small circles: up behind her, over her head, down in front, and on frame 24 of the round its middle hits the floor just in front of her toes; she watches it come down (head tipping down, face going worried). Late frames: she hops over it (the rope passes under her feet), a comic "SLAP!" burst, impact lines and a puff of dust on the floor, a small jolt of the view, and a sticker ("SLAP! 💥", "the whole gym heard that 😭", "rope: 1, Imani: 0", "it already landed", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the rope exactly touching the floor, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why a jump rope slaps · the rope swings round in a circle · → a pull to the center: F = m v² ÷ r · 2× the speed = 4× the pull", QUIZ "Swing the rope 2× as fast: the pull is…" 2× as big / **4× as big ✓** / the same, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; skipping rope in a gym; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.17 s.
- **Line** (147 characters, `script.txt`): "Pause it right when the rope hits the ground. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.16 s cut at 2.32–2.48 s of the take, checked silent below −40 dBFS), a 0.933 s lead-in, sped up 1.05x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.47 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.32 s.
- **ElevenLabs characters spent: 147.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a whir of the cord swelling as the rope comes down, a slap (a sharp crack and a wooden smack off the gym floor) and her feet landing on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/jump-rope
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D jump-rope
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-jump-rope.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-jump-rope.mp4` (1,813,741 bytes) and `brand/social/full-frame/unspool-ad-jump-rope.mp4` (2,235,086):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -3.1 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the rope hits the ground, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.86 s).
- Not posted or scheduled; meant for 2026-12-17 on YouTube and Instagram; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
