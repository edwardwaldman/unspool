# Shark Bite Force, Ranked (bite-force-sharks), 36.8 s, 1080x1920

**What it is.** A sibling of `brand/ads/bite-force` in exactly the same format: eight sharks ranked by their front-teeth
bite, weakest to strongest, from a spiny dogfish (2 kg) to megalodon (9,490 kg est.). Frame, gauge, snap beat and end
card are the template's; the sharks, objects, stickers, script and numbers are new. Every number comes from a
peer-reviewed source, listed with the exact newton figure in `SOURCES.md`. All sharks are compared on the same bite
point (anterior), so "FRONT TEETH" is on every card.

## On screen

- **Frame, every card:** the Unspool lockup top-left, "BITE FORCE" in thread lime, eight progress dashes, the "03 / 08"
  counter, the shark's name large with its scientific name, and the footer "snap your notes → reels + quizzes · unspool.cc".
- **Stage:** a pastel card per shark; our own bold-outlined, shaded vector shark heads in side profile (`web/heads.js`:
  six new ones, `sharkHead()`: spiny dogfish with white spots and fin spine, bonnethead with its rounded shovel head and
  crushing nubs, spotted horn shark with its brow ridge, blacktip with black fin tips, stocky blunt-nosed bull shark,
  great hammerhead with its cartoon hammer bar; great white and megalodon from the template) bite an everyday object
  (`web/objects.js`, eight new ones): cookie, walnut, pineapple, watermelon, traffic cone, fire hydrant, steel safe,
  school bus. The object drops in, the jaw snaps shut just before the number is said, it cracks, bits fly, the frame
  shakes. No blood, nothing gory. Stickers: "TINY CHOMP", "SHELL? MAYBE.", "SHELL CRACKER", "SPLAT", "STOCKY + STRONG",
  "JUST BARELY", "JAWS MODE", "EXTINCT. THANKFULLY.".
- **Panel:** "WEIGHT EQUIVALENT · FRONT TEETH", the kg count-up ("est." on model figures), "= N" and the short source,
  and the template's stretching gauge with a notch and round avatar for every earlier shark.
- **Hook (0–3.0 s):** "WHICH SHARK BITES THE HARDEST?" over a darkened megalodon chomping, "??? kg", eight numbered
  slots on "Let's work our way up". The payoff is the megalodon card (rule 1).
- **Snap beat (after the blacktip, 14.2–18.9 s):** "Studying this for bio?" Maya photographs her "Bio · Shark bites"
  notes (viewfinder, shutter, flash, "✓ snapped"), then `doc-to-reels.js` (PHOTO → three reels, "reels + quizzes"). The
  panel lights up "Take a picture of your notes, and Unspool turns them into reels and quizzes." word by word as it is
  said, with unspool.cc (rule 0, rule 4).
- **End card:** the template's (lockup, Maya cheering, "unspool.cc", "snap your notes → reels + quizzes", "Try it free").

## Voice

ElevenLabs `eleven_v4`, **one take** (`voice-take.mp3`, `words-take.json`, made once by `tools/take.py`), Teke -
Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), 618 characters. `tools/take.py --cut` cut it per line in the silence
before each line; `trim-vo.py` only trims silence (trailing quiet, pauses over 0.30 s inside a line shortened to 0.26 s
in the middle of the silence; `vo-cuts.json`); `tools/vo.py` lays the lines out with `files_tempo` 1.12 (rubberband,
pitch kept). A short breath at the very end of the megalodon line (before the CTA) was trimmed so no pause is held over ~0.35 s; longest quiet inside a line 0.24 s. No word moved, no take regenerated.

## Sound

`mix.py` (the template's, scaled to eight cards): 112 bpm A minor groove adding layers as the ranking climbs, whoosh /
land / crunch / count-up ticks / sticker pop per card (sub drop on the last four), shutter + chime on the snap beat, end
chord. Ducks under the voice, nothing over "Unspool". −14 LUFS, limiter −3.3 dBFS. All synthesized, no music track.

## Build

```
D=brand/ads/bite-force-sharks; PY=brand/ads/tools/.venv/bin/python
$PY brand/ads/tools/take.py $D --voice QlCjkPJUp6HlitA0KpSD --voice-name "Teke - Documentary Narrator" --cut $D   # done once, never again
$PY $D/trim-vo.py && $PY brand/ads/tools/vo.py $D && $PY $D/words-tl.py
node $D/dump-events.mjs && $PY $D/mix.py
node $D/render-hd.mjs <frames dir> 4                    # 1080x1920 (the 720x1280 page at device scale 1.5)
bash $D/encode-hd.sh <frames dir> bite-force-sharks     # brand/social/unspool-ad-bite-force-sharks.mp4 + full-frame/
```
(Re-running `take.py --cut` reuses the saved take; it never makes a second one.)
