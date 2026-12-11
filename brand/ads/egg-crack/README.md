# Egg Crack (egg-crack), 9.6 s loop

Pause-it-on-the-frame timing challenge in the `pen-click` / `splat-drop` pipeline. Everything is our own: words, voice, the
low-poly kitchen and cast (Remy, orange hoodie, tapping an egg on a mixing bowl; his little sister Ava doing bio homework;
both invented), the reel + quiz, the music and sound.

- **Top line:** "pause it right before / the egg **cracks**". EARLY / 0 ms / LATE meter, signed ms readout, TRY N/8, EGG CAM inset.
- **8 tries of 36 frames**; on 7 the crack falls between two frames. **The one frame: 53 of 288 (1.767 s), on the word "cracks"**:
  "0 ms ✓ PERFECT CRACK", CRACK! in the EGG CAM, an Unspool reel + quiz ("Why eggs turn white": egg white is proteins, heat
  unfolds them = denaturing; QUIZ "Heat makes egg-white proteins…" → **Denature ✓**), "studied with Unspool 😎", **unspool.cc** lime chip.
- **Product on every frame:** "📷 notes or 📄 PDF → reels + quizzes" and the band "snap your notes or upload a PDF → reels + quizzes · unspool.cc".
- Late captions: "shell in the bowl 💀", "yolk on the counter 😭", "Ava saw that 👀"…; Ava: "shell in it 💀" / "SO close".

## Voice

One ElevenLabs `eleven_v4` take (Teke - Documentary Narrator, stability 0.5 / similarity 0.8 / style 0.3), made once by
`gen-take.py`: "Pause it right before the egg cracks. Or just take a picture of your notes, or upload a PDF, and Unspool turns
them into reels and quizzes." **139 characters spent**, no other takes. `build-vo.py`: 0.3 s lead-in, 1.15x rubberband (pitch
kept), padded to 9.6 s; voice ends 8.16 s.

## Build

```
D=brand/ads/egg-crack
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 40 53 56                   # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 5 --gl
bash brand/ads/tools/encode.sh $D egg-crack
```

## Checks

- `brand/social/unspool-ad-egg-crack.mp4` (874,273 bytes) and `brand/social/full-frame/unspool-ad-egg-crack.mp4` (963,678 bytes):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC; −14.2 LUFS, peak −2.6 dBFS.
- Looked at: `check/win-frame-53.jpg`, `check/near-and-seam.jpg` (frames 0, 52, 54, 287), `check/sheet-loop.jpg`.
- scribe_v1 on the final audio (`scribe-final.json`): "Pause it right before the egg cracks, or just take a picture of your
  notes or upload a PDF, and Unspool turns them into reels and quizzes." `says_snap_line: true`.
- Nothing posted or scheduled; `social/` untouched (the entry to add is `ads-entry.json`).
