# Water Balloon (water-balloon), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `bus-doors` / `popcorn-pop`): "Pause When The Water Balloon Splashes! Can you actually stop at 0 ms?". Same
structure (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Water Balloon Splashes!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the paved courtyard behind school (square pavers, the brick wall of the school, a ground-floor window, a planter, a poster "Physics · free fall / g ≈ 9.8 m/s² / everything falls the same / (no air resistance) / quiz Friday!" and a sign "please: no water balloons"); our student Imani (invented: teal sweatshirt, glasses, hair in a bun, the same cast as door-close) sits at a picnic table with her notes, a juice box and a pencil case. Upstairs an open window, and on its sill a round blue water balloon. Her notes: "Why a water balloon splashes: it falls faster and faster: +9.8 m/s every second / its rubber is stretched tight / → it hits the ground, stops fast / the skin tears, water flies out / = SPLASH" and "free fall: speed v = g × t (g ≈ 9.8 m/s²) / distance = ½ × g × t² / after 1 s: about 4.9 m (no air resistance) / 1 L of water ≈ 1 kg" (all correct).
- **Eight rounds, 36 frames each:** "SPLASH 1/8" … "SPLASH 8/8". The balloon rolls off the sill and falls from rest for 16 frames with constant acceleration (y = top − h·u²), wobbling, its shadow on the ground growing darker as it comes down; she spots it and follows it down; on frame 24 of the round it hits the ground beside her table. Late frames: it bursts: a crown of water, 30 drops thrown out on arcs, bits of blue rubber, a puddle spreading; a comic "SPLASH!" burst with splash lines, the view jolts, she jumps with her hands up, and a sticker ("SPLASH! 💦", "she felt that one 😭", "balloon: 1, Imani: 0", "who threw that", "soaked. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the balloon just touching the ground, squashed flat, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("Why a water balloon splashes · it falls faster: +9.8 m/s every second · → hits the ground and stops fast · the stretched skin tears: SPLASH", QUIZ "Falling speed grows by about…" 1 m/s each second / **9.8 m/s each second ✓** / 98 m/s each second, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a water balloon bursts on the ground beside her; nobody is hit or hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 9.33 s.
- **Line** (149 characters, `script.txt`): "Pause it right when the water balloon splashes. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.20 s cut at 2.48–2.68 s of the take, checked silent below −40 dBFS), a 0.911 s lead-in, sped up 1.08x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.32 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.34 s.
- **ElevenLabs characters spent: 149.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
a rubbery squeak as the balloon rolls off the sill, a soft falling whistle, a SPLASH (a rubber pop, a wet slap of water, a few drops) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). The effects duck hard under the words: in the first mix the splash of round 2 sat on "balloon" and scribe heard "water dating"; with the effects stepped back (the voice untouched) every word reads. Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/water-balloon
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D water-balloon
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-water-balloon.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-water-balloon.mp4` (1,340,505 bytes) and `brand/social/full-frame/unspool-ad-water-balloon.mp4` (1,564,989):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -1.9 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the water balloon splashes, or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.88 s.)
- Not posted or scheduled (for 2026-12-17, YouTube and Instagram); `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
