# The Text · Part 3, path B (23.5 s)

Follows The Text · Part 2 (the poll at the end of the long and "slap" cuts: "A: give Jake the notes / B: walk away").
Real comments on Part 2 were 9 for B and 0 for A, so this is path B. Same format as The Essay · Part 3b (the template):
PREVIOUSLY + Part 2's poll with B ticking, a twist every ~2 s, Unspool as the turn in the middle of the story (the
snap-a-page beat on the phone), an unresolved A/B choice, then the "Made with UNSPOOL.CC" sign. Same characters and props
as Part 2: you (blue hoodie), Mia, your girlfriend (still in your blue hoodie, long hair), Jake (red hoodie, spiky hair,
your best friend since second grade), the lockers, the chem textbook (p. 212, "7.3 Limiting reagents"), the lock-screen
notifications ("Mia ❤️", "jake") and the same three chem reels.

| t (s) | shot | voice (start) |
|---|---|---|
| 0.0 | PREVIOUSLY · THE TEXT · PART 2 poll (A give Jake the notes / B walk away, B ticks at 0.88) over Jake and Mia waiting at your locker, blurred | (0.08) Most of you said: "Walk away." |
| 1.55 | you shut your locker (clank at 1.95) and walk right past Jake, who holds his phone out: "bro?"; Mia behind him | (1.58) So you shut your locker, and walk right past him. |
| 3.85 | Jake alone at the lockers, crying; his texts pile up: "bro?", "pls just send the notes 🙏", "not even one page??" | (3.89) No notes. Not one page. |
| 5.62 | THE NEXT MORNING · 8:00 AM: classroom, CHEM FINAL on the board, clock at 8:00, test papers land on every desk | (5.67) The next morning: the chem final. |
| 7.52 | Jake, his test blank (CHEM FINAL, Name: Jake, two empty answer boxes) | (7.57) Jake's staring at a blank page. |
| 9.33 | Mia, the same blank test | (9.37) So is she. |
| 10.05 | LAST NIGHT · MIDNIGHT: you at your desk with the chem textbook open; the phone camera over p. 212 (viewfinder corners, "Snap a page", shutter), flash at 11.3, "Turning your photo into reels…" 0 → 12, then the reels play; unspool.cc · PHOTO → REELS badge | (10.10) But at midnight, you'd turned your textbook into reels on unspool dot c c. |
| 13.41 | on the bus (window scenery moving), the reels on your phone (screen inset) | (13.45) You watched them on the bus. |
| 14.57 | LUNCH · GRADES ARE UP: portal notification, then your card: A ("great work!") | (14.62) Grades go up at lunch. (15.72) You get an A. |
| 16.39 | Jake, crying: D ("see me after class") | (16.43) Jake gets a D. |
| 17.49 | her text lands on your lock screen and as a notification: Mia ❤️ "can we talk? i made a mistake" | (17.53) Then she texts you: "Can we talk? I made a mistake." |
| 20.09 | hallway, Mia waiting by the lockers; A HEAR HER OUT / B LEAVE HER ON READ, COMMENT A OR B | (20.14) Do you hear her out... or leave her on read? |
| 22.25 | sign: Made with UNSPOOL.CC, FOLLOW FOR PART 4 | (none) |

- Voice (re-voiced 2026-12-06): ElevenLabs eleven_v4, "Teke — Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`), one take
  of the whole script (`voice-take.mp3`, 435 characters, "unspool dot c c", "an A", "a D"; word times from the take in
  `words-take.json`). The first cut rebuilt the take word by word and the owner said the voice was choppy, so now every
  sentence stays as it was read: `brand/ads/tools/retime.py` only shortens the pauses between sentences (to 0.22 s, cut
  inside silence) and speeds the take up 1.12x with rubberband. The ad grew from 23.5 s to about 26.6 s; the times in the
  table above are the old timeline, and `retime.json` maps them to the new voice (the page reads `web/retime.js`,
  `mix.py` moves every effect with `R()`).
- Music: `mix.py`, the template's bed re-timed (D minor drone, clock tick, heartbeat), plus a locker clank, sub hits on
  "no notes", "the chem final", "blank page", "Jake gets a D", "can we talk?" and the choice, a paper swish when the tests
  land, the shutter click, a bright lift on "unspool dot c c" carried over the bus, a chime on your A, two phone buzzes for
  her text, a suspense chord on the choice and a chime on the sign. Normalised to -14 LUFS like the Part 2 mix.
- Teen audience: no violence, nothing sexual, no swearing; the betrayal stays a text and a bad grade.
- Claims: the only product claim is "you turned your textbook into reels on unspool.cc" (snap a page → reels on the phone).
  The A and the D are story, not results anyone is promised.
- Build: `D=brand/ads/the-text-part-3; brand/ads/tools/.venv/bin/python brand/ads/tools/retime.py $D $D && brand/ads/tools/.venv/bin/python $D/mix.py $D`, then
  `node brand/ads/tools/render-fresh.mjs brand/ads/the-text-part-3 6 --gl` and
  `bash brand/ads/tools/encode.sh brand/ads/the-text-part-3 the-text-part-3` (→ `brand/social/unspool-ad-the-text-part-3.mp4`
  and the full-frame copy in `brand/social/full-frame/`).
