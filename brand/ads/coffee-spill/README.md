# Coffee Spill (coffee-spill), 9.6 s loop

A 0 ms timing-challenge ad in the mikan-style "comment your closest time" format (owner 2026-12-16: "Put out the mikan stuff today btw"; the format only, none of that creator's character, art, script or audio). Built from glass-tip.

- **Scene:** Ivy (invented) studies at her desk; her coffee mug tips over and spills across her physics study guide. 8 rounds (SPILL 1/8 … 8/8); exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the Unspool reel + quiz of her notes.
- **Notes (correct):** a thing tips once its centre of mass (CoM) passes the edge of its base.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 140 characters. Edits: 0.31 s cut inside the silence between the sentences (2.10–2.41 s), 0.83 s lead-in, 1.0x. Longest pause in the final 0.34 s.
- **Sound:** mix.py (original, made in code), with a splash on each late round.

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 --gl → encode.sh → scribe.py.
