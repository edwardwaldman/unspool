# The Solo · Part 2, path "both": you finish your solo AND show Coach Lee Maddie's texts (55.8 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`). It follows The Solo (Part 1,
`brand/ads/shorts/rage-dance-solo`, 24 s), which ends on the poll "A: Walk on stage and finish my solo / B: Show the coach
Maddie's texts".

**The vote.** The Instagram Part 1 post (https://www.instagram.com/reel/DgwuwAKtsq9/, posted 2026-12-10 08:30 UTC, Ayrshare id
`nX9lT4GMWbfKXi6tYy26`), comments read on 2026-12-10 at about 13:15 UTC with the read-only Ayrshare call
(`GET /api/comments/<id>`):
- **"both": 1** ("Both")
- **A: 0**
- **B: 0**
- Our own pinned poll comment is not counted. That is the only vote so far, so this is the **"do both"** path. The opener is
  "You guys chose: do both.", and both options tick on the PREVIOUSLY card. It is a thin vote (one comment); if the owner wants a
  bigger sample, the story still works for either single option's fans, since it carries out both.

Built like `the-text-part-5`, `the-text-part-6` and `rage-college-fund-part-2`: the same pipeline (`gen-take.py`, `build-vo.py`,
`mix.py`, `web/`), the same captions, cards and Unspool beat. The cast and the showcase stage come from Part 1 (the shorts kit's
people and `stage` set, loaded into The Text's page). Part 1 was told as "I"; Part 2 is told as "you", per STORY-RULES. It follows
STORY-RULES:
- frame 0 shows you and Maddie together in the wing of the stage, faces readable, under a compact PREVIOUSLY · THE SOLO · PART 1
  card in the top third;
- "You guys chose:" then DO BOTH. in red; you walk on stage in motion from 2.0 s and dance from 3.3 s; "But halfway through, the
  music cuts out" lands at 4.4 s;
- the ladder: carry out the choice (your solo, then her texts) → the music cut, Maddie at the sound board → her texts, and the
  video of your rehearsal she sent Jada three weeks ago ("learn this. she'll never know.") → she cries, says you faked them, the
  whole team believes her and Jada shares the post of your music cutting out → Coach's bio test and the Unspool comeback (96) →
  you stay on the team, in the back row, and Maddie gives Jada the regionals solo again → Maddie's taunt text → the poll.

## Characters, props, sets

**Characters** (all invented; looks from Part 1's `story.json`):
- **You:** black hair in a bun, blue dress. The narrator's "you". You made up the solo.
- **Maddie:** the captain. Blonde ponytail, red dress.
- **Jada:** Maddie's best friend. Brown hair in a bun, pink dress. She danced your solo in Part 1.
- **Coach Lee:** short black hair, dark shirt, whistle.
- Three teammates (purple, green, yellow dresses) and audience extras.

**Props:** the sound board in the wing; Maddie's texts to Jada (a screenshot: "tell coach she quit lol", "solo's yours 💃",
and three weeks earlier a video of you rehearsing with "learn this. she'll never know 🤫"); the "showcase.tea" post of your music
cutting out ("quitter crashes the showcase 💀", "jada shared this"); Coach's team-rule card (BIO TEST · FRIDAY); your Cell
Respiration notes page; the test (96); the REGIONALS · SOLO: JADA card; Maddie's text.

**Sets:** the showcase stage (Part 1's set: SPRING SHOWCASE · TONIGHT banner, red curtains, the spotlight); the dance studio
(mirror wall, barre, DANCE TEAM plate) for the flashback, the back row and the end; your room at night; the classroom (FRIDAY ·
BIO TEST). Scene tags: SPRING SHOWCASE · TONIGHT, BACKSTAGE, 3 WEEKS AGO, COACH LEE, FRIDAY · BIO TEST.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`):

> You guys chose: do both.

**Narrator** (Teke, one take, read exactly, `script.txt`, 927 characters, 164 words):

> So you walk on stage, and dance your solo. But halfway through, the music cuts out. Maddie's at the sound board, smiling. So
> you show Coach Lee her texts: "tell coach she quit lol. solo's yours." Coach scrolls up. Three weeks ago, Maddie sent Jada a
> video of you rehearsing: "learn this. she'll never know." She planned it. For weeks. But Maddie just starts crying. And the
> whole team believes her. Then someone posts your music cutting out: "quitter crashes the showcase." Even Jada shares it. So
> Coach says: "Team rule. Pass Friday's bio test, or you're off the team." So every night, you take a picture of your notes, and
> Unspool turns them into reels and quizzes. Friday, you get a ninety-six. Coach keeps you on the team. In the back row. Because
> the captain picks the solos. And Maddie picks Jada. Again. Then Maddie texts you: "back row suits you." Do you challenge Maddie
> to a dance-off... or post your rehearsal video?

**Maddie** (Laura, one take, `script-maddie.txt`, 42 characters), placed after "But Maddie just starts crying.":

> She faked those. She's failing bio anyway.

**Continuity:** Part 1: you made up the solo, Maddie (captain) gave it to Jada and told Coach Lee you quit, Jada danced your moves
at the Spring Showcase and Maddie mouthed "thank you". Here it is the same night, the same stage and banner, the same four people;
"she told the coach I quit" becomes the text "tell coach she quit lol". Part 1's study subject (bio) carries on.

**Poll for Part 3:** "A: challenge Maddie to a dance-off · B: post your rehearsal video".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | the stage wing: you (angry) and Maddie (smug, arms crossed), unblurred, the sound board beside them; PREVIOUSLY · THE SOLO · PART 1 card in the top third, A and B tick on "do" / "both" | (0.10) You guys chose: do both. |
| 2.02 | you walk to the spotlight and dance; Maddie watches from the wing; tag SPRING SHOWCASE · TONIGHT | (2.08) So you walk on stage, and dance your solo. |
| 4.38 | the stage goes dark, you freeze mid-move, the audience stares; tag 🔇 MUSIC CUT | (4.44) But halfway through, the music cuts out. |
| 6.36 | Maddie at the sound board, pulling the red fader down, smiling; tag SHE CUT IT. | Maddie's at the sound board, smiling. |
| 8.43 | backstage: you hold your phone out to Coach Lee; tag BACKSTAGE | So you show Coach Lee her texts: |
| 9.44 | the screenshot: maddie 👑 → jada: "tell coach she quit lol", "solo's yours 💃", jada: "omg ok 😭" | "tell coach she quit lol. solo's yours." |
| 12.67 | the chat scrolls up: 3 WEEKS AGO, the video of you rehearsing (▶ 0:48), then "learn this. she'll never know 🤫" | Coach scrolls up. Three weeks ago… |
| 18.32 | sepia, 3 WEEKS AGO: in the studio Maddie holds the phone while Jada copies your moves | She planned it. For weeks. |
| 20.03 | Maddie cries in front of Coach Lee; you, shocked | But Maddie just starts crying. |
| 21.68 | Maddie close (MADDIE label), crying, pointing | Maddie (21.80): "She faked those. She's failing bio anyway." |
| 25.34 | the team around Maddie glares at you; tag EVEN JADA. | And the whole team believes her. |
| 26.92 | the post: showcase.tea, a still of you frozen on the dark stage, "quitter crashes the showcase 💀", then "↻ jada shared this" | Then someone posts your music cutting out… Even Jada shares it. |
| 31.69 | Coach Lee points (tag COACH LEE); card TEAM RULE · BIO TEST · FRIDAY · PASS = STAY ON THE TEAM | So Coach says: "Team rule…" |
| 35.63 | the snap beat at night: viewfinder → shutter on "picture" → upload → reels (GLYCOLYSIS, KREBS CYCLE) → quiz "Where does glycolysis happen?" Cytoplasm ✓; the lime unspool.cc chip and "take a picture → reels + quizzes" above the phone | So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. |
| 40.10 | FRIDAY · BIO TEST: you at your desk, arms up; the test card 96 | Friday, you get a ninety-six. |
| 41.77 | the studio: the team dances, Jada front and centre, you in the back row; tag BACK ROW. | Coach keeps you on the team. In the back row. |
| 43.87 | Maddie points at Jada, Jada cheers; card REGIONALS · SOLO: JADA — Maddie, captain; AGAIN. | Because the captain picks the solos… Again. |
| 47.58 | Maddie's text: "congrats on the bio test 🙄", "back row suits you 💅" | Then Maddie texts you… |
| 49.77 | you alone in the spotlight: A CHALLENGE MADDIE TO A DANCE-OFF, B POST YOUR REHEARSAL VIDEO, COMMENT A OR B 👇 | Do you challenge Maddie to a dance-off... or post your rehearsal video? |
| 53.79 | the sign in the studio: "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 3 | (none) |

**Facts on screen** (biology, true): cellular respiration C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP; glycolysis happens in the cytoplasm
and splits glucose into two pyruvate (net 2 ATP); the Krebs cycle runs in the mitochondria and releases CO₂; the electron
transport chain on the inner mitochondrial membrane makes most of the ATP.

**Story, not claims:** the grades and the team rule are story. The only product claim is that you take a picture of your notes and
Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence or threats. The anger is the unfairness.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key, none is stored). Stability 0.5, similarity 0.8, style 0.3, as The Text Part 5.
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 56.40 s as read, `words-take.json`. Part 1 was
    narrated by Jessica as "I"; the Part 2s are told as "you" by the series narrator, Teke, as the brief and The Text Part 5 do.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.40 s, `words-take-open.json`.
  - **Maddie:** Laura (`FGY2WhTYpPnrIDTdsKH5`), `voice-take-maddie.mp3`, 3.36 s, `words-take-maddie.json`.
- **ElevenLabs characters spent: 993** (927 + 24 + 42). No other takes were made.
- **`build-vo.py`:** opener take (−1.9 dB to match the story take), a 0.40 s join, then the story take; 20 pauses shortened inside
  silence (−33 dB, 10 ms fades), slightly longer beats kept before the turns; the narrator sped up 1.15x with rubberband (pitch
  kept); a gap after "crying." for Maddie's take at its own speed (21.80–25.08 s). Writes `vo.wav` (voice ends 52.89 s) and
  `web/tl.js`.

## Music and sound

`mix.py`, everything synthesised (the mix of the-text-part-5/6, re-timed to this take): a D minor drone and a low heartbeat
that quickens as Maddie turns it around, silent for the Unspool beat, fastest from the back row; a stage beat under your solo that
cuts dead with a tape-stop on "cuts out", a fader slide, pops for the texts, a video blip, a sepia shimmer for the flashback, sub
hits with reverse swells on each twist, a sour chord when the team turns on you, the post pop and the "shared" pop, a whistle for
Coach Lee, the shutter on "picture", a reel swipe and the quiz "correct" ding, a brighter lift after "Unspool", a chime for the 96,
a sour chord on "again", a buzz and ding for her text; a held suspense chord under the choice and a chime on the sign. No effect
plays over "Unspool", and the bed dips there. No outside audio, no trend sound. −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-dance-solo-part-2
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 4 --gl       # frames/ (1674; empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-dance-solo-part-2
```

## Checks

- **`ffprobe`:** H.264 720x1280, 30 fps, AAC 44.1 kHz, 55.80 s, 6.75 MB (`brand/social/unspool-ad-rage-dance-solo-part-2.mp4`; the
  full-frame copy is in `brand/social/full-frame/`).
- **Loudness (ebur128):** −14.1 LUFS integrated, LRA 1.5 LU, true peak −3.0 dBFS (no clipping).
- **Frames** at 0.0, 0.5, 1, 2, 3 s, every 5 s and the poll (52 s), set beside The Text Part 5's: frame 0 has the compact
  PREVIOUSLY card in the top third with you and Maddie's faces readable under it; A and B tick on "do both" by 2 s; you are on stage
  dancing at 3 s; the stage is dark with 🔇 MUSIC CUT at 5 s; the unspool.cc lime chip and "take a picture → reels + quizzes" sit
  above the phone through the snap beat; the A/B poll is on screen at 52 s; the sign and FOLLOW FOR PART 3 at the end.
- **Timing:** "You guys chose" at 0.10 s; you walk on stage from 2.02 s and dance from about 3.3 s; "But halfway through" at 4.44 s.
- **ElevenLabs scribe_v1** transcript of the final mp4 (2026-12-10T13:56:57+00:00, `scribe.json`), says_snap_line **true**:

  > You guys chose do both. So you walk on stage and dance your solo, but halfway through, the music cuts out. Maddie's at the soundboard, smiling. So you show Coach Lee her texts. "Tell Coach she quit, LOL. Solo's yours." Coach scrolls up. Three weeks ago, Maddie sent Jada a video of you rehearsing. "Learn this. She'll never know." She planned it for weeks, but Maddie just starts crying. She faked those. She's failing bio anyway. And the whole team believes her. Then someone posts your music cutting out. "Quitter crashes the showcase." Even Jada shares it. So Coach says, "Team rule, pass Friday's bio test or you're off the team." So every night, you take a picture of your notes and Unspool turns them into reels and quizzes. Friday, you get a 96. Coach keeps you on the team, in the back row, because the captain picks the solos, and Maddie picks Jada again. Then Maddie texts you, "Back row suits you." Do you challenge Maddie to a dance-off or post your rehearsal video? [ding]
