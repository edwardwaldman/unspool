# Dice Roll (dice-roll), 9.6 s loop

A 0 ms timing-challenge ad in the coin-flip / door-close pipeline: "Pause When The Die Lands On Six! Can you actually stop at 0 ms?". Built in the main session from coin-flip (the ad agents stopped on a usage limit).

- **Scene:** Imani (invented) in her dorm study corner tosses a big white die (plain pips, no brand); it tumbles in an arc and lands on a felt mat with the six on top. 8 rounds (ROLL 1/8 … 8/8); exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the Unspool reel + quiz of her notes.
- **Notes (correct):** P(six) = 1/6; rolls are independent; P(2 sixes) = 1/36; opposite faces add to 7; with two dice 7 is the most likely sum (6/36); 60 rolls ≈ 10 sixes.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 143 characters. Edits: 0.24 s cut inside the silence between the sentences (2.56–2.80 s, checked under −40 dBFS), 0.874 s lead-in, 1.08x with rubberband (pitch kept). Longest pause in speech 0.32 s.
- **Sound:** mix.py from coin-flip (original, made in code), a clack on each late round.
- **Final transcript (scribe_v1 on the mp4):** "Pause it right when the die lands on six, or just take a picture of your notes or upload a PDF, and Unspool turns them into reels and quizzes."

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 --gl → encode.sh → scribe.py.
