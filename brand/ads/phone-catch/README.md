# Phone Catch (phone-catch), 9.6 s loop

**What it is.** A short looping ad in the pause-it-on-the-frame format that worked for `locked-in` (50K views on Instagram; owner:
"Keep making things like that"). New mechanic: **catch the drop at 0 ms**. Everything is our own: words, voice, the low-poly study
corner and cast, the reel + quiz, music and sound. Nothing copied from any creator. (Not a duplicate of the other builder's
`splat-drop` or `locked-in-2`.)

## The loop

- **Top line:** "pause before the phone / hits the **floor**" ("floor" in lime).
- **Study corner** (three.js, our kit): Theo (invented; orange hoodie, spiky hair) at his desk with his photosynthesis notes; his
  phone slides to the edge, tips and falls onto the rug, **8 drops of 36 frames**. Falling: Theo snaps round in shock; landed:
  the screen is cracked and Theo cries.
- **Bottom panel:** **DROP N/8**, a big verdict **TOO EARLY / TOO LATE / 0 ms ✓ PERFECT**, a **signed ms readout**, and an
  **EARLY → 0 ms → LATE bar with a pointer** (lime 0 ms zone |ms| < 6).
- On 7 drops the phone touches the floor **between two frames**, so the nearest frames read e.g. −11 ms / +22 ms ("11 ms early.
  so close 😩" / "22 ms late. it cracked 💀"). Only one frame is the touch itself.
- **The one frame: frame 60 of 288 (t = 2.000 s), on the word "floor".** Verdict **0 ms ✓ PERFECT**, pointer dead centre, lime
  frame, Theo cheering, the phone's screen shown big as an **Unspool reel + quiz** of his notes ("Photosynthesis: CO₂ + water +
  light → glucose + O₂, happens in the chloroplast" → "QUIZ · Where does it happen?" Mitochondria / **Chloroplast ✓** / Nucleus,
  "Correct! ✓"), with **unspool.cc in the lime chip** ("caught it 😎").
- **Near misses:** frame 59 "1 frame early 😩" (−33 ms, phone a hair above the rug), frame 61 "1 frame late 💀" (+33 ms, cracked).
- **Product band on every frame:** "snap your notes or upload a PDF → reels + quizzes · unspool.cc".
- No fade or freeze: 8 × 36 = 288 frames, the drops wrap round the loop point, so it replays seamlessly.

**Captions** (our own): early "it's still in the air…", "not yet, it's falling", "gravity is loading…", "wait for the floor…",
"he's not even looking 😭"; late "that's a cracked screen 💀", "it bounced. it's over", "RIP the screen protector",
"mom's gonna ask 😬", "the crack goes corner to corner".
**Facts on screen** (all correct): photosynthesis turns CO₂ + water (+ light) into glucose + O₂ in the chloroplast.
**Teen-safe:** invented characters only, no real person, no watermark, nothing sexualised, no swearing.

## Voice

- **ElevenLabs `eleven_v4`, one take, made once by `gen-take.py`** (refuses to run twice; `xi-api-key: placeholder`, the proxy
  adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (135 characters, `script.txt`):
  > Pause it before the phone hits the floor. Take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes.
- **ElevenLabs characters spent: 135.** No other takes.
- `build-vo.py`: take kept whole, 0.3 s lead-in, 1.15x rubberband (pitch kept), padded to 9.6 s; word times from the take's
  alignment. Voice ends 7.60 s.

## Music and sound

`mix.py`, all in code: 18 beats at 112.5 bpm = 9.6 s, circular so it loops; kick + clap, tick-tock hat, plucked bass + pads;
a falling slide-whistle as each phone drops, a crack + clatter at each landing (none on the winning drop), a chime on the 0 ms
frame; nothing on "Unspool"; bed ducks under the voice; −14 LUFS, limiter.

## Build

```
D=brand/ads/phone-catch
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs
brand/ads/tools/.venv/bin/python $D/mix.py
node brand/ads/tools/render-fresh.mjs $D 5 --gl
bash brand/ads/tools/encode.sh $D phone-catch
brand/ads/tools/.venv/bin/python $D/scribe.py <mp4 audio> $D/scribe-final.json
```

## Checks (on the final files)

- **Files:** `brand/social/unspool-ad-phone-catch.mp4` and `brand/social/full-frame/unspool-ad-phone-catch.mp4`: 9.600 s, 720x1280, 30 fps,
  288 frames, H.264 + AAC; 968,935 and 1,038,054 bytes.
- **Loudness:** −14.2 LUFS integrated, true peak −2.7 dBFS (ffmpeg ebur128 on the posted mp4).
- **Exactly one winning frame:** every one of the 288 frames of the full-frame mp4 was decoded and scanned for the lime unspool.cc chip and the lime frame round the scene:
  only frame 60 (0-based, 2.000 s) has them. The page also refuses to build if any other frame reads 0 ms (`dump-plan.mjs`:
  "frames at 0 ms: 1").
- **Frames looked at** (`check/`): `sheet-loop.jpg` (every 4th frame), `win-frame-60.png` (the winning frame full size),
  `near-and-seam.jpg` (frames 0, 59, 61, 287: both near misses and both sides of the loop point; the try/drop
  count and layout run straight across the seam).
- **Fixed after looking:** frame 0 showed "undefined" as its caption (fixed and re-rendered); camera pulled back so the whole
  room reads; the pen/phone made bigger; the banner/inset overlap and the quiz card's text overlaps fixed.
- **Transcript of the final audio** (ElevenLabs scribe_v1 on the mp4's audio, `scribe-final.json`): "Pause it before the phone hits the floor. Take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (every word, in order). It names
  Unspool and says "take a picture of your notes" (`says_snap_line: true`).
- **Not done here:** nothing posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
