# DM Me Right Now (dm-now), 9.0 s loop

The dm-promise reel remade with a new character and a more direct promise (owner 2026-12-17: "Change the person in the promise and make it more centric like 'if you dm me right now I will respond'"). Same pixel engine and scene as brand/ads/dm-promise; our own pixel art, character and words.

- **Character:** Leo (invented): curly red-brown hair, orange hoodie with white strings, black pants, red shoes, no glasses.
- **Scene:** Leo holds up a giant phone in his room at night under blinking string lights; an envelope flies in on every beat and each DM gets an instant reply (lime bubble, bolt, "REPLIED!"/"INSTANT!", flash). One DM is a photo of bio notes; on "Unspool" the phone opens them as an Unspool reel + quiz (photosynthesis: light + water + CO2 → glucose + oxygen; plants give off oxygen).
- **Phone screen (2nd pass, owner: "put text being said in the middle with captions and use the internet to find Instagram messages to find what that looks like"):** an Instagram-style DM inbox in dark mode, drawn at full size: account name, search bar, Messages / Requests, rows with round avatars (plain colours, story ring on some), invented usernames, last message and time, a blue unread dot. A new DM jumps to the top in bold with the dot; 8 frames later it reads "You: …" (answered). No Instagram logo.
- **Captions:** the spoken words in the middle of the screen, up to 3 at a time in big white type with a black outline, the word being said in yellow (timed from the take's word times).
- **Text:** "If you DM me RIGHT NOW / I WILL RESPOND!", the product band on every frame, "📩 DM me right now / I'll respond instantly ⚡ / every DM · every time".
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 135 characters: "If you DM me right now, I will respond. Instantly. Or just take a picture of your notes, and Unspool turns them into reels and quizzes." Edits: two cuts inside silences between sentences (2.66–2.82 s, 3.62–3.79 s), 0.40 s lead-in, 1.08x with rubberband (pitch kept). Longest pause in the audio 0.32 s (Scribe's word times show 0.38 s after "now,", the measured silence there is 0.22 s).
- **Sound:** mix.py (original, made in code), 15 beats at 100 bpm: ding on each DM, whoosh-pop on each reply, camera click on the photo, chime after "Unspool".

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs → mix.py → render-fresh.mjs 6 (2D, no --gl) → encode.sh → scribe.py <mp4> scribe-final.json.
