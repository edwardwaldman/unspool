# Teacher Turn (teacher-turn), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before He Turns Around! Can you actually stop at 0 ms?". Same
structure as Splat Drop, Locker Slam and Chair Tip (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause Before He Turns Around!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the front of an algebra class; the teacher (invented: white hair, glasses, brown sweater) writes 2x + 3 = 11 → 2x = 8 on the whiteboard with his back to the class while our student Ben (invented: red hoodie, spiky hair) does a goofy dance next to his desk; Ben's notebook is on solving equations (2x + 3 = 11; −3 both sides: 2x = 8; ÷2 both sides: x = 4; check: 2(4) + 3 = 11; 3x − 5 = 10 → x = 5: all correct).
- **Eight rounds, 36 frames each:** "TURN 1/8" … "TURN 8/8". The teacher spins round over 9 frames, faster and faster, and faces the class on frame 24 of the round. Late frames show Ben frozen mid-dance, busted, and the teacher glaring, with a sticker. Round 8 cuts
  straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.35, 0.5, −0.45, 0.3, 0, −0.5, 0.4 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the teacher just turning to face the class, Ben mid-dance with his eyes shut (a lime glow on him), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Solving equations · 2x + 3 = 11 → 2x = 8 · same step on both sides · → x = 4 (2·4 + 3 = 11 ✓)", QUIZ "2x + 3 = 11. What is x?" 3 / **4 ✓** / 7, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a silly dance and a glare; nobody is hurt or punished on screen.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (149 characters, `script.txt`): "Pause it right before the teacher turns around. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.10 s cut at 2.46–2.56 s of the take, checked silent below −40 dBFS), a 1.004 s lead-in, sped up 1.087x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.45 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. No held pause longer than about 0.35 s.
- **ElevenLabs characters spent: 149.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked A minor → F → D minor → E bass and pads,
a marker squeak and a rising shoe squeak as he turns, a low "busted" sting on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/teacher-turn
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D teacher-turn
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-teacher-turn.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-teacher-turn.mp4` (1,742,908 bytes) and `brand/social/full-frame/unspool-ad-teacher-turn.mp4` (1,939,164):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.1 LUFS, peak -2.3 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the teacher turns around, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; added to `social/ads.json` (same entry as `ads-entry.json`); `social/log.json` untouched.
