# Phone Drop (phone-drop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Lands! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ice Drop, Ball Hoop and Glass Tip (title, product band on every frame, 8 rounds, a bottom
panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel +
quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Lands!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Jules (invented: orange hoodie, curly hair) reaches for her physics notes on free
  fall (g = 9.8 m/s², v = g·t, d = ½·g·t²; with no air everything falls at the same rate; a 0.8 m drop takes about 0.4 s; a
  sketch of a falling ball whose gaps grow 1, 3, 5, 7: all correct) and clips her phone (our own model: a coral case and a
  made-up lock screen), which slides off the front of the desk. Board: "Physics · ch. 2 / free fall test friday / (phones away
  in class)".
- **Eight rounds, 36 frames each:** "DROP 1/8" … "DROP 8/8". Her hand sweeps in, the phone slides to the edge, falls for 13
  frames, flipping over, and lands face down on the floor on frame 24 of the round; late frames show the hit (a dust ring, chips
  flying, the phone bouncing face down) with a sticker ("face down 💀", "screen check… 😬", "you blinked", "that sounded
  expensive", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The landing falls between frames** on every round but one (offsets 0.4, −0.45, 0.5, −0.35, 0.3, 0, −0.5, 0.45 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the phone
  a hair above the floor without a scratch, and a phone held up in front of the view shows the same notes as an **Unspool reel +
  quiz** ("Free fall · d = ½·g·t², g = 9.8 m/s² · no air: all fall at the same rate · 0.8 m desk → floor in ~0.4 s", QUIZ "A 0.8 m
  drop takes…" about 4 s / **about 0.4 s ✓** / about 0.04 s, "Correct!", unspool.cc), a lime frame, "your notes → an Unspool
  reel + quiz", and Jules's hand up.
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩" (a small dust ring).

**Teen-safe:** invented characters only, no real person, no real brand or phone model, no watermark, no swearing; the only
damage is a phone on the floor.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (150 characters, `script.txt`): "Pause it right before the phone lands face down. Or just take a picture of your notes,
  or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.8 s lead-in, sped up 1.12x with rubberband (pitch/formants kept), padded to
  9.6 s; voice ends 9.16 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 150.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 drops of 2 beats), kick + snap, plucked F → D minor → B♭ → C bass and pads, a
soft tap + slide as her hand clips the phone, a falling whoosh while it drops, a plastic clack + rattle on each late landing, and
a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it
loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/phone-drop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D phone-drop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-phone-drop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-phone-drop.mp4` (1,042,101 bytes) and `brand/social/full-frame/unspool-ad-phone-drop.mp4`
  (1,141,324): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.5 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the phone lands face down, or just take a picture of
  your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
