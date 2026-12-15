# bee-sting: "When a bee stings you, it's not the stinger that hurts"

This is the owner's request of 2026-12-14: remake a trending finals reel's shape for Unspool, keep "just the really good hook", and leave out the "LOVE ME" stamps. Script, voice, music, art and screens are all ours. Nothing was taken from the reference except its shape and its caption, which the owner gave word for word.

| Beat | Time | What's on screen |
|---|---|---|
| Hook | 0–4.43 s | Photoreal AI bee sting (ElevenLabs Seedance 2.5, `bee.mp4`), small white words on teal boxes |
| Black beat | 4.43–7.72 s | Big white caps: finals this week, still scrolling reels |
| Cuts | 7.72–18.9 s | 14 phrases over real Unspool player screens (from the `public/demo/reel-*.mp4` recordings); the snap line at 9.0 s |
| Stamp | 18.26 s | "WATCH THEM." in coral |
| End card | 18.9–23.4 s | Cream card: unspool.cc, "snap your notes → reels + quizzes", "Which class are you cramming for? Comment it." |

## Build

- **Voice:** one ElevenLabs take (Teke, eleven_v4) from `lines.json`, then `tools/take.py`, `trim-vo.py` and `tools/vo.py` (tempo 1.12, pitch kept), then `words-tl.py`.
- **Sound:** `mix.py` writes `mix.wav`.
- **Bee frames:** `ffmpeg -i bee.mp4 -vf "setpts=PTS*4.45/6.0417,fps=30,scale=720:1280" -q:v 3 web/bee/f%04d.jpg`. These frames are git-ignored.
- **Video:** `node render-hd.mjs <frames> 4`, then `encode-hd.sh <frames> bee-sting`. The output is `brand/social/unspool-ad-bee-sting.mp4`.

## Known

- The bee stings with its front end, not its abdomen. That's the AI clip.
- `says_snap_line` is still false. No final transcript yet: scribe ran out of ElevenLabs credits, and `final-audio.mp3` is the audio to transcribe.
