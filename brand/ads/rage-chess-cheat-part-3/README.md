# The Chess Final · Part 3, path A: you send the stream to the state chess board

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`, including "More anger"). It follows The Chess Final · Part 2
(`brand/ads/rage-chess-cheat-part-2`), which ends on the poll "A: Send the stream to the state chess board / B: Play him again, no
phones".

**The vote.** Part 2 posted on Instagram at 7 pm ET on 2026-12-10 (Ayrshare id `G0ymjp2wK4A05QCWH3lF`; social/log.json still lists it
as "scheduled"). Comments read 2026-12-11 from `GET https://api.ayrshare.com/api/comments/<id>`:
- **A: 0 · B: 0 · both: 0**. The only comment is our own pinned "most votes picks the next part" comment (ignored).

**No votes and no comments arguing either way**, so by the brief this takes the more dramatic option: **path A**, send the stream.
It opens the case to the adults (the board, your coach) who can side with Viktor, which is what "More anger" asks for, and it keeps
Part 3 from being a second rematch in a row (Part 2 was already a rematch). The opener is "You guys chose: send the stream.", and A
ticks on the PREVIOUSLY card.

Built with the same pipeline, look and pacing as `the-text-part-5` and Part 2 (`gen-take.py`, `build-vo.py`, `mix.py`, `web/`): the
same captions, cards and Unspool beat, Part 2's people and chess-club set, plus the office set for the hearing.

## The ladder (STORY-RULES)
- frame 0: you and Viktor (smug, trophy up) at the board with the club behind, faces readable, under the compact PREVIOUSLY · THE
  CHESS FINAL · PART 2 card in the top third; A ticks on "send";
- the choice in motion from 2.3 s (you walk up, the "SENT ✓ To: State Chess Board" card at 2.9 s), first "But" at 4.58 s;
- the clip is deleted from the club account → **your own coach** runs it, and tells the board "No cheating. The kid just choked." →
  the board bans **you** for a false report, six months → Viktor gets your seat at nationals → Viktor: "Enjoy the bench, excuse
  kid." → you saved your own copy, you appeal: hearing Friday, the same day as your history final → the Unspool snap beat → you ace
  the final (94) → at the hearing you play the clip, the board lifts your ban → **one more injustice:** a letter lets Viktor keep his
  title ("can't prove who sent the moves"), and your coach signed it → Viktor's taunt text "still champ, excuse kid" (held 2.8 s) →
  the poll, both options payback: **"A: Get his cousin's phone records · B: Beat him at nationals, live on stage"**.

## Characters, props, sets
All invented. **You** (short dark hair, glasses, white shirt, navy blazer), **Viktor** (spiky hair, dark suit, red tie), **the
referee** (white hair, grey suit; here he chairs the board and reads the ruling), as in Parts 1-2. New: **your coach, "Coach Dale"**
(navy cap and top, whistle). Extras: the club, the board panel.
Props: the stream file, the deleted video, the ban letter, the appeal card, the 94, the ruling with the coach's signature, Viktor's text.
Sets: the chess club (Part 2), your room at night, the state board's office (the hearing).

## Script
**Opener** (Teke, its own take, `voice-take-open.mp3`, 32 characters): "You guys chose: send the stream."

**Narrator** (Teke, one take, read exactly, `script.txt`, 944 characters, 175 words):

> So you send the stream to the state chess board. But the next morning, the clip is gone. Deleted, from the club account. And the
> club account is run by your own coach. He tells the board: "No cheating. The kid just choked." So the board bans you, for a false
> report. Six months. And Viktor gets your seat at nationals. But you saved your own copy. So you appeal, and the hearing is Friday,
> the same day as your history final. So every night, you take a picture of your notes, and Unspool turns them into reels and
> quizzes. Friday, you ace the final. Ninety-four. Then at the hearing, you play the clip. The lit phone. The cousin. Every move.
> The board lifts your ban. But then the chair reads one more letter: Viktor keeps his title, because the stream "can't prove who
> sent the moves." And your coach signed it. Then Viktor texts you: "still champ, excuse kid." Do you get his cousin's phone
> records... or beat him at nationals, live on stage?

**Viktor** (Liam, his voice in Part 2, one take, `script-viktor.txt`, 28 characters), after "nationals.": "Enjoy the bench, excuse kid."

**Facts on screen** (history notes, reels and quiz, true): Magna Carta 1215 (King John); the Declaration of Independence adopted
July 4, 1776; the Berlin Wall built 1961, opened November 9, 1989; WWI 1914-1918. The grades, bans and people are story. The only
product claim: you take a picture of your notes and Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence; the anger is the unfairness.

## Voice
ElevenLabs `eleven_v4`, stability 0.5, similarity 0.8, style 0.3 (as the-text-part-5), each take made once by `gen-take.py`
(sends `xi-api-key: placeholder`):
- narrator Teke (`QlCjkPJUp6HlitA0KpSD`) `voice-take.mp3` 56.64 s; opener Teke `voice-take-open.mp3` 2.64 s; Viktor Liam
  (`TX3LPaxmHKxFdv7VOQHJ`) `voice-take-viktor.mp3` 2.48 s.
- **ElevenLabs characters: 1,004** (944 + 32 + 28). No other takes.
- `build-vo.py`: opener first (level-matched), pauses shortened inside silence only, narrator 1.15x with rubberband (pitch kept),
  Viktor at his own speed in a gap after "nationals." Writes `vo.wav` (voice ends 53.74 s) and `web/tl.js`.

## Music and sound
`mix.py`, all synthesised: D minor drone, a quickening heartbeat (silent for the Unspool beat), sub hits on the twists, stamps on the
ban, the shutter, reel swipe and quiz ding, chimes for the 94 and the lifted ban, buzz + ding for the text, a suspense chord under the
poll, a chime on the sign. Nothing plays on "Unspool". −14 LUFS, 4x-oversampled limiter.

## Build
```
D=brand/ads/rage-chess-cheat-part-3
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py
brand/ads/tools/.venv/bin/python $D/mix.py
node brand/ads/tools/render-fresh.mjs $D 4 --gl
bash brand/ads/tools/encode.sh $D rage-chess-cheat-part-3
```

## Checks
CHECKS_HERE
