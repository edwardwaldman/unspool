# Vending Drop (vending-drop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before The Snack Drops! Can you actually stop at 0 ms?". Same
structure as Juice Squirt, Splat Drop, Locker Slam and Chair Tip (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause Before The Snack Drops!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a school hallway with lockers; our own plain red vending machine ("SNACKS", no brand or logo) with three shelves of spirals and made-up snack packs (Puffo, Zibble, Krunko, Minto, Grano, Fizzo). Our student Lena (invented: mint hoodie, jeans, long dark hair) stands beside it holding her AP Physics 1 notes on a clipboard ("Free fall: g ≈ 9.8 m/s², d = ½ g t², v = g t, 1 s → 4.9 m, 2 s → 19.6 m": all correct for a drop from rest) and watches slot B2 (Puffo). Poster: "AP Physics 1 · unit 2 / free fall quiz: Friday / (do not shake the snack machine)".
- **Eight rounds, 36 frames each:** "DROP 1/8" … "DROP 8/8". The B2 spiral turns one full turn over 16 frames (the packs creep forward); the front pack tips off the shelf on frame 24 of the round and falls into the tray (a thud, a little bounce, the machine shakes). On rounds 2 and 7 it catches on the spiral for a few frames first, then drops. Late frames carry a sticker ("missed it 🍿", "stuck… nope 😭", "gravity won", "d = ½gt² 💀", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.4, −0.45, 0.5, −0.35, 0.45, 0, −0.4, 0.35 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s in the voice track; scribe hears it at 6.84 s). "0 ms ✓ PERFECT" in
  lime, the Puffo pack right on the edge of the shelf, and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Free fall · AP Physics 1 · g ≈ 9.8 m/s² · d = ½ g t² · 1 s of falling → 4.9 m · → v = g t (from rest)", QUIZ "Dropped from rest: after 2 s it fell…" 9.8 m / **19.6 m ✓** / 4.9 m, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand (snack names made up), no watermark, no swearing; nobody is hurt (only a snack falls).

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (140 characters, `script.txt`): "Pause it right before the snack drops. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.12 s cut at 2.20–2.32 s of the take, checked silent below −40 dBFS), a 0.800 s lead-in, sped up 1.02x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.47 s. Longest pause inside the speech 0.34 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 140.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a motor whir with eight spiral clicks while the coil turns, a rattle when the pack catches (rounds 2 and 7), a thud + small bounce when it lands in the tray on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there; no thud on that round). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/vending-drop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D vending-drop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-vending-drop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-vending-drop.mp4` (1,054,920 bytes) and `brand/social/full-frame/unspool-ad-vending-drop.mp4` (1,163,719):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.1 LUFS, peak -2.9 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the snack drops, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
