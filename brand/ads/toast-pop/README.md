# Toast Pop (toast-pop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline: "Pause Before The Toast Pops! Can you actually stop at 0 ms?". Same
structure as Juice Squirt, Splat Drop, Locker Slam and Chair Tip (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause Before The Toast Pops!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a home-ec (family and consumer science) classroom; our student Theo (invented: mustard shirt, green apron, curly hair, glasses) stands at the counter by a chrome toaster (our own plain model, no brand) with two slices in it. Poster: "FACS · food science / unit 3: why food browns / (wait for the pop!)". His notes, propped on the counter: "Why toast turns brown · Maillard reaction = amino acids + sugars + heat · fast above ~140 °C (284 °F) · → brown color + toasty flavor · not caramelization (that's sugar alone)" (all correct).
- **Eight rounds, 36 frames each:** "TOAST 1/8" … "TOAST 8/8". For 16 frames he leans in closer as the slots glow hotter and the toaster hums; the lever springs and the toast pops on frame 24 of the round. Late frames show the two slices flying up and landing on the counter and on the plate, crumbs spraying, Theo flinching, with a sticker ("POP! 🍞", "toast: airborne", "you blinked", "toast 1, Theo 0", "crumbs everywhere", "unspool has a copy tho", "popped. again.", "too late, it's toast 💀"). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.35, 0.5, −0.45, 0.3, 0, −0.5, 0.4 frames), so
  the nearest frames read ±10–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the toast just peeking out of the slots, Theo grinning (a lime glow on him), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why toast turns brown · amino acids + sugars + heat · fast above ~140 °C (284 °F) · → the Maillard reaction", QUIZ "Toast browns because of the…" caramelization / **Maillard reaction ✓** / fermentation, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; the toast flies past him and lands on the counter and plate; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (139 characters, `script.txt`): "Pause it right before the toast pops. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.20 s cut at 2.15–2.35 s of the take, checked silent below −40 dBFS), a 1.102 s lead-in, sped up 1.06x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.37 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.34 s (after "PDF", as read).
- **ElevenLabs characters spent: 139.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a toaster timer that ticks faster and faster up to each pop, the lever's metal clank + a spring boing, a whoosh, crumbs and the two slices landing (counter, then plate with a small ring) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/toast-pop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D toast-pop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-toast-pop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-toast-pop.mp4` (1,372,189 bytes) and `brand/social/full-frame/unspool-ad-toast-pop.mp4` (1,611,399):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.9 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.png`, `check/near-and-seam.jpg` (0, 203, 205, 287), plus round 1 (frames 22, 34) and a late frame of round 6 (210).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right before the toast pops, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
