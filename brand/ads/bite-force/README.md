# Bite Force, Ranked (bite-force), 43.1 s, 1080x1920

**What it is.** An explainer short in a ranked-comparison format: ten bites counted up from weakest to strongest, from an
average pet dog (26 kg) to megalodon (18,570 kg est.). Our own version of the "ranked bite force" idea the owner sent as a
reference (we only had a description of it): our own art, script, numbers, layout, wording and sound; nothing of that
creator's characters, logo, wording or numbers. Every number comes from a peer-reviewed source, listed with the exact
newton figure in `SOURCES.md`.

## On screen

- **Frame, every card:** the Unspool lockup top-left (owner, 2026-12-14: "Make sure to add unspool to it"), "BITE FORCE"
  in thread lime, a row of ten progress dashes, the "03 / 10" counter, the animal's name large with its scientific name,
  and a footer "snap your notes → reels + quizzes · unspool.cc". Brand colours throughout (paper, surface, line, ink,
  muted, thread, sage, butter, coral from `brand/README.md`); Unbounded + Instrument Sans.
- **Stage:** a pastel card per animal; our own bold-outlined, shaded vector head (`web/heads.js`) in side profile bites
  an everyday object (`web/objects.js`): tennis ball, carrot, apple, coconut, brick, bowling ball, car tire, steel barrel,
  steel beam, shipping container. The object drops in, the jaw opens wider, then snaps shut just before the number is
  said: the object squashes and cracks, bits fly, the frame shakes. No blood, nothing gory. A "VS <OBJECT>" chip and a
  sticker per card ("GOOD BOY", "FISH?!", "THAT'S YOU", "KING?", "BEATS THE LION", "TANK MODE", "STRONGEST EVER
  MEASURED", "CHOMP", "DINO-SIZED", "BIGGEST BITE EVER").
- **Panel:** "WEIGHT EQUIVALENT", the number counting up in kg (with "est." for model estimates), "= N" and the short
  source under it, and a gauge: the scale stretches from the previous card's maximum to this one's, the fill runs sage →
  lime → butter → coral toward the top, every earlier entry has a notch on the bar at its exact value and its round
  avatar above (two rows, pushed apart, with a stem down to the notch), and the current animal rides the tip.
- **Hook (0–3.3 s):** "HOW HARD CAN A MEGALODON BITE?" over a darkened megalodon chomping, "??? kg", ten numbered slots
  pop onto the bar on "Let's work our way up". The payoff is the megalodon card (rule 1).
- **Snap beat (after the hyena, 16.9–21.5 s):** "Studying this for bio?" Maya (`maya-phone.png`) at her desk, her phone's
  camera (viewfinder corners, shutter) on her handwritten "Bio · Bite force" notes, shutter flash + "✓ snapped", then the
  standard `doc-to-reels.js` beat (PHOTO → three reels) with "reels + quizzes". The panel shows the spoken words
  "Take a picture of your notes, and Unspool turns them into reels and quizzes." lighting up as they are said, with
  unspool.cc (rule 0, rule 4).
- **End card:** Unspool lockup, Maya cheering, "unspool.cc", "snap your notes → reels + quizzes", "Try it free".

## Voice

ElevenLabs `eleven_v4`, **one take** (`voice-take.mp3`, `words-take.json`, made once by `tools/take.py`), Teke -
Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`, the explainer voice), 722 characters. `tools/take.py --cut` cut it per line
in the silence before each line; `trim-vo.py` only trims silence (trailing quiet after each line, quiet runs over 0.30 s
inside a line shortened to 0.26 s, cut in the middle of the silence; `vo-cuts.json`); `tools/vo.py` lays the lines out
with `files_tempo` 1.12 (rubberband, pitch kept). Longest held pause in the speech: 0.36 s (20 ms windows under −40 dBFS).
No word moved, no take regenerated.

## Sound

`mix.py`, all synthesized: a 112 bpm A minor groove that adds hats, then double hats, then an octave bass as the ranking
climbs; a whoosh per card, a soft landing per object, a crunch per bite (thump + crack + crumble, a sub drop for the last
four), count-up ticks, a sticker pop, a shutter click and chime on the snap beat, an end chord. Ducks under the voice,
nothing over "Unspool". −14 LUFS, limiter −3.3 dBFS.

## Build

```
D=brand/ads/bite-force; PY=brand/ads/tools/.venv/bin/python
$PY brand/ads/tools/take.py $D --voice QlCjkPJUp6HlitA0KpSD --voice-name "Teke - Documentary Narrator"   # done once, never again
$PY brand/ads/tools/take.py $D --cut $D && $PY $D/trim-vo.py && $PY brand/ads/tools/vo.py $D && $PY $D/words-tl.py
node $D/dump-events.mjs && $PY $D/mix.py
node $D/render-hd.mjs <frames dir> 4                    # 1080x1920 (the 720x1280 page at device scale 1.5)
bash $D/encode-hd.sh <frames dir> bite-force            # brand/social/unspool-ad-bite-force.mp4 + full-frame/
```
