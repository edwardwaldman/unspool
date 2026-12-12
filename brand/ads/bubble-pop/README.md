# Bubble Pop (bubble-pop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Pops! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ice Drop, Ball Hoop and Glass Tip (title, product band on every frame, 8 rounds, a bottom
panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel +
quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Pops!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom desk; our student Rosa (invented: mint cardigan, hair in a bun), elbows on the desk over her biology notes
  on gas exchange (alveoli are tiny air sacs in the lungs with walls one cell thick; oxygen diffuses into the blood and carbon
  dioxide out; a huge surface area and lots of capillaries; a sketch of the airways and alveoli: all correct), blows a
  bubble-gum bubble. Board: "Biology · ch. 6 / lungs quiz tomorrow / (no gum in class)".
- **Eight rounds, 36 frames each:** "POP 1/8" … "POP 8/8". A bit of gum on her lips, then the bubble grows for 22 frames
  (wobbling, getting thinner) and pops on frame 28 of the round; late frames show the pop (bits flying, pink gum on her face and
  forehead, her hands up) with a sticker ("POP 💥", "gum in the eyebrows 😭", "you blinked", "it's in her hair now", …). Round 8
  cuts straight into round 1, so the loop is seamless.
- **The pop falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0, 0.5, −0.3, 0.4 frames), so the
  nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 172 of 288 (5.733 s), round 5, on the word "Unspool"** (5.733 s). "0 ms ✓ PERFECT" in lime, the bubble
  at its biggest and still whole, and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz**
  ("Gas exchange · alveoli: tiny air sacs with walls just 1 cell thick · O₂ in, CO₂ out, by diffusion", QUIZ "How does O₂ reach
  blood?" it's pumped in / **diffusion ✓** / osmosis, "Correct!", unspool.cc), a lime frame, "your notes → an Unspool reel +
  quiz", and Rosa's hand up.
- **Near misses:** frame 171 "SO CLOSE · −33 ms", frame 173 "SO CLOSE · +33 ms 😩" (the pop, a little gum).

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the only mess is bubble gum.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (140 characters, `script.txt`): "Pause it right before the bubble pops. Or just take a picture of your notes, or upload a
  PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.14 s lead-in, sped up 1.13x with rubberband (pitch/formants kept), padded to
  9.6 s; voice ends 8.21 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 5.733 s = the win frame.
- **ElevenLabs characters spent: 140.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 bubbles of 2 beats), kick + snap, plucked G → E minor → C → D bass and pads, a
soft airy stretch rising in pitch while the bubble grows, a sharp pop + a sticky splat on each late pop, and a chime for the 0 ms
round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS, limiter
at −3.3 dBFS.

## Build

```
D=brand/ads/bubble-pop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 171 172 173                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D bubble-pop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-bubble-pop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-bubble-pop.mp4` (1,078,230 bytes) and `brand/social/full-frame/unspool-ad-bubble-pop.mp4`
  (1,193,824): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −2.8 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only
  frame 172.
- Looked at: `check/sheet-loop.jpg` (every 6th frame, so not 172), `check/win-frame-172.png`, `check/near-and-seam.jpg` (0, 171,
  173, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the bubble pops, or just take a picture of your notes or
  upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
