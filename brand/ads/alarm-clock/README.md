# Alarm Clock (alarm-clock), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `ruler-twang` / `popcorn-pop`): "Pause When The Alarm Goes Off! Can you actually stop at 0 ms?". Same
structure as Popcorn Pop and Ruler Twang (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Alarm Goes Off!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop / ruler-twang (wood floor, a shelf of books, a string of little lights, a desk lamp, a mug of pens); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) has dozed off at her desk, head down on her arms ("z z z" float up), next to a red twin-bell alarm clock set for 7:00 (gold alarm pointer on the 12). Her biology notes on the desk: "Sleep + memory: in deep sleep your brain replays what you learned that day / → it moves into long-term memory (consolidation) / sleep comes in ~90 min cycles / = sleep after studying!" and "how much? teens: 8–10 hours a night / all-nighters make recall worse / most teens get less than 8" (all correct). Poster: "Biology · unit 6 / sleep + memory: quiz Friday / (alarm set for 7:00. trust.)".
- **Eight rounds, 36 frames each:** "RING 1/8" … "RING 8/8". The second hand sweeps half a turn up to the 12 (ticking), the minute hand clicks from 6:59 onto 7:00 on frame 24 of the round and the alarm goes off. Late frames: the hammer buzzes between the bells (two see-through copies at the ends of its swing), the clock rattles and hops, ring lines and a comic "RIIING!" burst, she jolts up with her hands in the air, and a sticker ("RIIING! ⏰", "she is UP 😭", "alarm: 1, Imani: 0", "7:00 already??", "snooze? no.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the second hand exactly on the 12 and the clock still silent, Imani up and grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why sleep helps you remember · in deep sleep your brain replays the day · → it moves into long-term memory · teens need 8–10 hours a night", QUIZ "How much sleep do teens need?" 4–5 hours / **8–10 hours ✓** / 14+ hours, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; an alarm clock on a desk; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.12 s.
- **Line** (141 characters, `script.txt`): "Pause it right when the alarm goes off. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.30 s cut at 2.13–2.43 s of the take, checked silent below −40 dBFS), a 1.121 s lead-in, sped up 1.06x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.37 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.32 s.
- **ElevenLabs characters spent: 141.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
the clock ticking as the second hand sweeps up, a twin-bell ring (a hammer striking two inharmonic bells in turn, 17 strikes a second) + the clock rattling on the desk on each late round, cut when the round cuts, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/alarm-clock
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D alarm-clock
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-alarm-clock.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-alarm-clock.mp4` (1,691,064 bytes) and `brand/social/full-frame/unspool-ad-alarm-clock.mp4` (1,947,534):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.1 LUFS, peak -2.5 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "[alarm ringing] Pause it right when the alarm goes off, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "[alarm ringing]" is scribe's own sound-event tag for the bell, not a spoken word; "Unspool" at 6.88 s.)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
