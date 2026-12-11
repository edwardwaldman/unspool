# Pen Click (pen-click), 9.6 s loop

**What it is.** A short looping ad in the pause-it-on-the-frame format that worked for `locked-in` (50K views on Instagram; owner:
"Keep making things like that"). New mechanic: a **timing meter**. Everything is our own: the words, the voice, the low-poly exam
hall and cast, the reel + quiz, the music and the sound. Nothing copied from any creator. (Not a duplicate of the other builder's
`splat-drop` or `locked-in-2`.)

## The loop

- **Top line:** "pause it the frame / the pen **clicks**" ("clicks" in lime).
- **Meter:** EARLY (blue → yellow) · a narrow lime **0 ms** zone (|ms| < 6) · LATE (orange → red), with a pointer, a big **signed
  ms readout** (−/+, yellow early, red late) and **TRY N/8**.
- **8 tries of 36 frames.** In every try Juno's thumb presses her pen down and it clicks once (shown big in the round **PEN CAM**
  inset). On 7 tries the click lands **between two frames**, so the nearest frames read e.g. −13 ms / +20 ms ("13 ms early. so
  close 😩" / "20 ms late. so close 💀"). Only one frame is the click itself.
- **Exam hall** (three.js, our kit): Juno (invented; green hoodie, bun) at the front desk, three invented classmates, the proctor
  (invented; glasses, clipboard) walking the aisle, a "QUIET PLEASE · EXAM" banner, a ticking clock. After a late click the
  proctor turns ("shhh!"), the classmates glare.
- **The one frame: frame 44 of 288 (t = 1.467 s), on the word "clicks".** Meter pointer dead centre, **0 ms**, pill
  **"0 ms ✓ PERFECT CLICK"**, PEN CAM burst "CLICK!", lime frame round the hall, Juno grinning with "studied with Unspool 😎",
  the class smiling, and an **Unspool reel + quiz** on screen ("Mitosis, in order: Prophase, Metaphase, Anaphase, Telophase" →
  "QUIZ · What comes after metaphase?" Prophase / **Anaphase ✓** / Telophase, "Correct! ✓"), with **unspool.cc in the lime chip**.
- **Near misses:** frame 43 "1 frame early 😩" (−33 ms), frame 45 "1 frame late 💀" (+33 ms, proctor: "too late.").
- **Product band on every frame:** "snap your notes or upload a PDF → reels + quizzes · unspool.cc".
- No fade or freeze: 8 × 36 = 288 frames, the tries wrap round the loop point, so it replays seamlessly.

**Captions** (our own): early "thumb's hovering…", "wait for it…", "she's building suspense", "not yet…", "the room is SO quiet";
late "the whole row heard that 💀", "proctor looked up 👀", "click #400 today", "pens down energy", "someone go 'shh'".
**Facts on screen** (all correct): mitosis order PMAT; anaphase follows metaphase.
**Teen-safe:** invented characters only, no real person, no watermark, nothing sexualised, no swearing.

## Voice

- **ElevenLabs `eleven_v4`, one take, made once by `gen-take.py`** (refuses to run twice; sends `xi-api-key: placeholder`, the
  proxy adds the key, none stored). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 /
  style 0.3, the same settings as `locked-in`.
- **Line** (136 characters, `script.txt`):
  > Pause it the frame the pen clicks. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes.
- **ElevenLabs characters spent: 136.** No other takes (scribe_v1 transcripts are speech-to-text).
- `build-vo.py`: the take kept whole, 0.3 s lead-in, sped up 1.15x with rubberband (pitch/formants kept), padded to 9.6 s; word
  times from the take's own alignment (`words-take.json`). Voice ends 7.88 s.

## Music and sound

`mix.py`, all in code: 18 beats at 112.5 bpm = 9.6 s, added circularly so it loops; kick + clap, a tick-tock hat, a plucked
A minor → F → C → G → Am → E bass with pads; a soft riser into each try, a pen **click** at each try's exact click time, a "shh"
after the late ones, a chime on the 0 ms frame; nothing on "Unspool"; bed ducks under the voice; −14 LUFS, limiter.

## Build

```
D=brand/ads/pen-click
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py      # vo.wav + web/tl.js (vo-config.json: tempo 1.15, lead 0.3, loop 9.6)
node $D/dump-plan.mjs                                # plan.json (and a check: exactly one 0 ms frame)
brand/ads/tools/.venv/bin/python $D/mix.py           # mix.wav
node brand/ads/tools/render-fresh.mjs $D 5 --gl      # frames/ (288)
bash brand/ads/tools/encode.sh $D pen-click          # brand/social/unspool-ad-pen-click.mp4 + full-frame copy
brand/ads/tools/.venv/bin/python $D/scribe.py <mp4 audio> $D/scribe-final.json
```

## Checks (on the final files)

CHECKS_HERE
- **Not done here:** nothing posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
