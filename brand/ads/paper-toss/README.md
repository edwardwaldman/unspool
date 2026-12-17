# Paper Toss (paper-toss), 9.6 s loop

The first 2D pixel-art timing ad (owner 2026-12-17: "You can also make the timing 2d pixel art"): "Pause When The Paper Ball Hits The Bin! Can you actually stop at 0 ms?". Our own pixel art, character and words, drawn pixel by pixel in web/index.html (a 120 x 125 scene scaled up 6x with no smoothing, no three.js); only the general 0 ms pause-challenge format, none of any creator's character, art, script or audio.

- **Scene:** a classroom at night; Imani (invented, pixel version) crumples a page of notes, winds up and tosses it in an arc into the metal bin. 8 rounds (TOSS 1/8 … 8/8); exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the ball right at the rim and the Unspool reel + quiz of her notes.
- **Notes (correct, ignoring air):** a projectile keeps a steady sideways speed while gravity adds 9.8 m/s of downward speed every second, so its path is a parabola. The ball's path in the scene is a parabola too.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 150 characters. Edits: 0.27 s cut inside the silence between the sentences (2.40–2.67 s), 0.829 s lead-in, 1.04x with rubberband (pitch kept). Longest pause in the final 0.32 s.
- **Sound:** mix.py (original, made in code): a flick, a whoosh, a paper crunch + hollow metal-bin ring on each late round.

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 (2D page: no --gl) → encode.sh → scribe.py.
