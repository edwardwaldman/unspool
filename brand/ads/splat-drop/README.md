# Splat Drop (splat-drop), 9.6 s loop

**What it is.** A looping timing-challenge ad: "Pause Before It Splats! Can you actually stop at 0 ms?". Built after the owner's
feedback (2026-12-11) on `locked-in`: same pause-on-the-frame idea, but the product is on screen the whole time. The layout follows
a reference screenshot the owner sent (title at the top, a character dropping something from a bench on the left, a dark tiled
floor, a bottom panel with the round, a verdict, a signed ms readout and an Early → 0 ms → Late bar, "0 ms challenge" under it).
Only the layout was used: the character, models, words, music and voice are all ours, made in code with our three.js kit.

## The loop

- **Title:** "Pause Before It Splats!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame, clear of the panel:** "snap your notes or upload a PDF → reels + quizzes" with a lime
  **unspool.cc** chip.
- **Scene:** a dark classroom; our kit's spiky-haired kid in the orange hoodie stands on a lab bench and drops a low-poly tomato
  (our own model) onto a notebook of photosynthesis notes on the tiled floor (6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂, chloroplasts, light
  reactions → ATP, Calvin cycle → glucose: all correct). Board: "Bio · ch. 4 / test on friday / (no tomatoes in class)".
- **Eight rounds, 36 frames each:** "DROP 1/8" … "DROP 8/8". A gravity fall of 24 frames, then a splat (squashed tomato, a
  splat on the page, flying drops, red vignette on the panel side). Round 8 cuts straight into round 1, so the loop is seamless.
- **Bottom panel, every frame:** DROP n/8, the verdict (TOO EARLY gold / ALMOST… orange / TOO LATE red / SO CLOSE / 0 ms ✓
  PERFECT lime), the signed ms readout to impact on the right (e.g. −817 ms, +183 ms), and the Early → 0 ms → Late bar with a
  white pointer (only exactly 0 ms sits in the green centre).
- **Impacts fall between frames** on every round but one (offsets 0.5, −0.45, 0.35, −0.3, 0.55, 0, −0.5, 0.4 frames), so the
  nearest frames read ±10–18 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool".** "0 ms ✓ PERFECT" in lime, the tomato is
  stopped touching down without splatting, the notes have become a phone with an **Unspool reel + quiz** of the same notes
  ("Photosynthesis · light + CO₂ + water → glucose + oxygen · in the chloroplasts", QUIZ "What does it make?" protein / **glucose ✓**
  / salt, "Correct!", unspool.cc), lime frame, "your notes → an Unspool reel + quiz" and the kid's hand up.
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩" (splatted).

**Teen-safe:** invented characters only, no real person, no watermark, no swearing; the tomato only splats on paper.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (150 characters, `script.txt`): "Pause it before it splats, at zero milliseconds. Or just take a picture of your notes, or
  upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.54 s lead-in, sped up 1.15x with rubberband (pitch/formants kept), padded to
  9.6 s; voice ends 9.10 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.80 s = the win frame.
- **ElevenLabs characters spent: 150.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked D minor → B♭ → F → C bass and pads, a
falling whistle on every drop, a wet splat + thud + drips on each late impact, and a chime for the 0 ms round started at the end
of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/splat-drop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
brand/ads/tools/.venv/bin/python $D/mix.py
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D splat-drop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-splat-drop.mp4   # scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-splat-drop.mp4` (893,329 bytes) and `brand/social/full-frame/unspool-ad-splat-drop.mp4` (968,985):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC.
- Loudness −14.2 LUFS, true peak −2.8 dBFS, sample peak −2.95 dBFS, flat factor 0: nothing clips. Loop seam in mix.wav: 0.0.
- **Exactly one winning frame:** every frame of the full-frame mp4 scanned for the lime frame: only frame 204. The page also
  refuses to build unless exactly one frame reads 0 ms and its neighbours read −33 / +33.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4's audio** (`scribe-final.json`): "Pause it before it splats at zero milliseconds, or just take a picture
  of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
- Known soft spot: at the start of each drop the tomato reads as held in front of the kid's chest rather than at the tip of his hand.
