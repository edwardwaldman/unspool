# useless-sleep: "What happens if you sleep on your textbook instead of reading it?"

The absurd "what happens if you…" useless-fact format (owner 2026-12-18 shared a viral one as the reference): a deadpan
question, a fake-science build-up, "Day one, you go to sleep, and you fail", an RIP payoff, then the turn to Unspool (the quiz
goes from F to A+). Our own joke, words, pixel student (Theo, from pixel-flash), drawings, voice (one Teke take) and music; none
of the reference's joke, script, characters, art or audio. 2D page: render without --gl.
1. `../tools/.venv/bin/python build-vo.py` (vo-config.json: two sentence-end pauses cut, 1.15x)
2. `../tools/.venv/bin/python mix.py`
3. `rm -rf frames && mkdir frames && node ../tools/render-fresh.mjs . 8`, then `bash ../tools/encode.sh . useless-sleep`
4. `scribe.py` on the mp4 for the final transcript.
Note: the two comma pauses ("Day one, …", "go to sleep, …") are about 0.42-0.46 s even at 1.15x; the rules allow no cut inside a sentence.
