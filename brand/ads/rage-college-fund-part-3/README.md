# The College Fund · Part 3, path B: you move in with Grandma (55.3 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`, including "More anger"). It follows The College Fund ·
Part 2 (`brand/ads/rage-college-fund-part-2`), which ends on the poll "A: pay for Max's car · B: move in with Grandma".

**The vote.** The Instagram Part 2 post (https://www.instagram.com/reel/DgxpTV7ueiT/, Ayrshare id `E54wvuYuvUO356VkMbkm`),
comments read on 2026-12-11 with the read-only Ayrshare call (`GET /api/comments/<id>`): 21 top-level comments + 5 replies.
- **B (move in with Grandma): 20** — 19 top-level ("B" x8, "BBBB…", "b", "Move in" x2, "Move in with grandma" x2, "MOVE IN WITH
  GRANDMA", "I rather move in with grandma", "Move in with grandma fuck max", "Move in to granny", "move in with gma", "Grandma 🥺🥺")
  plus one reply to our pinned comment ("B screw that family").
- **A (pay for Max's car): 0**
- **"both": 0**
- Not counted: our own pinned poll comment; a reply that repeats its parent word for word ("I rather move in with grandma"); "caps
  lock says it all" and "grandma deserves this 🥺" (replies, agreeing but not votes); "jest kill max" and "Hey ure copying that
  other dude" (not votes).

So this is **path B**. The opener is "You guys chose: move in with Grandma.", and B ticks on the PREVIOUSLY card.

Part 2 had 9.1 comments per 1,000 views and the comments want Max punished, so this part pushes the "More anger" points: the
parents side with Max at every step (Dad cuts you off and buys Max a second car with "you earned it son"; Dad tells the scholarship
office you ran away; Dad brings a lawyer for Grandma's check and Mom signs it over), Max gloats twice ("Bye! I call your room.",
"enjoy grandma's couch lol"), one more injustice right after you win (the check), and a revenge-only poll.

Built like `the-text-part-5`, `the-text-part-6` and `rage-college-fund-part-2`: the same pipeline (`gen-take.py`, `build-vo.py`,
`mix.py`, `web/`), cast, sets, captions, cards and Unspool beat.
- frame 0 shows you (with your bag, angry) and Max grinning by his car, faces readable, under a compact PREVIOUSLY · THE COLLEGE
  FUND · PART 2 card in the top third;
- "You guys chose:" then MOVE IN WITH GRANDMA.; you walk off with your bag from 2.5 s; "But Dad blocks the door" at 5.3 s;
- the ladder: carry out the choice (you leave) → Dad: "Leave, and you're cut off.", Mom says nothing, Max: "Bye! I call your
  room." → Max posts car #2, "dad: you earned it son" → Dad told the scholarship office you ran away: your full ride FROZEN → you
  and Grandma bring proof, a retest Friday → Unspool (step 5) → 98%, full ride back → that night Dad shows up at Grandma's with a
  lawyer for your check ("You're a minor. That money is mine."), Mom signs the transfer → Max's text → the poll.

## Characters, props, sets

**Characters** (all invented; the same looks as Parts 1-2): **you** (blue shirt), **Max** (spiky hair, dark hoodie), **Dad** (grey
hair, glasses), **Mom** (bun, red top), **Grandma** (white curly hair, glasses, purple top); new: **the lawyer** (dark suit,
glasses, an envelope).

**Props:** your bag; Max's red car; Max's post "car #2 🚗🚗 upgrade, thanks dad 😎" with Dad's comment "you earned it son 💪";
the call chip "📞 Scholarship Office"; YOUR FULL RIDE · FROZEN ❄️ (reason: "student ran away", reported by: Dad); the PROOF cards
(bank app −$18,400, approved by: Dad, max_18: car #2); RETEST · FRIDAY; your Quadratics notes; RETEST SCORE 98% · FULL RIDE
RESTORED; Grandma's check (from Part 2); TRANSFER OF FUNDS $18,400 → DAD, signed: Mom; Max's texts.

**Sets:** the driveway (Part 2), Grandma's living room, the dinner room with the "HAPPY 18TH · MAX 🚗" banner (Mom), the
classroom (SCHOLARSHIP OFFICE / RETEST board), your room at night.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`, `script-open.txt`):

> You guys chose: move in with Grandma.

**Narrator** (Teke, one take, read exactly, `script.txt`, 912 characters, 170 words):

> So you pack one bag and walk out, past Max. But Dad blocks the door: "Leave, and you're cut off." Mom says nothing. At Grandma's, you finally sleep. Then Max posts a new car: "upgrade, thanks dad." Dad bought him another one, the same week he cut you off. Then the scholarship office calls. Dad told them you ran away, and they froze your full ride. So you and Grandma bring them proof: the bank app, Dad's name on the withdrawal, Max's posts. They give you a retest, Friday. So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. Friday, you score even higher. Your full ride, back. But that night, Dad shows up at Grandma's with a lawyer. He wants your check. "You're a minor. That money is mine." And Mom signs the papers. She won't even look at you. Then Max texts you: "enjoy grandma's couch lol." Do you report Dad to the bank... or expose Max at Christmas dinner?

**Max** (Will, his voice in Parts 1-2, one take, `script-max.txt`, 22 characters), placed after "Mom says nothing.":

> Bye! I call your room.

**Poll for Part 4:** "A: report Dad to the bank · B: expose Max at Christmas dinner" (both are payback).

**Facts on screen** (algebra, true, from Part 2): the quadratic formula, the discriminant, x² − 5x + 6 = (x − 2)(x − 3).
**Story, not claims:** the amounts, the scholarship and the retest are story. The only product claim: you take a picture of your
notes and Unspool turns them into reels and quizzes. **Teen-safe:** invented characters, no swearing, nothing sexual, no violence.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key). Stability 0.5, similarity 0.8, style 0.3 (as the-text-part-5).
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 57.36 s as read.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.88 s.
  - **Max:** Will (`bIHbv24MWmeRgasZH58o`), `voice-take-max.mp3`, 2.08 s.
- **ElevenLabs characters spent: 971** (912 + 37 + 22). No other takes were made.
- **`build-vo.py`:** opener, a short join, then the story take; 27 pauses shortened inside silence; the narrator 1.15x with
  rubberband (pitch kept); a gap after "nothing." for Max's take at its own speed (9.40–11.48 s). Voice ends 52.39 s.

## Music and sound

`mix.py`, all synthesised (no outside audio): the D minor drone and heartbeat (88 → 104 → 112, silent for the Unspool beat, 96
after the score, 120 from the lawyer, 126 on the choice), sub hits on the twists, footsteps, a slam on CUT OFF., pops for the post
and Dad's comment, two rings for the office call, a sour chord on FROZEN, pops for the proof cards, the shutter on "picture", the
quiz ding, chimes for the score, a knock at Grandma's door, a sour chord on "mine", the pen, the text buzz, the suspense chord on
the choice and a chime on the sign. Nothing plays over "Unspool". −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-college-fund-part-3
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl       # frames/ (empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-college-fund-part-3
```

## Checks

On the final file `brand/social/unspool-ad-rage-college-fund-part-3.mp4`:
- **File:** 55.30 s, 720x1280, 30 fps (1659 frames), H.264 + AAC, 7,155,628 bytes.
- **Loudness:** −14.1 LUFS integrated, true peak −3.2 dBFS (ffmpeg ebur128 on the mp4): no clipping.
- **Frames looked at:** 0, 0.5, 1, 2, 3, then every 5 s, 52 and 54.5 (the poll), next to The Text Part 5's frame 0. Frame 0 has
  you and Max with readable faces under the compact PREVIOUSLY card in the top third; B ticks on "move"; the snap beat shows the
  lime unspool.cc chip and "take a picture → reels + quizzes"; the poll and the sign are clean. Before the render every shot was
  previewed and fixed (Dad's door shot re-angled so he isn't hidden behind you, Max's wave moved off his face, the phone taken out
  of the office-call shot, Mom turned to face the camera as she signs, the lawyer brought into frame). Known small thing: on the
  PROOF shot the SCHOLARSHIP OFFICE board is partly behind your heads.
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): "You guys chose move in with grandma. So you pack one bag
  and walk out, past Max, but Dad blocks the door. … So every night, you take a picture of your notes, and Unspool turns them into
  reels and quizzes. … Do you report Dad to the bank or expose Max at Christmas dinner?" It opens with "you guys chose" and says the
  snap line.
