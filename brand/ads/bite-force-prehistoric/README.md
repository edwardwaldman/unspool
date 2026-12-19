# Bite Force, Prehistoric (bite-force-prehistoric), 40.6 s, 1080x1920

**What it is.** The second video in the ranked bite-force format (copied from `brand/ads/bite-force`, same frame, gauge,
snap beat and end card): eight prehistoric predators counted up from weakest to strongest bite, from a dire wolf
(91 kg est.) to *Deinosuchus* (10,480 kg est.). Every number is a published model estimate, labelled "est." on every
card and said as "an estimated" / "around" / "about"; exact newton figures and quotes in `SOURCES.md`.

## On screen

- **Frame, every card:** unchanged from the template: Unspool lockup top-left, "BITE FORCE" in thread lime, one
  progress dash per entry (eight), the "03 / 08" counter, the animal's name large with its scientific name, the footer
  "snap your notes → reels + quizzes · unspool.cc".
- **Stage:** a pastel card per animal; seven new bold-outlined, shaded side-profile heads drawn in code for this video
  (`web/heads.js`, after "prehistoric set"): dire wolf, saber-toothed cat (two long sabers, chin flange), marsupial lion
  (*Thylacoleo*, stripes, blade tooth and big incisors), *Dunkleosteus* (armour plates, bony jaw blades), *Allosaurus*
  (horn crest), *Purussaurus* (broad caiman snout, brow ridge), *Deinosuchus* (bulbous snout tip, big scutes); T. rex is
  the template's. New objects (`web/objects.js`): pineapple, watermelon, padlock, steel safe, traffic cone, anvil,
  wrecking ball, school bus. No blood, nothing gory. Stickers: "AWOOO", "ALL FANG", "MARSUPIAL?!", "ARMORED FISH",
  "JURASSIC JAWS", "THE KING?", "BEATS T. REX", "2× T. REX".
- **Panel:** the template's "WEIGHT EQUIVALENT" count-up with "est." on every card, "= N", the short source, and the
  stretching gauge with a notch and avatar for every earlier entry.
- **Hook (0–3.3 s):** "WAS T. REX THE HARDEST BITER EVER?" over a darkened T. rex, "??? kg", eight slots pop onto the
  bar on "Let's work our way up". Payoff (rule 1): Purussaurus "beats it", Deinosuchus "more than double T. rex".
- **Snap beat (after Dunkleosteus, 16.7–21.3 s):** "Studying this for bio?" Maya photographs her "Bio · Fossil bites"
  notes (viewfinder, shutter, flash, "✓ snapped"), then the standard `doc-to-reels.js` beat with "reels + quizzes";
  the panel lights up "Take a picture of your notes, and Unspool turns them into reels and quizzes." as it is said,
  with unspool.cc (rules 0 and 4).
- **End card:** Unspool lockup, Maya cheering, "unspool.cc", "snap your notes → reels + quizzes", "Try it free".

## Voice

ElevenLabs `eleven_v4`, **one take** (`voice-take.mp3`, `words-take.json`, made once by `tools/take.py`), Teke -
Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), 693 characters. `tools/take.py --cut` cut it per line in the silence
before each line (re-run once on the same take, no new generation); `trim-vo.py` only trims silence (trailing quiet
after each line; quiet runs under −36 dBFS longer than 0.30 s inside a line shortened to 0.26 s, cut in the middle of
the silence; this take's room tone sat near −40 dBFS so the template's −40 threshold missed a 0.45 s pause after "dire
wolf"); `tools/vo.py` lays the lines out with `files_tempo` 1.12 (rubberband, pitch kept). Longest held pause in the
speech: 0.28 s (20 ms windows under −40 dBFS). No word moved, no take regenerated.

## Sound

`mix.py` (the template's, scaled to eight cards): synthesized 112 bpm A minor groove that adds layers as the ranking
climbs, whoosh / land / crunch / count-up ticks / sticker pop per card, sub drop on the last three, shutter + chime on
the snap beat, end chord. Ducks under the voice, nothing over "Unspool". −14 LUFS, limiter −3.3 dBFS.

## Build

```
D=brand/ads/bite-force-prehistoric; PY=brand/ads/tools/.venv/bin/python
$PY brand/ads/tools/take.py $D --voice QlCjkPJUp6HlitA0KpSD --voice-name "Teke - Documentary Narrator" --cut $D   # take made once; reused after
$PY $D/trim-vo.py && $PY brand/ads/tools/vo.py $D && $PY $D/words-tl.py
node $D/dump-events.mjs && $PY $D/mix.py
node $D/render-hd.mjs <frames dir> 6                    # 1080x1920 (the 720x1280 page at device scale 1.5)
bash $D/encode-hd.sh <frames dir> bite-force-prehistoric   # brand/social/unspool-ad-bite-force-prehistoric.mp4 + full-frame/
```
