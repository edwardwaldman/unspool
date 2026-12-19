# Paper Tear (paper-tear), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `ruler-twang` / `popcorn-pop`): "Pause When The Paper Rips! Can you actually stop at 0 ms?". Same
structure as Popcorn Pop and Ruler Twang (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Paper Rips!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the same dorm study corner as popcorn-pop / ruler-twang (wood floor, a shelf of books, a string of little lights, a desk lamp, a mug of pens); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk holding up her bad first draft ("draft #1 (it's bad)", scribbles crossed out with a big red X) by its two top corners. Her chemistry notes on the desk: "Why paper tears: paper = a mesh of plant fibers (cellulose) / fibers stick by hydrogen bonds / tearing pulls fibers apart and breaks the bonds / a nick starts a tear: stress piles up at its tip" and "the grain: most fibers line up one way → tears straighter and easier along the grain / wet paper tears easier (water weakens the bonds)" (all correct). Poster: "Chemistry · unit 3 / bonds: quiz Friday / (paper is just fibers?? wow)".
- **Eight rounds, 36 frames each:** "RIP 1/8" … "RIP 8/8". She pulls for 16 frames and the tear opens from the top edge down (the two halves, cut along one jagged tear line, part further and further); on frame 24 of the round it reaches the bottom and the page rips in two. Late frames: the halves fly apart in her hands, turning, scraps of paper fly off the tear, a comic "RRRIP!" burst, her face drops, and a sticker ("RRRIP! 📄", "it's in two 😭", "paper: 1, Imani: 0", "draft #1: gone", "ripped. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the tear right at the bottom edge with the halves still in her hands, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why paper tears · paper = a mesh of cellulose fibers · → a tear pulls them apart, breaks bonds · it tears easiest along the grain", QUIZ "Paper tears easiest…" across the grain / **along the grain ✓** / it's always the same, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a sheet of scrap paper; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.72 s.
- **Line** (137 characters, `script.txt`): "Pause it right when the paper rips. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.24 s cut at 2.02–2.26 s of the take, checked silent below −40 dBFS), a 1.262 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.34 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.28 s.
- **ElevenLabs characters spent: 137.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a papery crinkle (random fibre clicks, denser and denser) as the tear runs down, a sharp rip (a dense crackle that dies away) + a flutter of the halves on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/paper-tear
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D paper-tear
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-paper-tear.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-paper-tear.mp4` (1,537,700 bytes) and `brand/social/full-frame/unspool-ad-paper-tear.mp4` (1,836,037):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.6 LUFS, peak -2.1 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the paper rips, or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
