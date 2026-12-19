# Bite Force: Big Cats & Bears (bite-force-cats-bears), 38.7 s, 1080x1920

**What it is.** A sibling of `bite-force` in exactly its format (frame, gauge, snap beat, end card reused as they are):
eight big cats and bears ranked by estimated canine bite force, house cat (6 kg) to African lion (180 kg). All eight
numbers come from one table (Wroe, McHenry & Thomason 2005, *Proc. R. Soc. B*, Table 1, "dry skull" model estimates), so
every card is marked "est."; exact newton figures in `SOURCES.md`.

## On screen

- **Frame, every card:** Unspool lockup top-left, "BITE FORCE", eight progress dashes, the "03 / 08" counter, the animal's
  name large with its scientific name and the body mass from the table, footer "snap your notes → reels + quizzes ·
  unspool.cc". Same brand colours and fonts as `bite-force`.
- **Stage:** our own bold-outlined, shaded side-profile heads (`web/heads.js`: new `cat()` head in five coats, house-cat
  tabby, leopard rosettes, clouded-leopard blotches, jaguar rosettes with centre dots, tiger stripes; new `bear()` head,
  black bear with tan muzzle and brown bear; the lion is the template's) bite everyday objects (`web/objects.js`, new):
  walnut, pineapple, watermelon, hockey puck, honey jar, bike helmet, basketball, fire hydrant. Stickers: "TINY TERROR",
  "STEALTH MODE", "WAIT, ONLY 55?", "SMALL CAT, BIG BITE", "GRIZZLY GRIP", "POUND FOR POUND BEAST", "SO CLOSE", "#1 BITE
  HERE". No blood, nothing gory.
- **Panel:** "WEIGHT EQUIVALENT" kg count-up with "est.", "= N", the source line, the stretching gauge with a notch and
  avatar for every earlier entry (unchanged from the template).
- **Hook (0–4.5 s):** "TIGER, LION OR BEAR: WHO BITES HARDER?" with the three darkened heads popping in as each is named,
  eight slots on the bar on "Let's work our way up". Payoff: the lion card ("The top bite on this list") (rule 1).
- **Snap beat (after card 4, 15.8–20.4 s):** "Studying this for bio?", Maya photographs her "Bio · Bite force" notes,
  shutter, `doc-to-reels.js` (PHOTO → reels), the spoken words "Take a picture of your notes, and Unspool turns them into
  reels and quizzes." lighting up with unspool.cc (rules 0 and 4).
- **End card:** unchanged from the template (lockup, Maya cheering, unspool.cc, "snap your notes → reels + quizzes").

## Voice

ElevenLabs `eleven_v4`, **one take** (`voice-take.mp3`, `words-take.json`, made once by `tools/take.py`), Teke - Documentary
Narrator (`QlCjkPJUp6HlitA0KpSD`), 651 characters. `take.py --cut` cut it per line in the silence before each line;
`trim-vo.py` only trims silence (`vo-cuts.json`); `tools/vo.py` lays the lines out with `files_tempo` 1.12 (rubberband,
pitch kept). Longest held pause inside a line: 0.38 s (20 ms windows under −40 dBFS, after "A house cat:"). No word moved,
no take regenerated.

## Sound

`mix.py` (the template's, levels re-spaced for eight cards): synthesized 112 bpm A minor groove, whoosh / land / crunch /
count-up ticks / sticker pop per card, sub drop on the last three bites, shutter + chime on the snap beat, end chord; ducks
under the voice, nothing over "Unspool". −14 LUFS.

## Build

```
D=brand/ads/bite-force-cats-bears; PY=brand/ads/tools/.venv/bin/python
$PY brand/ads/tools/take.py $D --voice QlCjkPJUp6HlitA0KpSD --voice-name "Teke - Documentary Narrator"   # done once, never again
$PY brand/ads/tools/take.py $D --cut $D && $PY $D/trim-vo.py && $PY brand/ads/tools/vo.py $D && $PY $D/words-tl.py
node $D/dump-events.mjs && $PY $D/mix.py
node $D/render-hd.mjs <frames dir> 4
bash $D/encode-hd.sh <frames dir> bite-force-cats-bears   # brand/social/unspool-ad-bite-force-cats-bears.mp4 + full-frame/
$PY $D/scribe.py brand/social/unspool-ad-bite-force-cats-bears.mp4 $D/scribe-final.json   # transcript check (rule 0)
```
