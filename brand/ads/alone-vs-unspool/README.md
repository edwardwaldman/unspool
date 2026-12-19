# Alone vs Unspool (alone-vs-unspool), 25.0 s

**What it is.** A side-by-side product demo in a common format the owner sent as a reference ("Can we add this to us?"): two
phones with "X alone" vs "with Y" pills, big kinetic captions with one boxed word, a small presenter at the bottom, then proof
beats. Only the **format** was used. The words, voice, art, cast, screens, music and numbers are ours; the reference file is not
in the repo.

## Beats (times in the final video)

- **0-5.2 s, alone.** Left phone, pill "just reading your notes": a dense page of photosynthesis notes slowly scrolling; from
  "glaze" it blurs, dims and gets "z z z". The right phone ("with Unspool") waits, dimmed, on a camera viewfinder.
- **5.2-10.4 s, with Unspool.** Right phone lights up (lime glow): viewfinder on the same page (corners, shutter) → shutter flash
  on "picture" → a reel ("plants make food from light / light + water + CO2 / = sugar + oxygen") → a quiz ("Where does
  photosynthesis happen?" mitochondria / **chloroplasts ✓** / nucleus). Under the phones: "take a picture of your notes → reels +
  quizzes · unspool.cc".
- **10.4-14.2 s.** "Same notes": a red SKIMMED stamp on the left, a lime STICKS stamp on the right.
- **14.2-18 s, proof.** Our own Instagram, The Text story reels: Part 1 22,937, Part 2 49,363, Part 5 19,248 views, counting up;
  a bar to **91,548** total, "Parts 1 + 2 + 5 = 90K+ views". The voice says "our study-story reels have hit over ninety thousand
  views" (true: 91,548). They are story reels, not this ad, and it is worded that way.
- **18-25 s, end card.** "Unspool", the lime **unspool.cc** pill, "take a picture of your notes → reels + quizzes".
- **Presenter:** Theo, an invented teen in our low-poly three.js kit (from `locked-in` / `the-text-part-5`), blue hoodie, waist-up
  at the bottom: points at the left phone, glazes over, points at the right phone, hand up on the numbers, waves at the end.
- Maths/science on screen is correct (6CO2 + 6H2O + light → C6H12O6 + 6O2; chloroplasts). Teen-safe: invented character, no real
  person, no swearing.

## Voice

- ElevenLabs `eleven_v4`, **one take** by `gen-take.py` (refuses to run twice; `xi-api-key: placeholder`, the proxy adds the key).
  Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3 (as `the-text-part-5`).
- Script (`script.txt`, **302 characters, the only ElevenLabs TTS spend**):
  > Studying from your notes alone? Your eyes glaze over by line three. Studying with Unspool? Take a picture of your notes, and
  > it turns them into reels and quizzes. Same notes. One gets skimmed. One actually sticks. And our study-story reels have hit
  > over ninety thousand views. Try it at unspool dot cc.
- `build-vo.py`: take kept whole at its own speed; 0.5 s lead-in and 0.5 s more silence inside the existing pause after "line
  three." (checked silent at the cut). No word moved, no gap closed, no tempo change.

## Music

`mix.py`, all in code: a low detuned drone + slow clock tick while studying alone, then a bright 100 bpm groove (kick, clap, hats,
plucked bass, pads) from "with Unspool"; shutter click, whooshes, quiz pops, counting ticks, end chime. Ducks under the voice,
dips on "Unspool". -14 LUFS, limiter.

## Build

```
D=brand/ads/alone-vs-unspool
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"  # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py     # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py          # mix.wav
node brand/ads/tools/render-fresh.mjs $D 8 --gl     # frames/ (750)
bash brand/ads/tools/encode.sh $D alone-vs-unspool  # brand/social/unspool-ad-alone-vs-unspool.mp4 + full-frame copy
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-alone-vs-unspool.mp4   # scribe-final.json
```
`snap.mjs` renders stills for checking.

## Checks

- 25.000 s, 720x1280, 30 fps, 750 frames, H.264 + AAC. -14.1 LUFS, true peak -2.9 dBFS, flat factor 0 (no clipping).
- Frames looked at: 0, 1, 3 s, then every 5 s (`check/sheet.jpg`, `check/f0-f450.jpg`). Fixed after looking: notes lines ran off
  the screen (smaller type), the reel text hit the side icons, the STICKS stamp covered the question (moved down), presenter
  too small (camera closer), his arms crossed his body instead of pointing (signs flipped), frame 0 was empty (phones now there
  from the first frame).
- scribe_v1 on the final mp4 (`scribe-final.json`): "Studying from your notes alone? Your eyes glaze over by line three. Studying
  with Unspool? Take a picture of your notes, and it turns them into reels and quizzes. Same notes, one gets skimmed, one actually
  sticks. And our study story reels have hit over 90,000 views. Try it at unspool.cc." → `says_snap_line: true`.
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
