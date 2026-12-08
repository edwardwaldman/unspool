# The group project (24.1 s)

An original standalone skit in the **format** of a reel the owner sent on 2026-12-08 (grind vs slacker, unfair ending, 3.2 M
likes). Only the format is borrowed: a narrator, hard cuts every 1–2 s, big centred captions and an ending that rewards the one who
did nothing. None of that reel's words, characters, art, audio or twist are used. Written to brand/ads/HOOKS.md:
- **Entertainment first.** The product is never the punchline. Unspool is only on the end card.
- **A lived moment in second person in the first 2 s.** "Group project. Four people.", with the four of you at the front desks
  and name tags popping in.
- **Escalation.** The chat dies → you make all 12 slides → it's 2 a.m. → Jake has never seen them → he answers perfectly →
  he gets the better grade.
- **An unfair, ironic ending that calls back to the opening.** The note blames *you* for the "group", and the group chat that was
  dead in the opening wakes up to take the credit.

Cast (our low-poly 3D cast): you (blue hoodie), Jake (red hoodie, spiky hair), Sam (yellow, curly hair) and Ava (purple, bun)
as the other two group members, the teacher (grey hair, glasses) and three classmates in the audience.

## Script (narrator, one take)

> Group project. Four people. The group chat goes silent for two weeks. So you make all twelve slides. At two a.m.
> Presentation day. Jake has never seen the slides. The teacher asks one question. Jake answers it perfectly. Grades come out.
> Jake gets an A. You get a B. Teacher's note: let your group contribute more.

On screen only, not spoken: Jake in the group chat, "good work team 💪" (then Sam "we ate 🔥", Ava "best group fr"), and the
end card "unspool.cc · turn your notes into reels · your first reel is free".

## Shot list

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | classroom, the four of you at the front desks, board "GROUP PROJECT · 4 people · 12 slides · due in 2 weeks"; YOU / JAKE / SAM / AVA name tags pop in on "Four" | (0.08) Group project. Four people. |
| 2.18 | you on your bed at night, phone up; chat "Bio Group": your "ok who's doing which slides?", "Read by 3"; DAY 1 → DAY 14 counter, "no new messages" | (2.24) The group chat goes silent for two weeks. |
| 4.61 | over your shoulder at the desk: the laptop slide counts up (SLIDE 1 / 12 → 12 / 12), cans pile up | (4.67) So you make all twelve slides. |
| 6.65 | 2:00 AM: the wall clock, you slumped over the laptop | (6.71) At two a.m. |
| 7.56 | PRESENTATION DAY: the four of you at the front, slide 1 "PHOTOSYNTHESIS" up, the teacher seated to the side | (7.62) Presentation day. |
| 8.61 | Jake turns and squints at slide 1, "?" | (8.67) Jake has never seen the slides. |
| 10.39 | the teacher, bubble "Where does the Calvin cycle happen?" | (10.46) The teacher asks one question. |
| 12.32 | Jake, bubble "In the stroma. It runs on ATP and NADPH."; you beside him, sweating | (12.38) Jake answers it perfectly. |
| 14.04 | you at your laptop at night, grade card "GRADES · BIO": Jake **A** (green) | (14.10) Grades come out. Jake gets an A. |
| 16.15 | closer, from the side: You **B** (red) | (16.21) You get a B. |
| 17.40 | slow push in on your face; teacher's comment card "“Let your group contribute more.” B" | (17.46) Teacher's note: let your group… |
| 18.81 | extreme close-up, the glare | (18.88) …contribute more. |
| 20.78 | the group chat wakes up: Jake "good work team 💪", Sam "we ate 🔥", Ava "best group fr" | (none) |
| 22.53 | end card: unspool.cc · turn your notes into reels · your first reel is free | (none) |

Captions: big bold all-caps, centred, 2–4 words at a time (chunks start on words 0, 2, 4, 7, 9, 12, 15, 18, 21, 23, 26, 29, 32, 34,
37, 38, 41, 45, 49, 51, 54). The spoken word sits in a green box, timed from the take's own word times. "two a.m." shows as "2 A.M."
and the note is in quotes.

## Voice, music, facts

- **Voice:** ElevenLabs eleven_v4, one take, read once. The voice is "Teke — Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`):
  `voice-take.mp3`, with word times in `words-take.json`. That is 314 characters, 56 words and 23.52 s as read.
  - `gen-take.py` made it and refuses to make a take twice.
  - `build-vo.py` keeps every word as read (rule 6). It cuts only inside silence (−33 dB, 10 ms fades), shortening pauses to
    0.22 s, but keeps a slightly longer beat before "Jake answers", "Grades come", "You get" and "Teacher's note" for comic
    timing. It then speeds the take up 1.12x with rubberband (pitch kept; the cap is 1.15x). The voice ends at 19.91 s.
  - It writes `vo.wav` and `web/tl.js`, and the page and `mix.py` time every cut, caption and sound from those.
- **Music and sound:** `mix.py`, all synthesised here; no outside audio and no trend sound.
  - The bed is a plucked-marimba loop (C–Am–F–G, 112 BPM) with a soft bass. It drops out for the dead two weeks and comes back
    for the slides.
  - Classroom murmur plays on the hook and presentation day, and a projector hum under the presentation.
  - Dead chat: a "send" whoosh, crickets, and a tick each time the day counter turns over.
  - Slides and 2 a.m.: keyboard taps with a click per slide, three clock ticks at 2 a.m.
  - Presentation: questioning plucks on "never" and "one", and a smug sparkle on "perfectly".
  - Grades: a bright ding on "A", a low thud on "B".
  - Ending: a descending "deflate" sting under the teacher's note, three message pops when the chat wakes up, and a chime on the
    end card.
  - The bed ducks under the voice. Loudness is set by measuring, applying gain, then a 4x-oversampled limiter.
- **Facts:** the one fact on screen checks out against the app's own photosynthesis topic (`src/lib/topics/science.ts`): the
  Calvin cycle runs in the stroma and uses the ATP and NADPH made by the light reactions. The only product claims are on the
  end card ("turn your notes into reels", "your first reel is free"), and both are true of the app.
- **Rule 4 (when Unspool appears, show the snap-a-page beat):** Unspool is kept out of the story on purpose (HOOKS.md: the
  product is never the punchline). It appears only on the 1.6 s end card, so there is no in-story app moment to pair the snap
  beat with. The end card says what the app does instead.
- **Teen audience:** school, a group chat, grades. Nothing romantic, sexual or violent.
- **AI label:** a realistic AI voiceover (ElevenLabs) and AI-built 3D animation, so ai_generated is true (see `ads-entry.json`).
  No AI video or image generation was used: every frame is our own three.js scene.

## Build

```
D=brand/ads/the-group-project
brand/ads/tools/.venv/bin/python $D/build-vo.py      # vo.wav + web/tl.js (from the take; never regenerate the take)
brand/ads/tools/.venv/bin/python $D/mix.py           # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl      # frames/
```

Then encode. `encode.sh` also writes a full-frame copy to `brand/social/full-frame/`. That folder was outside this build's write
scope, so the same two ffmpeg passes were run with the full-frame copy kept in a temporary folder:
`bash brand/ads/tools/encode.sh $D the-group-project` gives the identical result plus that copy.

## Checks

Run on the final file `brand/social/unspool-ad-the-group-project.mp4`:
- **File:** 24.132 s, 720x1280, 30 fps (724 frames rendered), H.264 + AAC, 3.5 MB.
- **Loudness:** −14.2 LUFS integrated, true peak −2.3 dBFS, measured with ffmpeg ebur128 on the encoded mp4 (target −14, under −1).
- **Frames looked at:**
  - 0.5 s (hook, four at the desks, board readable), 1.6 (name tags, no overlap with the board), 3.4 (dead chat, DAY 6), 5.6
    (slide counter, laptop facing you), 7.1 (2:00 AM, clock clear of the tag), 8.1 (presentation day).
  - 9.5 (Jake squints, "?"), 11.4 (the teacher's question), 13.3 (Jake's answer, you beside him), 15.6 (A), 16.8 (B).
  - 18.2 (the note card), 19.6 (close-up glare), 21.8 (the chat wakes up) and the last frame (end card).
  - Nothing clipped: captions, cards and chat stay inside the 86% safe frame, and the board text is fully on screen.
- **Transcript of the final audio** (ElevenLabs speech-to-text, scribe_v1): "Group project, four people. The group chat goes
  silent for two weeks, so you make all 12 slides. At 2:00 a.m., presentation day, Jake has never seen the slides. The
  teacher asks one question. Jake answers it perfectly. Grades come out. Jake gets an A, you get a B. Teacher's note, "Let
  your group contribute more." [music]"
  - 56 words, the same 56 as the script and the captions; the only differences are the numerals 12 and 2:00.
  - Every caption word starts within 0.125 s of where the transcriber hears it.
  - The music never covers a word.
