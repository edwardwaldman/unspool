# Laptop Slam (laptop-slam), 9.6 s loop

A 0 ms timing-challenge ad in the mikan-style "comment your closest time" format (owner 2026-12-16: "Put out the mikan stuff today btw"; the format only, none of that creator's character, art, script or audio). Built from door-close.

- **Scene:** Imani (invented) types her notes; the laptop lid slams shut on "notes.doc · UNSAVED". 8 rounds (SLAM 1/8 … 8/8); exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the Unspool reel + quiz of her notes.
- **Notes (correct):** momentum p = m × v (mass × velocity); the faster it moves, the more momentum.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 144 characters. Edits: 0.35 s cut inside the silence between the sentences (2.55–2.90 s), 0.555 s lead-in, 1.02x with rubberband (pitch kept). Longest pause in the final 0.38 s.
- **Sound:** mix.py from door-close (original, made in code).

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 --gl → encode.sh → scribe.py.
