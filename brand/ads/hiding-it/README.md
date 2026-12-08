# hiding-it (37.2 s)

An original tips ad built in the **format** of a reel the owner supplied as a reference (format only: none of its words,
characters, art or audio are used). The beats: a clean misdirection hook ("you've been hiding it under your bed...") →
the reveal (it's your progress report: 54% in bio) → "here's three things to do" → a real, sourced stat → the oblivious
friend as the punchline → "save this for...". Written to brand/ads/HOOKS.md: second-person student moment in the first
2 s, a flaw people recognise, every line escalates, the ending calls back to the hook ("progress report"), no product in
the hook or the punchline. The misdirection is clean: the hidden thing is a grade report, nothing sexual, violent or cruel.

Unspool is not a tip and not the punchline. It appears twice, lightly: in tip 3 the phone snaps the notes page
(viewfinder, "Snap a page", shutter, flash) and shows a quiz card with a small unspool.cc (README rule 4, the snap beat),
and on a silent 1.6 s end card: **unspool.cc · turn your notes into reels · your first reel is free**.

Cast (our low-poly world): **you** (blue hoodie), **Jake** (red hoodie, spiky hair, "also in bio"), **mom** (purple, hair
bun, only at the door), six classmates.

## Script

Narrator (Teke), one take:

> You've been hiding it under your bed for three weeks. Your mom almost found it today. You can't sleep. That's because
> it's your progress report... and it says fifty-four in bio. Here's three things to do when you're failing a class.
> One: email your teacher today. Ask exactly what's left, and what you can still make up. Two: find out what the final
> is worth, and work out the score you need. Three: stop rereading your notes. Quiz yourself instead. In twenty
> thirteen, a review of ten study methods rated rereading low. Testing yourself? High. Then your friend, who's also in
> bio, says...

Jake (Liam), one take: **"Wait... we get progress reports?"**

Narrator (same take): **Save this for your next progress report.**

## Shot list

Every cut sits on a word of the take (times from `web/tl.js`). Captions: white, bold, 2–4 words at a time, lower third,
one word highlighted.

| t (s) | len | shot | voice |
|---|---|---|---|
| 0.00 | 0.82 | face close-up in the dark, sweat drop, "2:47 AM" tag | You've been hiding it |
| 0.82 | 1.84 | you kneel by the bed and slide a folded paper under it | under your bed for three weeks. |
| 2.65 | 1.54 | the bedroom door swings open, hall light (mom's POV), then your shocked face | Your mom almost found it today. |
| 4.19 | 1.07 | top-down: you lying awake, clock at 2:47 | You can't sleep. |
| 5.26 | 3.56 | back at the bed; the PROGRESS REPORT card (English B-, Algebra C+, History B, **Biology 54%** in red, stamped in on "fifty-four") | That's because it's your progress report... and it says fifty-four in bio. |
| 8.82 | 2.37 | at your desk, laptop on; title 3 THINGS TO DO WHEN YOU'RE FAILING A CLASS | Here's three things to do when you're failing a class. |
| 11.20 | 1.69 | huge white **1**, you typing | One: email your teacher today. |
| 12.89 | 2.56 | the email typing out: "Hi Ms. Reyes, what's left this term, and what can I still make up?" | Ask exactly what's left, and what you can still make up. |
| 15.45 | 2.05 | huge white **2**, grade-calculator card (now 54% / final worth 30% / want 60%) | Two: find out what the final is worth, |
| 17.50 | 1.31 | close-up; the card resolves to "You need: 74%" (0.7×54 + 0.3×74 = 60) | and work out the score you need. |
| 18.82 | 1.91 | huge white **3**, you rereading your "Unit 4: Cells" notes | Three: stop rereading your notes. |
| 20.72 | 1.28 | the phone over the notes: viewfinder, shutter on "quiz", then a quiz card (Which part of the cell makes ATP? Mitochondria) | Quiz yourself instead. |
| 22.00 | 2.51 | the bio classroom, wide; tag 2013 REVIEW · 10 STUDY METHODS | In twenty thirteen, a review of ten study methods |
| 24.51 | 2.77 | from the back of the class; bars: REREADING LOW (red), TESTING YOURSELF HIGH (green), source line | rated rereading low. Testing yourself? High. |
| 27.28 | 2.23 | you and Jake at your desks, front two-shot; you worried, Jake relaxed | Then your friend, who's also in bio, |
| 29.46 | 0.70 | you, close, waiting | says... |
| 30.16 | 3.06 | Jake's blank face, close; tag JAKE · ALSO IN BIO (everything else goes silent) | Jake: Wait... we get progress reports? |
| 33.23 | 2.39 | you, deadpan, to camera | Save this for your next progress report. |
| 35.62 | 1.60 | end card: unspool.cc / turn your notes into reels / your first reel is free (not spoken) | (none) |

## The stat and its source

"In 2013, a review of ten study methods rated rereading low. Testing yourself? High." Source: Dunlosky, J., Rawson,
K. A., Marsh, E. J., Nathan, M. J. & Willingham, D. T. (2013). *Improving Students' Learning With Effective Learning
Techniques: Promising Directions From Cognitive and Educational Psychology.* Psychological Science in the Public
Interest, 14(1), 4–58. doi:10.1177/1529100612453266. The review rated 10 techniques: practice testing (and distributed
practice) got **high** utility; rereading (and highlighting, summarisation, keyword mnemonics, imagery) got **low**
utility. The on-screen bars are labels, not data: their lengths only show low vs high. The source line is on screen in
the bars shot. Tips 1 and 2 are advice, not claims; the grade arithmetic on the card checks out (0.7 × 54 + 0.3 × 74 = 60).

## How it is made

- Voice: ElevenLabs eleven_v4 via the proxy, one take each, never rebuilt word by word (rule 6). Narrator "Teke —
  Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`, `voice-take.mp3`, 630 characters); Jake on "Liam"
  (`TX3LPaxmHKxFdv7VOQHJ`, `voice-take-jake.mp3`, 32 characters). **662 characters in all.** `gen-take.py` made them and
  refuses to make a take twice. `build-vo.py` only shortens pauses longer than 0.22 s (cut inside silence), speeds the
  narrator up 1.12x with rubberband (pitch kept, under the 1.15x limit), opens a gap before "Save" and puts Jake's take
  there at its own speed. It writes `vo.wav` and `web/tl.js`.
- Picture: `web/index.html`, three.js, our low-poly world; no AI images or video. `window.renderAt(t)` draws any frame.
- Music and sound: `mix.py`, all synthesised here (no outside audio): a C-minor drone with a ticking clock and heartbeat
  under the hook, sub hits on "hiding" and the "fifty-four" stamp, a creaking door on "mom", a lighter C-major pulse
  under the tips with a whoosh and hit on each number, key taps on the email, the shutter on "quiz", a thud on "low" and
  a lift on "High"; a tape-stop sweep cuts everything to silence for Jake's line, the bed returns on "Save", a chime on
  the end card. Ducked under the voice, limited, two-pass loudnorm.
- AI label: `ai_generated` is true (realistic AI voices), so the autoposter sends each platform's AI label.
- Teen audience: a hidden grade report, a parent at the door, a classroom. Nothing sexual, violent or cruel.

Build:

```bash
D=brand/ads/hiding-it
brand/ads/tools/.venv/bin/python $D/build-vo.py && brand/ads/tools/.venv/bin/python $D/mix.py
node brand/ads/tools/render-fresh.mjs $D 6 --gl
bash brand/ads/tools/encode.sh $D hiding-it
```

(This build was encoded with the same two ffmpeg commands as `encode.sh`, but the full-frame copy went to a scratch folder
rather than `brand/social/full-frame/`, which was outside this job's write area. Run `encode.sh` to make that copy too.)

## Checks (2026-12-08)

- File: `brand/social/unspool-ad-hiding-it.mp4`, 720x1280, 30 fps, 37.218 s, 4.8 MB; the picture scaled to the 86% safe zone over a blurred copy (rule 3).
- Loudness (ebur128 on the mp4): **-14.1 LUFS integrated, true peak -1.7 dBFS**.
- Frames looked at: 0.5 s and every beat (1.5, 3.0, 3.7, 4.6, 6.5, 8.0, 10.0, 11.8, 14.0, 16.4, 18.1, 19.8, 21.0,
  21.6, 23.2, 24.0, 25.2, 26.0, 26.9, 28.3, 29.9, 31.5, 34.3, 36.0) and the last frame (37.15 s, the end card).
  Nothing clipped; every caption, card and number is inside the safe zone. Fixed along the way: cameras that sat inside
  your head (bed, reveal, the friend shot), the stat bars made readable on a dark card, the front-row seats in front of
  you and Jake left empty, and frames 23–30 s that had to be re-rendered after a wrong word lookup.
- Transcript of the final audio (ElevenLabs speech-to-text, scribe_v1): "You've been hiding it under your bed for three
  weeks. Your mom almost found it today. You can't sleep. That's because it's your progress report, and it says 54 in
  bio. Here's three things to do when you're failing a class. One, email your teacher today. Ask exactly what's left and
  what you can still make up. Two, find out what the final is worth and work out the score you need. Three, stop
  rereading your notes. Quiz yourself instead. In 2013, a review of 10 study methods rated rereading low. Testing
  yourself, high. Then your friend, who's also in bio, says... Wait, we get progress reports? Save this for your next
  progress report. [ding]". This matches the script word for word ("54", "2013" and "10" are the spoken "fifty-four",
  "twenty thirteen" and "ten"), and the captions come from the same take's words.
- Length: 37.2 s, longer than HOOKS.md's 20–30 s guideline. The voice ends at 35.1 s. Getting shorter would mean a new
  take with a shorter script (for example, dropping "Ask exactly what's left, and what you can still make up").
