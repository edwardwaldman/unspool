# The Painting · Part 3, "do both": you send Rhodes your sketchbook AND call him out at the award show

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`, including "More anger"). It follows The Painting · Part 2
(`brand/ads/rage-stolen-painting-part-2`), which ends on the poll "A: Send Rhodes your sketchbook / B: Call him out at the award show".

**The vote.** Comments on the Instagram Part 2 post (https://www.instagram.com/reel/Dgx272wB-XD/, Ayrshare id `wiQg7Yv5SvNelYcaouMK`),
read 2026-12-11 from `GET https://api.ayrshare.com/api/comments/<id>` (our pinned "most votes picks the next part" comment and our own
reply ignored):
- **both: 1** ("Both", 2 likes)
- **B: 1** ("B", 1 like)
- **A: 0**
- one more comment had no text (not a vote).

A tie between "both" and B. "Both" covers B too, it has the most likes, and STORY-RULES "More anger" point 6 says a "both" vote
means doing both, so this is the **do both** path: you send the sketchbook (A) and call him out at the award show (B). The opener is
"You guys chose: do both.", and both options tick on the PREVIOUSLY card.

Built with the same pipeline, look and pacing as `the-text-part-5` and Part 2 (`gen-take.py`, `build-vo.py`, `mix.py`, `web/`): the
same captions, cards and Unspool beat, the same people, the art room and your room, plus the stage set for the award show.

## The ladder (STORY-RULES)
- frame 0: you (sketchbook in hand, angry) and Noah (smug, by "his" sunset) in the art room, faces readable, under the compact
  PREVIOUSLY · THE PAINTING · PART 2 card in the top third; A and B tick on "do both";
- the choice in motion from 1.9 s (you walk up, the "SENT ✓ to rhodesartinstitute" card at 2.6 s), first "But" at 4.96 s;
- Rhodes replies "Sketches can be copied." → **your own mom** sides with Noah's family ("Let it go.") → at the award show you grab the
  mic: "He stole my sunset." → **the whole hall boos you** → Noah: "She's still jealous, guys." → security walks you out, your mom
  grounds you for a month → Rhodes adds a final round (paint live + an art history quiz on stage) → the Unspool snap beat → you ace
  the quiz 10/10 (Noah 3), a standing ovation → **one more injustice:** the head judge is Noah's dad, who gives Noah the scholarship
  again → Noah's taunt text "dad says thanks for the show, babe 🎭" (held 2.6 s) → the poll, both options payback:
  **"A: Post your time-lapse on Rhodes' page · B: Expose his dad in front of the whole school"**.

## Characters, props, sets
All invented. **You** (curly dark hair, orange top) and **Noah** (short hair, navy hoodie) as in Parts 1-2. New: **your mom** (bun,
purple cardigan) and **Noah's dad**, the head judge (grey hair, glasses, suit, red tie). Extras: the award-show audience, security.
Props: your sketchbook, Noah's (your) sunset, your live painting, the trophy and envelope, Rhodes' email, Noah's text.
Sets: the art room (Part 2), your room at night, home, the award-show stage, the hallway outside.

## Script
**Opener** (Teke, its own take, `voice-take-open.mp3`, 24 characters): "You guys chose: do both."

**Narrator** (Teke, one take, read exactly, `script.txt`, 872 characters, 162 words):

> So you send Rhodes your sketchbook, every page dated. But Rhodes replies: "Sketches can be copied." Even your mom says: "Noah's
> family is lovely. Let it go." So at the award show, you grab the mic and say: "He stole my sunset." But the whole hall boos you.
> Noah just smiles. Security walks you out, and your mom grounds you for a month. Then Rhodes adds a final round: paint live on
> Saturday, plus an art history quiz on stage. So every night, you take a picture of your notes, and Unspool turns them into reels
> and quizzes. Saturday, you ace the quiz. Ten out of ten. Noah gets three. Your live painting gets a standing ovation. But then the
> head judge stands up. Noah's dad. And he gives Noah the scholarship, again. Then Noah texts you: "dad says thanks for the show,
> babe." Do you post your time-lapse on Rhodes' page... or expose his dad in front of the whole school?

**Noah** (Will, his voice in Parts 1-2, one take, `script-noah.txt`, 26 characters), placed after "smiles.": "She's still jealous, guys."

**Facts on screen** (true): The Starry Night, van Gogh, 1889; Impressionism named after Monet's *Impression, Sunrise* (1872); Hokusai's
*Great Wave*, about 1831. The grades, the scholarship and the people are story. The only product claim: you take a picture of your
notes and Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence; the anger is the unfairness.

## Voice
ElevenLabs `eleven_v4`, stability 0.5, similarity 0.8, style 0.3 (as the-text-part-5), each take made once by `gen-take.py`
(sends `xi-api-key: placeholder`; the proxy adds the key):
- narrator Teke (`QlCjkPJUp6HlitA0KpSD`) `voice-take.mp3` 54.32 s; opener Teke `voice-take-open.mp3` 2.40 s; Noah Will
  (`bIHbv24MWmeRgasZH58o`) `voice-take-noah.mp3` 2.08 s.
- **ElevenLabs characters: 922** (872 + 24 + 26). No other takes.
- `build-vo.py`: opener first (level-matched), pauses shortened inside silence only, narrator 1.15x with rubberband (pitch kept),
  Noah's take at its own speed in a gap after "smiles." Writes `vo.wav` (voice ends 50.68 s) and `web/tl.js`.

## Music and sound
`mix.py`, all synthesised: D minor drone, a heartbeat that quickens (silent for the Unspool beat), sub hits on the twists, a crowd
murmur under the boo, a stamp on "grounded", the shutter, reel swipe and quiz ding, chimes for the 10/10 and the ovation, buzz + ding
for the text, a suspense chord under the poll, a chime on the sign. Nothing plays on "Unspool". −14 LUFS, 4x-oversampled limiter.

## Build
```
D=brand/ads/rage-stolen-painting-part-3
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py
brand/ads/tools/.venv/bin/python $D/mix.py
node brand/ads/tools/render-fresh.mjs $D 6 --gl
bash brand/ads/tools/encode.sh $D rage-stolen-painting-part-3
```

## Checks
On the final file `brand/social/unspool-ad-rage-stolen-painting-part-3.mp4`:
- **File:** 53.30 s, 720x1280, 30 fps (1599 frames), H.264 + AAC, 6,911,209 bytes (ffprobe opens it). Full-frame copy in
  `brand/social/full-frame/`.
- **Loudness:** −14.2 LUFS integrated, peak −3.0 dBFS (no clipping; ffmpeg ebur128 on the mp4).
- **Frames looked at:** 0, 0.5, 1, 2, 3, then every 5 s to 50, the poll (47.5, 50) and the sign (52.5), next to the same frames of
  The Text Part 5: the same PREVIOUSLY card, captions and pacing over an unblurred first frame. Fixed on the way: the boo shot had you
  in front of the camera (now the crowd only), the security shot was hidden behind the audience (moved to the hallway outside, with a
  guard), the head-judge shot was too close (pulled back).
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): "You guys chose do both. So you send Rhodes your sketchbook, every page dated. But Rhodes replies, "Sketches can be copied." Even your mom says, "Noah's family is lovely. Let it go." So at the award show, you grab the mic and say, "He stole my sunset." But the whole hall boos you. Noah just smiles. She's still jealous, guys. Security walks you out, and your mom grounds you for a month. Then Rhodes adds a final round, paint live on Saturday, plus an art history quiz on stage. So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. Saturday, you ace the quiz, 10 out of 10. Noah gets three. Your live painting gets a standing ovation. But then the head judge stands up, Noah's dad, and he gives Noah the scholarship again. Then Noah texts you, "Dad says thanks for the show, babe." Do you post your time lapse on Rhodes' page or expose his dad in front of the whole school? [ding]"
  It opens with "You guys chose do both" and says the snap line: "So every night, you take a picture of your notes, and Unspool
  turns them into reels and quizzes."
- **First "But":** 4.96 s ("But Rhodes replies"), inside the 5 s rule; the choice is in motion from 1.9 s.
