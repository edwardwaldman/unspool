# green-cap: "Only 1% Can Cap It In The GREEN!"

A one-attempt timing challenge with a build-up (owner 2026-12-18: build up for a while for retention and anticipation, one long
try instead of a repeat every 2 seconds). The pointer's slow swings stop short of the thin green strip ("Wait for it…",
"Get ready…"), then it flies over it ("PAUSE NOW!"), lands in the green on exactly one frame (WIN = the frame of "Unspool",
226 of 360), then misses and "Try again". Scene, cast and kit from marker-cap.

Build (empty frames/ first: render-fresh skips frames that exist):
1. `../tools/.venv/bin/python build-vo.py` (voice-take.mp3, one Teke take, never regenerated; vo-config.json)
2. `node dump-plan.mjs` (plan.json; the page throws unless exactly one frame is in the green)
3. `../tools/.venv/bin/python mix.py`
4. `rm -rf frames && node ../tools/render-fresh.mjs . 6 --gl`
5. `bash ../tools/encode.sh . green-cap`, then `scribe.py` on the mp4 for the final transcript.
