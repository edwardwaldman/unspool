# The Text · Part 4, path B (23.4 s)

Follows The Text · Part 3 ("A: hear her out / B: leave her on read"). Real comments on Part 3 were 9 for B and 3 for A
(TikTok 4-2, Instagram 3-1, YouTube 2-0), so this is path B. Planned in social/research/2026-12-07-next-upload.md
(section 3) and approved by the owner on 2026-12-08 ("do all i connected everything"). The twist comes from Jake, not
from Mia coming back, so the path people voted for is kept. Same characters as Parts 2 and 3: you (blue hoodie), Mia
(only in the PREVIOUSLY card and her texts) and Jake (red hoodie, spiky hair).

| t (s) | shot | voice (start) |
|---|---|---|
| 0.0 | PREVIOUSLY · THE TEXT · PART 3 poll (A hear her out / B leave her on read, B ticks on "read"), her text "can we talk? i made a mistake 💔" marked "Read 9:14 PM", over Mia at the lockers, blurred | (0.08) You left her on read. |
| 1.24 | that night, 9:16 PM: your phone face-down on the desk buzzes twice ("Mia ❤️: ok.", "Mia ❤️: wow."); you don't turn it over | (1.30) Two texts. Then nothing. |
| 3.20 | NEXT MORNING · LIBRARY (shelves, long tables, clock at 7:50), BIO FINAL: FRIDAY; Jake at the next table | (3.25) Next morning. Bio final Friday. |
| 5.43 | the phone camera over your handwritten "Photosynthesis" notes (viewfinder corners, "Snap a page", shutter), flash on "page", "Turning your photo into reels…", three reels, then a quiz card; unspool.cc · PHOTO → REELS + QUIZ badge | (5.48) You snap one page of your notes: reels, and a quiz. |
| 8.55 | the address bar "unspool.cc" (YOUR SCREEN), Jake leaning over from the next table; on "types it in" a second bar (JAKE'S PHONE) types unspool.cc letter by letter | (8.60) Jake reads it off your screen. Unspool dot c c. Types it in. |
| 12.15 | Jake walks over holding your blue hoodie and puts it on your table | (12.20) Then he walks over, holding your hoodie. |
| 14.30 | Jake, speech bubble | Jake (Liam): "She asked me to give this back." |
| 16.47 | freeze on your face (white flash, colour drains), A ASK JAKE WHAT SHE SAID / B TAKE THE HOODIE AND GO, COMMENT A OR B | (16.53) Ask Jake what she said... or take it and go? |
| 20.39 | sign: Made with UNSPOOL.CC, PART 5? | (none) |
| 22.14 | end card: unspool.cc, "Your first reel is free" (the last frame) | (none) |

- Voice: ElevenLabs eleven_v4, two takes, each read once. The narrator, "Teke — Documentary Narrator"
  (`QlCjkPJUp6HlitA0KpSD`), reads every line but Jake's in one take (`voice-take.mp3`, 277 characters, word times in
  `words-take.json`). Jake's one line is one take on "Liam" (`TX3LPaxmHKxFdv7VOQHJ`, `voice-take-jake.mp3`, 31
  characters). 308 characters in all. `gen-take.py` made them and refuses to make a take twice. `build-vo.py` keeps every
  sentence as it was read: it only shortens pauses between sentences to 0.22 s (cut inside silence, 10 ms fades), speeds the
  narrator up 1.12x with rubberband (pitch kept), opens a gap before "Ask Jake" and puts Jake's take in it at its own speed
  (rule 6). It writes `vo.wav` and `web/tl.js`; the page and `mix.py` time every cut, caption and sound from the take's own word times.
- Music: `mix.py`, the Part 3 bed (D minor drone, clock tick, heartbeat), plus sub hits on "read", "nothing", "Jake reads
  it", "hoodie" and the choice, two phone buzzes for her texts, a quiet library hush, the shutter on "page", a small lift
  when the reels appear, a bright arpeggio on "unspool dot c c", ten key taps on "types it in", a suspense chord on the choice,
  chimes on the sign and the end card. Original, no outside audio. Normalised to -14 LUFS (the file measures -15.0, true peak -0.9 dB).
- Facts: the reels and the quiz are from the notes page and check out against the app's own photosynthesis topic
  (`src/lib/topics/science.ts`): light, water and CO₂ in, glucose and oxygen out; the light reactions happen in the
  thylakoids and make ATP and NADPH; the Calvin cycle uses that ATP and NADPH to build sugar from CO₂ (quiz: "Which stage
  builds the sugar?", answer Calvin cycle). "Oxygen comes from water" is kept for a later ad. Product claims: snap a page →
  reels and a quiz, and "your first reel is free" (the free reel in the app).
- Teen audience: texts, notes and a returned hoodie; nothing romantic beyond that, nothing sexual, nothing violent.
- AI label: ai_generated is true in social/ads.json (a realistic AI voiceover), so the autoposter sends each platform's AI label.
- Build: `D=brand/ads/the-text-part-4; brand/ads/tools/.venv/bin/python $D/build-vo.py && brand/ads/tools/.venv/bin/python $D/mix.py`,
  then `node brand/ads/tools/render-fresh.mjs $D 6 --gl` and `bash brand/ads/tools/encode.sh $D the-text-part-4`
  (→ `brand/social/unspool-ad-the-text-part-4.mp4` and the full-frame copy in `brand/social/full-frame/`).
