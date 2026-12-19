# The MVP · Part 2, path "both": you show the scout the tape, then transfer (52.1 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`). It follows The MVP (Part 1, `brand/ads/shorts/rage-mvp`,
25 s), which ends on the poll "A: Show the scout the game tape / B: Transfer to our rival school".

**The vote.** The Instagram Part 1 post (https://www.instagram.com/reel/DgwNd-TzhjD/, posted 2026-12-10 03:40 UTC), counted on
2026-12-10 with the read-only Ayrshare call (`GET /api/comments/HcFo8E2f3o6ngxn3GJ3D`), our own pinned "most votes picks the next
part" comment and our replies left out:
- **A: 1**
- **B: 1**
- **"both": 1** ("Low-key show them the video then now they know what they lost and transfer to the rival school")
- Three different accounts; no other comments.

A and B tie, and the only comment that argues for anything argues for both, so this is the **"do both"** path (as in
`the-text-part-6`). The opener is "You guys chose: do both.", and both options tick on the PREVIOUSLY card (A on "do", B on "both").

Built like `the-text-part-5`, `the-text-part-6` and `rage-college-fund-part-2`: the same pipeline (`gen-take.py`, `build-vo.py`,
`mix.py`, `web/`), the same captions, cards and Unspool beat. The cast and the gym come from Part 1 (the shorts engine's people and
`gym` set with its scoreboard, loaded into The Text's page kit). It follows STORY-RULES:
- frame 0 shows you (#23), the scout and Derek (#4) on the court, faces readable, under a compact PREVIOUSLY · THE MVP · PART 1
  card in the top third (the scoreboard behind is left dark so no text sits under the card);
- "You guys chose:" then DO BOTH. in red; you walk up to the scout with your phone in motion from 2.1 s; "But it cuts off" lands at
  3.9 s;
- the ladder: you show the scout the tape → it cuts off two seconds before your shot → someone trimmed it, and Coach Harlow runs the
  account → Derek posts "my game-winner", the whole team likes it, even Marcus, your best friend → the scout follows Derek, only
  Derek → you transfer to Westbrook, "traitor" → the Unspool comeback (Westbrook's physics final) → 96, starting five... but the first
  game is against your old school, and Coach Harlow calls your new coach ("That kid quit on his team. Bench him."), benched → Derek's
  taunt text → the poll.

## Characters, props, sets

**Characters** (all invented; looks from Part 1's `story.json`, plus four new ones):
- **You:** #23, short black hair; Lincoln's blue jersey, then Westbrook's green #23.
- **Derek:** #4, spiky blond hair, blue jersey, the MVP trophy. Coach Harlow's son.
- **Coach Harlow:** red shirt, navy cap, whistle. He gave Derek the MVP in Part 1.
- **The scout:** navy suit, gold tie (Part 1's "college scout").
- **Marcus:** #11, curly hair. Your best friend since fourth grade (new).
- **Westbrook's coach:** green shirt, green cap, whistle (new). Three Lincoln teammates (#8, #15, #30).

**Props:** your phone with the game tape ("lincoln.hoops · State Semifinal", HOME 58 · AWAY 60 · 0:02, "■ END OF CLIP"); Derek's
post ("derek_4 · my game-winner 🏀🏆 #MVP", liked by the whole team and marcus_11); the transfer request (to Westbrook,
APPROVED); the PHYSICS paper; your physics notes (Newton's laws); the physics final (96/100); the basketball; Westbrook's
schedule (GAME 1 vs LINCOLN, your old school); the bench; Derek's text.

**Sets:** Part 1's gym and scoreboard (HOME 61 · AWAY 60 · #23 · 3 PTS · 0:00); the same gym as Westbrook's, with a green WESTBROOK 🐺
banner and its own scoreboard text; the classroom ("PHYSICS FINAL"); your room at night. Scene signs: AFTER THE GAME, WESTBROOK.

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`):

> You guys chose: do both.

**Narrator** (Teke, one take, read exactly, `script.txt`, 877 characters, 154 words):

> So you show the scout the game tape. But it cuts off. Two seconds before your shot. Someone trimmed it. The school account posted it, and Coach Harlow runs the account. Then Derek posts the clip: "my game-winner." The whole team likes it. Even Marcus, your best friend since fourth grade. And the scout follows Derek. Only Derek. So you transfer. Westbrook, your rival school. Your old team calls you a traitor. But Westbrook's coach says: "Pass the physics final, or no team." So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. You get a ninety-six. You make the team. Starting five. Then the schedule drops. First game: your old school. And Coach Harlow calls your new coach. And you're benched. Then Derek texts you: "see you on the bench, number twenty-three." Do you post the full tape online... or challenge Derek one on one?

**Coach Harlow** (Bill, his voice in Part 1, one take, `script-coach.txt`, 37 characters), placed after "...calls your new coach.":

> That kid quit on his team. Bench him.

**Continuity:** Part 1: you hit the game-winning three at 0:00 (HOME 61 · AWAY 60, #23 · 3 PTS); Coach Harlow gave the MVP to his son
Derek ("Derek had the assist. Sit down."); a college scout shook Derek's hand. Here the same scoreboard, trophy, coach and scout.

**Poll for Part 3:** "A: post the full tape online · B: challenge Derek one on one".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | the gym: you (#23), the scout (navy suit) and Derek (#4) on the court, faces readable; PREVIOUSLY · THE MVP · PART 1 card in the top third (scoreboard dark), A ticks on "do", B on "both" | (0.10) You guys chose: do both. |
| 2.11 | AFTER THE GAME: you walk up to the scout and hold up your phone | (2.17) So you show the scout the game tape. |
| 3.88 | the game tape on your phone (lincoln.hoops · State Semifinal, HOME 58 · AWAY 60, 0:02 LEFT) runs out: ■ END OF CLIP; tag ✂️ CUT 2 SECONDS EARLY | (3.94) But it cuts off. Two seconds before your shot. |
| 6.39 | you, shocked, phone up; the scout shrugs; tag ✂️ TRIMMED; Part 1's scoreboard behind (HOME 61 · AWAY 60 · #23 · 3 PTS · 0:00) | (6.45) Someone trimmed it. |
| 7.43 | Coach Harlow on his phone, smug; tag ACCOUNT ADMIN: COACH HARLOW | (7.49) The school account posted it, and Coach Harlow runs the account. |
| 10.48 | Derek's post: "derek_4 · my game-winner 🏀🏆 #MVP" (a still of him with the trophy), likes climb on "likes it", then "❤️ marcus_11 (your best friend)" | (10.54) Then Derek posts the clip: "my game-winner." The whole team likes… |
| 16.41 | the scout on his phone beside Derek and his trophy, Coach Harlow happy; tags + FOLLOWED: derek_4, then ONLY DEREK. | (16.47) And the scout follows Derek. Only Derek. |
| 18.94 | you walk off the court; card TRANSFER REQUEST · to: WESTBROOK · APPROVED ✓ | (19.00) So you transfer. Westbrook, your rival school. |
| 21.63 | your old team in a row, Derek grinning and pointing, Marcus arms crossed; tag “TRAITOR.” 🐍 | (21.69) Your old team calls you a traitor. |
| 23.20 | WESTBROOK (the green banner): Westbrook's coach with the PHYSICS paper, you in green #23 | (23.26) But Westbrook's coach says: "Pass the physics final, or no team." |
| 26.55 | the snap beat at night: viewfinder on your Newton's-laws notes → shutter on "picture" → upload → reels (NEWTON'S 2ND LAW, 3RD LAW, PROJECTILE MOTION) → quiz "2 kg ball, a = 3 m/s². Net force?" → 6 N ✓; the lime unspool.cc chip and "take a picture → reels + quizzes" | (26.63) So every night, you take a picture of your notes, and Unspool… |
| 30.88 | you, arms up; card PHYSICS FINAL 96/100 ✓ | (30.94) You get a ninety-six. |
| 32.02 | Westbrook's gym: you with the ball, the coach pointing; tag STARTING FIVE ✓ | (32.09) You make the team. Starting five. |
| 34.07 | card WESTBROOK · SCHEDULE: GAME 1 · vs LINCOLN lights up "(your old school)" | (34.13) Then the schedule drops. First game: your old school. |
| 37.00 | Coach Harlow, smug, phone at his ear; call chip 📞 Westbrook · Coach | (37.06) And Coach Harlow calls your new coach. |
| 38.95 | Coach Harlow on the call (COACH HARLOW label) | (39.07) That kid quit on his team. Bench him. |
| 42.17 | you on the end of the Westbrook bench; tag 🪑 BENCHED | (42.23) And you're benched. |
| 43.21 | Derek's text: "see you on the bench, #23 😂🪑" | (43.27) Then Derek texts you: "see you on the bench, number twenty-three." |
| 45.98 | you in green #23, phone in hand: A POST THE FULL TAPE ONLINE, B CHALLENGE DEREK ONE ON ONE, COMMENT A OR B 👇 | (46.04) Do you post the full tape online... or challenge Derek one on one? |
| 50.06 | the sign "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 3 | (none) |

**Facts on screen** (physics, true): Newton's second law F = ma; the third law (every action has an equal and opposite reaction);
without air resistance a thrown ball follows a parabola; 1 N = 1 kg·m/s². The quiz: a 2 kg ball accelerating at 3 m/s² → 6 N.

**Story, not claims:** the scores, the grades and the follows are story. The only product claim is that you take a picture of your
notes and Unspool turns them into reels and quizzes.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence. The anger is the unfairness.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key, none is stored). Stability 0.5, similarity 0.8, style 0.3 (the same settings as `the-text-part-5/gen-take.py`).
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 52.32 s as read, `words-take.json`.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.40 s, `words-take-open.json`.
  - **Coach Harlow:** Bill (`pqHfZKP75CvOlQylNhV4`, his voice in Part 1), `voice-take-coach.mp3`, 2.96 s, `words-take-coach.json`.
- **ElevenLabs characters spent: 938** (877 + 24 + 37). No other takes were made.
- **`build-vo.py`:** opener take, a 0.40 s join, then the story take; 18 pauses shortened inside silence (−33 dB, 10 ms fades),
  slightly longer beats kept before the turns; the narrator sped up 1.15x with rubberband (pitch kept); a gap after "your new
  coach." for Coach Harlow's take at its own speed (39.07–41.95 s). Writes `vo.wav` (voice ends 49.16 s) and `web/tl.js`.

## Music and sound

`mix.py`, everything synthesised: a D minor drone; a heartbeat at 90 → 104 (the cut tape) → 112 (Derek's post), silent for the
Unspool beat, 96 after the 96, 120 from the schedule, 126 on the choice; sub hits with reverse swells on the twists; sneakers, a tape
stop, a scissor snip, like pops, paper, a jeer for "traitor", the shutter on "picture", the quiz ding, chimes for the 96 and the
team, ball bounces, two rings for the call, a sour chord for "benched", a buzz and ding for Derek's text; a held suspense chord under
the choice and a chime on the sign. No effect plays over "Unspool", and the bed dips there. −14 LUFS, 4x-oversampled limiter.

## Build

```
D=brand/ads/rage-mvp-part-2
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 3 --gl       # frames/ (1562; empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-mvp-part-2
```

## Checks

On the final file `brand/social/unspool-ad-rage-mvp-part-2.mp4`:
- **File:** 52.07 s, 720x1280, 30 fps (1562 frames), H.264 + AAC, 6,927,632 bytes. Full-frame copy 7,680,426 bytes (`brand/social/full-frame/`).
- **Loudness:** -14.2 LUFS integrated, peak -3.0 dBFS (no clipping), LRA 1.8 LU (ffmpeg ebur128 on the mp4).
- **Frames looked at:** 0.0, 0.5, 1, 2, 3, then every 5 s, and the poll, next to the same frames of The Text Part 5. Frame 0 is the reel's own first frame with the compact card in the top third over a dark scoreboard, and you (#23), the scout and Derek (#4) readable below it; "But it cuts off" lands at 3.9 s.
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): "You guys chose do both. So, you show the …" It opens with "you guys chose" and says the snap
  line: "So every night, you take a picture of your notes and Unspool turns them into reels and quizzes." (says_snap_line: true).
