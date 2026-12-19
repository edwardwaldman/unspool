# Textbook Drop (textbook-drop), 9.6 s loop

A 0 ms timing-challenge ad in the mikan-style "comment your closest time" format (owner 2026-12-16: "Put out the mikan stuff today btw"; the format only, none of that creator's character, art, script or audio). Built from pizza-drop.

- **Scene:** Imani (invented) holds out her red PHYSICS vol. 1 textbook; it falls and lands flat with a THUD and a puff of dust. 8 rounds (DROP 1/8 … 8/8); exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the Unspool reel + quiz of her notes.
- **Notes (correct):** g = 9.8 m/s² on Earth, so a falling thing speeds up 9.8 m/s every second; d = ½ × g × t²; without air, heavy and light things fall the same.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 150 characters. Edits: 0.34 s cut inside the silence between the sentences (2.34–2.68 s), 0.6 s lead-in, 1.0x. Longest pause 0.36 s.
- **Sound:** mix.py from pizza-drop with the splat swapped for a thud (original, made in code).

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 --gl → encode.sh → scribe.py.
