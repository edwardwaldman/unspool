# Chair Tip (chair-tip), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before It Tips! Can you actually stop at
0 ms?". Same structure as Splat Drop, Ball Hoop, Phone Drop and Domino Fall (title, product band on every frame, 8 rounds, a
bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool
reel + quiz). Everything is ours, made in code with our three.js kit: words, voice, the classroom, the cast, the music and sound.

## The loop

- **Title:** "Pause Before It Tips!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a classroom seen from the side; our student Leo (invented: green tee, short ginger hair) sits on a school chair (our
  own model) at his desk with a purple beanbag behind him; his notebook on the desk is on centre of mass (the point where all the
  weight acts; stable while the centre of mass is above the base; it tips once the centre of mass passes the pivot; moment =
  force × distance, with a sketch of a tilted chair: all correct). Board: "Physics · ch. 5 / centre of mass test / (4 legs on
  the floor pls)".
- **Eight rounds, 36 frames each:** "TIP 1/8" … "TIP 8/8". He rocks a little, then pushes off the desk and leans back on the
  back legs for 16 frames, slowing as the chair nears its balance point, which it reaches on frame 24 of the round. Late frames
  show it going over onto the beanbag (it squashes, he is fine), with a sticker ("TIMBER 🪑", "the beanbag saved him 😭", "you
  blinked", "gravity: 1, Leo: 0", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The balance point falls between frames** on every round but one (offsets 0.45, −0.35, 0.5, −0.45, 0.3, 0, −0.5, 0.4
  frames), so the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the chair
  balanced on its back legs, Leo grinning with an arm up (a lime glow on him), and a phone held up in front of the view shows the
  same notes as an **Unspool reel + quiz** ("Centre of mass · stable while it's over the base · moment = force × distance · →
  past the pivot, it tips over", QUIZ "When does the chair tip?" when it's heavy / **CoM past the pivot ✓** / always at 45°,
  "Correct!", unspool.cc), a lime frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩" (just starting to go).

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the chair lands on a beanbag
and nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (144 characters, `script.txt`): "Pause it right before the chair tips back. Or just take a picture of your notes, or
  upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 0.909 s lead-in, sped up 1.10x with rubberband (pitch/formants kept), padded
  to 9.6 s; voice ends 9.20 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame.
- **ElevenLabs characters spent: 144.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 tips of 2 beats), kick + snap, plucked A minor → F → C → G bass and pads, a
creak that rises as the chair leans back, a whoosh + soft beanbag thump + chair clatter on each late tip, and a chime for the
0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS,
limiter at −3.3 dBFS.

## Build

```
D=brand/ads/chair-tip
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D chair-tip
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-chair-tip.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-chair-tip.mp4` (1,283,834 bytes) and `brand/social/full-frame/unspool-ad-chair-tip.mp4` (1,499,157):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness −14.2 LUFS, peak −3.1 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the chair tips back, or just take a picture of your
  notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
