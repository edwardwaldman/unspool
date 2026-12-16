# Timer Ding (timer-ding), 9.6 s loop

**What it is.** A looping timing-challenge ad in the `splat-drop` pipeline (copied from `door-close` / `ruler-twang` / `popcorn-pop`): "Pause When The Timer Dings! Can you actually stop at 0 ms?". Same
structure as Door Close, Popcorn Pop and Ruler Twang (title, product band on every frame, 8 rounds, a bottom panel with the
verdict, a signed ms readout and an Early → 0 ms → Late bar, exactly one 0 ms frame that shows an Unspool reel + quiz).
Everything is ours, made in code with our three.js kit: words, voice, the set, the cast, the music and sound.

## The loop

- **Title:** "Pause When The Timer Dings!" (white) / "Can you actually stop at 0 ms?" (gold).
- **Product band, on every frame:** "snap your notes or upload a PDF → reels + quizzes" with a lime **unspool.cc** chip.
- **Scene:** a kitchen at home, built from the same kit (a checked floor, a yellow wall with white tiles, teal cupboards, a night window, a white kitchen table, a red mug of cocoa); our student Imani (invented: teal sweatshirt, glasses, hair in a bun) sits at the table with a big wind-up kitchen timer in front of her (a round mint body on little feet, a white 0–55 minute dial under a red pointer, a bell on top; no brand). Corkboard: "Physics · energy / energy is never made or lost: it only changes form / wound spring = elastic potential energy / spring → motion → sound / quiz Friday!". Her notes on the table: "How a wind-up timer works: winding it stores energy in a spring / the spring slowly unwinds and turns a set of gears / a catch lets it go one tick at a time / at 0 a little hammer hits the bell / = the bell rings: DING" and "energy changes form: wound spring: stored (elastic potential) / gears turning: motion (kinetic) / bell shaking the air: sound / the total stays the same" (all correct).
- **Eight rounds, 36 frames each:** "DING 1/8" … "DING 8/8". The dial turns down toward 0 all round (ticking) while she leans in to watch it, face going worried; on frame 24 of the round it reaches 0 and rings. Late frames: the timer shakes and hops on the table, ring waves off the bell and a comic "DING!" burst, she jumps with her hands up, and a sticker ("DING! ⏰", "the whole house heard that 😭", "timer: 1, Imani: 0", "it already rang", …). Round 8 cuts straight into round 1, so the loop is seamless.
- **The moment falls between frames** on every round but one (offsets 0.45, −0.4, 0.35, −0.5, 0.4, 0, −0.45, 0.5 frames), so
  the nearest frames read ±12–17 ms, never 0.
- **The one frame: frame 204 of 288 (6.800 s), round 6, on the word "Unspool"** (6.800 s). "0 ms ✓ PERFECT" in
  lime, the dial exactly on 0 under the pointer, Imani grinning (a lime glow on her), and a phone held up in front of the view shows the same notes as an **Unspool reel + quiz** ("How a wind-up timer works · winding it stores energy in a spring · → it unwinds slowly, turning gears · at 0 a hammer hits the bell: DING", QUIZ "Winding a timer stores energy in a…" battery / **spring ✓** / magnet, "Correct!", unspool.cc), a lime
  frame, and "your notes → an Unspool reel + quiz".
- **Near misses:** frame 203 "SO CLOSE · −33 ms", frame 205 "SO CLOSE · +33 ms 😩".

**Teen-safe:** invented characters only, no real person, no real brand, no watermark, no swearing; a kitchen timer on a table; nobody is hurt.

## Voice

- ElevenLabs `eleven_v4`, **one take**, made once by `gen-take.py` (refuses to run twice; header `xi-api-key: placeholder`, the
  proxy adds the key). Teke - Documentary Narrator (`QlCjkPJUp6HlitA0KpSD`), stability 0.5 / similarity 0.8 / style 0.3. Take: 8.99 s.
- **Line** (142 characters, `script.txt`): "Pause it right when the timer goes ding. Or just take a picture of your notes, or upload a PDF, and Unspool turns them into reels and quizzes." ("goes ding" rather than "dings", which a voice can blur into "things".)
- `build-vo.py` (+ `vo-config.json`): the silence between the two sentences trimmed (0.26 s cut at 2.14–2.40 s of the take, checked silent below −40 dBFS), a 1.105 s lead-in, sped up 1.05x with rubberband (pitch and formants kept), padded to 9.6 s; voice ends 9.39 s. Word times from the take's own
  ElevenLabs alignment; "Unspool" starts at 6.800 s = the win frame. Longest pause inside the speech 0.32 s.
- **ElevenLabs characters spent: 142.** No other takes.

## Music and sound

`mix.py`, all in code: 16 beats at 100 bpm (= 8 rounds of 2 beats), kick + snap, plucked C → A minor → F → G bass and pads,
the timer ticking as its dial runs down, a ding (a little bell struck again and again, made of bell partials) on each late round, and a chime for the 0 ms round started at the end of "Unspool" (nothing plays over the name; the bed dips
there). Circular, so it loops; −14 LUFS, limiter at −3.3 dBFS.

## Build

```
D=brand/ads/timer-ding
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once
brand/ads/tools/.venv/bin/python $D/build-vo.py
node $D/dump-plan.mjs                                  # plan.json; "frames at 0 ms: 1"
brand/ads/tools/.venv/bin/python $D/mix.py
node $D/preview.mjs <dir> 203 204 205                  # quick look at a few frames
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # 288 frames
bash brand/ads/tools/encode.sh $D timer-ding
brand/ads/tools/.venv/bin/python $D/scribe.py brand/social/unspool-ad-timer-ding.mp4 $D/scribe-final.json
```

## Checks (final files)

- `brand/social/unspool-ad-timer-ding.mp4` (1,533,286 bytes) and `brand/social/full-frame/unspool-ad-timer-ding.mp4` (1,882,580):
  9.600 s, 720x1280, 30 fps, 288 frames, H.264 + AAC (ffprobe).
- Loudness -14.1 LUFS, peak -2.7 dBFS on the posted mp4.
- **Exactly one winning frame:** `dump-plan.mjs` reports "frames at 0 ms: 1" (the page also refuses to build unless exactly one
  frame reads 0 ms and its neighbours read −33 / +33), and every frame of the full-frame mp4 was scanned for the lime frame:
  only frame 204.
- Looked at: `check/sheet-loop.jpg` (every 6th frame), `check/win-frame-204.jpg`, `check/near-and-seam.jpg` (0, 203, 205, 287).
- **scribe_v1 on the mp4** (`scribe-final.json`): "[timer beeping] Pause it right when the timer goes ding, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes." (`says_snap_line: true`; "[timer beeping]" is scribe's own sound-event tag, not a spoken word; "Unspool" at 6.86 s).
- Not posted or scheduled; meant for 2026-12-17 on YouTube and Instagram; `ads-entry.json` is the entry for `social/ads.json`; `social/log.json` untouched.
