# The College Fund · Part 2, path B: you tell Grandma (58.6 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`). It follows The College Fund (Part 1,
`brand/ads/shorts/rage-college-fund`, 21 s), which ends on the poll "A: Hide the letter and move out / B: Tell Grandma everything".

**The vote.** The Instagram Part 1 post (https://www.instagram.com/reel/DgwEdevp1Pc/, posted 2026-12-10 02:20 UTC): 21 comments
counted on 2026-12-10:
- **B: 15**
- **A: 1**
- **"both": 1**
- The rest were not votes.

So this is **path B**. The opener is "You guys chose: tell Grandma.", and B ticks on the PREVIOUSLY card.

Built like `the-text-part-5` and `the-text-part-6`: the same pipeline (`gen-take.py`, `build-vo.py`, `mix.py`, `web/`), the same
captions, cards and Unspool beat. The cast and the dinner room come from Part 1 (the shorts engine's `blocky` people and
`dinner` set, loaded into The Text's page kit). It follows STORY-RULES:
- frame 0 shows you and Max together, faces readable, under a compact PREVIOUSLY · THE COLLEGE FUND · PART 1 card in the top third;
- "You guys chose:" then TELL GRANDMA. in red; you walk out in motion from 2.1 s; the account reads $0.00 on "Zero" at 5.1 s;
- the ladder: carry out the choice (the bus to Grandma's) → the empty account → Dad's lie ("She knew") → Max's post and Mom's
  "so proud" → the family laughs at your $5,000 scholarship → Grandma's state exam and the Unspool comeback → you pass and get
  your fund back → Max crashes the car and Dad wants your check ("Family helps family"), Mom nods → Max's taunt text → the poll.

## Characters, props, sets

**Characters** (all invented; looks from Part 1's `story.json`):
- **You:** blue shirt, short dark hair, the narrator's "you".
- **Max:** your older brother. Spiky hair, dark hoodie, his car keys. He spent your college fund on a car in Part 1.
- **Dad:** grey hair, glasses, grey-blue shirt. He approved the withdrawal in Part 1.
- **Mom:** hair in a bun, red top.
- **Grandma:** new in this part. White curly hair, glasses, purple top. The college fund was her birthday money.

**Props:** Max's red car with a "MAX 18" plate; the bank app ($18,400 → $0.00, "approved by: Dad"); Grandma's birthday cards;
Max's post and Mom's comment; your $5,000 scholarship letter; the state exam flyer; your Quadratics notes page; Grandma's check
($18,400.00, "memo: your college fund"); Max's text.

**Sets:** the driveway (the house, the garage, the car; by day, and at night for the crash); Grandma's living room (wallpaper,
sofa, photos, lamp); the dinner room with Part 1's "HAPPY 18TH · MAX 🚗" banner; your room at night; the exam room. Scene signs:
GRANDMA'S, SUNDAY DINNER, SATURDAY · STATE EXAM, THAT NIGHT (the driveway is under the PREVIOUSLY card; the dinner room's banner
is its own sign).

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`):

> You guys chose: tell Grandma.

**Narrator** (Teke, one take, read exactly, `script.txt`, 945 characters, 170 words). Teke also narrated Part 1:

> So you take the bus to Grandma's, and show her the bank app. Zero. She goes quiet. Then: "That was my money. Every birthday
> since you were born." She calls Dad, on speaker. And Dad says: "She knew. She said Max could have it." You never said that.
> Then Max posts the car: "first car, all mine. hard work pays off." Even Mom comments: "so proud." At Sunday dinner, you show
> them your scholarship letter. Five thousand dollars. And everyone laughs. Even Dad. But Grandma slides a paper across the
> table: the state exam, Saturday. Full ride. So every night, you take a picture of your notes, and Unspool turns them into reels
> and quizzes. Saturday, you pass. Grandma cries, and writes you a check: eighteen thousand, four hundred. Your fund, back. That
> night, Max crashes the car. And Dad looks at your check: "Family helps family." Mom nods. Then Max texts you: "thanks for the
> new bumper lol." Do you pay for Max's car... or move in with Grandma?

**Max** (Will, his voice in Part 1, one take, `script-max.txt`, 29 characters), placed after "Five thousand dollars.":

> Five grand? I spent eighteen.

**Continuity:** Part 1: Max spent your $18,400 college fund on a car, the withdrawal was "approved by: Dad", your parents said
you'd get a scholarship, you did, and Dad wanted it for Max's insurance. Here the same car, the same amount and the same banner.

**Poll for Part 3:** "A: pay for Max's car · B: move in with Grandma".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | the driveway: you with your backpack (angry) and Max grinning by his new red car, keys spinning, unblurred; PREVIOUSLY · THE COLLEGE FUND · PART 1 card in the top third, B ticks on "tell" | (0.10) You guys chose: tell Grandma. |
| 2.11 | you walk off down the driveway past Max | (2.17) So you take the bus to Grandma's, |
| 3.85 | Grandma's living room, scene sign GRANDMA'S: the bank app counts down to $0.00 on "Zero", then "Withdrawal −$18,400.00 · to: Max · approved by: Dad" | and show her the bank app. Zero. |
| 5.59 | Grandma goes quiet | She goes quiet. |
| 6.66 | Grandma, angry; you, shocked | Then: "That was my money." |
| 8.19 | sepia, EVERY BIRTHDAY: her cards "HAPPY 1ST / 10TH / 16TH BIRTHDAY! for your college fund ❤️ — Grandma" | Every birthday since you were born. |
| 9.96 | she calls Dad; call chip "📞 Dad · on speaker 🔊" | She calls Dad, on speaker. |
| 11.56 | Dad at home under Max's banner, phone out; Max grinning behind | And Dad says: "She knew. She said Max could have it." |
| 14.34 | close on you; tag LIE. | You never said that. |
| 15.59 | Max's post on the phone ("max_18 · first car, all mine. hard work pays off 💪🚗", a photo of him with the car), then "mom: so proud ❤️❤️" on "so" | Then Max posts the car… Even Mom comments: "so proud." |
| 21.64 | SUNDAY DINNER: the family at the table, you at the end holding your letter | At Sunday dinner, you show them your scholarship letter. |
| 23.96 | Max, smug; the letter card "SCHOLARSHIP · Congratulations! $5,000" | Five thousand dollars. |
| 25.62 | Max spins his keys (MAX label) | Max (25.74): "Five grand? I spent eighteen." |
| 28.77 | Max, Mom and Dad laugh; Grandma doesn't; tag EVEN DAD 😂 | And everyone laughs. Even Dad. |
| 30.76 | Grandma slides the flyer across the table: "STATE SCHOLARSHIP EXAM · SATURDAY · FULL RIDE" (FULL RIDE lights up on "Full") | But Grandma slides a paper across the table… |
| 35.05 | the snap beat at night: viewfinder → shutter on "picture" → upload → reels (QUADRATIC FORMULA, THE DISCRIMINANT) → quiz "Solve: x² − 5x + 6 = 0" → "x = 2 or 3 ✓"; the lime unspool.cc chip and "take a picture → reels + quizzes" above the phone | So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. |
| 39.38 | SATURDAY · STATE EXAM: you, arms up; card "RESULT · PASSED ✓ · FULL RIDE" | Saturday, you pass. |
| 40.70 | Grandma cries and writes the check; "PAY TO: YOU $18,400.00 · memo: your college fund — Grandma" counts up on "eighteen" | Grandma cries, and writes you a check… Your fund, back. |
| 45.20 | THAT NIGHT: the driveway, the car's nose crumpled, smoking, hazards blinking; Max beside it, unhurt, hand on his head | That night, Max crashes the car. |
| 47.08 | Dad looks down at your check on the table; tag “FAMILY HELPS FAMILY.” | And Dad looks at your check: "Family helps family." |
| 49.56 | Mom nods | Mom nods. |
| 50.39 | Max's text: "thanks for the new bumper lol 🚗💥" | Then Max texts you… |
| 53.22 | you at Grandma's with the check, Grandma behind you: A PAY FOR MAX'S CAR, B MOVE IN WITH GRANDMA, COMMENT A OR B 👇 | Do you pay for Max's car... or move in with Grandma? |
| 56.63 | the sign: "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 3 | (none) |

**Facts on screen** (algebra, true): the quadratic formula x = (−b ± √(b² − 4ac)) / 2a; the discriminant b² − 4ac (positive: two
real roots, zero: one, negative: none); x² − 5x + 6 = (x − 2)(x − 3), so x = 2 or 3.

**Story, not claims:** the amounts, the scholarship and the exam are story. The only product claim is that you take a picture
of your notes and Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence: the crash is off screen and Max walks away
fine. The anger is the unfairness.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key, none is stored). Stability 0.5, similarity 0.8, style 0.3.
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 60.72 s as read, `words-take.json`.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.56 s, `words-take-open.json`.
  - **Max:** Will (`bIHbv24MWmeRgasZH58o`), `voice-take-max.mp3`, 2.88 s, `words-take-max.json`.
- **ElevenLabs characters spent: 1,003** (945 + 29 + 29). No other takes were made.
- **`build-vo.py`:** opener take (+1.0 dB to match the story take), a 0.40 s join, then the story take; 23 pauses shortened inside
  silence (−33 dB, 10 ms fades), slightly longer beats kept before the turns; the narrator sped up 1.15x with rubberband (pitch
  kept); a gap after "dollars." for Max's take at its own speed (25.74–28.54 s). Writes `vo.wav` (voice ends 55.73 s) and
  `web/tl.js`.

## Music and sound

`mix.py`, everything synthesised: a D minor drone; a heartbeat at 88 → 100 (zero) → 112 (Dad's answer), silent for the Unspool
beat, 96 after the pass, 120 from the crash, 126 on the choice; sub hits with reverse swells on the twists; footsteps, a falling
tone as the balance drains, a card shuffle, two phone rings, pops for the post and Mom's comment, a sour chord on the laugh, a
paper slide, the shutter on "picture", the quiz ding, chimes for the pass and the check, a crunch and hazard ticks for the crash,
a buzz and ding for Max's text; a held suspense chord under the choice and a chime on the sign. No effect plays over "Unspool",
and the bed dips there. −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-college-fund-part-2
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 4 --gl       # frames/ (1759; empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-college-fund-part-2
```

## Checks

On the final file `brand/social/unspool-ad-rage-college-fund-part-2.mp4`:
- **File:** 58.63 s, 720x1280, 30 fps (1759 frames), H.264 + AAC, 8,183,773 bytes. Full-frame copy 9,476,883 bytes.
- **Loudness:** −14.1 LUFS integrated, peak −3.0 dBFS, LRA 1.7 LU (ffmpeg ebur128 on the mp4).
- **Frames looked at:** 0, 1.0, 1.6, 2.4, 3.4, 5.2, then every 5 s to 50, 37.5, 52, 54, 56, 58.3. Frame 0 has both faces
  readable under the card; TELL GRANDMA. is red as B ticks; the bank app hits $0.00 on "Zero"; the snap beat shows the chip and
  the line; the poll and the sign are clean; nothing clipped. Compared with The Text Part 5's frame 0 and 2.5 s: the same card,
  captions and pacing, over an unblurred first frame as STORY-RULES asks. Before the render every shot was previewed and the
  cameras were pulled back (the first pass was too tight on faces), the car turned nose-on for the crash, and the letter given a
  plain back so it doesn't read mirrored.
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): "You guys chose tell grandma. So you take the bus to
  grandma's and show her the bank app, zero. … So every night, you take a picture of your notes and Unspool turns them into reels
  and quizzes. … Do you pay for Max's car or move in with grandma?" It opens with "you guys chose" and says the snap line.
