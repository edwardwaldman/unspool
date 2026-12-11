# The Solo · Part 3, path "both": you post your rehearsal video AND challenge Maddie to a dance-off (52.6 s)

**Instagram story ad, in The Text's format** (`brand/ads/STORY-RULES.md`, including "More anger"). It follows The Solo · Part 2
(`brand/ads/rage-dance-solo-part-2`), which ends on the poll "A: challenge Maddie to a dance-off · B: post your rehearsal video".

**The vote.** The Instagram Part 2 post (https://www.instagram.com/reel/DgxwJfPtXIm/, Ayrshare id `Y6H5p5ACuk93bxXMa9Df`),
comments read on 2026-12-11 with the read-only Ayrshare call (`GET /api/comments/<id>`):
- **"both": 1** ("Both")
- **A: 0**
- **B: 0**
- Our own pinned poll comment is not counted. That is the only comment, so this is the **"do both"** path (STORY-RULES: if "both"
  wins, do both). It is a thin vote (one comment). The opener is "You guys chose: do both.", and both options tick on the
  PREVIOUSLY card.

It pushes the "More anger" points harder than Part 2: the adults side with Maddie (her mom on the school board gets your video
taken down; Coach Lee calls your post "bullying" and takes you out of regionals while Maddie gets "just a warning"; her mom posts
"proud of my captain"; Coach accepts a doctor's note and calls the dance-off you won a tie), Maddie gloats ("Rules are rules, back
row.", "nice try, understudy"), one more injustice after you win (back on the team as Maddie's understudy), and a revenge-only
poll.

Built like `the-text-part-5`, `the-text-part-6` and `rage-dance-solo-part-2`: the same pipeline, cast, sets, captions, cards and
Unspool beat.
- frame 0 shows Maddie smirking and you with your phone in the dance studio, faces readable, under a compact PREVIOUSLY · THE SOLO ·
  PART 2 card in the top third;
- "You guys chose:" then DO BOTH.; you post the video (POSTED ✓) and point at Maddie (DANCE-OFF · FRIDAY) in motion from 2.0 s;
  "But by morning, your video is gone" from 5.1 s;
- the ladder: carry out both → the video REMOVED (reported by Maddie; her mom is on the school board) → Coach: "bullying", out of
  regionals → Maddie: just a warning; her line; her mom's post; Jada gets your spot → the dance-off: you land every count, even
  Jada claps → Maddie never shows, a doctor's note, a TIE, Jada keeps your spot → the anatomy quiz → Unspool (step 5) → 100 →
  back... as Maddie's understudy → Maddie's text → the poll.

## Characters, props, sets

**Characters** (all invented; the same looks as Parts 1-2): **you** (black bun, blue dress), **Maddie** (captain; blonde ponytail,
red dress), **Jada** (brown bun, pink dress), **Coach Lee** (short black hair, dark shirt, whistle), three teammates (purple, green,
yellow dresses), classmates at the quiz. Maddie's mom appears only as an account name ("maddies.mom").

**Props:** your post (the rehearsal video from Part 2, "3 weeks ago") and its REMOVED notice ("reported by: maddie 👑"); the
REGIONALS ROSTER card with YOU crossed out (reason: "bullying"); maddies.mom's post and Jada's "queen 👑👑"; the DOCTOR'S NOTE
("posted a dance video at 4 PM 🙄"); DANCE-OFF · TIE; the ANATOMY QUIZ card; your Muscles & Bones notes; 100; REGIONALS · LEAD:
MADDIE · understudy: you; Maddie's texts.

**Sets:** the dance studio (mirror wall, barre), the showcase stage (the choice, under a REGIONALS banner), your room at night,
the classroom (ANATOMY QUIZ).

## Script

**Opener** (Teke, its own one take, `voice-take-open.mp3`, `script-open.txt`):

> You guys chose: do both.

**Narrator** (Teke, one take, read exactly, `script.txt`, 912 characters, 166 words):

> So you post your rehearsal video, and challenge Maddie to a dance-off. But by morning, your video is gone. Maddie reported it, and her mom is on the school board. Then Coach Lee calls you in: "Posting a teammate is bullying. You're out of regionals." Maddie gets a warning. Just a warning. Her mom posts: "proud of my captain." And Jada gets your spot. Friday, the dance-off. You land every count, and the whole team goes silent. Even Jada claps. But Maddie never shows. She sends a doctor's note, and Coach calls it a tie, so Jada keeps your spot. To get back on the team, you have to pass the anatomy quiz. So every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. Monday, you get a hundred. Coach puts you back... as Maddie's understudy. Then Maddie texts you: "nice try, understudy." Do you prove the doctor's note is fake... or send your video to the regionals judges?

**Maddie** (Laura, her voice in Part 2, one take, `script-maddie.txt`, 26 characters), placed after "Just a warning.":

> Rules are rules, back row.

**Poll for Part 4:** "A: prove the doctor's note is fake · B: send your video to the regionals judges" (both are payback).

**Facts on screen** (anatomy, true): an adult skeleton has 206 bones and the femur is the longest; tendons join muscle to bone,
ligaments bone to bone; muscles only pull and work in pairs (biceps bend the elbow, triceps straighten it).
**Story, not claims:** the vote, the quiz and the scores are story. The only product claim: you take a picture of your notes and
Unspool turns them into reels and quizzes. **Teen-safe:** invented characters, no swearing, nothing sexual, no violence.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`** (sends `xi-api-key: placeholder`; the proxy adds the
  real key). Stability 0.5, similarity 0.8, style 0.3 (as the-text-part-5).
  - **Narrator:** Teke (`QlCjkPJUp6HlitA0KpSD`), `voice-take.mp3`, 53.52 s as read.
  - **Opener:** Teke, `voice-take-open.mp3`, 2.32 s.
  - **Maddie:** Laura (`FGY2WhTYpPnrIDTdsKH5`), `voice-take-maddie.mp3`, 2.48 s.
- **ElevenLabs characters spent: 962** (912 + 24 + 26). No other takes were made.
- **`build-vo.py`:** opener, a short join, then the story take; 18 pauses shortened inside silence (the first two beats kept short
  so "But" lands at 5.1 s); the narrator 1.15x with rubberband (pitch kept); a gap after "Just a warning." for Maddie's take at its
  own speed. Voice ends 49.69 s.

## Music and sound

`mix.py`, all synthesised: the D minor drone and heartbeat (silent under the dance-off's own stage beat and the Unspool beat),
sub hits on the twists, pops for posted / removed, Coach's whistle, a sour chord on "out of regionals", pops for the mom's post,
claps, the note, a sour chord on the tie, the shutter on "picture", the quiz ding, chimes for the 100, a low chord on
"understudy", the text buzz, the suspense chord on the choice, a chime on the sign. Nothing plays over "Unspool". −14 LUFS.

## Build

```
D=brand/ads/rage-dance-solo-part-3
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl       # frames/ (empty frames/ first)
bash brand/ads/tools/encode.sh $D rage-dance-solo-part-3
```

## Checks

On the final file `brand/social/unspool-ad-rage-dance-solo-part-3.mp4`:
- **File:** 52.60 s, 720x1280, 30 fps (1578 frames), H.264 + AAC, 7,083,642 bytes.
- **Loudness:** −14.2 LUFS integrated, true peak −2.3 dBFS (ffmpeg ebur128 on the mp4): no clipping.
- **Frames looked at:** 0, 0.5, 1, 2, 3, then every 5 s, 47.5 and 49.5 (the poll), next to The Text Part 5's frame 0. Frame 0 has
  Maddie and you with readable faces under the compact PREVIOUSLY card; both options tick on "do"; the snap beat shows the lime
  unspool.cc chip and "take a picture → reels + quizzes"; the poll and the sign are clean. Before the render every shot was
  previewed; the studio's DANCE TEAM plate was hidden (it collided with the PREVIOUSLY card and the tags), and the choice's stage
  banner reads REGIONALS. Known small things: Maddie's face is a little cut at the left edge of frame 0, and "But" lands at 5.1 s
  (the brief asks for 5 s; the opening line carries out both choices first).
- **Transcript of the final audio** (ElevenLabs scribe_v1, `scribe.json`): "You guys chose do both. So you post your rehearsal video
  and challenge Maddie to a dance-off. But by morning, your video is gone. … So every night, you take a picture of your notes, and
  Unspool turns them into reels and quizzes. … Do you prove the doctor's note is fake or send your video to the regionals judges?"
  It opens with "you guys chose" and says the snap line.
