# The group project (27.9 s)

An original standalone skit in the **format** of a reel the owner sent on 2026-12-08: grind vs slacker, an unfair ending,
3.2 M likes. Only the format is borrowed: a narrator, hard cuts every 1–2 s, big centred captions, and an ending that rewards
the one who did nothing. None of that reel's words, characters, art, audio or twist are used.

Written to brand/ads/HOOKS.md and **rule 0** of brand/ads/README.md (owner rule, 2026-12-08: "PUT IT IN THE STORY"):
- **A lived moment in second person in the first 2 s:** "Group project. Four people.", with the four of you at the front
  desks and name tags popping in.
- **Unspool is inside the story.** Jake never saw the slides, but the night before he took a picture of *your* notes, and
  Unspool turned them into reels and quizzes. That is how the slacker answers perfectly. The line is said by the narrator
  as part of the plot, with "unspool.cc" and "take a picture → reels + quizzes" on screen for 3.7 s. It is not the
  punchline: the story carries on to the unfair grade and the note.
- **Escalation:** the chat dies → you make all 12 slides → 2 a.m. → Jake has never seen them → he snaps your notes →
  he answers perfectly → he gets the better grade.
- **An unfair, ironic ending that calls back to the opening:** the note blames *you* for the "group", and the group chat that
  was dead at the start wakes up to take the credit.

Cast (our low-poly 3D cast): you (blue hoodie), Jake (red hoodie, spiky hair), Sam (yellow, curly hair) and Ava (purple, bun)
as the other two group members. Also the teacher (grey hair, glasses) and three classmates in the audience.

## Script (narrator, one take)

> Group project. Four people. The group chat goes silent for two weeks. You make all twelve slides. At two a.m.
> Presentation day. Jake has never seen the slides. But last night he took a picture of your notes, and Unspool turned
> them into reels and quizzes. The teacher asks one question. Jake answers it perfectly. Grades come out. Jake gets an A.
> You get a B. Teacher's note: "let your group contribute more."

On screen only, not spoken:
- Jake in the group chat, "good work team 💪", then Sam "we ate 🔥" and Ava "best group fr".
- The end card "unspool.cc · turn your notes into reels · your first reel is free".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | classroom: the four of you at the front desks, board "GROUP PROJECT · 4 people · 12 slides · due in 2 weeks"; YOU / JAKE / SAM / AVA name tags pop in on "Four" | (0.08) Group project. Four people. |
| 2.10 | you on your bed at night, phone up; chat "Bio Group": your "ok who's doing which slides?", "Read by 3"; DAY 1 → DAY 14 counter, "no new messages" | (2.16) The group chat goes silent for two weeks. |
| 4.53 | over your shoulder at the desk: the laptop slide counts up (SLIDE 1 / 12 → 12 / 12), cans pile up | (4.59) You make all twelve slides. |
| 6.22 | 2:00 AM: the wall clock, you slumped over the laptop | (6.28) At two a.m. |
| 7.11 | PRESENTATION DAY: the four of you at the front, slide 1 "PHOTOSYNTHESIS" up, the teacher seated to the side | (7.17) Presentation day. |
| 8.34 | Jake turns and squints at slide 1, "?" | (8.40) Jake has never seen the slides. |
| 10.09 | LAST NIGHT · 11:48 PM: Jake on his bed (purple room, GG poster), a page of your notes on the bed ("▲ YOUR NOTES"), phone over it | (10.15) But last night… |
| 10.91 | his phone, front on, over your notes: viewfinder "Take a picture" over the page, shutter and flash on "picture" (11.38) | (10.97) …he took a picture of your notes, |
| 12.15 | closer: "Turning your photo into reels + quizzes…" → "Reels + quizzes ready ✓" → the reels (PHOTOSYNTHESIS, LIGHT REACTIONS) | (12.21) and Unspool turned them into reels… |
| 13.88 | closer still: QUIZ · 1 of 5, "Where does the Calvin cycle run?", he taps **Stroma ✓** | (13.94) …and quizzes. |
| 14.62 | the teacher, bubble "Where does the Calvin cycle happen?" | (14.68) The teacher asks one question. |
| 16.48 | Jake, bubble "In the stroma. It runs on ATP and NADPH."; you beside him, sweating | (16.54) Jake answers it perfectly. |
| 18.15 | you at your laptop at night, grade card "GRADES · BIO": Jake **A** (green) | (18.21) Grades come out. Jake gets an A. |
| 20.08 | closer, from the side: You **B** (red) | (20.14) You get a B. |
| 21.19 | slow push in on your face; teacher's comment card "“Let your group contribute more.” B" | (21.25) Teacher's note: let your group… |
| 22.67 | extreme close-up, the glare | (22.73) …contribute more. |
| 24.57 | the group chat wakes up: Jake "good work team 💪", Sam "we ate 🔥", Ava "best group fr" | (none) |
| 26.32 | end card: unspool.cc · turn your notes into reels · your first reel is free | (none) |

From 10.91 to 14.62 s (3.7 s), the top of the frame shows "unspool.cc" in a lime chip and "take a picture → reels + quizzes"
under it. The phone's own footer also reads unspool.cc.

Captions are big, bold, all-caps and centred, 2–4 words at a time, with the spoken word in a green box. Timing comes from the
take's own word times. Chunks start on words 0, 2, 4, 7, 9, 12, 14, 17, 20, 22, 25, 28, 31, 35, 38, 40, 43, 46, 49, 51, 54, 55,
58, 62, 66, 68 and 71. While the phone is on screen the captions sit lower (top 945 px) so they don't cover it. "two a.m." shows
as "2 A.M." and the note is in quotes.

## Voice, music, facts

- **Voice:** ElevenLabs eleven_v4, one take of the whole script, read once. The voice is "Teke — Documentary Narrator"
  (`QlCjkPJUp6HlitA0KpSD`). The take is `voice-take-v2.mp3` (409 characters, 73 words, 27.76 s as read), with word times
  in `words-take-v2.json`.
  - `build-vo.py` keeps every word as read (rule 6). It cuts only inside silence (−33 dB, 10 ms fades) to shorten pauses to
    0.22 s. It keeps a slightly longer beat before "But last", "The teacher", "Jake answers", "Grades come", "You get" and
    "Teacher's note" for comic timing. It then speeds the take up 1.12x with rubberband (pitch kept; the cap is 1.15x).
  - The voice ends at 23.69 s. `build-vo.py` writes `vo.wav` and `web/tl.js`; the page and `mix.py` time every cut, caption
    and sound from those.
  - The first take (`voice-take.mp3`, `words-take.json`, 314 characters) was made before rule 0 and is no longer used. It is
    kept for the record; `gen-take.py` refuses to make any take twice. ElevenLabs characters spent on this ad: 409 + 314 = 723.
- **Music and sound:** `mix.py`, all synthesised here; no outside audio and no trend sound.
  - Bed: a plucked-marimba loop (C–Am–F–G, 112 BPM) with a soft bass. It drops out for the dead two weeks, comes back for
    the slides, and goes a step lower and sneakier in Jake's room.
  - Classroom: murmur on the hook and the presentation, and a projector hum, but not in Jake's room.
  - Dead chat: a "send" whoosh, crickets, and a tick each time the day counter turns over.
  - Slides and 2 a.m.: keyboard taps with a click per slide, three clock ticks at 2 a.m.
  - Snap beat: the phone shutter on "picture", a small lift after "Unspool", two reel swipes, and the quiz tap with a "correct"
    ding.
  - Classroom beats: questioning plucks on "never" and "one", and a smug sparkle on "perfectly".
  - Grades and ending: a bright ding on "A", a low thud on "B", a descending "deflate" sting under the teacher's note, three
    message pops when the chat wakes up, and a chime on the end card.
  - The bed ducks under the voice. Loudness is set by measuring, applying gain, then a 4x-oversampled limiter at −3.3 dBFS,
    which leaves headroom for the AAC encode.
  - Upload ticks were tried during the snap beat and removed: they masked the "sp" of "Unspool" (the transcript heard
    "Unschool").
- **Facts:**
  - The reels and the quiz on Jake's phone come from the notes page. They match the app's own photosynthesis topic
    (`src/lib/topics/science.ts`):
    - Light, water and CO₂ go in; glucose and oxygen come out.
    - The light reactions happen in the thylakoids and make ATP and NADPH.
    - The Calvin cycle runs in the stroma and uses that ATP and NADPH to build sugar. The quiz asks where it runs (answer:
      stroma), and Jake's answer in class is the same fact.
  - Product claims, all true of the app:
    - Take a picture of your notes and Unspool turns them into reels and quizzes.
    - The end card says "your first reel is free".
- **Rule 4 (when Unspool appears, show the snap-a-page beat):** done. Viewfinder over the page → shutter → upload → a reel →
  a quiz card answered right.
- **Teen audience:** school, a group chat, grades. Nothing romantic, sexual or violent.
- **AI label:** a realistic AI voiceover (ElevenLabs) and AI-built 3D animation, so ai_generated is true (see `ads-entry.json`).
  No AI video or image generation: every frame is our own three.js scene.

## Build

```
D=brand/ads/the-group-project
brand/ads/tools/.venv/bin/python $D/build-vo.py      # vo.wav + web/tl.js (from voice-take-v2; never regenerate a take)
brand/ads/tools/.venv/bin/python $D/mix.py           # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl      # frames/
```

Then encode. `encode.sh` also writes a full-frame copy to `brand/social/full-frame/`, which was outside this build's write scope.
So the same two ffmpeg passes were run with the full-frame copy kept in a temporary folder.
`bash brand/ads/tools/encode.sh $D the-group-project` gives the identical result plus that copy.

## Checks

Run on the final file `brand/social/unspool-ad-the-group-project.mp4`:
- **File:** 27.915 s, 720x1280, 30 fps (838 frames rendered), H.264 + AAC, 4.4 MB.
- **Loudness:** −14.2 LUFS integrated, true peak −3.0 dBFS, measured with ffmpeg ebur128 on the encoded mp4 (target −14, under −1).
- **Frames looked at:**
  - Opening: 0.5 s (hook, board readable), 1.6 (name tags clear of the board), 3.4 (dead chat, DAY 6), 5.4 (slide counter),
    6.6 (2:00 AM, clock clear of the tag), 7.6 (presentation day), 9.3 (Jake squints).
  - Snap beat: 10.5 (LAST NIGHT, "▲ YOUR NOTES" on the page), 11.2 (viewfinder over your notes), 11.6 (upload), 12.6 (reels +
    quizzes ready), 13.4 (a reel), 13.7, 13.95, 14.3 and 14.6 (the quiz, the tap on Stroma ✓, the cut to the teacher).
  - Rest: 15.5 (the teacher's question), 17.3 (Jake's answer), 19.2 (A), 20.6 (B), 21.9 (the note), 23.4 (glare), 25.6 (the chat
    wakes up) and the last frame (end card).
  - Nothing clipped. In the first full render, "take a picture → reels + quizzes" overlapped the top of the phone in the quiz
    shot, so that camera was pulled back and frames 416–439 rendered again.
  - "unspool.cc" and "take a picture → reels + quizzes" are readable from 10.91 to 14.62 s (3.7 s), inside the 86% safe frame.
- **Transcript of the final audio** (ElevenLabs speech-to-text, scribe_v1): "Group project, four people. The group chat goes
  silent for two weeks. You make all 12 slides. At 2:00 a.m., presentation day. Jake has never seen the slides, but last night
  he took a picture of your notes and Unspool turned them into reels and quizzes. The teacher asks one question. Jake answers it
  perfectly. Grades come out. Jake gets an A, you get a B. Teacher's note, "Let your group contribute more." [music]"
  - It contains "Unspool", "took a picture of your notes" and "reels and quizzes" (rule 0, `says_snap_line: true`).
  - 73 words, the same 73 as the script and the captions; the only differences are the numerals 12 and 2:00.
  - Every caption word starts within 0.18 s of where the transcriber hears it.
