# sticky-note (sticky-note), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` / `cap-flip` pipeline: "Pause Right As It Touches Down! Can you actually stop at 0 ms?".
Same structure as Cap Flip (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an
Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz). Everything is ours, made in code with our three.js
kit: words, voice, the classroom, the cast, the music and sound. The scene is described at the top of `web/index.html`.

- a 0 ms timing challenge ("Pause Right As It Touches Down! Can you actually stop at 0 ms?") in the splat-drop / cap-flip layout: 8 rounds (DROP 1/8 … 8/8) of our student Leo tapping his laptop lid so the sticky note on it peels off and flutters down flat onto the desk (his notes are on photosynthesis), a bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar on every frame, and a product band ("snap your notes or upload a PDF → reels + quizzes · unspool.cc") on every frame; on exactly one frame (206 of 288, 6.867 s, on "Unspool") it reads 0 ms ✓ PERFECT, the note just touching down, and a phone held up in front shows the same notes as an Unspool reel + quiz (photosynthesis happens in the chloroplasts); near misses −33 / +33 ms 😩; a seamless 9.6 s loop (brand/ads/sticky-note/README.md)
- **The one frame: frame 206 of 288 (6.867 s), round 6, on the word "Unspool"** ("Unspool" starts at 6.867 s). Near misses:
  frame 205 "SO CLOSE · −33 ms", frame 207 "SO CLOSE · +33 ms 😩". Every other round's moment falls between frames, so the nearest
  frames read ±10–17 ms, never 0. Round 8 cuts straight into round 1, so the loop is seamless.
- **Teen-safe:** invented characters only, no real person, no real brand or logo, no watermark, no swearing; facts in the notes are correct.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the proxy
  adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3.
- **Line** (149 characters, `script.txt`): "Pause it right as the sticky note touches down. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): kept whole, 1.01 s lead-in, sped up 1.12x with rubberband (pitch/formants kept),
  padded to 9.6 s; voice ends 9.224 s. Word times from the take's own ElevenLabs alignment.
- **ElevenLabs characters spent: 149.** No other takes.

## Music and sound

`mix.py`: original, made in code (mix.py): 16 beats at 100 bpm (2 per round), kick + snap, a plucked F → D minor → B flat → C bass and pads, a knuckle tap on the lid and a soft paper flutter, a tiny paper pat on each late touchdown and a chime for the 0 ms round after "Unspool", added circularly so it loops seamlessly; no song, nothing modelled on any track. −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/sticky-note
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 205 206 207                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 4 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D sticky-note
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-sticky-note.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-sticky-note.mp4` (1,239,593 bytes) and `brand/social/full-frame/unspool-ad-sticky-note.mp4`
  (1,447,577): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe), decodes end to end.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page refuses to build unless exactly one frame reads
  0 ms and its neighbours read −33 / +33).
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-206.png`, `check/near-and-seam.jpg` (0, 205, 207, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right as the sticky note touches down. Or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`)
- Not posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
