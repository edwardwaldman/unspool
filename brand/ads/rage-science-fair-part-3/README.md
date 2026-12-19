# The Science Fair · Part 3: you do both (52.1 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`, including "More anger"). It follows The Science Fair ·
Part 2 (`brand/ads/rage-science-fair-part-2`), which ends on the poll "A: quit the team · B: show the judges your photos".

**The vote.** The Instagram Part 2 post (https://www.instagram.com/reel/DgxiVS5B150/, posted 2026-12-10 16:00 UTC), counted on
2026-12-11 with the read-only Ayrshare call (`GET /api/comments/CAPDXeaf14N5njeih0W3`), our own pinned comment and our replies left out:
- **both: 1** ("C both", 2 likes; the same account replied "i commented first so pls?" when we asked A or B)
- **B: 1** ("B")
- **A: 0**

A tie between "both" and B. Doing both also carries out B (show the judges your photos), and the "both" voter argued for it twice,
so this is **both**: you show the judges your photos AND quit the team. The opener is "You guys chose: do both.", and A and B both
tick on the PREVIOUSLY · THE SCIENCE FAIR · PART 2 card.

Built with the same pipeline, look and pacing as `the-text-part-5` and `rage-science-fair-part-2`. Angrier than Part 2, per "More
anger": the betrayer is now your best friend Maya too (she says you copied him and becomes his partner), every adult sides with
Tyler (the judge: "Photos can be faked"; the principal: detention for "false accusations"; the science teacher keeps him for state
over your 100), Tyler gloats on stage and by text. Revenge-only poll.

## Characters, props, sets

**Characters** (all invented; looks from Parts 1-2):
- **You (Priya):** long black hair, glasses, green top.
- **Tyler:** your lab partner. Blond spiky hair, navy blazer, the trophy.
- **Maya:** your best friend. Dark ponytail, yellow top.
- **The judge:** white hair, glasses, suit, badge.
- **The science teacher (new):** brown bun, glasses, purple cardigan. **The principal (new):** grey hair, dark suit.
- The gym audience (generic extras).

**Props:** your phone and the three dated photos of your notes; Tyler's trophy; your chemistry notes (noble gases); the chemistry
final 100/100; Tyler's text.

**Sets:** the science-fair stage (Part 2's, its banner left blank on frame 0); the hallway (SCIENCE TEAM · TYLER & MAYA, STATE
FINALS · TYLER & MAYA); the principal's office (screen blank); the chemistry classroom (CHEMISTRY FINAL · TOP SCORE → STATE); your
room at night.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`, `script-open.txt`, 24 characters):

> You guys chose: do both.

**Narrator** (Teke, one take, read exactly, `script.txt`, 812 characters, 150 words):

> You show the judges your photos. But the judge barely looks: "Photos can be faked." Then Maya, your best friend, walks up next to Tyler. And says she saw you copy him. So you quit the team. And the school gives Tyler a new partner: Maya. Your project, your spot at state, your best friend. All his. And the principal gives you a week of detention, for "false accusations." Then the science teacher says: the state spot goes to the top score on the chemistry final. So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. Friday, you score a hundred. Tyler gets a fifty-eight. But the teacher keeps Tyler anyway: "He has a team. You quit." Then Tyler texts you: "state looks fun. wish you were here lol." Do you crash state with your photos... or make Maya tell the truth?

**Tyler** (Liam, his voice in Parts 1-2, one take, `script-tyler.txt`, 54 characters), placed after "...saw you copy him.":

> See? Even her best friend says it. I did all the work.

**Poll for Part 4:** "A: crash state with your photos · B: make Maya tell the truth" (both payback).

## Shot list (start times)

| t (s) | shot |
|---|---|
| 0.00 | the stage: Tyler (trophy, smug) and you (phone); PREVIOUSLY · THE SCIENCE FAIR · PART 2 card; A and B tick on "do both" |
| 1.90 | you walk to the judge, phone up; your three dated note photos pop up |
| 3.57 | the judge barely looks; “PHOTOS CAN BE FAKED.” |
| 6.46 | Maya walks up next to Tyler; MAYA · YOUR BEST FRIEND |
| 9.31 | Maya points at you: “SHE COPIED HIM.” |
| ~10.9 | Tyler's line (TYLER label), trophy up |
| 15.65 | you quit: walking out down the hallway; YOU QUIT THE TEAM |
| 16.91 | Tyler and Maya high-five; NEW PARTNER: MAYA 🤝; ❌ YOUR PROJECT / ❌ YOUR SPOT AT STATE / ❌ YOUR BEST FRIEND → ALL TYLER'S |
| 23.06 | the principal's office: DETENTION · 1 WEEK, FOR “FALSE ACCUSATIONS”; Tyler grinning in the corner |
| 26.92 | the chemistry class: the teacher; CHEMISTRY FINAL · TOP SCORE → STATE |
| 31.25 | the snap beat: camera on your chemistry notes → shutter on "picture" → upload → reels (noble gases, valence electrons, groups) → quiz "Why are noble gases so stable?" → Full outer shell ✓; unspool.cc lime chip and "take a picture → reels + quizzes" |
| 35.96 | CHEMISTRY FINAL 100/100; TYLER: 58 / 100 |
| 39.17 | the hallway: the teacher with Tyler and Maya; STATE: TYLER (AGAIN), “HE HAS A TEAM. YOU QUIT.” |
| 42.47 | Tyler's text: "state looks fun. wish you were here lol 😂✌️" |
| 45.99 | the poll: A CRASH STATE WITH YOUR PHOTOS, B MAKE MAYA TELL THE TRUTH, COMMENT A OR B 👇 |
| 50.1 | the sign "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 4 |

**Facts on screen** (chemistry, true, as in Part 2): noble gases (group 18) have a full outer shell and barely react; valence
electrons are the outer-shell electrons; columns are groups, rows are periods.

**Story, not claims:** the photos, scores and spots are story. The only product claim is that you take a picture of your notes and
Unspool turns them into reels and quizzes. **Teen-safe:** invented characters only, no swearing, nothing sexual, no violence.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`). Stability 0.5,
  similarity 0.8, style 0.3 (the same settings as `the-text-part-5/gen-take.py`).
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 50.56 s as read.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.40 s.
  - **Tyler:** Liam (`TX3LPaxmHKxFdv7VOQHJ`), `voice-take-tyler.mp3`, 4.24 s.
- **ElevenLabs characters spent: 890** (812 + 24 + 54). No other takes were made.
- **`build-vo.py`:** opener, 0.30 s join, the story take; pauses shortened inside silence; narrator 1.15x with rubberband (pitch
  kept); a gap after "him." for Tyler's take at its own speed. Writes `vo.wav` and `web/tl.js`.

## Music and sound

`mix.py`, all synthesised: D minor drone and heartbeat (90 → 104 → 114, silent for the Unspool beat, 96, 122, 128 on the choice),
sub hits on the twists, a pop for the photos and a sour chord for "faked", Maya's footsteps and the room murmuring, the high-five and
three crosses, a desk slam for detention, the shutter and quiz ding, chimes for the 100, sour chords for the 58 and "anyway", the text
buzz, the held choice chord and the end chime. No effect over "Unspool". −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-science-fair-part-3
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 4 --gl       # frames/
bash brand/ads/tools/encode.sh $D rage-science-fair-part-3
```

## Checks

On `brand/social/unspool-ad-rage-science-fair-part-3.mp4`:
- **File:** 52.10 s, 720x1280, 30 fps (1563 frames), H.264 + AAC, 7,348,927 bytes.
- **Loudness:** −14.1 LUFS integrated, true peak −3.0 dBFS (no clipping).
- **Frames looked at:** 0.0, 0.5, 1, 2, 3, then every 5 s, and the poll, next to The Text Part 5. Frame 0 has the compact card in the
  top third with Tyler's and your faces readable below it (banner blank); you are walking to the judge from 1.9 s; "But the judge"
  at 3.6 s. Known soft spot: in the "says she saw you copy him" shot Tyler's head sits beside Maya's, both faces readable.
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): opens "You guys chose do both." and says the snap line:
  "So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes." (says_snap_line: true).
