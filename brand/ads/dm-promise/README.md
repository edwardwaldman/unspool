# DM Promise (dm-promise), 8.4 s loop

A short pixel-art promise reel (owner 2026-12-17: "I will respond to every dm you send instantly! Or some sort of promise like that quick very eye catching", "make it pixel art", "make it short"). Our own pixel art, character and words, drawn pixel by pixel in web/index.html in the paper-toss style (a 120 x 125 scene scaled up 6x, no smoothing).

- **Scene:** Imani (invented, pixel version) holds up a giant phone in her room at night under blinking string lights. An envelope flies in on every beat and each DM is answered at once: a lime reply bubble, a lightning bolt, "REPLIED!" / "INSTANT!", a screen flash. One DM is a photo of bio notes; on "Unspool" the phone opens them as an Unspool reel + quiz ("their notes → an Unspool reel + quiz").
- **Text:** headline "I'll answer EVERY DM you send / INSTANTLY!", the product band on every frame, bottom panel "📩 DM me anything / I reply instantly ⚡ / every DM · every time".
- **Notes (correct):** photosynthesis: light + water + carbon dioxide → glucose + oxygen, in the chloroplasts. Quiz: plants give off oxygen.
- **Voice:** one ElevenLabs take (Teke QlCjkPJUp6HlitA0KpSD, eleven_v4), 126 characters: "I'll answer every DM you send. Instantly. Or just take a picture of your notes, and Unspool turns them into reels and quizzes." Edits: two cuts inside the silences between sentences (2.03–2.29 s and 2.97–3.14 s; build-vo.py now takes a list of cuts), 0.45 s lead-in, 1.08x with rubberband (pitch kept). Longest pause 0.28 s (0.22 s in the final transcript).
- **Sound:** mix.py (original, made in code): ding on each DM, whoosh-pop on each reply, camera click on the photo, chime after "Unspool".
- **The promise:** Ayrshare messaging is off on this profile, so "instantly" needs Instagram's instant reply turned on, or replies by hand.

Build: gen-take.py (done once) → build-vo.py → dump-plan.mjs → mix.py → render-fresh.mjs 6 (2D, no --gl) → encode.sh → scribe.py <mp4> scribe-final.json.
