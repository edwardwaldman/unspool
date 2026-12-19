# The Text · Part 5, path B: Jake takes the credit (57.2 s)

**Instagram story ad for Thu Dec 10, 2026.** It follows The Text · Part 4 (`the-text-part-4`), which ends on the poll "A: ask Jake
what she said / B: take the hoodie and go".

**The vote.** On Dec 9, 2026 there was one live Part 4 post: Instagram, posted 2026-12-09 00:30 UTC
(https://www.instagram.com/reel/DgtTF6aMzk9/). The TikTok, YouTube and Facebook Part 4 posts in `social/log.json` are marked
deleted. Its comments:
- **B: 8**
- **A: 0**
- One "C don't even take it", not counted.
- One question about the order of the parts.

So this is **path B**. How the votes were counted:
- `node scripts/social/autoposter.mjs comments` (run 2026-12-09, exit 0, 87 posts checked) lists only comments that still need an
  answer. It showed no Part 4 comments, because every Part 4 vote had already been answered.
- An earlier run that day (01:19 UTC) listed the first two "B" votes.
- `social/log.json` has no handled-comment records for those comment ids.
- The full count comes from the same read-only Ayrshare call the autoposter makes, `GET /comments/<post id>`, on the Part 4
  Instagram post.

Built like `the-text-part-2-walk`: the same pipeline (`gen-take.py`, `build-vo.py`, `mix.py`, `web/`) and the same three.js
low-poly cast and sets. It follows the owner's 2026-12-09 rule for Instagram ("Only do stories on insta from now on and try to make
people as angry as possible"):
- Jake lies, steals, takes the credit and gets rewarded for your work.
- A twist lands about every 2 s.
- It ends on an unresolved A/B poll built for arguing in the comments.

## Characters, props, sets

**Characters** (all invented):
- **You:** blue hoodie, the narrator's "you".
- **Mia:** your ex-girlfriend, long hair. She now wears her own pink top, because she gave your hoodie back in Part 4.
- **Jake:** red hoodie, spiky hair. He was your best friend; he betrayed you and keeps escalating.
- **Mr. Hale:** the bio teacher. Grey hair, glasses, purple tie. New in this part.
- Three classmates (extras).

**Props:**
- your folded blue hoodie, with Mia's note in the pocket;
- your green **BIO notes** notebook, whose cover's name line ends up scribbled out with "JAKE" written over it;
- your handwritten "Photosynthesis" notes page (the Part 4 bio final continues);
- your backpack and the phones.

**Sets:**
- the library: the classroom set with "LIBRARY" on the board and the long table from Part 2;
- the bio classroom: the same room with every desk, a back wall, a "THE CELL" poster and the board;
- the hallway with the lockers;
- your room at night.

## Script

**Opener** (Teke, its own one take, 2026-12-10, `voice-take-open.mp3`): the owner's 2026-12-09 rule (`brand/ads/README.md`,
Keys) is that every Instagram story opens with the narrator saying "You guys chose: <short direct action>." So the posted cut
opens:

> You guys chose: take the hoodie.

and the story take below follows it from its second sentence, "So you grab it, and walk out." Its first sentence ("Most of
you said: take the hoodie and go.") is cut out, between sentences, inside the silence; nothing else of it changed.

**Narrator** (Teke, one take, read exactly; the first sentence is no longer used):

> Most of you said: take the hoodie and go. So you grab it, and walk out. No questions. But something crinkles in the pocket.
> A note from Mia: "Jake said you laughed when I said sorry." You never laughed. You never even answered. Then Mr. Hale
> announces: the best bio notes get copied for the whole class, plus ten points extra credit. You open your bag. Your notebook's
> gone. You left it on the library table. Thursday, there it is, on Mr. Hale's desk. Your name, scribbled out. Jake's name on top.
> "Jake, these are incredible." The whole class claps. Even Mia. But here's what Jake doesn't know: every night, you take a picture
> of your notes, and Unspool turns them into reels and quizzes. So on Friday, you crush the bio final. Ninety-four. Jake gets
> eighty-six... plus your ten points. Top of the class. Then Mia posts: "So proud of him." And Jake texts you: "thanks for the
> notes, bro." Do you expose him in the group chat... or tell Mr. Hale?

**Jake** (Liam, one take), placed after "these are incredible":

> Thanks. I stayed up all week on these.

The scripts are in `script.txt` (946 characters, 173 words) and `script-jake.txt` (38 characters).

**Continuity:**
- Part 3: Mia texted "can we talk? i made a mistake" and you left her on read. Jake's lie ("you laughed when I said sorry") is why
  she sent the hoodie back in Part 4.
- Part 4: the bio final is Friday and you'd snapped your photosynthesis notes into reels and a quiz on unspool.cc. On path B you
  walked out with no questions, which is how the notebook got left on the library table.

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | PREVIOUSLY · THE TEXT · PART 4 card over the library, blurred (you at the table, Jake standing, your hoodie between you): A ASK JAKE WHAT SHE SAID / B TAKE THE HOODIE AND GO; B turns red and ticks ✓ on "take" (1.23) | (0.10) You guys chose: take the hoodie. (the opener take) |
| 2.11 | you stand, grab the hoodie and walk out of frame; Jake watches; your green BIO notebook stays on the table | (2.17) So you grab it, and walk out. |
| 3.81 | Jake, smug, looks down at the notebook you left; tag YOUR NOTEBOOK | (3.87) No questions. |
| 4.91 | hallway: the note comes up out of the hoodie's pocket | (4.97) But something crinkles in the pocket. |
| 6.68 | Mia's note over your face, each word appearing as it's read: "Jake said you laughed when I said sorry. — Mia 💔" | (6.75) A note from Mia: "Jake said you laughed when I said sorry." |
| 9.57 | close on your face, shock → angry | (9.63) You never laughed. |
| 10.40 | the phone: her text "can we talk? i made a mistake 💔", "Read 9:14 PM", stamp NO REPLY. EVER.; tag SO JAKE LIED. | (10.46) You never even answered. |
| 11.70 | bio class: Mr. Hale points at the board, which turns to "BEST NOTES = CLASS COPY / +10 EXTRA CREDIT" | (11.76) Then Mr. Hale announces: the best bio notes get copied for the whole class, |
| 15.85 | Jake perks up, grinning; tag +10 PTS EXTRA CREDIT | (15.90) plus ten points extra credit. |
| 17.44 | you open your backpack; tag GONE. on "gone" | (17.50) You open your bag. Your notebook's gone. |
| 19.64 | sepia flashback, RIGHT AFTER YOU LEFT: Jake looks around, takes your notebook off the library table and tucks it under his arm | (19.69) You left it on the library table. |
| 21.47 | THURSDAY: the notebook on Mr. Hale's desk | (21.53) Thursday, there it is, on Mr. Hale's desk. |
| 23.97 | close on the cover: BIO notes, your name scribbled out, JAKE in red marker on top | (24.03) Your name, scribbled out. Jake's name on top. |
| 26.37 | Mr. Hale holds the notebook up, grinning | (26.43) "Jake, these are incredible." |
| 28.41 | Jake stands, hand on his chest, smug (caption tagged JAKE); tag HE DIDN'T. as he finishes | Jake (28.53): "Thanks. I stayed up all week on these." |
| 31.80 | the class claps, Jake takes a bow, you don't clap (HE DIDN'T. stays 0.75 s) | (31.86) The whole class claps. |
| 33.20 | Mia, clapping and smiling at Jake | (33.26) Even Mia. |
| 34.05 | close on you, the only one not clapping, the start of a smile | (34.11) But here's what Jake doesn't know: |
| 35.48 | the phone fills the screen at night: viewfinder "Take a picture" over your Photosynthesis notes, shutter and flash on "picture" (36.70), "Turning your photo into reels + quizzes…" → "ready ✓", reels (PHOTOSYNTHESIS, swipe to LIGHT REACTIONS, 38.14), then QUIZ · 1 of 5 "Which stage builds the sugar?" → Calvin cycle ✓ Correct! (39.17, tap 39.53). The lime "unspool.cc" chip and "take a picture → reels + quizzes" are above the phone the whole time (35.48–40.87, 5.4 s). | (35.58) every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. So on Friday, |
| 40.87 | BIO FINAL · FRIDAY: you write fast; grade card "BIO FINAL · YOU 94 great work!" on "Ninety-four" | (40.93) you crush the bio final. Ninety-four. |
| 43.06 | Jake: card "BIO FINAL · JAKE 86", then a "+10 YOUR NOTES" sticker slaps on, then it reads 96 ("86 + 10 extra credit") | (43.13) Jake gets eighty-six... plus your ten points. |
| 45.58 | Jake fist up; leaderboard "BIO FINAL · TOP OF THE CLASS: 🥇 Jake 96 / 🥈 you 94" | (45.64) Top of the class. |
| 46.72 | Mia's story on the phone (mia · 1m): a selfie of Mia and Jake holding "his" BIO notebook; sticker "so proud of him 🥹" lands on "So" | (46.79) Then Mia posts: "So proud of him." |
| 48.85 | the chat with jake, Today 3:41 PM: a photo of the notebook with JAKE on it, then "thanks for the notes bro 😂" | (48.92) And Jake texts you: "thanks for the notes, bro." |
| 51.08 | you at the lockers, arms crossed, angry → determined: A EXPOSE HIM IN THE GROUP CHAT (51.22), B TELL MR. HALE (53.03), COMMENT A OR B 👇 (53.73) | (51.14) Do you expose him in the group chat... or tell Mr. Hale? |
| 54.85 | the series sign: "Made with UNSPOOL.CC · turn your notes into reels", FOLLOW FOR PART 6 | (none) |

**Captions:**
- Big white all-caps with a black outline, key words coloured, 1–4 words per chunk, each starting on its word of the take.
- Jake's line has a red JAKE label over it.
- Over a 3D scene, captions sit at top 800 px. While the big phone is on screen (her chat, the snap beat, Mia's story, Jake's
  chat) they drop to top 850 px, at 54 px, under the phone. They never cover a phone.
- In those phone shots and in the choice shot, you hold no phone in the background scene, so no blurred phone sits under a caption.

**Rule 0 / rule 4:**
- The snap-a-page beat runs on the Unspool line, inside the story: it's why you still ace the final after Jake takes your
  notebook.
- The sequence: viewfinder → shutter and flash on "picture" → upload → reels → a quiz answered right.
- "unspool.cc" and "take a picture → reels + quizzes" are on screen for 5.4 s; the phone's footer also reads unspool.cc.

**Facts on screen** (biology, true; they match the app's own photosynthesis topic in `src/lib/topics/science.ts`):
- Light, water and CO₂ in; glucose and oxygen out.
- The light reactions happen in the thylakoids and make ATP and NADPH.
- The Calvin cycle spends that ATP and NADPH to build sugar from CO₂ (quiz: "Which stage builds the sugar?", answer Calvin cycle).

**Story, not claims:** the 94, the 86 and the extra credit are part of the story, not results anyone is promised. The only product
claim is that you take a picture of your notes and Unspool turns them into reels and quizzes, which is true of the app.

**Teen-safe:** invented characters only, no swearing, nothing sexual, no violence or threats, no real groups. The anger is the
unfairness: a lie, a stolen notebook, stolen credit, a reward for someone else's work.

## Voice

- **ElevenLabs `eleven_v4`, three takes, each made once by `gen-take.py`.** It refuses to make a take twice, and sends
  `xi-api-key: placeholder`; the proxy adds the real key and no key is stored.
  - **Narrator:** "Teke — Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`), stability 0.5, similarity 0.8, style 0.3.
    `voice-take.mp3`, 61.04 s as read, word times in `words-take.json`.
  - **Jake:** "Liam" (`TX3LPaxmHKxFdv7VOQHJ`), same settings. `voice-take-jake.mp3`, 3.04 s, word times in `words-take-jake.json`.
  - **Opener** (2026-12-10): the narrator's voice and the same model and settings, "You guys chose: take the hoodie."
    `voice-take-open.mp3`, 2.43 s, word times in `words-take-open.json`.
- **ElevenLabs characters spent: 1,016** (946 + 38, + 32 for the opener). No other takes were made.
- **`build-vo.py` keeps every sentence it uses as read (rule 6):**
  - It puts the opener take first (0.9 dB quieter, to match the story take's level), then the story take from "So you grab
    it", cut at the quietest 10 ms of the silence after "go." (2.69 s into the take). The cut sentence's nine word slots stay
    in `web/tl.js` (the opener's six words, then three empty ones), so every word number in the page and `mix.py` from "So"
    on is unchanged.
  - It cuts only inside silence (−33 dB, 10 ms fades), shortening 24 pauses to 0.24 s. A slightly longer beat is kept before the
    turns ("But something", "Then Mr.", "Thursday,", "But here's", "So on", "Do you", …).
  - It speeds the narrator up 1.12x with rubberband (pitch kept; the cap is 1.15x).
  - It opens a gap after "incredible." and puts Jake's take in it at its own speed (28.53–31.49 s).
  - It writes `vo.wav` (voice ends at 53.95 s) and `web/tl.js`.

## Music and sound

`mix.py` is the walk cut's mix re-timed to this take. Everything is synthesised; there is no outside audio.
- **Bed:** a D minor drone and a low heartbeat (84 → 100 from the note → 112 from the announcement, silent for the Unspool beat,
  96 into the final, 120 from "Jake gets", 126 on the choice).
- **Story sounds:**
  - footsteps as you walk out;
  - a paper rustle for the note;
  - sub hits with reverse swells on 16 twists (the poll pick, crinkles, laughed, answered, ten points, gone, scribbled, Jake's
    name, the end of Jake's lie, Even Mia, 86, plus, top, proud, thanks, the choice);
  - a shimmer on the sepia flashback;
  - a clapping crowd that thins out under "But here's what Jake doesn't know".
- **Phone:** a pop for her chat, the shutter on "picture", a soft reel swipe, the quiz tap with a "correct" ding, a pop for her
  story and the sticker, a buzz and a two-tone ding for Jake's text.
- **Lift:** a brighter triad and arpeggio, which start only after the word "Unspool".
- **Grades:** a bright chime on your 94, a dull pop on Jake's 86, a slap for the +10 sticker and a sour two-note on his 96.
- **Ending:** a held suspense chord under the choice, card pops, and a chime on the sign.
- **Kept clean:** no effect plays from "and" to "turns" (37.40–38.13 s), and the bed dips there, so "Unspool" stays clear.
- **Levels:** the bed ducks under the voice. Loudness comes from measuring, applying gain, then a 4x-oversampled limiter at −3.3 dBFS.

## Build

```
D=brand/ads/the-text-part-5
brand/ads/tools/.venv/bin/python $D/gen-take.py ...   # done once per voice; refuses to run again (the takes exist)
brand/ads/tools/.venv/bin/python $D/build-vo.py       # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py            # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl       # frames/ (1715; empty frames/ first: it skips frames that exist)
bash brand/ads/tools/encode.sh $D the-text-part-5     # brand/social/unspool-ad-the-text-part-5.mp4 + brand/social/full-frame/ copy
```

## Checks

**Re-cut with the "You guys chose" opener (2026-12-10),** on the final file `brand/social/unspool-ad-the-text-part-5.mp4`:
- **File:** 57.167 s, 720x1280, 30 fps (1715 frames), H.264 + AAC, 8,980,358 bytes. Full-frame copy 9,706,628 bytes. Every
  frame was rendered again (all shots after the opener sit 0.28 s earlier).
- **Loudness:** −14.1 LUFS integrated, true peak −3.0 dBFS, LRA 1.8 LU (ffmpeg ebur128 on the encoded mp4).
- **Frames looked at** (posted 86% copy): 0.05, 0.9, 1.6, 2.3, 3.9, 36.8, 37.6, 39.4, 52.5 and 55.5 s. The PREVIOUSLY card
  shows from frame 0, captions "YOU GUYS CHOSE:" then "TAKE THE HOODIE." (red) as B ticks; the grab shot starts at 2.11 s;
  the snap beat, the choice and the sign are as before. Nothing is clipped.
- **Transcript of the final audio** (ElevenLabs scribe_v1): "You guys chose take the hoodie. So, you grab it and walk out. No
  questions. But something crinkles in the pocket, …" then the story as below ("picture" at 36.56 s, "Unspool" at 37.68 s,
  "reels" at 38.74 s: "Every night, you take a picture of your notes, and Unspool turns them into reels and quizzes"). This
  pass heard "You never laugh" for "You never laughed" (the same take, unedited; the previous pass heard "laughed").

**The first cut (2026-12-09, opening "Most of you said: take the hoodie and go."):**
- **File:** 57.433 s, 720x1280, 30 fps (1723 frames), H.264 + AAC, 9.04 MB (9,039,496 bytes). The full-frame copy is
  `brand/social/full-frame/unspool-ad-the-text-part-5.mp4` (9,780,321 bytes).
- **Loudness:** −14.1 LUFS integrated, true peak −2.7 dBFS, LRA 1.7 LU (ffmpeg ebur128 on the encoded mp4; `mix.wav` measured
  −14.1 LUFS and −3.2 dBFS before the AAC encode).
- **Frames looked at,** about every 1.5–2 s from 0 to 57.3, plus every shot start, the shutter (36.9–37.1), the upload, the reels
  and the quiz.
  - The posted (86% safe-zone) file was checked at 1.0, 10.9, 25.0, 37.0 and 52.5 s.
- **Fixed after looking:**
  - You walked out of the grab shot at once and Jake was off-frame, so the shot is now wider and the walk slower. The desk in front
    of the library table is hidden in library shots.
  - The poll cards faded in, so frame 0 had no poll; they now show from frame 0. "GO" wrapped onto its own line, and the board text
    showed through behind PREVIOUSLY.
  - The announcement on the board ran off both sides of the portrait frame; it is shortened and fitted.
  - The caption sat on Mr. Hale in the announce shot, and on the notebook in "these are incredible".
  - The claps shot missed Jake; it is now diagonal from the front corner.
  - The close-ups of you, Jake and Mia were too tight or sat too low.
  - The notebook hid Jake's face in Mia's story selfie.
  - The leaderboard title wrapped, and the +10 sticker covered "JAKE" on the grade card.
  - The blurred phone in your hand sat under the captions in the phone shots and in the choice shot. You hold no phone there now.
- **Now:** nothing is clipped or overlapping, and the captions stay clear of every phone.
- **Transcript of the final audio** (ElevenLabs speech-to-text, scribe_v1, on the encoded mp4's audio): "Most of you said, "Take the hoodie and go." So, you grab it and walk out. No questions. But something crinkles in the pocket, a note from Mia. "Jake said you laughed when I said sorry. You never laughed. You never even answered." Then Mr. Hale announces, "The best bio notes get copied for the whole class, plus 10 points extra credit." You open your bag. Your notebook's gone. You left it on the library table. Thursday, there it is, on Mr. Hale's desk, your name scribbled out, Jake's name on top. "Jake, these are incredible." Thanks. I stayed up all week on these. The whole class claps, even Mia. But here's what Jake doesn't know. Every night, you take a picture of your notes, and Unspool turns them into reels and quizzes. So, on Friday, you crush the bio final, 94. Jake gets 86, plus your 10 points, top of the class. Then Mia posts, "So proud of him." And Jake texts you, "Thanks for the notes, bro." Do you expose him in the group chat or tell Mr. Hale? [music]"
  - It contains "Unspool" (heard at 37.96–38.36 s), "take a picture of your notes" (picture at 36.84 s) and "reels and quizzes"
    (39.02–39.90 s), inside the story (rule 0, `says_snap_line: true`).
  - Every word of both scripts is there. The only differences are punctuation, numerals ("10", "94", "86") and the transcript's
    quote marks running Mia's note into the next two sentences.
- **AI label:** a realistic AI voiceover and AI-built 3D animation, so `ai_generated` is true (see `ads-entry.json`). There is no AI
  video or image generation.
- **Not done here** (by request): no entry was added to `social/ads.json` (the entry to add is `ads-entry.json`), `social/log.json`
  is untouched, and nothing is committed.
