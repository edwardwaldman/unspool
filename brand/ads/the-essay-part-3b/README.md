# The Essay · Part 3, path B (21.5 s)

Follows the angry cut of Part 2, on the path most people voted for ("B: explain every page").
The opening is deliberately tame (the PREVIOUSLY poll card over a calm classroom, no shove or slap: the slap cut
seemed to lower reach). The anger then builds: you nail the presentation, Jake reads your notes off his phone, the
teacher gives him the A and you a B "for copying", and he posts your essay under his name. Unspool is the turn (you snapped your notes into reels
the night before, shown as the standard snap-a-page beat), and it ends on an unresolved A/B choice.

| t (s) | shot | voice |
|---|---|---|
| 0.0 | PREVIOUSLY + poll (A drop it / B explain it, B ticks) | Most of you said, "Explain every page." |
| 2.15 | you at the front, the board counts to 12/12; Jake smug, then worried | So you stand up and explain all twelve pages. Perfectly. |
| 5.2 | Jake stands, reading off his phone; a photo of your notes pops up | Then Jake stands up and reads your notes off his phone. |
| 8.15 | teacher claps; JAKE A, YOU B "for copying"; your face | "Great job, both of you." He still gets the A. You get a B, for copying. |
| 11.95 | AFTER CLASS, Jake on the lockers; his post, likes climb to 10,000 | He posts your essay with his name on it. Ten thousand likes by lunch. |
| 15.55 | LAST NIGHT, 11:47 PM: you snap a page of your notes (viewfinder, shutter flash), it turns into reels on your phone | But you made your reels on unspool dot cc, the night before. |
| 18.75 | hallway, you between Jake and the teacher; A/B cards | Report him, or post the proof? |
| 20.35 | sign: Made with UNSPOOL.CC | (follow for part 4) |

- Voice (re-voiced 2026-12-06): ElevenLabs eleven_v4, "Teke — Documentary Narrator", one take of the final script
  (`voice-take.mp3`, 392 characters, word times in `words-take.json`). The first cut rebuilt a longer take word by word
  (dropping phrases and closing the gaps) and the owner said the voice was choppy; the new take is the script as it
  airs, read once. `brand/ads/tools/retime.py` only shortens pauses between sentences and speeds it up 1.12x with
  rubberband; the ad grew from 21.5 s to about 23.4 s. The table's times are the old timeline; `retime.json` maps them
  to the new voice (page: `web/retime.js`; `mix.py`: `R()`). The mix is now loudness-normalised to -14 LUFS.
- Music: `mix.py` (the Part 2 bed, re-timed; no hits in the first five seconds so the opening stays calm).
- Teen audience: no violence, nothing sexual, no swearing. No product claims beyond "you made reels on unspool.cc".
- Render: `brand/ads/tools/.venv/bin/python brand/ads/tools/retime.py <dir> <dir> && brand/ads/tools/.venv/bin/python <dir>/mix.py <dir>`,
  then `node brand/ads/tools/render-fresh.mjs <dir> 4 30 --gl` and `bash brand/ads/tools/encode.sh <dir> the-essay-part-3b`.
