# Lightning Flash (lightning-flash), 9.6 s loop

A 0 ms timing-challenge ad in the light-switch / door-close pipeline: "Pause When The Lightning Flashes! Can you actually stop at 0 ms?". Built in the main session from light-switch (the ad agents stopped on a usage limit).

- **Scene:** a stormy night; Imani (invented) studies by her desk lamp while rain runs down the window behind her and the clouds flicker brighter; lightning strikes: a bolt in the window, the room flashes blue-white, she jumps. 8 rounds (FLASH 1/8 … 8/8); exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the Unspool reel + quiz of her notes.
- **Notes (correct):** light ≈ 300,000 km/s, sound in air ≈ 343 m/s, so you see the flash first; seconds to the thunder ÷ 3 ≈ km away; a bolt heats the air to about 30,000 °C (hotter than the Sun's surface, about 5,500 °C); the air expands so fast it booms.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 144 characters. Edits: 0.21 s cut inside the silence between the sentences (2.15–2.36 s, checked under −40 dBFS), 1.002 s lead-in, 1.04x with rubberband (pitch kept). Longest pause in speech 0.32 s.
- **Sound:** mix.py from light-switch (original, made in code): rain building, a low rumble, a crack + short thunder on each late round.

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 --gl → encode.sh → scribe.py.
