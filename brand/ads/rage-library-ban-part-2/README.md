# The Ripped Book · Part 2, path A: you make Chloe empty her bag (53.6 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`). It follows The Ripped Book (Part 1,
`brand/ads/shorts/rage-library-ban`, 23 s), which ends on the poll "A: Make Chloe empty her bag / B: Let it go and ace the test".

**The vote.** The Instagram Part 1 post (https://www.instagram.com/reel/DgwLW7NJT0n/, posted 2026-12-10 03:20 UTC), counted on
2026-12-10 with the read-only Ayrshare call (`GET /api/comments/0ahdOR1vIhZODXIKkim4`), our own pinned "most votes picks the next
part" comment and our replies left out:
- **A: 2** (two different accounts; one adds "so Chloe can get exposed")
- **"both": 1** (the same account said "both" again when we asked A or B, and later replied "B")
- **B: 0** as a first answer (1 if that later reply is counted instead of "both"; A wins either way)

So this is **path A**. The opener is "You guys chose: empty her bag.", and A ticks on the PREVIOUSLY card.

Part 1 was told about Ava; Part 2 is told to "you" (STORY-RULES §3), so the viewer is Ava: the first shot after the card carries a
"YOU · AVA" chip.

Built like `the-text-part-5`, `the-text-part-6` and `rage-college-fund-part-2`: the same pipeline (`gen-take.py`, `build-vo.py`,
`mix.py`, `web/`), the same captions, cards and Unspool beat. The cast and the library come from Part 1 (the shorts engine's people
and `library` set, loaded into The Text's page kit). It follows STORY-RULES:
- frame 0 shows you, the librarian and Chloe at the library table with Chloe's bag, faces readable, under a compact PREVIOUSLY ·
  THE RIPPED BOOK · PART 1 card in the top third (the sign behind is left blank so no text sits under the card);
- "You guys chose:" then EMPTY HER BAG. in red; Chloe tips her bag out in motion from 2.8 s; "But there's no answer key" lands at
  4.9 s;
- the ladder: her bag is clean (pens, gum, lip gloss) → the librarian checks YOUR backpack → the torn pages are in it → Chloe smiles:
  "Told you. She's a thief." → the whole library claps, the post "library thief caught", even Maya, your best friend, shares it,
  banned for the year → the Unspool comeback at home → 98, top of the class, without a single library book... but your teacher gives
  you a zero, and Chloe gets the history award on stage → her taunt text → the poll.

## Characters, props, sets

**Characters** (all invented; looks from Part 1's `story.json`, plus two new ones):
- **You (Ava):** curly black hair, glasses, yellow top.
- **Chloe:** red ponytail, green cardigan. She tore out the answer key in Part 1.
- **The librarian:** grey bun, glasses, plum cardigan. She banned you in Part 1.
- **Maya:** your best friend, long brown hair, pink top (new; seen in the post's share line).
- **Your history teacher:** hair in a bun, navy blazer (new). Library patrons and the school audience (the shorts engine's extras).

**Props:** Chloe's bag, pens, gum, lip gloss; your backpack; the torn ANSWER KEY pages (pages 211–214); a security camera high on the
library wall (it matters in the poll); the "school.tea" post (a still of you and the librarian with the pages, "library thief caught
📚🚨", shared by Maya); the BANNED paper; your history notes (French Revolution); the history test (98, crossed out to 0); the award
trophy; Chloe's text.

**Sets:** Part 1's city library (shelves, the "QUIET PLEASE · NO FOOD · NO PHONES" sign, the reading table); your room at night; the
classroom ("HISTORY TEST"); the school stage ("HISTORY AWARD · CHLOE"). Scene signs: YOU · AVA, FRIDAY.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`):

> You guys chose: empty her bag.

**Narrator** (Teke, one take, read exactly, `script.txt`, 870 characters, 154 words):

> So you make Chloe dump her bag on the table. But there's no answer key. Just pens, gum and lip gloss. Then the librarian checks your backpack. And there they are. The torn pages, stuffed under your history notes. Chloe smiles. And the whole library claps. Someone posts it: "library thief caught." Even Maya, your best friend, shares it. Banned for the whole year. So every night at home, you take a picture of your notes, and Unspool turns them into reels and quizzes. Friday's history test: ninety-eight. Top of the class, without a single library book. But your teacher calls you in: "Ninety-eight? The week the answer key went missing?" She gives you a zero. And Chloe gets the history award, on stage, in front of the whole school. Then Chloe texts you: "check your bag next time." Do you get the library's camera footage... or retake the test in front of everyone?

**Chloe** (Laura, one take, `script-chloe.txt`, 24 characters), placed after "Chloe smiles.":

> Told you. She's a thief.

**Continuity:** Part 1: the librarian banned Ava for a ripped book; Chloe ripped it, tearing out the answer key so nobody else could
study; Chloe told everyone Ava's a thief, and they believed her. Here the same library, the same answer key, the same lie.

**Poll for Part 3:** "A: get the library's camera footage · B: retake the test in front of everyone".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | the library table: you (Ava), the librarian and Chloe with her bag, faces readable; PREVIOUSLY · THE RIPPED BOOK · PART 1 card in the top third (sign blank), A ticks on "empty" | (0.10) You guys chose: empty her bag. |
| 2.29 | YOU · AVA chip: you point, Chloe tips her bag out on the table; patrons watching; the security camera high on the wall | (2.35) So you make Chloe dump her bag on the table. |
| 4.82 | the table: pens, gum, lip gloss; Chloe smug; tag NO ANSWER KEY ✗ | (4.88) But there's no answer key. Just pens, gum and lip gloss. |
| 8.10 | the librarian opens your backpack on the table; you worried; Chloe behind | (8.16) Then the librarian checks your backpack. |
| 10.05 | the librarian lifts the pages; card ANSWER KEY · torn out · pages 211–214 · found in: YOUR backpack | (10.11) And there they are. The torn pages, stuffed under your history notes. |
| 13.86 | close on Chloe's smile; tag CHLOE | (13.92) Chloe smiles. |
| 14.99 | Chloe pointing at you (CHLOE label) | (15.11) Told you. She's a thief. |
| 17.46 | the library patrons clapping | (17.52) And the whole library claps. |
| 19.34 | the school.tea post: a still of you and the librarian holding the pages, "library thief caught 📚🚨", likes climbing, then "↗ shared by maya (your best friend)" | (19.40) Someone posts it: "library thief caught." Even Maya, your best… |
| 23.86 | the librarian holds up BANNED, you crying; tag 🚫 BANNED · 1 YEAR | (23.92) Banned for the whole year. |
| 25.51 | the snap beat at home at night: viewfinder on your French Revolution notes → shutter on "picture" → upload → reels (JULY 14, 1789, AUGUST 1789, 1799) → quiz "Who took power in France in 1799?" → Napoleon ✓; the lime unspool.cc chip and "take a picture → reels + quizzes" | (25.59) So every night at home, you take a picture of your notes, and… |
| 30.54 | FRIDAY, the classroom: you, arms up; card HISTORY TEST 98 · TOP OF THE CLASS ✓ | (30.60) Friday's history test: ninety-eight. Top of the class, without a… |
| 35.28 | your teacher at her desk with your test; tag “NINETY-EIGHT?” 🤨 | (35.34) But your teacher calls you in: "Ninety-eight? The week the answer… |
| 39.05 | close on you crying; card: 98 struck out, a red 0 on "zero" | (39.11) She gives you a zero. |
| 40.38 | the school stage, banner HISTORY AWARD · CHLOE: Chloe holds up the trophy, your teacher claps, the audience claps | (40.44) And Chloe gets the history award, on stage, in front of the whole… |
| 44.25 | Chloe's text: "check your bag next time 😘" | (44.31) Then Chloe texts you: "check your bag next time." |
| 46.58 | you in the library, the sign behind left blank: A GET THE LIBRARY'S CAMERA FOOTAGE, B RETAKE THE TEST IN FRONT OF EVERYONE, COMMENT A OR B 👇 | (46.64) Do you get the library's camera footage... or retake the test in… |
| 51.62 | the sign "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 3 | (none) |

**Facts on screen** (history, true): the Estates-General met in 1789; Parisians stormed the Bastille on July 14, 1789; the
Declaration of the Rights of Man and of the Citizen came in August 1789; Louis XVI was executed in 1793; Napoleon took power in 1799.
The quiz: "Who took power in France in 1799?" → Napoleon.

**Story, not claims:** the grades, the likes and the ban are story. The only product claim is that you take a picture of your notes
and Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence. The anger is the unfairness.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key, none is stored). Stability 0.5, similarity 0.8, style 0.3 (the same settings as `the-text-part-5/gen-take.py`).
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 54.72 s as read, `words-take.json`.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.72 s, `words-take-open.json`.
  - **Chloe:** Laura (`FGY2WhTYpPnrIDTdsKH5`), `voice-take-chloe.mp3`, 2.08 s, `words-take-chloe.json`.
- **ElevenLabs characters spent: 924** (870 + 30 + 24). No other takes were made.
- **`build-vo.py`:** opener take, a 0.40 s join, then the story take; 18 pauses shortened inside silence (−33 dB, 10 ms fades),
  slightly longer beats kept before the turns; the narrator sped up 1.15x with rubberband (pitch kept); a gap after "Chloe smiles."
  for Chloe's take at its own speed (15.11–17.19 s). Writes `vo.wav` (voice ends 50.72 s) and `web/tl.js`.

## Music and sound

`mix.py`, everything synthesised: a D minor drone; a heartbeat at 90 → 104 (no answer key) → 112 (the claps), silent for the Unspool
beat, 96 after the 98, 120 from the teacher, 126 on the choice; sub hits with reverse swells on the twists; the bag tipping out, a zip,
the torn pages, the library clapping, notification pops, a BANNED stamp, the shutter on "picture", the quiz ding, chimes for the 98,
a sour chord for "Ninety-eight?", a red-pen scratch for the zero, applause for the award, a buzz and ding for Chloe's text; a held
suspense chord under the choice and a chime on the sign. No effect plays over "Unspool", and the bed dips there. −14 LUFS,
4x-oversampled limiter.

## Build

```
D=brand/ads/rage-library-ban-part-2
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 3 --gl       # frames/ (1608; empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-library-ban-part-2
```

## Checks

On the final file `brand/social/unspool-ad-rage-library-ban-part-2.mp4`:
- **File:** 53.6 s, 720x1280, 30 fps (1608 frames), H.264 + AAC, 7,324,658 bytes. Full-frame copy 8,531,120 bytes (`brand/social/full-frame/`).
- **Loudness:** -14.1 LUFS integrated, peak -3.1 dBFS (no clipping), LRA 1.7 LU (ffmpeg ebur128 on the mp4).
- **Frames looked at:** 0.0, 0.5, 1, 2, 3, then every 5 s, and the poll, next to the same frames of The Text Part 5. Frame 0 is the reel's own first frame with the compact card in the top third and you, the librarian and Chloe readable below it, Chloe's bag on the table; "But there's no answer key" lands at 4.9 s. The library sign is blanked behind the PREVIOUSLY card, the A/B poll and the end sign, so no cut-off letters show.
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): "You guys chose empty her bag. So you make …" It opens with "you guys chose" and says the snap
  line: "So every night at home, you take a picture of your notes, and Unspool turns them into reels and quizzes." (says_snap_line: true).
