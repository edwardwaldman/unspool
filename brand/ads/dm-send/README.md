# DM Send (dm-send), 9.6 s loop

A timing ad with a DM call to action (owner 2026-12-17: "Make a reel that's like I am going to answer every dm that is sent to me instantly ... we can make dm message only make the reel based on the last successful reels we've made so copy that styling"). Copied from paper-tear (3D, three.js), same title, band and bottom panel: "Pause When The DM Sends! Can you actually stop at 0 ms?". Our own characters, scene and words.

- **Scene:** Ivy at her desk at night sends her bio notes ("sending them rn 📸") to her friend maya on her phone. 8 rounds (SEND 1/8 … 8/8); the bubble flies up, "Delivered ✓", then "Seen". A blue sticker on every frame but the win: "📩 DM me your time / I answer every DM ⚡". Exactly one 0 ms frame (204 of 288, 6.8 s, on "Unspool") with the Unspool reel + quiz of her notes.
- **Notes (correct):** a phone sends a DM as radio waves, which are light and travel at about 300,000 km/s; most of the delay is servers and networks, not distance. Wi-Fi uses 2.4 or 5 GHz. Quiz: "Radio waves travel at about… 300,000 km/s".
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 135 characters. Edits: 0.23 s cut inside the silence between the sentences (2.02–2.25 s), 0.95 s lead-in, tempo 1.0. Held silences in the final audio are at most about 0.30–0.36 s (Scribe's word times show 0.40 s around "PDF, and", but the measured silence in vo.wav there is 0.30 s).
- **Sound:** mix.py (original, made in code): a tap, swoosh and pop on each send, chime on 0 ms.
- **DMs:** Ayrshare messaging is not enabled on this profile, so replies to DMs are by hand or by Instagram's own automated replies.

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs ("frames at 0 ms: 1") → mix.py → render-fresh.mjs 6 --gl → encode.sh → scribe.py.
