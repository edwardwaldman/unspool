# Balloon Pop (balloon-pop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When The Balloon Pops! Can you actually stop at 0 ms?". Same
structure as Door Close (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an
Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Balloon Pops!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** her classroom after school, set for the chem club party (a purple wall with paper bunting, a shelf of books on the right, the same desk, chair and mug of pens); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at her desk with a blue hand pump in front of her, a hose running to a red balloon on a nozzle at her right. Whiteboard: "Chemistry · gas laws / Boyle's law: P × V stays the same / (same temperature, same amount of gas) / quiz Friday! / (no balloons in class pls)". Her notes on the desk: "Why a balloon pops: each pump pushes in more air / more gas particles inside / → they hit the rubber more / the rubber stretches thinner / past its limit it tears / = the air rushes out: POP" and "Boyle's law: P × V stays the same (same temp, same gas) / V halves → P doubles / V doubles → P halves / air at sea level: about 101 kPa" (all correct).
- **Eight rounds, 36 frames each:** "POP 1/8" … "POP 8/8". Each round starts with a small balloon; she pumps six times, faster and faster, the balloon growing with every push and wobbling in the last frames, while she glances at it; on the sixth push (frame 24 of the round) it bursts. Late frames: the balloon is gone, bits of red rubber fly out and drop, a comic "POP!" burst with bang lines and confetti specks, the room jolts, she jumps with her hands up, and a sticker ("POP! 🎈", "my ears 😭", "rip balloon #4", "she kept pumping", "popped. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–18 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the balloon at its biggest with the first white tear in the rubber, Imani grinning (a lime glow on her), and a phone held up on the right of the view (clear of the balloon) shows the same notes as an **Unspool reel + quiz** ("Why a balloon pops · each pump adds more air particles · → more hits on the rubber: it stretches · too thin → it tears: POP", QUIZ "Boyle's law: if V halves, P…" halves / **doubles ✓** / stays the same, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a balloon popping at a desk; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.67 s.
- **Line** (139 characters, `script.txt`): "Pause it right when the balloon pops. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.24 s cut at 2.06–2.30 s of the take, checked silent below −40 dBFS), a 1.238 s lead-in, sped up 1.05x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.24 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.32 s.
- **ElevenLabs characters spent: 139.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a breath of air on every push of the pump with the rubber squeaking a little higher each time, a POP (a sharp crack and a thump of air) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/balloon-pop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D balloon-pop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-balloon-pop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-balloon-pop.mp4` (1,817,312 bytes) and `brand/social/full-frame/unspool-ad-balloon-pop.mp4` (2,182,763):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.4 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the balloon pops, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.84 s.)
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
