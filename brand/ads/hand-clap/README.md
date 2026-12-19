# Hand Clap (hand-clap), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When Her Hands Clap! Can you actually stop at 0 ms?". Same
structure (title, product band on every frame, 8 rounds, a bottom panel with the verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound. Made for posting on 2026-12-17 (YouTube and Instagram).

## The loop

- **Title:** "Pause When Her Hands Clap!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** the school music room after school (plum wall with sound-foam panels, wood floor, a red bass drum and a cymbal stand, a chalkboard); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) **stands** facing us next to a music stand that holds her open notebook (unlike the seated desk ads, this one is all about her hands, framed waist-up). Her palms are flattened from the kit's round hands so they meet palm to palm. Chalkboard: "Physics · sound / a clap squeezes air out fast / → a pressure wave = sound / Newton's 3rd law: forces in pairs / concert Friday! (clap ON the beat)". Her notes: "Why a clap is loud: hands rush together / they squeeze the air between / the air bursts out, fast / → a pressure wave spreads / your ears hear it as sound / = CLAP" and "Newton's 3rd law: each hand pushes the other just as hard: equal + opposite forces (that's why BOTH hands sting) / sound in air: about 343 m/s" (all correct).
- **Eight rounds, 36 frames each:** "CLAP 1/8" … "CLAP 8/8". She pulls her hands wide apart (ready), then swings them together over 10 frames, faster and faster (spread = 1 − u²), until the palms meet on frame 24 of the round. Late frames: the hands bounce apart a little, rings of sound spread out from them, a comic "CLAP!" burst, a small jolt of the view, she winces then reacts, and a sticker ("CLAP! 👏", "the whole class heard that 😭", "hands: 1, Imani: 0", "ow, that stung", "clapped. again.", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in lime, her palms just touching, Imani grinning (a lime glow on her), and a phone held up in front shows the same notes as an **Unspool reel + quiz** ("Why a clap is loud · hands squeeze the air out, fast · → a pressure wave: you hear CLAP · each hand pushes the other just as hard", QUIZ "Clapping, the left hand pushes the right…" harder / **just as hard ✓** / not at all, "Correct!", unspool.cc), a lime frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; someone clapping in a music room.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.80 s.
- **Line** (137 characters, `script.txt`): "Pause it right when her hands clap. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes."
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.32 s cut at 1.92–2.24 s of the take, checked silent below −40 dBFS), a 1.262 s lead-in, sped up 1.04x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.42 s. Word times from the take's own ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.30 s.
- **ElevenLabs characters spent: 137.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads, a rising whoosh as her hands swing in, a clap (a sharp bright burst of air and a short room echo) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/hand-clap
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D hand-clap
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-hand-clap.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-hand-clap.mp4` (1,501,055 bytes) and `brand/social/full-frame/unspool-ad-hand-clap.mp4` (1,813,357): 9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.2 LUFS, peak -2.3 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame: only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "Pause it right when her hands clap, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "Unspool" at 6.88 s).
- Not posted or scheduled; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
