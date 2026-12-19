# The Answer Key · Part 1 (65.1 s)

Part 1 of a new story series, `the-answer-key`: a voice-acted 3D school drama with no narrator.

**Opens with "You guys chose: follow Chloe."** (re-cut 2026-12-10 for the owner's 2026-12-09 rule in `brand/ads/README.md`,
Keys: every Instagram story opens with the narrator saying "You guys chose: <short direct action>."). This ad has no narrator,
so the line is Zoe's: one new ElevenLabs take in her voice (Jessica, eleven_v4, the same settings), `voice-take-open.mp3`. It
plays over a 2.5 s PREVIOUSLY poll card: "WHAT SHOULD ZOE DO?", A "Go home" / B "Follow Chloe", B turning red with a ✓ on
"follow". No vote counts or percentages: there was no real vote. Then the cut below plays unchanged, so every time in the
shot list is 2.50 s later in the posted file. It fits the first scene: Zoe followed Chloe, and the cold open is her finding
Chloe and Ethan at the copier.
- The card is its own small page, `opener/web/index.html`: the ad's choice-card rows, caption font and stroke, over the
  actual first frame of the reel, unblurred, only dimmed a little (brightness 0.92 and a light vignette), so the card cuts
  straight into the same shot (`opener/web/bg.jpg` = `frames/f00000.jpg`; the owner, 2026-12-10: "just over the actual
  first frame of the reel rather than black ... it would help with the hook"; `opener_bg: "first-frame"` in the entry).
  The first version sat on a blurred, darkened copy. Captions "YOU GUYS / CHOSE: /
  FOLLOW CHLOE." (yellow) sit where the story's captions sit.
- `opener.py` keeps every word of the take as read: it shortens only the pause after "chose:" (inside the silence, to
  0.30 s) and speeds it up 1.10x with rubberband, pitch kept, like Zoe's story lines. The voice comes in at 0.12 s and ends
  at 2.36 s.
- Under the card: the cold open's soft D minor felt piano (a low D and a slow arpeggio), the copier hum fading in, and the
  quiz's quiet "correct" ding when B is ticked. The voice sits at the level it has in `mix.wav` (the voice's gain in
  `mix.wav`, fitted against `vo.wav`). The bed and hum fade out over the last 0.25 s, under the cut.
- `opener.py assemble` puts the 75 card frames in front of the 1877 story frames (`cut/frames`, symlinks), joins
  `opener/open.wav` and the story's `mix.wav` as they are, and runs the same gain + 4x-oversampled −3.3 dBFS limiter over
  the whole (the gain came out at +0.00 dB).

**Format note: format only, from an owner-supplied reel.** The owner sent a 72 s voice-acted cartoon 3D drama. We
borrowed only its format:
- a cold open on the climax, then a cut back ("12 HOURS EARLIER");
- no narrator, with distinct character voices;
- a villain you love to hate and a loyal best friend nobody will believe;
- a ticking clock;
- a full-screen choice card ("WHAT SHOULD ZOE DO?" with A / B / C · Your idea) to drive comments;
- 1–2 word, big, bold, all-caps captions with the key word in yellow.

None of that reel's words, characters, setting or twist are used, and its file was not opened. The story, the
characters' lines and every frame are our own.

Rule 0 / rule 4 (brand/ads/README.md): Unspool is inside the story. Leo explains how he studied: "Last night I took a
picture of my notes, and Unspool turned them into reels and quizzes." While he says it, his phone plays the
snap-a-page beat, with "unspool.cc" and "take a picture → reels + quizzes" on screen. The story then carries on to the
betrayal and the choice.

## Script (dialogue only, read exactly as written)

> **[COLD OPEN: the copier room at night, Chloe and Ethan by the glowing copier, Zoe in the doorway]**
> CHLOE: Nobody checks the copier room after six.
> ZOE: You're copying the final? Tonight?
> **[TITLE CARD: 12 HOURS EARLIER]**
> **[the library, day]**
> LEO: Ten years, Zoe, and you still quiz me before every test.
> ZOE: Somebody has to. You're getting valedictorian, Leo.
> LEO: Last night I took a picture of my notes, and Unspool turned them into reels and quizzes. I did every single one.
> ZOE: Nerd.
> LEO: Can you give this to Mr. Hart for me? It's my extra-credit lab. Tell him thanks for everything.
> ZOE: Of course. Go study, future valedictorian.
> **[the hallway: Chloe blocks Zoe]**
> CHLOE: Cute. Stay out of my way tomorrow, Zoe. You're just his sidekick.
> **[the copier room at night, the cold open continued]**
> ZOE: Ethan? You're Leo's lab partner. How could you do this to him?
> CHLOE: We're not just copying it. A copy goes in Leo's locker. When they find it, he's done.
> ETHAN: Tell anyone, and who do you think they check first? His best friend.
> **[the exam room next morning, 7:55]**
> ZOE: The final starts in five minutes. If I say something, they search Leo's locker first.
> **[heartbeat sting → CHOICE CARD → "Made with UNSPOOL.CC · FOLLOW FOR PART 2" sign]**

On screen only:
- Tags: "9:14 PM", "12 HOURS EARLIER", "THE LIBRARY · 9:14 AM", "LAST NIGHT · 11:02 PM", "THE HALLWAY · 2:40 PM",
  "BACK TO TONIGHT · 9:16 PM" and "NEXT MORNING · 7:55 AM".
- Name tags on each character's first appearance; Ethan's reads "ETHAN · LEO'S LAB PARTNER".
- The choice card: "WHAT SHOULD ZOE DO?", A "Tell Mr. Hart now", B "Get the copy out of Leo's locker", C "Your idea",
  then "comment below 👇".

## Characters (our low-poly 3D cast, three.js; no AI image or video generation, no real person's likeness)

| character | look | voice |
|---|---|---|
| Zoe, the loyal best friend | green hoodie, curly hair | Jessica |
| Leo, hardworking, Zoe's best friend since first grade | glasses, blue sweater with a shirt collar | Toby |
| Chloe, the rival (second for valedictorian) | blonde ponytail, pink cardigan over a white top | Laura |
| Ethan, Leo's lab partner | black hoodie | Will |
| Mr. Hart, the chemistry teacher | grey hair, shirt and red tie, holding the sealed CHEM FINAL envelope | seen, not voiced |

There are four extras in the exam room. The cast builder is the rounded one from the-group-project, plus a ponytail
style and talking faces: the speaker's mouth opens on each word, timed from the take.

## Shot list (t = start, from the takes' word times; every cut sits on a word)

| t (s) | len | shot | voice |
|---|---|---|---|
| 0.00 | 1.41 | copier room at night, wide: the copier's scan light sweeps, copies pile up, Ethan holds a stack; tags 9:14 PM, CHLOE, ETHAN | CHLOE: Nobody checks the… |
| 1.41 | 1.79 | Chloe close-up, smug, copier panel "COPYING 38 / 120" behind | …copier room after six. |
| 3.20 | 1.42 | **the reveal**: Zoe in the lit doorway, shocked (sting) | ZOE: You're copying the final? |
| 4.62 | 1.29 | Chloe and Ethan whip round, caught | Tonight? |
| 5.92 | 1.45 | **12 HOURS EARLIER** title over the blurred room, rewind streaks (whoosh) | – |
| 7.37 | 2.22 | library wide, Leo and Zoe at a table, Zoe with flash cards; LEO / ZOE tags | LEO: Ten years, Zoe… |
| 9.59 | 2.05 | Leo close-up | …you still quiz me before every test. |
| 11.64 | 1.20 | Zoe close-up, grinning | ZOE: Somebody has to. |
| 12.83 | 2.14 | two-shot, Zoe points at Leo | You're getting valedictorian, Leo. |
| 14.98 | 1.44 | LAST NIGHT · 11:02 PM: Leo at his desk, phone over his chem notes, viewfinder "Take a picture", shutter and flash on "picture" (16.02) | LEO: Last night I took a picture… |
| 16.42 | 2.47 | closer: "Turning your photo into reels + quizzes…" → "Reels + quizzes ready ✓" → the reel LIMITING REAGENTS (17.25) | …of my notes, and Unspool turned them into reels |
| 18.89 | 1.91 | the quiz: "Which reactant runs out first?", tap on **The limiting reagent ✓**, then "5 of 5 done ✓" on "every" | and quizzes. I did every single one. |
| 20.80 | 1.52 | library, Zoe close-up, teasing | ZOE: Nerd. |
| 22.32 | 1.81 | two-shot, Leo slides the EXTRA CREDIT LAB folder across the table | LEO: Can you give this to Mr. Hart for me? |
| 24.12 | 1.38 | the folder held up: "EXTRA CREDIT LAB · Leo · Chem · P2 · for Mr. Hart" | It's my extra-credit lab. |
| 25.51 | 1.57 | Leo close-up, warm | Tell him thanks for everything. |
| 27.08 | 1.01 | Zoe close-up with the folder | ZOE: Of course. |
| 28.08 | 2.25 | wide, Leo walks off, Zoe salutes | Go study, future valedictorian. |
| 30.33 | 0.91 | THE HALLWAY · 2:40 PM: Zoe walks with the folder, Chloe steps in, arms crossed; LEO's locker plate behind | CHLOE: Cute. |
| 31.25 | 1.65 | Chloe close-up | Stay out of my way tomorrow, Zoe. |
| 32.89 | 1.09 | Chloe, closer and lower | You're just his sidekick. |
| 33.98 | 1.00 | Zoe close-up, hurt (reaction) | – |
| 34.98 | 0.78 | BACK TO TONIGHT · 9:16 PM: Ethan close-up, hood up; ETHAN · LEO'S LAB PARTNER | ZOE: Ethan? |
| 35.77 | 1.60 | Zoe close-up, angry | You're Leo's lab partner. |
| 37.36 | 1.64 | wide from behind Chloe: Zoe stepped in from the door, confronting them | How could you do this to him? |
| 39.00 | 1.51 | Chloe close-up, arms crossed | CHLOE: We're not just copying it. |
| 40.52 | 1.71 | insert (desaturated): a copy of the CHEM FINAL slides into the locker marked LEO | A copy goes in Leo's locker. |
| 42.22 | 2.12 | Chloe close-up, smirk to grin | When they find it, he's done. |
| 44.34 | 3.00 | Ethan steps forward, low angle, flat | ETHAN: Tell anyone, and who do you think they check first? |
| 47.34 | 1.23 | Zoe extreme close-up, the penny drops | His best friend. |
| 48.57 | 2.17 | NEXT MORNING · 7:55 AM: exam room wide, CHEM FINAL / starts 8:00 AM on the board, the clock above it (second hand ticking), Mr. Hart with the sealed envelope, students walking in | ZOE: The final starts… |
| 50.74 | 1.02 | Leo turns round and waves at Zoe, smiling | …in five minutes. |
| 51.76 | 1.09 | Chloe turns round, smirking | If I say something, |
| 52.85 | 2.31 | slow push in on Zoe, sweating; a red vignette and the heartbeat sting as the voice ends | they search Leo's locker first. |
| 55.16 | 4.80 | **CHOICE CARD**: WHAT SHOULD ZOE DO? A / B / C rows pop in, "comment below 👇", over a blurred Zoe (heartbeat) | – |
| 59.96 | 2.60 | Zoe holds the sign "Made with UNSPOOL.CC · take a picture → reels + quizzes", FOLLOW FOR PART 2 | – |

From 15.08 to 20.80 s (5.7 s), the top of the frame shows "unspool.cc" in a lime chip with "take a picture → reels +
quizzes" under it, inside the 86% safe frame. The phone's own footer also reads unspool.cc.

Captions come from the takes' word times: 1–2 words at a time, all caps, white with a black stroke, and the key word in
yellow. A chunk breaks at punctuation and holds two words only when they fit in 12 characters. While the phone is on
screen the captions sit lower (top 1035 px instead of 830) so they don't cover it. Captions are off during the title,
the choice card and the sign.

## Voices (ElevenLabs only, one take per voice, never regenerated)

The model is eleven_v4. Each take is that character's lines in story order, read once as one text (a paragraph break
between the lines). `gen-take.py` is the-text-part-4's script; it refuses to make any take twice. The voices were chosen
from GET /v1/voices and compared on their free preview clips (median pitch, pitch spread and timbre distance; no
credits spent):

| character | voice | id | take | characters |
|---|---|---|---|---|
| Zoe (warm, earnest) | Jessica – Playful, Bright, Warm | `cgSgspJ2msm6clMCkdW9` | `voice-take-zoe.mp3`, 6 lines | 289 |
| Leo (gentle, nerdy) | Toby – Young & Friendly, Storytelling (mellowest timbre, very unlike Will's) | `9rsicjjKdYCqJToSadMQ` | `voice-take-leo.mp3`, 3 lines | 267 |
| Chloe (cold, smug) | Laura – Enthusiast, Quirky Attitude (sassy) | `FGY2WhTYpPnrIDTdsKH5` | `voice-take-chloe.mp3`, 3 lines | 194 |
| Ethan (low, flat) | Will – Relaxed Optimist (the flattest young male voice, 2.3 semitones of spread) | `bIHbv24MWmeRgasZH58o` | `voice-take-ethan.mp3`, 1 line | 68 |
| Zoe, the opener (2026-12-10) | Jessica (as above) | `cgSgspJ2msm6clMCkdW9` | `voice-take-open.mp3`, "You guys chose: follow Chloe." | 29 |

**ElevenLabs characters spent: 847** (289 + 267 + 194 + 68 for the story, + 29 for the opener take), plus the final
transcriptions.

`build-vo.py` copies the-text-part-4's pattern and keeps every sentence as it was read (rule 6):
- In each take it shortens pauses longer than 0.22 s, cutting only inside silence (−33 dB, 10 ms fades).
- It speeds each take up with rubberband, pitch kept: 1.10x, and 1.05x for Ethan.
- It cuts each take into its lines at the quietest 10 ms between them (−54 to −93 dB under the peak).
- It lays the lines out in story order with short gaps: 0.22–0.45 s between lines, 2.1 s for the title card, 0.95 s for
  the cut back to the copier room and 1.25 s for the exam room.
- It writes `vo.wav` and `web/tl.js`; the voice ends at 54.51 s.

No line is rebuilt word by word.

## Sound (`mix.py`, all synthesised; no outside audio)

- Piano bed: a soft, tense felt piano in D minor (Dm–Bb–Gm–A, 66 BPM), a slow arpeggio over a low pedal. It is sparse
  in the cold open, a touch fuller in the library and only the high notes in Leo's room at night. It is tense in the
  hallway and the copier room (with a soft sub pulse on every beat), thins out in the exam room, then **drops to a
  heartbeat** under the choice card. A soft open chord plays on the sign.
- Ambience:
  - a copier hum (60/120/180 Hz plus a scan sweep timed with the glass light on the page) in the copier-room scenes;
  - library room tone with an occasional page turn;
  - a very quiet night room tone in Leo's room;
  - hallway murmur and exam-room murmur.
- Effects:
  - a sting on the cold-open reveal (sub drop and a dissonant piano cluster as Zoe appears);
  - a rewind whoosh with tape blips on "12 HOURS EARLIER";
  - the shutter on "picture", a quiet "correct" ding on the quiz, a soft chime on "every single one";
  - a pluck on "Nerd.", a paper slide on the folder and into the locker;
  - low hits on "sidekick", "he's done" and "His best friend";
  - a ticking clock (tick-tock every half second) from 7:55 until the voice ends;
  - a heartbeat sting, then the heartbeat.
- Under "Unspool" (17.0–17.9 s) the bed and ambience duck by a further 75% and no effect plays; the shutter is
  asserted to land before it. An earlier ad's transcript heard "Unschool".
- Mastering: the bed ducks under the voice. Loudness is set like the-group-project/mix.py: measure, gain to −14 LUFS,
  then a 4x-oversampled limiter at −3.3 dBFS.

## Facts

- The chemistry on Leo's notes, the reels and the quiz is real:
  - The limiting reagent is the reactant that runs out first and limits how much product forms.
  - In 2H₂ + O₂ → 2H₂O, 4 mol of H₂ needs only 2 mol of O₂. With 3 mol of O₂, H₂ runs out first and 1 mol of O₂ is
    left over as the excess reagent.
  - The quiz asks "Which reactant runs out first?" and the answer is the limiting reagent.
- Product claim, true of the app: take a picture of your notes and Unspool turns them into reels and quizzes.
- Teen audience: school, a test, a locker, friendship. No romance, nothing sexual, no violence, no swearing.
- AI label: realistic AI voices (ElevenLabs) and AI-built 3D animation, so ai_generated is true (see `ads-entry.json`).
  No AI video or image generation.

## Build

```
D=brand/ads/the-answer-key-part-1
brand/ads/tools/.venv/bin/python $D/build-vo.py      # vo.wav + web/tl.js (from the four takes; never regenerate a take)
brand/ads/tools/.venv/bin/python $D/mix.py           # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl      # frames/ (1877)
brand/ads/tools/.venv/bin/python $D/opener.py           # opener/web/tl.js + opener/open.wav (from voice-take-open.mp3)
node brand/ads/tools/render-fresh.mjs $D/opener 6       # opener/frames/ (75)
brand/ads/tools/.venv/bin/python $D/opener.py assemble  # cut/frames (75 + 1877) + cut/mix.wav
bash brand/ads/tools/encode.sh $D/cut the-answer-key-part-1   # brand/social/unspool-ad-the-answer-key-part-1.mp4 + the full-frame copy
```

The story cut alone (before the opener) was encoded with the same two ffmpeg passes as `brand/ads/tools/encode.sh`.

## Checks (on the final file `brand/social/unspool-ad-the-answer-key-part-1.mp4`)

**Re-cut with the opener (2026-12-10):**
- **File:** 65.058 s, 720x1280, 30 fps (1952 frames: 75 card + 1877 story), H.264 + AAC, 11,698,644 bytes (first-frame card). The full-frame
  copy is `brand/social/full-frame/unspool-ad-the-answer-key-part-1.mp4`.
- **Loudness:** −14.1 LUFS integrated, true peak −2.9 dBFS, LRA 2.9 LU (ffmpeg ebur128 on the encoded mp4).
- **Frames looked at** (posted 86% copy): 0.1, 1.9 and 2.6 s (first-frame card), and 0.3, 1.9, 2.45, 2.6 and 3.6 s before. The card reads PREVIOUSLY / WHAT SHOULD ZOE DO? /
  A Go home / B Follow Chloe ✓ with the caption under it; it cuts to the copier room at 2.50 s. Nothing is clipped.
- **Transcript of the final audio** (ElevenLabs scribe_v1): "You guys chose Follow Chloe. Nobody checks the copier room
  after 6:00. You're copying the final tonight? …" and then the story exactly as below, including "Last night, I took a
  picture of my notes and Unspool turned them into reels and quizzes."

**The story cut before the opener (2026-12-09):**
- **File:** 62.558 s, 720x1280, 30 fps (1877 frames), H.264 + AAC, 11.5 MB (11,472,033 bytes).
- **Loudness:** −14.1 LUFS integrated, true peak −2.7 dBFS, LRA 2.9 LU. Measured with ffmpeg ebur128 on the encoded mp4
  (target −14, under −1).
- **Frames looked at:**
  - Every 1.5 s across the whole render, plus the shot changes in previews.
  - Fixed before the final render:
    - close-ups were far too tight for a portrait frame, so they were pulled back;
    - three wides had the camera inside or behind a character, so they were reframed or the character was hidden from
      that shot;
    - Leo's phone covered his eyes, so it was lowered;
    - the exam clock was off frame, so it was moved above the board;
    - Leo's wave crossed his face, so the arm now goes out;
    - the "LEO'S LOCKER" tag sat on the locker's LEO plate, so the tag was dropped.
  - Fixed after the final render (frames 669–766 rendered again): the captions sat on the folder's label in the
    hand-off. Leo now slides the folder across the table, and the folder close-up is framed higher.
  - Nothing is clipped. Captions, tags, the chip and the choice-card rows stay inside the 86% safe frame.
- **Transcript of the final audio** (ElevenLabs speech-to-text, scribe_v1):
  "[continuous background music] Nobody checks the copier room after 6:00. You're copying the final tonight? 10 years,
  Zoe, and you still quiz me before every test. Somebody has to. You're getting valedictorian, Leo. Last night, I took a
  picture of my notes, and Unspool turned them into reels and quizzes. [notification sound] I did every single one. Nerd.
  Can you give this to Mr. Hart for me? It's my extra credit lab. Tell him thanks for everything. Of course. Go study,
  future valedictorian. Cute. Stay out of my way tomorrow, Zoe. You're just his sidekick. Ethan, you're Leo's lab partner.
  How could you do this to him? We're not just copying it. A copy goes in Leo's locker. When they find it, he's done. Tell
  anyone, and who do you think they check first? His best friend. The final starts in five minutes. If I say something,
  they search Leo's locker first. [music]"
  - It contains "Unspool", "picture of my notes" and "reels and quizzes" (rule 0, `says_snap_line: true`).
  - Every scripted line is there. The only differences are numerals ("6:00", "10") and the transcriber's punctuation.
  - The "[notification sound]" it notes is the quiz's "correct" ding.
  - 143 of the 146 caption words match a transcribed word. Every match starts within 0.17 s of where the transcriber
    hears it (mean 0.04 s). The other three are the numerals and "extra-credit".
