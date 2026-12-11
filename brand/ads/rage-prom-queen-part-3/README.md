# Prom Queen · Part 3: you do both (53.0 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`, including "More anger"). It follows Prom Queen · Part 2
(`brand/ads/rage-prom-queen-part-2`), which ends on the poll "A: post the real count online · B: take it to the school board".

**The vote.** The Instagram Part 2 post (https://www.instagram.com/reel/Dgx-Ae_t8Kw/, posted 2026-12-10 20:00 UTC), counted on
2026-12-11 with the read-only Ayrshare call (`GET /api/comments/I0lvhEwqnnUwU6XUBYhi`), our own pinned "most votes picks the next
part" comment and our replies left out, one vote per account (7 accounts):
- **both: 4** ("Both" x4)
- **A: 3** ("a", "A", "Post the real count")
- **B: 0**

"Both" wins, so you do both: you post the real count online AND take it to the school board. The opener is "You guys chose: do
both.", and both A and B tick on the PREVIOUSLY · PROM QUEEN · PART 2 card.

Built with the same pipeline, look and pacing as `the-text-part-5` and `rage-prom-queen-part-2` (`gen-take.py`, `build-vo.py`,
`mix.py`, `web/`). Angrier than Part 2, per "More anger": your best friend gets your post removed, the adults side with her (her mom
runs the school board, the principal says you made it up), she gloats into the room, you get detention while she gets the crown back,
and after your 100 her mom gives her the prom vote anyway AND Student of the Year. Revenge-only poll.

## Characters, props, sets

**Characters** (all invented; looks from Parts 1-2):
- **You:** long dark hair, purple top (purple gown in the end card's prom set).
- **Brielle:** your best friend. Blonde ponytail, pink top, the crown.
- **Brielle's mom (new):** the school board president. Blonde bun, raspberry blazer.
- **The principal:** grey hair, glasses, dark suit (as in Part 2). Board members and the assembly are generic extras.

**Props:** your post "THE REAL PROM COUNT · YOU: 212 · BRIELLE: 41" and its removal notice ("Reported as false information",
"reported by: brielle 👑"); the 212-41 paper; your civics notes (voting); the civics final 100/100; the PROM VOTE paper; the
Student of the Year trophy; Brielle's text.

**Sets:** your room at night; the school board meeting (the office set, its screen left blank); the classroom (DETENTION · 1 WEEK,
CIVICS FINAL · TOP SCORE RUNS PROM VOTE); the assembly stage (SPRING ASSEMBLY); the hallway (PROM COMMITTEE · CHAIR: BRIELLE 👑,
STUDENT OF THE YEAR · BRIELLE 👑); the prom set for the end card.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`, `script-open.txt`, 24 characters):

> You guys chose: do both.

**Narrator** (Teke, one take, read exactly, `script.txt`, 886 characters, 165 words):

> So you do both. You post the real count online. Two hundred twelve to forty-one. But by morning, it's gone. Reported as fake, by Brielle. So you take it to the school board. And the board president is Brielle's mom. She doesn't even look at the count. The principal says you made it up. Then Brielle stands up and smiles. So the board gives you a week of detention, for lying. And Brielle gets her crown back on stage. In detention, there's one thing to study: the civics final. The top score runs next year's prom vote. So you take a picture of your notes, and Unspool turns them into reels and quizzes. Friday, you score a hundred. The top score in the school. But Brielle's mom gives the prom vote to Brielle anyway. And names her Student of the Year. Then Brielle texts you: "detention looks good on you bestie." Do you find the real ballots... or expose her at Student of the Year?

The take's first sentence "So you do both." is cut out between sentences in `build-vo.py` (the opener already says it), so the
reel goes straight from the opener to "You post the real count online."

**Brielle** (Laura, one take, `script-brielle.txt`, 64 characters), placed after "...stands up and smiles.":

> She photoshopped it. She's been jealous of me since fifth grade.

**Poll for Part 4:** "A: find the real ballots · B: expose her at Student of the Year" (both payback).

## Shot list (start times)

| t (s) | shot |
|---|---|
| 0.00 | hallway: Brielle (crown, smug) and you (angry, phone); PREVIOUSLY · PROM QUEEN · PART 2 card in the top third; A and B tick on "do both" |
| 2.13 | your room: you post the real count; the post pops up, likes climbing |
| 5.25 | "But by morning, it's gone": Post removed · Reported as false information → "reported by: brielle 👑" |
| 8.78 | SCHOOL BOARD: you walk in with the 212-41 paper; the board at the table |
| 10.38 | Brielle's mom, tag BOARD PRESIDENT · BRIELLE'S MOM |
| 12.33 | she looks at her phone, not the count |
| 13.80 | the principal points: “SHE MADE IT UP.” |
| 15.49 | Brielle stands up, smiling |
| ~17.1 | Brielle's line (BRIELLE label) |
| 22.29 | DETENTION · 1 WEEK, FOR “LYING” |
| 25.03 | the assembly: her mom puts the crown back on her; 👑 CROWN: BRIELLE (AGAIN) |
| 27.22 | detention: the civics final; TOP SCORE RUNS PROM VOTE |
| 32.31 | the snap beat: camera on your civics notes → shutter on "picture" → upload → reels (1971 26th Amendment, 1920 19th Amendment, 538 electoral votes) → quiz "Which amendment set the voting age at 18?" → 26th ✓; unspool.cc lime chip and "take a picture → reels + quizzes" |
| 36.33 | CIVICS FINAL 100/100, TOP SCORE IN SCHOOL 🏆; Brielle shocked |
| 39.43 | the hallway: her mom hands Brielle the PROM VOTE; PROM VOTE → BRIELLE 👑 |
| 41.96 | STUDENT OF THE YEAR: Brielle with the trophy, her mom clapping |
| 43.81 | Brielle's text: "detention looks good on you bestie 😘👑" |
| 46.64 | the poll: A FIND THE REAL BALLOTS, B EXPOSE HER AT STUDENT OF THE YEAR, COMMENT A OR B 👇 |
| 51.13 | the sign "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 4 |

**Facts on screen** (civics, true): the 19th Amendment (1920) gave women the vote; the 26th Amendment (1971) set the voting age at
18; the Electoral College has 538 votes and 270 wins the presidency. The quiz: "Which amendment set the voting age at 18?" → 26th.

**Story, not claims:** the votes, likes and grades are story. The only product claim is that you take a picture of your notes and
Unspool turns them into reels and quizzes. **Teen-safe:** invented characters only, no swearing, nothing sexual, no violence.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key). Stability 0.5, similarity 0.8, style 0.3 (the same settings as `the-text-part-5/gen-take.py`).
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 52.64 s as read.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.40 s.
  - **Brielle:** Laura (`FGY2WhTYpPnrIDTdsKH5`), `voice-take-brielle.mp3`, 4.24 s.
- **ElevenLabs characters spent: 974** (886 + 24 + 64). No other takes were made.
- **`build-vo.py`:** opener, 0.30 s join, the story take from "You post" (first sentence cut between sentences); pauses shortened
  inside silence; narrator 1.15x with rubberband (pitch kept); a gap after "smiles." for Brielle's take at its own speed. Writes
  `vo.wav` (voice ends 50.32 s) and `web/tl.js`.

## Music and sound

`mix.py`, all synthesised: D minor drone and heartbeat (92 → 106 → 116, silent for the Unspool beat, 96, 122, 128 on the choice), sub
hits on the twists, post/like pops, a cut on "removed", sour chords on "fake" and "made it up", a gavel for detention, the assembly
cheering, the shutter and quiz ding, chimes for the 100, sour chords for "anyway" and Student of the Year, the text buzz, the held
choice chord and the end chime. No effect over "Unspool". −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-prom-queen-part-3
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 4 --gl       # frames/ (1591)
bash brand/ads/tools/encode.sh $D rage-prom-queen-part-3
```

## Checks

On `brand/social/unspool-ad-rage-prom-queen-part-3.mp4`:
- **File:** 53.03 s, 720x1280, 30 fps (1591 frames), H.264 + AAC, 6,901,402 bytes.
- **Loudness:** −14.1 LUFS integrated, true peak −3.2 dBFS (no clipping).
- **Frames looked at:** 0.0, 0.5, 1, 2, 3, then every 5 s, and the poll, next to The Text Part 5. Frame 0 has the compact card in the
  top third with both faces readable below it; the choice is in motion (the post going up) from 2.1 s; "But by morning" at 5.3 s.
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): opens "You guys chose do both." and says the snap line:
  "So you take a picture of your notes, and Unspool turns them into reels and quizzes." (says_snap_line: true).
