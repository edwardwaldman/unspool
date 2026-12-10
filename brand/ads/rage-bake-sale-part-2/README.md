# The Bake Sale · Part 2, path "both": you ask to check Harper's bag AND show your baking videos (53.3 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`). It follows The Bake Sale (Part 1,
`brand/ads/shorts/rage-bake-sale`), which ends on the poll "A: Ask to check Harper's bag / B: Show the baking videos she filmed".

**The vote.** The Instagram Part 1 post (https://www.instagram.com/reel/DgwaMUyuEgE/, Ayrshare id `dTb0nat42A20kfoDnSvK`),
comments read on 2026-12-10 (last at 15:00 UTC) with the read-only Ayrshare call (`GET /api/comments/<id>`):
- **"both": 1** ("Both.")
- **A: 0**
- **B: 0**
- Our own pinned poll comment is not counted. That is the only vote, so this is the **"do both"** path. The opener is "You guys
  chose: do both.", and both options tick on the PREVIOUSLY card. A thin vote (one comment); the story carries out both options.

Built like `the-text-part-5`, `the-text-part-6` and `rage-college-fund-part-2`: the same pipeline (`gen-take.py`, `build-vo.py`,
`mix.py`, `web/`), the same captions, cards and Unspool beat. Part 1 was told about Nia; Part 2 is told to her as "you", per
STORY-RULES. It follows STORY-RULES:
- frame 0 shows you and Harper at the bake sale table under her banner, both faces readable (Mr. Kent at the edge of frame),
  under a compact PREVIOUSLY ·
  THE BAKE SALE · PART 1 card in the top third;
- "You guys chose:" then DO BOTH. in red; you point Mr. Kent to Harper's bag from 2.0 s; "But it's empty" lands at
  4.4 s;
- the ladder: carry out the choice (her bag, then your videos) → the bag is empty, he barely looks at your videos → Harper sends
  him to your locker and the cash box is in it → she planted it, the cafeteria saw, she posts "found the thief" → Mr. Kent's chem
  test and the Unspool comeback (100) → you're back on the trip, but Mr. Kent gives Harper Student of the Month for finding the
  money and even your lab partner claps → Harper's taunt text → the poll.

## Characters, props, sets

**Characters** (all invented; looks from Part 1's `story.json`):
- **You (Nia in Part 1):** black hair in a bun, pink top, white apron. The narrator's "you". You baked the two hundred cupcakes.
- **Harper:** long blonde hair, headband, teal top. She put her name on your bake sale and said you took the trip money.
- **Mr. Kent:** the teacher. Brown hair, glasses, blue-grey cardigan.
- Students in the cafeteria and on the bus (one is your lab partner).

**Props:** the bake sale table and cupcakes; Harper's bag; your baking video (the kitchen at 3:02 AM, two hundred cupcakes);
your locker (NIA) and the TRIP $ cash box in it; Harper's post "found the thief" with its likes; Mr. Kent's card (OFF THE TRIP ·
unless you ace FRIDAY · CHEM TEST); your Moles notes page; the test (100); the Student of the Month award; Harper's text.

**Sets:** the cafeteria with the banner "BAKE SALE BY HARPER 🧁 · ALL MONEY → CLASS TRIP" (Part 1's set); the hallway with your
locker; the kitchen at night (in your video); your room at night; the classroom (FRIDAY · CHEM TEST); the trip bus. Scene tags:
EMPTY., HALLWAY, YOUR LOCKER., THIS MORNING, FRIDAY · CHEM TEST, THE TRIP BUS 🚌, EVEN YOUR LAB PARTNER.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`):

> You guys chose: do both.

**Narrator** (Teke, one take, read exactly, `script.txt`, 850 characters, 154 words):

> So you ask Mr. Kent to check Harper's bag. But it's empty. So you show him your baking videos. Three a.m., two hundred cupcakes.
> He barely looks: "Anyone can film cupcakes." Then Harper says: "Check her locker." And there it is. The cash box. In your
> locker. She planted it. The whole cafeteria saw it. Harper posts: "found the thief." Two hundred likes. And Mr. Kent says:
> "You're off the trip. Unless you ace Friday's chem test." So every night, you take a picture of your notes, and Unspool turns
> them into reels and quizzes. Friday, you get a hundred. You're back on the trip. But on the bus, Mr. Kent gives Harper an award:
> "Student of the Month. For finding the trip money." Everyone claps. Even your lab partner. Then Harper texts you: "thanks for
> the cupcakes. and the award." Do you ask for the hallway camera... or expose Harper on the bus?

**Harper** (Laura, one take, `script-harper.txt`, 37 characters), placed after "In your locker.":

> Wow. Guess your videos were fake too.

**Continuity:** Part 1: Nia baked two hundred cupcakes and was up till three baking; Harper put her name on the sign, Mr. Kent
thanked Harper in front of everyone, then the trip money went missing and Harper said Nia took it. Here it is the same bake sale,
the same three people and the same numbers (two hundred cupcakes, three a.m.); chemistry stays the study subject.

**Poll for Part 3:** "A: ask for the hallway camera · B: expose Harper on the bus".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | the cafeteria: you and Harper at the bake sale table under her banner (Mr. Kent at the edge), unblurred; PREVIOUSLY · THE BAKE SALE · PART 1 card in the top third, A and B tick on "do" / "both" | (0.10) You guys chose: do both. |
| 1.95 | you point Mr. Kent to Harper's bag | So you ask Mr. Kent to check Harper's bag. |
| 4.33 | Mr. Kent looks into the open bag; tag EMPTY. | (4.39) But it's empty. |
| 5.30 | the phone: your video, the kitchen at 3:02 AM, the cupcake counter ticking to 200 | So you show him your baking videos… |
| 9.33 | Mr. Kent waves it off, Harper smirks | He barely looks: "Anyone can film cupcakes." |
| 12.03 | the hallway, Harper points at your locker; tag HALLWAY | Then Harper says: "Check her locker." |
| 13.91 | your locker swings open: the TRIP $ cash box; tag YOUR LOCKER. | And there it is. The cash box. In your locker. |
| 17.01 | Harper close, HARPER label | Harper (17.13): "Wow. Guess your videos were fake too." |
| 20.42 | sepia, THIS MORNING: Harper slips the cash box into your locker | She planted it. |
| 21.31 | the cafeteria stares at you | The whole cafeteria saw it. |
| 22.83 | Harper's post: "found the thief", 200 likes | Harper posts… Two hundred likes. |
| 25.91 | Mr. Kent's verdict; card OFF THE TRIP · FRIDAY · CHEM TEST | And Mr. Kent says… |
| 29.90 | the snap beat at night: viewfinder → shutter on "picture" → upload → reels (THE MOLE, MOLAR MASS, BALANCING) → quiz "Molar mass of H₂O?" 18 g/mol ✓; the lime unspool.cc chip and "take a picture → reels + quizzes" above the phone | So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. |
| 34.44 | FRIDAY · CHEM TEST: you get a 100; BACK ON THE TRIP. | Friday, you get a hundred. You're back on the trip. |
| 36.76 | the trip bus: Mr. Kent hands Harper the Student of the Month award; tag THE TRIP BUS 🚌 | But on the bus, Mr. Kent gives Harper an award… |
| 41.36 | everyone claps; tag EVEN YOUR LAB PARTNER. | Everyone claps. Even your lab partner. |
| 43.62 | Harper's text: "thanks for the cupcakes 🧁", "and the award 🏆😘" | Then Harper texts you… |
| 46.68 | you in your seat on the bus: A ASK FOR THE HALLWAY CAMERA, B EXPOSE HARPER ON THE BUS, COMMENT A OR B 👇 | Do you ask for the hallway camera... or expose Harper on the bus? |
| 51.26 | the sign in the cafeteria: "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 3 | (none) |

**Facts on screen** (chemistry, true): one mole is 6.022 × 10²³ particles (Avogadro's number); the molar mass of H₂O is 18 g/mol
(two hydrogens at 1 each plus oxygen at 16); 2H₂ + O₂ → 2H₂O has the same atoms on both sides.

**Story, not claims:** the grades, the trip and the award are story. The only product claim is that you take a picture of your
notes and Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence or threats. The anger is the unfairness.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key, none is stored). Stability 0.5, similarity 0.8, style 0.3, as The Text Part 5.
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 53.63 s as read, `words-take.json`. Part 1 was narrated by
    Jessica; the Part 2s are told as "you" by the series narrator, Teke, as the brief and The Text Part 5 do.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.27 s, `words-take-open.json`.
  - **Harper:** Laura (`FGY2WhTYpPnrIDTdsKH5`), `voice-take-harper.mp3`, 3.08 s, `words-take-harper.json`.
- **ElevenLabs characters spent: 911** (850 + 24 + 37). No other takes were made.
- **`build-vo.py`:** opener take, a short join, then the story take; 21 pauses shortened inside silence (−33 dB, 10 ms fades),
  slightly longer beats kept before the turns; the narrator sped up 1.15x with rubberband (pitch kept); a gap after "locker." for
  Harper's take at its own speed (17.13–20.17 s). Writes `vo.wav` (voice ends 50.36 s) and `web/tl.js`.

## Music and sound

`mix.py`, everything synthesised (the mix of the-text-part-5/6, re-timed to this take): a D minor drone and a low heartbeat
that quickens as Harper turns it around, silent for the Unspool beat, fastest from the award; a zip for the bag, a hollow "empty"
tone, a phone pop and a ticking counter for your video, a dismissive sour chord, a locker clank as the door swings open on the cash
box, a sepia shimmer for the flashback, a crowd murmur, pops for the post and its likes, sub hits with reverse swells on each twist,
the shutter on "picture", a reel swipe and the quiz "correct" ding, a brighter lift after "Unspool", chimes for the 100, a bus engine
hum, a fanfare turned sour for the award, claps, a buzz and ding for her text; a held suspense chord under the choice and a chime on
the sign. No effect plays over "Unspool", and the bed dips there. No outside audio, no trend sound. −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-bake-sale-part-2
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 4 --gl       # frames/ (empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-bake-sale-part-2
```

## Checks

- **`ffprobe`:** H.264 720x1280, 30 fps, AAC 44.1 kHz, 53.27 s, 6.85 MB (`brand/social/unspool-ad-rage-bake-sale-part-2.mp4`; the
  full-frame copy is in `brand/social/full-frame/`).
- **Loudness (ebur128):** −14.1 LUFS integrated, LRA 1.7 LU, true peak −3.2 dBFS (no clipping).
- **Frames** at 0.0, 0.5, 1, 1.75, 2, 3 s, every 5 s and the poll (49 s), set beside The Text Part 5's: frame 0 has the compact
  PREVIOUSLY card in the top third with your and Harper's faces readable under it; A and B are both ticked at 1.75 s; you point
  at her bag at 3 s; EMPTY. over the open bag at 5 s; the unspool.cc lime chip and "take a picture → reels + quizzes" sit above the
  phone through the snap beat; the A/B poll is on screen at 49 s; the sign and FOLLOW FOR PART 3 at the end.
- **Timing:** "You guys chose" at 0.10 s; the ask in motion from 1.95 s; "But it's empty" at 4.39 s.
- **ElevenLabs scribe_v1** transcript of the final mp4 (2026-12-10T15:00:40+00:00, `scribe.json`), says_snap_line **true**:

  > You guys chose do both. So you ask Mr. Kent to check Harper's bag, but it's empty. So you show him your baking videos. 3:00 a.m., 200 cupcakes. He barely looks. Anyone can film cupcakes. Then Harper says, "Check her locker." And there it is, the cash box in your locker. Wow. Guess your videos were fake too. She planted it. The whole cafeteria saw it. Harper posts, "Found the thief." 200 likes. And Mr. Kent says, "You're off the trip unless you ace Friday's chem test." So every night, you take a picture of your notes and Unspool turns them into reels and quizzes. Friday, you get 100. You're back on the trip. But on the bus, Mr. Kent gives Harper an award, Student of the Month for finding the trip money. Everyone claps, even your lab partner. Then Harper texts you, "Thanks for the cupcakes and the award." Do you ask for the hallway camera or expose Harper on the bus? [music]
