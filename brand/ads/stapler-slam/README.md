# Stapler Slam (stapler-slam), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Right As It Staples! Can you actually stop at 0 ms?". Same
structure as Splat Drop, Locker Slam and Chair Tip (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause Right As It Staples!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a library table in front of bookshelves; our student Priya (invented: teal cardigan, bun) staples her economics essay with a big stapler (our own model): her hand winds up and comes down faster and faster; her notebook is open on supply and demand (price ↑ → quantity demanded ↓, price ↑ → quantity supplied ↑, equilibrium where the curves cross, below it a shortage, above it a surplus: all correct). Board: "Economics · essay due / supply & demand / (quiet please. library.)".
- **Eight rounds, 36 frames each:** "STAPLE 1/8" … "STAPLE 8/8". Her hand comes down for 12 frames, faster and faster, and pushes the stapler shut on frame 24 of the round. Late frames show the ka-chunk (the stapler, essay and pencil cup hop, a burst of lines), with a sticker. Round 8 cuts
  straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.35, 0.5, −0.45, 0.3, 0, −0.5, 0.4 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the stapler just closing under her hand, Priya smiling with her eyes shut (a lime glow on the stapler), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Supply & demand · price ↑ → quantity supplied ↑ · equilibrium: where they cross · → price ↑ → quantity demanded ↓", QUIZ "Price goes up. Quantity demanded…" goes up / **goes down ✓** / stays the same, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; only a stapler and paper.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (143 characters, `script.txt`): "Pause it right as the stapler slams down. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.32 s cut at 2.48–2.80 s of the take, checked silent below −40 dBFS), a 0.700 s lead-in, sped up 1.036x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.43 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. No held pause longer than about 0.35 s.
- **ElevenLabs characters spent: 143.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked B minor → G → D → A bass and pads,
a whoosh as her hand comes down, a ka-chunk (thud + staple click + pencil cup rattle) on each late slam, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/stapler-slam
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D stapler-slam
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-stapler-slam.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-stapler-slam.mp4` (1,156,143 bytes) and `brand/social/full-frame/unspool-ad-stapler-slam.mp4` (1,309,660):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -3.0 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right as the stapler slams down, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; added to `social/ads.json` (same entry as `ads-entry.json`); `social/log.json` untouched.
