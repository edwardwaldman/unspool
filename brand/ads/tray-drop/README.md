# Tray Drop (tray-drop), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When The Tray Hits The Floor! Can you actually stop at 0 ms?". Same
structure (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound. Made for posting on 2026-12-17 (YouTube and Instagram).

## The loop

- **Title:** "Pause When The Tray Hits The Floor!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the school cafeteria (cream and grey tile floor, pale green tiled wall, a "LUNCH" menu board, a long white lunch table and a bench); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at the table with her notebook and her orange lunch tray (an apple, a plain "MILK" carton, a sandwich, peas). Poster: "Science club · free fall / g = 9.8 m/s² (everything speeds up by 9.8 m/s every second) / heavy or light: same fall (no air) / (please carry trays with TWO hands)". Her notes: "Why the tray falls: off the table: nothing holds it up / gravity pulls it down / it speeds up as it falls: +9.8 m/s every second / the food falls with it / = it all lands at once: CLANG" and "how long? height = ½ × g × t² / table 1.15 m tall → about 0.48 s to hit the floor / heavy or light: same fall (no air)" (all correct: √(2 × 1.15 / 9.8) = 0.48 s).
- **Eight rounds, 36 frames each:** "DROP 1/8" … "DROP 8/8". She pushes the tray along the table for 8 frames to the end, then it falls for 14.5 frames (height = 1.15 × (1 − τ²), true free fall, tipping as it goes) and lands flat on frame 24 of the round. Late frames: CLANG, the tray bounces, the apple, carton, sandwich and peas fly off and skid, the camera jolts, a comic "CLANG!" burst, she jumps with her hands up, and a sticker ("CLANG! 🍎", "the whole cafeteria saw 😭", "floor: 1, Imani: 0", "five second rule?", "dropped. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, the tray flat on the floor with the food still on it, Imani grinning (a lime glow on her), and a phone held up in front shows the same notes as an **Unspool reel + quiz** ("Why the tray falls · gravity: +9.8 m/s faster every second · → the food falls with it, same rate · table to floor (1.15 m): about 0.48 s", QUIZ "With no air, a tray and a pea land…" tray first / **at the same time ✓** / pea first, "Correct!", unspool.cc), a lime frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand (the carton just says "MILK"), no watermark, no swearing; a dropped lunch tray; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.96 s.
- **Line** (146 characters, `script.txt`): "Pause it right when the tray hits the floor. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.28 s cut at 2.12–2.40 s of the take, checked silent below −40 dBFS), a 0.915 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.26 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.30 s.
- **ElevenLabs characters spent: 146.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads, a soft scrape as the tray is pushed along the table and a rising whoosh as it falls, a clang (a sharp knock, a hollow plastic ring, a thud and the food clattering down) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/tray-drop
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D tray-drop
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-tray-drop.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-tray-drop.mp4` (1,624,932 bytes) and `brand/social/full-frame/unspool-ad-tray-drop.mp4` (1,994,068): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.3 LUFS, peak -2.2 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when the tray hits the floor, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.86 s).
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
