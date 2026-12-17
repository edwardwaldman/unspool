# DM Me Right Now, A/B arm B (dm-now-b)

Owner 2026-12-17: "Make dm to respond longer and more prominent and ab test that one with and without the unspool turns notes", then "Remove the text on the bottom and top too much is going on". Built from brand/ads/dm-now (Leo, the pixel room, the Instagram-style DM inbox).

- **Arm A (dm-now-a, 12.0 s):** "If you DM me right now, I will respond. Instantly. Every single DM, day or night. Go ahead. Try me. Or just take a picture of your notes, and Unspool turns them into reels and quizzes." One DM is a photo of notes; on "Unspool" the phone opens them as an Unspool reel + quiz (photosynthesis).
- **Arm B (dm-now-b, 8.4 s):** the same promise only ("... Go ahead. Try me."), no Unspool line, no reel; the inbox the whole time. No snap line, on purpose (owner_approved_as_is in ads.json).
- **On screen:** only the scene (centred) and the spoken words as big captions in the middle (up to 3 words, a sentence never split, the word being said in yellow). No title, product band or button.
- **Voice:** one ElevenLabs take per arm, eleven_v4: A Teke (QlCjkPJUp6HlitA0KpSD); B Charlie, Australian (IKne3meq5aSn9XLyUdCD), shouting angrily (audio tag [shouting angrily], stability 0), owner 2026-12-17 "Do Australian voice for the second one" then "No make him mad like shouting Australian" (earlier B takes kept unused: voice-take-teke-unused.mp3, voice-take-charlie-calm-unused.mp3); B draws him mad (V brows, shouting mouth, red cheeks, anger mark); cuts only inside silences between sentences (vo-config.json "cuts"); A 1.15x (longest pause 0.36 s, at the comma after "every single DM"), B 1.06x (longest 0.36 s). build-vo.py also keeps each word's end punctuation for the captions.
- **Sound:** mix.py (original, made in code): ding on each DM, whoosh-pop on each reply (turned well down under the voice: owner "Voice louder than the ding"), a chime after "Unspool" (A) / after "Try me" (B).

Build (empty frames/ first: render-fresh.mjs skips frames that already exist): gen-take.py (done once) → build-vo.py → dump-plan.mjs → mix.py → render-fresh.mjs (2D, no --gl) → encode.sh → scribe.py <mp4> scribe-final.json.
- **Look (B, owner 2026-12-17 "Use much brighter eye catching colors and make the text a bit smaller"):** cyan wall, yellow floor, sunny window, hot-pink frame, blue jeans; captions 46px (owner "Smaller text").
- **Start (owner 2026-12-17 "Make the voice start at 0:00"):** vo-config lead 0.0; first word at 0.06 s in the final transcript.
